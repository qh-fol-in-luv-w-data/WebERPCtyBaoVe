import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/data/session";
import { submitPatrol } from "@/lib/data/submissions";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

/** 2 ảnh ≤ 1,5 MB (base64 ~2 MB mỗi ảnh) + dư cho phần còn lại */
const MAX_BODY_CHARS = 5_000_000;
const TOO_BIG = { code: "PHOTO_TOO_LARGE", error: "Dữ liệu gửi lên quá lớn." };

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", error: "Phiên đăng nhập đã hết. Đăng nhập lại để gửi." }, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ code: "INVALID", error: "Chỉ nhận JSON." }, { status: 415 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) return NextResponse.json(TOO_BIG, { status: 413 });
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) return NextResponse.json(TOO_BIG, { status: 413 });
    body = JSON.parse(text);
  } catch { return NextResponse.json({ code: "INVALID", error: "Dữ liệu gửi lên không đọc được." }, { status: 400 }); }
  const res = submitPatrol({ db: getDb(), user, scope: user.scope, now: getNow() }, body);
  return res.ok
    ? NextResponse.json(res.data, { status: res.httpStatus })
    : NextResponse.json({ code: res.code, error: res.error, fieldErrors: res.fieldErrors }, { status: res.httpStatus });
}
