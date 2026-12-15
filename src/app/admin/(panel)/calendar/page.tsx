import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Clock4 } from "lucide-react";
import { Alert, Card, EmptyState, SectionTitle } from "@/components/ui";
import { StatusBadge } from "@/components/status-badge";
import { AppointmentRowActions } from "@/components/appointment-actions";
import { NewAppointmentButton } from "../appointments/new-appointment-dialog";
import {
  getAppointmentTypesAll,
  getAppointmentsInRange,
} from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import {
  formatDateLong,
  formatTime,
  localDateTimeToDate,
  toLocalDateKey,
  todayLocalKey,
} from "@/lib/datetime";
import { STATUS_META } from "@/lib/constants";
import type { AppointmentType, AppointmentWithRelations } from "@/lib/types";

export const metadata = { title: "Calendario" };

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

function buildCells(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<{ day: number; key: string } | null> = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, key: `${monthKey}-${String(day).padStart(2, "0")}` });
  }
  return cells;
}

export default async function AdminCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string | string[]; d?: string | string[] }>;
}) {
  const params = await searchParams;
  await requireAdmin();
  const todayKey = todayLocalKey();
  const rawMonth = typeof params.m === "string" ? params.m : "";
  const month = /^\d{4}-\d{2}$/.test(rawMonth)
    ? rawMonth
    : todayKey.slice(0, 7);
  const rawDay = typeof params.d === "string" ? params.d : "";
  const selectedDay = /^\d{4}-\d{2}-\d{2}$/.test(rawDay)
    ? rawDay
    : todayKey.startsWith(month)
      ? todayKey
      : `${month}-01`;

  const [year, monthNumber] = month.split("-").map(Number);
  const firstKey = `${month}-01`;
  const lastDay = new Date(year, monthNumber, 0).getDate();
  const lastKey = `${month}-${String(lastDay).padStart(2, "0")}`;
  const fromIso = localDateTimeToDate(firstKey, "00:00").toISOString();
  const toIso = new Date(
    localDateTimeToDate(lastKey, "00:00").getTime() + 86_400_000,
  ).toISOString();

  let appointments: AppointmentWithRelations[] = [];
  let types: AppointmentType[] = [];
  let loadError = false;

  try {
    [appointments, types] = await Promise.all([
      getAppointmentsInRange(fromIso, toIso),
      getAppointmentTypesAll(),
    ]);
  } catch (error) {
    console.error("calendar", error);
    loadError = true;
  }

  const activeTypes = types.filter((type) => type.is_active);
  const byDay = new Map<string, AppointmentWithRelations[]>();
  for (const appointment of appointments) {
    const key = toLocalDateKey(appointment.starts_at);
    const list = byDay.get(key) ?? [];
    list.push(appointment);
    byDay.set(key, list);
  }

  const cells = buildCells(month);
  const dayAppointments = (byDay.get(selectedDay) ?? []).sort((a, b) =>
    a.starts_at.localeCompare(b.starts_at),
  );

  function dayHref(key: string) {
    return `/admin/calendar?m=${month}&d=${key}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Calendario
          </h1>
          <p className="mt-0.5 text-sm capitalize text-slate-500">
            {monthLabel(month)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/calendar?m=${shiftMonth(month, -1)}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            aria-label="Mes anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link
            href={`/admin/calendar?m=${todayKey.slice(0, 7)}&d=${todayKey}`}
            className="inline-flex h-10 items-center rounded-xl bg-white px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            Hoy
          </Link>
          <Link
            href={`/admin/calendar?m=${shiftMonth(month, 1)}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            aria-label="Mes siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
          {!loadError ? (
            <NewAppointmentButton
              types={activeTypes}
              initialDate={selectedDay}
            />
          ) : null}
        </div>
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudo cargar el calendario. Revisá la configuración de Supabase.
        </Alert>
      ) : (
        <>
          <Card className="p-5 xl:hidden">
            <SectionTitle
              title="Agenda del mes"
              description="Lista de días con turnos para navegar más fácil desde el celular."
            />
            <div className="mt-3">
              {byDay.size === 0 ? (
                <EmptyState
                  title="Sin turnos este mes"
                  description="Elegí un día en el calendario o creá un turno manual."
                  icon={<CalendarDays className="h-6 w-6" />}
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {Array.from(byDay.entries())
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([key, items]) => {
                      const sorted = [...items].sort((a, b) =>
                        a.starts_at.localeCompare(b.starts_at),
                      );
                      const isSelected = key === selectedDay;
                      return (
                        <li key={key}>
                          <Link
                            href={dayHref(key)}
                            className={`flex flex-col gap-1 py-3 ${
                              isSelected ? "text-brand-700" : "text-slate-700"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-sm font-medium ${
                                  isSelected ? "text-brand-700" : "text-slate-900"
                                }`}
                              >
                                {formatDateLong(key)}
                                {key === todayKey ? (
                                  <span className="ml-2 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                                    Hoy
                                  </span>
                                ) : null}
                              </span>
                              <span className="text-xs text-slate-500">
                                {sorted.length} turno{sorted.length === 1 ? "" : "s"}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {sorted.map((appointment) => (
                                <span
                                  key={appointment.id}
                                  className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600 ring-1 ring-slate-100"
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${STATUS_META[appointment.status].dot}`}
                                  />
                                  {formatTime(appointment.starts_at)}{" "}
                                  {appointment.patient?.full_name?.split(" ")[0] ?? "—"}
                                </span>
                              ))}
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              )}
            </div>
          </Card>

          <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <Card className="overflow-hidden p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1">
              {cells.map((cell, index) => {
                if (!cell) return <div key={`empty-${index}`} />;
                const items = byDay.get(cell.key) ?? [];
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedDay;
                return (
                  <Link
                    key={cell.key}
                    href={dayHref(cell.key)}
                    className={`flex min-h-20 flex-col rounded-xl border p-1.5 transition sm:min-h-24 ${
                      isSelected
                        ? "border-brand-400 bg-brand-50/60 ring-1 ring-brand-300"
                        : isToday
                          ? "border-brand-200 bg-brand-50/30"
                          : "border-slate-100 hover:border-brand-200 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday
                          ? "bg-brand-600 text-white"
                          : "text-slate-700"
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="mt-1 flex flex-1 flex-col gap-0.5 overflow-hidden">
                      {items.slice(0, 3).map((appointment) => (
                        <span
                          key={appointment.id}
                          className="flex items-center gap-1 truncate text-[10px] leading-tight text-slate-600"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_META[appointment.status].dot}`}
                          />
                          <span className="font-medium text-slate-700">
                            {formatTime(appointment.starts_at)}
                          </span>
                          <span className="truncate">
                            {appointment.patient?.full_name?.split(" ")[0] ?? "—"}
                          </span>
                        </span>
                      ))}
                      {items.length > 3 ? (
                        <span className="text-[10px] font-medium text-brand-600">
                          +{items.length - 3} más
                        </span>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 px-1 pt-3 text-[11px] text-slate-500">
              {(Object.keys(STATUS_META) as Array<keyof typeof STATUS_META>).map(
                (status) => (
                  <span key={status} className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${STATUS_META[status].dot}`}
                    />
                    {STATUS_META[status].label}
                  </span>
                ),
              )}
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle
              title={formatDateLong(selectedDay)}
              description={`${dayAppointments.length} turno${
                dayAppointments.length === 1 ? "" : "s"
              } en la agenda`}
            />
            <div className="mt-4">
              {dayAppointments.length === 0 ? (
                <EmptyState
                  title="Sin turnos este día"
                  description="Podés crear un turno manual para esta fecha."
                  icon={<CalendarDays className="h-6 w-6" />}
                />
              ) : (
                <ul className="space-y-2">
                  {dayAppointments.map((appointment) => (
                    <li
                      key={appointment.id}
                      className="rounded-xl border border-slate-100 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                            <Clock4 className="h-3.5 w-3.5 text-brand-600" />
                            {formatTime(appointment.starts_at)}
                          </p>
                          {appointment.patient ? (
                            <Link
                              href={`/admin/patients/${appointment.patient.id}`}
                              className="mt-0.5 block truncate text-sm text-slate-700 hover:text-brand-700"
                            >
                              {appointment.patient.full_name}
                            </Link>
                          ) : (
                            <p className="mt-0.5 truncate text-sm text-slate-700">
                              Paciente
                            </p>
                          )}
                          <p className="truncate text-xs text-slate-500">
                            {appointment.appointment_type?.name ?? "Consulta"}
                          </p>
                        </div>
                        <StatusBadge status={appointment.status} />
                      </div>
                      <div className="mt-2 flex justify-end">
                        <AppointmentRowActions
                          appointmentId={appointment.id}
                          status={appointment.status}
                          typeId={appointment.appointment_type_id}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {!loadError ? (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <NewAppointmentButton
                  types={activeTypes}
                  initialDate={selectedDay}
                />
              </div>
            ) : null}
          </Card>
        </div>
        </>
      )}
    </div>
  );
}
