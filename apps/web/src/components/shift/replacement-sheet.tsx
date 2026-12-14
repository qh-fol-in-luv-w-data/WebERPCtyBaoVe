"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ActionResult } from "@/lib/data/errors";
import type { AssignmentView } from "@/lib/data/rosters";
import { formatDateTime } from "@/lib/domain/format";
import type { ReplacementCandidate } from "@/lib/domain/shift";
import { ASSIGNMENT_STATUS_META, dayLabel } from "./shift-status";

export interface ShiftActions {
  remove: (id: string) => Promise<ActionResult<unknown>>;
  markAbsent: (id: string, values: Record<string, unknown>) => Promise<ActionResult<unknown>>;
  candidates: (id: string) => Promise<ActionResult<ReplacementCandidate[]>>;
  assign: (id: string, employeeId: string) => Promise<ActionResult<unknown>>;
}

/** Danh sách người thay đã xếp hạng (luật P7) và nút chọn */
export function ReplacementPicker({ assignmentId, actions, onDone }: { assignmentId: string; actions: Pick<ShiftActions, "candidates" | "assign">; onDone: () => void }) {
  const router = useRouter();
  const [list, setList] = useState<ReplacementCandidate[] | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  useEffect(() => {
    let live = true;
    void actions.candidates(assignmentId).then((res) => { if (!live) return; if (res.ok) setList(res.data); else setError(res.error); });
    return () => { live = false; };
  }, [assignmentId, actions]);
  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
  if (!list) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 aria-hidden className="size-4 animate-spin" />Đang tìm người thay…</p>;
  if (list.length === 0) return <p className="text-sm">Không có ai nhận được ca này mà không vi phạm giờ nghỉ. Liên hệ chi nhánh để điều người.</p>;
  return (
    <ol className="divide-y rounded-md border" aria-label="Người có thể thay ca">
      {list.map((c, n) => (
        <li key={c.employeeId} className="flex items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{c.fullName}{n === 0 && <span className="ml-2 text-xs text-muted-foreground">Gợi ý</span>}</p>
            <p className="text-xs text-muted-foreground">{c.member ? "Cùng mục tiêu" : "Mục tiêu khác"}{c.geoLabel ? ` · ${c.geoLabel}` : ""} · {Math.round(c.weekMinutes / 60)} giờ trong tuần</p>
          </div>
          <Button size="sm" variant={n === 0 ? "default" : "outline"} disabled={pending} aria-label={`Chọn ${c.fullName} thay ca`}
            onClick={() => start(async () => {
              const res = await actions.assign(assignmentId, c.employeeId);
              if (!res.ok) { toast.error(res.error); return; }
              toast.success(`${c.fullName} đã nhận ca thay`); onDone(); router.refresh();
            })}>Chọn</Button>
        </li>
      ))}
    </ol>
  );
}

function AbsentForm({ id, action, onDone }: { id: string; action: ShiftActions["markAbsent"]; onDone: () => void }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <Field label="Lý do vắng" htmlFor="ly-do-vang" required error={error}>
        <Textarea id="ly-do-vang" rows={2} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error ? true : undefined} />
      </Field>
      <Button variant="outline" disabled={pending} onClick={() => start(async () => {
        const res = await action(id, { note });
        if (!res.ok) { setError(res.fieldErrors?.note ?? res.error); return; }
        toast.success("Đã đánh vắng. Chọn người thay."); setError(undefined); onDone(); router.refresh();
      })}>Đánh vắng</Button>
    </div>
  );
}

/** Chi tiết một ca: bỏ ca (lịch nháp), đánh vắng và chọn người thay (lịch đã công bố) */
export function ShiftDetailSheet({ shift, open, onOpenChange, draft, canEdit, canHandleAbsence, now, actions }: {
  shift: AssignmentView | null; open: boolean; onOpenChange: (open: boolean) => void; draft: boolean; canEdit: boolean; canHandleAbsence: boolean; now: string; actions: ShiftActions;
}) {
  const router = useRouter();
  const close = () => onOpenChange(false);
  const ended = shift ? Date.parse(shift.plannedEnd) <= Date.parse(now) : true;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[480px]">
        {shift && (<>
          <SheetHeader>
            <SheetTitle>{shift.employeeName}</SheetTitle>
            <SheetDescription>{dayLabel(shift.shiftDate)} · ca {shift.templateCode} {shift.timeLabel}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 px-4 pb-6">
            <StatusChip {...ASSIGNMENT_STATUS_META[shift.status]} size="lg" detail={shift.overdue ? "quá 24 giờ" : undefined} />
            <DefinitionList items={[
              { label: "Ca", value: `${shift.templateName} (${shift.timeLabel})` },
              { label: "Nguồn", value: { manual: "Xếp tay", copied: "Chép từ tuần trước", replacement: "Ca thay người", swap: "Đổi ca (nhận ca nhường)", auto: "Xếp tự động" }[shift.source] },
              ...(shift.absentAt ? [{ label: "Đánh vắng lúc", value: formatDateTime(shift.absentAt) }] : []),
              ...(shift.replacedByName ? [{ label: "Người thay", value: shift.replacedByName }] : []),
              ...(shift.note ? [{ label: "Ghi chú", value: shift.note }] : []),
            ]} />
            {draft && canEdit && (
              <ConfirmDialog title="Bỏ ca này?" description={`${shift.employeeName} sẽ không còn ca ${shift.templateCode} ngày ${dayLabel(shift.shiftDate)}.`} confirmLabel="Bỏ ca" destructive
                trigger={<Button variant="outline">Bỏ ca</Button>}
                onConfirm={async () => { const res = await actions.remove(shift.id); if (!res.ok) { toast.error(res.error); return; } toast.success("Đã bỏ ca"); close(); router.refresh(); }} />
            )}
            {!draft && canHandleAbsence && shift.status === "planned" && !ended && <AbsentForm id={shift.id} action={actions.markAbsent} onDone={close} />}
            {!draft && canHandleAbsence && shift.status === "absent" && !ended && (
              <section className="space-y-2" aria-labelledby="chon-nguoi-thay"><h3 id="chon-nguoi-thay" className="text-group">Chọn người thay</h3><ReplacementPicker assignmentId={shift.id} actions={actions} onDone={close} /></section>
            )}
          </div>
        </>)}
      </SheetContent>
    </Sheet>
  );
}
