import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";

export const metadata = { title: "Khảo sát" };

export default async function Page() {
  await getCtx("survey.read");
  return (<><PageHeader title="Khảo sát" /><EmptyState title="Màn đang được dựng" description="Màn này có trong đợt 2." /></>);
}
