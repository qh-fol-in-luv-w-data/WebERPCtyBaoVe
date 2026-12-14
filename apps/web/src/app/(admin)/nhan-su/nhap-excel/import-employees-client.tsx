"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { CircleAlert, Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ImportCommitResult, ImportPreviewResult } from "@/lib/data/employee-import";

export function ImportEmployeesClient() {
  const id = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [committed, setCommitted] = useState<ImportCommitResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runPreview(selected: File | null) {
    if (!selected) return;
    setFile(selected);
    setLoading(true);
    setError(null);
    setCommitted(null);
    try {
      const fd = new FormData();
      fd.set("file", selected);
      fd.set("mode", "preview");
      const res = await fetch("/api/nhan-su/nhap-excel", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({ ok: false, error: "Không đọc được tệp." }))) as {
        ok: boolean;
        error?: string;
        data?: ImportPreviewResult;
      };
      if (!body.ok || !body.data) {
        setPreview(null);
        setError(body.error ?? "Không đọc được tệp.");
        return;
      }
      setPreview(body.data);
    } catch {
      setError("Mất kết nối khi kiểm tra tệp. Thử lại.");
    } finally {
      setLoading(false);
    }
  }

  async function runCommit() {
    if (!file || !preview || preview.validCount === 0) return;
    setCommitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("mode", "commit");
      const res = await fetch("/api/nhan-su/nhap-excel", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({ ok: false, error: "Không nhập được hồ sơ." }))) as {
        ok: boolean;
        error?: string;
        data?: ImportCommitResult;
      };
      if (!body.ok || !body.data) {
        setError(body.error ?? "Không nhập được hồ sơ.");
        return;
      }
      setCommitted(body.data);
      toast.success(`Đã tạo ${body.data.created} hồ sơ nhân sự mới.`);
    } catch {
      setError("Mất kết nối khi lưu hồ sơ. Thử lại.");
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionCard
        id="chon-tep"
        title="1. Tải tệp mẫu và chọn tệp Excel (.xlsx / .csv)"
        description="Hệ thống kiểm tra chi nhánh, số CCCD, ngày tháng và hiển thị từng dòng trước khi lưu."
        action={
          <Button asChild size="sm" variant="outline">
            <a href="/api/nhan-su/nhap-excel/mau" download="mau-nhap-ho-so-nhan-su.xlsx">
              <Download aria-hidden className="size-4" />Tải tệp mẫu (.xlsx)
            </a>
          </Button>
        }
      >
        <div className="flex flex-wrap items-end gap-4">
          <Field
            label="Tệp dữ liệu nhân sự (.xlsx hoặc .csv, tối đa 5 MB)"
            htmlFor={`${id}-file`}
            required
            error={error ?? undefined}
            className="min-w-[260px] flex-1"
          >
            <Input
              id={`${id}-file`}
              type="file"
              accept=".xlsx,.csv"
              disabled={loading || committing}
              onChange={(e) => void runPreview(e.currentTarget.files?.[0] ?? null)}
            />
          </Field>
          {loading && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 aria-hidden className="size-4 animate-spin" />Đang kiểm tra dữ liệu…
            </p>
          )}
          {file && !loading && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <FileSpreadsheet aria-hidden className="size-4" />Tệp đã chọn: <span className="font-mono text-foreground">{file.name}</span>
            </p>
          )}
        </div>
      </SectionCard>

      {committed && (
        <SectionCard id="ket-qua" title="Kết quả nhập hồ sơ" data-testid="ket-qua-nhap-excel">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              Đã tạo thành công <strong>{committed.created}</strong> hồ sơ ({committed.codes.join(", ")})
              {committed.skipped > 0 ? `, bỏ qua ${committed.skipped} dòng lỗi.` : "."}
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/nhan-su">Xem danh sách nhân sự</Link>
            </Button>
          </div>
        </SectionCard>
      )}

      {preview && (
        <SectionCard
          id="xem-truoc"
          title={`2. Kiểm tra dữ liệu (${preview.validCount}/${preview.total} dòng hợp lệ)`}
          action={
            preview.validCount > 0 && !committed ? (
              <Button type="button" onClick={() => void runCommit()} disabled={committing}>
                {committing && <Loader2 aria-hidden className="size-4 animate-spin" />}
                {`Nhập ${preview.validCount} hồ sơ hợp lệ`}
              </Button>
            ) : undefined
          }
        >
          {preview.errorCount > 0 && (
            <p role="status" className="mb-3 flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              Có {preview.errorCount} dòng chưa hợp lệ sẽ được bỏ qua nếu bạn tiếp tục nhập.
            </p>
          )}
          <SimpleTable
            caption="Bảng kiểm tra dòng nhập Excel"
            columns={["Dòng", "Trạng thái", "Họ và tên", "Số CCCD", "Chi nhánh", "Chức danh", "Chi tiết"]}
            empty="Không có dòng dữ liệu."
            rows={preview.rows.map((r) => ({
              key: `r-${r.rowNumber}`,
              cells: [
                <span key="n" className="tabular-nums">{r.rowNumber}</span>,
                <StatusChip key="s" tone={r.valid ? "on-time" : "missed"} label={r.valid ? "Hợp lệ" : "Lỗi"} />,
                r.fullName,
                <span key="c" className="font-mono text-xs">{r.idNumber}</span>,
                r.branchLabel,
                r.jobTitle,
                r.valid ? "Sẵn sàng tạo mới" : <span key="e" className="text-danger-fg">{r.errors.join("; ")}</span>,
              ],
            }))}
          />
        </SectionCard>
      )}
    </div>
  );
}
