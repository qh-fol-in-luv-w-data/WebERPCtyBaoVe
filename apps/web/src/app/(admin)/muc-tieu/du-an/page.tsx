import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listProjects } from "@/lib/data/projects";
import { SiteTabs } from "../site-tabs";
import { ProjectTable } from "./project-table";

export const metadata = { title: "Dự án" };

export default async function ProjectsPage() {
  const ctx = await getCtx("site.read");
  return (<><PageHeader title="Dự án & mục tiêu" description="Tạo dự án mới từ hồ sơ khách hàng." /><SiteTabs active="du-an" /><ProjectTable rows={listProjects(ctx)} /></>);
}
