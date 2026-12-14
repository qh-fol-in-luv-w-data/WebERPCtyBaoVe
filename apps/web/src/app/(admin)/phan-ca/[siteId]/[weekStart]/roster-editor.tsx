"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Copy, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { AssignmentSheet } from "@/components/shift/assignment-sheet";
import { ShiftDetailSheet, type ShiftActions } from "@/components/shift/replacement-sheet";
import { RosterGrid } from "@/components/shift/roster-grid";
import { RosterList } from "@/components/shift/roster-list";
import { DOW_OPTIONS } from "@/components/shift/shift-status";
import type { AssignmentView, RosterWeekDetail } from "@/lib/data/rosters";
import {
  assignReplacementAction, autoScheduleWeekAction, copyPreviousWeekAction, deleteStaffingAction, endStaffingAction, markAbsentAction, publishRosterAction, removeAssignmentAction, replacementCandidatesAction, saveAssignmentAction, saveStaffingAction,
} from "../../actions";

const SHIFT_ACTIONS: ShiftActions = { remove: removeAssignmentAction, markAbsent: markAbsentAction, candidates: replacementCandidatesAction, assign: assignReplacementAction };

export function RosterEditor({ detail, now, view }: { detail: RosterWeekDetail; now: string; view: "luoi" | "danh-sach" }) {
  const [add, setAdd] = useState<{ employeeId: string; shiftDate: string } | null>(null);
  const [openShift, setOpenShift] = useState<AssignmentView | null>(null);
  const draft = detail.status !== "published";
  return (
    <>
      {view === "danh-sach" ? <RosterList assignments={detail.assignments} issues={detail.issues} onOpen={setOpenShift} /> : <RosterGrid days={detail.days} rows={detail.rows} gaps={detail.gaps} issues={detail.issues} editable={detail.editable} today={detail.today}
        onAdd={(employeeId, shiftDate) => setAdd({ employeeId, shiftDate })} onOpen={setOpenShift} />}
      <AssignmentSheet open={add !== null} onOpenChange={(o) => { if (!o) setAdd(null); }} defaults={add ?? { employeeId: "", shiftDate: "" }}
        people={detail.people} templates={detail.templates} action={(v) => saveAssignmentAction(detail.siteId, v)} />
      <ShiftDetailSheet shift={openShift} open={openShift !== null} onOpenChange={(o) => { if (!o) setOpenShift(null); }} draft={draft} canEdit={detail.editable}
        canHandleAbsence={detail.can.manage} now={now} actions={SHIFT_ACTIONS} />
    </>
  );
}

export function PublishButton({ rosterId, errors, warnings }: { rosterId: string; errors: number; warnings: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const publish = () => start(async () => {
    const res = await publishRosterAction(rosterId, true);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success("Đã công bố lịch. Bảo vệ thấy ca trên app."); router.refresh();
  });
  if (errors > 0) return <Button disabled title="Sửa hết lỗi để công bố"><CalendarCheck aria-hidden className="size-4" />Công bố lịch ({errors} lỗi)</Button>;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button disabled={pending}><CalendarCheck aria-hidden className="size-4" />Công bố lịch</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Công bố lịch tuần này?</AlertDialogTitle>
          <AlertDialogDescription>{warnings.length === 0 ? "Bảo vệ sẽ thấy ca trên app. Sau khi công bố, đổi người phải qua đánh vắng hoặc nhường ca." : `Lịch còn ${warnings.length} cảnh báo. Vẫn công bố được; bảo vệ sẽ thấy ca trên app.`}</AlertDialogDescription>
        </AlertDialogHeader>
        {warnings.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{warnings.map((w, n) => <li key={n}>{w}</li>)}</ul>}
        <AlertDialogFooter><AlertDialogCancel>Hủy</AlertDialogCancel><AlertDialogAction onClick={publish}>Công bố</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function CopyWeekButton({ siteId, weekStart, count }: { siteId: string; weekStart: string; count: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" disabled={pending} onClick={() => start(async () => {
      const res = await copyPreviousWeekAction(siteId, weekStart);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(`Đã chép ${res.data.copied} ca${res.data.skipped ? `, bỏ ${res.data.skipped} ca của người đã nghỉ việc` : ""}`); router.refresh();
    })}><Copy aria-hidden className="size-4" />Sao chép tuần trước ({count} ca)</Button>
  );
}

export function AutoScheduleButton({ siteId, weekStart, gapCount }: { siteId: string; weekStart: string; gapCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" disabled={pending} onClick={() => start(async () => {
      const res = await autoScheduleWeekAction(siteId, weekStart);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(`Đã xếp tự động ${res.data.assigned} ca${res.data.unfilled ? `, còn thiếu ${res.data.unfilled} vị trí chưa đủ điều kiện` : ""}`);
      router.refresh();
    })}><Sparkles aria-hidden className="size-4" />Xếp ca tự động ({gapCount})</Button>
  );
}

