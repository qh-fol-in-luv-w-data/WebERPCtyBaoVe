import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getTemplate } from "@/lib/data/surveys";
import { SURVEY_QUESTION_LABEL } from "@/lib/domain/survey";
import { TemplateForm } from "./template-form";

export const metadata = { title: "Soạn mẫu khảo sát" };

/** id = "moi" → tạo mẫu mới */
export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const ctx = await getCtx("survey.manage");
  const t = id === "moi" ? null : guardPage(() => getTemplate(ctx, id));
  const back = <Link className="text-sm text-accent-foreground underline" href="/khao-sat/mau">Mẫu khảo sát</Link>;
  if (t && !t.active) {
    return (<>{back}<PageHeader title={t.name} description={`Phiên bản ${t.version}, chỉ để xem.`} />
      <SimpleTable caption="Câu hỏi" columns={["Câu hỏi", "Kiểu trả lời", "Hỏi từng mục tiêu", "Bắt buộc"]} empty="" rows={t.questions.map((q) => ({ key: q.id, cells: [q.content, SURVEY_QUESTION_LABEL[q.questionType], q.perSite ? "Có" : "Không", q.required ? "Có" : "Không"] }))} /></>);
  }
  return (
    <>
      {back}
      <PageHeader title={t ? t.name : "Tạo mẫu khảo sát"} description={t ? `Phiên bản ${t.version}. Cần ít nhất 1 câu Đạt / Không đạt bắt buộc để tính kết quả.` : "Cần ít nhất 1 câu Đạt / Không đạt bắt buộc để tính kết quả."} />
      <TemplateForm key={t ? `${t.id}-${t.questions.map((q) => q.id).join()}` : "moi"} id={t?.id ?? null} name={t?.name ?? ""}
        questions={t?.questions.map(({ questionType, content, perSite, required }) => ({ questionType, content, perSite, required })) ?? [{ questionType: "pass_fail", content: "", perSite: false, required: true }]} />
    </>
  );
}
