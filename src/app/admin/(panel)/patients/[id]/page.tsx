import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, MessageCircle, Phone, UserRound } from "lucide-react";
import { Card, EmptyState, SectionTitle } from "@/components/ui";
import { StatusBadge } from "@/components/status-badge";
import { AppointmentRowActions } from "@/components/appointment-actions";
import { requireAdmin } from "@/lib/auth";
import { uuidString } from "@/lib/validation";
import { buildWhatsAppUrl } from "@/lib/phone";
import {
  formatDateLong,
  formatDateTime,
  formatRelativeFrom,
  formatTime,
  toLocalDateKey,
} from "@/lib/datetime";
import { getPatientDetail } from "@/server/queries";
import type { AppointmentStatus } from "@/lib/constants";
import type { AppointmentWithRelations } from "@/lib/types";
import { PatientEditor } from "./patient-editor";

export const dynamic = "force-dynamic";

export const metadata = { title: "Ficha de paciente" };

function HistoryRow({ appointment }: { appointment: AppointmentWithRelations }) {
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex min-w-0 gap-3">
        <div className="flex h-14 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-50 text-brand-800">
          <span className="text-sm font-semibold leading-tight">
            {formatTime(appointment.starts_at)}
          </span>
          <span className="text-[10px] uppercase text-brand-500">
            {formatRelativeFrom(appointment.starts_at)}
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-medium text-slate-900">
              {appointment.appointment_type?.name ?? "Consulta"}
            </p>
            <StatusBadge status={appointment.status as AppointmentStatus} />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatDateLong(toLocalDateKey(appointment.starts_at))} ·{" "}
            {formatDateTime(appointment.starts_at)}
          </p>
          {appointment.description ? (
            <p className="mt-1 text-xs text-slate-500">
              Motivo: {appointment.description}
            </p>
          ) : null}
          {appointment.admin_notes ? (
            <p className="mt-1 text-xs text-amber-700">
              Nota interna: {appointment.admin_notes}
            </p>
          ) : null}
          {appointment.cancelled_reason ? (
            <p className="mt-1 text-xs text-rose-600">
              Motivo: {appointment.cancelled_reason}
            </p>
          ) : null}
        </div>
      </div>
      <AppointmentRowActions
        appointmentId={appointment.id}
        status={appointment.status}
        typeId={appointment.appointment_type_id}
      />
    </li>
  );
}

export default async function AdminPatientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin();
  if (!uuidString.safeParse(id).success) notFound();

  const { patient, appointments } = await getPatientDetail(id);
  if (!patient) notFound();

  const now = new Date().getTime();
  const activeApps = appointments.filter(
    (item) =>
      new Date(item.starts_at).getTime() >= now &&
      ["pending", "confirmed", "reschedule_pending", "reschedule_confirmed"].includes(
        item.status,
      ),
  );
  const history = appointments.filter(
    (item) => !activeApps.some((active) => active.id === item.id),
  );

  const phoneDisplay = patient.phone_raw || patient.phone || "";
  const whatsappHref = phoneDisplay
    ? buildWhatsAppUrl(
        patient.phone || patient.phone_raw || "",
        `Hola ${patient.full_name}, te escribo desde la clínica del Dr. Mario Krause.`,
      )
    : null;

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/admin/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a pacientes
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <UserRound className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                {patient.full_name}
              </h1>
              <p className="text-sm text-slate-500">
                Paciente desde {formatDateLong(toLocalDateKey(patient.created_at))}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {phoneDisplay ? (
              <a
                href={`tel:${patient.phone || patient.phone_raw}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50"
              >
                <Phone className="h-4 w-4" /> {phoneDisplay}
              </a>
            ) : null}
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
              >
                <MessageCircle className="h-4 w-4" /> Abrir WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <Card className="p-5">
        <SectionTitle
          title="Datos de contacto"
          description="Podés corregir el nombre, el WhatsApp o agregar notas internas."
        />
        <div className="mt-4">
          <PatientEditor patient={patient} />
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle
          title="Turnos futuros"
          description="Turnos activos o pendientes de este paciente."
        />
        <div className="mt-4">
          {activeApps.length === 0 ? (
            <EmptyState
              title="Sin turnos próximos"
              description="Cuando el paciente solicite o se le agende un turno, aparecerá acá."
              icon={<CalendarClock className="h-6 w-6" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeApps.map((appointment) => (
                <HistoryRow key={appointment.id} appointment={appointment} />
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle
          title="Historial"
          description="Turnos pasados, cancelados o rechazados."
        />
        <div className="mt-4">
          {history.length === 0 ? (
            <EmptyState
              title="Sin historial"
              description="Todavía no hay turnos anteriores para este paciente."
              icon={<CalendarClock className="h-6 w-6" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map((appointment) => (
                <HistoryRow key={appointment.id} appointment={appointment} />
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
