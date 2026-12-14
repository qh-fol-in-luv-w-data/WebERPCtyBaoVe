import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { getWeeklyTemplates } from "@/lib/data/weekly-reports";
import { formatDate } from "@/lib/domain/format";
import { TemplateForm } from "./template-form";

export const metadata = { title: "Mẫu báo cáo tuần" };

export default async function WeeklyTemplatePage() {
  const ctx = await getCtx("weekly_report.configure");
  const templates = getWeeklyTemplates(ctx);
  const active = templates.find((t) => t.active)!;
  return (
    <>
      <PageHeader title="Mẫu báo cáo tuần" description={`Đang dùng phiên bản ${active.version}. Lưu mẫu đã có báo cáo sẽ tạo phiên bản mới, báo cáo cũ giữ mẫu cũ.`} />
      <TemplateForm key={`${active.id}-${active.items.map((i) => i.id).join()}`} name={active.name} items={active.items.map(({ itemType, content, required }) => ({ itemType, content, required }))} />
      <SectionCard id="phien-ban" title="Các phiên bản">
        <SimpleTable caption="Các phiên bản mẫu" columns={["Phiên bản", "Tên", "Số mục", "Ngày tạo", "Trạng thái"]} empty="" rows={templates.map((t) => ({ key: t.id, cells: [String(t.version), t.name, String(t.items.length), formatDate(t.createdAt), t.active ? "Đang dùng" : "Ngưng dùng"] }))} />
      </SectionCard>
    </>
  );
}
