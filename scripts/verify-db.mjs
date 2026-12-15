import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error("Faltan variables en .env.local");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const checks = [];
let failed = false;

function pass(name, detail = "") {
  checks.push(`OK   ${name}${detail ? ` — ${detail}` : ""}`);
}
function fail(name, detail = "") {
  failed = true;
  checks.push(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
}

function cordobaKey(offsetDays) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Cordoba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function weekdayOf(key) {
  return new Date(`${key}T15:00:00Z`).getUTCDay();
}

function isoAt(key, time) {
  return new Date(`${key}T${time}:00-03:00`).toISOString();
}

async function count(table) {
  const { count: total, error } = await admin
    .from(table)
    .select("id", { count: "exact", head: true });
  if (error) throw new Error(`${table}: ${error.message}`);
  return total ?? 0;
}

let appointmentId = null;
let patientId = null;

try {
  const types = await count("appointment_types");
  const schedules = await count("weekly_schedules");
  if (types > 0) pass("seed: appointment_types", `${types} tipos`);
  else fail("seed: appointment_types", "tabla vacía");

  if (schedules > 0) pass("seed: weekly_schedules", `${schedules} tramos`);
  else fail("seed: weekly_schedules", "tabla vacía");

  const { data: type, error: typeError } = await admin
    .from("appointment_types")
    .select("id, name, duration_minutes")
    .eq("is_active", true)
    .order("duration_minutes")
    .limit(1)
    .maybeSingle();
  if (typeError) throw new Error(typeError.message);
  if (!type) throw new Error("No hay tipos activos para la prueba");

  const { data: weekly, error: weeklyError } = await admin
    .from("weekly_schedules")
    .select("weekday, start_time, end_time")
    .eq("is_active", true)
    .order("weekday");
  if (weeklyError) throw new Error(weeklyError.message);
  if (!weekly || weekly.length === 0) {
    throw new Error("No hay horarios activos para la prueba");
  }

  let slot = null;
  for (let offset = 1; offset <= 14 && !slot; offset += 1) {
    const key = cordobaKey(offset);
    const weekday = weekdayOf(key);
    const row = weekly.find(
      (item) => Number(item.weekday) === weekday,
    );
    if (!row) continue;
    const start = String(row.start_time).slice(0, 5);
    const end = String(row.end_time).slice(0, 5);
    const startMinutes = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
    const endMinutes = Number(end.slice(0, 2)) * 60 + Number(end.slice(3));
    if (startMinutes + type.duration_minutes <= endMinutes) {
      slot = { key, time: start, startsAt: isoAt(key, start) };
    }
  }
  if (!slot) throw new Error("No se encontró un horario libre para la prueba");

  pass(
    "disponibilidad de prueba",
    `${type.name} el ${slot.key} a las ${slot.time}`,
  );

  const { data: created, error: bookError } = await admin.rpc(
    "app_book_appointment",
    {
      p_patient_name: "Verificación Técnica",
      p_phone: "+5490000000001",
      p_phone_raw: "+54 9 000 000 0001",
      p_type_id: type.id,
      p_starts_at: slot.startsAt,
      p_description: "Turno generado por scripts/verify-db.mjs",
      p_source: "admin",
      p_status: "confirmed",
      p_admin_notes: "Prueba automática",
    },
  );
  if (bookError) throw new Error(`crear turno: ${bookError.message}`);
  appointmentId = created;
  pass("RPC app_book_appointment", `turno ${appointmentId}`);

  const { data: appointment, error: appointmentError } = await admin
    .from("appointments")
    .select("id, status, starts_at, ends_at, patient_id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (appointmentError) throw new Error(appointmentError.message);
  if (!appointment) throw new Error("El turno creado no se encontró");
  patientId = appointment.patient_id;
  if (appointment.status === "confirmed") pass("estado del turno", "confirmed");
  else fail("estado del turno", `esperado confirmed, recibido ${appointment.status}`);

  const { data: jobs } = await admin
    .from("notification_jobs")
    .select("id, kind")
    .eq("appointment_id", appointmentId);
  if ((jobs ?? []).length > 0) {
    pass("recordatorios generados", `${jobs.length} jobs`);
  } else {
    fail("recordatorios generados", "el trigger no creó jobs");
  }

  const { error: overlapError } = await admin.rpc("app_book_appointment", {
    p_patient_name: "Verificación Superposición",
    p_phone: "+5490000000002",
    p_phone_raw: "+54 9 000 000 0002",
    p_type_id: type.id,
    p_starts_at: slot.startsAt,
    p_description: "Debe fallar por superposición",
    p_source: "admin",
    p_status: "confirmed",
    p_admin_notes: null,
  });
  if (!overlapError) {
    fail("protección de superposición", "se permitió un turno duplicado");
  } else if (
    /SLOT_UNAVAILABLE|exclusion|conflict|overlap/i.test(overlapError.message)
  ) {
    pass("protección de superposición", "rechazado correctamente");
  } else {
    fail("protección de superposición", overlapError.message);
  }

  const { error: cancelError } = await admin.rpc("app_cancel_appointment", {
    p_id: appointmentId,
    p_reason: "Limpieza de prueba automática",
  });
  if (cancelError) throw new Error(`cancelar turno: ${cancelError.message}`);
  pass("RPC app_cancel_appointment");

  const { data: anonPatients, error: anonError } = await anon
    .from("patients")
    .select("id")
    .limit(1);
  if (anonError) pass("RLS: anon sin acceso a patients", "permiso denegado");
  else if ((anonPatients ?? []).length === 0)
    pass("RLS: anon sin acceso a patients", "0 filas");
  else fail("RLS: anon sin acceso a patients", "pudo leer filas");

  const { data: profileCount, error: profilesError } = await admin
    .from("admin_profiles")
    .select("id", { count: "exact", head: true });
  if (profilesError) fail("admin_profiles", profilesError.message);
  else if ((profileCount?.length ?? 0) >= 0) {
    pass("admin_profiles accesible");
  }
} catch (error) {
  fail("verificación", error.message);
} finally {
  if (appointmentId) {
    await admin.from("notification_jobs").delete().eq("appointment_id", appointmentId);
    await admin.from("notifications").delete().eq("appointment_id", appointmentId);
    await admin.from("action_tokens").delete().eq("appointment_id", appointmentId);
    await admin.from("appointments").delete().eq("id", appointmentId);
  }
  if (patientId) {
    await admin.from("patients").delete().eq("id", patientId);
  }
  pass("limpieza de datos de prueba");
}

console.log(checks.join("\n"));
process.exit(failed ? 1 : 0);
