import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  ACTIVE_STATUSES,
  type AppointmentStatus,
} from "@/lib/constants";
import {
  localDateTimeToDate,
  toLocalDateKey,
} from "@/lib/datetime";
import type {
  AppointmentType,
  AppointmentWithRelations,
  BlockedPeriod,
  NotificationJob,
  NotificationRow,
  Patient,
  ReminderJobView,
  RescheduleRequestWithAppointment,
  ScheduleException,
  WeeklySchedule,
} from "@/lib/types";

const APPT_WITH_RELATIONS =
  "*, patient:patients(id, full_name, phone, phone_raw), appointment_type:appointment_types(id, name, duration_minutes)";

const RESCHEDULE_WITH_APPOINTMENT = `*, appointment:appointments(${APPT_WITH_RELATIONS})`;

export async function getDashboardData() {
  const admin = createSupabaseAdminClient();
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const dayStart = localDateTimeToDate(todayKey, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 86_400_000);

  const [
    todayRes,
    upcomingRes,
    pendingRes,
    pendingCountRes,
    rescheduleRes,
    notificationsRes,
    unreadCountRes,
  ] = await Promise.all([
    admin
      .from("appointments")
      .select(APPT_WITH_RELATIONS)
      .in("status", ACTIVE_STATUSES)
      .gte("starts_at", dayStart.toISOString())
      .lt("starts_at", dayEnd.toISOString())
      .order("starts_at"),
    admin
      .from("appointments")
      .select(APPT_WITH_RELATIONS)
      .in("status", ["confirmed", "reschedule_confirmed"])
      .gte("starts_at", now.toISOString())
      .order("starts_at")
      .limit(8),
    admin
      .from("appointments")
      .select(APPT_WITH_RELATIONS)
      .eq("status", "pending")
      .gt("starts_at", now.toISOString())
      .order("starts_at")
      .limit(12),
    admin
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    admin
      .from("appointment_reschedule_requests")
      .select(RESCHEDULE_WITH_APPOINTMENT)
      .eq("status", "pending")
      .order("created_at")
      .limit(12),
    admin
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8),
    admin
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("is_read", false),
  ]);

  return {
    today: (todayRes.data ?? []) as unknown as AppointmentWithRelations[],
    upcoming: (upcomingRes.data ?? []) as unknown as AppointmentWithRelations[],
    pending: (pendingRes.data ?? []) as unknown as AppointmentWithRelations[],
    pendingCount: pendingCountRes.count ?? 0,
    rescheduleRequests: (rescheduleRes.data ??
      []) as unknown as RescheduleRequestWithAppointment[],
    notifications: (notificationsRes.data ?? []) as NotificationRow[],
    unreadCount: unreadCountRes.count ?? 0,
  };
}

export async function getAppointmentsInRange(
  fromIso: string,
  toIso: string,
): Promise<AppointmentWithRelations[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointments")
    .select(APPT_WITH_RELATIONS)
    .lt("starts_at", toIso)
    .gt("ends_at", fromIso)
    .order("starts_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AppointmentWithRelations[];
}

export async function getAppointmentById(
  id: string,
): Promise<AppointmentWithRelations | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointments")
    .select(APPT_WITH_RELATIONS)
    .eq("id", id)
    .maybeSingle();
  if (error) return null;
  return (data as unknown as AppointmentWithRelations | null) ?? null;
}

export async function searchAppointments(query?: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointments")
    .select(APPT_WITH_RELATIONS)
    .order("starts_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);

  const all = (data ?? []) as unknown as AppointmentWithRelations[];
  const term = query?.trim().toLowerCase();
  if (!term) return all.slice(0, 100);

  return all
    .filter((appointment) => {
      const name = appointment.patient?.full_name?.toLowerCase() ?? "";
      const phone = appointment.patient?.phone ?? "";
      return name.includes(term) || phone.includes(term.replace(/\D/g, ""));
    })
    .slice(0, 100);
}

export async function getAppointmentTypesAll(): Promise<AppointmentType[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointment_types")
    .select("*")
    .order("is_active", { ascending: false })
    .order("duration_minutes");
  if (error) throw new Error(error.message);
  return (data ?? []) as AppointmentType[];
}

export async function getWeeklySchedules(): Promise<WeeklySchedule[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("weekly_schedules")
    .select("*")
    .order("weekday")
    .order("start_time");
  if (error) throw new Error(error.message);
  return (data ?? []) as WeeklySchedule[];
}

export async function getScheduleExceptionsRange(
  fromKey: string,
  toKey: string,
): Promise<ScheduleException[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("schedule_exceptions")
    .select("*")
    .gte("date", fromKey)
    .lte("date", toKey)
    .order("date");
  if (error) throw new Error(error.message);
  return (data ?? []) as ScheduleException[];
}

export async function getBlockedPeriods(): Promise<BlockedPeriod[]> {
  const admin = createSupabaseAdminClient();
  const from = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data, error } = await admin
    .from("blocked_periods")
    .select("*")
    .gte("ends_at", from)
    .order("starts_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as BlockedPeriod[];
}

export async function getPendingRescheduleRequests(): Promise<
  RescheduleRequestWithAppointment[]
> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("appointment_reschedule_requests")
    .select(RESCHEDULE_WITH_APPOINTMENT)
    .eq("status", "pending")
    .order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as RescheduleRequestWithAppointment[];
}

