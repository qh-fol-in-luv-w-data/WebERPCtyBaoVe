import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { CONTRACT_PHASE_META, CONTRACT_TYPE_LABEL, TEMPLATE_STATUS_META } from "@/components/contract/contract-status";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCtx } from "@/lib/data/context";
import { ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
import { listTemplates } from "@/lib/data/contract-templates";
import { customerOptions, listContracts, type ContractRow, type ContractTab } from "@/lib/data/contracts";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { AcknowledgeButton, ServiceContractDialog, TemplateDialog } from "./contract-actions";

export const metadata = { title: "Hợp đồng" };

type Tab = ContractTab | "mau";
const link = "font-medium text-accent-foreground hover:underline";

function ContractTable({ rows, showType, q }: { rows: ContractRow[]; showType: boolean; q: string }) {
  return (
    <SimpleTable caption="Danh sách hợp đồng" empty={q ? `Không có hợp đồng nào khớp "${q}".` : "Chưa có hợp đồng."}
      columns={[...(showType ? ["Loại"] : []), "Số HĐ", "Bên kia", "Hiệu lực", "Giá trị", "Trạng thái"]}
      rows={rows.map((r) => ({ key: `${r.type}-${r.id}`, cells: [
        ...(showType ? [CONTRACT_TYPE_LABEL[r.type]] : []),
        <span key="n" className="grid gap-0.5">
          <Link className={`${link} font-mono`} href={r.href}>{r.contractNo}</Link>
          <span className="text-[13px] text-muted-foreground">{r.title}</span>
          {r.match && <span data-testid="dong-khop" className="text-[13px] text-muted-foreground">Trong nội dung: “{r.match}”</span>}
        </span>,
        r.partyName,
        <span key="h" className="whitespace-nowrap tabular-nums">{formatDate(r.effectiveFrom)} – {r.effectiveTo ? formatDate(r.effectiveTo) : "không thời hạn"}</span>,
        <span key="v" className="tabular-nums">{r.valueVnd !== null ? formatVnd(r.valueVnd) : "—"}</span>,
        <span key="s" className="grid gap-0.5"><StatusChip {...CONTRACT_PHASE_META[r.phase]} />{r.phase === "expiring" && r.remindOn && <span className="text-[13px] text-muted-foreground">Nhắc từ {formatDate(r.remindOn)}</span>}</span>,
      ] }))} />
  );
}

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("contract.read");
  ensureContractReminders(ctx);
  const canService = can(ctx.user, "contract.service.read"), canLabor = can(ctx.user, "contract.labor.read");
  if (sp.tab === "lao-dong" && !canLabor) redirect("/khong-co-quyen");
  if (sp.tab === "dich-vu" && !canService) redirect("/khong-co-quyen");
  const allowed: Tab[] = [...(canService ? ["dich-vu" as const] : []), ...(canLabor ? ["lao-dong" as const] : []), "sap-het-han", "mau"];
  const tab: Tab = allowed.includes(sp.tab as Tab) ? (sp.tab as Tab) : allowed[0]!;
  const q = (sp.q ?? "").slice(0, 100);
  const reminders = myReminders(ctx);
  const qs = (t: Tab) => `/hop-dong?tab=${t}${q && t !== "mau" ? `&q=${encodeURIComponent(q)}` : ""}`;
  const labels: Record<Tab, string> = { "dich-vu": "HĐ dịch vụ", "lao-dong": "HĐ lao động", "sap-het-han": "Sắp hết hạn", mau: "Mẫu" };
  const expiringCount = listContracts(ctx, { tab: "sap-het-han" }).length;
  const canComposeOrImport = can(ctx.user, "contract.service.manage") || can(ctx.user, "contract.labor.manage");
  const hasSecondaryPrimary = (tab === "dich-vu" && can(ctx.user, "contract.service.manage")) || (tab === "mau" && can(ctx.user, "contract.template.manage"));
  const actions = (
    <div className="flex flex-wrap gap-2">
      {canComposeOrImport && <Button asChild variant="outline"><Link href="/hop-dong/nhap">Nhập HĐ từ Word</Link></Button>}
      {canComposeOrImport && <Button asChild variant={hasSecondaryPrimary ? "outline" : "default"}><Link href="/hop-dong/soan">Soạn từ mẫu</Link></Button>}
      {tab === "dich-vu" && can(ctx.user, "contract.service.manage") && <ServiceContractDialog customers={customerOptions(ctx)} />}
      {tab === "mau" && can(ctx.user, "contract.template.manage") && <TemplateDialog />}
    </div>
  );
  return (
    <>
      <PageHeader proposed title="Hợp đồng" description="Kho hợp đồng dịch vụ và lao động: văn bản, phụ lục, nhắc hạn. Tìm được trong nội dung văn bản, không cần gõ dấu." actions={actions} />
      {reminders.length > 0 && (
        <SectionCard title={`Nhắc hạn cho bạn (${reminders.length})`} description="Gia hạn hoặc chấm dứt rồi bấm Đã xử lý để tắt nhắc.">
          <ul className="divide-y text-sm" data-testid="nhac-han">
            {reminders.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="min-w-0 flex-1"><Link className={`${link} font-mono`} href={r.href}>{r.contractNo}</Link> · {r.partyName}
                  <span className="block text-[13px] text-muted-foreground">{CONTRACT_TYPE_LABEL[r.contractType]} · hết hạn {r.effectiveTo ? formatDate(r.effectiveTo) : "—"}</span></span>
                <AcknowledgeButton id={r.id} />
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      <LinkTabs label="Nhóm hợp đồng" tabs={allowed.map((t) => ({ href: qs(t), label: labels[t], active: t === tab, count: t === "sap-het-han" ? expiringCount : undefined }))} />
      {tab === "mau" ? <TemplateTable ctx={ctx} /> : (
        <div className="space-y-3">
          <form role="search" action="/hop-dong" className="flex max-w-xl gap-2">
            <input type="hidden" name="tab" value={tab} />
            <label htmlFor="tim-hop-dong" className="sr-only">Tìm hợp đồng</label>
            <Input id="tim-hop-dong" name="q" defaultValue={q} placeholder="Số HĐ, tên bên kia hoặc chữ trong văn bản" maxLength={100} />
            <Button type="submit" variant="outline"><Search aria-hidden className="size-4" />Tìm</Button>
          </form>
          <ContractTable rows={listContracts(ctx, { tab, q })} showType={tab === "sap-het-han"} q={q} />
        </div>
      )}
    </>
  );
}

function TemplateTable({ ctx }: { ctx: Awaited<ReturnType<typeof getCtx>> }) {
  const rows = listTemplates(ctx);
  return (
    <SimpleTable caption="Mẫu hợp đồng" columns={["Mẫu", "Loại", "Phiên bản", "Trạng thái", "Chỗ điền", "Đã dùng"]} empty="Chưa có mẫu."
      rows={rows.map((t) => ({ key: t.id, cells: [
        <span key="n" className="grid"><Link className={link} href={`/hop-dong/mau/${t.id}`}>{t.name}</Link><span className="font-mono text-[13px] text-muted-foreground">{t.code}</span></span>,
        CONTRACT_TYPE_LABEL[t.contractType], `v${t.version}`, <StatusChip key="s" {...TEMPLATE_STATUS_META[t.status]} />, String(t.placeholderCount), String(t.usedCount),
      ] }))} />
  );
}
