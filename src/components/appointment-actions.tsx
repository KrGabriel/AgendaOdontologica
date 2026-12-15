"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import {
  adminRescheduleAppointment,
  approveRescheduleRequest,
  cancelAppointmentAdmin,
  confirmAppointment,
  getAdminDaySlots,
  getAppointmentMessage,
  logWhatsAppOpened,
  rejectAppointment,
  rejectRescheduleRequest,
} from "@/server/admin-actions";
import type { MessageKind } from "@/lib/whatsapp";
import { toLocalDateKey } from "@/lib/datetime";
import { Button, Input, Label, Textarea } from "./ui";
import { toast } from "./toast";

interface ActionResult {
  ok: boolean;
  error?: string;
}

function Dialog({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
  loading,
  withReason,
  reason,
  onReasonChange,
  tone = "neutral",
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  loading: boolean;
  withReason?: boolean;
  reason?: string;
  onReasonChange?: (value: string) => void;
  tone?: "neutral" | "danger";
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
        {withReason ? (
          <Textarea
            className="mt-3"
            rows={2}
            maxLength={300}
            placeholder="Motivo (opcional)"
            value={reason ?? ""}
            onChange={(event) => onReasonChange?.(event.target.value)}
          />
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Volver
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppointmentRowActions({
  appointmentId,
  status,
  messageKind,
  typeId,
}: {
  appointmentId: string;
  status: string;
  messageKind?: MessageKind;
  typeId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"reject" | "cancel" | null>(null);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [opening, setOpening] = useState(false);

  async function run(
    key: string,
    action: () => Promise<ActionResult>,
    successMessage: string,
  ) {
    setBusy(key);
    setError(null);
    try {
      const response = await action();
      if (!response.ok) {
        setError(response.error ?? "No se pudo completar la acción.");
      } else {
        setDialog(null);
        setReason("");
        router.refresh();
        toast(successMessage);
      }
    } catch {
      setError("No se pudo completar la acción.");
    } finally {
      setBusy(null);
    }
  }

  async function handleWhatsApp() {
    setOpening(true);
    setError(null);
    try {
      const kind =
        messageKind ??
        (status === "pending" ? "pending" : "confirmation");
      const response = await getAppointmentMessage({ appointmentId, kind });
      if (response.ok && response.whatsappUrl) {
        window.open(response.whatsappUrl, "_blank", "noopener,noreferrer");
        await logWhatsAppOpened(appointmentId);
        toast("Se abrió WhatsApp con el mensaje preparado.", "info");
      } else {
        setError(response.error ?? "No se pudo preparar el mensaje.");
      }
    } catch {
      setError("No se pudo preparar el mensaje.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        {status === "pending" ? (
          <>
            <Button
              size="sm"
              variant="success"
              onClick={() =>
                run(
                  "confirm",
                  () => confirmAppointment(appointmentId),
                  "Turno confirmado correctamente.",
                )
              }
              loading={busy === "confirm"}
            >
              <Check className="h-4 w-4" /> Confirmar
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setDialog("reject")}
              disabled={Boolean(busy)}
            >
              <X className="h-4 w-4" /> Rechazar
            </Button>
          </>
        ) : null}

        {status === "confirmed" || status === "reschedule_confirmed" ? (
          <>
            {typeId ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setRescheduleOpen(true)}
                disabled={Boolean(busy)}
                title="Mover el turno a otro día u horario"
              >
                <CalendarClock className="h-4 w-4" /> Mover
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setDialog("cancel")}
              disabled={Boolean(busy)}
            >
              <XCircle className="h-4 w-4" /> Cancelar
            </Button>
          </>
        ) : null}

        <Button
          size="sm"
          variant="outline"
          onClick={handleWhatsApp}
          disabled={opening}
          title="Abrir WhatsApp con el mensaje preparado"
        >
          {opening ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <MessageCircle className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">WhatsApp</span>
        </Button>
      </div>

      {error ? <p className="text-xs font-medium text-rose-600">{error}</p> : null}

      <Dialog
        open={dialog === "reject"}
        title="Rechazar solicitud"
        description="El horario quedará liberado y la solicitud dejará de estar pendiente."
        confirmLabel="Rechazar"
        tone="danger"
        withReason
        reason={reason}
        onReasonChange={setReason}
        loading={busy === "reject"}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          run(
            "reject",
            () =>
              rejectAppointment({ appointmentId, reason: reason || undefined }),
            "Solicitud rechazada. El horario quedó liberado.",
          )
        }
      />

      <Dialog
        open={dialog === "cancel"}
        title="Cancelar turno"
        description="El turno pasará a estado cancelado y el horario quedará libre."
        confirmLabel="Cancelar turno"
        tone="danger"
        withReason
        reason={reason}
        onReasonChange={setReason}
        loading={busy === "cancel"}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          run(
            "cancel",
            () =>
              cancelAppointmentAdmin({ appointmentId, reason: reason || undefined }),
            "Turno cancelado. El horario quedó liberado.",
          )
        }
      />

      {typeId ? (
        <RescheduleAppointmentDialog
          appointmentId={appointmentId}
          typeId={typeId}
          open={rescheduleOpen}
          onClose={() => setRescheduleOpen(false)}
          onDone={() => {
            setRescheduleOpen(false);
            router.refresh();
            toast("Turno reprogramado y notificado en el panel.");
          }}
        />
      ) : null}
    </div>
  );
}

function RescheduleAppointmentDialog({
  appointmentId,
  typeId,
  open,
  onClose,
  onDone,
}: {
  appointmentId: string;
  typeId: string;
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !date) return;
    let cancelled = false;
    setSlotsLoading(true);
    setSlots(null);
    setTime("");
    setError(null);
    getAdminDaySlots({ date, typeId })
      .then((response) => {
        if (cancelled) return;
        if (response.ok) setSlots(response.slots);
        else {
          setSlots([]);
          setError(response.error ?? "No se pudo cargar la disponibilidad.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSlots([]);
          setError("No se pudo cargar la disponibilidad.");
        }
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, date, typeId]);

  async function submit() {
    if (!date || !time) return;
    setBusy(true);
    setError(null);
    try {
      const response = await adminRescheduleAppointment({
        appointmentId,
        date,
        time,
      });
      if (response.ok) {
        setDate("");
        setTime("");
        onDone();
      } else {
        setError(response.error ?? "No se pudo reprogramar el turno.");
      }
    } catch {
      setError("No se pudo reprogramar el turno.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative my-4 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <CalendarClock className="h-5 w-5 text-brand-600" /> Mover turno
            </h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Elegí el nuevo día y horario. El turno original se libera.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
            {error}
          </p>
        ) : null}

        <div className="mt-4">
          <Label htmlFor={`move-date-${appointmentId}`} required>
            Nueva fecha
          </Label>
          <Input
            id={`move-date-${appointmentId}`}
            type="date"
            min={toLocalDateKey(new Date())}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>

        {date ? (
          <div className="mt-4">
            <Label required>Horario disponible</Label>
            <div className="rounded-xl border border-slate-200 p-2.5">
              {slotsLoading ? (
                <p className="flex items-center justify-center gap-1.5 py-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Cargando…
                </p>
              ) : slots && slots.length === 0 ? (
                <p className="py-2 text-center text-xs text-rose-600">
                  No hay horarios disponibles para ese día.
                </p>
              ) : (
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                  {(slots ?? []).map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setTime(slot)}
                      className={
                        time === slot
                          ? "rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                          : "rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-brand-50"
                      }
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={busy} disabled={!date || !time}>
            Mover turno
          </Button>
        </div>
      </div>
    </div>
  );
}

export function RescheduleRequestActions({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function run(
    key: string,
    action: () => Promise<ActionResult>,
    successMessage: string,
  ) {
    setBusy(key);
    setError(null);
    try {
      const response = await action();
      if (!response.ok) {
        setError(response.error ?? "No se pudo completar la acción.");
      } else {
        setRejectOpen(false);
        setReason("");
        router.refresh();
        toast(successMessage);
      }
    } catch {
      setError("No se pudo completar la acción.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="success"
          loading={busy === "approve"}
          onClick={() =>
            run(
              "approve",
              () => approveRescheduleRequest(requestId),
              "Reprogramación aprobada. El turno fue movido.",
            )
          }
        >
          <CheckCheck className="h-4 w-4" /> Aprobar
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setRejectOpen(true)}
          disabled={Boolean(busy)}
        >
          <RotateCcw className="h-4 w-4" /> Rechazar
        </Button>
      </div>
      {error ? <p className="text-xs font-medium text-rose-600">{error}</p> : null}

      <Dialog
        open={rejectOpen}
        title="Rechazar reprogramación"
        description="El turno original se mantiene sin cambios."
        confirmLabel="Rechazar"
        tone="danger"
        withReason
        reason={reason}
        onReasonChange={setReason}
        loading={busy === "reject"}
        onClose={() => setRejectOpen(false)}
        onConfirm={() =>
          run(
            "reject",
            () =>
              rejectRescheduleRequest({ requestId, reason: reason || undefined }),
            "Reprogramación rechazada. El turno original sigue vigente.",
          )
        }
      />
    </div>
  );
}
