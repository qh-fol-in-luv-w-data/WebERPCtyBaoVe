import { LinkTabs } from "@/components/patterns/link-tabs";

/** Hai màn cùng mục "Người dùng & phân quyền" */
export function UserRoleTabs({ active }: { active: "nguoi-dung" | "vai-tro" }) {
  return (
    <LinkTabs label="Người dùng và phân quyền" tabs={[
      { href: "/he-thong/nguoi-dung", label: "Người dùng", active: active === "nguoi-dung" },
      { href: "/he-thong/vai-tro", label: "Vai trò", active: active === "vai-tro" },
    ]} />
  );
}
