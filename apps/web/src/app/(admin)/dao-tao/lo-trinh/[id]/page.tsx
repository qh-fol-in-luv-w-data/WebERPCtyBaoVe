import Link from "next/link";
import { COURSE_STATUS_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPath, learnerOptions } from "@/lib/data/training-admin";
import { addDays, toVnDate } from "@/lib/domain/time";
import { addPathCourseAction, assignPathAction } from "../../actions";
import { AssignDialog } from "../../assign-dialog";
import { PathProgressTable } from "../../tables";
import { TARGET_LABEL, YES_NO } from "../../training-tabs";

export const metadata = { title: "Chi tiết lộ trình" };

export default async function PathPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("training.read");
  const p = guardPage(() => getPath(ctx, decodeURIComponent(id)));
  const header = <RecordHeader title={p.name} subtitle={<>{TARGET_LABEL[p.target]}{p.description && <> · {p.description}</>}</>}
    actions={p.canManage ? <AssignDialog title={`Giao lộ trình ${p.name}`} label="Giao lộ trình" options={learnerOptions(ctx)} defaultDue={addDays(toVnDate(ctx.now), 30)} action={assignPathAction.bind(null, p.id)} /> : undefined} />;
  const content = (
    <SectionCard id="khoa-trong-lo-trinh" title="Khóa học trong lộ trình" action={p.canManage && p.courseOptions.length > 0 ? (
      <FormDialog title="Thêm khóa học" trigger={<Button size="sm" variant="outline">Thêm khóa học</Button>}>
        <SchemaForm schemaKey="pathCourse" submitLabel="Thêm" successMessage="Đã thêm khóa học" defaults={{ courseId: "", required: "co" }} action={addPathCourseAction.bind(null, p.id)}
          fields={[{ name: "courseId", label: "Khóa học", type: "select", required: true, options: p.courseOptions }, { name: "required", label: "Bắt buộc học", type: "select", required: true, options: YES_NO }]} />
      </FormDialog>
    ) : undefined}>
      <SimpleTable caption="Khóa học trong lộ trình" columns={["Thứ tự", "Mã", "Khóa học", "Bắt buộc", "Trạng thái"]} empty="Lộ trình chưa có khóa học." rows={p.courses.map((c) => ({ key: c.courseId, cells: [
        <span key="s" className="tabular">{c.seq}</span>, <span key="m" className="font-mono text-xs">{c.code}</span>, <Link key="t" className="font-medium text-accent-foreground hover:underline" href={`/dao-tao/khoa-hoc/${c.courseId}`}>{c.name}</Link>, c.required ? "Có" : "Không", <StatusChip key="x" {...COURSE_STATUS_META[c.status]} />,
      ] }))} />
    </SectionCard>
  );
  return <RecordLayout header={header} tabs={[{ value: "khoa-hoc", label: "Khóa học", content }, { value: "tien-do", label: "Tiến độ học viên", content: <PathProgressTable rows={p.progress} /> }]} activity={p.activity} users={p.userNames} />;
}
