import { redirect } from "next/navigation";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getAttempt } from "@/lib/data/training-learn";
import { QuizForm } from "./quiz-form";

export const metadata = { title: "Bài kiểm tra" };

export default async function QuizPage({ params }: { params: Promise<{ enrollmentId: string }> }) {
  const enrollmentId = decodeURIComponent((await params).enrollmentId);
  const ctx = await getCtx("training.learn");
  const paper = guardPage(() => getAttempt(ctx, enrollmentId));
  if (!paper) redirect(`/m/hoc-tap/${enrollmentId}`);
  return <QuizForm enrollmentId={enrollmentId} paper={paper} secondsLeft={paper.deadline === null ? null : Math.max(0, Math.floor((Date.parse(paper.deadline) - ctx.now.getTime()) / 1000))} />;
}
