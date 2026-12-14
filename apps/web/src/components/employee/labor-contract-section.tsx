import Link from "next/link";
import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { LABOR_TYPE_LABEL, type LaborContractRow } from "@/lib/data/contracts";
import { formatDate } from "@/lib/domain/format";

/** Hợp đồng lao động trong hồ sơ: trạng thái tính theo ngày (H3); có quyền HĐ lao động thì mở được chi tiết và văn bản */
export function LaborContractSection({ data }: { data: { rows: LaborContractRow[]; linkable: boolean } }) {
  return (
    <SectionCard id="hdld" title="Hợp đồng lao động" action={data.linkable ? <Link className="text-sm text-accent-foreground hover:underline" href="/hop-dong?tab=lao-dong">Mở kho hợp đồng</Link> : undefined}>
      <SimpleTable caption="Hợp đồng lao động" columns={["Số HĐ", "Loại", "Ngày ký", "Từ", "Đến", "Trạng thái", "Văn bản"]} empty="Chưa có hợp đồng."
        rows={data.rows.map((c) => ({ key: c.id, cells: [
          data.linkable ? <Link key="n" className="font-mono font-medium text-accent-foreground hover:underline" href={`/hop-dong/lao-dong/${c.id}`}>{c.contractNo}</Link> : <span key="n" className="font-mono">{c.contractNo}</span>,
          LABOR_TYPE_LABEL[c.laborType], formatDate(c.signedDate), formatDate(c.effectiveFrom), c.effectiveTo ? formatDate(c.effectiveTo) : "—",
          <StatusChip key="s" {...CONTRACT_PHASE_META[c.phase]} />, String(c.documentCount),
        ] }))} />
    </SectionCard>
  );
}
