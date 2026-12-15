-- =====================================================================
-- Agenda Odontológica – Dr. Mario Krause
-- Migración 0001: esquema base
-- Ejecutar en el SQL Editor de Supabase (o con `supabase db push`).
-- =====================================================================

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
do $$ begin
  create type appointment_status as enum (
    'pending',
    'confirmed',
    'rejected',
    'cancelled',
    'reschedule_pending',
    'reschedule_confirmed'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type appointment_source as enum ('public', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type reschedule_status as enum ('pending', 'approved', 'rejected', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_type as enum (
    'new_request',
    'confirmed',
    'cancelled_by_patient',
    'reschedule_requested',
    'reschedule_approved',
    'reschedule_rejected',
    'modified',
    'system'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_job_kind as enum ('patient_reminder', 'admin_reminder');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_job_status as enum ('pending', 'processing', 'done', 'failed', 'skipped');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_channel as enum ('whatsapp_link', 'push', 'system');
exception when duplicate_object then null; end $$;

do $$ begin
  create type notification_log_status as enum ('prepared', 'opened', 'delivered', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type action_token_purpose as enum ('cancel', 'reschedule');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Función genérica updated_at
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- admin_profiles
-- ---------------------------------------------------------------------
create table if not exists public.admin_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Dr. Mario Krause',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_admin_profiles_updated on public.admin_profiles;
create trigger trg_admin_profiles_updated
before update on public.admin_profiles
for each row execute function public.set_updated_at();

-- Crea automáticamente el perfil al crear el usuario en Supabase Auth.
create or replace function public.handle_new_admin_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.admin_profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), 'Dr. Mario Krause')
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists trg_auth_user_created on auth.users;
create trigger trg_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_admin_user();

-- ---------------------------------------------------------------------
-- patients
-- ---------------------------------------------------------------------
create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  phone_raw text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists patients_phone_key on public.patients (phone);
create index if not exists patients_name_idx on public.patients (lower(full_name));

drop trigger if exists trg_patients_updated on public.patients;
create trigger trg_patients_updated
before update on public.patients
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- appointment_types
-- ---------------------------------------------------------------------
create table if not exists public.appointment_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  is_public boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists appointment_types_active_idx
  on public.appointment_types (is_active, is_public);

drop trigger if exists trg_appointment_types_updated on public.appointment_types;
create trigger trg_appointment_types_updated
before update on public.appointment_types
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- weekly_schedules (horarios recurrentes, varios tramos por día)
-- weekday: 0=domingo ... 6=sábado
-- ---------------------------------------------------------------------
create table if not exists public.weekly_schedules (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weekly_schedules_time_order check (start_time < end_time)
);

create index if not exists weekly_schedules_weekday_idx
  on public.weekly_schedules (weekday, start_time);

drop trigger if exists trg_weekly_schedules_updated on public.weekly_schedules;
create trigger trg_weekly_schedules_updated
before update on public.weekly_schedules
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- schedule_exceptions
-- Prioridad sobre el horario recurrente. Varias filas por fecha permiten
-- definir tramos especiales. is_closed=true cierra el día completo.
-- ---------------------------------------------------------------------
create table if not exists public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  is_closed boolean not null default false,
  start_time time,
  end_time time,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_exceptions_times check (
    (is_closed and start_time is null and end_time is null)
    or (not is_closed and start_time is not null and end_time is not null and start_time < end_time)
  )
);

create index if not exists schedule_exceptions_date_idx
  on public.schedule_exceptions (date);

drop trigger if exists trg_schedule_exceptions_updated on public.schedule_exceptions;
create trigger trg_schedule_exceptions_updated
before update on public.schedule_exceptions
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- blocked_periods (bloqueos puntuales por fecha/hora)
-- ---------------------------------------------------------------------
create table if not exists public.blocked_periods (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid references public.admin_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint blocked_periods_order check (starts_at < ends_at)
);

create index if not exists blocked_periods_range_idx
  on public.blocked_periods (starts_at, ends_at);

drop trigger if exists trg_blocked_periods_updated on public.blocked_periods;
create trigger trg_blocked_periods_updated
before update on public.blocked_periods
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- appointments
-- ---------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete restrict,
  appointment_type_id uuid not null references public.appointment_types (id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status appointment_status not null default 'pending',
  description text,
  source appointment_source not null default 'public',
  confirmed_at timestamptz,
  admin_notes text,
  cancelled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_order check (starts_at < ends_at)
);

-- CRÍTICO: ningún turno activo puede superponerse con otro turno activo.
-- Esta restricción es la última línea de defensa contra dobles reservas.
alter table public.appointments
  drop constraint if exists appointments_no_overlap;
alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (
    tstzrange(starts_at, ends_at, '[)') with &&
  )
  where (
    status in ('pending', 'confirmed', 'reschedule_pending', 'reschedule_confirmed')
  );

create index if not exists appointments_starts_idx on public.appointments (starts_at);
create index if not exists appointments_status_idx on public.appointments (status);
create index if not exists appointments_patient_idx on public.appointments (patient_id);
create index if not exists appointments_phone_search_idx
  on public.appointments (appointment_type_id);

drop trigger if exists trg_appointments_updated on public.appointments;
create trigger trg_appointments_updated
before update on public.appointments
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- appointment_reschedule_requests
-- ---------------------------------------------------------------------
create table if not exists public.appointment_reschedule_requests (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  requested_starts_at timestamptz not null,
  requested_ends_at timestamptz not null,
  status reschedule_status not null default 'pending',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint reschedule_order check (requested_starts_at < requested_ends_at)
);

-- Protege contra dos reprogramaciones pendientes que se superpongan.
alter table public.appointment_reschedule_requests
  drop constraint if exists reschedule_requests_no_overlap;
alter table public.appointment_reschedule_requests
  add constraint reschedule_requests_no_overlap
  exclude using gist (
    tstzrange(requested_starts_at, requested_ends_at, '[)') with &&
  )
  where (status = 'pending');

create unique index if not exists reschedule_one_pending_per_appointment
  on public.appointment_reschedule_requests (appointment_id)
  where (status = 'pending');

create index if not exists reschedule_appointment_idx
  on public.appointment_reschedule_requests (appointment_id);

drop trigger if exists trg_reschedule_requests_updated on public.appointment_reschedule_requests;
create trigger trg_reschedule_requests_updated
before update on public.appointment_reschedule_requests
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- notifications (panel)
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  type notification_type not null,
  title text not null,
  body text not null,
  appointment_id uuid references public.appointments (id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notifications_unread_idx
  on public.notifications (is_read, created_at desc);

drop trigger if exists trg_notifications_updated on public.notifications;
create trigger trg_notifications_updated
before update on public.notifications
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- notification_jobs (recordatorios programados)
-- ---------------------------------------------------------------------
create table if not exists public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  kind notification_job_kind not null,
  scheduled_at timestamptz not null,
  status notification_job_status not null default 'pending',
  attempts integer not null default 0,
  last_error text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notification_jobs_unique unique (appointment_id, kind)
);

create index if not exists notification_jobs_due_idx
  on public.notification_jobs (status, scheduled_at);

drop trigger if exists trg_notification_jobs_updated on public.notification_jobs;
create trigger trg_notification_jobs_updated
before update on public.notification_jobs
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- notification_logs
-- ---------------------------------------------------------------------
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.notification_jobs (id) on delete set null,
  appointment_id uuid references public.appointments (id) on delete set null,
  channel notification_channel not null,
  status notification_log_status not null,
  detail text,
  created_at timestamptz not null default now()
);

create index if not exists notification_logs_appointment_idx
  on public.notification_logs (appointment_id, created_at desc);

-- ---------------------------------------------------------------------
-- action_tokens (cancelación / reprogramación de pacientes)
-- Solo se almacena el hash SHA-256 del token.
-- ---------------------------------------------------------------------
create table if not exists public.action_tokens (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  token_hash text not null unique,
  purpose action_token_purpose not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists action_tokens_appointment_idx
  on public.action_tokens (appointment_id);

-- ---------------------------------------------------------------------
-- push_subscriptions (Web Push opcional)
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_push_subscriptions_updated on public.push_subscriptions;
create trigger trg_push_subscriptions_updated
before update on public.push_subscriptions
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Trigger: sincroniza los recordatorios con el estado/fecha del turno
-- ---------------------------------------------------------------------
create or replace function public.sync_appointment_reminders()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('confirmed', 'reschedule_confirmed') and new.starts_at > now() then
    insert into public.notification_jobs (appointment_id, kind, scheduled_at)
    values
      (new.id, 'patient_reminder', new.starts_at - interval '2 hours'),
      (new.id, 'admin_reminder', new.starts_at - interval '30 minutes')
    on conflict (appointment_id, kind) do update
      set scheduled_at = excluded.scheduled_at,
          status = 'pending',
          attempts = 0,
          last_error = null,
          updated_at = now();
  elsif new.status in ('cancelled', 'rejected') then
    update public.notification_jobs
      set status = 'skipped', updated_at = now()
      where appointment_id = new.id and status = 'pending';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_appointments_sync_reminders on public.appointments;
create trigger trg_appointments_sync_reminders
after insert or update of status, starts_at, ends_at
on public.appointments
for each row execute function public.sync_appointment_reminders();
