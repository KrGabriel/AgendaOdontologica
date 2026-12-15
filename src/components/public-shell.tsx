import Link from "next/link";
import { CalendarPlus, MapPin } from "lucide-react";
import { BrandMark } from "./brand";
import { CLINIC } from "@/lib/constants";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark className="h-9 w-9" />
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-slate-900">
              {CLINIC.professional}
            </span>
            <span className="block text-xs text-slate-500">
              {CLINIC.specialty}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          <Link href="/#informacion" className="hover:text-brand-700">
            Consultorio
          </Link>
          <Link href="/#como-solicitar" className="hover:text-brand-700">
            Cómo solicitar
          </Link>
          <Link href="/#horarios" className="hover:text-brand-700">
            Horarios
          </Link>
        </nav>

        <Link
          href="/turno"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-brand-700"
        >
          <CalendarPlus className="h-4 w-4" />
          <span className="hidden xs:inline sm:inline">Solicitar turno</span>
        </Link>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" />
            <div className="leading-tight">
              <p className="text-sm font-semibold text-slate-900">
                {CLINIC.professional}
              </p>
              <p className="text-xs text-slate-500">{CLINIC.specialty}</p>
            </div>
          </div>
          <p className="mt-3 max-w-xs text-sm text-slate-500">
            Agenda odontológica online. Solicitá tu turno y esperá la
            confirmación del profesional.
          </p>
        </div>

        <div className="text-sm text-slate-600">
          <p className="font-medium text-slate-900">Consultorio</p>
          <a
            href={CLINIC.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-start gap-2 text-slate-600 hover:text-brand-700"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            {CLINIC.address}
          </a>
        </div>

        <div className="text-sm text-slate-600">
          <p className="font-medium text-slate-900">Enlaces</p>
          <ul className="mt-2 space-y-1.5">
            <li>
              <Link href="/turno" className="hover:text-brand-700">
                Solicitar turno
              </Link>
            </li>
            <li>
              <Link href="/privacidad" className="hover:text-brand-700">
                Política de privacidad
              </Link>
            </li>
            <li>
              <Link href="/admin/login" className="text-slate-400 hover:text-brand-700">
                Acceso administrador
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 px-4 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {CLINIC.professional}. Todos los derechos
        reservados.
      </div>
    </footer>
  );
}
