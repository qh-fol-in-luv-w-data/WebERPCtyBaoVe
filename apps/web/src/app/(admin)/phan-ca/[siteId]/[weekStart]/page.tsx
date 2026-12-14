import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { RosterIssues } from "@/components/shift/roster-issues";
import { DOW_OPTIONS, ROSTER_STATUS_META, weekRangeLabel } from "@/components/shift/shift-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getRosterWeek } from "@/lib/data/rosters";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { addDays, toIsoVn } from "@/lib/domain/time";
import { AutoScheduleButton, CopyWeekButton, PublishButton, RosterEditor, StaffingDialog, StaffingRowActions } from "./roster-editor";

export const metadata = { title: "Lịch trực tuần" };

const daysText = (days: number[]) => (days.length === 7 ? "Mọi ngày" : DOW_OPTIONS.filter((d) => days.includes(d.value)).map((d) => d.label).join(", "));

export default async function RosterWeekPage({ params, searchParams }: { params: Promise<{ siteId: string; weekStart: string }>; searchParams: Promise<{ dang?: string }> }) {
  const [{ siteId, weekStart }, { dang }] = await Promise.all([params, searchParams]);
  const view = dang === "danh-sach" ? "danh-sach" : "luoi";
  const ctx = await getCtx("shift.read");
  const d = guardPage(() => getRosterWeek(ctx, decodeURIComponent(siteId), decodeURIComponent(weekStart)));
  const errors = d.issues.filter((i) => i.severity === "error").length;
  const warnings = d.issues.filter((i) => i.severity === "warning").map((i) => i.message);
  const canPublish = d.editable && d.roster !== null && d.assignments.length > 0;
  const canCopy = d.editable && d.assignments.length === 0 && d.previousWeekShifts > 0;
  const futureGaps = d.gaps.filter((g) => g.date >= d.today).reduce((n, g) => n + g.missing, 0);
  const weekHref = (n: number) => `/phan-ca/${d.siteId}/${addDays(d.weekStart, 7 * n)}${view === "danh-sach" ? "?dang=danh-sach" : ""}`;
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href={`/phan-ca?tuan=${d.weekStart}`} className="text-accent-foreground underline">Phân ca</Link><span className="text-muted-foreground"> / {d.siteName}</span></nav>
      <PageHeader proposed title={`Lịch trực ${d.siteName}`} description={`Tuần ${weekRangeLabel(d.weekStart)}`}
        actions={<>
          <Button asChild variant="ghost" size="icon" aria-label="Tuần trước"><Link href={weekHref(-1)}><ChevronLeft aria-hidden className="size-4" /></Link></Button>
          <Button asChild variant="ghost" size="icon" aria-label="Tuần sau"><Link href={weekHref(1)}><ChevronRight aria-hidden className="size-4" /></Link></Button>
          {canCopy && <CopyWeekButton siteId={d.siteId} weekStart={d.weekStart} count={d.previousWeekShifts} />}
          {d.editable && futureGaps > 0 && <AutoScheduleButton siteId={d.siteId} weekStart={d.weekStart} gapCount={futureGaps} />}
          {canPublish && <PublishButton rosterId={d.roster!.id} errors={errors} warnings={warnings} />}
        </>} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <StatusChip {...ROSTER_STATUS_META[d.status]} size="lg" />
        {d.roster?.publishedAt && <span className="text-muted-foreground">Công bố lúc {formatDateTime(d.roster.publishedAt)}</span>}
        <span className="text-muted-foreground">{d.assignments.filter((a) => a.status !== "replaced").length} ca · {errors} lỗi · {warnings.length} cảnh báo</span>
      </div>
      <SectionCard id="lich" title="Lịch" action={<ViewSwitch view={view} path={`/phan-ca/${d.siteId}/${d.weekStart}`} />} description={view === "danh-sach" ? "Bấm tên nhân viên để mở ca. Xếp ca mới ở dạng lưới." : d.editable ? "Bấm ô trống để xếp ca, bấm ca để xem hoặc bỏ. Dùng phím mũi tên để đi giữa các ô." : d.status === "published" ? (d.can.manage ? "Lịch đã công bố. Bấm ca để đánh vắng và chọn người thay." : "Lịch đã công bố. Bấm ca để xem chi tiết.") : undefined}>
        <RosterEditor detail={d} now={toIsoVn(ctx.now)} view={view} />
      </SectionCard>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard id="loi" title="Lỗi và cảnh báo" description="Lỗi phải sửa trước khi công bố. Cảnh báo cần xác nhận khi công bố. Bấm một dòng để tới ô lịch.">
          <RosterIssues issues={d.issues} days={d.days} shifts={d.assignments} />
        </SectionCard>
        <SectionCard id="dinh-bien" title="Định biên" action={d.can.manage ? <StaffingDialog siteId={d.siteId} templates={d.templates} today={d.today} /> : undefined}>
          <SimpleTable caption="Định biên của mục tiêu" columns={["Ca", "Ngày", "Số người", "Hiệu lực", ...(d.can.manage ? [""] : [])]} empty="Chưa có định biên. Lịch sẽ không báo thiếu người."
            rows={d.staffing.map((s) => ({ key: s.id, cells: [
              `${s.templateCode} · ${s.templateName}`, daysText(s.daysOfWeek), String(s.headcount),
              `${formatDate(s.effectiveFrom)}${s.effectiveTo ? ` – ${formatDate(s.effectiveTo)}` : " trở đi"}`,
              ...(d.can.manage ? [<StaffingRowActions key="a" id={s.id} label={s.templateCode} canDelete={s.effectiveFrom >= d.today} effectiveTo={s.effectiveTo} />] : []),
            ] }))} />
        </SectionCard>
      </div>
    </>
  );
}

function ViewSwitch({ view, path }: { view: "luoi" | "danh-sach"; path: string }) {
  return (
    <nav aria-label="Dạng xem lịch" className="flex shrink-0 gap-1">
      {([["luoi", "Lưới", path], ["danh-sach", "Danh sách", `${path}?dang=danh-sach`]] as const).map(([key, label, href]) => (
        <Button key={key} asChild size="sm" variant={view === key ? "secondary" : "ghost"}><Link href={href} aria-current={view === key ? "page" : undefined} scroll={false}>{label}</Link></Button>
      ))}
    </nav>
  );
}
