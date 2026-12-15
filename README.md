# Agenda odontológica — Dr. Mario Krause

Aplicación web de agenda para un consultorio odontológico. Incluye una página
pública para solicitar turnos y un panel privado para gestionar la agenda.

- **Público:** información del consultorio y solicitud de turno en 4 pasos.
- **Panel:** calendario mensual, confirmación/rechazo de solicitudes, creación de
  turnos manuales, reprogramaciones, pacientes, horarios y bloqueos.
- **Regla central:** todo turno solicitado desde la web queda **pendiente** hasta
  que el profesional lo confirma. No hay autoconfirmación.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4 (vía `@tailwindcss/turbopack`)
- Supabase (Postgres + Auth) con RLS y funciones transaccionales
- `date-fns` / `date-fns-tz` para la zona horaria del consultorio
- `zod` para validación
- Vitest para pruebas unitarias
- PWA básica (manifest + service worker + página offline)

## Requisitos

- Node.js 22+
- Proyecto de Supabase
- (Opcional) Vercel para despliegue

## Puesta en marcha

1. Instalar dependencias:

   ```bash
   npm install
   ```

2. Crear `.env.local` a partir de `.env.example`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   CRON_SECRET=un-secreto-largo-y-aleatorio
   ```

   `SUPABASE_SERVICE_ROLE_KEY` **solo** se usa en el servidor. Nunca debe
   exponerse al navegador. No la prefijes con `NEXT_PUBLIC_`.

3. Aplicar las migraciones en el proyecto de Supabase, **en orden**:

   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_rls.sql`
   - `supabase/migrations/0003_functions.sql`
   - `supabase/migrations/0004_seed.sql`

   Podés pegarlas en el SQL Editor del dashboard o usar Supabase CLI
   (`supabase db push`). El seed crea horarios iniciales y un tipo de consulta.

4. Crear el usuario del profesional:

   - En Supabase → **Authentication → Users → Add user**, crear el correo y la
     contraseña del Dr. Krause.
   - El trigger `handle_new_admin_user` crea automáticamente el registro en
     `admin_profiles`.
   - **Importante:** desactivá el registro público de usuarios en
     Authentication → Providers → Email (o restringí las altas), porque cualquier
     usuario de Auth obtiene perfil de administrador por el trigger.

5. Levantar la app:

   ```bash
   npm run dev
   ```

   - Sitio público: <http://localhost:3000>
   - Panel: <http://localhost:3000/admin/login>

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Servidor de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sin emitir |
| `npm run test` | Pruebas con Vitest |
| `npm run verify:db` | Verificación contra Supabase real (crea y elimina un turno de prueba) |

## Decisiones de diseño

- **Zona horaria fija:** `America/Argentina/Cordoba`. Las fechas internas se
  manejan como `yyyy-MM-dd` y `HH:MM`; los instantes se guardan en UTC.
- **Sin superposiciones:** la tabla `appointments` tiene una restricción de
  exclusión (`tstzrange` + `btree_gist`) para estados activos. Las operaciones
  críticas usan funciones `SECURITY DEFINER` con `pg_advisory_xact_lock`, por lo
  que dos reservas simultáneas no pueden pisarse.
- **Reprogramaciones:** la solicitud pendiente reserva provisionalmente el nuevo
  horario mediante otra restricción de exclusión. Al aprobar, el turno se mueve;
  al rechazar, el turno original sigue vigente.
- **Recordatorios:** un trigger en `appointments` crea jobs (paciente 2 h antes,
  profesional 30 min antes). `/api/cron/reminders` los procesa de forma atómica.
- **WhatsApp manual:** la app genera enlaces `wa.me` con el texto preparado y un
  token de gestión. El envío lo hace el profesional; la app registra
  `prepared`/`opened`, nunca `delivered`.
- **Tokens de gestión:** 32 bytes aleatorios, solo se guarda su hash SHA-256.
- **Seguridad:** RLS habilitado, `anon` sin acceso a tablas, `service_role`
  únicamente en el servidor. El proxy de Next refresca la sesión y protege
  `/admin`.

## Recordatorios y cron

`vercel.json` define un cron diario (12:00 UTC, 09:00 en Córdoba) hacia
`/api/cron/reminders`. Es compatible con el plan Hobby de Vercel, que solo
permite una ejecución diaria por cron.

- En Vercel, definí `CRON_SECRET` y Vercel enviará
  `Authorization: Bearer <CRON_SECRET>` automáticamente.
- El cron diario alcanza como respaldo, pero los recordatorios de 2 horas y 30
  minutos antes no saldrían a tiempo con esa frecuencia.
- Para recordatorios puntuales en Hobby, configurá un servicio externo gratuito
  (por ejemplo cron-job.org o Cloudflare Workers Cron Triggers) que haga GET
  cada 5 minutos a `https://TU-APP.vercel.app/api/cron/reminders` con el header
  `Authorization: Bearer TU_CRON_SECRET`.
- Con plan Pro de Vercel se puede volver a `*/5 * * * *` en `vercel.json`.
- También se puede ejecutar manualmente desde **Panel → Recordatorios**.

## Web Push (opcional)

El envío de Web Push está implementado en el servidor (`sendPush`) y requiere:

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:consultorio@example.com
```

Sin estas variables, los recordatorios quedan como avisos internos en el panel
(no se pierde información). La suscripción de navegador no está incluida en la
UI de esta versión.

## Estructura

```
src/
  app/
    page.tsx                 Landing pública
    turno/                   Asistente de solicitud
    gestion/                 Cancelar / reprogramar con token
    admin/login/             Acceso
    admin/(panel)/           Panel protegido (dashboard, calendario, etc.)
    api/cron/reminders/      Procesamiento de recordatorios
  components/                UI y componentes reutilizables
  lib/                       Dominio, validación, fechas, Supabase
  server/                    Consultas y server actions
supabase/migrations/         Esquema, RLS, funciones y seed
public/                      Manifest, service worker, íconos
```

## Verificación

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Despliegue en Vercel

1. Importar el repositorio.
2. Configurar las variables de entorno (incluida `CRON_SECRET`).
3. Ajustar `NEXT_PUBLIC_SITE_URL` al dominio final.
4. Desplegar. Las migraciones se aplican aparte en Supabase.
