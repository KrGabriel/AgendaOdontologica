import { CLINIC } from "./constants";
import { buildWhatsAppUrl } from "./phone";

export type MessageKind =
  | "confirmation"
  | "reminder"
  | "rejection"
  | "cancellation"
  | "reschedule_approved"
  | "reschedule_rejected"
  | "pending"
  | "modification";

export interface MessageData {
  patientName: string;
  dateLabel: string;
  timeLabel: string;
  typeName?: string;
  managementUrl?: string;
  hoursAhead?: number;
  reason?: string;
}

const signature = `\n\n${CLINIC.professional} – ${CLINIC.specialty}\n${CLINIC.shortAddress}`;

function withManagement(text: string, data: MessageData): string {
  if (!data.managementUrl) return text + signature;
  return `${text}\n\nPara cancelar o solicitar un cambio de horario ingresá acá:\n${data.managementUrl}${signature}`;
}

export function buildMessage(kind: MessageKind, data: MessageData): string {
  const firstName = data.patientName.trim().split(/\s+/)[0] || data.patientName;
  const when = `${data.dateLabel} a las ${data.timeLabel}`;
  const typeSuffix = data.typeName ? ` (${data.typeName})` : "";

  switch (kind) {
    case "confirmation":
      return withManagement(
        `Hola, ${firstName}. Te confirmamos tu turno odontológico${typeSuffix} con el Dr. Mario Krause para el día ${when}. ¡Te esperamos!`,
        data,
      );
    case "reminder":
      return withManagement(
        `Hola, ${firstName}. Te recordamos que tenés un turno odontológico con el Dr. Mario Krause ${
          data.hoursAhead ? `dentro de ${data.hoursAhead} horas` : "próximamente"
        }, el día ${when}.`,
        data,
      );
    case "rejection":
      return (
        `Hola, ${firstName}. Lamentablemente no tenemos disponibilidad para el turno solicitado para el día ${when}. Te invitamos a solicitar otro horario.` +
        signature
      );
    case "cancellation":
      return (
        `Hola, ${firstName}. Te informamos que el turno del día ${when} fue cancelado. Si querés, podés solicitar uno nuevo.` +
        signature
      );
    case "reschedule_approved":
      return withManagement(
        `Hola, ${firstName}. Tu turno fue reprogramado para el día ${when}. ¡Te esperamos!`,
        data,
      );
    case "reschedule_rejected":
      return (
        `Hola, ${firstName}. No pudimos confirmar el nuevo horario solicitado. Tu turno original del día ${when} sigue vigente.` +
        (data.reason ? `\nMotivo: ${data.reason}` : "") +
        signature
      );
    case "pending":
      return (
        `Hola, ${firstName}. Recibimos tu solicitud de turno para el día ${when}. El Dr. Mario Krause deberá confirmar la disponibilidad; te avisaremos cuando esté confirmado.` +
        signature
      );
    case "modification":
      return withManagement(
        `Hola, ${firstName}. Tu turno con el Dr. Mario Krause quedó agendado para el día ${when}.`,
        data,
      );
  }
}

export function buildWhatsAppLink(phone: string, message: string): string {
  return buildWhatsAppUrl(phone, message);
}
