import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listInvitations } from "@/lib/data/surveys";
import { can } from "@/lib/domain/permissions";
import { RunSchedulesButton } from "../invitation-actions";
import { InvitationTable } from "../invitation-table";
import { SurveyTabs } from "../survey-tabs";

export const metadata = { title: "Lần gửi khảo sát" };

export default async function InvitationsPage() {
  const ctx = await getCtx("survey.read");
  const manage = can(ctx.user, "survey.manage");
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description="Mọi lời mời đã gửi. Bản demo không gửi email thật." actions={manage ? <RunSchedulesButton /> : undefined} />
      <SurveyTabs active="lan-gui" manage={manage} />
      <InvitationTable rows={listInvitations(ctx, {})} mode={manage ? "manage" : "read"} />
    </>
  );
}
