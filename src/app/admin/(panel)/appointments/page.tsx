import Link from "next/link";
import { Search, CalendarClock, ListChecks } from "lucide-react";
import { Alert, Card, EmptyState, Input } from "@/components/ui";
import { StatusBadge } from "@/components/status-badge";
import {
  AppointmentRowActions,
  RescheduleRequestActions,
} from "@/components/appointment-actions";
import { NewAppointmentButton } from "./new-appointment-dialog";
import {
  getAppointmentTypesAll,
  getPendingRescheduleRequests,
  searchAppointments,
} from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateLong,
  formatRelativeFrom,
  formatTime,
  toLocalDateKey,
} from "@/lib/datetime";
import type { AppointmentStatus } from "@/lib/constants";
import type {
  AppointmentType,
  AppointmentWithRelations,
  RescheduleRequestWithAppointment,
} from "@/lib/types";

export const metadata = { title: "Turnos" };

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: "", label: "Todos" },
  { value: "pending", label: "Pendientes" },
  { value: "confirmed", label: "Confirmados" },
  { value: "reschedule_pending", label: "Reprog. pendientes" },
  { value: "reschedule_confirmed", label: "Reprogramados" },
  { value: "cancelled", label: "Cancelados" },
];

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string | string[];
    q?: string | string[];
    tab?: string | string[];
    new?: string | string[];
  }>;
}) {
  const params = await searchParams;
  await requireAdmin();
  const status = typeof params.status === "string" ? params.status : "";
  const query = typeof params.q === "string" ? params.q : "";
  const tab = typeof params.tab === "string" ? params.tab : "appointments";
  const openNew = typeof params.new === "string" && params.new === "1";

  let types: AppointmentType[] = [];
  let appointments: AppointmentWithRelations[] = [];
  let reschedules: RescheduleRequestWithAppointment[] = [];
  let loadError = false;

  try {
    types = await getAppointmentTypesAll();
    if (tab === "reschedules") {
      reschedules = await getPendingRescheduleRequests();
    } else {
      appointments = await searchAppointments(query);
    }
  } catch (error) {
    console.error("appointments", error);
    loadError = true;
  }

  const activeTypes = types.filter((type) => type.is_active);
  const filtered = status
    ? appointments.filter((appointment) => appointment.status === status)
    : appointments;

  function statusHref(value: string) {
    const search = new URLSearchParams();
    if (value) search.set("status", value);
    if (query) search.set("q", query);
    const suffix = search.toString();
    return `/admin/appointments${suffix ? `?${suffix}` : ""}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Turnos
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Gestioná solicitudes, confirmaciones y reprogramaciones.
          </p>
        </div>
        {!loadError ? (
          <NewAppointmentButton types={activeTypes} defaultOpen={openNew} />
        ) : null}
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudieron cargar los turnos. Verificá la configuración de Supabase.
        </Alert>
      ) : null}

      <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
        <Link
          href="/admin/appointments"
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab !== "reschedules"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <ListChecks className="h-4 w-4" /> Turnos
        </Link>
        <Link
          href="/admin/appointments?tab=reschedules"
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === "reschedules"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <CalendarClock className="h-4 w-4" /> Reprogramaciones
          {reschedules.length > 0 ? (
            <span className="rounded-full bg-violet-100 px-1.5 text-xs font-semibold text-violet-700">
              {reschedules.length}
            </span>
          ) : null}
        </Link>
      </div>

      {tab === "reschedules" ? (
        <Card className="p-5">
          {reschedules.length === 0 ? (
            <EmptyState
              title="Sin solicitudes de reprogramación"
              description="Las solicitudes de los pacientes aparecerán acá."
              icon={<CalendarClock className="h-6 w-6" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {reschedules.map((request) => {
                const appointment = request.appointment;
                return (
                  <li
                    key={request.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {appointment?.patient?.full_name ?? "Paciente"}
                      </p>
                      {appointment ? (
                        <p className="mt-0.5 text-xs text-slate-500">
                          Original:{" "}
                          {formatDateLong(toLocalDateKey(appointment.starts_at))}{" "}
                          a las {formatTime(appointment.starts_at)}
                        </p>
                      ) : null}
                      <p className="mt-1 text-sm text-violet-700">
                        Solicitado:{" "}
                        {formatDateLong(toLocalDateKey(request.requested_starts_at))}{" "}
                        a las {formatTime(request.requested_starts_at)}
                      </p>
                      {request.note ? (
                        <p className="mt-1 text-xs text-slate-500">
                          “{request.note}”
                        </p>
                      ) : null}
                    </div>
                    <RescheduleRequestActions requestId={request.id} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <form
              action="/admin/appointments"
              className="relative w-full sm:max-w-xs"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                name="q"
                defaultValue={query}
                placeholder="Buscar por nombre o teléfono"
                className="pl-9"
              />
              {status ? <input type="hidden" name="status" value={status} /> : null}
            </form>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((filter) => (
                <Link
                  key={filter.value || "all"}
                  href={statusHref(filter.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition ${
                    status === filter.value
                      ? "bg-brand-600 text-white ring-brand-600"
                      : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {filter.label}
                </Link>
              ))}
            </div>
          </div>

          <Card className="p-5">
            {filtered.length === 0 ? (
              <EmptyState
                title="No hay turnos para mostrar"
                description="Probá con otro filtro o creá un turno manual."
                icon={<ListChecks className="h-6 w-6" />}
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {filtered.map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-start lg:justify-between"
                  >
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
                          {appointment.patient ? (
                            <Link
                              href={`/admin/patients/${appointment.patient.id}`}
                              className="text-sm font-medium text-slate-900 hover:text-brand-700"
                            >
                              {appointment.patient.full_name}
                            </Link>
                          ) : (
                            <p className="text-sm font-medium text-slate-900">
                              Paciente
                            </p>
                          )}
                          <StatusBadge
                            status={appointment.status as AppointmentStatus}
                          />
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateLong(toLocalDateKey(appointment.starts_at))} ·{" "}
                          {appointment.appointment_type?.name ?? "Consulta"}
                        </p>
                        {appointment.patient?.phone ? (
                          <p className="text-xs text-slate-400">
                            {appointment.patient.phone}
                          </p>
                        ) : null}
                        {appointment.description ? (
                          <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                            {appointment.description}
                          </p>
                        ) : null}
                        {appointment.admin_notes ? (
                          <p className="mt-1 text-xs text-amber-700">
                            Nota: {appointment.admin_notes}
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
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
