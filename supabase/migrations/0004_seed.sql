-- =====================================================================
-- Migración 0004: configuración inicial (horarios + tipo de consulta)
-- Idempotente: no duplica datos si ya fue ejecutada.
-- =====================================================================

-- Horarios habituales:
-- Lunes a viernes: 08:00–11:30 y 16:00–18:30
-- Sábado: 08:00–11:30
-- Jueves / domingo: cerrados (sin tramos)
do $$
begin
  if not exists (select 1 from public.weekly_schedules) then
    insert into public.weekly_schedules (weekday, start_time, end_time) values
      (1, '08:00', '11:30'),
      (1, '16:00', '18:30'),
      (2, '08:00', '11:30'),
      (2, '16:00', '18:30'),
      (3, '08:00', '11:30'),
      (3, '16:00', '18:30'),
      (5, '08:00', '11:30'),
      (5, '16:00', '18:30'),
      (6, '08:00', '11:30');
  end if;
end $$;

-- Tipo de consulta genérico inicial (duración editable desde el panel).
insert into public.appointment_types (name, description, duration_minutes, is_public, is_active)
select
  'Consulta odontológica',
  'Consulta general. La duración puede ajustarse desde el panel.',
  30,
  true,
  true
where not exists (select 1 from public.appointment_types);
