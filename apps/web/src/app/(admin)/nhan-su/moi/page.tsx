import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { inScope } from "@/lib/domain/permissions";
import { EmployeeCreateForm } from "./employee-create-form";

export const metadata = { title: "Tạo hồ sơ nhân sự" };

export default async function CreateEmployeePage() {
  const ctx = await getCtx("employee.write");
  const branches = ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
  return (
    <div className="space-y-6">
      <PageHeader title="Tạo hồ sơ nhân sự" description="Nhập theo thứ tự sơ yếu lý lịch. Trường có dấu * là bắt buộc." />
      <EmployeeCreateForm branches={branches} />
    </div>
  );
}
