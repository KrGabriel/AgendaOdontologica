"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCheck,
  Loader2,
  MessageCircle,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import {
  approveRescheduleRequest,
  cancelAppointmentAdmin,
  confirmAppointment,
  getAppointmentMessage,
  logWhatsAppOpened,
  rejectAppointment,
  rejectRescheduleRequest,
} from "@/server/admin-actions";
import type { MessageKind } from "@/lib/whatsapp";
import { Button, Textarea } from "./ui";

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
}: {
  appointmentId: string;
  status: string;
  messageKind?: MessageKind;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"reject" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [opening, setOpening] = useState(false);

  async function run(key: string, action: () => Promise<ActionResult>) {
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
              onClick={() => run("confirm", () => confirmAppointment(appointmentId))}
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
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setDialog("cancel")}
            disabled={Boolean(busy)}
          >
            <XCircle className="h-4 w-4" /> Cancelar
          </Button>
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
          run("reject", () =>
            rejectAppointment({ appointmentId, reason: reason || undefined }),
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
          run("cancel", () =>
            cancelAppointmentAdmin({ appointmentId, reason: reason || undefined }),
          )
        }
      />
    </div>
  );
}

export function RescheduleRequestActions({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function run(key: string, action: () => Promise<ActionResult>) {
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
          onClick={() => run("approve", () => approveRescheduleRequest(requestId))}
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
          run("reject", () =>
            rejectRescheduleRequest({ requestId, reason: reason || undefined }),
          )
        }
      />
    </div>
  );
}
