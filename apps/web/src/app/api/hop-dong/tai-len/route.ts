import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { contractHref, SCAN_MAX_BYTES, uploadScan, uploadWord, type ContractTarget } from "@/lib/data/contracts";
import { ForbiddenError, NotFoundError, type ActionResult } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";
import { saveBinaryFile } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

const json = (body: ActionResult<unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => json({ ok: false, error }, status);

/**
 * POST /api/hop-dong/tai-len (multipart/form-data): type=service|labor, id, mode=word|scan, title, kind=main|annex, file.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Chưa đăng nhập");
  if (!can(user, "contract.service.manage") && !can(user, "contract.labor.manage")) return fail(403, "Không có quyền");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "Yêu cầu không hợp lệ");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > SCAN_MAX_BYTES + 64 * 1024) return fail(413, "Tệp quá lớn. Word tối đa 5 MB, bản scan tối đa 10 MB.");
  let form: FormData;
  try { form = await req.formData(); } catch { return fail(400, "Không đọc được dữ liệu gửi lên."); }
  const type = form.get("type"), id = form.get("id"), mode = form.get("mode"), file = form.get("file");
  if ((type !== "service" && type !== "labor") || typeof id !== "string" || (mode !== "word" && mode !== "scan")) return fail(400, "Thiếu thông tin hợp đồng.");
  if (!(file instanceof File) || file.size === 0) return fail(400, "Chọn tệp để tải lên.");
  const kind = form.get("kind") === "annex" ? "annex" : "main";
  const title = String(form.get("title") ?? "");
  const target: ContractTarget = { type, id };
  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const res = mode === "word" ? uploadWord(ctx, target, { name: file.name, bytes }, { title, kind }) : uploadScan(ctx, target, { name: file.name, bytes }, { title, kind });
    if (res.ok) {
      const saved = db.contractFiles[res.data.id];
      if (saved) await saveBinaryFile(res.data.id, saved, db);
      await persistDb(db);
      revalidatePath(contractHref(target));
    }
    return json(res, res.ok ? 200 : 422);
  } catch (e) {
    if (e instanceof ForbiddenError) return fail(403, "Không có quyền");
    if (e instanceof NotFoundError) return fail(404, e.message);
    throw e;
  }
}
