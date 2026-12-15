"use server";

import { headers } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getAppointmentTypeById,
  getDaySlots,
  getMonthSlots,
} from "@/server/availability";
import {
  bookingSchema,
  cancelRequestSchema,
  firstIssue,
  rescheduleRequestSchema,
} from "@/lib/validation";
import { normalizePhone } from "@/lib/phone";
import {
  addMinutes,
  formatDateLong,
  formatTime,
  localDateTimeToDate,
  toLocalDateKey,
} from "@/lib/datetime";
import { MAX_DAYS_AHEAD, MIN_LEAD_MINUTES } from "@/lib/constants";
import { rateLimit } from "@/lib/rate-limit";
import { createNotification, logNotification } from "@/server/notifications";
import {
  invalidateAppointmentTokens,
  markTokenUsed,
  resolveActionToken,
} from "@/server/tokens";
import type {
  AvailabilityResponse,
  BookingResponse,
  SimpleResponse,
} from "@/lib/action-types";

async function getClientIp(): Promise<string> {
  const headerList = await headers();
  return (
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerList.get("x-real-ip") ||
    "desconocido"
  );
}

function mapDbError(message: string): string {
  if (message.includes("SLOT_UNAVAILABLE")) {
    return "Ese horario acaba de ser ocupado. Por favor, elegí otro.";
  }
  if (message.includes("PAST_SLOT")) {
    return "Ese horario ya no está disponible. Elegí otro, por favor.";
  }
  if (message.includes("INVALID_TYPE")) {
    return "El tipo de consulta seleccionado no está disponible.";
  }
  if (message.includes("ALREADY_REQUESTED")) {
    return "Ya existe una solicitud de reprogramación pendiente para este turno.";
  }
  if (message.includes("INVALID_STATUS")) {
    return "El turno ya no se encuentra en un estado que permita esta acción.";
  }
  if (message.includes("NOT_FOUND")) {
    return "No encontramos el turno solicitado.";
  }
  return "No pudimos procesar la operación. Intentá nuevamente.";
}

