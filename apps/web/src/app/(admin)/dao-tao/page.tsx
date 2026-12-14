import Link from "next/link";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { SimpleTable } from "@/components/patterns/simple-table";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listPaths } from "@/lib/data/training-admin";
import { can } from "@/lib/domain/permissions";
import { createPathAction } from "./actions";
import { asOptions, TARGET_LABEL, TrainingTabs } from "./training-tabs";

export const metadata = { title: "Lộ trình đào tạo" };

export default async function PathsPage() {
  const ctx = await getCtx("training.read");
  const rows = listPaths(ctx);
  return (
    <>
      <PageHeader title="Đào tạo" description="Lộ trình gồm các khóa học theo thứ tự cho từng nhóm nhân viên." actions={can(ctx.user, "training.manage") ? (
        <FormDialog title="Tạo lộ trình" trigger={<Button>Tạo lộ trình</Button>}>
          <SchemaForm schemaKey="trainingPath" submitLabel="Tạo lộ trình" successMessage="Đã tạo lộ trình" defaults={{ name: "", target: "", description: "" }} action={createPathAction}
            fields={[{ name: "name", label: "Tên lộ trình", type: "text", required: true, span: 6 }, { name: "target", label: "Đối tượng", type: "select", required: true, options: asOptions(TARGET_LABEL) }, { name: "description", label: "Mô tả", type: "textarea" }]} />
        </FormDialog>
      ) : undefined} />
      <TrainingTabs active="lo-trinh" />
      <SimpleTable caption="Danh sách lộ trình" columns={["Lộ trình", "Đối tượng", "Số khóa", "Học viên"]} empty="Chưa có lộ trình nào." rows={rows.map((p) => ({ key: p.id, cells: [
        <Link key="t" className="font-medium text-accent-foreground hover:underline" href={`/dao-tao/lo-trinh/${p.id}`}>{p.name}</Link>, TARGET_LABEL[p.target], <span key="c" className="tabular">{p.courses}</span>, <span key="l" className="tabular">{p.learners}</span>,
      ] }))} />
    </>
  );
}
