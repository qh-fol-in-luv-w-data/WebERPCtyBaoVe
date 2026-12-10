"use client";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CommandMenu, type CommandAction, type CommandEntity } from "./command-menu";
import { findNav, type NavGroupData } from "./nav-config";
import { ScopeSwitcher, type ScopeOption } from "./scope-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function Topbar(props: { nav: NavGroupData[]; scopeOptions: ScopeOption[]; scopeValue: string; entities: CommandEntity[]; actions: CommandAction[]; userName: string; roleLabel: string }) {
  const pathname = usePathname();
  const current = findNav(pathname);
  return (
    <header className="@container sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <SidebarTrigger aria-label="Thu gọn/mở thanh bên" className="size-10 shrink-0 @4xl:size-7" />
      <Separator orientation="vertical" className="h-5 shrink-0" />
      <span className="hidden truncate text-sm font-medium sm:inline">{current?.title ?? ""}</span>
      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
        <ScopeSwitcher options={props.scopeOptions} value={props.scopeValue} />
        <CommandMenu nav={props.nav} entities={props.entities} actions={props.actions} />
        <ThemeToggle />
        <UserMenu name={props.userName} roleLabel={props.roleLabel} />
      </div>
    </header>
  );
}
