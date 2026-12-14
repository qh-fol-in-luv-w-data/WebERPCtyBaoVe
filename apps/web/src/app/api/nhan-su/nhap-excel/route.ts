import { NextResponse } from "next/server";
import { commitEmployeeImport, previewEmployeeImport } from "@/lib/data/employee-import";
import { ForbiddenError } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { SpreadsheetError } from "@/lib/domain/spreadsheet";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

/** POST /api/nhan-su/nhap-excel: kiểm tra xem trước (preview) hoặc lưu hàng loạt hồ sơ nhân sự (commit) */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Chưa đăng nhập" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Thiếu dữ liệu tải lên." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, error: "Chọn tệp Excel (.xlsx) hoặc CSV (.csv)." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const mode = String(fd.get("mode") ?? "preview") === "commit" ? "commit" : "preview";
  const bytes = Buffer.from(await file.arrayBuffer());
  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const data = mode === "commit"
      ? commitEmployeeImport(ctx, { name: file.name, bytes })
      : previewEmployeeImport(ctx, { name: file.name, bytes });
    if (mode === "commit") await persistDb(db);
    return NextResponse.json({ ok: true, mode, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ForbiddenError) return NextResponse.json({ ok: false, error: "Không có quyền" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    if (e instanceof SpreadsheetError) return NextResponse.json({ ok: false, error: e.message }, { status: 400, headers: { "Cache-Control": "no-store" } });
    throw e;
  }
}
