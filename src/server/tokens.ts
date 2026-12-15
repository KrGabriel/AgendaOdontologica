import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/env";
import type {
  ActionTokenRow,
  Appointment,
  AppointmentType,
  Patient,
} from "@/lib/types";

export interface ResolvedActionToken {
  token: ActionTokenRow;
  appointment: Appointment;
  patient: Pick<Patient, "id" | "full_name" | "phone" | "phone_raw">;
  appointmentType: Pick<AppointmentType, "id" | "name" | "duration_minutes">;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createActionToken(
  appointmentId: string,
  purpose: "cancel" | "reschedule" = "cancel",
  ttlHours = 168,
): Promise<{ token: string; expiresAt: string }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ttlHours * 3_600_000).toISOString();
  const admin = createSupabaseAdminClient();

  const { error } = await admin.from("action_tokens").insert({
    appointment_id: appointmentId,
    token_hash: hashToken(token),
    purpose,
    expires_at: expiresAt,
  });

  if (error) {
    throw new Error(`No se pudo generar el enlace seguro: ${error.message}`);
  }

  return { token, expiresAt };
}

export function buildManagementUrl(token: string): string {
  return `${getSiteUrl()}/gestion?token=${encodeURIComponent(token)}`;
}

export async function resolveActionToken(
  token: string,
): Promise<ResolvedActionToken | null> {
  if (!token || token.length < 20 || token.length > 200) return null;

  const admin = createSupabaseAdminClient();
  const { data: tokenRow, error } = await admin
    .from("action_tokens")
    .select("*")
    .eq("token_hash", hashToken(token))
    .maybeSingle<ActionTokenRow>();

  if (error || !tokenRow) return null;
  if (tokenRow.used_at) return null;
  if (new Date(tokenRow.expires_at).getTime() <= Date.now()) return null;

  const { data: appointment } = await admin
    .from("appointments")
    .select("*")
    .eq("id", tokenRow.appointment_id)
    .maybeSingle<Appointment>();

  if (!appointment) return null;

  const [{ data: patient }, { data: appointmentType }] = await Promise.all([
    admin
      .from("patients")
      .select("id, full_name, phone, phone_raw")
      .eq("id", appointment.patient_id)
      .maybeSingle<Pick<Patient, "id" | "full_name" | "phone" | "phone_raw">>(),
    admin
      .from("appointment_types")
      .select("id, name, duration_minutes")
      .eq("id", appointment.appointment_type_id)
      .maybeSingle<Pick<AppointmentType, "id" | "name" | "duration_minutes">>(),
  ]);

  if (!patient || !appointmentType) return null;

  return { token: tokenRow, appointment, patient, appointmentType };
}

export async function markTokenUsed(tokenId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin
    .from("action_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("id", tokenId);
}

export async function invalidateAppointmentTokens(
  appointmentId: string,
): Promise<void> {
  const admin = createSupabaseAdminClient();
  await admin
    .from("action_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("appointment_id", appointmentId)
    .is("used_at", null);
}
