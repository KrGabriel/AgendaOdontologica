import { CalendarPlus, ShieldCheck } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { BookingWizard } from "./booking-wizard";
import { listPublicAppointmentTypes } from "@/server/availability";
import { toLocalDateKey } from "@/lib/datetime";
import { MAX_DAYS_AHEAD } from "@/lib/constants";
import type { AppointmentType } from "@/lib/types";

export const metadata = {
  title: "Solicitar turno",
};

export const dynamic = "force-dynamic";

async function loadTypes(): Promise<AppointmentType[]> {
  try {
    return await listPublicAppointmentTypes();
  } catch {
    return [];
  }
}

export default async function TurnoPage() {
  const types = await loadTypes();
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const maxDateKey = toLocalDateKey(
    new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000),
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />

      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
              <CalendarPlus className="h-3.5 w-3.5" />
              Solicitud de turno
            </span>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              Reservá tu consulta
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
              Elegí fecha y horario. La solicitud quedará pendiente hasta que el
              Dr. Mario Krause la confirme.
            </p>
          </div>

          <BookingWizard
            types={types}
            todayKey={todayKey}
            maxDateKey={maxDateKey}
            initialMonth={todayKey.slice(0, 7)}
          />

          <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            No se solicita información clínica ni diagnósticos.
          </p>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
