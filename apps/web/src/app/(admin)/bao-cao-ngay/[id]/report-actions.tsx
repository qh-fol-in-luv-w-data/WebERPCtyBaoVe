"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, Clock, Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { focusSectionHeading } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { formatDateTime } from "@/lib/domain/format";
import type { LinkRow } from "@/lib/data/reports";
import { approveReportAction, createReportLinkAction, revokeReportLinkAction } from "../actions";

export function ApproveButton({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><CircleCheck aria-hidden className="size-4" />Duyệt báo cáo</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Duyệt báo cáo ngày</DialogTitle><DialogDescription>Sau khi duyệt, báo cáo có thể gửi cho khách hàng. Số liệu tuần tra lấy tự động, không sửa tay.</DialogDescription></DialogHeader>
        <Field label="Ghi chú của chỉ huy" htmlFor="ghi-chu" hint="Không bắt buộc. Khách hàng sẽ thấy ghi chú này." error={error}>
          <Textarea id="ghi-chu" rows={3} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error ? true : undefined} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={pending} onClick={() => start(async () => {
            const res = await approveReportAction(reportId, { note });
            if (!res.ok) { setError(res.fieldErrors?.note ?? res.error); return; }
            toast.success("Đã duyệt báo cáo"); setOpen(false); router.refresh();
          })}>Xác nhận duyệt</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CreateLinkButton({ reportId, contacts }: { reportId: string; contacts: { value: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [contactId, setContactId] = useState("");
  const [error, setError] = useState<string>();
  const [url, setUrl] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setUrl(undefined); setContactId(""); setError(undefined); router.refresh(); } }}>
      <DialogTrigger asChild><Button variant="outline"><Link2 aria-hidden className="size-4" />Tạo link gửi KH</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Tạo link gửi khách hàng</DialogTitle><DialogDescription>Link chỉ mở được báo cáo này, hiệu lực 7 ngày, thu hồi được bất cứ lúc nào.</DialogDescription></DialogHeader>
        {url ? (
          <div className="space-y-2">
            <p className="text-sm">Sao chép link và gửi cho khách hàng. Link chỉ hiện một lần.</p>
            <div className="flex items-center gap-2 rounded-md border bg-muted px-3 py-2"><code data-testid="link-moi" className="min-w-0 flex-1 truncate text-xs">{url}</code>
              <Button size="sm" variant="ghost" aria-label="Sao chép link" onClick={() => { void navigator.clipboard?.writeText(url); toast.success("Đã sao chép link"); }}><Copy aria-hidden className="size-4" /></Button></div>
          </div>
        ) : (
          <>
            <Field label="Người nhận" htmlFor="nguoi-nhan" required error={error}>
              <select id="nguoi-nhan" className={selectClass} value={contactId} onChange={(e) => setContactId(e.target.value)} aria-invalid={error ? true : undefined}>
                <option value="">Chọn…</option>{contacts.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
              <Button disabled={pending} onClick={() => start(async () => {
                const res = await createReportLinkAction(reportId, { contactId });
                if (!res.ok) { setError(res.fieldErrors?.contactId ?? res.error); return; }
                setUrl(`${window.location.origin}${res.data.path}`);
              })}>Tạo link</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

const STATE = { active: { label: "Còn hiệu lực", tone: "on-time" as const, icon: CircleCheck }, expired: { label: "Hết hạn", tone: "upcoming" as const, icon: Clock }, revoked: { label: "Đã thu hồi", tone: "missed" as const, icon: CircleX } };

export function LinkList({ reportId, links, canManage }: { reportId: string; links: LinkRow[]; canManage: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  if (!links.length) return <p className="text-sm text-muted-foreground">Chưa gửi link nào.</p>;
  return (
    <ul className="divide-y text-sm">
      {links.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <span>{l.contactName}<span className="block text-xs text-muted-foreground">Hết hạn {formatDateTime(l.expiresAt)}</span></span>
          <span className="flex items-center gap-2">
            <StatusChip size="sm" tone={STATE[l.state].tone} icon={STATE[l.state].icon} label={STATE[l.state].label} />
            {canManage && l.state === "active" && (
              <ConfirmDialog trigger={<Button variant="ghost" size="sm">Thu hồi</Button>} title="Thu hồi link?" destructive confirmLabel="Thu hồi link"
                description="Khách hàng mở link sẽ thấy “Link không còn hiệu lực”. Không hoàn tác được; cần gửi link mới nếu muốn khách xem lại."
                onConfirm={() => start(async () => { const res = await revokeReportLinkAction(reportId, l.id); if (res.ok) { toast.success("Đã thu hồi link"); focusSectionHeading("link-gui-kh"); router.refresh(); } else toast.error(res.error); })} />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
