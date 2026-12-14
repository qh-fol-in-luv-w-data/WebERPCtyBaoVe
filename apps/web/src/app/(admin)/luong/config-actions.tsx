"use client";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Plus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { FORMULA_VARIABLES } from "@/lib/domain/formula";
import type { FormulaTest } from "@/lib/data/payroll-config";
import { activateFormulaAction, addComponentAction, addPayRateAction, createFormulaDraftAction, setComponentActiveAction, testFormulaAction } from "./actions";

export function PayRateDialog({ employees, jobTitles, minDate }: { employees: { value: string; label: string }[]; jobTitles: string[]; minDate: string | null }) {
  return (
    <FormDialog title="Thêm đơn giá" description={`Đơn giá theo giờ. Đơn giá riêng của nhân viên ưu tiên hơn đơn giá chức danh.${minDate ? ` Ngày bắt đầu phải sau ${formatDate(minDate)} (kỳ đã khóa).` : ""}`} size="sheet"
      trigger={<Button><Plus aria-hidden className="size-4" />Thêm đơn giá</Button>}>
      <SchemaForm schemaKey="payRate" submitLabel="Lưu đơn giá" successMessage="Đã thêm đơn giá" action={addPayRateAction}
        defaults={{ target: "job_title", employeeId: "", jobTitle: jobTitles[0] ?? "", hourlyRateVnd: "", effectiveFrom: "", effectiveTo: "" }}
        fields={[
          { name: "target", label: "Áp cho", type: "select", required: true, span: 6, options: [{ value: "job_title", label: "Mọi người cùng chức danh" }, { value: "employee", label: "Một nhân viên" }] },
          { name: "jobTitle", label: "Chức danh", type: "select", span: 6, hint: "Dùng khi áp theo chức danh.", options: jobTitles.map((t) => ({ value: t, label: t })) },
          { name: "employeeId", label: "Nhân viên", type: "select", span: 6, hint: "Dùng khi áp cho một nhân viên.", options: [{ value: "", label: "Chọn nhân viên" }, ...employees] },
          { name: "hourlyRateVnd", label: "Đơn giá (đồng/giờ)", type: "number", required: true, inputMode: "numeric", span: 6 },
          { name: "effectiveFrom", label: "Từ ngày", type: "date", required: true },
          { name: "effectiveTo", label: "Đến ngày", type: "date", hint: "Bỏ trống nếu chưa biết. Đơn giá cũ để ngỏ sẽ tự đóng vào hôm trước." },
        ]} />
    </FormDialog>
  );
}

export function FormulaDialog({ current }: { current: string }) {
  return (
    <FormDialog title="Tạo bản nháp công thức" description={`Biến dùng được: ${FORMULA_VARIABLES.join(", ")}. Hàm: min, max, round. Bản nháp chưa áp dụng cho tới khi kích hoạt.`} size="sheet"
      trigger={<Button><Plus aria-hidden className="size-4" />Tạo bản nháp</Button>}>
      <SchemaForm schemaKey="payFormula" submitLabel="Lưu bản nháp" successMessage="Đã lưu bản nháp" action={createFormulaDraftAction}
        defaults={{ name: "Lương giờ công", expression: current }}
        fields={[
          { name: "name", label: "Tên", type: "text", required: true, span: 6 },
          { name: "expression", label: "Công thức", type: "textarea", required: true },
        ]} />
    </FormDialog>
  );
}

export function ActivateFormulaButton({ id, version, from }: { id: string; version: number; from: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog title={`Kích hoạt phiên bản ${version}?`} description={`Áp dụng từ ${formatDate(from)} (đầu kỳ đang mở sớm nhất). Phiên bản đang dùng chuyển sang Ngừng dùng. Phiếu của kỳ đã khóa giữ nguyên.`}
      confirmLabel="Kích hoạt" trigger={<Button size="sm" variant="outline" disabled={pending}>Kích hoạt</Button>}
      onConfirm={() => start(async () => {
        const res = await activateFormulaAction(id);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success(`Đã kích hoạt phiên bản ${version}. Tính lại kỳ đang mở để áp dụng.`); router.refresh();
      })} />
  );
}

const SAMPLE_LABEL: Record<(typeof FORMULA_VARIABLES)[number], string> = { gio_thuong: "Giờ thường", gio_dem: "Giờ đêm", gio_them: "Giờ làm thêm", gio_le: "Giờ lễ", don_gia: "Đơn giá" };

