import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { es } from "date-fns/locale";
import { CLINIC_TIMEZONE } from "./constants";

export type DateInput = Date | string;

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Devuelve la fecha/hora en la zona del consultorio, p. ej. "09:30". */
export function formatTime(value: DateInput): string {
  return formatInTimeZone(toDate(value), CLINIC_TIMEZONE, "HH:mm");
}

/** "lun 15 dic 2026, 09:30" */
export function formatDateTime(value: DateInput): string {
  return formatInTimeZone(
    toDate(value),
    CLINIC_TIMEZONE,
    "EEE d MMM yyyy, HH:mm",
    { locale: es },
  );
}

/** "15/12/2026 09:30" */
export function formatDateTimeShort(value: DateInput): string {
  return formatInTimeZone(toDate(value), CLINIC_TIMEZONE, "dd/MM/yyyy HH:mm");
}

/** "15/12/2026" a partir de un instante. */
export function formatDateShort(value: DateInput): string {
  return formatInTimeZone(toDate(value), CLINIC_TIMEZONE, "dd/MM/yyyy");
}

/** Clave local "yyyy-MM-dd" a partir de un instante. */
export function toLocalDateKey(value: DateInput): string {
  return formatInTimeZone(toDate(value), CLINIC_TIMEZONE, "yyyy-MM-dd");
}

/** Clave local de hoy. */
export function todayLocalKey(): string {
  return toLocalDateKey(new Date());
}

/**
 * Formatea una fecha "yyyy-MM-dd" sin desplazamientos de zona horaria.
 * Se interpreta a mediodía para no cruzar de día en ningún huso.
 */
export function formatDateLong(dateOnly: string): string {
  const safe = new Date(`${dateOnly}T12:00:00`);
  return formatInTimeZone(safe, CLINIC_TIMEZONE, "EEEE d 'de' MMMM 'de' yyyy", {
    locale: es,
  });
}

/** "Lunes 15 de diciembre" */
export function formatDateMedium(dateOnly: string): string {
  const safe = new Date(`${dateOnly}T12:00:00`);
  return formatInTimeZone(safe, CLINIC_TIMEZONE, "EEEE d 'de' MMMM", {
    locale: es,
  });
}

/** Convierte fecha y hora locales del consultorio a un instante UTC. */
export function localDateTimeToDate(dateOnly: string, time: string): Date {
  const normalizedTime = time.length === 5 ? time : time.slice(0, 5);
  return fromZonedTime(
    `${dateOnly}T${normalizedTime}:00`,
    CLINIC_TIMEZONE,
  );
}

/** Normaliza una hora de Postgres "HH:MM:SS" a "HH:MM". */
export function normalizeTimeString(time: string): string {
  return time.slice(0, 5);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function minutesToTimeLabel(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** "Hace 3 minutos", "En 2 horas", etc. */
export function formatRelativeFrom(value: DateInput, base = new Date()): string {
  const diffMs = toDate(value).getTime() - base.getTime();
  const diffMin = Math.round(diffMs / 60_000);
  const abs = Math.abs(diffMin);
  const suffix = diffMin >= 0 ? "En" : "Hace";

  if (abs < 1) return "Ahora";
  if (abs < 60) return `${suffix} ${abs} min`;
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  if (hours < 24) {
    return minutes > 0
      ? `${suffix} ${hours} h ${minutes} min`
      : `${suffix} ${hours} h`;
  }
  const days = Math.floor(hours / 24);
  return `${suffix} ${days} día${days === 1 ? "" : "s"}`;
}
