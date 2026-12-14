"use client";
import { usePathname } from "next/navigation";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CommandMenu, type CommandAction, type CommandEntity } from "./command-menu";
import { findNav, type NavGroupData } from "./nav-config";
import { UserMenu } from "./user-menu";

export function Topbar(props: { nav: NavGroupData[]; entities: CommandEntity[]; actions: CommandAction[]; userName: string; roleLabel: string }) {
  const pathname = usePathname();
  const current = findNav(pathname);
  const parent = current ? props.nav.find((g) => g.label && g.items.some((i) => i.href === current.href))?.label : null;
  return (
    <header className="@container sticky top-0 z-20 flex h-[52px] items-center gap-2 border-b bg-background px-3">
      <SidebarTrigger aria-label="Thu gọn/mở thanh bên" className="size-10 shrink-0 @4xl:size-7" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          {parent && (
            <>
              <BreadcrumbItem className="hidden text-muted-foreground sm:inline-flex">{parent}</BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
            </>
          )}
          {/* Trang không nằm trong menu (vd Vai trò) không có tên ở đây: bỏ hẳn, không để link rỗng */}
          {current && <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="hidden truncate sm:inline">{current.title}</BreadcrumbPage></BreadcrumbItem>}
        </BreadcrumbList>
      </Breadcrumb>
      <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
        <CommandMenu nav={props.nav} entities={props.entities} actions={props.actions} />
        <UserMenu name={props.userName} roleLabel={props.roleLabel} />
      </div>
    </header>
  );
}
