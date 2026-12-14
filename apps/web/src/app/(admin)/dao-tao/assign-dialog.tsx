"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/data/errors";
import type { Option } from "@/lib/data/training-admin";

type Assign = (values: Record<string, unknown>) => Promise<ActionResult<{ assigned: number; skipped: number }>>;
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

function AssignForm({ options, defaultDue, action }: { options: Option[]; defaultDue: string; action: Assign }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [chosen, setChosen] = useState<string[]>([]);
  const [due, setDue] = useState(defaultDue);
  const [search, setSearch] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const shown = options.filter((o) => fold(o.label).includes(fold(search)));
  const toggle = (id: string) => setChosen((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const res = await action({ employeeIds: chosen, dueDate: due });
      if (!res.ok) { setErrors(res.fieldErrors ?? {}); if (!res.fieldErrors) toast.error(res.error); return; }
      toast.success(res.data.skipped > 0 ? `Đã giao ${res.data.assigned} lượt, bỏ qua ${res.data.skipped} lượt đang học hoặc đã đạt` : `Đã giao ${res.data.assigned} lượt`);
      close();
      router.refresh();
    }); }}>
      <Field label="Hạn hoàn thành" htmlFor="dueDate" required error={errors.dueDate}><DateInput id="dueDate" value={due} onChange={setDue} aria-invalid={errors.dueDate ? true : undefined} aria-describedby={errors.dueDate ? "dueDate-loi" : undefined} /></Field>
      <Field label="Tìm nhân viên" htmlFor="tim-nv"><Input id="tim-nv" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Mã hoặc họ tên" autoComplete="off" /></Field>
      <fieldset className="space-y-2" aria-describedby={errors.employeeIds ? "nv-loi" : undefined}>
        <legend className="text-sm font-medium">Nhân viên (đã chọn {chosen.length})</legend>
        <div className="max-h-72 overflow-y-auto rounded-md border" tabIndex={0} role="group" aria-label="Danh sách nhân viên">
          {shown.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Không tìm thấy nhân viên.</p> : shown.map((o) => (
            <label key={o.value} className="flex min-h-10 items-center gap-3 border-b px-3 text-sm last:border-b-0 hover:bg-accent"><input type="checkbox" className="size-4 accent-primary" checked={chosen.includes(o.value)} onChange={() => toggle(o.value)} />{o.label}</label>
          ))}
        </div>
        {errors.employeeIds && <p id="nv-loi" role="alert" className="text-[13px] text-destructive">{errors.employeeIds}</p>}
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Giao</Button></div>
    </form>
  );
}

export function AssignDialog({ title, label, ...props }: { title: string; label: string; options: Option[]; defaultDue: string; action: Assign }) {
  return <FormDialog size="sheet" title={title} trigger={<Button>{label}</Button>}><AssignForm {...props} /></FormDialog>;
}
