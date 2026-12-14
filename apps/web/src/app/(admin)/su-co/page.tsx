import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";

export const metadata = { title: "Sự cố & việc cần xử lý" };

export default async function Page() {
  await getCtx("incident.read");
  return (<><PageHeader title="Sự cố & việc cần xử lý" /><EmptyState title="Màn đang được dựng" description="Màn này có trong đợt 2." /></>);
}
