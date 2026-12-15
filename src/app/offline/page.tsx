import Link from "next/link";
import { WifiOff } from "lucide-react";
import { CLINIC } from "@/lib/constants";

export const metadata = { title: "Sin conexión" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
        <WifiOff className="h-8 w-8" />
      </div>
      <h1 className="text-2xl font-semibold text-slate-900">Sin conexión</h1>
      <p className="max-w-md text-sm text-slate-600">
        No hay conexión a internet. Por seguridad, no se pueden solicitar ni
        confirmar turnos con datos desactualizados. Cuando vuelvas a estar en
        línea, podés reintentar.
      </p>
      <p className="text-xs text-slate-500">
        {CLINIC.professional} · {CLINIC.specialty}
      </p>
      <Link
        href="/"
        className="mt-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
      >
        Reintentar
      </Link>
    </main>
  );
}
