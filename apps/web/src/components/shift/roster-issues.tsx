import { AlertTriangle, CircleAlert, CircleCheck } from "lucide-react";
import type { RosterIssue } from "@/lib/domain/shift";
import { dayLabel, issueDomId } from "./shift-status";

/** Danh sách lỗi (chặn công bố) và cảnh báo của lịch. Mỗi dòng có id để ô lịch trỏ tới bằng aria-describedby. */
export function RosterIssues({ issues }: { issues: RosterIssue[] }) {
  if (issues.length === 0) return <p className="flex items-center gap-2 text-sm text-status-on-time-fg"><CircleCheck aria-hidden className="size-4 text-status-on-time-mark" />Lịch không có lỗi hay cảnh báo.</p>;
  const order = issues.map((issue, index) => ({ issue, index })).sort((a, b) => Number(a.issue.severity !== "error") - Number(b.issue.severity !== "error"));
  return (
    <ul className="space-y-2" aria-label="Lỗi và cảnh báo của lịch">
      {order.map(({ issue, index }) => (
        <li key={index} id={issueDomId(index)} className="flex items-start gap-2 text-sm">
          {issue.severity === "error"
            ? <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
            : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-late-mark" />}
          <span><span className="font-medium">{issue.severity === "error" ? "Lỗi" : "Cảnh báo"}</span>{issue.date ? ` · ${dayLabel(issue.date)}` : ""}: {issue.message}</span>
        </li>
      ))}
    </ul>
  );
}
