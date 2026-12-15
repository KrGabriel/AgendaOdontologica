import Link from "next/link";
import { CalendarPlus, Home, SearchX } from "lucide-react";
import { PublicFooter, PublicHeader } from "@/components/public-shell";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-14">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <SearchX className="h-7 w-7" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Error 404
          </p>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">
            No encontramos esta página
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Es posible que el enlace haya cambiado o que ya no esté disponible.
            Podés volver al inicio o solicitar un turno.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            >
              <Home className="h-4 w-4" /> Ir al inicio
            </Link>
            <Link
              href="/turno"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700"
            >
              <CalendarPlus className="h-4 w-4" /> Solicitar turno
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
