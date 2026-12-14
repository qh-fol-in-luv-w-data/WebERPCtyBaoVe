import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listTemplates } from "@/lib/data/surveys";
import { formatDate } from "@/lib/domain/format";
import { SurveyTabs } from "../survey-tabs";

export const metadata = { title: "Mẫu khảo sát" };

export default async function TemplatesPage() {
  const ctx = await getCtx("survey.manage");
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description="Sửa mẫu đã gửi sẽ tạo phiên bản mới. Phản hồi cũ giữ câu hỏi cũ." actions={<Button asChild><Link href="/khao-sat/mau/moi">Tạo mẫu</Link></Button>} />
      <SurveyTabs active="mau" manage />
      <SimpleTable caption="Mẫu khảo sát" columns={["Mẫu", "Phiên bản", "Số câu hỏi", "Ngày tạo", "Trạng thái"]} empty="Chưa có mẫu nào." rows={listTemplates(ctx).map((t) => ({ key: t.id, cells: [
        <Link key="n" className="font-medium text-accent-foreground hover:underline" href={`/khao-sat/mau/${t.id}`}>{t.name}</Link>, <span key="v" className="tabular">{t.version}</span>, <span key="q" className="tabular">{t.questions.length}</span>, formatDate(t.createdAt), t.active ? "Đang dùng" : "Phiên bản cũ",
      ] }))} />
    </>
  );
}
