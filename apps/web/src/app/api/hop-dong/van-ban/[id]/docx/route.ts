import { NextResponse } from "next/server";
import { getDocument } from "@/lib/data/contracts";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { markdownToDocx } from "@/lib/domain/ooxml";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

/** GET /api/hop-dong/van-ban/[id]/docx: xuất nội dung Markdown văn bản hợp đồng ra tệp Word .docx */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  const { id } = await params;
  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const d = getDocument(ctx, decodeURIComponent(id));
    if (d.doc.contentMarkdown === null) return deny(400, "Văn bản scan không có nội dung chữ để xuất Word.");
    const bytes = markdownToDocx(d.doc.contentMarkdown);
    const safeNo = d.contract.contractNo.replace(/[^0-9A-Za-z_-]+/g, "-").replace(/^-|-$/g, "");
    const fileName = `hop-dong-${safeNo || d.doc.id}-v${d.doc.version}.docx`;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": DOCX_MIME,
        "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    if (e instanceof NotFoundError) return deny(404, e.message);
    throw e;
  }
}
