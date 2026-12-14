import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listLearners } from "@/lib/data/training-admin";
import { LearnerTable } from "../tables";
import { TrainingTabs } from "../training-tabs";

export const metadata = { title: "Học viên" };

export default async function LearnersPage() {
  const ctx = await getCtx("training.read");
  const rows = listLearners(ctx, {});
  const n = (f: (r: (typeof rows)[number]) => boolean) => String(rows.filter(f).length);
  const overdue = rows.filter((r) => r.overdue).length;
  return (
    <>
      <PageHeader title="Đào tạo" description="Tiến độ và kết quả học của nhân viên trong phạm vi đang xem." />
      <TrainingTabs active="hoc-vien" />
      <KpiStrip label="Tình hình học" items={[
        { id: "dang-hoc", label: "Đang học", value: n((r) => r.status === "assigned" || r.status === "in_progress"), primary: true }, { id: "qua-han", label: "Quá hạn", value: String(overdue), tone: "missed", alert: overdue > 0 },
        { id: "dat", label: "Đạt", value: n((r) => r.status === "passed") }, { id: "chua-dat", label: "Chưa đạt", value: n((r) => r.status === "failed") },
      ]} />
      <LearnerTable rows={rows} courses={[...new Set(rows.map((r) => r.courseName))]} />
    </>
  );
}
