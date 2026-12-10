import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listEmployeeRows } from "@/lib/data/employees";
import { can } from "@/lib/domain/permissions";
import { EmployeeTable } from "./employee-table";

export const metadata = { title: "Hồ sơ nhân sự" };

export default async function EmployeesPage() {
  const ctx = await getCtx("employee.read");
  const rows = listEmployeeRows(ctx);
  const canWrite = can(ctx.user, "employee.write");
  return (
    <>
      <PageHeader title="Hồ sơ nhân sự" description="Danh sách nhân viên trong phạm vi đang chọn."
        actions={canWrite ? <Button asChild><Link href="/nhan-su/moi"><Plus aria-hidden className="size-4" />Tạo hồ sơ</Link></Button> : undefined} />
      <EmployeeTable rows={rows} canExport={can(ctx.user, "profile.export")} canWrite={canWrite} />
    </>
  );
}
