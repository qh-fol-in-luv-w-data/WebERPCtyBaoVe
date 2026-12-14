"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, ShieldCheck } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { findNav, iconFor, splitProposed, type NavGroupData, type NavItemData } from "./nav-config";
import { ScopeSwitcher, type ScopeOption } from "./scope-switcher";

function renderItem(item: NavItemData, active: boolean) {
  const Icon = iconFor(item.href);
  return (
    <SidebarMenuItem key={item.href}>
      <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
        <Link href={item.href} aria-current={active ? "page" : undefined}>
          <Icon aria-hidden /><span>{item.title}</span>
          {item.proposed && <span className="ml-auto rounded-[4px] border border-border px-1.5 py-px text-[10.5px] text-muted-foreground group-data-[collapsible=icon]:hidden">Đề xuất</span>}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ groups, scopeOptions, scopeValue }: { groups: NavGroupData[]; scopeOptions: ScopeOption[]; scopeValue: string }) {
  const pathname = usePathname();
  const active = findNav(pathname)?.href;
  const { main, proposed } = splitProposed(groups);
  const [open, setOpen] = useState(() => proposed.some((i) => i.href === active));
  return (
    <Sidebar collapsible="icon" aria-label="Điều hướng chính">
      <SidebarHeader className="gap-3">
        <Link href="/tong-quan" className="flex items-center gap-2 px-2 py-1.5">
          <ShieldCheck aria-hidden className="size-5 shrink-0 text-accent-foreground" />
          <span className="truncate text-[15px] font-bold group-data-[collapsible=icon]:hidden">WebERP Bảo vệ</span>
        </Link>
        <div className="group-data-[collapsible=icon]:hidden"><ScopeSwitcher options={scopeOptions} value={scopeValue} /></div>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Điều hướng chính">
          {main.map((g) => (
            <SidebarGroup key={g.label ?? "root"}>
              {g.label && <SidebarGroupLabel>{g.label}</SidebarGroupLabel>}
              <SidebarGroupContent><SidebarMenu>{g.items.map((i) => renderItem(i, i.href === active))}</SidebarMenu></SidebarGroupContent>
            </SidebarGroup>
          ))}
          {proposed.length > 0 && (
            <SidebarGroup>
              <button type="button" aria-expanded={open} aria-controls="sap-trien-khai" onClick={() => setOpen((o) => !o)}
                className="flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-left text-[10.5px] font-medium tracking-[0.05em] text-sidebar-muted uppercase outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden">
                <ChevronRight aria-hidden className={`size-3.5 transition-transform ${open ? "rotate-90" : ""}`} />Sắp triển khai ({proposed.length})
              </button>
              {open && <SidebarGroupContent id="sap-trien-khai"><SidebarMenu>{proposed.map((i) => renderItem(i, i.href === active))}</SidebarMenu></SidebarGroupContent>}
            </SidebarGroup>
          )}
        </nav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
