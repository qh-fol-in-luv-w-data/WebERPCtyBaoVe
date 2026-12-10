"use client";
import type { Table } from "@tanstack/react-table";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type Density = "compact" | "comfortable";

export function ViewOptions<T>({ table, density, onDensity }: { table: Table<T>; density: Density; onDensity: (d: Density) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8" aria-label="Cột hiển thị"><Settings2 aria-hidden className="size-4" /><span className="hidden lg:inline">Hiển thị</span></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Cột</DropdownMenuLabel>
        {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
          <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(Boolean(v))} onSelect={(e) => e.preventDefault()}>
            {(c.columnDef.meta as { label?: string } | undefined)?.label ?? c.id}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Mật độ</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={density} onValueChange={(v) => onDensity(v as Density)}>
          <DropdownMenuRadioItem value="compact">Gọn</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="comfortable">Thoáng</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
