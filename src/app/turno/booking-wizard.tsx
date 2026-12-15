"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  fetchDaySlots,
  fetchMonthAvailability,
  createBooking,
} from "@/server/public-actions";
import type { AppointmentType } from "@/lib/types";
import { Alert, Button, Card, Input, Label, Textarea, cn } from "@/components/ui";
import { formatDateLong } from "@/lib/datetime";
import { WEEKDAY_SHORT } from "@/lib/constants";

type Step = 1 | 2 | 3 | 4 | "success";

const STEPS = [
  { id: 1, label: "Fecha" },
  { id: 2, label: "Horario" },
  { id: 3, label: "Datos" },
  { id: 4, label: "Confirmar" },
] as const;

function monthLabel(monthKey: string): string {
  const safe = new Date(`${monthKey}-15T12:00:00`);
  return new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Cordoba",
  }).format(safe);
}

function buildCalendar(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const offset = (first.getDay() + 6) % 7; // lunes primero
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<{ day: number; key: string } | null> = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      day,
      key: `${monthKey}-${String(day).padStart(2, "0")}`,
    });
  }
  return cells;
}

function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function BookingWizard({
  types,
  todayKey,
  maxDateKey,
  initialMonth,
}: {
  types: AppointmentType[];
  todayKey: string;
  maxDateKey: string;
  initialMonth: string;
}) {
  const [step, setStep] = useState<Step>(1);
  const [typeId, setTypeId] = useState(types[0]?.id ?? "");
  const [month, setMonth] = useState(initialMonth);
  const [monthSlots, setMonthSlots] = useState<Record<string, string[]> | null>(
    null,
  );
  const [monthLoading, setMonthLoading] = useState(true);
  const [monthError, setMonthError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [daySlots, setDaySlots] = useState<string[] | null>(null);
  const [dayLoading, setDayLoading] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", description: "" });
  const [honeypot, setHoneypot] = useState("");
  const [formLoadedAt, setFormLoadedAt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const monthReq = useRef(0);

  const selectedType = types.find((type) => type.id === typeId);

  useEffect(() => {
    if (!typeId) return;
    let cancelled = false;
    const requestId = ++monthReq.current;
    setMonthLoading(true);
    setMonthError(null);

    fetchMonthAvailability(month, typeId)
      .then((response) => {
        if (cancelled || requestId !== monthReq.current) return;
        if (response.ok && response.slotsByDate) {
          setMonthSlots(response.slotsByDate);
        } else {
          setMonthSlots({});
          setMonthError(response.error ?? "No pudimos cargar la disponibilidad.");
        }
      })
      .catch(() => {
        if (cancelled) return;
        setMonthSlots({});
        setMonthError("No pudimos cargar la disponibilidad.");
      })
      .finally(() => {
        if (!cancelled && requestId === monthReq.current) {
          setMonthLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [month, typeId]);

  useEffect(() => {
    if (!selectedDate || !typeId) return;
    let cancelled = false;
    setDayLoading(true);
    setDaySlots(null);
    setSelectedTime(null);

    fetchDaySlots(selectedDate, typeId)
      .then((response) => {
        if (cancelled) return;
        setDaySlots(response.ok ? (response.slots ?? []) : []);
        if (!response.ok && response.error) setError(response.error);
      })
      .catch(() => {
        if (!cancelled) setDaySlots([]);
      })
      .finally(() => {
        if (!cancelled) setDayLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, typeId]);

  function changeType(id: string) {
    setTypeId(id);
    setSelectedDate(null);
    setSelectedTime(null);
    setDaySlots(null);
    setStep(1);
    setError(null);
  }

  function pickDate(dateKey: string) {
    setSelectedDate(dateKey);
    setError(null);
    setStep(2);
  }

  function goToForm() {
    if (!selectedTime) return;
    setFormLoadedAt(Date.now());
    setError(null);
    setStep(3);
  }

  async function submitBooking() {
    if (!selectedDate || !selectedTime) return;
    setSubmitting(true);
    setError(null);

    try {
      const response = await createBooking({
        typeId,
        date: selectedDate,
        time: selectedTime,
        name: form.name,
        phone: form.phone,
        description: form.description,
        honeypot,
        formLoadedAt,
      });

      if (response.ok) {
        setStep("success");
      } else {
        setError(response.error ?? "No pudimos enviar la solicitud.");
      }
    } catch {
      setError("No pudimos enviar la solicitud. Intentá nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetAll() {
    setStep(1);
    setSelectedDate(null);
    setSelectedTime(null);
    setDaySlots(null);
    setMonthSlots(null);
    setForm({ name: "", phone: "", description: "" });
    setError(null);
    setMonth(initialMonth);
  }

  if (types.length === 0) {
    return (
      <Card className="p-6">
        <Alert variant="warning">
          No hay tipos de consulta disponibles para solicitar online en este
          momento. Por favor, comunicate con el consultorio.
        </Alert>
      </Card>
    );
  }

  if (step === "success") {
    return (
      <Card className="animate-scale-in p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-slate-900">
            ¡Solicitud enviada!
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            Todos los turnos solicitados online quedan <strong>pendientes</strong>{" "}
            hasta que el Dr. Mario Krause los confirme. Tu horario queda
            reservado mientras esperás la confirmación, y cuando la apruebe te
            llegará el aviso por WhatsApp. Cuando confirmemos tu turno, te
            enviaremos un enlace para gestionarlo (cancelar o reprogramar).
          </p>

          {selectedDate && selectedTime ? (
            <div className="mt-5 w-full max-w-sm rounded-xl bg-slate-50 p-4 text-left text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Fecha</span>
                <span className="font-medium text-slate-900">
                  {formatDateLong(selectedDate)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Horario</span>
                <span className="font-medium text-slate-900">{selectedTime}</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Estado</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
                  Pendiente de confirmación
                </span>
              </div>
            </div>
          ) : null}

          <Button className="mt-6" onClick={resetAll} variant="secondary">
            Solicitar otro turno
          </Button>
        </div>
      </Card>
    );
  }

  const cells = buildCalendar(month);
  const todayMonth = todayKey.slice(0, 7);
  const maxMonth = maxDateKey.slice(0, 7);
  const canGoPrev = month > todayMonth;
  const canGoNext = month < maxMonth;
  const morning = (daySlots ?? []).filter((t) => t < "12:00");
  const afternoon = (daySlots ?? []).filter((t) => t >= "12:00");

  return (
    <Card className="overflow-hidden">
      {/* Progreso */}
      <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-6">
        <ol className="flex items-center justify-between gap-2 text-xs sm:text-sm">
          {STEPS.map((item, index) => {
            const numericStep = typeof step === "number" ? step : 5;
            const active = numericStep === item.id;
            const done = numericStep > item.id;
            return (
              <li key={item.id} className="flex flex-1 items-center gap-2">
                <span
                  className={cn(
                    "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                    done
                      ? "bg-emerald-500 text-white"
                      : active
                        ? "bg-brand-600 text-white"
                        : "bg-white text-slate-400 ring-1 ring-slate-200",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : item.id}
                </span>
                <span
                  className={cn(
                    "hidden sm:inline",
                    active
                      ? "font-medium text-slate-900"
                      : "text-slate-400",
                  )}
                >
                  {item.label}
                </span>
                {index < STEPS.length - 1 ? (
                  <span className="hidden h-px flex-1 bg-slate-200 sm:block" />
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="p-4 sm:p-6">
        {error ? (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        ) : null}

        {/* PASO 1 */}
        {step === 1 ? (
          <div className="animate-fade-in">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Elegí el tipo de consulta y la fecha
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Solo se muestran las fechas con horarios disponibles. La
                  solicitud queda pendiente hasta que el Dr. la confirme.
                </p>
              </div>
              {types.length > 1 ? (
                <div className="sm:w-64">
                  <Label htmlFor="tipo">Tipo de consulta</Label>
                  <select
                    id="tipo"
                    value={typeId}
                    onChange={(event) => changeType(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-300 focus:ring-4 focus:ring-brand-100"
                  >
                    {types.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name} ({type.duration_minutes} min)
                      </option>
                    ))}
                  </select>
                </div>
              ) : selectedType ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                  <Clock className="h-3.5 w-3.5" />
                  {selectedType.name} · {selectedType.duration_minutes} min
                </span>
              ) : null}
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between">
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                  disabled={!canGoPrev || monthLoading}
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="flex items-center gap-2 text-sm font-semibold capitalize text-slate-900">
                  <CalendarDays className="h-4 w-4 text-brand-600" />
                  {monthLabel(month)}
                </div>
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                  disabled={!canGoNext || monthLoading}
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
                {[1, 2, 3, 4, 5, 6, 0].map((weekday) => (
                  <span key={weekday}>{WEEKDAY_SHORT[weekday]}</span>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1">
                {cells.map((cell, index) => {
                  if (!cell) return <div key={`empty-${index}`} />;
                  const slots = monthSlots?.[cell.key] ?? [];
                  const available = slots.length > 0;
                  const disabled =
                    cell.key < todayKey || cell.key > maxDateKey || !available;
                  const isSelected = selectedDate === cell.key;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={disabled || monthLoading}
                      onClick={() => pickDate(cell.key)}
                      className={cn(
                        "relative flex h-11 flex-col items-center justify-center rounded-xl text-sm transition sm:h-12",
                        isSelected
                          ? "bg-brand-600 font-semibold text-white shadow-sm"
                          : available
                            ? "bg-brand-50/70 font-medium text-brand-800 hover:bg-brand-100"
                            : "text-slate-300",
                        cell.key === todayKey && !isSelected
                          ? "ring-1 ring-brand-300"
                          : "",
                      )}
                    >
                      {cell.day}
                      {available ? (
                        <span
                          className={cn(
                            "mt-0.5 h-1 w-1 rounded-full",
                            isSelected ? "bg-white" : "bg-brand-500",
                          )}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-center gap-4 text-xs text-slate-500">
                {monthLoading ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Cargando disponibilidad…
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-brand-500" />
                      Con horarios
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-slate-200" />
                      Sin disponibilidad
                    </span>
                  </>
                )}
              </div>
              {monthError ? (
                <Alert variant="error" className="mt-2">
                  {monthError}
                </Alert>
              ) : null}
            </div>

            {selectedDate ? (
              <div className="mt-4 flex flex-col items-stretch justify-between gap-3 rounded-xl bg-brand-50/60 p-4 sm:flex-row sm:items-center">
                <p className="text-sm text-brand-900">
                  <span className="font-medium">Fecha elegida:</span>{" "}
                  {formatDateLong(selectedDate)}
                </p>
                <Button onClick={() => setStep(2)}>
                  Ver horarios <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* PASO 2 */}
        {step === 2 ? (
          <div className="animate-fade-in">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
              <ArrowLeft className="h-4 w-4" /> Cambiar fecha
            </button>

            <h2 className="mt-3 text-lg font-semibold text-slate-900">
              Elegí el horario
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {selectedDate ? formatDateLong(selectedDate) : ""} ·{" "}
              {selectedType?.duration_minutes} minutos
            </p>

            {dayLoading ? (
              <div className="mt-6 flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Cargando
                horarios…
              </div>
            ) : daySlots && daySlots.length === 0 ? (
              <div className="mt-6">
                <Alert variant="warning">
                  No quedan horarios disponibles para este día. Elegí otra
                  fecha.
                </Alert>
                <Button className="mt-4" variant="secondary" onClick={() => setStep(1)}>
                  Volver al calendario
                </Button>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {[
                  { title: "Mañana", slots: morning },
                  { title: "Tarde", slots: afternoon },
                ].map((group) =>
                  group.slots.length > 0 ? (
                    <div key={group.title}>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {group.title}
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {group.slots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setSelectedTime(slot)}
                            className={cn(
                              "h-11 rounded-xl text-sm font-medium transition",
                              selectedTime === slot
                                ? "bg-brand-600 text-white shadow-sm"
                                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-brand-50",
                            )}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null,
                )}

                <div className="flex flex-col items-stretch justify-end gap-3 sm:flex-row">
                  <Button
                    onClick={goToForm}
                    disabled={!selectedTime}
                    className="sm:w-auto"
                  >
                    Continuar <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* PASO 3 */}
        {step === 3 ? (
          <div className="animate-fade-in">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
              <ArrowLeft className="h-4 w-4" /> Cambiar horario
            </button>

            <h2 className="mt-3 text-lg font-semibold text-slate-900">
              Completá tus datos
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Usamos estos datos únicamente para gestionar tu turno.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="nombre" required>
                  Nombre y apellido
                </Label>
                <Input
                  id="nombre"
                  autoComplete="name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  placeholder="Ej: Ana Pérez"
                  maxLength={120}
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="telefono" required>
                  Número de WhatsApp
                </Label>
                <Input
                  id="telefono"
                  inputMode="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, phone: event.target.value }))
                  }
                  placeholder="Ej: 3743 123456"
                  maxLength={30}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Lo usaremos para enviarte la confirmación del turno.
                </p>
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="motivo">Motivo de consulta (opcional)</Label>
                <Textarea
                  id="motivo"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Podés contarnos brevemente el motivo"
                  maxLength={500}
                />
                <p className="mt-1 text-xs text-slate-500">
                  No incluyas historias clínicas ni diagnósticos.
                </p>
              </div>

              {/* Honeypot anti-spam */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="empresa">Empresa</label>
                <input
                  id="empresa"
                  name="empresa"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(event) => setHoneypot(event.target.value)}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-col items-stretch justify-end gap-3 sm:flex-row">
              <Button
                onClick={() => {
                  if (!form.name.trim() || form.phone.trim().length < 6) {
                    setError("Completá tu nombre y un número de WhatsApp válido.");
                    return;
                  }
                  setError(null);
                  setStep(4);
                }}
              >
                Revisar solicitud <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}

        {/* PASO 4 */}
        {step === 4 ? (
          <div className="animate-fade-in">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
              <ArrowLeft className="h-4 w-4" /> Editar datos
            </button>

            <h2 className="mt-3 text-lg font-semibold text-slate-900">
              Confirmá tu solicitud
            </h2>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Nombre</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {form.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Fecha</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {selectedDate ? formatDateLong(selectedDate) : ""}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Horario</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {selectedTime}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Tipo</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {selectedType?.name} ({selectedType?.duration_minutes} min)
                  </dd>
                </div>
                {form.description.trim() ? (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Motivo</dt>
                    <dd className="max-w-[60%] text-right text-slate-700">
                      {form.description}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <Alert variant="warning" className="mt-4">
              <strong>Importante:</strong> al enviar la solicitud, el turno
              todavía NO queda confirmado. El Dr. Mario Krause deberá confirmar
              la               disponibilidad y te avisará por WhatsApp. Una vez enviada, tu
              horario queda reservado como pendiente mientras esperás la
              confirmación.
            </Alert>

            <div className="mt-5 flex flex-col-reverse items-stretch justify-end gap-3 sm:flex-row">
              <Button variant="secondary" onClick={() => setStep(3)}>
                Volver
              </Button>
              <Button onClick={submitBooking} loading={submitting}>
                <Send className="h-4 w-4" />
                Enviar solicitud
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-center gap-2 border-t border-slate-100 bg-white px-4 py-3 text-xs text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5" />
        Tus datos se usan solo para gestionar el turno.
      </div>
    </Card>
  );
}
