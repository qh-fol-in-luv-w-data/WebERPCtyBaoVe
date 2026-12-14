import { LinkTabs } from "@/components/patterns/link-tabs";

export function SiteTabs({ active }: { active: "muc-tieu" | "du-an" }) {
  return <LinkTabs label="Dự án và mục tiêu" tabs={[{ href: "/muc-tieu", label: "Mục tiêu", active: active === "muc-tieu" }, { href: "/muc-tieu/du-an", label: "Dự án", active: active === "du-an" }]} />;
}