export async function getNotifications(limit = 80): Promise<NotificationRow[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as NotificationRow[];
}

export async function getUnreadNotificationCount(): Promise<number> {
  const admin = createSupabaseAdminClient();
  const { count } = await admin
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false);
  return count ?? 0;
}

export async function getPatientsWithStats(search?: string): Promise<
  Array<
    Patient & {
      appointmentCount: number;
      lastVisit: string | null;
      nextAppointment: string | null;
    }
  >
> {
  const admin = createSupabaseAdminClient();
  let query = admin.from("patients").select("*").order("full_name").limit(300);
  const term = search?.trim();
  if (term) {
    const digits = term.replace(/\D/g, "");
    if (digits.length >= 3) {
      query = query.or(
        `full_name.ilike.%${term}%,phone.ilike.%${digits}%`,
      );
    } else {
      query = query.ilike("full_name", `%${term}%`);
    }
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  const patients = (data ?? []) as Patient[];
  if (patients.length === 0) return [];

  const ids = patients.map((p) => p.id);
  const { data: appts } = await admin
    .from("appointments")
    .select("patient_id, starts_at, status")
    .in("patient_id", ids)
    .order("starts_at", { ascending: false });

  const now = Date.now();
  const map = new Map<
    string,
    { count: number; lastVisit: string | null; next: string | null }
  >();

  for (const appt of (appts ?? []) as Array<{
    patient_id: string;
    starts_at: string;
    status: AppointmentStatus;
  }>) {
    const entry =
      map.get(appt.patient_id) ??
      { count: 0, lastVisit: null, next: null };
    entry.count += 1;

    const isUpcoming =
      new Date(appt.starts_at).getTime() >= now &&
      (appt.status === "pending" ||
        appt.status === "confirmed" ||
        appt.status === "reschedule_confirmed");

    if (isUpcoming) {
      if (!entry.next || new Date(appt.starts_at) < new Date(entry.next)) {
        entry.next = appt.starts_at;
      }
    } else if (!entry.lastVisit || new Date(appt.starts_at) > new Date(entry.lastVisit)) {
      entry.lastVisit = appt.starts_at;
    }
    map.set(appt.patient_id, entry);
  }

  return patients.map((patient) => {
    const stats = map.get(patient.id);
    return {
      ...patient,
      appointmentCount: stats?.count ?? 0,
      lastVisit: stats?.lastVisit ?? null,
      nextAppointment: stats?.next ?? null,
    };
  });
}

export async function getPatientDetail(patientId: string) {
  const admin = createSupabaseAdminClient();
  const [{ data: patient }, { data: appointments }] = await Promise.all([
    admin.from("patients").select("*").eq("id", patientId).maybeSingle(),
    admin
      .from("appointments")
      .select(APPT_WITH_RELATIONS)
      .eq("patient_id", patientId)
      .order("starts_at", { ascending: false }),
  ]);

  return {
    patient: (patient as Patient | null) ?? null,
    appointments: (appointments ??
      []) as unknown as AppointmentWithRelations[],
  };
}

export async function getReminderJobs(limit = 60): Promise<ReminderJobView[]> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("notification_jobs")
    .select(`*, appointment:appointments(${APPT_WITH_RELATIONS})`)
    .order("scheduled_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ReminderJobView[];
}

export async function getNotificationJobCounts(): Promise<{
  pending: number;
  due: number;
}> {
  const admin = createSupabaseAdminClient();
  const [{ count: pending }, { count: due }] = await Promise.all([
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    admin
      .from("notification_jobs")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .lte("scheduled_at", new Date().toISOString()),
  ]);
  return { pending: pending ?? 0, due: due ?? 0 };
}

export type NotificationJobRow = NotificationJob;