function assertMonthKey(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

export async function fetchMonthAvailability(
  month: string,
  typeId: string,
): Promise<AvailabilityResponse> {
  try {
    const ip = await getClientIp();
    if (!rateLimit(`avail:${ip}`, 90, 60_000).ok) {
      return { ok: false, error: "Demasiadas consultas. Esperá un momento." };
    }
    if (!assertMonthKey(month)) {
      return { ok: false, error: "Mes inválido." };
    }
    const type = await getAppointmentTypeById(typeId);
    if (!type || !type.is_active || !type.is_public) {
      return { ok: false, error: "Tipo de consulta no disponible." };
    }
    const slotsByDate = await getMonthSlots({
      monthKey: month,
      durationMinutes: type.duration_minutes,
    });
    return { ok: true, slotsByDate, durationMinutes: type.duration_minutes };
  } catch (error) {
    console.error("fetchMonthAvailability", error);
    return { ok: false, error: "No pudimos cargar la disponibilidad." };
  }
}

export async function fetchDaySlots(
  dateKey: string,
  typeId: string,
): Promise<AvailabilityResponse> {
  try {
    const ip = await getClientIp();
    if (!rateLimit(`slots:${ip}`, 120, 60_000).ok) {
      return { ok: false, error: "Demasiadas consultas. Esperá un momento." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return { ok: false, error: "Fecha inválida." };
    }
    const type = await getAppointmentTypeById(typeId);
    if (!type || !type.is_active || !type.is_public) {
      return { ok: false, error: "Tipo de consulta no disponible." };
    }
    const slots = await getDaySlots({
      dateKey,
      durationMinutes: type.duration_minutes,
    });
    return { ok: true, slots, durationMinutes: type.duration_minutes };
  } catch (error) {
    console.error("fetchDaySlots", error);
    return { ok: false, error: "No pudimos cargar los horarios disponibles." };
  }
}

export async function createBooking(input: {
  typeId: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  description?: string;
  honeypot?: string;
  formLoadedAt?: number;
}): Promise<BookingResponse> {
  try {
    const ip = await getClientIp();
    const limit = rateLimit(`booking:${ip}`, 6, 10 * 60_000);
    if (!limit.ok) {
      return {
        ok: false,
        error: `Demasiados intentos. Volvé a intentar en ${limit.retryAfterSeconds} segundos.`,
      };
    }

    const parsed = bookingSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: firstIssue(parsed.error) };
    }
    const data = parsed.data;

    if (data.honeypot) {
      return { ok: false, error: "No pudimos procesar la solicitud." };
    }
    if (
      data.formLoadedAt &&
      Date.now() - data.formLoadedAt < 1200
    ) {
      return { ok: false, error: "No pudimos procesar la solicitud." };
    }

    const type = await getAppointmentTypeById(data.typeId);
    if (!type || !type.is_active || !type.is_public) {
      return { ok: false, error: "El tipo de consulta no está disponible." };
    }

    const start = localDateTimeToDate(data.date, data.time);
    const todayKey = toLocalDateKey(new Date());
    if (data.date < todayKey) {
      return { ok: false, error: "No se pueden solicitar turnos en fechas pasadas." };
    }
    const maxKey = toLocalDateKey(
      addMinutes(new Date(), MAX_DAYS_AHEAD * 24 * 60),
    );
    if (data.date > maxKey) {
      return {
        ok: false,
        error: `Solo se pueden solicitar turnos con hasta ${MAX_DAYS_AHEAD} días de anticipación.`,
      };
    }
    if (start.getTime() < Date.now() + MIN_LEAD_MINUTES * 60_000) {
      return {
        ok: false,
        error: "El horario elegido ya no está disponible. Elegí otro, por favor.",
      };
    }

    // Revalidación de disponibilidad en el servidor.
    const availableSlots = await getDaySlots({
      dateKey: data.date,
      durationMinutes: type.duration_minutes,
    });
    if (!availableSlots.includes(data.time)) {
      return {
        ok: false,
        error: "El horario elegido ya no está disponible. Elegí otro, por favor.",
      };
    }

    const admin = createSupabaseAdminClient();
    const { data: appointmentId, error } = await admin.rpc(
      "app_book_appointment",
      {
        p_patient_name: data.name,
        p_phone: normalizePhone(data.phone),
        p_phone_raw: data.phone,
        p_type_id: data.typeId,
        p_starts_at: start.toISOString(),
        p_description: data.description ?? "",
        p_source: "public",
        p_status: "pending",
        p_admin_notes: null,
      },
    );

    if (error || !appointmentId) {
      return {
        ok: false,
        error: mapDbError(error?.message ?? ""),
      };
    }

    await createNotification({
      type: "new_request",
      title: "Nueva solicitud de turno",
      body: `${data.name} solicitó un turno para el ${formatDateLong(data.date)} a las ${data.time}.`,
      appointmentId: appointmentId as string,
    });

    return { ok: true, appointmentId: appointmentId as string };
  } catch (error) {
    console.error("createBooking", error);
    return {
      ok: false,
      error: "Ocurrió un error inesperado. Intentá nuevamente.",
    };
  }
}

export async function fetchManageMonth(input: {
  token: string;
  month: string;
}): Promise<AvailabilityResponse> {
  try {
    const ip = await getClientIp();
    if (!rateLimit(`manage-m:${ip}`, 60, 60_000).ok) {
      return { ok: false, error: "Demasiadas consultas. Esperá un momento." };
    }
    const resolved = await resolveActionToken(input.token);
    if (!resolved) {
      return { ok: false, error: "El enlace no es válido o expiró." };
    }
    if (!assertMonthKey(input.month)) {
      return { ok: false, error: "Mes inválido." };
    }
    const slotsByDate = await getMonthSlots({
      monthKey: input.month,
      durationMinutes: resolved.appointmentType.duration_minutes,
      ignoreIds: [resolved.appointment.id],
    });
    return {
      ok: true,
      slotsByDate,
      durationMinutes: resolved.appointmentType.duration_minutes,
    };
  } catch (error) {
    console.error("fetchManageMonth", error);
    return { ok: false, error: "No pudimos cargar la disponibilidad." };
  }
}

