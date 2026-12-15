import { Alert } from "@/components/ui";
import { TypesManager } from "./types-manager";
import { getAppointmentTypesAll } from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import type { AppointmentType } from "@/lib/types";

export const metadata = { title: "Tipos de consulta" };

export default async function AdminTypesPage() {
  await requireAdmin();
  let types: AppointmentType[] = [];
  let loadError = false;
  try {
    types = await getAppointmentTypesAll();
  } catch (error) {
    console.error("types", error);
    loadError = true;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Tipos de consulta
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Los tipos definen la duración del turno y su visibilidad pública.
        </p>
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudieron cargar los tipos. Revisá la configuración de Supabase.
        </Alert>
      ) : (
        <TypesManager types={types} />
      )}
    </div>
  );
}
