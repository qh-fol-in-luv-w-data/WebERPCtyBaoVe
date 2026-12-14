import { redirect } from "next/navigation";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { toNavData, visibleNav } from "@/components/shell/nav-config";
import { Topbar } from "@/components/shell/topbar";
import { can, ROLE_LABEL, scopeKey } from "@/lib/domain/permissions";
import { getViewScope, requireUser } from "@/lib/data/session";
import { employeesInScope, scopeOptions, sitesInScope } from "@/lib/data/scope";
import { getDb } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Bảo vệ chỉ dùng app /m. Gõ URL web thì báo rõ không có quyền; nút ở trang đó đưa về /m (IA-9, spec Đợt 3 §10.2)
  if (user.role === "guard") redirect("/khong-co-quyen");
  const db = getDb();
  const scope = await getViewScope(user);
  const nav = toNavData(visibleNav(user));
  const entities = [
    ...(can(user, "employee.read") ? employeesInScope(db, scope).map((e) => ({ id: e.id, label: e.fullName, hint: e.code, href: `/nhan-su/${e.id}`, group: "Nhân viên" as const })) : []),
    ...(can(user, "site.read") ? sitesInScope(db, scope).map((s) => ({ id: s.id, label: s.name, hint: s.code, href: `/muc-tieu/${s.id}`, group: "Mục tiêu" as const })) : []),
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
        <Topbar nav={nav} entities={entities} actions={actions} userName={user.displayName} roleLabel={ROLE_LABEL[user.role]} />
        <main id="noi-dung" className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
