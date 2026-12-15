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

  async function markAll() {
    setBusy("all");
    await markAllNotificationsReadAction();
    setBusy(null);
    router.refresh();
  }

  async function markOne(id: string) {
    setBusy(id);
    await markNotificationReadAction(id);
    setBusy(null);
    router.refresh();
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

      <div className="mt-4">
        {notifications.length === 0 ? (
          <EmptyState
            title="Sin avisos"
            description="Cuando ocurra un movimiento relevante lo vas a ver acá."
            icon={<Bell className="h-6 w-6" />}
          />
        ) : (
          <ul className="space-y-2">
            {notifications.map((notification) => (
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
