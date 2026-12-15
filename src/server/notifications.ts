import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { NotificationRow } from "@/lib/types";

type NotificationInput = {
  type:
    | "new_request"
    | "confirmed"
    | "cancelled_by_patient"
    | "reschedule_requested"
    | "reschedule_approved"
    | "reschedule_rejected"
    | "modified"
    | "system";
  title: string;
  body: string;
  appointmentId?: string | null;
};

export async function createNotification(
  input: NotificationInput,
): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("notifications").insert({
    type: input.type,
    title: input.title,
    body: input.body,
    appointment_id: input.appointmentId ?? null,
  });
  if (error) {
    console.error("No se pudo crear la notificación:", error.message);
  }
}

export async function logNotification(params: {
  appointmentId?: string | null;
  jobId?: string | null;
  channel: "whatsapp_link" | "push" | "system";
  status: "prepared" | "opened" | "delivered" | "failed";
  detail?: string;
}): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin.from("notification_logs").insert({
    appointment_id: params.appointmentId ?? null,
    job_id: params.jobId ?? null,
    channel: params.channel,
    status: params.status,
    detail: params.detail ?? null,
  });
}

export async function markNotificationRead(id: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin.from("notifications").update({ is_read: true }).eq("id", id);
}

export async function markAllNotificationsRead(): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin
    .from("notifications")
    .update({ is_read: true })
    .eq("is_read", false);
}

export async function getRecentNotifications(limit = 8): Promise<NotificationRow[]> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as NotificationRow[];
}
