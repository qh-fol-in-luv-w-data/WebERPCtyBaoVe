import { LinkTabs } from "@/components/patterns/link-tabs";
import type { CourseCategory, LessonType, QuizType, TrainingTarget } from "@/lib/domain/types";

export function TrainingTabs({ active }: { active: "lo-trinh" | "khoa-hoc" | "hoc-vien" }) {
  return <LinkTabs label="Đào tạo" tabs={[
    { href: "/dao-tao", label: "Lộ trình", active: active === "lo-trinh" }, { href: "/dao-tao/khoa-hoc", label: "Khóa học", active: active === "khoa-hoc" }, { href: "/dao-tao/hoc-vien", label: "Học viên", active: active === "hoc-vien" },
  ]} />;
}
export const CATEGORY_LABEL: Record<CourseCategory, string> = { company: "Giới thiệu công ty", culture: "Văn hóa", discipline: "Kỷ luật", professional: "Nghiệp vụ" };
export const TARGET_LABEL: Record<TrainingTarget, string> = { new_hire: "Nhân viên mới", periodic: "Huấn luyện định kỳ", commander: "Chỉ huy" };
export const LESSON_LABEL: Record<LessonType, string> = { text: "Bài đọc", pdf: "Tài liệu PDF", video: "Video", image: "Hình ảnh" };
export const QUIZ_TYPE_LABEL: Record<QuizType, string> = { test: "Trắc nghiệm", checklist: "Checklist" };
export const asOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
export const YES_NO = [{ value: "co", label: "Có" }, { value: "khong", label: "Không" }];
