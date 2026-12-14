"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { EXCEPTION_LABEL, type AttendanceDetail, type AttendanceRow } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { approvePayAction, approveTimeAction, attendanceDetailAction, editTimesAction, rejectAction, returnAction } from "./actions";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL, MINUTE_GROUPS } from "./attendance-status";
import { ReasonButton } from "./reason-button";

/** Một nhóm trong bản ghi */
function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return <section aria-label={title} className="space-y-2 border-t pt-4"><h3 className="text-group">{title}</h3>{children}</section>;
}

/** Bản ghi chấm công (spec 6.2): kế hoạch và thực tế → phút tách → ngoại lệ → cách chấm → lịch sử → thao tác theo trạng thái */
export function RecordSheet({ row, can }: { row: AttendanceRow; can: { record: boolean; approveTime: boolean; approvePay: boolean } }) {
  const router = useRouter();
  const [detail, setDetail] = useState<AttendanceDetail | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  // Tải lại khi bảng có dữ liệu mới (sau mỗi thao tác) để lịch sử luôn khớp trạng thái
  useEffect(() => {
    let live = true;
    void attendanceDetailAction(row.id).then((res) => { if (!live) return; if (res.ok) { setDetail(res.data); setError(undefined); } else setError(res.error); });
    return () => { live = false; };
  }, [row]);
  const run = (action: () => Promise<ActionResult<{ count: number }>>, done: string) => start(async () => {
    const res = await action();
    if (!res.ok) { toast.error(res.error, { duration: 10_000 }); return; }
    toast.success(done); router.refresh();
  });
  const ids = [row.id];
  const editable = can.record && !row.locked && (row.status === "open" || row.status === "pending");
  const approveTime = can.approveTime && row.status === "pending";
  const approvePay = can.approvePay && row.status === "time_approved";
  const reject = ((row.status === "open" || row.status === "pending") && can.approveTime) || (row.status === "time_approved" && can.approvePay);
  const giveBack = can.approvePay && (row.status === "time_approved" || row.status === "pay_approved");
  const hasActions = row.canWrite && !row.locked && (editable || approveTime || approvePay || reject || giveBack);
  const ci = row.checkInAt, co = row.checkOutAt;
  const notes = [row.lateMinutes > 0 && `Vào trễ ${row.lateMinutes} phút`, row.earlyLeaveMinutes > 0 && `Về sớm ${row.earlyLeaveMinutes} phút`].filter(Boolean).join(" · ");
  return (
    <div className="space-y-5">
      <StatusChip {...ATTENDANCE_STATUS_META[row.status]} size="lg" />
      {row.locked && <p className="text-sm text-muted-foreground">Ngày này thuộc kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.</p>}
      <DefinitionList items={[
        { label: "Nhân viên", value: <Link className="text-accent-foreground hover:underline" href={`/cham-cong/bang-cong/${row.employeeId}?ky=${row.workDate.slice(0, 7)}`}>{row.employeeName} ({row.employeeCode})</Link> },
        { label: "Mục tiêu", value: row.siteName },
        { label: "Ngày công", value: formatDate(row.workDate) },
        { label: "Ca", value: row.shiftLabel ?? "Không gắn ca" },
      ]} />
      <Part title="Kế hoạch và thực tế">
        <table className="w-full text-sm">
          <caption className="sr-only">Giờ kế hoạch và giờ thực tế</caption>
          <thead><tr className="text-left text-xs text-muted-foreground"><th scope="col" className="py-1 font-medium"><span className="sr-only">Mốc</span></th><th scope="col" className="py-1 font-medium">Kế hoạch</th><th scope="col" className="py-1 font-medium">Thực tế</th></tr></thead>
          <tbody className="tabular-nums">
            <tr className="border-t"><th scope="row" className="py-1.5 text-left font-medium">Vào</th><td>{row.plannedStart ? formatDateTime(row.plannedStart) : "—"}</td><td>{formatDateTime(ci)}</td></tr>
            <tr className="border-t"><th scope="row" className="py-1.5 text-left font-medium">Ra</th><td>{row.plannedEnd ? formatDateTime(row.plannedEnd) : "—"}</td><td>{co ? formatDateTime(co) : "Chưa ra ca"}</td></tr>
          </tbody>
        </table>
        {notes && <p className="text-[13px] text-muted-foreground">{notes}</p>}
      </Part>
      <Part title="Phút công">
        <DefinitionList items={[...MINUTE_GROUPS.map((g) => ({ label: `Giờ ${g.label.toLowerCase()}`, value: hoursLabel(row.minutes[g.key]) })), { label: "Tổng", value: hoursLabel(row.totalMinutes) }]} />
      </Part>
      <Part title="Ngoại lệ"><p className="text-sm">{row.exceptions.length ? row.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ") : "Không có ngoại lệ."}</p></Part>
      <Part title="Cách chấm">
        <DefinitionList items={[
          { label: "Phương thức", value: `${METHOD_LABEL[row.method]}${row.methodNote ? ` · ${row.methodNote}` : ""}` },
          { label: "Người ghi", value: row.recordedByName },
          ...(row.returnNote ? [{ label: "Ghi chú trả lại", value: row.returnNote }] : []),
          ...(row.rejectReason ? [{ label: "Lý do từ chối", value: row.rejectReason }] : []),
          ...(row.timeApprovedByName ? [{ label: "Duyệt công", value: row.timeApprovedByName }] : []),
          ...(row.payApprovedByName ? [{ label: "Duyệt lương", value: row.payApprovedByName }] : []),
        ]} />
      </Part>
      <Part title="Lịch sử">
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p>
          : detail ? <ActivityTimeline entries={detail.activity} users={detail.userNames} />
          : <p className="text-sm text-muted-foreground">Đang tải lịch sử…</p>}
      </Part>
      {hasActions && (
        <div role="group" aria-label="Thao tác với bản ghi" className="flex flex-wrap gap-2 border-t pt-4">
          {approveTime && <Button size="sm" disabled={pending} onClick={() => run(() => approveTimeAction(ids), "Đã duyệt công")}>Duyệt công</Button>}
          {approvePay && <Button size="sm" disabled={pending} onClick={() => run(() => approvePayAction(ids), "Đã duyệt lương")}>Duyệt lương</Button>}
        {editable && (
          <FormDialog title="Sửa giờ vào ra" description="Phút công tính lại theo giờ mới. Nhật ký giữ giờ cũ." trigger={<Button size="sm" variant="outline">Sửa giờ</Button>}>
            <SchemaForm schemaKey="attendanceEdit" submitLabel="Lưu giờ mới" successMessage="Đã sửa giờ" action={(v) => editTimesAction(row.id, v)}
              defaults={{ checkInDate: ci.slice(0, 10), checkInTime: ci.slice(11, 16), checkOutDate: (co ?? ci).slice(0, 10), checkOutTime: co ? co.slice(11, 16) : "", reason: "" }}
              fields={[
                { name: "checkInDate", label: "Ngày vào", type: "date", required: true }, { name: "checkInTime", label: "Giờ vào", type: "text", required: true, inputMode: "numeric" },
                { name: "checkOutDate", label: "Ngày ra", type: "date", required: true }, { name: "checkOutTime", label: "Giờ ra", type: "text", required: true, inputMode: "numeric" },
                { name: "reason", label: "Lý do sửa", type: "textarea", required: true },
              ]} />
          </FormDialog>
        )}
          {giveBack && <ReasonButton label="Trả lại" title="Trả lại bản chấm công về bước duyệt công" field="Chỗ cần kiểm lại" run={(v) => returnAction(ids, v)} onDone={() => {}} />}
          {reject && <ReasonButton label="Từ chối" title="Từ chối bản chấm công" field="Lý do từ chối" run={(v) => rejectAction(ids, v)} onDone={() => {}} />}
        </div>
      )}
    </div>
  );
}
