import { NextResponse } from "next/server";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { payrollCsv } from "@/lib/data/payroll";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

/** GET /api/xuat/bang-luong?ky=yyyy-MM: bảng lương CSV (L12), kiểm quyền như trang kỳ lương */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  if (!can(user, "payroll.manage")) return deny(403, "Không có quyền");
  const code = new URL(req.url).searchParams.get("ky") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(code)) return deny(400, "Mã kỳ phải có dạng yyyy-MM");
  try {
    const { csv, filename } = payrollCsv({ db: getDb(), user, scope: user.scope, now: getNow() }, code);
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    if (e instanceof NotFoundError) return deny(404, "Không tìm thấy kỳ lương");
    throw e;
  }
}
