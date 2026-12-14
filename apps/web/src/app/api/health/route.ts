import { NextResponse } from "next/server";
import { smtpEnabled } from "@/lib/server/mailer";
import { healthCheckDb } from "@/lib/server/pg-store";
import { storageMode } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await healthCheckDb();
  const ok = db.ok;
  return NextResponse.json(
    {
      ok,
      status: ok ? "healthy" : "unhealthy",
      db,
      storage: storageMode(),
      smtp: smtpEnabled() ? "enabled" : "mock",
      uptimeSeconds: Math.round(process.uptime()),
    },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
