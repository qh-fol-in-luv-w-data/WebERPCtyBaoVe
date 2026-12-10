import { NextResponse } from "next/server";
import { recordAudit } from "@/lib/data/audit";
import { getCtx } from "@/lib/data/context";
import { ForbiddenError } from "@/lib/data/errors";
import { LABOR_BOOK_COLUMNS, laborBookRows, toCsv } from "@/lib/data/labor-book";
import { toVnDate } from "@/lib/domain/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await getCtx("labor_book.read");
  const branchId = new URL(req.url).searchParams.get("cn") || null;
  try {
    const rows = laborBookRows(ctx, { branchId });
    const code = branchId ? ctx.db.branches.find((b) => b.id === branchId)!.code : "TAT-CA";
    recordAudit(ctx.db, { userId: ctx.user.id, action: "labor_book.export", entityType: "report", entityId: "so-quan-ly-lao-dong", summary: `Xuất sổ quản lý lao động (${code}, ${rows.length} dòng)`, before: null, after: { branchId } });
    const csv = toCsv(["STT", ...LABOR_BOOK_COLUMNS], rows.map((r, i) => [String(i + 1), ...r.cells]));
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="so-quan-ly-lao-dong-${code}-${toVnDate(ctx.now)}.csv"` } });
  } catch (e) {
    if (e instanceof ForbiddenError) return new NextResponse("Không có quyền", { status: 403 });
    throw e;
  }
}
