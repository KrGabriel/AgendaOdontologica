import { Alert } from "@/components/ui";
import { NotificationList } from "./notification-list";
import { getNotifications } from "@/server/queries";
import { requireAdmin } from "@/lib/auth";
import type { NotificationRow } from "@/lib/types";

export const metadata = { title: "Avisos" };

export default async function AdminNotificationsPage() {
  await requireAdmin();
  let notifications: NotificationRow[] = [];
  let loadError = false;
  try {
    notifications = await getNotifications();
  } catch (error) {
    console.error("notifications", error);
    loadError = true;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Avisos
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Notificaciones generadas por el sistema y por la actividad de turnos.
        </p>
      </div>

      {loadError ? (
        <Alert variant="error">
          No se pudieron cargar los avisos. Revisá la configuración de Supabase.
        </Alert>
      ) : (
        <NotificationList notifications={notifications} />
      )}
    </div>
  );
}
