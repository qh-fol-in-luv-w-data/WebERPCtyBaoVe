import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/patterns/page-header";
import { UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { LABOR_BOOK_COLUMNS, laborBookBranchOptions, laborBookRows } from "@/lib/data/labor-book";
import { guardPage } from "@/lib/data/page-guard";

export const metadata = { title: "Sổ quản lý lao động" };

export default async function LaborBookPage({ searchParams }: { searchParams: Promise<{ cn?: string }> }) {
  const { cn = "" } = await searchParams;
  const ctx = await getCtx("labor_book.read");
  const rows = guardPage(() => laborBookRows(ctx, { branchId: cn || null }));
  const options = laborBookBranchOptions(ctx);
  return (
    <>
      <PageHeader title="Sổ quản lý lao động" description="Theo Nghị định 145/2020/NĐ-CP Điều 3. Dữ liệu lấy từ hồ sơ nhân sự, không nhập riêng."
        actions={<Button asChild variant="outline"><a href={`/api/xuat/so-quan-ly-lao-dong${cn ? `?cn=${cn}` : ""}`} download><Download aria-hidden className="size-4" />Xuất Excel (CSV)</a></Button>} />
      <div className="flex flex-wrap items-end gap-3">
        <UrlSelect param="cn" label="Chi nhánh" value={cn} options={options} allLabel={options.length > 1 ? "Tất cả chi nhánh trong phạm vi" : undefined} />
        <p className="text-sm text-muted-foreground">{rows.length} người lao động</p>
      </div>
      <p className="text-xs text-muted-foreground">Cột Tiền lương, Nâng bậc nâng lương, Số ngày nghỉ, Số giờ làm thêm có dữ liệu khi triển khai module Ca, công, lương (đợt 3). Cột Tai nạn lao động chưa có nguồn dữ liệu.</p>
      <div tabIndex={0} className="overflow-x-auto rounded-lg border bg-card focus-visible:outline-2 focus-visible:outline-ring">
        <Table className="text-xs">
          <TableCaption className="sr-only">Sổ quản lý lao động</TableCaption>
          <TableHeader><TableRow><TableHead>STT</TableHead>{LABOR_BOOK_COLUMNS.map((c) => <TableHead key={c} className="min-w-[10rem] align-bottom whitespace-normal">{c}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.employeeId}><TableCell className="tabular">{i + 1}</TableCell>{r.cells.map((c, j) => <TableCell key={j} className="align-top whitespace-normal">{c}</TableCell>)}</TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
