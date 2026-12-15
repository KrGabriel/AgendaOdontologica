export const CLINIC = {
  professional: "Dr. Mario Krause",
  specialty: "Odontólogo",
  address: "Alfonsina Storni 298, Jardín América, Misiones, Argentina",
  shortAddress: "Alfonsina Storni 298, Jardín América",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Alfonsina+Storni+298,+Jard%C3%ADn+Am%C3%A9rica,+Misiones,+Argentina",
  whatsappNote:
    "Los mensajes de WhatsApp se abren con el texto preparado; el envío se realiza manualmente desde la aplicación.",
} as const;

export const CLINIC_TIMEZONE = "America/Argentina/Cordoba";

export const WEEKDAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

export const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

export const APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "rejected",
  "cancelled",
  "reschedule_pending",
  "reschedule_confirmed",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const ACTIVE_STATUSES: AppointmentStatus[] = [
  "pending",
  "confirmed",
  "reschedule_pending",
  "reschedule_confirmed",
];

export const STATUS_META: Record<
  AppointmentStatus,
  { label: string; badge: string; dot: string }
> = {
  pending: {
    label: "Pendiente",
    badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
    dot: "bg-amber-500",
  },
  confirmed: {
    label: "Confirmado",
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  rejected: {
    label: "Rechazado",
    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    dot: "bg-rose-500",
  },
  cancelled: {
    label: "Cancelado",
    badge: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
    dot: "bg-slate-400",
  },
  reschedule_pending: {
    label: "Reprogramación pendiente",
    badge: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
    dot: "bg-violet-500",
  },
  reschedule_confirmed: {
    label: "Reprogramado",
    badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
    dot: "bg-sky-500",
  },
};

export const DURATION_PRESETS = [15, 20, 30, 45, 60, 90] as const;

export const SLOT_GRANULARITY_MINUTES = 5;
export const MAX_DAYS_AHEAD = 90;
export const MIN_LEAD_MINUTES = 30;
