"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setViewScope } from "./actions";

export interface ScopeOption { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }

export function ScopeSwitcher({ options, value }: { options: ScopeOption[]; value: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const groups = ["Công ty", "Chi nhánh", "Mục tiêu"] as const;
  return (
    <Select value={value} disabled={pending} onValueChange={(key) => start(async () => { await setViewScope(key); router.refresh(); })}>
      <SelectTrigger aria-label="Phạm vi dữ liệu" className="h-10 min-w-0 flex-1 @4xl:h-8 @4xl:w-[15rem] @4xl:flex-none"><SelectValue /></SelectTrigger>
      <SelectContent>
        {groups.map((g) => {
          const items = options.filter((o) => o.group === g);
          if (!items.length) return null;
          return (
            <SelectGroup key={g}>
              <SelectLabel>{g}</SelectLabel>
              {items.map((o) => <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>)}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
