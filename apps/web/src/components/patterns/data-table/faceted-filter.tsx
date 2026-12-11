"use client";
import { Check, PlusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function FacetedFilter(props: { title: string; options: { value: string; label: string }[]; counts: Map<unknown, number>; selected: string[]; onChange: (v: string[]) => void }) {
  const { title, options, counts, selected, onChange } = props;
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 border-dashed text-[13px]">
          <PlusCircle aria-hidden className="size-4" />{title}
          {selected.length > 0 && <Badge variant="secondary" className="ml-1 rounded-sm bg-accent px-1 font-normal text-accent-foreground">{selected.length}</Badge>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>Không có lựa chọn.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const on = selected.includes(o.value);
                return (
                  <CommandItem key={o.value} value={o.label} onSelect={() => toggle(o.value)} aria-selected={on}>
                    <span className={cn("grid size-4 place-items-center rounded-sm border", on ? "border-primary bg-primary text-primary-foreground" : "opacity-60")}>{on && <Check aria-hidden className="size-3" />}</span>
                    <span>{o.label}</span>
                    <span className="ml-auto font-mono text-xs tabular">{counts.get(o.value) ?? 0}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {selected.length > 0 && (<><CommandSeparator /><CommandGroup><CommandItem onSelect={() => onChange([])} className="justify-center">Bỏ chọn</CommandItem></CommandGroup></>)}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
