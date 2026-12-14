import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  contractHref, createLaborContract, saveServiceContract, SCAN_EXTENSIONS, SCAN_MAX_BYTES, setServiceContractStatus, uploadScan, uploadWord, type ContractTarget,
} from "@/lib/data/contracts";
import { ForbiddenError, NotFoundError, type ActionResult } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { DOCX_MAX_BYTES, DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
import { can } from "@/lib/domain/permissions";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady, persistDb } from "@/lib/server/pg-store";
import { saveBinaryFile } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

const json = (body: ActionResult<unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => json({ ok: false, error }, status);
const lowerExt = (name: string) => { const i = name.lastIndexOf("."); return i < 0 ? "" : name.slice(i).toLowerCase(); };

/**
 * POST /api/hop-dong/nhap: tạo HĐ dịch vụ hoặc HĐ lao động kèm tệp Word (.docx) + bản scan đối chiếu (tùy chọn).
 * Kiểm tra toàn bộ tệp trước khi ghi DB để không sinh dữ liệu dở dang khi tệp lỗi.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Chưa đăng nhập");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "Yêu cầu không hợp lệ");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > DOCX_MAX_BYTES + SCAN_MAX_BYTES + 256 * 1024) return fail(413, "Tổng dung lượng tệp vượt quá giới hạn.");

  let form: FormData;
  try { form = await req.formData(); } catch { return fail(400, "Không đọc được dữ liệu gửi lên."); }

  const type = form.get("contractType");
  if (type !== "service" && type !== "labor") return fail(400, "Chọn loại hợp đồng.");
  const perm = type === "service" ? "contract.service.manage" : "contract.labor.manage";
  if (!can(user, perm)) return fail(403, "Không có quyền");

  const wordFile = form.get("wordFile");
  if (!(wordFile instanceof File) || wordFile.size === 0) return fail(422, "Chọn tệp Word (.docx) của hợp đồng.");
  if (lowerExt(wordFile.name) !== ".docx") return fail(422, "Chỉ nhận tệp Word dạng .docx. Tệp .doc cũ cần lưu lại thành .docx trước.");
  if (wordFile.size > DOCX_MAX_BYTES) return fail(422, "Tệp Word tối đa 5 MB.");
  const wordBytes = Buffer.from(await wordFile.arrayBuffer());
  try {
    docxToMarkdown(wordBytes);
  } catch (e) {
    if (e instanceof DocxError) return fail(422, e.message);
    return fail(422, "Không đọc được tệp Word. Kiểm tra tệp có mở được trong Word không.");
  }

  const scanEntry = form.get("scanFile");
  let scanData: { name: string; bytes: Buffer } | null = null;
  if (scanEntry instanceof File && scanEntry.size > 0) {
    if (!(SCAN_EXTENSIONS as readonly string[]).includes(lowerExt(scanEntry.name))) return fail(422, "Bản scan nhận PDF, JPG hoặc PNG.");
    if (scanEntry.size > SCAN_MAX_BYTES) return fail(422, "Bản scan tối đa 10 MB.");
    scanData = { name: scanEntry.name, bytes: Buffer.from(await scanEntry.arrayBuffer()) };
  }

  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const created = type === "service"
      ? saveServiceContract(ctx, {
        contractNo: String(form.get("contractNo") ?? ""),
        title: String(form.get("title") ?? ""),
        customerId: String(form.get("customerId") ?? ""),
        projectIds: [],
        signedDate: String(form.get("signedDate") ?? ""),
        effectiveFrom: String(form.get("effectiveFrom") ?? ""),
        effectiveTo: String(form.get("effectiveTo") ?? ""),
        valueVnd: String(form.get("valueVnd") ?? ""),
        autoRenew: form.get("autoRenew") === "co" ? "co" : "khong",
        noticeDays: String(form.get("noticeDays") ?? "30"),
      })
      : createLaborContract(ctx, {
        contractNo: String(form.get("contractNo") ?? ""),
        employeeId: String(form.get("employeeId") ?? ""),
        laborType: String(form.get("laborType") ?? "definite"),
        signedDate: String(form.get("signedDate") ?? ""),
        effectiveFrom: String(form.get("effectiveFrom") ?? ""),
        effectiveTo: String(form.get("effectiveTo") ?? ""),
        noticeDays: String(form.get("noticeDays") ?? "30"),
      });

    if (!created.ok) return json(created, 422);

    const target: ContractTarget = { type, id: created.data.id };
    const docTitle = String(form.get("docTitle") ?? "").trim() || "Hợp đồng chính";
    const wordRes = uploadWord(ctx, target, { name: wordFile.name, bytes: wordBytes }, { title: docTitle, kind: "main" });
    if (!wordRes.ok) return json(wordRes, 422);
    const wordFileObj = db.contractFiles[wordRes.data.id];
    if (wordFileObj) await saveBinaryFile(wordRes.data.id, wordFileObj, db);

    let scanDocId: string | null = null;
    if (scanData) {
      const scanRes = uploadScan(ctx, target, scanData, { title: "Bản scan đối chiếu", kind: "main" });
      if (!scanRes.ok) return json(scanRes, 422);
      scanDocId = scanRes.data.id;
      const scanFileObj = db.contractFiles[scanDocId];
      if (scanFileObj) await saveBinaryFile(scanDocId, scanFileObj, db);
    }

    if (type === "service" && form.get("activate") !== "khong") {
      const actRes = setServiceContractStatus(ctx, created.data.id, "active");
      if (!actRes.ok) return json(actRes, 422);
    }

    await persistDb(db);
    const href = contractHref(target);
    revalidatePath("/hop-dong");
    revalidatePath(href);
    return json({ ok: true, data: { id: created.data.id, href, docId: wordRes.data.id, scanDocId, warnings: wordRes.data.warnings } });
  } catch (e) {
    if (e instanceof ForbiddenError) return fail(403, "Không có quyền");
    if (e instanceof NotFoundError) return fail(404, e.message);
    throw e;
  }
}
