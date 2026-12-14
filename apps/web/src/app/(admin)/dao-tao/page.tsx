import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";

export const metadata = { title: "Đào tạo" };

export default async function Page() {
  await getCtx("training.read");
  return (<><PageHeader title="Đào tạo" /><EmptyState title="Màn đang được dựng" description="Màn này có trong đợt 2." /></>);
}
