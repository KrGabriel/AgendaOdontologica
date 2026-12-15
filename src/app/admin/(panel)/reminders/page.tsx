import { BellRing, Clock4 } from "lucide-react";
import { Alert, Card, EmptyState, SectionTitle } from "@/components/ui";
import { ProcessRemindersButton } from "./process-reminders-button";
import { ReminderWhatsAppButton } from "./reminder-whatsapp-button";
import { getNotificationJobCounts, getReminderJobs } from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateTime,
  formatRelativeFrom,
  formatTime,
  toLocalDateKey,
} from "@/lib/datetime";
import { formatDateLong } from "@/lib/datetime";
import type { ReminderJobView } from "@/lib/types";

export const metadata = { title: "Recordatorios" };

const JOB_STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "Pendiente", className: "bg-amber-50 text-amber-700" },
  processing: { label: "Procesando", className: "bg-sky-50 text-sky-700" },
  done: { label: "Enviado", className: "bg-emerald-50 text-emerald-700" },
  failed: { label: "Fallido", className: "bg-rose-50 text-rose-700" },
  skipped: { label: "Omitido", className: "bg-slate-100 text-slate-500" },
};

const KIND_LABEL: Record<string, string> = {
  patient_reminder: "Recordatorio al paciente (2 h antes)",
  admin_reminder: "Aviso al profesional (30 min antes)",
};

export default async function AdminRemindersPage() {
  await requireAdmin();
  const nowMs = new Date().getTime();
  let jobs: ReminderJobView[] = [];
  let counts = { pending: 0, due: 0 };
  let loadError = false;

  try {
    [jobs, counts] = await Promise.all([
      getReminderJobs(),
      getNotificationJobCounts(),
    ]);
  } catch (error) {
    console.error("reminders", error);
    loadError = true;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Recordatorios
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          El sistema prepara dos recordatorios por turno confirmado: uno para el
          paciente (2 h antes) y otro para vos (30 min antes). Los mensajes de
          WhatsApp no se envían solos: abrilos con el botón y enviálos desde tu
          teléfono.
        </p>
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudieron cargar los recordatorios. Revisá la configuración de
          Supabase.
        </Alert>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="flex items-center gap-4 p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Clock4 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  Pendientes
                </p>
                <p className="text-2xl font-semibold tabular-nums text-slate-900">
                  {counts.pending}
                </p>
              </div>
            </Card>
            <Card className="flex items-center gap-4 p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                <BellRing className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-400">
                  Vencidos sin procesar
                </p>
                <p className="text-2xl font-semibold tabular-nums text-slate-900">
                  {counts.due}
                </p>
              </div>
            </Card>
          </div>

          <Card className="p-5">
            <SectionTitle
              title="Procesamiento"
              description="Ejecutá manualmente la cola si el cron aún no está configurado en Vercel."
            />
            <div className="mt-3">
              <ProcessRemindersButton />
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle title="Cola de recordatorios" />
            <div className="mt-4">
              {jobs.length === 0 ? (
                <EmptyState
                  title="Sin recordatorios generados"
                  description="Se crean automáticamente al confirmar turnos."
                  icon={<BellRing className="h-6 w-6" />}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {jobs.map((job) => {
                    const meta = JOB_STATUS[job.status] ?? {
                      label: job.status,
                      className: "bg-slate-100 text-slate-600",
                    };
                    const appointment = job.appointment;
                    return (
                      <li
                        key={job.id}
                        className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900">
                            {KIND_LABEL[job.kind] ?? job.kind}
                          </p>
                          <p className="text-xs text-slate-500">
                            {appointment?.patient?.full_name ?? "Turno eliminado"}
                            {appointment
                              ? ` · ${formatDateLong(
                                  toLocalDateKey(appointment.starts_at),
                                )} ${formatTime(appointment.starts_at)}`
                              : ""}
                          </p>
                          <p className="text-xs text-slate-400">
                            Programado: {formatDateTime(job.scheduled_at)} (
                            {formatRelativeFrom(job.scheduled_at)})
                            {job.attempts > 0 ? ` · intentos: ${job.attempts}` : ""}
                          </p>
                          {job.last_error ? (
                            <p className="mt-0.5 text-xs text-rose-600">
                              {job.last_error}
                            </p>
                          ) : null}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-0 sm:shrink-0">
                          {job.kind === "patient_reminder" && appointment ? (
                            <ReminderWhatsAppButton
                              appointmentId={appointment.id}
                              hoursAhead={Math.max(
                                1,
                                Math.round(
                                  (new Date(appointment.starts_at).getTime() -
                                    nowMs) /
                                    3600000,
                                ),
                              )}
                            />
                          ) : null}
                          <span
                            className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
