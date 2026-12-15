import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getAvailableSlotTimes,
  getMonthAvailability,
  type AvailabilityContext,
  type BusyInterval,
} from "@/lib/availability";
import { localDateTimeToDate } from "@/lib/datetime";
import { ACTIVE_STATUSES } from "@/lib/constants";
import type {
  AppointmentType,
  ScheduleException,
  WeeklySchedule,
} from "@/lib/types";

export async function fetchAvailabilityContext(
  startDateKey: string,
  endDateKey: string,
): Promise<AvailabilityContext> {
  const admin = createSupabaseAdminClient();

  const fromInclusive = localDateTimeToDate(startDateKey, "00:00");
  const toExclusive = new Date(
    localDateTimeToDate(endDateKey, "00:00").getTime() + 86_400_000,
  );

  const [weeklyRes, exceptionsRes, appointmentsRes, reschedulesRes, blockedRes] =
    await Promise.all([
      admin
        .from("weekly_schedules")
        .select("*")
        .eq("is_active", true)
        .order("weekday"),
      admin
        .from("schedule_exceptions")
        .select("*")
        .gte("date", startDateKey)
        .lte("date", endDateKey),
      admin
        .from("appointments")
        .select("id, starts_at, ends_at")
        .in("status", ACTIVE_STATUSES)
        .lt("starts_at", toExclusive.toISOString())
        .gt("ends_at", fromInclusive.toISOString()),
      admin
        .from("appointment_reschedule_requests")
        .select("id, requested_starts_at, requested_ends_at")
        .eq("status", "pending")
        .lt("requested_starts_at", toExclusive.toISOString())
        .gt("requested_ends_at", fromInclusive.toISOString()),
      admin
        .from("blocked_periods")
        .select("id, starts_at, ends_at")
        .lt("starts_at", toExclusive.toISOString())
        .gt("ends_at", fromInclusive.toISOString()),
    ]);

  if (weeklyRes.error) throw new Error(weeklyRes.error.message);
  if (exceptionsRes.error) throw new Error(exceptionsRes.error.message);
  if (appointmentsRes.error) throw new Error(appointmentsRes.error.message);
  if (reschedulesRes.error) throw new Error(reschedulesRes.error.message);
  if (blockedRes.error) throw new Error(blockedRes.error.message);

  const busy: BusyInterval[] = [
    ...(appointmentsRes.data ?? []).map((row) => ({
      id: row.id as string,
      starts_at: row.starts_at as string,
      ends_at: row.ends_at as string,
    })),
    ...(reschedulesRes.data ?? []).map((row) => ({
      id: row.id as string,
      starts_at: row.requested_starts_at as string,
      ends_at: row.requested_ends_at as string,
    })),
    ...(blockedRes.data ?? []).map((row) => ({
      id: row.id as string,
      starts_at: row.starts_at as string,
      ends_at: row.ends_at as string,
    })),
  ];

  return {
    weekly: (weeklyRes.data ?? []) as WeeklySchedule[],
    exceptions: (exceptionsRes.data ?? []) as ScheduleException[],
    busy,
  };
}

export async function listPublicAppointmentTypes(): Promise<AppointmentType[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointment_types")
    .select("*")
    .eq("is_active", true)
    .eq("is_public", true)
    .order("duration_minutes");
  if (error) throw new Error(error.message);
  return (data ?? []) as AppointmentType[];
}

export async function getAppointmentTypeById(
  id: string,
): Promise<AppointmentType | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointment_types")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return null;
  return (data as AppointmentType | null) ?? null;
}

export async function getDaySlots(params: {
  dateKey: string;
  durationMinutes: number;
  minLeadMinutes?: number;
  ignoreIds?: string[];
}): Promise<string[]> {
  const ctx = await fetchAvailabilityContext(params.dateKey, params.dateKey);
  return getAvailableSlotTimes({
    dateKey: params.dateKey,
    durationMinutes: params.durationMinutes,
    ctx,
    minLeadMinutes: params.minLeadMinutes,
    ignoreIds: params.ignoreIds,
  });
}

export async function getMonthSlots(params: {
  monthKey: string;
  durationMinutes: number;
  minLeadMinutes?: number;
  ignoreIds?: string[];
}): Promise<Record<string, string[]>> {
  const [year, month] = params.monthKey.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startKey = `${params.monthKey}-01`;
  const endKey = `${params.monthKey}-${String(lastDay).padStart(2, "0")}`;

  const ctx = await fetchAvailabilityContext(startKey, endKey);
  return getMonthAvailability({
    monthKey: params.monthKey,
    durationMinutes: params.durationMinutes,
    ctx,
    ignoreIds: params.ignoreIds,
  });
}
