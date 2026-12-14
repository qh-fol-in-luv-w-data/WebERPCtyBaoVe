import { NextResponse } from "next/server";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { payrollCsv, payrollXlsx } from "@/lib/data/payroll";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

/** GET /api/xuat/bang-luong?ky=yyyy-MM[&dinh_dang=xlsx]: bảng lương CSV hoặc Excel (.xlsx), kiểm quyền như trang kỳ lương */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  if (!can(user, "payroll.manage")) return deny(403, "Không có quyền");
  const params = new URL(req.url).searchParams;
  const code = params.get("ky") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(code)) return deny(400, "Mã kỳ phải có dạng yyyy-MM");
  const isXlsx = params.get("dinh_dang") === "xlsx";
  try {
    const db = await ensureDbReady();
    const ctx = { db, user, scope: user.scope, now: getNow() };
    if (isXlsx) {
      const { bytes, filename } = payrollXlsx(ctx, code);
      await persistDb(db);
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }
    const { csv, filename } = payrollCsv(ctx, code);
    await persistDb(db);
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    if (e instanceof NotFoundError) return deny(404, "Không tìm thấy kỳ lương");
    throw e;
  }
}
