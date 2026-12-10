import { PageHeader } from "@/components/patterns/page-header";
import { requireUser } from "@/lib/data/session";

export default async function Page() {
  await requireUser("dashboard.read");
  return <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />;
}
