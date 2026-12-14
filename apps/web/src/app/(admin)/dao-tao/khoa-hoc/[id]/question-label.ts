import type { QuestionType } from "@/lib/domain/types";

/** Dùng ở cả server component và form client nên không đặt trong file "use client" */
export const QUESTION_LABEL: Record<QuestionType, string> = { single: "Một đáp án", multi: "Nhiều đáp án", true_false: "Đúng / Sai", checklist: "Checklist" };
