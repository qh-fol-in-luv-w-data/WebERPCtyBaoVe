import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listSiteRows } from "@/lib/data/sites";
import { SiteTable } from "./site-table";

export const metadata = { title: "Dự án & mục tiêu" };

export default async function SitesPage() {
  const ctx = await getCtx("site.read");
  return (<><PageHeader title="Dự án & mục tiêu" description="Mục tiêu bảo vệ trong phạm vi đang chọn. Hồ sơ khách hàng và dự án đầy đủ có ở đợt 2." /><SiteTable rows={listSiteRows(ctx)} /></>);
}
