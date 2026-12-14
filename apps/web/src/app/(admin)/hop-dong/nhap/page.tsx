import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { customerOptions, employeeContractOptions } from "@/lib/data/contracts";
import { can } from "@/lib/domain/permissions";
import { SAMPLE_IMPORT_FILES } from "@/lib/mock/contract-real-data";
import { ImportContractWizard } from "./import-wizard";

export const metadata = { title: "Nhập hợp đồng cũ từ Word" };

export default async function ImportContractPage() {
  const ctx = await getCtx("contract.read");
  const canService = can(ctx.user, "contract.service.manage");
  const canLabor = can(ctx.user, "contract.labor.manage");
  if (!canService && !canLabor) redirect("/khong-co-quyen");

  const customers = canService ? customerOptions(ctx) : [];
  const employees = canLabor ? employeeContractOptions(ctx) : [];
  const samples = SAMPLE_IMPORT_FILES.filter(
    (s) => (s.type === "service" && canService) || (s.type === "labor" && canLabor),
  );

  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm">
        <Link href="/hop-dong" className="text-accent-foreground underline">Hợp đồng</Link>
        <span className="text-muted-foreground"> / Nhập từ Word</span>
      </nav>
      <PageHeader
        proposed
        title="Nhập hợp đồng cũ từ Word"
        description="Tải tệp .docx để chuyển sang văn bản đọc đẹp, tự trích xuất số hợp đồng, ngày hiệu lực, giá trị và đính kèm bản scan đối chiếu."
      />
      <ImportContractWizard canService={canService} canLabor={canLabor} customers={customers} employees={employees} samples={samples} />
    </div>
  );
}
