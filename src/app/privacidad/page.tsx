import Link from "next/link";
import { PublicFooter, PublicHeader } from "@/components/public-shell";
import { Card } from "@/components/ui";
import { CLINIC } from "@/lib/constants";

export const metadata = {
  title: "Política de privacidad",
};

export default function PrivacidadPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Política de privacidad
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Última actualización: {new Date().getFullYear()}
        </p>

        <Card className="mt-6 p-6">
          <div className="space-y-5 text-sm leading-relaxed text-slate-600">
            <section>
              <h2 className="text-base font-semibold text-slate-900">
                Qué datos recopilamos
              </h2>
              <p className="mt-1">
                Para gestionar una solicitud de turno solicitamos tu nombre y
                apellido, un número de WhatsApp y, si lo deseás, una descripción
                breve del motivo de consulta. No solicitamos historias clínicas,
                diagnósticos ni información médica sensible.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                Para qué los usamos
              </h2>
              <p className="mt-1">
                Usamos tus datos exclusivamente para coordinar, confirmar,
                reprogramar o cancelar tu turno, y para enviarte comunicaciones
                relacionadas con esa cita. No vendemos ni compartimos tus datos
                con terceros ajenos a la atención odontológica.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                Cómo se protegen
              </h2>
              <p className="mt-1">
                La información se almacena en una base de datos PostgreSQL
                alojada en Supabase, con acceso restringido al profesional. Las
                operaciones administrativas se validan del lado del servidor y
                los enlaces de cancelación/reprogramación usan tokens aleatorios
                difíciles de adivinar.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                WhatsApp
              </h2>
              <p className="mt-1">
                En esta versión, las comunicaciones por WhatsApp se generan como
                enlaces manuales desde el panel del profesional. El envío no es
                automático; el profesional revisa y envía el mensaje.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-slate-900">
                Tus derechos
              </h2>
              <p className="mt-1">
                Podés solicitar la corrección o eliminación de tus datos
                comunicándote con el consultorio del {CLINIC.professional} en{" "}
                {CLINIC.address}.
              </p>
            </section>
          </div>
        </Card>

        <Link
          href="/"
          className="mt-6 inline-block text-sm font-medium text-brand-700 hover:text-brand-800"
        >
          ← Volver al inicio
        </Link>
      </main>
      <PublicFooter />
    </div>
  );
}
