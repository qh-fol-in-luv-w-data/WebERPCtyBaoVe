"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { findNav, iconFor, type NavGroupData } from "./nav-config";

export function AppSidebar({ groups }: { groups: NavGroupData[] }) {
  const pathname = usePathname();
  const active = findNav(pathname)?.href;
  return (
    <Sidebar collapsible="icon" aria-label="Điều hướng chính">
      <SidebarHeader>
        <Link href="/tong-quan" className="flex items-center gap-2 px-2 py-1.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"><ShieldCheck aria-hidden className="size-4" /></span>
          <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">WebERP Bảo vệ</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Điều hướng chính">
          {groups.map((g) => (
            <SidebarGroup key={g.label ?? "root"}>
              {g.label && <SidebarGroupLabel className="text-sidebar-muted">{g.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.items.map((item) => {
                    const isActive = item.href === active;
                    const Icon = iconFor(item.href);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}
                          className="relative data-[active=true]:bg-sidebar-accent data-[active=true]:before:absolute data-[active=true]:before:inset-y-1 data-[active=true]:before:left-0 data-[active=true]:before:w-0.5 data-[active=true]:before:rounded-full data-[active=true]:before:bg-sidebar-primary">
                          <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                            <Icon aria-hidden />
                            <span>{item.title}{item.proposed && <span className="sr-only"> (Đề xuất)</span>}</span>
                          </Link>
                        </SidebarMenuButton>
                        {item.proposed && <SidebarMenuBadge aria-hidden className="text-[10px] text-sidebar-muted">Đề xuất</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
