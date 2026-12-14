import { NextResponse } from "next/server";
import { customerTarget, employeeTarget } from "@/lib/data/scope";
import { extractContractMetadata } from "@/lib/domain/contract-extract";
import { DOCX_MAX_BYTES, DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
import { searchKey } from "@/lib/domain/markdown";
import { can, inScope } from "@/lib/domain/permissions";
import { getCurrentUser } from "@/lib/data/session";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });
const lowerExt = (name: string) => { const i = name.lastIndexOf("."); return i < 0 ? "" : name.slice(i).toLowerCase(); };

/**
 * POST /api/hop-dong/phan-tich (multipart/form-data: file=.docx):
 * Chuyển Word sang Markdown + trích xuất số HĐ, ngày ký, hiệu lực, giá trị, MST/CCCD để điền sẵn form nhập HĐ cũ.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Chưa đăng nhập");
  const canService = can(user, "contract.service.manage");
  const canLabor = can(user, "contract.labor.manage");
  if (!canService && !canLabor) return fail(403, "Không có quyền");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "Yêu cầu không hợp lệ");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > DOCX_MAX_BYTES + 64 * 1024) return fail(413, "Tệp Word tối đa 5 MB.");

  let form: FormData;
  try { form = await req.formData(); } catch { return fail(400, "Không đọc được dữ liệu gửi lên."); }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(400, "Chọn tệp Word (.docx) để phân tích.");
  if (lowerExt(file.name) !== ".docx") return fail(422, "Chỉ nhận tệp Word dạng .docx. Tệp .doc cũ cần lưu lại thành .docx trước.");
  if (file.size > DOCX_MAX_BYTES) return fail(422, "Tệp Word tối đa 5 MB.");

  const bytes = Buffer.from(await file.arrayBuffer());
  let converted: { markdown: string; warnings: string[] };
  try {
    converted = docxToMarkdown(bytes);
  } catch (e) {
    if (e instanceof DocxError) return fail(422, e.message);
    return fail(422, "Không đọc được tệp Word. Kiểm tra tệp có mở được trong Word không.");
  }

  const extracted = extractContractMetadata(converted.markdown, file.name);
  const db = await ensureDbReady();

  let matchedCustomerId: string | null = null;
  if (canService) {
    const customers = db.customers.filter((c) => c.status === "active" && inScope(user.scope, customerTarget(db, c.id)));
    if (extracted.taxCode) matchedCustomerId = customers.find((c) => c.taxCode === extracted.taxCode)?.id ?? null;
    if (!matchedCustomerId && extracted.partyName) {
      const needle = searchKey(extracted.partyName);
      matchedCustomerId = customers.find((c) => {
        const key = searchKey(c.name);
        return key.includes(needle) || needle.includes(key);
      })?.id ?? null;
    }
  }

  let matchedEmployeeId: string | null = null;
  if (canLabor) {
    const employees = db.employees.filter((e) => e.status !== "terminated" && inScope(user.scope, employeeTarget(db, e.id)));
    if (extracted.idNumber) matchedEmployeeId = employees.find((e) => e.idNumber === extracted.idNumber)?.id ?? null;
    if (!matchedEmployeeId && extracted.partyName) {
      const needle = searchKey(extracted.partyName);
      matchedEmployeeId = employees.find((e) => {
        const key = searchKey(e.fullName);
        return key === needle || needle.includes(key);
      })?.id ?? null;
    }
  }

  return NextResponse.json({
    ok: true,
    data: { fileName: file.name, markdown: converted.markdown, warnings: converted.warnings, extracted, matchedCustomerId, matchedEmployeeId },
  }, { headers: { "Cache-Control": "no-store" } });
}
