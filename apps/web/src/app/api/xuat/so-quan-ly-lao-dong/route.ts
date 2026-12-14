import { NextResponse } from "next/server";
import { exportLaborBookCsv } from "@/lib/data/labor-book";
import { ForbiddenError } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  if (!can(user, "labor_book.read")) return deny(403, "Không có quyền");
  const branchId = new URL(req.url).searchParams.get("cn") || null;
  try {
    const db = await ensureDbReady();
    const { csv, filename } = exportLaborBookCsv({ db, user, scope: user.scope, now: getNow() }, branchId);
    await persistDb(db);
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    throw e;
  }
}
