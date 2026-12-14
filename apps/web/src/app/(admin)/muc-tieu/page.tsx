import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listSiteRows } from "@/lib/data/sites";
import { SiteTable } from "./site-table";
import { SiteTabs } from "./site-tabs";

export const metadata = { title: "Dự án & mục tiêu" };

export default async function SitesPage() {
  const ctx = await getCtx("site.read");
  return (<><PageHeader title="Dự án & mục tiêu" description="Mục tiêu bảo vệ trong phạm vi đang chọn." /><SiteTabs active="muc-tieu" /><SiteTable rows={listSiteRows(ctx)} /></>);
}
