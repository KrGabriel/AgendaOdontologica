import { Alert } from "@/components/ui";
import { AvailabilityManager } from "./availability-manager";
import {
  getBlockedPeriods,
  getScheduleExceptionsRange,
  getWeeklySchedules,
} from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import { toLocalDateKey } from "@/lib/datetime";
import { MAX_DAYS_AHEAD } from "@/lib/constants";
import type {
  BlockedPeriod,
  ScheduleException,
  WeeklySchedule,
} from "@/lib/types";

export const metadata = { title: "Disponibilidad" };

export default async function AdminAvailabilityPage() {
  await requireAdmin();
  let weekly: WeeklySchedule[] = [];
  let exceptions: ScheduleException[] = [];
  let blocked: BlockedPeriod[] = [];
  let loadError = false;

  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const maxKey = toLocalDateKey(
    new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000),
  );

  try {
    [weekly, exceptions, blocked] = await Promise.all([
      getWeeklySchedules(),
      getScheduleExceptionsRange(todayKey, maxKey),
      getBlockedPeriods(),
    ]);
  } catch (error) {
    console.error("availability", error);
    loadError = true;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Disponibilidad
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Configurá horarios, excepciones y bloqueos. Los cambios se aplican a la
          disponibilidad pública.
        </p>
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudo cargar la disponibilidad. Revisá la configuración de Supabase.
        </Alert>
      ) : (
        <AvailabilityManager
          weekly={weekly}
          exceptions={exceptions}
          blocked={blocked}
        />
      )}
    </div>
  );
}
