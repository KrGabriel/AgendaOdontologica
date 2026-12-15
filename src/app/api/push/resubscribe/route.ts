import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { pushSubscriptionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const raw = body as {
    oldEndpoint?: string;
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  } | null;

  if (!raw?.oldEndpoint || !raw.endpoint || !raw.keys) {
    return NextResponse.json({ ok: false, error: "Datos incompletos." }, { status: 400 });
  }

  const parsed = pushSubscriptionSchema.safeParse({
    endpoint: raw.endpoint,
    keys: { p256dh: raw.keys.p256dh, auth: raw.keys.auth },
  });
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Suscripción inválida." }, { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: existing } = await admin
      .from("push_subscriptions")
      .select("id")
      .eq("endpoint", raw.oldEndpoint)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ ok: false, error: "Suscripción no encontrada." }, { status: 404 });
    }

    const { error } = await admin
      .from("push_subscriptions")
      .update({
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
      })
      .eq("id", existing.id);

    if (error) {
      console.error("push resubscribe", error);
      return NextResponse.json({ ok: false, error: "No se pudo actualizar." }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("push resubscribe", error);
    return NextResponse.json({ ok: false, error: "Error interno." }, { status: 500 });
  }
}
