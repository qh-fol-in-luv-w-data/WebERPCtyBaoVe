import { NextResponse } from "next/server";
import { getDocument, mimeForExtension } from "@/lib/data/contracts";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { getNow } from "@/lib/mock/store";
import { ensureDbReady } from "@/lib/server/pg-store";
import { loadBinaryFile } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

/** GET /api/hop-dong/tep/[id]: mở bản scan trực tiếp hoặc tải về tệp gốc (?tai=1) theo đúng quyền hợp đồng */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  const { id } = await params;
  const docId = decodeURIComponent(id);
  const db = await ensureDbReady();
  const ctx = { db, user, scope: user.scope, now: getNow() };
  try {
    const d = getDocument(ctx, docId);
    const meta = d.doc.file ? { name: d.doc.file.name, mime: mimeForExtension(d.doc.file.name) } : undefined;
    const file = await loadBinaryFile(docId, db, meta);
    if (!file) throw new NotFoundError("Không tìm thấy tệp gốc của văn bản này.");
    const download = new URL(req.url).searchParams.get("tai") === "1" || d.doc.source !== "upload_scan";
    const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const disposition = `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`;
    return new NextResponse(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": disposition,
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
