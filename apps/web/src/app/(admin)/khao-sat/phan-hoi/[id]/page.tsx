import Link from "next/link";
import { ActionItemList } from "@/components/patterns/action-item-list";
import { PASS_META } from "@/components/patterns/business-status";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getResponse } from "@/lib/data/surveys";
import { formatDateTime } from "@/lib/domain/format";

export const metadata = { title: "Phản hồi khảo sát" };

const wrap = (t: string) => <span className="block min-w-[16rem] whitespace-normal">{t}</span>;

export default async function ResponsePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("survey.read");
  const d = guardPage(() => getResponse(ctx, decodeURIComponent(id)));
  const failed = d.answers.filter((a) => a.pass === false);
  const header = <RecordHeader title={`Phản hồi khảo sát: ${d.projectName}`} subtitle={<>{d.canOpenCustomer ? <Link className="text-accent-foreground underline" href={`/khach-hang/${d.customerId}`}>{d.customerName}</Link> : d.customerName} · {d.periodLabel}</>} chips={<StatusChip {...PASS_META[d.pass ? "pass" : "fail"]} />}
    stats={[{ id: "nguoi", label: "Người trả lời", value: d.contactName }, { id: "luc", label: "Trả lời lúc", value: formatDateTime(d.submittedAt) }, { id: "khong-dat", label: "Câu không đạt", value: String(failed.length), tone: failed.length > 0 ? "danger" : "default", href: failed.length > 0 ? "#viec" : undefined }]} />;
  const content = (<>
    <SectionCard id="tra-loi" title="Câu trả lời" description={d.hiddenAnswers > 0 ? `Không hiện ${d.hiddenAnswers} câu của mục tiêu ngoài phạm vi của bạn.` : undefined}><SimpleTable caption="Câu trả lời" columns={["Câu hỏi", "Mục tiêu", "Trả lời", "Vấn đề"]} empty="Không có câu trả lời." rows={d.answers.map((a) => ({ key: a.id, cells: [
      wrap(a.question), a.siteName ?? "Toàn dự án", a.pass !== null ? <StatusChip key="p" {...PASS_META[a.pass ? "pass" : "fail"]} /> : a.rating !== null ? `${a.rating}/5` : a.comment ? wrap(a.comment) : "—", a.questionType !== "text" && a.comment ? wrap(a.comment) : "—",
    ] }))} /></SectionCard>
    <SectionCard id="y-kien" title="Ý kiến chung"><p className="text-sm whitespace-pre-line">{d.generalComment || "Không có ý kiến."}</p></SectionCard>
    <SectionCard id="viec" title="Việc khắc phục" description="Tạo tự động từ các câu Không đạt."><ActionItemList items={d.items} empty="Không có việc khắc phục." showSite /></SectionCard>
  </>);
  return <RecordLayout header={header} tabs={[{ value: "phan-hoi", label: "Phản hồi", content }]} activity={d.activity} users={d.userNames} />;
}
