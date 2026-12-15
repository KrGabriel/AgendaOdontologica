import Link from "next/link";
import { CalendarX2, ShieldAlert } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { Card } from "@/components/ui";
import { StatusBadge } from "@/components/status-badge";
import { ManageClient } from "./manage-client";
import { resolveActionToken } from "@/server/tokens";
import { formatTime, toLocalDateKey } from "@/lib/datetime";
import { MAX_DAYS_AHEAD } from "@/lib/constants";

export const metadata = {
  title: "Gestionar turno",
};

export const dynamic = "force-dynamic";

function InvalidLink({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-slate-900">
            Enlace no válido
          </h1>
          <p className="mt-2 text-sm text-slate-600">{message}</p>
          <Link
            href="/"
            className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700"
          >
            Volver al inicio
          </Link>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

export default async function GestionPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;

  if (!token) {
    return (
      <InvalidLink message="El enlace no contiene un token de gestión válido." />
    );
  }

  let resolved = null;
  try {
    resolved = await resolveActionToken(token);
  } catch {
    resolved = null;
  }

  if (!resolved) {
    return (
      <InvalidLink message="El enlace expiró, ya fue utilizado o no es válido. Si necesitás ayuda, comunicate con el consultorio." />
    );
  }

  const { appointment, patient, appointmentType } = resolved;
  const dateKey = toLocalDateKey(appointment.starts_at);
  const time = formatTime(appointment.starts_at);
  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const maxDateKey = toLocalDateKey(
    new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000),
  );
  const isClosed =
    appointment.status === "cancelled" || appointment.status === "rejected";

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:py-12">
        <div className="mb-5 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Gestionar tu turno
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Desde este enlace seguro podés cancelar o solicitar un cambio de
            horario.
          </p>
        </div>

        {isClosed ? (
          <Card className="p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <CalendarX2 className="h-8 w-8" />
            </div>
            <div className="mt-4 flex justify-center">
              <StatusBadge status={appointment.status} />
            </div>
            <p className="mt-3 text-sm text-slate-600">
              Este turno ya no está activo. Si querés reservar uno nuevo, podés
              hacerlo desde la página principal.
            </p>
            <Link
              href="/turno"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700"
            >
              Solicitar un turno
            </Link>
          </Card>
        ) : (
          <>
            <div className="mb-3 flex justify-center">
              <StatusBadge status={appointment.status} />
            </div>
            <ManageClient
              token={token}
              patientName={patient.full_name}
              dateKey={dateKey}
              time={time}
              typeName={appointmentType.name}
              status={appointment.status}
              reschedulePending={appointment.status === "reschedule_pending"}
              todayKey={todayKey}
              maxDateKey={maxDateKey}
            />
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
