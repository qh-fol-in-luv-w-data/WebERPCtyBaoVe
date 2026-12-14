import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";

export const metadata = { title: "Khách hàng" };

export default async function Page() {
  await getCtx("site.read");
  return (<><PageHeader title="Khách hàng" /><EmptyState title="Màn đang được dựng" description="Màn này có trong đợt 2." /></>);
}