function caretLine(expr: string, pos: number): { line: string; col: number } {
  const start = expr.lastIndexOf("\n", Math.max(0, pos - 1)) + 1;
  const endIdx = expr.indexOf("\n", pos);
  const line = expr.slice(start, endIdx < 0 ? undefined : endIdx);
  return { line, col: Math.max(0, pos - start) };
}

/** Ô thử: nhập giờ và đơn giá → kết quả, hoặc lỗi kèm vị trí (L2). Không ghi gì. */
export function FormulaTester({ initial }: { initial: string }) {
  const id = useId();
  const [expr, setExpr] = useState(initial);
  const [sample, setSample] = useState<Record<string, string>>({ gio_thuong: "176", gio_dem: "40", gio_them: "8", gio_le: "0", don_gia: "28000" });
  const [result, setResult] = useState<FormulaTest | null>(null);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    setResult(await testFormulaAction(expr, Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, Number(v.replace(",", "."))]))));
  });
  const hasPos = result !== null && !result.ok && result.pos >= 0;
  const caret = hasPos ? caretLine(expr, result.pos) : null;
  return (
    <div className="space-y-3">
      <Field label="Công thức cần thử" htmlFor={`${id}-expr`} error={result && !result.ok ? (hasPos ? `${result.error} (vị trí ${result.pos + 1})` : result.error) : undefined}>
        <Textarea id={`${id}-expr`} value={expr} onChange={(e) => { setExpr(e.target.value); setResult(null); }} rows={3} className="font-mono" aria-invalid={result !== null && !result.ok} />
      </Field>
      {caret && (
        <pre aria-hidden className="overflow-x-auto rounded bg-muted p-2 text-xs" data-testid="vi-tri-loi">{caret.line}{"\n"}{" ".repeat(caret.col)}^</pre>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {FORMULA_VARIABLES.map((k) => (
          <Field key={k} label={SAMPLE_LABEL[k]} htmlFor={`${id}-${k}`}>
            <Input id={`${id}-${k}`} inputMode="decimal" value={sample[k] ?? ""} onChange={(e) => { setSample((s) => ({ ...s, [k]: e.target.value })); setResult(null); }} />
          </Field>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={run} disabled={pending}><FlaskConical aria-hidden className="size-4" />Thử công thức</Button>
        <p role="status" className="text-sm">{result?.ok ? <>Kết quả: <strong className="tabular-nums" data-testid="ket-qua-thu">{formatVnd(result.value)}</strong></> : ""}</p>
      </div>
    </div>
  );
}

export function ComponentDialog() {
  return (
    <FormDialog title="Thêm khoản lương" description="Phụ cấp cộng vào thu nhập, khấu trừ trừ vào thực lĩnh. Số tiền nhập ở Điều chỉnh của từng kỳ." size="dialog"
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm khoản</Button>}>
      <SchemaForm schemaKey="payComponent" submitLabel="Lưu khoản" successMessage="Đã thêm khoản" action={addComponentAction}
        defaults={{ code: "", name: "", kind: "allowance" }}
        fields={[
          { name: "code", label: "Mã", type: "text", required: true, hint: "Viết hoa không dấu, ví dụ PC_XANG" },
          { name: "kind", label: "Loại", type: "select", required: true, options: [{ value: "allowance", label: "Phụ cấp" }, { value: "deduction", label: "Khấu trừ" }] },
          { name: "name", label: "Tên khoản", type: "text", required: true, span: 6 },
        ]} />
    </FormDialog>
  );
}

export function ComponentToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = () => start(async () => {
    const res = await setComponentActiveAction(id, !active);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(active ? `Đã ngừng dùng ${name}` : `Đã dùng lại ${name}`); router.refresh();
  });
  if (!active) return <Button size="sm" variant="outline" disabled={pending} onClick={go}>Dùng lại</Button>;
  return <ConfirmDialog title={`Ngừng dùng ${name}?`} description="Khoản không còn trong danh sách khi thêm điều chỉnh. Điều chỉnh đã nhập giữ nguyên." confirmLabel="Ngừng dùng"
    trigger={<Button size="sm" variant="outline" disabled={pending}>Ngừng dùng</Button>} onConfirm={go} />;
}
