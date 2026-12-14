import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { dayLabel, REQUEST_STATUS_META, SWAP_STATUS_META } from "@/components/shift/shift-status";
import { getCtx } from "@/lib/data/context";
import { listLeaveRequests, listSwapRequests } from "@/lib/data/shift-requests";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { RequestStatus, SwapStatus } from "@/lib/domain/types";
import { DecisionButtons } from "./decision-buttons";

export const metadata = { title: "Đơn nghỉ và nhường ca" };

const wrap = (t: string) => <span className="block min-w-[14rem] whitespace-normal">{t}</span>;

export default async function ShiftRequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string; tt?: string }> }) {
  const { tab, tt } = await searchParams;
  const ctx = await getCtx("shift.read");
  const leaves = listLeaveRequests(ctx, { status: "all" });
  const swaps = listSwapRequests(ctx, { status: "all" });
  const onSwap = tab === "nhuong-ca";
  const waitLeave = leaves.filter((l) => l.status === "pending").length;
  const waitSwap = swaps.filter((s) => s.status === "accepted").length;
  const status = tt ?? "cho";
  return (
    <>
      <PageHeader proposed title="Đơn nghỉ và nhường ca" description="Bảo vệ gửi đơn trên app. Duyệt đơn nghỉ biến ca thành ca vắng để chọn người thay." />
      <LinkTabs label="Loại đơn" tabs={[
        { href: "/phan-ca/don", label: "Đơn nghỉ", active: !onSwap, count: waitLeave },
        { href: "/phan-ca/don?tab=nhuong-ca", label: "Nhường ca", active: onSwap, count: waitSwap },
      ]} />
      <UrlSelect param="tt" label="Trạng thái" value={status} options={[{ value: "cho", label: "Đang chờ" }, { value: "tat-ca", label: "Tất cả" }]} />
      {!onSwap ? (
        <SimpleTable caption="Đơn nghỉ" columns={["Nhân viên", "Loại", "Từ – đến", "Lý do", "Ca bị ảnh hưởng", "Trạng thái", ""]} empty="Không có đơn nghỉ nào."
          rows={leaves.filter((l) => status === "tat-ca" || l.status === "pending").map((l) => ({ key: l.id, cells: [
            <span key="n"><span className="block font-medium">{l.employeeName}</span><span className="text-xs text-muted-foreground">{l.employeeCode} · {l.siteNames}</span></span>,
            l.leaveTypeLabel, `${formatDate(l.startDate)} – ${formatDate(l.endDate)}`, wrap(l.reason), String(l.affectedShifts),
            <span key="s"><StatusChip {...REQUEST_STATUS_META[l.status as RequestStatus]} />{l.decisionNote && <span className="block text-xs text-muted-foreground">{l.decisionNote}</span>}</span>,
            l.canDecide ? <DecisionButtons key="d" kind="leave" id={l.id} who={l.employeeName} /> : <span key="d" className="text-xs text-muted-foreground">{l.decidedByName ?? ""}</span>,
          ] }))} />
      ) : (
        <SimpleTable caption="Nhường ca" columns={["Người nhường", "Người nhận", "Ca", "Lý do", "Gửi lúc", "Trạng thái", ""]} empty="Không có đơn nhường ca nào."
          rows={swaps.filter((s) => status === "tat-ca" || s.status === "pending" || s.status === "accepted").map((s) => ({ key: s.id, cells: [
            s.requesterName, s.toEmployeeName, <span key="c"><span className="block">{s.siteName}</span><span className="text-xs text-muted-foreground">{dayLabel(s.shiftDate)} · {s.shiftLabel}</span></span>,
            wrap(s.reason), formatDateTime(s.createdAt), <StatusChip key="s" {...SWAP_STATUS_META[s.status as SwapStatus]} />,
            s.canDecide ? <DecisionButtons key="d" kind="swap" id={s.id} who={s.requesterName} /> : null,
          ] }))} />
      )}
    </>
  );
}
