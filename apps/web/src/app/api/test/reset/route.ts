import { NextResponse } from "next/server";
import { resetDb } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.E2E !== "1") return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { now?: string | null };
  const db = resetDb({ now: body.now ?? null });
  return NextResponse.json({ ok: true, now: db.now?.toISOString() ?? null });
}
