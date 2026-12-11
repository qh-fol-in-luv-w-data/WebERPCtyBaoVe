import { PatrolGrid, PatrolLegend } from "@/components/patrol/patrol-grid";
import { ExceptionList } from "@/components/patrol/exception-list";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import { SlotDetailView } from "@/components/patrol/slot-detail";
import { SlotSheet } from "@/components/patrol/slot-sheet";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { UrlDate, UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getSlotDetail, patrolBoard, projectOptions } from "@/lib/data/patrol";
import { sitesInScope } from "@/lib/data/scope";
import { formatPercent } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";

export const metadata = { title: "Giám sát tuần tra" };
type SP = { ngay?: string; "du-an"?: string; "muc-tieu"?: string; o?: string };

export default async function PatrolMonitorPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await getCtx("patrol.read");
  const date = sp.ngay && /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay) ? sp.ngay : toVnDate(ctx.now);
  const board = guardPage(() => patrolBoard(ctx, { date, projectId: sp["du-an"] || undefined, siteId: sp["muc-tieu"] || undefined }));
  const detail = sp.o ? guardPage(() => getSlotDetail(ctx, sp.o!)) : null;
  const base = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "o" && v) as [string, string][]);
  const hrefFor = (slotId: string) => { const q = new URLSearchParams(base); q.set("o", slotId); return `/tuan-tra?${q}`; };
  return (
    <>
      <PageHeader title="Giám sát tuần tra" description="Mỗi ô là một lượt tuần tra tại một điểm trong một khung giờ." />
      <div className="surface-frame flex flex-wrap items-end gap-3 p-3">
        <UrlDate param="ngay" label="Ngày" value={date} />
        <UrlSelect param="du-an" label="Dự án" value={sp["du-an"] ?? ""} options={projectOptions(ctx)} allLabel="Tất cả dự án" />
        <UrlSelect param="muc-tieu" label="Mục tiêu" value={sp["muc-tieu"] ?? ""} options={sitesInScope(ctx.db, ctx.scope).map((s) => ({ value: s.id, label: s.name }))} allLabel="Tất cả mục tiêu" />
      </div>
      <PatrolKpiRow summary={board.summary} exceptionsHref="#ngoai-le" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {board.boards.map((b) => (
            <SectionCard key={b.site.id} title={b.site.name} description={`Tuân thủ ${formatPercent(b.summary.compliancePct)} · ${b.summary.total} ô`}>
              <PatrolGrid board={b} variant="admin" hrefFor={hrefFor} />
            </SectionCard>
          ))}
          <PatrolLegend />
        </div>
        <SectionCard id="ngoai-le" title="Ngoại lệ cần xử lý" className="xl:sticky xl:top-20 xl:self-start"><ExceptionList items={board.exceptions} hrefFor={hrefFor} /></SectionCard>
      </div>
      {detail && <SlotSheet title={`${detail.point.name} · ${detail.point.code}`}><SlotDetailView d={detail} /></SlotSheet>}
    </>
  );
}
