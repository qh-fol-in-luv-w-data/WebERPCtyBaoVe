import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listEmployeeRows } from "@/lib/data/employees";
import { guardPage } from "@/lib/data/page-guard";
import { buildProfileSheets, exportTargets } from "@/lib/data/profiles";
import { can } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import { EmployeeTable } from "../employee-table";
import { ProfilePreview } from "./profile-preview";
import { getCompany } from "@/lib/data/settings";

export const metadata = { title: "Xuất lý lịch" };

export default async function ProfileExportPage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids } = await searchParams;
  const ctx = await getCtx("profile.export");
  const list = (ids ?? "").split(",").filter(Boolean);
  if (list.length === 0) {
    return (
      <>
        <PageHeader title="Xuất lý lịch" description="Chọn nhân viên trong bảng rồi bấm Xuất lý lịch." />
        <EmployeeTable rows={listEmployeeRows(ctx)} canExport canWrite={can(ctx.user, "employee.write")} />
      </>
    );
  }
  const sheets = guardPage(() => buildProfileSheets(ctx, list));
  return (
    <>
      <div className="no-print"><PageHeader title={`Xuất lý lịch (${sheets.length} người)`} description="Xem trước phiếu, chọn khách hàng nhận và nhóm thông tin, rồi ghi nhận và in." /></div>
      <ProfilePreview sheets={sheets} targets={exportTargets(ctx)} preparedBy={ctx.user.displayName} today={toVnDate(ctx.now)} companyName={getCompany(ctx.db).name} />
    </>
  );
}
