import { z } from "zod";
import { isValidPhone } from "./phone";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const dateString = z
  .string()
  .regex(dateRegex, "La fecha no es válida.");
export const timeString = z
  .string()
  .regex(timeRegex, "El horario no es válido.");
export const uuidString = z
  .string()
  .regex(uuidRegex, "El identificador no es válido.");

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Ingresá tu nombre y apellido.")
  .max(120, "El nombre es demasiado largo.");

export const phoneSchema = z
  .string()
  .trim()
  .min(6, "Ingresá un número de WhatsApp válido.")
  .refine(isValidPhone, "El número de WhatsApp no es válido.");

export const bookingSchema = z.object({
  typeId: uuidString,
  date: dateString,
  time: timeString,
  name: nameSchema,
  phone: phoneSchema,
  description: z
    .string()
    .trim()
    .max(500, "La descripción no puede superar los 500 caracteres.")
    .optional()
    .default(""),
  honeypot: z.string().optional().default(""),
  formLoadedAt: z.coerce.number().optional(),
});

export const rescheduleRequestSchema = z.object({
  token: z.string().min(20).max(200),
  date: dateString,
  time: timeString,
  note: z.string().trim().max(300).optional().default(""),
});

export const cancelRequestSchema = z.object({
  token: z.string().min(20).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().min(3, "Ingresá tu correo.").max(200),
  password: z.string().min(6, "Ingresá tu contraseña.").max(200),
});

export const appointmentTypeSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio.").max(80),
  description: z.string().trim().max(300).optional().default(""),
  durationMinutes: z.coerce
    .number()
    .int("La duración debe ser un número entero.")
    .min(5, "La duración mínima es 5 minutos.")
    .max(480, "La duración máxima es 480 minutos."),
  isPublic: z.coerce.boolean().default(true),
  isActive: z.coerce.boolean().default(true),
});

export const weeklyScheduleSchema = z.object({
  weekday: z.coerce.number().int().min(0).max(6),
  startTime: timeString,
  endTime: timeString,
  isActive: z.coerce.boolean().default(true),
});

export const scheduleExceptionSchema = z
  .object({
    date: dateString,
    isClosed: z.coerce.boolean().default(false),
    startTime: z.string().optional().default(""),
    endTime: z.string().optional().default(""),
    note: z.string().trim().max(200).optional().default(""),
  })
  .refine(
    (value) =>
      value.isClosed ||
      (timeRegex.test(value.startTime) &&
        timeRegex.test(value.endTime) &&
        value.startTime < value.endTime),
    {
      message:
        "Indicá un tramo válido (inicio y fin) o marcá el día como cerrado.",
      path: ["startTime"],
    },
  );

export const blockPeriodSchema = z
  .object({
    date: dateString,
    startTime: timeString,
    endTime: timeString,
    reason: z.string().trim().max(200).optional().default(""),
  })
  .refine((value) => value.startTime < value.endTime, {
    message: "El fin del bloqueo debe ser posterior al inicio.",
    path: ["endTime"],
  });

export const manualAppointmentSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
  typeId: uuidString,
  date: dateString,
  time: timeString,
  description: z.string().trim().max(500).optional().default(""),
  adminNotes: z.string().trim().max(500).optional().default(""),
  status: z.enum(["pending", "confirmed"]).default("confirmed"),
});

export const adminRescheduleSchema = z.object({
  appointmentId: uuidString,
  date: dateString,
  time: timeString,
});

export const rejectSchema = z.object({
  appointmentId: uuidString,
  reason: z.string().trim().max(300).optional().default(""),
});

export const updatePatientSchema = z.object({
  patientId: uuidString,
  fullName: nameSchema,
  phone: phoneSchema,
  notes: z.string().trim().max(1000).optional().default(""),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().trim().url("El endpoint de push no es válido.").max(2000),
  keys: z.object({
    p256dh: z.string().trim().min(10).max(500),
    auth: z.string().trim().min(5).max(500),
  }),
  userAgent: z.string().trim().max(300).optional().default(""),
});

export const idSchema = z.object({ id: uuidString });

export const typeIdSchema = z.object({ id: uuidString });

export const notificationReadSchema = z.object({ id: uuidString });

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Los datos ingresados no son válidos.";
}
