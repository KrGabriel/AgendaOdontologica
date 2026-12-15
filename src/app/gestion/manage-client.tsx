"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import {
  cancelByToken,
  fetchManageDay,
  fetchManageMonth,
  submitReschedule,
} from "@/server/public-actions";
import type { AppointmentStatus } from "@/lib/constants";
import { Alert, Button, Card, Textarea, cn } from "@/components/ui";
import { formatDateLong } from "@/lib/datetime";
import { WEEKDAY_SHORT } from "@/lib/constants";

type Mode = "idle" | "cancel" | "reschedule" | "cancelled" | "rescheduled";

function monthLabel(monthKey: string): string {
  const safe = new Date(`${monthKey}-15T12:00:00`);
  return new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Cordoba",
  }).format(safe);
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

function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function ManageClient({
  token,
  patientName,
  dateKey,
  time,
  typeName,
  status,
  reschedulePending,
  todayKey,
  maxDateKey,
}: {
  token: string;
  patientName: string;
  dateKey: string;
  time: string;
  typeName: string;
  status: AppointmentStatus;
  reschedulePending: boolean;
  todayKey: string;
  maxDateKey: string;
}) {
  const [mode, setMode] = useState<Mode>("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState(todayKey.slice(0, 7));
  const [monthSlots, setMonthSlots] = useState<Record<string, string[]> | null>(
    null,
  );
  const [monthLoading, setMonthLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [daySlots, setDaySlots] = useState<string[] | null>(null);
  const [dayLoading, setDayLoading] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const active = status === "confirmed" || status === "reschedule_confirmed";

  useEffect(() => {
    if (mode !== "reschedule") return;
    let cancelled = false;
    setMonthLoading(true);
    setError(null);
    fetchManageMonth({ token, month })
      .then((response) => {
        if (cancelled) return;
        if (response.ok && response.slotsByDate) {
          setMonthSlots(response.slotsByDate);
        } else {
          setMonthSlots({});
          setError(response.error ?? "No pudimos cargar la disponibilidad.");
        }
      })
      .catch(() => {
        if (!cancelled) setMonthSlots({});
      })
      .finally(() => {
        if (!cancelled) setMonthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, month, token]);

  useEffect(() => {
    if (mode !== "reschedule" || !selectedDate) return;
    let cancelled = false;
    setDayLoading(true);
    setDaySlots(null);
    setSelectedTime(null);
    fetchManageDay({ token, date: selectedDate })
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
  }, [mode, selectedDate, token]);

  async function handleCancel() {
    setBusy(true);
    setError(null);
    const response = await cancelByToken(token);
    setBusy(false);
    if (response.ok) {
      setMode("cancelled");
    } else {
      setError(response.error ?? "No pudimos cancelar el turno.");
    }
  }

  async function handleReschedule() {
    if (!selectedDate || !selectedTime) return;
    setBusy(true);
    setError(null);
    const response = await submitReschedule({
      token,
      date: selectedDate,
      time: selectedTime,
      note,
    });
    setBusy(false);
    if (response.ok) {
      setMode("rescheduled");
    } else {
      setError(response.error ?? "No pudimos solicitar la reprogramación.");
    }
  }

  if (mode === "cancelled") {
    return (
      <Card className="animate-scale-in p-6 text-center">
        <div className="flex flex-col items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Turno cancelado
          </h2>
          <p className="mt-2 max-w-sm text-sm text-slate-600">
            Tu turno fue cancelado correctamente y el horario quedó liberado. El
            consultorio fue notificado.
          </p>
        </div>
      </Card>
    );
  }

  if (mode === "rescheduled") {
    return (
      <Card className="animate-scale-in p-6 text-center">
        <div className="flex flex-col items-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
            <RotateCcw className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Solicitud de reprogramación enviada
          </h2>
          <p className="mt-2 max-w-sm text-sm text-slate-600">
            Tu pedido para el {selectedDate ? formatDateLong(selectedDate) : ""} a
            las {selectedTime} fue enviado. El Dr. Mario Krause debe aprobarlo.
            Tu turno original sigue vigente hasta entonces.
          </p>
        </div>
      </Card>
    );
  }

  const cells = buildCells(month);
  const todayMonth = todayKey.slice(0, 7);
  const maxMonth = maxDateKey.slice(0, 7);

  return (
    <div className="space-y-4">
      {error ? <Alert variant="error">{error}</Alert> : null}

      <Card className="p-6">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-slate-500">Hola, {patientName}</p>
          <h2 className="text-lg font-semibold text-slate-900">
            {formatDateLong(dateKey)} a las {time}
          </h2>
          <p className="text-sm text-slate-500">
            {typeName} · Turno {status === "confirmed" || status === "reschedule_confirmed" ? "confirmado" : "pendiente"}
          </p>
        </div>

        {reschedulePending ? (
          <Alert variant="info" className="mt-4">
            Ya tenés una solicitud de reprogramación pendiente. Esperá la
            respuesta del profesional.
          </Alert>
        ) : null}

        {!active && !reschedulePending ? (
          <Alert variant="warning" className="mt-4">
            Este turno no está en un estado que permita reprogramarlo. Podés
            consultar con el consultorio.
          </Alert>
        ) : null}

        {mode === "idle" ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Button
              variant="secondary"
              onClick={() => {
                setError(null);
                setMode("reschedule");
              }}
              disabled={reschedulePending || !active}
            >
              <RotateCcw className="h-4 w-4" />
              Solicitar reprogramación
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setError(null);
                setMode("cancel");
              }}
            >
              <XCircle className="h-4 w-4" />
              Cancelar turno
            </Button>
          </div>
        ) : null}

        {mode === "cancel" ? (
          <div className="mt-5 rounded-xl bg-rose-50/70 p-4 ring-1 ring-rose-200">
            <p className="text-sm font-medium text-rose-900">
              ¿Confirmás la cancelación del turno?
            </p>
            <p className="mt-1 text-sm text-rose-700">
              El horario quedará liberado para otro paciente. Esta acción no se
              puede deshacer.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button variant="danger" onClick={handleCancel} loading={busy}>
                Sí, cancelar turno
              </Button>
              <Button variant="secondary" onClick={() => setMode("idle")}>
                Volver
              </Button>
            </div>
          </div>
        ) : null}

        {mode === "reschedule" ? (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => setMode("idle")}
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"
            >
              <ChevronLeft className="h-4 w-4" /> Volver
            </button>

            <p className="mt-3 text-sm font-medium text-slate-900">
              Elegí un nuevo día y horario
            </p>
            <p className="mt-1 text-xs text-slate-500">
              El horario nuevo queda reservado mientras el Dr. revisa el pedido.
              Tu turno actual sigue vigente hasta que lo apruebe.
            </p>

            <div className="mt-3 rounded-2xl border border-slate-200 p-3">
              <div className="mb-3 flex items-center justify-between">
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                  disabled={month <= todayMonth || monthLoading}
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="flex items-center gap-2 text-sm font-semibold capitalize text-slate-900">
                  <CalendarDays className="h-4 w-4 text-brand-600" />
                  {monthLabel(month)}
                </span>
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                  disabled={month >= maxMonth || monthLoading}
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
                  if (!cell) return <div key={`e-${index}`} />;
                  const available = (monthSlots?.[cell.key]?.length ?? 0) > 0;
                  const disabled =
                    cell.key < todayKey ||
                    cell.key > maxDateKey ||
                    !available ||
                    monthLoading;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedDate(cell.key)}
                      className={cn(
                        "relative flex h-10 flex-col items-center justify-center rounded-lg text-sm transition",
                        selectedDate === cell.key
                          ? "bg-brand-600 font-semibold text-white"
                          : available
                            ? "bg-brand-50 font-medium text-brand-800 hover:bg-brand-100"
                            : "text-slate-300",
                      )}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
              {monthLoading ? (
                <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Cargando…
                </p>
              ) : null}
            </div>

            {selectedDate ? (
              <div className="mt-4">
                <p className="text-sm font-medium text-slate-900">
                  {formatDateLong(selectedDate)}
                </p>
                {dayLoading ? (
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> Cargando
                    horarios…
                  </p>
                ) : daySlots && daySlots.length === 0 ? (
                  <Alert variant="warning" className="mt-2">
                    No quedan horarios para este día.
                  </Alert>
                ) : (
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {(daySlots ?? []).map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedTime(slot)}
                        className={cn(
                          "h-10 rounded-lg text-sm font-medium transition",
                          selectedTime === slot
                            ? "bg-brand-600 text-white"
                            : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-brand-50",
                        )}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="mt-4">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Comentario (opcional)
              </label>
              <Textarea
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={300}
                placeholder="Ej: prefiero turnos por la mañana"
              />
            </div>

            <Button
              className="mt-4 w-full sm:w-auto"
              onClick={handleReschedule}
              loading={busy}
              disabled={!selectedDate || !selectedTime}
            >
              <Clock className="h-4 w-4" />
              Solicitar nuevo horario
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
