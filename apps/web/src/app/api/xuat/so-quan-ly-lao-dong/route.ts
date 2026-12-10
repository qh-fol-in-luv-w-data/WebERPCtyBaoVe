import { NextResponse } from "next/server";
import { exportLaborBookCsv } from "@/lib/data/labor-book";
import { ForbiddenError } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  if (!can(user, "labor_book.read")) return deny(403, "Không có quyền");
  const branchId = new URL(req.url).searchParams.get("cn") || null;
  try {
    const { csv, filename } = exportLaborBookCsv({ db: getDb(), user, scope: user.scope, now: getNow() }, branchId);
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    throw e;
  }
}
