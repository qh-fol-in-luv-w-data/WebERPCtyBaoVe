"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { normalizeVi } from "@/components/patterns/data-table/normalize";
import { iconFor, type NavGroupData } from "./nav-config";

export interface CommandEntity { id: string; label: string; hint: string; href: string; group: "Nhân viên" | "Mục tiêu" | "Khách hàng" | "Hợp đồng" }
export interface CommandAction { label: string; href: string }

/** Tìm không dấu: "nguyen" khớp "Nguyễn" */
const viFilter = (value: string, search: string, keywords?: string[]) => {
  const hay = normalizeVi(`${value} ${(keywords ?? []).join(" ")}`);
  const tokens = normalizeVi(search).split(/\s+/).filter(Boolean);
  return tokens.every((t) => hay.includes(t)) ? 1 : 0;
};

export function CommandMenu({ nav, entities, actions }: { nav: NavGroupData[]; entities: CommandEntity[]; actions: CommandAction[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const go = (href: string) => { setOpen(false); router.push(href); };
  return (
    <>
      <Button variant="outline" className="h-8 w-auto min-w-[15rem] justify-start gap-2 text-muted-foreground max-sm:w-8 max-sm:min-w-0 max-sm:justify-center max-sm:px-0" onClick={() => setOpen(true)}>
        <Search aria-hidden className="size-4" /><span className="max-sm:sr-only">Tìm hoặc chuyển trang</span>
        <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[11px] max-sm:hidden">Ctrl K</kbd>
      </Button>
      <CommandDialog filter={viFilter} open={open} onOpenChange={setOpen} title="Tìm nhanh" description="Tìm nhân viên, mục tiêu, khách hàng, hợp đồng hoặc chạy lệnh">
        <CommandInput placeholder="Tìm nhân viên, mục tiêu, khách hàng, hợp đồng hoặc lệnh" />
        <CommandList>
          <CommandEmpty>Không tìm thấy kết quả phù hợp.</CommandEmpty>
          <CommandGroup heading="Đi tới">
            {nav.flatMap((g) => g.items).map((i) => {
              const Icon = iconFor(i.href);
              return <CommandItem key={i.href} value={i.title} onSelect={() => go(i.href)}><Icon aria-hidden />{i.title}</CommandItem>;
            })}
          </CommandGroup>
          <CommandGroup heading="Lệnh">
            {actions.map((a) => <CommandItem key={a.href} value={a.label} onSelect={() => go(a.href)}>{a.label}</CommandItem>)}
          </CommandGroup>
          {(["Nhân viên", "Mục tiêu", "Khách hàng", "Hợp đồng"] as const).map((group) => (
            <CommandGroup key={group} heading={group}>
              {entities.filter((e) => e.group === group).map((e) => (
                <CommandItem key={e.id} value={`${e.label} ${e.hint}`} onSelect={() => go(e.href)}>
                  <span>{e.label}</span><span className="ml-auto font-mono text-xs text-muted-foreground">{e.hint}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
