import Link from "next/link";
import { FileOutput, ShieldAlert, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecordHeader } from "@/components/patterns/record-layout";
import { StatusChip } from "@/components/patterns/status-chip";
import type { EmployeeDetail } from "@/lib/data/employees";
import { EMPLOYEE_STATUS_LABEL } from "@/lib/domain/employee";
import { formatDate } from "@/lib/domain/format";
import { CERT_STATUS_META, EMPLOYEE_STATUS_TONE } from "../status-meta";

export function EmployeeHeader({ d }: { d: EmployeeDetail }) {
  const e = d.employee;
  const initials = e.fullName.split(" ").slice(-2).map((w) => w[0]).join("");
  const missing = d.isGuard && e.status !== "terminated" ? d.compliance.filter((c) => !c.ok) : [];
  const st = EMPLOYEE_STATUS_TONE[e.status];
  const cert = CERT_STATUS_META[d.certStatus];
  return (
    <RecordHeader
      title={e.fullName}
      subtitle={<>{e.jobTitle} · <span className="font-mono">{e.code}</span></>}
      avatar={<span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-lg font-semibold text-accent-foreground">{initials}</span>}
      chips={<>
        <StatusChip tone={st.tone} icon={st.icon} label={EMPLOYEE_STATUS_LABEL[e.status]} />
        {d.isGuard && (d.certStatus === "expiring" || d.certStatus === "expired" || d.certStatus === "none") && (
          <StatusChip tone={cert.tone} icon={ShieldAlert} label={d.certStatus === "none" ? "Chưa có chứng chỉ NVBV" : `Chứng chỉ NVBV ${cert.label.toLowerCase()}`} />
        )}
        {missing.length > 0 && (
          <Link href="?tab=ho-so-tuan-thu#tuan-thu"><StatusChip tone="missed" icon={TriangleAlert} label={`Thiếu ${missing.length} điều kiện`} /></Link>
        )}
      </>}
      meta={[
        { label: "Chi nhánh", value: d.branch.name },
        { label: "Mục tiêu đang trực", value: d.site?.name ?? "Chưa điều động" },
        { label: "Ngày vào làm", value: formatDate(e.hireDate) },
        { label: "Thâm niên", value: d.tenure },
        { label: "Số điện thoại", value: <span className="font-mono">{e.phone}</span> },
        { label: "Chỉ huy trực tiếp", value: d.commanderName ?? "—" },
      ]}
      actions={d.can.export ? <Button asChild variant="outline"><Link href={`/nhan-su/ly-lich?ids=${e.id}`}><FileOutput aria-hidden className="size-4" />Xuất lý lịch</Link></Button> : undefined}
    />
  );
}