export function StaffingDialog({ siteId, templates, today }: { siteId: string; templates: { id: string; code: string; startTime: string; endTime: string }[]; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ shiftTemplateId: templates[0]?.id ?? "", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: "1", effectiveFrom: today, effectiveTo: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toggle = (d: number) => setV((x) => ({ ...x, daysOfWeek: x.daysOfWeek.includes(d) ? x.daysOfWeek.filter((y) => y !== d) : [...x.daysOfWeek, d] }));
  const reset = () => {
    setV({ shiftTemplateId: templates[0]?.id ?? "", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: "1", effectiveFrom: today, effectiveTo: "" });
    setErrors({});
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Plus aria-hidden className="size-4" />Thêm định biên</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Thêm định biên</DialogTitle><DialogDescription>Số người cần cho một ca vào các ngày trong tuần. Lịch báo thiếu người theo định biên này.</DialogDescription></DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); start(async () => {
          const res = await saveStaffingAction(siteId, { ...v, effectiveTo: v.effectiveTo });
          if (!res.ok) { setErrors(res.fieldErrors ?? { _: res.error }); return; }
          toast.success("Đã thêm định biên"); setOpen(false); router.refresh();
        }); }}>
          <Field label="Ca" htmlFor="dinh-bien-ca" required error={errors.shiftTemplateId}>
            <select id="dinh-bien-ca" className={selectClass} value={v.shiftTemplateId} onChange={(e) => setV({ ...v, shiftTemplateId: e.target.value })}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.code} · {t.startTime}–{t.endTime}</option>)}
            </select>
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Ngày trong tuần</legend>
            <div className="flex flex-wrap gap-2">
              {DOW_OPTIONS.map((d) => (
                <label key={d.value} className="flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                  <input type="checkbox" checked={v.daysOfWeek.includes(d.value)} onChange={() => toggle(d.value)} />{d.label}
                </label>
              ))}
            </div>
            {errors.daysOfWeek && <p role="alert" className="text-[13px] text-destructive">{errors.daysOfWeek}</p>}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Số người" htmlFor="dinh-bien-so" required error={errors.headcount}><Input id="dinh-bien-so" inputMode="numeric" value={v.headcount} onChange={(e) => setV({ ...v, headcount: e.target.value })} /></Field>
            <Field label="Từ ngày" htmlFor="dinh-bien-tu" required error={errors.effectiveFrom}><DateInput id="dinh-bien-tu" value={v.effectiveFrom} onChange={(iso) => setV({ ...v, effectiveFrom: iso ?? "" })} /></Field>
            <Field label="Đến ngày" htmlFor="dinh-bien-den" error={errors.effectiveTo}><DateInput id="dinh-bien-den" value={v.effectiveTo} onChange={(iso) => setV({ ...v, effectiveTo: iso ?? "" })} /></Field>
          </div>
          {errors._ && <p role="alert" className="text-sm text-destructive">{errors._}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Hủy</Button><Button type="submit" disabled={pending}>Thêm định biên</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StaffingRowActions({ id, label, canDelete, effectiveTo }: { id: string; label: string; canDelete: boolean; effectiveTo: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [endDate, setEndDate] = useState(effectiveTo ?? "");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <span className="flex justify-end gap-1">
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEndDate(effectiveTo ?? ""); setErr(undefined); } }}>
        <DialogTrigger asChild><Button variant="ghost" size="sm">Kết thúc</Button></DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Kết thúc định biên {label}</DialogTitle><DialogDescription>Từ sau ngày kết thúc, lịch không còn báo thiếu người cho định biên này.</DialogDescription></DialogHeader>
          <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); start(async () => {
            const res = await endStaffingAction(id, endDate);
            if (!res.ok) { setErr(res.fieldErrors?.effectiveTo ?? res.error); return; }
            toast.success("Đã cập nhật ngày kết thúc"); setOpen(false); router.refresh();
          }); }}>
            <Field label="Ngày kết thúc" htmlFor={`ket-thuc-${id}`} required error={err}><DateInput id={`ket-thuc-${id}`} value={endDate} onChange={(iso) => setEndDate(iso ?? "")} /></Field>
            <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Hủy</Button><Button type="submit" disabled={pending}>Lưu</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      {canDelete && (
        <ConfirmDialog title={`Xóa định biên ${label}?`} description="Định biên chưa áp dụng có thể xóa khỏi mục tiêu." confirmLabel="Xóa" destructive
          trigger={<Button variant="ghost" size="sm" aria-label={`Xóa định biên ${label}`}><Trash2 aria-hidden className="size-4" /></Button>}
          onConfirm={() => start(async () => {
            const res = await deleteStaffingAction(id);
            if (!res.ok) { toast.error(res.error); return; }
            toast.success("Đã xóa định biên"); router.refresh();
          })} />
      )}
    </span>
  );
}
