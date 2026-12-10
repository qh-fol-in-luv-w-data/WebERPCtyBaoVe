"use client";
import { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface SavedView { name: string; query: string }

function load(key: string): SavedView[] {
  try { return JSON.parse(localStorage.getItem(key) ?? "[]") as SavedView[]; } catch { return []; }
}

export function SavedViews({ storageKey, currentQuery, onApply }: { storageKey: string; currentQuery: string; onApply: (query: string) => void }) {
  // Danh sách chỉ hiện khi mở menu (sau hydrate) nên đọc localStorage khi khởi tạo là an toàn
  const [views, setViews] = useState<SavedView[]>(() => (typeof window === "undefined" ? [] : load(storageKey)));
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const persist = (next: SavedView[]) => { setViews(next); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* bộ nhớ trình duyệt không khả dụng */ } };
  const save = () => {
    const n = name.trim();
    if (!n) { setError("Nhập tên chế độ xem"); return; }
    persist([...views.filter((v) => v.name !== n), { name: n, query: currentQuery }]);
    setOpen(false); setName(""); setError("");
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8" aria-label="Chế độ xem"><Bookmark aria-hidden className="size-4" /><span className="hidden lg:inline">Chế độ xem</span></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {views.map((v) => (
            <DropdownMenuItem key={v.name} onSelect={() => onApply(v.query)} className="justify-between">
              <span className="truncate">{v.name}</span>
              <button type="button" aria-label={`Xóa chế độ xem ${v.name}`} className="rounded p-0.5 hover:bg-muted" onClick={(e) => { e.stopPropagation(); e.preventDefault(); persist(views.filter((x) => x.name !== v.name)); }}><Trash2 aria-hidden className="size-3.5" /></button>
            </DropdownMenuItem>
          ))}
          {views.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={() => setOpen(true)}>Lưu chế độ xem hiện tại</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Lưu chế độ xem</DialogTitle></DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="ten-che-do-xem">Tên chế độ xem</Label>
            <Input id="ten-che-do-xem" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} placeholder="Chứng chỉ sắp hết hạn – CN Hà Nội" aria-invalid={Boolean(error)} aria-describedby={error ? "ten-che-do-xem-loi" : undefined} />
            {error && <p id="ten-che-do-xem-loi" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button><Button onClick={save}>Lưu</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
