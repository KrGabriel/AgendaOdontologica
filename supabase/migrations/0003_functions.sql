-- =====================================================================
-- Migración 0003: funciones transaccionales (RPC)
-- Todas las escrituras críticas pasan por estas funciones, que:
--   1. Toman un advisory lock (serializa reservas concurrentes).
--   2. Validan conflictos contra turnos activos, reprogramaciones
--      pendientes y bloqueos.
--   3. Insertan/actualizan dentro de una transacción atómica.
-- La restricción de exclusión de `appointments` es la última defensa.
-- Solo service_role puede ejecutar estas funciones.
-- =====================================================================

-- ---------------------------------------------------------------------
-- ¿El intervalo se superpone con algo ocupado?
-- ---------------------------------------------------------------------
create or replace function public.app_slot_conflict(
  p_starts timestamptz,
  p_ends timestamptz,
  p_ignore_appointment uuid default null,
  p_ignore_request uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1 from public.appointments a
      where a.status in ('pending', 'confirmed', 'reschedule_pending', 'reschedule_confirmed')
        and a.id <> coalesce(p_ignore_appointment, '00000000-0000-0000-0000-000000000000'::uuid)
        and tstzrange(a.starts_at, a.ends_at, '[)') && tstzrange(p_starts, p_ends, '[)')
    )
    or exists (
      select 1 from public.appointment_reschedule_requests r
      where r.status = 'pending'
        and r.id <> coalesce(p_ignore_request, '00000000-0000-0000-0000-000000000000'::uuid)
        and tstzrange(r.requested_starts_at, r.requested_ends_at, '[)') && tstzrange(p_starts, p_ends, '[)')
    )
    or exists (
      select 1 from public.blocked_periods b
      where tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(p_starts, p_ends, '[)')
    );
$$;

