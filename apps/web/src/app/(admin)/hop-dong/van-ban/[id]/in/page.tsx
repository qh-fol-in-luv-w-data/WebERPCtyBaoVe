import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownView } from "@/components/contract/markdown-view";
import { getCtx } from "@/lib/data/context";
import { getDocument } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { PrintButton } from "../../../contract-actions";

export const metadata = { title: "In văn bản hợp đồng" };

/** Bản in: chỉ khi văn bản có nội dung và không còn chỗ trống {{...}} */
export default async function PrintDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.read");
  const d = guardPage(() => getDocument(ctx, decodeURIComponent(id)));
  if (!d.can.print || d.doc.contentMarkdown === null) notFound();
  return (
    <div className="space-y-4">
      <h1 className="sr-only">{d.doc.title} · {d.contract.contractNo}</h1>
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link href={`/hop-dong/van-ban/${d.doc.id}`} className="text-sm text-accent-foreground hover:underline">Quay lại văn bản</Link>
        <PrintButton />
      </div>
      {d.doc.status !== "approved" && <p className="no-print text-sm text-muted-foreground">Văn bản chưa duyệt. Bản in chỉ để xem trước.</p>}
      <article className="mx-auto max-w-3xl bg-card p-8 print:p-0" aria-label={`${d.doc.title} ${d.contract.contractNo}`}>
        <MarkdownView markdown={d.doc.contentMarkdown} />
      </article>
    </div>
  );
}
