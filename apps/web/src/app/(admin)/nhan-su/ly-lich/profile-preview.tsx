"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { formatDate } from "@/lib/domain/format";
import type { ExportTarget, ProfileGroupKey, ProfileSheet } from "@/lib/data/profiles";
import { PROFILE_GROUPS } from "@/lib/data/profiles";
import { recordProfileExportAction } from "./actions";

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return <section className="space-y-2 break-inside-avoid"><h3 className="border-b pb-1 text-sm font-semibold uppercase tracking-wide">{label}</h3>{children}</section>;
}
const none = <p className="text-sm text-muted-foreground">Không có.</p>;

export function ProfilePreview({ sheets, targets, preparedBy, today, companyName }: { sheets: ProfileSheet[]; targets: ExportTarget[]; preparedBy: string; today: string; companyName: string }) {
  const router = useRouter();
  const [hidden, setHidden] = useState<ProfileGroupKey[]>([]);
  const [showId, setShowId] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const target = targets.find((t) => t.customerId === customerId);
  const visible = (k: ProfileGroupKey) => !hidden.includes(k);

  const submit = () => start(async () => {
    const res = await recordProfileExportAction({ employeeIds: sheets.map((s) => s.employeeId), customerId, projectId, hiddenGroups: hidden, showIdNumber: showId });
    if (!res.ok) { setErrors(res.fieldErrors ?? {}); if (!res.fieldErrors) toast.error(res.error); return; }
    setErrors({});
    toast.success(`Đã ghi nhận xuất lý lịch cho ${target?.customerName ?? ""}`);
    window.print();
  });

  const exportDocx = () => start(async () => {
    const res = await fetch("/api/nhan-su/ly-lich/docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeIds: sheets.map((s) => s.employeeId), customerId, projectId, hiddenGroups: hidden, showIdNumber: showId }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({ error: "Không xuất được tệp Word." }))) as { error?: string; fieldErrors?: Record<string, string> };
      setErrors(err.fieldErrors ?? {});
      if (!err.fieldErrors) toast.error(err.error ?? "Không xuất được tệp Word.");
      return;
    }
    setErrors({});
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ly-lich-nhan-su-${today}.docx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Đã xuất Word lý lịch cho ${target?.customerName ?? ""}`);
    router.refresh();
  });

  return (
    <div className="grid gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
      <aside aria-label="Tùy chọn xuất" className="no-print space-y-4 xl:sticky xl:top-20 xl:self-start">
        <div className="surface-frame space-y-4 p-4">
          <Field label="Khách hàng nhận" htmlFor="kh" required error={errors.customerId}>
            <select id="kh" className={selectClass} value={customerId} aria-invalid={errors.customerId ? true : undefined} aria-describedby={errors.customerId ? "kh-loi" : undefined}
              onChange={(e) => { setCustomerId(e.target.value); setProjectId(""); }}>
              <option value="">Chọn…</option>
              {targets.map((t) => <option key={t.customerId} value={t.customerId}>{t.customerName}</option>)}
            </select>
          </Field>
          <Field label="Dự án" htmlFor="da" error={errors.projectId}>
            <select id="da" className={selectClass} value={projectId} disabled={!target} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">Không ghi dự án</option>
              {target?.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Nhóm thông tin trên phiếu</legend>
            {PROFILE_GROUPS.map((g) => (
              <div key={g.key} className="flex items-center gap-2">
                <Checkbox id={`nhom-${g.key}`} checked={visible(g.key)} onCheckedChange={(v) => setHidden((h) => (v ? h.filter((x) => x !== g.key) : [...h, g.key]))} />
                <Label htmlFor={`nhom-${g.key}`} className="font-normal">{g.label}</Label>
              </div>
            ))}
          </fieldset>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="hien-cccd" className="font-normal">Hiện số CCCD</Label>
            <Switch id="hien-cccd" checked={showId} onCheckedChange={setShowId} />
          </div>
          <p className="text-xs text-muted-foreground">Việc ghi CCCD và kỷ luật lên phiếu gửi KH đang chờ pháp chế xác nhận (câu B4, B5).</p>
          <Button className="w-full" onClick={submit} disabled={pending}><Printer aria-hidden className="size-4" />Ghi nhận và in</Button>
          <Button type="button" variant="outline" className="w-full" onClick={exportDocx} disabled={pending}><Download aria-hidden className="size-4" />Tải Word (.docx)</Button>
          <p className="text-xs text-muted-foreground">Trong hộp thoại in, chọn “Lưu thành PDF” hoặc tải tệp Word để chỉnh theo mẫu khách hàng.</p>
        </div>
      </aside>
      <div className="space-y-6">
        {sheets.map((s) => (
          <article key={s.employeeId} aria-label={`Phiếu lý lịch ${s.fullName}`} className="surface-frame space-y-5 p-6 print:break-after-page print:border-0 print:p-0">
            <header className="flex items-start justify-between gap-4 border-b pb-3">
              <div><p className="text-xs uppercase text-muted-foreground">{companyName}</p><h2 className="text-group">Lý lịch trích ngang – {s.fullName}</h2></div>
              <span className="font-mono text-sm">{s.code}</span>
            </header>
            {visible("personal") && <Group label="Thông tin cá nhân">
              <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-muted-foreground">Giới tính: </dt><dd className="inline">{s.genderLabel}</dd></div>
                <div><dt className="inline text-muted-foreground">Ngày sinh: </dt><dd className="inline">{formatDate(s.dob)}</dd></div>
                <div><dt className="inline text-muted-foreground">Quê quán: </dt><dd className="inline">{s.hometown}</dd></div>
                <div><dt className="inline text-muted-foreground">Chức danh: </dt><dd className="inline">{s.jobTitle}</dd></div>
                {showId && <div><dt className="inline text-muted-foreground">Số CCCD: </dt><dd className="inline font-mono">{s.idNumber}</dd></div>}
              </dl>
            </Group>}
            {visible("qualifications") && <Group label="Trình độ, bằng cấp, chứng chỉ">
              <p className="text-sm">Học vấn: {s.educationLabel}{s.professionalLevel ? ` · Chuyên môn: ${s.professionalLevel}` : ""}</p>
              {s.qualifications.length ? <ul className="list-disc pl-5 text-sm">{s.qualifications.map((q, i) => <li key={i}>{q.name}{q.docNo ? ` – số ${q.docNo}` : ""}, {q.issuer}, cấp {formatDate(q.issueDate)}{q.expiryDate ? `, hết hạn ${formatDate(q.expiryDate)}` : ""}</li>)}</ul> : none}
            </Group>}
            {visible("training") && <Group label="Các khóa đào tạo đã tham gia">
              {s.training.length ? <ul className="list-disc pl-5 text-sm">{s.training.map((t, i) => <li key={i}>{t.courseName} – hoàn thành {formatDate(t.completedAt)}{t.score !== null ? `, điểm ${t.score}` : ""} ({t.passed ? "Đạt" : "Chưa đạt"})</li>)}</ul> : none}
            </Group>}
            {visible("tenure") && <Group label="Thâm niên"><p className="text-sm">{s.tenure} (vào làm {formatDate(s.hireDate)})</p></Group>}
            {visible("sites") && <Group label="Các mục tiêu đã làm">
              {s.sites.length ? <ul className="list-disc pl-5 text-sm">{s.sites.map((x, i) => <li key={i}>{formatDate(x.from)} – {x.to ? formatDate(x.to) : "nay"}: {x.siteName} ({x.customerName}), {x.address} – {x.role}</li>)}</ul> : none}
            </Group>}
            {visible("rewards") && <Group label="Khen thưởng">
              {s.rewards.length ? <ul className="list-disc pl-5 text-sm">{s.rewards.map((r, i) => <li key={i}>{formatDate(r.date)} – {r.title}: {r.description}{r.decisionNo ? ` (QĐ ${r.decisionNo})` : ""}</li>)}</ul> : none}
            </Group>}
            {visible("disciplines") && <Group label="Kỷ luật">
              {s.disciplines.length ? <ul className="list-disc pl-5 text-sm">{s.disciplines.map((r, i) => <li key={i}>{formatDate(r.date)} – {r.title}: {r.description}{r.decisionNo ? ` (QĐ ${r.decisionNo})` : ""}</li>)}</ul> : none}
            </Group>}
            <Group label="Xác nhận của Công ty"><p className="text-sm">Người lập: {preparedBy} · Ngày lập: {formatDate(today)}</p></Group>
          </article>
        ))}
      </div>
    </div>
  );
}
