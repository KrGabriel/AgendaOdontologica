"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BellRing,
  CalendarDays,
  CalendarRange,
  Clock4,
  LayoutDashboard,
  ListChecks,
  UserRound,
} from "lucide-react";
import { cn } from "./ui";

const ITEMS = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard },
  { href: "/admin/calendar", label: "Calendario", icon: CalendarDays },
  { href: "/admin/appointments", label: "Turnos", icon: ListChecks },
  { href: "/admin/availability", label: "Disponibilidad", icon: CalendarRange },
  { href: "/admin/types", label: "Tipos", icon: Clock4 },
  { href: "/admin/patients", label: "Pacientes", icon: UserRound },
  { href: "/admin/reminders", label: "Recordatorios", icon: BellRing },
  { href: "/admin/notifications", label: "Avisos", icon: Bell, badgeKey: true },
] as const;

export function AdminNav({
  unreadCount = 0,
  orientation = "vertical",
}: {
  unreadCount?: number;
  orientation?: "vertical" | "horizontal";
}) {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        orientation === "vertical"
          ? "flex flex-col gap-1"
          : "flex gap-1 overflow-x-auto hide-scrollbar",
      )}
      aria-label="Navegación del panel"
    >
      {ITEMS.map((item) => {
        const active =
          pathname === item.href ||
          (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
        const Icon = item.icon;
        const badge =
          "badgeKey" in item && item.badgeKey ? unreadCount : 0;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              orientation === "horizontal" && "shrink-0 py-2",
              active
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">{item.label}</span>
            {badge > 0 ? (
              <span
                className={cn(
                  "ml-auto min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold",
                  active ? "bg-white/20 text-white" : "bg-rose-100 text-rose-700",
                )}
              >
                {badge > 99 ? "99+" : badge}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
