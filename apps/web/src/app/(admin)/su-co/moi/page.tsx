import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { incidentFormOptions } from "@/lib/data/incidents";
import { formatTime } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import { IncidentWizard } from "./incident-wizard";

export const metadata = { title: "Báo sự cố" };

export default async function NewIncidentPage() {
  const ctx = await getCtx("incident.write");
  const options = incidentFormOptions(ctx);
  return (
    <>
      <PageHeader title="Báo sự cố" description="Ghi theo 6 bước. Có thể quay lại sửa trước khi gửi." />
      <IncidentWizard options={options} today={toVnDate(ctx.now)} nowTime={formatTime(ctx.now)} reporter={ctx.user.displayName} />
    </>
  );
}
