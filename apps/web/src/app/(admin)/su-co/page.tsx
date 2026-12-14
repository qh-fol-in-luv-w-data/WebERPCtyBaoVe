import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionBoard } from "@/components/incidents/action-board";
import { ActionTable } from "@/components/incidents/action-table";
import { IncidentTable } from "@/components/incidents/incident-table";
import { FormDialog } from "@/components/patterns/form-dialog";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { createManualActionItemAction } from "@/app/actions/action-items";
import { listActionItems } from "@/lib/data/action-items";
import { getCtx } from "@/lib/data/context";
import { listIncidents } from "@/lib/data/incidents";
import { siteTarget, sitesInScope } from "@/lib/data/scope";
import { isActive } from "@/lib/domain/action-item";
import { ROLE_LABEL, can, inScope } from "@/lib/domain/permissions";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";

export const metadata = { title: "Sự cố & việc cần xử lý" };

type Params = Promise<{ muc?: string; kieu?: string; ma?: string }>;

export default async function IncidentsPage({ searchParams }: { searchParams: Params }) {
  const { muc, kieu, ma } = await searchParams;
  const ctx = await getCtx("incident.read");
  if (ma) redirect(`/su-co/${encodeURIComponent(ma)}`); // link cũ từ chi tiết ô tuần tra
  const work = muc === "viec";
  const table = kieu === "bang";
  const incidents = listIncidents(ctx);
  const items = listActionItems(ctx);
  const active = items.filter(isActive);
  const manage = can(ctx.user, "action.manage");
  const assignees = ctx.db.users
    .filter((u) => u.status === "active" && ["admin", "branch_manager", "site_commander"].includes(u.role)
      && (ctx.user.scope.type === "company" || u.role === "admin"
        || (u.scope.type === "branch" && ctx.user.scope.type === "branch" && u.scope.branchId === ctx.user.scope.branchId)
        || (u.scope.type === "site" && Boolean(u.scope.siteId) && inScope(ctx.user.scope, siteTarget(ctx.db, u.scope.siteId!)))))
    .map((u) => ({ value: u.id, label: `${u.displayName} (${ROLE_LABEL[u.role]})` }));
  const addItem = manage && (
    <FormDialog title="Thêm việc cần xử lý" description="Việc không gắn với sự cố, báo cáo tuần hay khảo sát." trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm việc</Button>}>
      <SchemaForm schemaKey="manualActionItem" submitLabel="Giao việc" successMessage="Đã giao việc" action={createManualActionItemAction}
        defaults={{ siteId: "", title: "", description: "", assigneeUserId: "", dueDate: addDays(toVnDate(ctx.now), 3) }}
        fields={[
          { name: "siteId", label: "Mục tiêu", type: "select", required: true, span: 6, options: sitesInScope(ctx.db, ctx.user.scope).map((s) => ({ value: s.id, label: s.name })) },
          { name: "title", label: "Nội dung việc", type: "text", required: true, span: 6 },
          { name: "description", label: "Mô tả", type: "textarea" },
          { name: "assigneeUserId", label: "Người xử lý", type: "select", required: true, options: assignees, hint: "Chỉ huy mục tiêu, quản lý chi nhánh hoặc quản trị." },
          { name: "dueDate", label: "Hạn xử lý", type: "date", required: true },
        ]} />
    </FormDialog>
  );
  return (
    <>
      <PageHeader title="Sự cố & việc cần xử lý" description="Sự cố tại mục tiêu và các việc khắc phục trong phạm vi đang chọn."
        actions={<>{addItem}{can(ctx.user, "incident.write") && <Button asChild><Link href="/su-co/moi"><Plus aria-hidden className="size-4" />Báo sự cố</Link></Button>}</>} />
      <KpiStrip label="Tình hình xử lý" items={[
        { id: "su-co-mo", label: "Sự cố chưa đóng", value: String(incidents.filter((i) => i.status !== "resolved").length), primary: true },
        { id: "su-co-cao", label: "Mức cao chưa đóng", value: String(incidents.filter((i) => i.status !== "resolved" && i.severity === "high").length) },
        { id: "viec-mo", label: "Việc chưa xong", value: String(active.length), href: "/su-co?muc=viec" },
        { id: "viec-qua-han", label: "Việc quá hạn", value: String(active.filter((i) => i.overdue).length), tone: "missed", alert: active.some((i) => i.overdue), href: "/su-co?muc=viec" },
      ]} />
      <div className="mt-6">
        <LinkTabs label="Sự cố và việc" tabs={[{ href: "/su-co", label: "Sự cố", active: !work, count: incidents.length }, { href: "/su-co?muc=viec", label: "Việc cần xử lý", active: work, count: active.length }]} />
        {!work && <IncidentTable rows={incidents} />}
        {work && (
          <div className="space-y-3">
            <div className="flex gap-2" role="group" aria-label="Kiểu xem">
              <Button asChild size="sm" variant={table ? "ghost" : "outline"}><Link href="/su-co?muc=viec" aria-current={table ? undefined : "true"}>Board</Link></Button>
              <Button asChild size="sm" variant={table ? "outline" : "ghost"}><Link href="/su-co?muc=viec&kieu=bang" aria-current={table ? "true" : undefined}>Bảng</Link></Button>
            </div>
            {table ? <ActionTable rows={items} /> : <ActionBoard items={items} now={toIsoVn(ctx.now)} />}
          </div>
        )}
      </div>
    </>
  );
}
