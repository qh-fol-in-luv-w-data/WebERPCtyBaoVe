import { redirect } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { MobileAdminNav } from "@/components/shell/mobile-admin-nav";
import { toNavData, visibleNav } from "@/components/shell/nav-config";
import { Topbar } from "@/components/shell/topbar";
import { can, inScope, ROLE_LABEL, scopeKey } from "@/lib/domain/permissions";
import { getViewScope, requireUser } from "@/lib/data/session";
import { customerTarget, employeesInScope, employeeTarget, scopeOptions, sitesInScope } from "@/lib/data/scope";
import { ensureDbReady } from "@/lib/server/pg-store";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Bảo vệ chỉ dùng app /m. Gõ URL web thì báo rõ không có quyền; nút ở trang đó đưa về /m (IA-9, spec Đợt 3 §10.2)
  if (user.role === "guard") redirect("/khong-co-quyen");
  const db = await ensureDbReady();
  const scope = await getViewScope(user);
  const nav = toNavData(visibleNav(user));
  const entities = [
    ...(can(user, "employee.read") ? employeesInScope(db, scope).map((e) => ({ id: e.id, label: e.fullName, hint: e.code, href: `/nhan-su/${e.id}`, group: "Nhân viên" as const })) : []),
    ...(can(user, "site.read") ? sitesInScope(db, scope).map((s) => ({ id: s.id, label: s.name, hint: s.code, href: `/muc-tieu/${s.id}`, group: "Mục tiêu" as const })) : []),
    ...(can(user, "site.read") ? db.customers.filter((c) => inScope(scope, customerTarget(db, c.id))).map((c) => ({ id: c.id, label: c.name, hint: c.code, href: `/khach-hang/${c.id}`, group: "Khách hàng" as const })) : []),
    ...(can(user, "contract.service.read") ? db.serviceContracts.filter((c) => inScope(scope, customerTarget(db, c.customerId))).map((c) => ({
      id: `svc-${c.id}`, label: `${c.contractNo} · ${c.title}`, hint: db.customers.find((k) => k.id === c.customerId)?.name ?? "", href: `/hop-dong/dich-vu/${c.id}`, group: "Hợp đồng" as const,
    })) : []),
    ...(can(user, "contract.labor.read") ? db.laborContracts.filter((c) => inScope(scope, employeeTarget(db, c.employeeId))).map((c) => {
      const e = db.employees.find((x) => x.id === c.employeeId);
      return { id: `lab-${c.id}`, label: c.contractNo, hint: e ? `${e.code} · ${e.fullName}` : "", href: `/hop-dong/lao-dong/${c.id}`, group: "Hợp đồng" as const };
    }) : []),
  ];
  const actions = [
    ...(can(user, "employee.write") ? [{ label: "Tạo hồ sơ nhân sự", href: "/nhan-su/moi" }] : []),
    ...(can(user, "profile.export") ? [{ label: "Xuất lý lịch", href: "/nhan-su/ly-lich" }] : []),
  ];
  return (
    <SidebarProvider>
      <AppSidebar groups={nav} scopeOptions={scopeOptions(db, user)} scopeValue={scopeKey(scope)} />
      {/* min-w-0: bảng rộng cuộn trong khung của nó, không đẩy cả trang rộng ra khi thanh bên đang mở */}
      <SidebarInset className="min-w-0">
        <Topbar nav={nav} entities={entities} actions={actions} userName={user.displayName} roleLabel={ROLE_LABEL[user.role]} canMobile={can(user, "patrol.submit") && user.scope.type === "site"} />
        <main id="noi-dung" className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 p-4 pb-20 md:p-6 md:pb-6">{children}</main>
        <MobileAdminNav nav={nav} />
      </SidebarInset>
    </SidebarProvider>
  );
}
