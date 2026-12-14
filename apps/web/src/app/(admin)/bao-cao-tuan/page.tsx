import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";

export const metadata = { title: "Báo cáo tuần" };

export default async function Page() {
  await getCtx("weekly_report.read");
  return (<><PageHeader title="Báo cáo tuần" /><EmptyState title="Màn đang được dựng" description="Màn này có trong đợt 2." /></>);
}
