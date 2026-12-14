import type { CourseEnrollment, CourseResult, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Các phiên bản của một khóa là một khóa với người học (Q15) */
export const courseFamily = (db: Db, courseId: ID): ID => db.trainingCourses.find((c) => c.id === courseId)?.familyId ?? courseId;

/** Lượt học đại diện của một người cho một khóa: lượt đạt mới nhất, chưa đạt lần nào thì lượt giao mới nhất */
export function representative(enrollments: CourseEnrollment[]): CourseEnrollment | undefined {
  const latest = (list: CourseEnrollment[], key: (e: CourseEnrollment) => string) => [...list].sort((a, b) => key(b).localeCompare(key(a)) || b.id.localeCompare(a.id))[0];
  return latest(enrollments.filter((e) => e.passed), (e) => e.completedAt ?? "") ?? latest(enrollments, (e) => e.assignedAt);
}

/**
 * Một nguồn kết quả đào tạo cho hồ sơ, lý lịch và sổ lao động (Q14). Mỗi khóa một dòng dù người đó học nhiều phiên bản;
 * tên và điểm là của phiên bản đã học (Q15). Hàm nội bộ: nơi gọi đã kiểm quyền và phạm vi.
 */
export function courseResultsOf(db: Db, employeeId: ID): CourseResult[] {
  const byFamily = new Map<ID, CourseEnrollment[]>();
  for (const e of db.enrollments) if (e.employeeId === employeeId) { const k = courseFamily(db, e.courseId); byFamily.set(k, [...(byFamily.get(k) ?? []), e]); }
  return [...byFamily.values()].map((list) => {
    const e = representative(list)!;
    const course = db.trainingCourses.find((c) => c.id === e.courseId);
    const name = course ? course.name + (course.version > 1 ? ` (phiên bản ${course.version})` : "") : "Khóa học đã xóa";
    return { id: e.id, employeeId, courseCode: course?.code ?? "", courseName: name, completedAt: e.completedAt, bestScore: e.bestScore, passed: e.passed };
  });
}
