import Link from "next/link";
import { ChevronRight, Search, UserRound } from "lucide-react";
import { Alert, Card, EmptyState, Input } from "@/components/ui";
import { getPatientsWithStats } from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/datetime";

export const metadata = { title: "Pacientes" };

export default async function AdminPatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  await requireAdmin();
  const query = typeof params.q === "string" ? params.q : "";

  let patients: Awaited<ReturnType<typeof getPatientsWithStats>> = [];
  let loadError = false;
  try {
    patients = await getPatientsWithStats(query);
  } catch (error) {
    console.error("patients", error);
    loadError = true;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Pacientes
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Datos de contacto e historial de turnos.
          </p>
        </div>
        <form action="/admin/patients" className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            name="q"
            defaultValue={query}
            placeholder="Buscar por nombre o teléfono"
            className="pl-9"
          />
        </form>
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudieron cargar los pacientes. Revisá la configuración de Supabase.
        </Alert>
      ) : (
        <Card className="p-5">
          {patients.length === 0 ? (
            <EmptyState
              title="Sin pacientes"
              description="Los pacientes se crean automáticamente al solicitar un turno."
              icon={<UserRound className="h-6 w-6" />}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {patients.map((patient) => (
                <li
                  key={patient.id}
                  className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <Link href={`/admin/patients/${patient.id}`} className="group min-w-0">
                    <p className="flex items-center gap-1 text-sm font-medium text-slate-900 group-hover:text-brand-700">
                      {patient.full_name}
                      <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                    </p>
                    <p className="text-xs text-slate-500">
                      {patient.phone || patient.phone_raw || "Sin teléfono"}
                    </p>
                  </Link>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      {patient.appointmentCount} turno
                      {patient.appointmentCount === 1 ? "" : "s"}
                    </span>
                    {patient.nextAppointment ? (
                      <span className="text-emerald-700">
                        Próximo: {formatDateTime(patient.nextAppointment)}
                      </span>
                    ) : patient.lastVisit ? (
                      <span>
                        Última visita: {formatDateTime(patient.lastVisit)}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
