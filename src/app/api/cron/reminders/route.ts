import { NextResponse } from "next/server";
import { processDueReminders } from "@/server/reminders";
import { getCronSecret } from "@/lib/env";

export const dynamic = "force-dynamic";

function isAuthorized(request: Request): boolean {
  const secret = getCronSecret();
  if (!secret) return true;
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

async function handle(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  try {
    const result = await processDueReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("cron reminders", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudieron procesar los recordatorios.",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
