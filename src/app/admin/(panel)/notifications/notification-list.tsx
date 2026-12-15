"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/server/admin-actions";
import type { NotificationRow } from "@/lib/types";
import { Button, Card, EmptyState } from "@/components/ui";
import { toast } from "@/components/toast";
import { formatRelativeFrom } from "@/lib/datetime";

const TYPE_LABELS: Record<string, string> = {
  confirmed: "Confirmación",
  modified: "Modificación",
  system: "Sistema",
  reminder: "Recordatorio",
  reschedule_approved: "Reprogramación",
  reschedule_rejected: "Reprogramación",
  new_request: "Nueva solicitud",
};

export function NotificationList({
  notifications,
}: {
  notifications: NotificationRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");

  const unreadCount = notifications.filter((item) => !item.is_read).length;
  const visible =
    filter === "all"
      ? notifications
      : notifications.filter((item) =>
          filter === "unread" ? !item.is_read : item.is_read,
        );
  const FILTERS: Array<{ key: "all" | "unread" | "read"; label: string }> = [
    { key: "all", label: `Todas (${notifications.length})` },
    { key: "unread", label: `Sin leer (${unreadCount})` },
    { key: "read", label: `Leídas (${notifications.length - unreadCount})` },
  ];

  async function markAll() {
    setBusy("all");
    try {
      await markAllNotificationsReadAction();
      router.refresh();
      toast("Todos los avisos quedaron como leídos.");
    } catch {
      toast("No se pudieron marcar los avisos.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function markOne(id: string) {
    setBusy(id);
    try {
      await markNotificationReadAction(id);
      router.refresh();
    } catch {
      toast("No se pudo marcar el aviso.", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Avisos internos
          </h2>
          <p className="text-sm text-slate-500">
            Movimientos de turnos y recordatorios del sistema.
          </p>
        </div>
        {notifications.some((item) => !item.is_read) ? (
          <Button size="sm" variant="secondary" onClick={markAll} loading={busy === "all"}>
            <CheckCheck className="h-4 w-4" /> Marcar todo leído
          </Button>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={
              filter === item.key
                ? "rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white"
                : "rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {notifications.length === 0 ? (
          <EmptyState
            title="Sin avisos"
            description="Cuando ocurra un movimiento relevante lo vas a ver acá."
            icon={<Bell className="h-6 w-6" />}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title={filter === "unread" ? "No hay avisos sin leer" : "No hay avisos leídos"}
            description="Probá con otro filtro."
            icon={<Bell className="h-6 w-6" />}
          />
        ) : (
          <ul className="space-y-2">
            {visible.map((notification) => (
              <li
                key={notification.id}
                className={`flex flex-col gap-1 rounded-xl border p-3 sm:flex-row sm:items-start sm:justify-between ${
                  notification.is_read
                    ? "border-slate-100 bg-white"
                    : "border-brand-200 bg-brand-50/40"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">
                      {notification.title}
                    </p>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500 ring-1 ring-slate-200">
                      {TYPE_LABELS[notification.type] ?? notification.type}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {notification.body}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {formatRelativeFrom(notification.created_at)}
                  </p>
                </div>
                {!notification.is_read ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busy === notification.id}
                    onClick={() => markOne(notification.id)}
                  >
                    Marcar leído
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
