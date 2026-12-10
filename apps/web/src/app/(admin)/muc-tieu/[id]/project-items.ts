import { formatDate } from "@/lib/domain/format";
import type { Project } from "@/lib/domain/types";

/** Mục tiêu chưa có dự án hiệu lực được data layer trả Project giả có id rỗng. */
export const hasActiveProject = (p: Pick<Project, "id">) => p.id !== "";

export function projectItems(p: Project): { label: string; value: string }[] {
  if (!hasActiveProject(p)) return [{ label: "Dự án", value: "Chưa có dự án hiệu lực" }];
  return [
    { label: "Dự án", value: p.name },
    { label: "Loại dịch vụ", value: p.serviceType },
    { label: "Thời gian", value: `${formatDate(p.startDate)} – ${p.endDate ? formatDate(p.endDate) : "không thời hạn"}` },
  ];
}
