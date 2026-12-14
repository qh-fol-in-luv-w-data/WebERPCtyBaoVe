import { LinkTabs } from "@/components/patterns/link-tabs";

/** Lịch gửi và Mẫu chỉ người cấu hình khảo sát thấy */
export function SurveyTabs({ active, manage }: { active: "tong-hop" | "lan-gui" | "lich" | "mau"; manage: boolean }) {
  const tabs = [{ href: "/khao-sat", label: "Tổng hợp", key: "tong-hop" }, { href: "/khao-sat/lan-gui", label: "Lần gửi", key: "lan-gui" }, ...(manage ? [{ href: "/khao-sat/lich", label: "Lịch gửi", key: "lich" }, { href: "/khao-sat/mau", label: "Mẫu khảo sát", key: "mau" }] : [])];
  return <LinkTabs label="Khảo sát" tabs={tabs.map(({ key, ...t }) => ({ ...t, active: key === active }))} />;
}
