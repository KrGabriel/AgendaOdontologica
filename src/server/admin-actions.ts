"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { requireAdmin } from "@/lib/auth";
import {
  adminRescheduleSchema,
  appointmentTypeSchema,
  blockPeriodSchema,
  firstIssue,
  loginSchema,
  manualAppointmentSchema,
  pushSubscriptionSchema,
  rejectSchema,
  scheduleExceptionSchema,
  typeIdSchema,
  updatePatientSchema,
  weeklyScheduleSchema,
} from "@/lib/validation";
import {
  formatDateLong,
  formatTime,
  localDateTimeToDate,
  toLocalDateKey,
} from "@/lib/datetime";
import { getDaySlots, getAppointmentTypeById } from "@/server/availability";
import { normalizePhone } from "@/lib/phone";
import { buildMessage, buildWhatsAppLink, type MessageKind } from "@/lib/whatsapp";
import { createActionToken, buildManagementUrl, invalidateAppointmentTokens } from "@/server/tokens";
import { createNotification, logNotification } from "@/server/notifications";
import { getAppointmentById } from "@/server/queries";
import { processDueReminders } from "@/server/reminders";
import { ACTIVE_STATUSES } from "@/lib/constants";

function mapDbError(message: string): string {
  if (message.includes("SLOT_UNAVAILABLE")) {
    return "Ese horario se superpone con otro turno o bloqueo. Elegí otro.";
  }
  if (message.includes("PAST_SLOT")) {
    return "No se pueden crear turnos en horarios pasados.";
  }
  if (message.includes("INVALID_STATUS")) {
    return "El turno ya no permite esta acción.";
  }
  if (message.includes("INVALID_TYPE")) {
    return "El tipo de consulta no es válido o está inactivo.";
  }
  if (message.includes("NOT_FOUND")) {
    return "No encontramos el turno.";
  }
  return "No pudimos completar la operación. Intentá nuevamente.";
}

// ---------------------------------------------------------------------------
// Autenticación
// ---------------------------------------------------------------------------
export async function loginAdmin(input: { email: string; password: string }) {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error:
        "Supabase no está configurado. Completá .env.local para iniciar sesión.",
    };
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { ok: false, error: "Correo o contraseña incorrectos." };
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("admin_profiles")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error: "Esta cuenta no tiene permisos de administrador.",
    };
  }

  revalidatePath("/admin");
  return { ok: true };
}

export async function logoutAdmin() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}

// ---------------------------------------------------------------------------
// Disponibilidad (para el formulario de turno manual)
// ---------------------------------------------------------------------------
export async function getAdminDaySlots(input: { date: string; typeId: string }) {
  await requireAdmin();
  const parsed = manualAppointmentSchema
    .pick({ date: true, typeId: true })
    .safeParse(input);
  if (!parsed.success) return { ok: false as const, error: firstIssue(parsed.error) };

  const type = await getAppointmentTypeById(parsed.data.typeId);
  if (!type || !type.is_active) {
    return { ok: false as const, error: "El tipo de consulta no está disponible." };
  }

  const slots = await getDaySlots({
    dateKey: parsed.data.date,
    durationMinutes: type.duration_minutes,
  });

  return { ok: true as const, slots };
}

