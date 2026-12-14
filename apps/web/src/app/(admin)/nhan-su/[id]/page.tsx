import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RecordLayout } from "@/components/patterns/record-layout";
import { getCtx } from "@/lib/data/context";
import { getEmployeeDetail } from "@/lib/data/employees";
import { guardPage } from "@/lib/data/page-guard";
import { can, inScope } from "@/lib/domain/permissions";
import { recentShiftsOf } from "@/lib/data/attendance";
import { ShiftSection } from "@/components/employee/shift-section";
import { toVnDate } from "@/lib/domain/time";
import { EmployeeHeader } from "./employee-header";
import { PayRateSection } from "@/components/employee/pay-rate-section";
import { ratesForEmployee } from "@/lib/data/payroll-config";
import { LaborContractSection } from "@/components/employee/labor-contract-section";
import { laborContractsOf } from "@/lib/data/contracts";
import { ComplianceTab, ConductTab, ContractTab, PersonalTab, TrainingTab, WorkTab } from "./tabs";

export const metadata: Metadata = { title: "Hồ sơ nhân viên" };

export default async function EmployeeDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ctx = await getCtx("employee.read");
  const d = guardPage(() => getEmployeeDetail(ctx, id));
  if (sp.tab === "hop-dong-luong" && !d.can.sensitive) redirect("/khong-co-quyen");
  const branches = ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
  const sites = [...new Map(d.history.map((h) => [h.siteId, { value: h.siteId, label: h.siteName }])).values()];
  const shifts = can(ctx.user, "attendance.read") ? recentShiftsOf(ctx, d.employee.id) : null;
  const shiftSection = <ShiftSection employeeId={d.employee.id} data={shifts} period={toVnDate(ctx.now).slice(0, 7)} />;
  const payRateSection = d.can.sensitive ? <PayRateSection data={can(ctx.user, "payroll.read") ? ratesForEmployee(ctx, d.employee.id) : null} /> : null;
  const laborSection = d.can.sensitive ? <LaborContractSection data={laborContractsOf(ctx, d.employee.id)} /> : null;
  const tabs = [
    { value: "cong-tac", label: "Công tác", content: <WorkTab d={d} branches={branches} shiftSection={shiftSection} /> },
    { value: "ca-nhan", label: "Cá nhân", content: <PersonalTab d={d} /> },
    { value: "dao-tao", label: "Đào tạo & chứng chỉ", content: <TrainingTab d={d} /> },
    { value: "khen-thuong-ky-luat", label: "Khen thưởng & kỷ luật", content: <ConductTab d={d} sites={sites} /> },
    ...(d.can.sensitive ? [{ value: "hop-dong-luong", label: "Hợp đồng & lương", content: <ContractTab d={d} laborSection={laborSection} payRateSection={payRateSection} /> }] : []),
    { value: "ho-so-tuan-thu", label: "Hồ sơ & tuân thủ", content: <ComplianceTab d={d} /> },
  ];
  return <RecordLayout header={<EmployeeHeader d={d} />} tabs={tabs} activity={d.activity} users={d.userNames} />;
}
