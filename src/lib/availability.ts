import {
  MAX_DAYS_AHEAD,
  MIN_LEAD_MINUTES,
  SLOT_GRANULARITY_MINUTES,
} from "./constants";
import {
  localDateTimeToDate,
  minutesToTimeLabel,
  normalizeTimeString,
  timeToMinutes,
  toLocalDateKey,
} from "./datetime";
import type {
  ScheduleException,
  WeeklySchedule,
} from "./types";

export interface BusyInterval {
  id: string;
  starts_at: string;
  ends_at: string;
}

export interface AvailabilityContext {
  weekly: WeeklySchedule[];
  exceptions: ScheduleException[];
  busy: BusyInterval[];
}

interface Interval {
  start: number;
  end: number;
}

export function weekdayOfDateKey(dateKey: string): number {
  return new Date(`${dateKey}T12:00:00`).getDay();
}

/** Tramos abiertos para una fecha. La excepción pisa al horario semanal. */
export function getOpenIntervals(
  dateKey: string,
  ctx: AvailabilityContext,
): Interval[] {
  const dayExceptions = ctx.exceptions.filter((e) => e.date === dateKey);

  if (dayExceptions.length > 0) {
    if (dayExceptions.some((e) => e.is_closed)) return [];
    return dayExceptions
      .filter((e) => !e.is_closed && e.start_time && e.end_time)
      .map((e) => ({
        start: timeToMinutes(normalizeTimeString(e.start_time!)),
        end: timeToMinutes(normalizeTimeString(e.end_time!)),
      }))
      .sort((a, b) => a.start - b.start);
  }

  const weekday = weekdayOfDateKey(dateKey);
  return ctx.weekly
    .filter((w) => w.weekday === weekday && w.is_active)
    .map((w) => ({
      start: timeToMinutes(normalizeTimeString(w.start_time)),
      end: timeToMinutes(normalizeTimeString(w.end_time)),
    }))
    .sort((a, b) => a.start - b.start);
}

function overlaps(
  start: Date,
  end: Date,
  busy: BusyInterval[],
  ignoreIds: Set<string>,
): boolean {
  const startMs = start.getTime();
  const endMs = end.getTime();
  return busy.some((b) => {
    if (ignoreIds.has(b.id)) return false;
    const bStart = new Date(b.starts_at).getTime();
    const bEnd = new Date(b.ends_at).getTime();
    return startMs < bEnd && endMs > bStart;
  });
}

export interface SlotOptions {
  dateKey: string;
  durationMinutes: number;
  ctx: AvailabilityContext;
  now?: Date;
  minLeadMinutes?: number;
  granularityMinutes?: number;
  maxDaysAhead?: number;
  ignoreIds?: string[];
}

/** Horarios de inicio disponibles (etiquetas locales "HH:MM"). */
export function getAvailableSlotTimes({
  dateKey,
  durationMinutes,
  ctx,
  now = new Date(),
  minLeadMinutes = MIN_LEAD_MINUTES,
  granularityMinutes = SLOT_GRANULARITY_MINUTES,
  maxDaysAhead = MAX_DAYS_AHEAD,
  ignoreIds = [],
}: SlotOptions): string[] {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) return [];

  const todayKey = toLocalDateKey(now);
  if (dateKey < todayKey) return [];

  const maxKey = toLocalDateKey(
    new Date(now.getTime() + maxDaysAhead * 86_400_000),
  );
  if (dateKey > maxKey) return [];

  const intervals = getOpenIntervals(dateKey, ctx);
  if (intervals.length === 0) return [];

  const ignore = new Set(ignoreIds);
  const earliest = now.getTime() + minLeadMinutes * 60_000;
  const slots = new Set<string>();

  for (const interval of intervals) {
    for (
      let startMin = interval.start;
      startMin + durationMinutes <= interval.end;
      startMin += granularityMinutes
    ) {
      const label = minutesToTimeLabel(startMin);
      const start = localDateTimeToDate(dateKey, label);
      if (start.getTime() < earliest) continue;

      const end = new Date(start.getTime() + durationMinutes * 60_000);
      if (overlaps(start, end, ctx.busy, ignore)) continue;

      slots.add(label);
    }
  }

  return [...slots].sort();
}

/** Itera claves "yyyy-MM-dd" entre dos fechas inclusive. */
export function eachDateKey(startKey: string, endKey: string): string[] {
  const result: string[] = [];
  const start = new Date(`${startKey}T12:00:00Z`);
  const end = new Date(`${endKey}T12:00:00Z`);
  for (let d = start; d <= end; d = new Date(d.getTime() + 86_400_000)) {
    result.push(d.toISOString().slice(0, 10));
  }
  return result;
}

/** Primer y último día de un mes "yyyy-MM". */
export function monthBounds(monthKey: string): { start: string; end: string } {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** Fechas del mes con al menos un horario disponible. */
export function getMonthAvailability({
  monthKey,
  durationMinutes,
  ctx,
  now = new Date(),
  ignoreIds = [],
}: {
  monthKey: string;
  durationMinutes: number;
  ctx: AvailabilityContext;
  now?: Date;
  ignoreIds?: string[];
}): Record<string, string[]> {
  const { start, end } = monthBounds(monthKey);
  const result: Record<string, string[]> = {};

  for (const dateKey of eachDateKey(start, end)) {
    const slots = getAvailableSlotTimes({
      dateKey,
      durationMinutes,
      ctx,
      now,
      ignoreIds,
    });
    if (slots.length > 0) result[dateKey] = slots;
  }

  return result;
}
