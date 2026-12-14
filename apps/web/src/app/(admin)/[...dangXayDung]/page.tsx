import { notFound, redirect } from "next/navigation";
import { Construction } from "lucide-react";
import { PageHeader } from "@/components/patterns/page-header";
import { BUILT_BATCH, findNav } from "@/components/shell/nav-config";
import { can } from "@/lib/domain/permissions";
import { requireUser } from "@/lib/data/session";

export default async function ComingSoon({ params }: { params: Promise<{ dangXayDung: string[] }> }) {
  const { dangXayDung } = await params;
  const item = findNav(`/${dangXayDung.join("/")}`);
  if (!item || item.batch <= BUILT_BATCH) notFound();
  const user = await requireUser();
  if (item.permission && !can(user, item.permission)) redirect("/khong-co-quyen");
  return (
    <>
      <PageHeader title={item.title} description={item.proposed ? "Module đề xuất – khách hàng chưa yêu cầu." : undefined} />
      <div className="grid place-items-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
        <Construction aria-hidden className="size-8 text-muted-foreground" />
        <p className="text-group">Màn này thuộc đợt {item.batch}</p>
        <p className="max-w-md text-sm text-muted-foreground">Thiết kế đã có trong spec. Màn sẽ được dựng ở đợt {item.batch} theo kế hoạch.</p>
      </div>
    </>
  );
}
