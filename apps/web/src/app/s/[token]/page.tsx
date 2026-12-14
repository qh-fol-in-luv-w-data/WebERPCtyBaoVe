import { notFound } from "next/navigation";
import { answeredMessage, getPublicSurvey } from "@/lib/data/surveys";
import { getCompany } from "@/lib/data/settings";
import { getNow } from "@/lib/mock/store";
import { formatDateTime } from "@/lib/domain/format";
import { ensureDbReady } from "@/lib/server/pg-store";
import { SurveyForm } from "./survey-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Đánh giá dịch vụ bảo vệ" };

export default async function PublicSurveyPage({ params }: { params: Promise<{ token: string }> }) {
  const db = await ensureDbReady();
  const company = getCompany(db);
  const { token } = await params;
  const s = getPublicSurvey(db, token, getNow());
  if (!s) notFound();
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">{company.name}</p>
        <h1 className="text-title">{s.state === "open" ? "Đánh giá dịch vụ bảo vệ" : "Cảm ơn Quý khách"}</h1>
        <p className="text-sm text-muted-foreground">{s.projectName}{s.state === "open" && ` · ${s.period}`}</p>
      </header>
      {s.state === "answered" ? <p>{answeredMessage(s.submittedAt)} Cần bổ sung ý kiến, gọi {company.hotline}.</p> : (<>
        <p>Kính gửi {s.contactName}. Khảo sát mất khoảng 2 phút, trả lời trước {formatDateTime(s.expiresAt)}.</p>
        <SurveyForm token={token} questions={s.questions} sites={s.sites} />
      </>)}
    </div>
  );
}
