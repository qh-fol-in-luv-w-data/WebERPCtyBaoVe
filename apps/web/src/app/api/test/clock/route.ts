import { NextResponse } from "next/server";
import { setNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

const bad = () => NextResponse.json({ ok: false, error: "Giờ không hợp lệ: gửi { now: chuỗi ngày giờ ISO } hoặc { now: null }." }, { status: 400 });

export async function POST(req: Request) {
  if (process.env.E2E !== "1") return new NextResponse(null, { status: 404 });
  let body: unknown;
  try { body = await req.json(); } catch { return bad(); }
  const now = (body as { now?: unknown } | null)?.now;
  // null = về giờ thật; chuỗi phải là ngày hợp lệ, không để đồng hồ thành Invalid Date
  if (now !== null && (typeof now !== "string" || Number.isNaN(Date.parse(now)))) return bad();
  setNow(now);
  return NextResponse.json({ ok: true });
}
