"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { completeLesson, startAttempt, submitAttempt } from "@/lib/data/training-learn";
import type { AttemptAnswers } from "@/lib/domain/training-learn-schema";

export async function completeLessonAction(enrollmentId: string, lessonId: string) {
  const res = await withCtx((ctx) => completeLesson(ctx, enrollmentId, lessonId));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function startAttemptAction(enrollmentId: string) {
  const res = await withCtx((ctx) => startAttempt(ctx, enrollmentId));
  if (res.ok) revalidatePath("/m/hoc-tap", "layout");
  return res;
}
/** Không revalidate ở đây: màn kết quả nằm trong QuizForm, làm mới sẽ thay nó bằng trang "chưa bắt đầu" */
export async function submitAttemptAction(attemptId: string, answers: AttemptAnswers) {
  return withCtx((ctx) => submitAttempt(ctx, attemptId, { answers }));
}