// ---------------------------------------------------------------------------
// Turnos: confirmar / rechazar / cancelar / reprogramar
// ---------------------------------------------------------------------------
export async function confirmAppointment(id: string) {
  await requireAdmin();
  const parsed = typeIdSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, error: "Turno inválido." };

  const admin = createSupabaseAdminClient();
  const appointment = await getAppointmentById(id);
  const { error } = await admin.rpc("app_confirm_appointment", { p_id: id });

  if (error) return { ok: false, error: mapDbError(error.message) };

  if (appointment?.patient) {
    await createNotification({
      type: "confirmed",
      title: "Turno confirmado",
      body: `Se confirmó el turno de ${appointment.patient.full_name} para el ${formatDateLong(
        toLocalDateKey(appointment.starts_at),
      )} a las ${formatTime(appointment.starts_at)}.`,
      appointmentId: id,
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function rejectAppointment(input: {
  appointmentId: string;
  reason?: string;
}) {
  await requireAdmin();
  const parsed = rejectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const admin = createSupabaseAdminClient();
  const appointment = await getAppointmentById(parsed.data.appointmentId);
  const { error } = await admin.rpc("app_reject_appointment", {
    p_id: parsed.data.appointmentId,
    p_reason: parsed.data.reason || null,
  });

  if (error) return { ok: false, error: mapDbError(error.message) };

  if (appointment?.patient) {
    await createNotification({
      type: "system",
      title: "Solicitud rechazada",
      body: `Se rechazó la solicitud de ${appointment.patient.full_name}. El horario quedó liberado.`,
      appointmentId: appointment.id,
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function cancelAppointmentAdmin(input: {
  appointmentId: string;
  reason?: string;
}) {
  const { user } = await requireAdmin();
  const parsed = rejectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const admin = createSupabaseAdminClient();
  const appointment = await getAppointmentById(parsed.data.appointmentId);
  const { error } = await admin.rpc("app_cancel_appointment", {
    p_id: parsed.data.appointmentId,
    p_reason: parsed.data.reason || `Cancelado por el administrador`,
  });

  if (error) return { ok: false, error: mapDbError(error.message) };

  await invalidateAppointmentTokens(parsed.data.appointmentId);
  await logNotification({
    appointmentId: parsed.data.appointmentId,
    channel: "system",
    status: "delivered",
    detail: `Cancelado por administrador (${user.id}).`,
  });

  if (appointment?.patient) {
    await createNotification({
      type: "system",
      title: "Turno cancelado",
      body: `Se canceló el turno de ${appointment.patient.full_name}. El horario quedó liberado.`,
      appointmentId: appointment.id,
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function adminRescheduleAppointment(input: {
  appointmentId: string;
  date: string;
  time: string;
}) {
  const { user } = await requireAdmin();
  const parsed = adminRescheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const start = localDateTimeToDate(parsed.data.date, parsed.data.time);
  const admin = createSupabaseAdminClient();
  const appointment = await getAppointmentById(parsed.data.appointmentId);
  const { error } = await admin.rpc("app_admin_reschedule", {
    p_appointment_id: parsed.data.appointmentId,
    p_starts_at: start.toISOString(),
  });

  if (error) return { ok: false, error: mapDbError(error.message) };

  await invalidateAppointmentTokens(parsed.data.appointmentId);
  await logNotification({
    appointmentId: parsed.data.appointmentId,
    channel: "system",
    status: "delivered",
    detail: `Reprogramado manualmente por administrador (${user.id}).`,
  });

  if (appointment?.patient) {
    await createNotification({
      type: "modified",
      title: "Turno reprogramado",
      body: `El turno de ${appointment.patient.full_name} se movió al ${formatDateLong(
        parsed.data.date,
      )} a las ${parsed.data.time}.`,
      appointmentId: appointment.id,
    });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function createManualAppointment(input: {
  name: string;
  phone: string;
  typeId: string;
  date: string;
  time: string;
  description?: string;
  adminNotes?: string;
  status?: "pending" | "confirmed";
}) {
  const { user } = await requireAdmin();
  const parsed = manualAppointmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const start = localDateTimeToDate(parsed.data.date, parsed.data.time);
  const admin = createSupabaseAdminClient();
  const { data: appointmentId, error } = await admin.rpc(
    "app_book_appointment",
    {
      p_patient_name: parsed.data.name,
      p_phone: normalizePhone(parsed.data.phone),
      p_phone_raw: parsed.data.phone,
      p_type_id: parsed.data.typeId,
      p_starts_at: start.toISOString(),
      p_description: parsed.data.description ?? "",
      p_source: "admin",
      p_status: parsed.data.status ?? "confirmed",
      p_admin_notes: parsed.data.adminNotes ?? null,
    },
  );

  if (error || !appointmentId) {
    return { ok: false, error: mapDbError(error?.message ?? "") };
  }

  await createNotification({
    type: "system",
    title: "Turno creado manualmente",
    body: `${parsed.data.name} – ${formatDateLong(parsed.data.date)} a las ${parsed.data.time}.`,
    appointmentId: appointmentId as string,
  });
  await logNotification({
    appointmentId: appointmentId as string,
    channel: "system",
    status: "delivered",
    detail: `Creado manualmente por administrador (${user.id}).`,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true, appointmentId: appointmentId as string };
}

export async function approveRescheduleRequest(requestId: string) {
  await requireAdmin();
  const parsed = typeIdSchema.safeParse({ id: requestId });
  if (!parsed.success) return { ok: false, error: "Solicitud inválida." };

  const admin = createSupabaseAdminClient();
  const { data: request } = await admin
    .from("appointment_reschedule_requests")
    .select("appointment_id")
    .eq("id", requestId)
    .maybeSingle();

  const { error } = await admin.rpc("app_approve_reschedule", {
    p_request_id: requestId,
  });

  if (error) return { ok: false, error: mapDbError(error.message) };

  await createNotification({
    type: "reschedule_approved",
    title: "Reprogramación aprobada",
    body: "La reprogramación solicitada fue aprobada y el turno se actualizó.",
    appointmentId: (request?.appointment_id as string) ?? null,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function rejectRescheduleRequest(input: {
  requestId: string;
  reason?: string;
}) {
  await requireAdmin();
  const parsedRequest = typeIdSchema.safeParse({ id: input.requestId });
  if (!parsedRequest.success) {
    return { ok: false, error: "Solicitud inválida." };
  }

  const admin = createSupabaseAdminClient();
  const { data: request } = await admin
    .from("appointment_reschedule_requests")
    .select("appointment_id")
    .eq("id", input.requestId)
    .maybeSingle();

  const { error } = await admin.rpc("app_reject_reschedule", {
    p_request_id: input.requestId,
    p_reason: input.reason || null,
  });

  if (error) return { ok: false, error: mapDbError(error.message) };

  await createNotification({
    type: "reschedule_rejected",
    title: "Reprogramación rechazada",
    body: "Se rechazó la reprogramación. El turno original se mantiene.",
    appointmentId: (request?.appointment_id as string) ?? null,
  });

  revalidatePath("/admin");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tipos de consulta
// ---------------------------------------------------------------------------
export async function saveAppointmentType(input: {
  id?: string;
  name: string;
  description?: string;
  durationMinutes: number | string;
  isPublic: boolean | string;
  isActive: boolean | string;
}) {
  await requireAdmin();
  const parsed = appointmentTypeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const admin = createSupabaseAdminClient();
  const payload = {
    name: parsed.data.name,
    description: parsed.data.description || null,
    duration_minutes: parsed.data.durationMinutes,
    is_public: parsed.data.isPublic,
    is_active: parsed.data.isActive,
  };

  const result = input.id
    ? await admin.from("appointment_types").update(payload).eq("id", input.id)
    : await admin.from("appointment_types").insert(payload);

  if (result.error) {
    return { ok: false, error: "No se pudo guardar el tipo de consulta." };
  }

  revalidatePath("/admin/types");
  revalidatePath("/admin");
  return { ok: true };
}

export async function setAppointmentTypeActive(id: string, active: boolean) {
  await requireAdmin();
  const parsed = typeIdSchema.safeParse({ id });
  if (!parsed.success) return { ok: false, error: "Tipo inválido." };

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("appointment_types")
    .update({ is_active: active })
    .eq("id", id);
  if (error) return { ok: false, error: "No se pudo actualizar." };
  revalidatePath("/admin/types");
  return { ok: true };
}

export async function deleteAppointmentType(id: string) {
  await requireAdmin();
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("appointment_types").delete().eq("id", id);
  if (error) {
    return {
      ok: false,
      error:
        "No se puede eliminar porque tiene turnos asociados. Podés desactivarlo.",
    };
  }
  revalidatePath("/admin/types");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Horarios recurrentes
// ---------------------------------------------------------------------------
export async function saveWeeklySchedule(input: {
  id?: string;
  weekday: number | string;
  startTime: string;
  endTime: string;
  isActive: boolean | string;
}) {
  await requireAdmin();
  const parsed = weeklyScheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  if (parsed.data.startTime >= parsed.data.endTime) {
    return { ok: false, error: "La hora de inicio debe ser menor al fin." };
  }

  const admin = createSupabaseAdminClient();
  const payload = {
    weekday: parsed.data.weekday,
    start_time: parsed.data.startTime,
    end_time: parsed.data.endTime,
    is_active: parsed.data.isActive,
  };

  const result = input.id
    ? await admin.from("weekly_schedules").update(payload).eq("id", input.id)
    : await admin.from("weekly_schedules").insert(payload);

  if (result.error) {
    return { ok: false, error: "No se pudo guardar el horario." };
  }

  revalidatePath("/admin/availability");
  return { ok: true };
}

export async function deleteWeeklySchedule(id: string) {
  await requireAdmin();
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("weekly_schedules").delete().eq("id", id);
  if (error) return { ok: false, error: "No se pudo eliminar el horario." };
  revalidatePath("/admin/availability");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Excepciones de fecha
// ---------------------------------------------------------------------------
export async function saveScheduleException(input: {
  date: string;
  isClosed: boolean | string;
  startTime?: string;
  endTime?: string;
  note?: string;
}) {
  await requireAdmin();
  const parsed = scheduleExceptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const isClosed = parsed.data.isClosed;
  const admin = createSupabaseAdminClient();

  const { error: deleteError } = await admin
    .from("schedule_exceptions")
    .delete()
    .eq("date", parsed.data.date);
  if (deleteError) {
    return { ok: false, error: "No se pudo actualizar la excepción." };
  }

  const { error } = await admin.from("schedule_exceptions").insert({
    date: parsed.data.date,
    is_closed: isClosed,
    start_time: isClosed ? null : parsed.data.startTime,
    end_time: isClosed ? null : parsed.data.endTime,
    note: parsed.data.note || null,
  });

  if (error) {
    return { ok: false, error: "No se pudo guardar la excepción." };
  }

  revalidatePath("/admin/availability");
  return { ok: true };
}

export async function deleteScheduleException(id: string) {
  await requireAdmin();
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("schedule_exceptions")
    .delete()
    .eq("id", id);
  if (error) return { ok: false, error: "No se pudo eliminar la excepción." };
  revalidatePath("/admin/availability");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Bloqueos puntuales
// ---------------------------------------------------------------------------
export async function saveBlockedPeriod(
  input: {
    date: string;
    startTime: string;
    endTime: string;
    reason?: string;
  },
  force = false,
) {
  const { user } = await requireAdmin();
  const parsed = blockPeriodSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const start = localDateTimeToDate(parsed.data.date, parsed.data.startTime);
  const end = localDateTimeToDate(parsed.data.date, parsed.data.endTime);

  const admin = createSupabaseAdminClient();

  const { data: conflicts, count } = await admin
    .from("appointments")
    .select("id", { count: "exact" })
    .in("status", ACTIVE_STATUSES)
    .lt("starts_at", end.toISOString())
    .gt("ends_at", start.toISOString());

  const conflictCount = count ?? conflicts?.length ?? 0;
  if (conflictCount > 0 && !force) {
    return {
      ok: false,
      error: `Este bloqueo se superpone con ${conflictCount} turno(s) activo(s). Revisalos antes de continuar.`,
      requiresConfirmation: true,
    };
  }

  const { error } = await admin.from("blocked_periods").insert({
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    reason: parsed.data.reason || null,
    created_by: user.id,
  });

  if (error) return { ok: false, error: "No se pudo crear el bloqueo." };

  revalidatePath("/admin/availability");
  revalidatePath("/admin/calendar");
  return { ok: true };
}

export async function deleteBlockedPeriod(id: string) {
  await requireAdmin();
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("blocked_periods").delete().eq("id", id);
  if (error) return { ok: false, error: "No se pudo eliminar el bloqueo." };
  revalidatePath("/admin/availability");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Notificaciones
// ---------------------------------------------------------------------------
export async function markNotificationReadAction(id: string) {
  await requireAdmin();
  const admin = createSupabaseAdminClient();
  await admin.from("notifications").update({ is_read: true }).eq("id", id);
  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
  return { ok: true };
}

export async function markAllNotificationsReadAction() {
  await requireAdmin();
  const admin = createSupabaseAdminClient();
  await admin
    .from("notifications")
    .update({ is_read: true })
    .eq("is_read", false);
  revalidatePath("/admin/notifications");
  revalidatePath("/admin");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// WhatsApp (enlaces manuales)
// ---------------------------------------------------------------------------
const MESSAGE_KINDS: MessageKind[] = [
  "confirmation",
  "reminder",
  "rejection",
  "cancellation",
  "reschedule_approved",
  "reschedule_rejected",
  "pending",
  "modification",
];

export async function getAppointmentMessage(input: {
  appointmentId: string;
  kind: MessageKind;
  hoursAhead?: number;
}) {
  await requireAdmin();
  if (!MESSAGE_KINDS.includes(input.kind)) {
    return { ok: false, error: "Tipo de mensaje inválido." };
  }

  const appointment = await getAppointmentById(input.appointmentId);
  if (!appointment || !appointment.patient) {
    return { ok: false, error: "No encontramos el turno." };
  }

  const { token } = await createActionToken(appointment.id, "cancel", 336);
  const managementUrl = buildManagementUrl(token);
  const dateLabel = formatDateLong(toLocalDateKey(appointment.starts_at));
  const timeLabel = formatTime(appointment.starts_at);

  const message = buildMessage(input.kind, {
    patientName: appointment.patient.full_name,
    dateLabel,
    timeLabel,
    typeName: appointment.appointment_type?.name,
    managementUrl,
    hoursAhead: input.hoursAhead,
  });

  const whatsappUrl = buildWhatsAppLink(
    appointment.patient.phone || appointment.patient.phone_raw || "",
    message,
  );

  await logNotification({
    appointmentId: appointment.id,
    channel: "whatsapp_link",
    status: "prepared",
    detail: `Mensaje preparado (${input.kind}). No se marcó como entregado.`,
  });

  return { ok: true, whatsappUrl, message };
}

export async function logWhatsAppOpened(appointmentId: string) {
  await requireAdmin();
  await logNotification({
    appointmentId,
    channel: "whatsapp_link",
    status: "opened",
    detail: "Enlace de WhatsApp abierto por el administrador.",
  });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Recordatorios
// ---------------------------------------------------------------------------
export async function processRemindersNow() {
  await requireAdmin();
  try {
    const result = await processDueReminders();
    revalidatePath("/admin/reminders");
    revalidatePath("/admin");
    return { ok: true, ...result };
  } catch (error) {
    console.error("processRemindersNow", error);
    return { ok: false, error: "No se pudieron procesar los recordatorios." };
  }
}

// ---------------------------------------------------------------------------
// Pacientes
// ---------------------------------------------------------------------------
export async function updatePatientAction(input: {
  patientId: string;
  fullName: string;
  phone: string;
  notes?: string;
}) {
  await requireAdmin();
  const parsed = updatePatientSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const admin = createSupabaseAdminClient();
  const phoneDigits = normalizePhone(parsed.data.phone);
  const update: Record<string, unknown> = {
    full_name: parsed.data.fullName,
    phone: phoneDigits,
    phone_raw: parsed.data.phone,
    notes: parsed.data.notes || null,
  };

  const { error } = await admin
    .from("patients")
    .update(update)
    .eq("id", parsed.data.patientId);

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Ya existe otro paciente con ese número de teléfono.",
      };
    }
    return { ok: false, error: "No se pudieron guardar los datos del paciente." };
  }

  revalidatePath("/admin/patients");
  revalidatePath(`/admin/patients/${parsed.data.patientId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Web Push
// ---------------------------------------------------------------------------
export async function savePushSubscription(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}) {
  await requireAdmin();
  const parsed = pushSubscriptionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("push_subscriptions").upsert(
    {
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      user_agent: parsed.data.userAgent || null,
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    console.error("savePushSubscription", error);
    return { ok: false, error: "No se pudo guardar la suscripción push." };
  }
  return { ok: true };
}

export async function deletePushSubscription(endpoint: string) {
  await requireAdmin();
  if (!endpoint) return { ok: false, error: "Suscripción inválida." };
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint);
  if (error) {
    return { ok: false, error: "No se pudo eliminar la suscripción push." };
  }
  return { ok: true };
}
