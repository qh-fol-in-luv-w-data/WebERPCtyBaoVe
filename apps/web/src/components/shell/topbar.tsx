"use client";
import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CommandMenu, type CommandAction, type CommandEntity } from "./command-menu";
import { findNav, type NavGroupData } from "./nav-config";
import { UserMenu } from "./user-menu";

export function Topbar(props: { nav: NavGroupData[]; entities: CommandEntity[]; actions: CommandAction[]; userName: string; roleLabel: string; canMobile?: boolean }) {
  const pathname = usePathname();
  const current = findNav(pathname);
  const parent = current ? props.nav.find((g) => g.label && g.items.some((i) => i.href === current.href))?.label : null;
  return (
    <header className="@container sticky top-0 z-20 flex h-[52px] items-center gap-2 border-b bg-background px-3 pt-[env(safe-area-inset-top)]">
      <SidebarTrigger aria-label="Thu gọn/mở thanh bên" className="size-10 shrink-0 @4xl:size-7" />
      {current && <span className="truncate text-sm font-semibold sm:hidden">{current.title}</span>}
      <Breadcrumb className="min-w-0 hidden sm:block">
        <BreadcrumbList className="flex-nowrap">
          {parent && (
            <>
              <BreadcrumbItem className="text-muted-foreground">{parent}</BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          {/* Trang không nằm trong menu (vd Vai trò) không có tên ở đây: bỏ hẳn, không để link rỗng */}
          {current && <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="truncate">{current.title}</BreadcrumbPage></BreadcrumbItem>}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
        <CommandMenu nav={props.nav} entities={props.entities} actions={props.actions} />
        <UserMenu name={props.userName} roleLabel={props.roleLabel} canMobile={props.canMobile} />
      </div>
    </header>
  );
}
