import type { CourseResult, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Một nguồn kết quả đào tạo cho hồ sơ, lý lịch và sổ lao động (Q14). Hàm nội bộ: nơi gọi đã kiểm quyền và phạm vi. */
export function courseResultsOf(db: Db, employeeId: ID): CourseResult[] {
  return db.enrollments.filter((e) => e.employeeId === employeeId).map((e) => {
    const course = db.trainingCourses.find((c) => c.id === e.courseId);
    return { id: e.id, employeeId, courseCode: course?.code ?? "", courseName: course?.name ?? "Khóa học đã xóa", completedAt: e.completedAt, bestScore: e.bestScore, passed: e.passed };
  });
}
