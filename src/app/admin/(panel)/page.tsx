import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  CalendarClock,
  ClipboardList,
  Plus,
  Settings2,
} from "lucide-react";
import { Alert, Card, EmptyState, SectionTitle } from "@/components/ui";
import { StatusBadge } from "@/components/status-badge";
import {
  AppointmentRowActions,
  RescheduleRequestActions,
} from "@/components/appointment-actions";
import { getDashboardData } from "@/server/queries";
import { PushSubscribeCard } from "./push-subscribe";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateLong,
  formatRelativeFrom,
  formatTime,
  toLocalDateKey,
  todayLocalKey,
} from "@/lib/datetime";

export const metadata = { title: "Panel" };

function StatCard({
  label,
  value,
  hint,
  icon,
  href,
  tone = "brand",
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  href: string;
  tone?: "brand" | "amber" | "violet" | "rose";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    rose: "bg-rose-50 text-rose-700",
  } as const;

  return (
    <Link
      href={href}
      className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-brand-200 hover:shadow-sm"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
            {label}
          </p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">
            {value}
          </p>
        </div>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-500">{hint}</p>
    </Link>
  );
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  let data;
  try {
    data = await getDashboardData();
  } catch (error) {
    console.error("dashboard", error);
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold text-slate-900">Panel</h1>
        <Alert variant="error">
          No se pudieron cargar los datos. Verificá que las migraciones de Supabase
          estén aplicadas y que las credenciales sean correctas.
        </Alert>
      </div>
    );
  }

  const todayKey = todayLocalKey();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Panel del consultorio
          </h1>
          <p className="mt-0.5 text-sm capitalize text-slate-500">
            {formatDateLong(todayKey)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/appointments?new=1"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Nuevo turno
          </Link>
          <Link
            href="/admin/calendar"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <CalendarDays className="h-4 w-4" /> Calendario
          </Link>
        </div>
      </div>

      {data.pendingCount > 0 || data.rescheduleRequests.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-amber-900">
            {data.pendingCount > 0 && data.rescheduleRequests.length > 0
              ? `Tenés ${data.pendingCount} solicitud(es) por confirmar y ${data.rescheduleRequests.length} reprogramación(es) por revisar.`
              : data.pendingCount > 0
                ? `Tenés ${data.pendingCount} solicitud(es) de turno esperando confirmación.`
                : `Tenés ${data.rescheduleRequests.length} solicitud(es) de reprogramación por revisar.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {data.pendingCount > 0 ? (
              <Link
                href="/admin/appointments?status=pending"
                className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Revisar solicitudes <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : null}
            {data.rescheduleRequests.length > 0 ? (
              <Link
                href="/admin/appointments?tab=reschedules"
                className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
              >
                Ver reprogramaciones
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Turnos hoy"
          value={data.today.length}
          hint="Activos en la agenda de hoy"
          icon={<CalendarDays className="h-5 w-5" />}
          href="/admin/calendar"
        />
        <StatCard
          label="Pendientes"
          value={data.pendingCount}
          hint="Esperando confirmación"
          icon={<ClipboardList className="h-5 w-5" />}
          href="/admin/appointments?status=pending"
          tone="amber"
        />
        <StatCard
          label="Reprogramaciones"
          value={data.rescheduleRequests.length}
          hint="Solicitudes por revisar"
          icon={<CalendarClock className="h-5 w-5" />}
          href="/admin/appointments?tab=reschedules"
          tone="violet"
        />
        <StatCard
          label="Avisos sin leer"
          value={data.unreadCount}
          hint="Notificaciones del panel"
          icon={<Bell className="h-5 w-5" />}
          href="/admin/notifications"
          tone="rose"
        />
      </div>

      {data.rescheduleRequests.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 bg-violet-50/50 px-5 py-3">
            <SectionTitle
              title="Reprogramaciones pendientes"
              description="El horario solicitado está reservado provisionalmente hasta resolver."
            />
          </div>
          <ul className="divide-y divide-slate-100">
            {data.rescheduleRequests.map((request) => {
              const appointment = request.appointment;
              const requestedKey = toLocalDateKey(request.requested_starts_at);
              return (
                <li
                  key={request.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {appointment?.patient?.full_name ?? "Paciente"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Actual: {appointment ? formatDateLong(toLocalDateKey(appointment.starts_at)) : "—"}{" "}
                      {appointment ? `a las ${formatTime(appointment.starts_at)}` : ""}
                    </p>
                    <p className="mt-1 text-sm text-violet-700">
                      Solicitado: {formatDateLong(requestedKey)} a las{" "}
                      {formatTime(request.requested_starts_at)}
                    </p>
                    {request.note ? (
                      <p className="mt-1 text-xs text-slate-500">“{request.note}”</p>
                    ) : null}
                  </div>
                  <RescheduleRequestActions requestId={request.id} />
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle
            title="Solicitudes por confirmar"
            description="Turnos pendientes solicitados desde la web."
            action={
              <Link
                href="/admin/appointments?status=pending"
                className="text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Ver todas
              </Link>
            }
          />
          <div className="mt-4">
            {data.pending.length === 0 ? (
              <EmptyState
                title="No hay solicitudes pendientes"
                description="Las nuevas solicitudes aparecerán acá."
                icon={<ClipboardList className="h-6 w-6" />}
              />
            ) : (
              <ul className="space-y-2">
                {data.pending.slice(0, 6).map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex flex-col gap-2 rounded-xl border border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      {appointment.patient ? (
                        <Link
                          href={`/admin/patients/${appointment.patient.id}`}
                          className="block truncate text-sm font-medium text-slate-900 hover:text-brand-700"
                        >
                          {appointment.patient.full_name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-medium text-slate-900">
                          Paciente
                        </p>
                      )}
                      <p className="text-xs text-slate-500">
                        {formatDateLong(toLocalDateKey(appointment.starts_at))} a
                        las {formatTime(appointment.starts_at)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {appointment.appointment_type?.name ?? "Consulta"}
                      </p>
                    </div>
                    <AppointmentRowActions
                      appointmentId={appointment.id}
                      status={appointment.status}
                      messageKind="pending"
                      typeId={appointment.appointment_type_id}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <SectionTitle
            title="Agenda de hoy"
            description="Turnos activos del día."
            action={
              <Link
                href="/admin/calendar"
                className="text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Calendario
              </Link>
            }
          />
          <div className="mt-4">
            {data.today.length === 0 ? (
              <EmptyState
                title="Sin turnos para hoy"
                description="Podés crear un turno manual desde el calendario."
                icon={<CalendarDays className="h-6 w-6" />}
              />
            ) : (
              <ul className="space-y-2">
                {data.today.map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
                  >
                    <div className="flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-800">
                      <span className="text-sm font-semibold leading-none">
                        {formatTime(appointment.starts_at)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      {appointment.patient ? (
                        <Link
                          href={`/admin/patients/${appointment.patient.id}`}
                          className="block truncate text-sm font-medium text-slate-900 hover:text-brand-700"
                        >
                          {appointment.patient.full_name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-medium text-slate-900">
                          Paciente
                        </p>
                      )}
                      <p className="truncate text-xs text-slate-500">
                        {appointment.appointment_type?.name ?? "Consulta"}
                      </p>
                    </div>
                    <StatusBadge status={appointment.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle
            title="Próximos turnos confirmados"
            description="Los siguientes compromisos agendados."
            action={
              <Link
                href="/admin/appointments"
                className="text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Ver turnos
              </Link>
            }
          />
          <div className="mt-4">
            {data.upcoming.length === 0 ? (
              <EmptyState title="Sin turnos próximos" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.upcoming.slice(0, 6).map((appointment) => (
                  <li
                    key={appointment.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      {appointment.patient ? (
                        <Link
                          href={`/admin/patients/${appointment.patient.id}`}
                          className="block truncate text-sm font-medium text-slate-900 hover:text-brand-700"
                        >
                          {appointment.patient.full_name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-medium text-slate-900">
                          Paciente
                        </p>
                      )}
                      <p className="text-xs text-slate-500">
                        {formatDateLong(toLocalDateKey(appointment.starts_at))} ·{" "}
                        {formatTime(appointment.starts_at)}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatRelativeFrom(appointment.starts_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <SectionTitle
            title="Avisos recientes"
            description="Movimientos y recordatorios del panel."
            action={
              <Link
                href="/admin/notifications"
                className="text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Ver todos
              </Link>
            }
          />
          <div className="mt-4">
            {data.notifications.length === 0 ? (
              <EmptyState
                title="Sin avisos"
                icon={<Bell className="h-6 w-6" />}
              />
            ) : (
              <ul className="space-y-2">
                {data.notifications.slice(0, 5).map((notification) => (
                  <li
                    key={notification.id}
                    className="rounded-xl border border-slate-100 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900">
                        {notification.title}
                      </p>
                      {!notification.is_read ? (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {notification.body}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <SectionTitle title="Accesos rápidos" />
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Link
            href="/admin/appointments?new=1"
            className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-200 hover:bg-brand-50/40"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-brand-600" /> Crear turno manual
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300" />
          </Link>
          <Link
            href="/admin/availability"
            className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-200 hover:bg-brand-50/40"
          >
            <span className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-brand-600" /> Horarios y bloqueos
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300" />
          </Link>
          <Link
            href="/admin/reminders"
            className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 text-sm font-medium text-slate-700 hover:border-brand-200 hover:bg-brand-50/40"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-brand-600" /> Recordatorios
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300" />
          </Link>
        </div>
        </Card>
        <PushSubscribeCard />
      </div>
    </div>
  );
}