export async function fetchManageDay(input: {
  token: string;
  date: string;
}): Promise<AvailabilityResponse> {
  try {
    const ip = await getClientIp();
    if (!rateLimit(`manage-d:${ip}`, 90, 60_000).ok) {
      return { ok: false, error: "Demasiadas consultas. Esperá un momento." };
    }
    const resolved = await resolveActionToken(input.token);
    if (!resolved) {
      return { ok: false, error: "El enlace no es válido o expiró." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      return { ok: false, error: "Fecha inválida." };
    }
    const slots = await getDaySlots({
      dateKey: input.date,
      durationMinutes: resolved.appointmentType.duration_minutes,
      ignoreIds: [resolved.appointment.id],
    });
    return {
      ok: true,
      slots,
      durationMinutes: resolved.appointmentType.duration_minutes,
    };
  } catch (error) {
    console.error("fetchManageDay", error);
    return { ok: false, error: "No pudimos cargar los horarios disponibles." };
  }
}

export async function submitReschedule(input: {
  token: string;
  date: string;
  time: string;
  note?: string;
}): Promise<SimpleResponse> {
  try {
    const ip = await getClientIp();
    if (!rateLimit(`manage-r:${ip}`, 6, 10 * 60_000).ok) {
      return { ok: false, error: "Demasiados intentos. Esperá un momento." };
    }
    const parsed = rescheduleRequestSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: firstIssue(parsed.error) };
    }

    const resolved = await resolveActionToken(parsed.data.token);
    if (!resolved) {
      return { ok: false, error: "El enlace no es válido o expiró." };
    }

    const start = localDateTimeToDate(parsed.data.date, parsed.data.time);
    if (start.getTime() < Date.now() + MIN_LEAD_MINUTES * 60_000) {
      return {
        ok: false,
        error: "El horario elegido ya no está disponible. Elegí otro.",
      };
    }

    const availableSlots = await getDaySlots({
      dateKey: parsed.data.date,
      durationMinutes: resolved.appointmentType.duration_minutes,
      ignoreIds: [resolved.appointment.id],
    });
    if (!availableSlots.includes(parsed.data.time)) {
      return {
        ok: false,
        error: "El horario elegido ya no está disponible. Elegí otro.",
      };
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin.rpc("app_request_reschedule", {
      p_appointment_id: resolved.appointment.id,
      p_starts_at: start.toISOString(),
      p_note: parsed.data.note ?? "",
    });

    if (error) {
      return { ok: false, error: mapDbError(error.message) };
    }

    await createNotification({
      type: "reschedule_requested",
      title: "Solicitud de reprogramación",
      body: `${resolved.patient.full_name} solicitó reprogramar su turno para el ${formatDateLong(parsed.data.date)} a las ${parsed.data.time}.`,
      appointmentId: resolved.appointment.id,
    });

    return { ok: true };
  } catch (error) {
    console.error("submitReschedule", error);
    return { ok: false, error: "No pudimos registrar la reprogramación." };
  }
}

export async function cancelByToken(token: string): Promise<SimpleResponse> {
  try {
    const ip = await getClientIp();
    if (!rateLimit(`manage-c:${ip}`, 8, 10 * 60_000).ok) {
      return { ok: false, error: "Demasiados intentos. Esperá un momento." };
    }
    const parsed = cancelRequestSchema.safeParse({ token });
    if (!parsed.success) {
      return { ok: false, error: "El enlace no es válido." };
    }
    const resolved = await resolveActionToken(parsed.data.token);
    if (!resolved) {
      return { ok: false, error: "El enlace no es válido o expiró." };
    }

    const admin = createSupabaseAdminClient();
    const { error } = await admin.rpc("app_cancel_appointment", {
      p_id: resolved.appointment.id,
      p_reason: "Cancelado por el paciente mediante enlace seguro.",
    });

    if (error) {
      return { ok: false, error: mapDbError(error.message) };
    }

    await Promise.all([
      markTokenUsed(resolved.token.id),
      invalidateAppointmentTokens(resolved.appointment.id),
      createNotification({
        type: "cancelled_by_patient",
        title: "Turno cancelado por el paciente",
        body: `${resolved.patient.full_name} canceló el turno del ${formatDateLong(
          toLocalDateKey(resolved.appointment.starts_at),
        )} a las ${formatTime(
          resolved.appointment.starts_at,
        )}. El horario quedó liberado.`,
        appointmentId: resolved.appointment.id,
      }),
      logNotification({
        appointmentId: resolved.appointment.id,
        channel: "system",
        status: "delivered",
        detail: "Cancelación realizada por el paciente con token válido.",
      }),
    ]);

    return { ok: true };
  } catch (error) {
    console.error("cancelByToken", error);
    return { ok: false, error: "No pudimos cancelar el turno." };
  }
}
