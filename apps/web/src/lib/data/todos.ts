import { formatDate } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { addDays, diffDays, toVnDate } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import { WEEKLY_DUE_HOUR, weekLabel } from "@/lib/domain/weekly-report";
import { guardSiteId } from "./guard";
import type { Ctx } from "./types";
import { owedWeeks } from "./weekly-due";

/** tone: overdue = quá hạn · due = hạn trong 2 ngày · normal. due chỉ để sắp xếp */
export interface Todo { id: ID; kind: "weekly_report" | "lesson"; title: string; detail: string; href: string; tone: "overdue" | "due" | "normal"; due: ISODate }

const RANK: Record<Todo["tone"], number> = { overdue: 0, due: 1, normal: 2 };

/** "Việc cần làm" của màn Hôm nay trên app */
export function guardTodos(ctx: Ctx): Todo[] {
  const siteId = guardSiteId(ctx);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const todos: Todo[] = [];
  if (can(ctx.user, "weekly_report.submit")) {
    for (const { weekStart: w, state, report } of owedWeeks(db, siteId, ctx.now)) {
      const href = `/m/bao-cao-tuan/${w}`;
      if (state === "returned") {
        todos.push({ id: `tuan-${w}`, kind: "weekly_report", title: `Sửa báo cáo tuần ${weekLabel(w)}`, detail: `Quản lý trả lại: ${report?.reviewNote ?? ""}`, href, tone: "due", due: toVnDate(new Date(report!.returnedAt!)) });
        continue;
      }
      const dueDate = addDays(w, 7);
      const due = `${WEEKLY_DUE_HOUR} ${formatDate(dueDate)}`;
      todos.push({
        id: `tuan-${w}`, kind: "weekly_report", title: `Nộp báo cáo tuần ${weekLabel(w)}`, detail: state === "overdue" ? `Quá hạn từ ${due}` : `Hạn ${due}`,
        href, tone: state === "overdue" ? "overdue" : diffDays(today, dueDate) <= 2 ? "due" : "normal", due: dueDate,
      });
    }
  }
  if (can(ctx.user, "training.learn")) {
    for (const e of db.enrollments) {
      if (e.employeeId !== ctx.user.employeeId || (e.status !== "assigned" && e.status !== "in_progress")) continue;
      const course = db.trainingCourses.find((c) => c.id === e.courseId);
      if (!course || course.status !== "published") continue;
      const late = e.dueDate !== null && e.dueDate < today;
      todos.push({
        id: e.id, kind: "lesson", title: `Học: ${course.name}`, detail: !e.dueDate ? "Không có hạn" : late ? `Quá hạn từ ${formatDate(e.dueDate)}` : `Hạn ${formatDate(e.dueDate)}`,
        href: `/m/hoc-tap/${e.id}`, tone: late ? "overdue" : e.dueDate && diffDays(today, e.dueDate) <= 2 ? "due" : "normal", due: e.dueDate ?? "9999-12-31",
      });
    }
  }
  return todos.sort((a, b) => RANK[a.tone] - RANK[b.tone] || a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}
