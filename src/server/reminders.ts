import "server-only";
import * as webpush from "web-push";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getVapidConfig } from "@/lib/env";
import {
  formatDateLong,
  formatTime,
  toLocalDateKey,
} from "@/lib/datetime";
import { buildMessage } from "@/lib/whatsapp";
import { createNotification, logNotification } from "@/server/notifications";
import type { AppointmentWithRelations } from "@/lib/types";

interface ProcessResult {
  processed: number;
  failed: number;
  details: string[];
}

async function sendPush(payload: {
  title: string;
  body: string;
  url: string;
}): Promise<{ sent: number; failed: number; skipped: boolean; detail?: string }> {
  const vapid = getVapidConfig();
  if (!vapid) {
    return { sent: 0, failed: 0, skipped: true };
  }

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const admin = createSupabaseAdminClient();
  const { data: subscriptions } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth");

  if (!subscriptions || subscriptions.length === 0) {
    return { sent: 0, failed: 0, skipped: true };
  }

  let sent = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint as string,
          keys: { p256dh: sub.p256dh as string, auth: sub.auth as string },
        },
        JSON.stringify(payload),
      );
      sent += 1;
    } catch (error) {
      failed += 1;
      const statusCode = (error as { statusCode?: number }).statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await admin
          .from("push_subscriptions")
          .delete()
          .eq("id", sub.id as string);
      }
    }
  }

  return {
    sent,
    failed,
    skipped: false,
    detail: `Push: ${sent} enviados, ${failed} fallidos.`,
  };
}

async function loadAppointment(
  id: string,
): Promise<AppointmentWithRelations | null> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("appointments")
    .select(
      "*, patient:patients(id, full_name, phone, phone_raw), appointment_type:appointment_types(id, name, duration_minutes)",
    )
    .eq("id", id)
    .maybeSingle();
  return (data as unknown as AppointmentWithRelations | null) ?? null;
}

export async function processDueReminders(): Promise<ProcessResult> {
  const admin = createSupabaseAdminClient();
  const result: ProcessResult = { processed: 0, failed: 0, details: [] };

  const { data: jobs, error } = await admin.rpc("app_claim_notification_jobs", {
    p_limit: 25,
  });

  if (error) {
    throw new Error(`No se pudieron reclamar recordatorios: ${error.message}`);
  }

  const claimed = (jobs ?? []) as Array<{
    id: string;
    appointment_id: string;
    kind: "patient_reminder" | "admin_reminder";
    attempts: number;
  }>;

  for (const job of claimed) {
    try {
      const appointment = await loadAppointment(job.appointment_id);
      const activeStatuses = [
        "confirmed",
        "reschedule_confirmed",
        "reschedule_pending",
        "pending",
      ];

      if (
        !appointment ||
        !appointment.patient ||
        !activeStatuses.includes(appointment.status) ||
        new Date(appointment.starts_at).getTime() < Date.now() - 5 * 60_000
      ) {
        await admin
          .from("notification_jobs")
          .update({
            status: "skipped",
            last_error: "Turno inexistente, cancelado o ya pasado.",
          })
          .eq("id", job.id);
        result.details.push(`Job ${job.id}: omitido.`);
        continue;
      }

      const patientName = appointment.patient.full_name;
      const dateLabel = formatDateLong(
        toLocalDateKey(appointment.starts_at),
      );
      const timeLabel = formatTime(appointment.starts_at);

      if (job.kind === "patient_reminder") {
        await createNotification({
          type: "system",
          title: `Recordatorio para ${patientName}`,
          body: `Turno dentro de 2 horas: ${dateLabel} a las ${timeLabel}. Abrí WhatsApp desde Recordatorios para enviar el mensaje.`,
          appointmentId: appointment.id,
        });
        await logNotification({
          appointmentId: appointment.id,
          jobId: job.id,
          channel: "system",
          status: "prepared",
          detail: buildMessage("reminder", {
            patientName,
            dateLabel,
            timeLabel,
            hoursAhead: 2,
          }),
        });
      } else {
        await createNotification({
          type: "system",
          title: "Turno en 30 minutos",
          body: `${patientName} – ${dateLabel} a las ${timeLabel}.`,
          appointmentId: appointment.id,
        });
        const push = await sendPush({
          title: "Turno en 30 minutos",
          body: `${patientName} – ${timeLabel}`,
          url: "/admin/reminders",
        });
        await logNotification({
          appointmentId: appointment.id,
          jobId: job.id,
          channel: "push",
          status: push.sent > 0 ? "delivered" : push.skipped ? "prepared" : "failed",
          detail: push.skipped
            ? "Web Push no configurado; recordatorio disponible en el panel."
            : push.detail,
        });
      }

      await admin
        .from("notification_jobs")
        .update({ status: "done", last_error: null })
        .eq("id", job.id);

      result.processed += 1;
    } catch (jobError) {
      result.failed += 1;
      const message =
        jobError instanceof Error ? jobError.message : "Error desconocido";
      await admin
        .from("notification_jobs")
        .update({
          status: job.attempts >= 3 ? "failed" : "pending",
          last_error: message,
        })
        .eq("id", job.id);
      result.details.push(`Job ${job.id}: error ${message}`);
    }
  }

  return result;
}
