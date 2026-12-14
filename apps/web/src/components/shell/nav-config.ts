import {
  BookUser, Building2, CalendarRange, ClipboardList, Clock, FileSignature, FileText, Footprints, GraduationCap, IdCard,
  LayoutDashboard, MapPin, MessageSquareHeart, ScrollText, Settings, Siren, UserCog, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { can, type Permission } from "@/lib/domain/permissions";
import type { AppUser } from "@/lib/domain/types";

export interface NavItem { title: string; href: string; icon: LucideIcon; permission?: Permission; proposed?: boolean; batch: 1 | 2 | 3 }
export interface NavGroup { label: string | null; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: null, items: [{ title: "Tổng quan", href: "/tong-quan", icon: LayoutDashboard, permission: "dashboard.read", batch: 1 }] },
  { label: "Vận hành", items: [
    { title: "Giám sát tuần tra", href: "/tuan-tra", icon: Footprints, permission: "patrol.read", batch: 1 },
    { title: "Sự cố & việc cần xử lý", href: "/su-co", icon: Siren, permission: "incident.read", batch: 2 },
    { title: "Báo cáo ngày", href: "/bao-cao-ngay", icon: FileText, permission: "report.read", batch: 1 },
    { title: "Báo cáo tuần", href: "/bao-cao-tuan", icon: ClipboardList, permission: "weekly_report.read", batch: 2 },
  ] },
  { label: "Nhân sự", items: [
    { title: "Hồ sơ nhân sự", href: "/nhan-su", icon: Users, permission: "employee.read", batch: 1 },
    { title: "Lý lịch", href: "/nhan-su/ly-lich", icon: IdCard, permission: "profile.export", batch: 1 },
    { title: "Sổ quản lý lao động", href: "/nhan-su/so-quan-ly-lao-dong", icon: BookUser, permission: "labor_book.read", batch: 1 },
    { title: "Đào tạo", href: "/dao-tao", icon: GraduationCap, permission: "training.read", batch: 2 },
  ] },
  { label: "Ca & công", items: [
    { title: "Phân ca", href: "/phan-ca", icon: CalendarRange, permission: "shift.read", proposed: true, batch: 3 },
    { title: "Chấm công", href: "/cham-cong", icon: Clock, permission: "attendance.read", proposed: true, batch: 3 },
    { title: "Lương", href: "/luong", icon: Wallet, permission: "payroll.read", proposed: true, batch: 3 },
  ] },
  { label: "Khách hàng", items: [
    { title: "Khách hàng", href: "/khach-hang", icon: Building2, permission: "site.read", batch: 2 },
    { title: "Dự án & mục tiêu", href: "/muc-tieu", icon: MapPin, permission: "site.read", batch: 1 },
    { title: "Khảo sát", href: "/khao-sat", icon: MessageSquareHeart, permission: "survey.read", batch: 2 },
    { title: "Hợp đồng", href: "/hop-dong", icon: FileSignature, permission: "contract.read", proposed: true, batch: 3 },
  ] },
  { label: "Hệ thống", items: [
    { title: "Người dùng & phân quyền", href: "/he-thong/nguoi-dung", icon: UserCog, permission: "system.admin", batch: 3 },
    { title: "Audit log", href: "/he-thong/audit-log", icon: ScrollText, permission: "audit.read", batch: 3 },
    { title: "Cài đặt", href: "/he-thong/cai-dat", icon: Settings, permission: "system.admin", batch: 3 },
  ] },
];

export function visibleNav(user: Pick<AppUser, "role">): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || can(user, i.permission)) })).filter((g) => g.items.length > 0);
}

export function findNav(pathname: string): NavItem | undefined {
  return NAV.flatMap((g) => g.items)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/** Dữ liệu menu truyền được qua ranh giới Server → Client (icon là component nên không serialize được) */
export type NavItemData = Omit<NavItem, "icon">;
export interface NavGroupData { label: string | null; items: NavItemData[] }

export function toNavData(groups: NavGroup[]): NavGroupData[] {
  return groups.map((g) => ({ label: g.label, items: g.items.map((i) => ({ title: i.title, href: i.href, permission: i.permission, proposed: i.proposed, batch: i.batch })) }));
}

export function iconFor(href: string): LucideIcon {
  return NAV.flatMap((g) => g.items).find((i) => i.href === href)!.icon;
}

/** Đợt đã dựng xong. Mục đề xuất thuộc đợt đã dựng hiện tại chỗ kèm chip "Đề xuất" (Q25). */
export const BUILT_BATCH = 3;

/** Tách mục `proposed` chưa dựng ra nhóm gập "Sắp triển khai" (spec 3.1). NAV giữ nguyên; nhóm chỉ còn mục chưa dựng thì bỏ. */
export function splitProposed(groups: NavGroupData[]): { main: NavGroupData[]; proposed: NavItemData[] } {
  const later = (i: NavItemData) => Boolean(i.proposed) && i.batch > BUILT_BATCH;
  const main = groups.map((g) => ({ ...g, items: g.items.filter((i) => !later(i)) })).filter((g) => g.items.length > 0);
  return { main, proposed: groups.flatMap((g) => g.items.filter(later)) };
}
