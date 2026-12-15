-- =====================================================================
-- Migración 0002: Row Level Security (RLS)
-- Estrategia: la aplicación escribe SIEMPRE desde el servidor con la
-- service_role. El rol `authenticated` solo puede operar si el usuario
-- existe en admin_profiles y las políticas lo permiten. `anon` no tiene
-- ningún acceso directo a datos: la reserva pública pasa por el servidor.
-- =====================================================================

-- Helper: ¿el usuario autenticado es administrador?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_profiles where id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Habilitar RLS
-- ---------------------------------------------------------------------
alter table public.admin_profiles enable row level security;
alter table public.patients enable row level security;
alter table public.appointment_types enable row level security;
alter table public.appointments enable row level security;
alter table public.weekly_schedules enable row level security;
alter table public.schedule_exceptions enable row level security;
alter table public.blocked_periods enable row level security;
alter table public.appointment_reschedule_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_jobs enable row level security;
alter table public.notification_logs enable row level security;
alter table public.action_tokens enable row level security;
alter table public.push_subscriptions enable row level security;

-- ---------------------------------------------------------------------
-- admin_profiles: cada admin solo ve/edita su propio perfil.
-- (No usamos is_admin() acá para evitar recursión.)
-- ---------------------------------------------------------------------
drop policy if exists admin_profiles_select_self on public.admin_profiles;
create policy admin_profiles_select_self
  on public.admin_profiles for select to authenticated
  using (id = auth.uid());

drop policy if exists admin_profiles_update_self on public.admin_profiles;
create policy admin_profiles_update_self
  on public.admin_profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------
-- Políticas de administración (resto de tablas)
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'patients',
    'appointment_types',
    'appointments',
    'weekly_schedules',
    'schedule_exceptions',
    'blocked_periods',
    'appointment_reschedule_requests',
    'notifications',
    'notification_jobs',
    'notification_logs',
    'action_tokens',
    'push_subscriptions'
  ]
  loop
    execute format('drop policy if exists %I_admin_all on public.%I', t, t);
    execute format(
      'create policy %I_admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      t, t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Permisos de tabla
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant all on all tables in schema public to service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
