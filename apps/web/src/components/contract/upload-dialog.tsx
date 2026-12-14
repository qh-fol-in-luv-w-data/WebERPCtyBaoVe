"use client";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { selectClass } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Target = { type: "service" | "labor"; id: string };

function UploadForm({ target, mode }: { target: Target; mode: "word" | "scan" }) {
  const id = useId();
  const router = useRouter();
  const { close } = useFormHost();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("type", target.type); fd.set("id", target.id); fd.set("mode", mode);
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/hop-dong/tai-len", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({ ok: false, error: "Tải lên không thành công. Thử lại." }))) as { ok: boolean; error?: string; data?: { warnings?: string[] } };
      if (!body.ok) { setError(body.error ?? "Tải lên không thành công. Thử lại."); return; }
      const warn = body.data?.warnings ?? [];
      toast.success(mode === "word" ? `Đã tải lên và chuyển nội dung.${warn.length ? ` ${warn.join(" ")}` : ""}` : "Đã lưu thông tin bản scan.");
      close(); router.refresh();
    } catch { setError("Mất kết nối. Kiểm tra mạng rồi thử lại."); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label="Tên văn bản" htmlFor={`${id}-t`} required><Input id={`${id}-t`} name="title" required minLength={3} maxLength={150} defaultValue={mode === "scan" ? "Bản scan có chữ ký" : "Hợp đồng chính"} /></Field>
      <Field label="Loại" htmlFor={`${id}-k`} required>
        <select id={`${id}-k`} name="kind" className={selectClass} defaultValue="main"><option value="main">Hợp đồng chính</option><option value="annex">Phụ lục</option></select>
      </Field>
      <Field label={mode === "word" ? "Tệp Word (.docx, tối đa 5 MB)" : "Tệp scan (PDF, JPG, PNG, tối đa 10 MB)"} htmlFor={`${id}-f`} required error={error ?? undefined}>
        <Input id={`${id}-f`} name="file" type="file" required aria-invalid={error ? true : undefined} accept={mode === "word" ? ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" : ".pdf,.jpg,.jpeg,.png"} />
      </Field>
      <p className="text-[13px] text-muted-foreground">{mode === "word" ? "Nội dung được chuyển sang dạng xem và tìm kiếm. Hình ảnh, chú thích, đầu trang và chân trang bị bỏ qua." : "Hệ thống lưu bản scan để đối chiếu trực tiếp khi bấm mở; không đọc chữ (OCR) trong bản scan."}</p>
      <Button type="submit" disabled={busy}>{busy ? "Đang tải lên…" : "Tải lên"}</Button>
    </form>
  );
}

export function UploadDialog({ target, mode, primary }: { target: Target; mode: "word" | "scan"; primary?: boolean }) {
  return (
    <FormDialog title={mode === "word" ? "Tải lên văn bản Word" : "Tải lên bản scan"} size="sheet"
      trigger={<Button variant={primary ? "default" : "outline"} size="sm"><Upload aria-hidden className="size-4" />{mode === "word" ? "Tải Word" : "Tải bản scan"}</Button>}>
      <UploadForm target={target} mode={mode} />
    </FormDialog>
  );
}
