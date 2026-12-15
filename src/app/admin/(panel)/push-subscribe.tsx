"use client";

import { useEffect, useState } from "react";
import { BellRing, Check, Info, Loader2 } from "lucide-react";
import { Button, Card, SectionTitle } from "@/components/ui";
import { toast } from "@/components/toast";
import {
  deletePushSubscription,
  savePushSubscription,
} from "@/server/admin-actions";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = atob(base64);
  const output = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    output[i] = rawData.charCodeAt(i);
  }
  return output;
}

export function PushSubscribeCard() {
  const [supported, setSupported] = useState(false);
  const [checking, setChecking] = useState(true);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (!cancelled) {
          setSupported(false);
          setChecking(false);
        }
        return;
      }
      if (!cancelled) setSupported(true);
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (!cancelled) setSubscribed(Boolean(subscription));
      } catch {
        if (!cancelled) setSubscribed(false);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  async function subscribe() {
    if (!VAPID_PUBLIC_KEY) {
      toast("Falta configurar la clave pública VAPID en el servidor.", "error");
      return;
    }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast("Permiso de notificaciones denegado por el navegador.", "error");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
      const payload = subscription.toJSON();
      if (!payload.endpoint || !payload.keys?.p256dh || !payload.keys?.auth) {
        toast("El navegador no devolvió una suscripción válida.", "error");
        return;
      }
      const response = await savePushSubscription({
        endpoint: payload.endpoint,
        keys: { p256dh: payload.keys.p256dh, auth: payload.keys.auth },
        userAgent: navigator.userAgent.slice(0, 300),
      });
      if (!response.ok) {
        await subscription.unsubscribe();
        toast(response.error ?? "No se pudo guardar la suscripción.", "error");
        return;
      }
      setSubscribed(true);
      toast("Notificaciones push activadas en este dispositivo.");
    } catch (error) {
      console.error("subscribePush", error);
      toast("No se pudieron activar las notificaciones push.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function unsubscribe() {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        await deletePushSubscription(endpoint);
      }
      setSubscribed(false);
      toast("Notificaciones push desactivadas en este dispositivo.");
    } catch {
      toast("No se pudieron desactivar las notificaciones push.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5">
      <SectionTitle
        title="Notificaciones push"
        description="Recibí los recordatorios de turnos en este dispositivo aunque el panel esté cerrado."
      />
      <div className="mt-4">
        {checking ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Verificando el
            dispositivo…
          </p>
        ) : !supported ? (
          <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            Este navegador no soporta notificaciones push. Podés usar Chrome,
            Edge o instalar la app desde el celular.
          </p>
        ) : !VAPID_PUBLIC_KEY ? (
          <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Las notificaciones push todavía no están configuradas en el
            servidor (falta la clave VAPID). Mientras tanto los recordatorios
            quedan como avisos internos.
          </p>
        ) : subscribed ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <Check className="h-4 w-4" /> Push activado en este dispositivo.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={unsubscribe}
              loading={busy}
            >
              Desactivar push
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Activá el permiso del navegador para recibir avisos al instante.
            </p>
            <Button size="sm" onClick={subscribe} loading={busy}>
              <BellRing className="h-4 w-4" /> Activar push
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
