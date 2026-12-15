import type { AppointmentStatus } from "./constants";

export type AppointmentSource = "public" | "admin";
export type RescheduleStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface AdminProfile {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  id: string;
  full_name: string;
  phone: string;
  phone_raw: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppointmentType {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  is_public: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WeeklySchedule {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ScheduleException {
  id: string;
  date: string;
  is_closed: boolean;
  start_time: string | null;
  end_time: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlockedPeriod {
  id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  id: string;
  patient_id: string;
  appointment_type_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  description: string | null;
  source: AppointmentSource;
  confirmed_at: string | null;
  admin_notes: string | null;
  cancelled_reason: string | null;
  created_at: string;
  updated_at: string;
}

export type AppointmentWithRelations = Appointment & {
  patient: Pick<Patient, "id" | "full_name" | "phone" | "phone_raw"> | null;
  appointment_type: Pick<
    AppointmentType,
    "id" | "name" | "duration_minutes"
  > | null;
};

export interface RescheduleRequest {
  id: string;
  appointment_id: string;
  requested_starts_at: string;
  requested_ends_at: string;
  status: RescheduleStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
}

export interface RescheduleRequestWithAppointment extends RescheduleRequest {
  appointment: AppointmentWithRelations | null;
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  appointment_id: string | null;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotificationJob {
  id: string;
  appointment_id: string;
  kind: "patient_reminder" | "admin_reminder";
  scheduled_at: string;
  status: "pending" | "processing" | "done" | "failed" | "skipped";
  attempts: number;
  last_error: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ReminderJobView extends NotificationJob {
  appointment: AppointmentWithRelations | null;
}

export interface ActionTokenRow {
  id: string;
  appointment_id: string;
  token_hash: string;
  purpose: "cancel" | "reschedule";
  expires_at: string;
  used_at: string | null;
  created_at: string;
}
