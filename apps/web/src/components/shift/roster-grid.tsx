"use client";
import { useEffect } from "react";
import { AlertTriangle, Plus } from "lucide-react";
import type { AssignmentView, RosterGap } from "@/lib/data/rosters";
import type { RosterIssue } from "@/lib/domain/shift";
import type { ID } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { focusCell } from "./focus-cell";
import { cellDomId, dayLabel, gapCellDomId, issueDomId, SOURCE_LABEL } from "./shift-status";

export interface RosterGridRow { employeeId: ID; name: string; code: string; member: boolean; shifts: AssignmentView[] }

/** Đi giữa các ô bằng phím mũi tên: mỗi ô có data-cell="hàng-cột", phần tử đầu tiên bấm được trong ô nhận focus */
function moveFocus(e: React.KeyboardEvent<HTMLTableElement>) {
  const delta = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]");
  if (!delta || !cell) return;
  const [r, c] = cell.dataset.cell!.split("-").map(Number) as [number, number];
  const next = e.currentTarget.querySelector<HTMLElement>(`[data-cell="${r + delta[0]!}-${c + delta[1]!}"] button`);
  if (next) { e.preventDefault(); next.focus(); }
}

export function RosterGrid({ days, rows, gaps, issues, editable, today, onAdd, onOpen }: {
  days: string[]; rows: RosterGridRow[]; gaps: RosterGap[]; issues: RosterIssue[]; editable: boolean; today: string;
  onAdd?: (employeeId: ID, date: string) => void; onOpen?: (a: AssignmentView) => void;
}) {
  // Bấm lỗi khi đang xem dạng danh sách: trang đổi sang lưới kèm #ô, lưới vẽ xong thì tới ô đó
  useEffect(() => { if (window.location.hash.startsWith("#o-lich-")) focusCell(window.location.hash.slice(1)); }, []);
  const issueIdx = new Map<ID, number[]>();
  issues.forEach((i, n) => { if (i.severity === "error") for (const id of i.shiftIds) issueIdx.set(id, [...(issueIdx.get(id) ?? []), n]); });
  return (
    <div className="relative overflow-x-auto rounded-md border">
      <table className="w-full min-w-[920px] border-collapse text-sm" onKeyDown={moveFocus} aria-label="Lịch trực theo nhân viên và ngày">
        <thead>
          <tr className="bg-muted/50">
            <th scope="col" className="sticky left-0 z-10 w-48 bg-muted px-3 py-2 text-left font-medium">Nhân viên</th>
            {days.map((d) => <th key={d} scope="col" className={cn("px-2 py-2 text-left font-medium", d === today && "text-accent-foreground")}>{dayLabel(d)}{d === today && <span className="sr-only"> (hôm nay)</span>}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={row.employeeId} className="border-t">
              <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-2 text-left align-top font-normal">
                <span className="block font-medium">{row.name}</span>
                <span className="text-xs text-muted-foreground">{row.code}{row.member ? "" : " · ngoài mục tiêu"}</span>
              </th>
              {days.map((d, c) => {
                const list = row.shifts.filter((a) => a.shiftDate === d);
                const errs = [...new Set(list.flatMap((a) => issueIdx.get(a.id) ?? []))];
                const canAdd = editable && onAdd && d >= today;
                return (
                  <td key={d} id={cellDomId(row.employeeId, d)} tabIndex={-1} data-cell={`${r}-${c}`} className={cn("h-16 min-w-28 border-l px-1.5 py-1.5 align-top outline-none focus:ring-2 focus:ring-ring focus:ring-inset", errs.length > 0 && "border-2 border-destructive bg-destructive/5")}
                    aria-describedby={errs.length ? errs.map(issueDomId).join(" ") : undefined}>
                    <div className="flex flex-col gap-1">
                      {list.map((a) => (
                        <button key={a.id} type="button" data-testid="chip-ca" onClick={() => onOpen?.(a)}
                          aria-label={`${row.name}, ${dayLabel(d)}, ca ${a.templateCode} ${a.timeLabel}${a.status === "absent" ? ", vắng" : a.status === "replaced" ? ", đã có người thay" : ""}${errs.length ? ", có lỗi" : ""}`}
                          className={cn("flex min-h-9 w-full items-center gap-1 rounded border bg-card px-2 py-1 text-left text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                            a.status === "absent" && "border-status-missed-mark text-danger-fg", a.status === "replaced" && "text-muted-foreground line-through")}>
                          {errs.length > 0 && <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-destructive" />}
                          <span className="font-semibold">{a.templateCode}</span>
                          <span className="tabular-nums text-muted-foreground">{a.timeLabel}</span>
                          {SOURCE_LABEL[a.source] && <span className="ml-auto rounded bg-muted px-1 text-[11px] no-underline">{SOURCE_LABEL[a.source]}</span>}
                        </button>
                      ))}
                      {canAdd && (
                        <button type="button" onClick={() => onAdd(row.employeeId, d)} aria-label={`Xếp ca cho ${row.name} ${dayLabel(d)}`}
                          className={cn("flex min-h-9 w-full items-center justify-center rounded border border-dashed text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", list.length > 0 && "min-h-6 border-transparent")}>
                          <Plus aria-hidden className="size-4" />
                        </button>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="border-t bg-muted/30">
            <th scope="row" className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">Ca trống</th>
            {days.map((d) => {
              const g = gaps.filter((x) => x.date === d);
              return <td key={d} id={gapCellDomId(d)} tabIndex={-1} className="border-l px-2 py-2 align-top text-xs outline-none focus:ring-2 focus:ring-ring focus:ring-inset">{g.length === 0 ? <span className="text-muted-foreground">—</span> : g.map((x) => <span key={x.templateId} className="block font-medium text-danger-fg">{x.templateCode} thiếu {x.missing}</span>)}</td>;
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
