import { NextResponse } from "next/server";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { buildProfileSheets, recordProfileExport } from "@/lib/data/profiles";
import { getCurrentUser } from "@/lib/data/session";
import { getCompany } from "@/lib/data/settings";
import { profileSheetsToDocx } from "@/lib/domain/ooxml";
import { can } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** POST /api/nhan-su/ly-lich/docx: ghi nhận xuất lý lịch và tải tệp Word .docx */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Chưa đăng nhập" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu không hợp lệ." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const res = recordProfileExport(ctx, body);
    if (!res.ok) return NextResponse.json(res, { status: 400, headers: { "Cache-Control": "no-store" } });
    await persistDb(db);
    const ids = Array.isArray(body.employeeIds) ? body.employeeIds.map(String) : [];
    const hiddenGroups = Array.isArray(body.hiddenGroups) ? body.hiddenGroups.map(String) : [];
    const showIdNumber = body.showIdNumber === true && can(ctx.user, "employee.read_sensitive");
    const today = toVnDate(ctx.now);
    const sheets = buildProfileSheets(ctx, ids);
    const bytes = profileSheetsToDocx(sheets, {
      companyName: getCompany(ctx.db).name,
      preparedBy: ctx.user.displayName,
      today,
      hiddenGroups,
      showIdNumber,
    });
    const fileName = `ly-lich-nhan-su-${today}.docx`;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": DOCX_MIME,
        "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return NextResponse.json({ ok: false, error: "Không có quyền" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    if (e instanceof NotFoundError) return NextResponse.json({ ok: false, error: e.message }, { status: 404, headers: { "Cache-Control": "no-store" } });
    throw e;
  }
}
