import { NextResponse } from "next/server";
import { setNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.E2E !== "1") return new NextResponse(null, { status: 404 });
  const body = (await req.json()) as { now: string | null };
  setNow(body.now);
  return NextResponse.json({ ok: true });
}
