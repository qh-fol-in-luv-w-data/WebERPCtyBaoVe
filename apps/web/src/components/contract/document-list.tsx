import Link from "next/link";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { formatDateTime } from "@/lib/domain/format";
import type { DocumentRow } from "@/lib/data/contracts";
import { DOC_KIND_LABEL, DOC_SOURCE_LABEL, DOC_STATUS_META, fileSize } from "./contract-status";

const link = "font-medium text-accent-foreground hover:underline";

/** Văn bản & phụ lục của một hợp đồng: phiên bản, nguồn, tệp gốc, trạng thái duyệt */
export function DocumentList({ documents }: { documents: DocumentRow[] }) {
  return (
    <SimpleTable caption="Văn bản và phụ lục" columns={["Văn bản", "Loại", "Nguồn", "Tệp gốc", "Trạng thái", "Người tạo"]} empty="Chưa có văn bản. Tải Word, bản scan hoặc soạn từ mẫu."
      rows={documents.map((d) => ({
        key: d.id, cells: [
          <span key="t" className="grid">
            <Link className={link} href={`/hop-dong/van-ban/${d.id}`}>{d.title} · v{d.version}</Link>
            {!d.hasContent && <span className="text-[13px] text-muted-foreground">{d.hasFileData ? "Bản scan đối chiếu" : "Chỉ có thông tin tệp"}</span>}
            {d.warningCount > 0 && <span className="text-[13px] text-warning-fg">{d.warningCount} cảnh báo chuyển đổi</span>}
          </span>,
          DOC_KIND_LABEL[d.kind], DOC_SOURCE_LABEL[d.source],
          d.file ? (
            <span key="f" className="grid gap-0.5 text-xs">
              <span className="font-mono break-all">{d.file.name}</span>
              <span className="text-muted-foreground">
                {fileSize(d.file.sizeBytes)}
                {d.hasFileData && (
                  <>
                    {" · "}
                    {d.source === "upload_scan"
                      ? <a className="font-medium text-accent-foreground hover:underline" href={`/api/hop-dong/tep/${encodeURIComponent(d.id)}`} target="_blank" rel="noopener noreferrer">Mở bản scan</a>
                      : <a className="font-medium text-accent-foreground hover:underline" href={`/api/hop-dong/tep/${encodeURIComponent(d.id)}?tai=1`} download={d.file.name}>Tải tệp Word</a>}
                  </>
                )}
              </span>
            </span>
          ) : "—",
          <StatusChip key="s" size="sm" {...DOC_STATUS_META[d.status]} />,
          <span key="c" className="grid text-xs"><span>{d.createdByName}</span><span className="text-muted-foreground">{formatDateTime(d.createdAt)}</span></span>,
        ],
      }))} />
  );
}
