import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { Alert, Card } from "@/components/ui";
import { LoginForm } from "./login-form";
import { isSupabaseConfigured } from "@/lib/env";
import { CLINIC } from "@/lib/constants";

export const metadata = {
  title: "Acceso administrador",
};

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/admin";
  const errorCode = typeof params.error === "string" ? params.error : null;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <BrandMark className="h-12 w-12" />
            <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
              Panel del consultorio
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {CLINIC.professional} · {CLINIC.specialty}
            </p>
          </div>

          <Card className="p-6 sm:p-8">
            {!isSupabaseConfigured() ? (
              <Alert variant="warning" className="mb-4">
                Supabase todavía no está configurado. Completá{" "}
                <code className="rounded bg-amber-100 px-1">.env.local</code> con
                las credenciales del proyecto y aplicá las migraciones para poder
                iniciar sesión.
              </Alert>
            ) : null}

            {errorCode === "no-admin" ? (
              <Alert variant="error" className="mb-4">
                La cuenta existe pero no tiene un perfil de administrador asociado.
                Revisá la tabla <code>admin_profiles</code>.
              </Alert>
            ) : null}

            <LoginForm next={next} />

            <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Acceso exclusivo para el profesional
            </p>
          </Card>

          <Link
            href="/"
            className="mt-5 flex items-center justify-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al sitio público
          </Link>
        </div>
      </main>
    </div>
  );
}
