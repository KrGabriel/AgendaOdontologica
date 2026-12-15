"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

export type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

const TOAST_EVENT = "agenda:toast";

export function toast(message: string, kind: ToastKind = "success"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ message: string; kind: ToastKind }>(TOAST_EVENT, {
      detail: { message, kind },
    }),
  );
}

const STYLES: Record<ToastKind, { box: string; icon: string; Icon: typeof Info }> = {
  success: {
    box: "border-emerald-200 bg-white",
    icon: "bg-emerald-50 text-emerald-600",
    Icon: CheckCircle2,
  },
  error: {
    box: "border-rose-200 bg-white",
    icon: "bg-rose-50 text-rose-600",
    Icon: TriangleAlert,
  },
  info: {
    box: "border-brand-200 bg-white",
    icon: "bg-brand-50 text-brand-600",
    Icon: Info,
  },
};

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    function onToast(event: Event) {
      const detail = (event as CustomEvent<{ message: string; kind: ToastKind }>)
        .detail;
      if (!detail?.message) return;
      const id = Date.now() + Math.random();
      setItems((previous) => [
        ...previous.slice(-2),
        { id, kind: detail.kind ?? "success", message: detail.message },
      ]);
      window.setTimeout(() => {
        setItems((previous) => previous.filter((item) => item.id !== id));
      }, 4500);
    }

    window.addEventListener(TOAST_EVENT, onToast as EventListener);
    return () =>
      window.removeEventListener(TOAST_EVENT, onToast as EventListener);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[100] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-full sm:max-w-sm sm:items-end"
      aria-live="polite"
      role="status"
    >
      {items.map((item) => {
        const style = STYLES[item.kind];
        const Icon = style.Icon;
        return (
          <div
            key={item.id}
            className={`pointer-events-auto flex w-full animate-fade-in-up items-start gap-3 rounded-2xl border p-3.5 shadow-lg shadow-slate-900/10 ${style.box}`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${style.icon}`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <p className="flex-1 pt-1 text-sm font-medium text-slate-800">
              {item.message}
            </p>
            <button
              type="button"
              onClick={() =>
                setItems((previous) =>
                  previous.filter((toastItem) => toastItem.id !== item.id),
                )
              }
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label="Cerrar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
