"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui";
import { toast } from "@/components/toast";
import {
  getAppointmentMessage,
  logWhatsAppOpened,
} from "@/server/admin-actions";

export function ReminderWhatsAppButton({
  appointmentId,
  hoursAhead,
}: {
  appointmentId: string;
  hoursAhead: number;
}) {
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      const response = await getAppointmentMessage({
        appointmentId,
        kind: "reminder",
        hoursAhead,
      });
      if (!response.ok || !response.whatsappUrl) {
        toast(
          response.error ?? "No se pudo preparar el mensaje de WhatsApp.",
          "error",
        );
        return;
      }
      window.open(response.whatsappUrl, "_blank", "noopener,noreferrer");
      await logWhatsAppOpened(appointmentId);
      toast("Se abrió WhatsApp con el recordatorio listo para enviar.", "info");
    } catch {
      toast("No se pudo preparar el mensaje de WhatsApp.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={open}
      loading={busy}
      title="Abrir WhatsApp con el recordatorio redactado"
    >
      <MessageCircle className="h-4 w-4" /> WhatsApp
    </Button>
  );
}