-- ---------------------------------------------------------------------
-- Reserva desde la página pública (o alta manual del administrador)
-- ---------------------------------------------------------------------
create or replace function public.app_book_appointment(
  p_patient_name text,
  p_phone text,
  p_phone_raw text,
  p_type_id uuid,
  p_starts_at timestamptz,
  p_description text default null,
  p_source appointment_source default 'public',
  p_status appointment_status default 'pending',
  p_admin_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_duration integer;
  v_ends timestamptz;
  v_patient uuid;
  v_id uuid;
  v_status appointment_status := coalesce(p_status, 'pending');
begin
  if p_patient_name is null or length(trim(p_patient_name)) < 2 then
    raise exception using errcode = '22023', message = 'INVALID_NAME';
  end if;
  if p_phone is null or length(trim(p_phone)) < 6 then
    raise exception using errcode = '22023', message = 'INVALID_PHONE';
  end if;

  select duration_minutes into v_duration
  from public.appointment_types
  where id = p_type_id and is_active;

  if v_duration is null then
    raise exception using errcode = '22023', message = 'INVALID_TYPE';
  end if;

  if p_starts_at <= now() then
    raise exception using errcode = '22023', message = 'PAST_SLOT';
  end if;

  v_ends := p_starts_at + make_interval(mins => v_duration);

  perform pg_advisory_xact_lock(918273645);

  if public.app_slot_conflict(p_starts_at, v_ends) then
    raise exception using errcode = 'P0001', message = 'SLOT_UNAVAILABLE';
  end if;

  insert into public.patients (full_name, phone, phone_raw)
  values (trim(p_patient_name), p_phone, p_phone_raw)
  on conflict (phone) do update
    set full_name = excluded.full_name,
        phone_raw = excluded.phone_raw,
        updated_at = now()
  returning id into v_patient;

  insert into public.appointments (
    patient_id, appointment_type_id, starts_at, ends_at, status,
    description, source, confirmed_at, admin_notes
  )
  values (
    v_patient, p_type_id, p_starts_at, v_ends, v_status,
    nullif(trim(coalesce(p_description, '')), ''),
    coalesce(p_source, 'public'),
    case when v_status in ('confirmed', 'reschedule_confirmed') then now() else null end,
    p_admin_notes
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Confirmar / rechazar / cancelar turnos
-- ---------------------------------------------------------------------
create or replace function public.app_confirm_appointment(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.appointments
    set status = 'confirmed', confirmed_at = now()
    where id = p_id and status = 'pending';

  if not found then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;
end;
$$;

create or replace function public.app_reject_appointment(p_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.appointments
    set status = 'rejected', cancelled_reason = p_reason
    where id = p_id and status = 'pending';

  if not found then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;
end;
$$;

create or replace function public.app_cancel_appointment(p_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.appointment_reschedule_requests
    set status = 'cancelled', resolved_at = now()
    where appointment_id = p_id and status = 'pending';

  update public.appointments
    set status = 'cancelled', cancelled_reason = p_reason
    where id = p_id
      and status in ('pending', 'confirmed', 'reschedule_pending', 'reschedule_confirmed');

  if not found then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Paciente solicita reprogramación
-- ---------------------------------------------------------------------
create or replace function public.app_request_reschedule(
  p_appointment_id uuid,
  p_starts_at timestamptz,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments;
  v_duration integer;
  v_ends timestamptz;
  v_request_id uuid;
begin
  select * into v_appt
  from public.appointments
  where id = p_appointment_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  if v_appt.status = 'reschedule_pending' then
    raise exception using errcode = 'P0001', message = 'ALREADY_REQUESTED';
  end if;

  if v_appt.status not in ('confirmed', 'reschedule_confirmed') then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;

  select duration_minutes into v_duration
  from public.appointment_types
  where id = v_appt.appointment_type_id;

  if v_duration is null then
    raise exception using errcode = '22023', message = 'INVALID_TYPE';
  end if;

  if p_starts_at <= now() then
    raise exception using errcode = '22023', message = 'PAST_SLOT';
  end if;

  v_ends := p_starts_at + make_interval(mins => v_duration);

  perform pg_advisory_xact_lock(918273645);

  if public.app_slot_conflict(p_starts_at, v_ends, p_ignore_appointment => p_appointment_id) then
    raise exception using errcode = 'P0001', message = 'SLOT_UNAVAILABLE';
  end if;

  insert into public.appointment_reschedule_requests (
    appointment_id, requested_starts_at, requested_ends_at, note
  )
  values (p_appointment_id, p_starts_at, v_ends, nullif(trim(coalesce(p_note, '')), ''))
  returning id into v_request_id;

  update public.appointments
    set status = 'reschedule_pending'
    where id = p_appointment_id;

  return v_request_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Administrador aprueba / rechaza reprogramación
-- ---------------------------------------------------------------------
create or replace function public.app_approve_reschedule(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.appointment_reschedule_requests;
begin
  select * into v_req
  from public.appointment_reschedule_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  if v_req.status <> 'pending' then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;

  perform pg_advisory_xact_lock(918273645);

  if public.app_slot_conflict(
    v_req.requested_starts_at,
    v_req.requested_ends_at,
    p_ignore_appointment => v_req.appointment_id,
    p_ignore_request => p_request_id
  ) then
    raise exception using errcode = 'P0001', message = 'SLOT_UNAVAILABLE';
  end if;

  update public.appointments
    set starts_at = v_req.requested_starts_at,
        ends_at = v_req.requested_ends_at,
        status = 'reschedule_confirmed',
        confirmed_at = now()
    where id = v_req.appointment_id;

  update public.appointment_reschedule_requests
    set status = 'approved', resolved_at = now()
    where id = p_request_id;
end;
$$;

create or replace function public.app_reject_reschedule(p_request_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appointment_id uuid;
begin
  select appointment_id into v_appointment_id
  from public.appointment_reschedule_requests
  where id = p_request_id and status = 'pending'
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;

  update public.appointment_reschedule_requests
    set status = 'rejected', resolved_at = now(), note = coalesce(p_reason, note)
    where id = p_request_id;

  update public.appointments
    set status = 'confirmed'
    where id = v_appointment_id and status = 'reschedule_pending';
end;
$$;

-- ---------------------------------------------------------------------
-- Administrador reprograma manualmente (cambia fecha/hora)
-- ---------------------------------------------------------------------
create or replace function public.app_admin_reschedule(
  p_appointment_id uuid,
  p_starts_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt public.appointments;
  v_duration integer;
  v_ends timestamptz;
  v_new_status appointment_status;
begin
  select * into v_appt
  from public.appointments
  where id = p_appointment_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'NOT_FOUND';
  end if;

  if v_appt.status not in ('pending', 'confirmed', 'reschedule_pending', 'reschedule_confirmed') then
    raise exception using errcode = 'P0001', message = 'INVALID_STATUS';
  end if;

  select duration_minutes into v_duration
  from public.appointment_types
  where id = v_appt.appointment_type_id;

  v_ends := p_starts_at + make_interval(mins => v_duration);

  perform pg_advisory_xact_lock(918273645);

  update public.appointment_reschedule_requests
    set status = 'cancelled', resolved_at = now()
    where appointment_id = p_appointment_id and status = 'pending';

  if public.app_slot_conflict(p_starts_at, v_ends, p_ignore_appointment => p_appointment_id) then
    raise exception using errcode = 'P0001', message = 'SLOT_UNAVAILABLE';
  end if;

  v_new_status := case
    when v_appt.status = 'pending' then 'pending'::appointment_status
    else 'confirmed'::appointment_status
  end;

  update public.appointments
    set starts_at = p_starts_at,
        ends_at = v_ends,
        status = v_new_status,
        confirmed_at = case
          when v_new_status = 'pending' then null
          else coalesce(confirmed_at, now())
        end
    where id = p_appointment_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Procesamiento de recordatorios: reclama trabajos vencidos de forma
-- atómica (evita que dos ejecuciones del cron procesen el mismo job).
-- ---------------------------------------------------------------------
create or replace function public.app_claim_notification_jobs(p_limit integer default 20)
returns setof public.notification_jobs
language sql
security definer
set search_path = public
as $$
  with due as (
    select id
    from public.notification_jobs
    where status = 'pending' and scheduled_at <= now()
    order by scheduled_at
    limit greatest(p_limit, 1)
    for update skip locked
  )
  update public.notification_jobs j
    set status = 'processing', attempts = j.attempts + 1, updated_at = now()
    from due
    where j.id = due.id
    returning j.*;
$$;

-- ---------------------------------------------------------------------
-- Permisos: solo el backend (service_role) ejecuta estas funciones.
-- ---------------------------------------------------------------------
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'app_slot_conflict(timestamptz, timestamptz, uuid, uuid)',
    'app_book_appointment(text, text, text, uuid, timestamptz, text, appointment_source, appointment_status, text)',
    'app_confirm_appointment(uuid)',
    'app_reject_appointment(uuid, text)',
    'app_cancel_appointment(uuid, text)',
    'app_request_reschedule(uuid, timestamptz, text)',
    'app_approve_reschedule(uuid)',
    'app_reject_reschedule(uuid, text)',
    'app_admin_reschedule(uuid, timestamptz)',
    'app_claim_notification_jobs(integer)'
  ]
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
end $$;
