import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { UrlDate, UrlSelect } from "@/components/patterns/url-filters";
import { Button } from "@/components/ui/button";
import { AUDIT_PAGE_SIZE, auditDiff, getAuditEntry, listAudit, type AuditFilter } from "@/lib/data/audit-log";
import { getCtx } from "@/lib/data/context";
import { formatDateTime } from "@/lib/domain/format";
import { AuditDiffSheet } from "./diff-sheet";

export const metadata = { title: "Audit log" };
type SP = { tu?: string; den?: string; nguoi?: string; module?: string; doi_tuong?: string; trang?: string; o?: string };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** H-6: chỉ đọc. Không có nút sửa hay xóa ở đâu cả */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await getCtx("audit.read");
  const filter: AuditFilter = {
    from: sp.tu && ISO.test(sp.tu) ? sp.tu : "", to: sp.den && ISO.test(sp.den) ? sp.den : "",
    userId: sp.nguoi ?? "", module: sp.module ?? "", entityType: sp.doi_tuong ?? "",
  };
  const res = listAudit(ctx, filter, Number(sp.trang ?? 1));
  const entry = sp.o ? getAuditEntry(ctx, sp.o) : null;
  const base = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "o" && v) as [string, string][]);
  const hrefWith = (k: string, v: string) => { const q = new URLSearchParams(base); q.set(k, v); return `/he-thong/audit-log?${q}`; };
  const users = Object.fromEntries(res.options.users.map((u) => [u.value, u.label]));
  const first = res.total === 0 ? 0 : (res.page - 1) * AUDIT_PAGE_SIZE + 1;
  return (
    <>
      <PageHeader title="Audit log" description="Mọi thao tác thay đổi dữ liệu, mới nhất trước. Chỉ xem; không ai sửa hay xóa được." />
      <div className="flex flex-wrap items-end gap-3">
        <UrlDate param="tu" label="Từ ngày" value={filter.from ?? ""} />
        <UrlDate param="den" label="Đến ngày" value={filter.to ?? ""} />
        <UrlSelect param="nguoi" label="Người thao tác" value={filter.userId ?? ""} allLabel="Mọi người" options={res.options.users} />
        <UrlSelect param="module" label="Module" value={filter.module ?? ""} allLabel="Mọi module" options={res.options.modules} />
        <UrlSelect param="doi_tuong" label="Đối tượng" value={filter.entityType ?? ""} allLabel="Mọi đối tượng" options={res.options.entityTypes} />
        {base.size > 0 && <Button asChild variant="ghost"><Link href="/he-thong/audit-log">Xóa bộ lọc</Link></Button>}
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="dem-audit">
        {res.total === 0 ? "Không có dòng nào." : `Dòng ${first}–${first + res.rows.length - 1} trên ${res.total}`}
      </p>
      <SimpleTable caption="Nhật ký thao tác" empty="Không có thao tác nào khớp bộ lọc."
        columns={["Thời điểm", "Người", "Thao tác", "Đối tượng", "Nội dung"]}
        rows={res.rows.map((r) => ({ key: r.id, cells: [
          <span key="t" className="whitespace-nowrap tabular-nums">{formatDateTime(r.occurredAt)}</span>,
          r.userName,
          <span key="a" className="font-mono text-[13px]">{r.action}</span>,
          <span key="e" className="font-mono text-[13px]">{r.entityType}:{r.entityId}</span>,
          r.hasDiff ? <Link key="s" scroll={false} className="text-accent-foreground hover:underline" href={hrefWith("o", r.id)}>{r.summary}</Link> : r.summary,
        ] }))} />
      {res.pages > 1 && (
        <nav aria-label="Trang audit log" className="flex items-center justify-between gap-2 text-sm">
          {res.page > 1 ? <Button asChild variant="outline" size="sm"><Link href={hrefWith("trang", String(res.page - 1))}>Trang trước</Link></Button> : <span />}
          <span>Trang {res.page}/{res.pages}</span>
          {res.page < res.pages ? <Button asChild variant="outline" size="sm"><Link href={hrefWith("trang", String(res.page + 1))}>Trang sau</Link></Button> : <span />}
        </nav>
      )}
      {entry && <AuditDiffSheet title={entry.summary} rows={auditDiff(entry)}
        meta={`${formatDateTime(entry.occurredAt)} · ${entry.userId ? users[entry.userId] ?? entry.userId : "Hệ thống"} · ${entry.action}`} />}
    </>
  );
}
