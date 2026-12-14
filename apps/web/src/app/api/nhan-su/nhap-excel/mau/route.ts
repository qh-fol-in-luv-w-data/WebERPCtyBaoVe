import { NextResponse } from "next/server";
import { buildEmployeeImportTemplateXlsx } from "@/lib/data/employee-import";
import { ForbiddenError } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

/** GET /api/nhan-su/nhap-excel/mau: tải tệp Excel (.xlsx) mẫu nhập hàng loạt hồ sơ nhân sự */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const tpl = buildEmployeeImportTemplateXlsx(ctx);
    return new NextResponse(new Uint8Array(tpl.bytes), {
      headers: {
        "Content-Type": XLSX_MIME,
        "Content-Disposition": `attachment; filename="${tpl.name}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    throw e;
  }
}
