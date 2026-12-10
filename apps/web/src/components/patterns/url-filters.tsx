"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectClass } from "./schema-form";

function useSetParam() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (param: string, value: string) => {
    const next = new URLSearchParams(sp.toString());
    if (value) next.set(param, value); else next.delete(param);
    next.delete("o");
    router.replace(`${pathname}?${next.toString()}`);
  };
}

export function UrlSelect({ param, label, value, options, allLabel }: { param: string; label: string; value: string; options: { value: string; label: string }[]; allLabel?: string }) {
  const set = useSetParam();
  const id = `loc-${param}`;
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <select id={id} className={`${selectClass} h-8 min-w-[12rem]`} value={value} onChange={(e) => set(param, e.target.value)}>
        {allLabel !== undefined && <option value="">{allLabel}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function UrlDate({ param, label, value }: { param: string; label: string; value: string }) {
  const set = useSetParam();
  const id = `loc-${param}`;
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Input id={id} type="date" className="h-8 w-[10.5rem]" value={value} onChange={(e) => e.target.value && set(param, e.target.value)} />
    </div>
  );
}
