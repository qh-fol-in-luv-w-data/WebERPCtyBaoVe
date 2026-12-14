import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { ImportEmployeesClient } from "./import-employees-client";

export const metadata = { title: "Nhập hồ sơ nhân sự từ Excel" };

export default async function ImportEmployeesPage() {
  await getCtx("employee.write");
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm">
        <Link href="/nhan-su" className="text-accent-foreground underline">Hồ sơ nhân sự</Link>
        <span className="text-muted-foreground"> / Nhập từ Excel</span>
      </nav>
      <PageHeader
        title="Nhập hồ sơ nhân sự từ Excel"
        description="Tải lên tệp .xlsx hoặc .csv theo mẫu chuẩn để kiểm tra từng dòng trước khi lưu hàng loạt vào hệ thống."
      />
      <ImportEmployeesClient />
    </div>
  );
}
