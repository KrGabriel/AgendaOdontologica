import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { BrandMark } from "@/components/brand";
import { Card } from "@/components/ui";
import { CLINIC, WEEKDAY_LABELS } from "@/lib/constants";
import { normalizeTimeString } from "@/lib/datetime";
import { getWeeklySchedules } from "@/server/queries";
import { listPublicAppointmentTypes } from "@/server/availability";
import type { AppointmentType, WeeklySchedule } from "@/lib/types";

export const metadata = {
  title: "Inicio",
};

async function loadData(): Promise<{
  schedules: WeeklySchedule[];
  types: AppointmentType[];
}> {
  try {
    const [schedules, types] = await Promise.all([
      getWeeklySchedules(),
      listPublicAppointmentTypes(),
    ]);
    return { schedules, types };
  } catch {
    return { schedules: [], types: [] };
  }
}

function scheduleForDay(schedules: WeeklySchedule[], weekday: number) {
  return schedules
    .filter((s) => s.weekday === weekday && s.is_active)
    .map((s) => ({
      start: normalizeTimeString(s.start_time),
      end: normalizeTimeString(s.end_time),
    }))
    .sort((a, b) => a.start.localeCompare(b.start));
}

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { schedules, types } = await loadData();
  const dayOrder = [1, 2, 3, 4, 5, 6, 0];

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 via-white to-canvas" />
          <div className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full bg-brand-100/70 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 top-40 -z-10 h-72 w-72 rounded-full bg-emerald-100/50 blur-3xl" />

          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
            <div className="animate-fade-in">
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-200">
                <Sparkles className="h-3.5 w-3.5" />
                Agenda online · Jardín América
              </span>
              <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
                Tu salud dental,
                <span className="text-brand-700"> en agenda.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Solicitá tu turno odontológico con el {CLINIC.professional}{" "}
                de forma simple y rápida. Elegí día y horario, enviá tu
                solicitud y el profesional confirmará la disponibilidad.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/turno"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-base font-medium text-white shadow-sm transition hover:bg-brand-700"
                >
                  <CalendarPlus className="h-5 w-5" />
                  Solicitar turno
                </Link>
                <a
                  href={CLINIC.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-base font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50"
                >
                  <MapPin className="h-5 w-5" />
                  Ver ubicación
                </a>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Datos protegidos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-brand-600" />
                  Confirmación personal
                </span>
              </div>
            </div>

            <div className="relative animate-fade-in">
              <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-white/60 blur-xl" />
              <Card className="overflow-hidden">
                <div className="bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white">
                  <div className="flex items-center gap-3">
                    <BrandMark className="h-12 w-12 bg-white/15 text-white" />
                    <div>
                      <p className="text-lg font-semibold">{CLINIC.professional}</p>
                      <p className="text-sm text-brand-100">{CLINIC.specialty}</p>
                    </div>
                  </div>
                  <p className="mt-4 inline-flex items-start gap-2 text-sm text-brand-50">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                    {CLINIC.address}
                  </p>
                </div>
                <div className="p-6">
                  <p className="text-sm font-medium text-slate-900">
                    Horarios habituales
                  </p>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {dayOrder.map((weekday) => {
                      const ranges = scheduleForDay(schedules, weekday);
                      return (
                        <li
                          key={weekday}
                          className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1.5 last:border-0"
                        >
                          <span className="text-slate-500">
                            {WEEKDAY_LABELS[weekday]}
                          </span>
                          <span className="text-right text-slate-800">
                            {ranges.length === 0
                              ? "Cerrado"
                              : ranges
                                  .map((r) => `${r.start} a ${r.end}`)
                                  .join(" · ")}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {schedules.length === 0 ? (
                    <p className="mt-3 text-xs text-amber-600">
                      Los horarios se muestran cuando el sistema está
                      configurado con la base de datos.
                    </p>
                  ) : null}
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Información */}
        <section id="informacion" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <Card className="p-6">
              <Stethoscope className="h-7 w-7 text-brand-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Profesional
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {CLINIC.professional} · {CLINIC.specialty}. Atención
                personalizada en un consultorio cómodo y seguro.
              </p>
            </Card>
            <Card className="p-6">
              <MapPin className="h-7 w-7 text-brand-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Ubicación
              </h2>
              <p className="mt-1 text-sm text-slate-600">{CLINIC.address}</p>
              <a
                href={CLINIC.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800"
              >
                Abrir en Google Maps <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </Card>
            <Card className="p-6">
              <CalendarCheck2 className="h-7 w-7 text-brand-600" />
              <h2 className="mt-3 text-base font-semibold text-slate-900">
                Cómo solicitar
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Entrá a “Solicitar turno”, elegí fecha, horario y completá tus
                datos. La solicitud queda pendiente hasta que el profesional la
                confirme.
              </p>
            </Card>
          </div>
        </section>

        {/* Cómo solicitar */}
        <section
          id="como-solicitar"
          className="border-y border-slate-200 bg-white"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                Solicitar un turno es muy simple
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Sin registro ni contraseñas. Solo necesitás tu nombre y un
                número de WhatsApp.
              </p>
            </div>

            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  title: "Elegí el día",
                  text: "El calendario muestra únicamente las fechas con disponibilidad.",
                },
                {
                  title: "Elegí el horario",
                  text: "Los horarios se ajustan al tipo de consulta y a la agenda real.",
                },
                {
                  title: "Completá tus datos",
                  text: "Nombre, WhatsApp y, si querés, un motivo de consulta.",
                },
                {
                  title: "Esperá la confirmación",
                  text: "La solicitud queda pendiente hasta que el Dr. la confirme.",
                },
              ].map((step, index) => (
                <li key={step.title}>
                  <Card className="h-full p-5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                      {index + 1}
                    </span>
                    <h3 className="mt-3 text-sm font-semibold text-slate-900">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{step.text}</p>
                  </Card>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex justify-center">
              <Link
                href="/turno"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-base font-medium text-white shadow-sm transition hover:bg-brand-700"
              >
                Comenzar solicitud
                <ArrowRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </section>

        {/* Horarios y tipos */}
        <section id="horarios" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-lg font-semibold text-slate-900">
                Horarios de atención
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Los horarios pueden variar por excepciones o feriados.
              </p>
              <ul className="mt-4 space-y-2 text-sm">
                {dayOrder.map((weekday) => {
                  const ranges = scheduleForDay(schedules, weekday);
                  return (
                    <li
                      key={weekday}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="text-slate-600">
                        {WEEKDAY_LABELS[weekday]}
                      </span>
                      <span
                        className={
                          ranges.length === 0
                            ? "font-medium text-slate-400"
                            : "font-medium text-slate-800"
                        }
                      >
                        {ranges.length === 0
                          ? "Cerrado"
                          : ranges
                              .map((r) => `${r.start} a ${r.end}`)
                              .join(" · ")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card className="p-6">
              <h2 className="text-lg font-semibold text-slate-900">
                Tipos de consulta
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                La duración determina los horarios disponibles.
              </p>
              <ul className="mt-4 space-y-3">
                {types.length === 0 ? (
                  <li className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                    Consultá los tipos de consulta disponibles al solicitar tu
                    turno.
                  </li>
                ) : (
                  types.map((type) => (
                    <li
                      key={type.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {type.name}
                        </p>
                        {type.description ? (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {type.description}
                          </p>
                        ) : null}
                      </div>
                      <span className="whitespace-nowrap rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
                        {type.duration_minutes} min
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </Card>
          </div>

          <Card className="mt-6 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  ¿Ya tenés un turno?
                </p>
                <p className="text-sm text-slate-600">
                  Usá el enlace de tu mensaje de confirmación para cancelar o
                  solicitar una reprogramación.
                </p>
              </div>
            </div>
            <Link
              href="/turno"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              <MessageCircle className="h-4 w-4" />
              Solicitar turno
            </Link>
          </Card>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
