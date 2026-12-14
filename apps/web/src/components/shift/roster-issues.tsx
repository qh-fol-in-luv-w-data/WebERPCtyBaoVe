"use client";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, CircleAlert, CircleCheck } from "lucide-react";
import type { RosterIssue } from "@/lib/domain/shift";
import { focusCell } from "./focus-cell";
import { dayLabel, issueCellId, issueDomId } from "./shift-status";

/** Danh sách lỗi (chặn công bố) và cảnh báo của lịch. Bấm một dòng để tới ô lịch liên quan. Mỗi dòng có id để ô lịch trỏ tới bằng aria-describedby. */
export function RosterIssues({ issues, days, shifts }: { issues: RosterIssue[]; days: string[]; shifts: { id: string; employeeId: string; shiftDate: string }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  if (issues.length === 0) return <p className="flex items-center gap-2 text-sm text-foreground"><CircleCheck aria-hidden className="size-4 text-status-on-time-mark" />Lịch không có lỗi hay cảnh báo.</p>;
  const order = issues.map((issue, index) => ({ issue, index })).sort((a, b) => Number(a.issue.severity !== "error") - Number(b.issue.severity !== "error"));
  return (
    <ul className="space-y-2" aria-label="Lỗi và cảnh báo của lịch">
      {order.map(({ issue, index }) => (
        <li key={index} id={issueDomId(index)} className="flex items-start gap-2 text-sm">
          {issue.severity === "error"
            ? <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
            : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-late-mark" />}
          <IssueText cellId={issueCellId(issue, days, shifts)} onJump={(id) => { if (!focusCell(id)) router.push(`${pathname}#${id}`); }}>
            <span className="font-medium">{issue.severity === "error" ? "Lỗi" : "Cảnh báo"}</span>{issue.date ? ` · ${dayLabel(issue.date)}` : ""}: {issue.message}
          </IssueText>
        </li>
      ))}
    </ul>
  );
}

function IssueText({ cellId, onJump, children }: { cellId: string | null; onJump: (id: string) => void; children: React.ReactNode }) {
  if (!cellId) return <span>{children}</span>;
  return <button type="button" onClick={() => onJump(cellId)} className="rounded-sm text-left underline decoration-muted-foreground/50 underline-offset-2 outline-none hover:decoration-foreground focus-visible:ring-2 focus-visible:ring-ring">{children}</button>;
}
