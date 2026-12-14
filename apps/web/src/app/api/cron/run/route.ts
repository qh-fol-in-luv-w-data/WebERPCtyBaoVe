import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getNow } from "@/lib/mock/store";
import { runScheduledJobs } from "@/lib/server/cron";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) {
    return NextResponse.json({ ok: false, error: "Chưa cấu hình CRON_SECRET." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ ok: false, error: "Không có quyền." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  const db = await ensureDbReady();
  const result = await runScheduledJobs(db, getNow());
  return NextResponse.json({ ok: true, result }, { headers: { "Cache-Control": "no-store" } });
}
