import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/patterns/page-header";
import { selectClass } from "@/components/patterns/schema-form";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { composeTemplates, draftForEdit, prefillValues, templateBody } from "@/lib/data/contract-templates";
import { contractOptions } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { can } from "@/lib/domain/permissions";
import { ComposeWizard } from "./compose-wizard";

export const metadata = { title: "Soạn hợp đồng từ mẫu" };

export default async function ComposePage({ searchParams }: { searchParams: Promise<{ mau?: string; hd?: string; loai?: string; sua?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("contract.read");
  if (!can(ctx.user, "contract.service.manage") && !can(ctx.user, "contract.labor.manage")) redirect("/khong-co-quyen");
  if (sp.sua) {
    const edit = guardPage(() => draftForEdit(ctx, sp.sua!));
    return (
      <div className="space-y-6">
        <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong" className="text-accent-foreground underline">Hợp đồng</Link><span className="text-muted-foreground"> / Điền tiếp bản nháp</span></nav>
        <PageHeader proposed title="Điền tiếp bản nháp" description="Điền các chỗ còn trống và lưu lại bản nháp trước khi nhờ người khác duyệt." />
        <ComposeWizard docId={edit.docId} templateId={edit.templateId} templateLabel={edit.templateLabel} contractType={edit.contractType}
          contractId={edit.contractId} contractLabel={edit.contractLabel} body={edit.body} fields={edit.fields} />
      </div>
    );
  }
  const templates = composeTemplates(ctx);
  const service = contractOptions(ctx, "service"), labor = contractOptions(ctx, "labor");
  const tpl = templates.find((t) => t.value === sp.mau);
  const type = tpl?.contractType ?? (sp.loai === "labor" ? "labor" : sp.loai === "service" ? "service" : undefined);
  const contracts = type === "labor" ? labor : type === "service" ? service : [];
  const contract = contracts.find((c) => c.value === sp.hd);
  const mismatch = Boolean(sp.mau && sp.hd && tpl && !contract && (tpl.contractType === "service" ? labor : service).some((c) => c.value === sp.hd));
  const ready = tpl && contract;
  const groups = [{ label: "HĐ dịch vụ", type: "service" as const, items: service }, { label: "HĐ lao động", type: "labor" as const, items: labor }].filter((g) => g.items.length > 0);
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong" className="text-accent-foreground underline">Hợp đồng</Link><span className="text-muted-foreground"> / Soạn từ mẫu</span></nav>
      <PageHeader proposed title="Soạn từ mẫu" description="Chỉ dùng mẫu pháp chế đã duyệt. Thông tin có trong hệ thống tự điền và không sửa ở đây. Lưu nháp rồi nhờ người khác duyệt." />
      {ready ? (
        <ComposeWizard templateId={tpl.value} templateLabel={tpl.label} contractType={tpl.contractType} contractId={contract.value} contractLabel={contract.label}
          body={guardPage(() => templateBody(ctx, tpl.value))} fields={guardPage(() => prefillValues(ctx, tpl.value, { type: tpl.contractType, id: contract.value }))} />
      ) : (
        <SectionCard title="1. Chọn mẫu và hợp đồng">
          {templates.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có mẫu đã duyệt cho loại hợp đồng bạn được soạn.</p> : (
            <form action="/hop-dong/soan" className="grid max-w-xl gap-4">
              {mismatch && <p role="alert" className="text-sm text-destructive">Mẫu và hợp đồng phải cùng loại. Chọn lại.</p>}
              <div className="grid gap-1.5">
                <label htmlFor="chon-mau" className="text-sm font-medium">Mẫu</label>
                <select id="chon-mau" name="mau" className={selectClass} defaultValue={sp.mau ?? templates.find((t) => t.contractType === type)?.value ?? ""} required>
                  {templates.map((t) => <option key={t.value} value={t.value}>{t.contractType === "service" ? "HĐ dịch vụ" : "HĐ lao động"} · {t.label}</option>)}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="chon-hd" className="text-sm font-medium">Hợp đồng</label>
                <select id="chon-hd" name="hd" className={selectClass} defaultValue={sp.hd ?? ""} required>
                  <option value="">Chọn hợp đồng</option>
                  {groups.map((g) => <optgroup key={g.type} label={g.label}>{g.items.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</optgroup>)}
                </select>
                <p className="text-[13px] text-muted-foreground">Chưa có hợp đồng? Thêm HĐ dịch vụ ở trang Hợp đồng trước.</p>
              </div>
              <div><Button type="submit">Tiếp tục</Button></div>
            </form>
          )}
        </SectionCard>
      )}
    </div>
  );
}
