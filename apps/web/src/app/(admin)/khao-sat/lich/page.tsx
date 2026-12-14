import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { listSchedules, scheduleOptions } from "@/lib/data/surveys";
import { formatDateTime } from "@/lib/domain/format";
import { SURVEY_SEND_HOUR, TRIGGER_LABEL } from "@/lib/domain/survey";
import { SurveyTabs } from "../survey-tabs";
import { ScheduleDialog, ScheduleToggle } from "./schedule-form";

export const metadata = { title: "Lịch gửi khảo sát" };

export default async function SchedulesPage() {
  const ctx = await getCtx("survey.manage");
  const rows = listSchedules(ctx);
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description={`Lịch hằng tháng gửi lúc ${SURVEY_SEND_HOUR}. Người nhận là liên hệ bật Nhận khảo sát trong hồ sơ khách hàng.`} actions={<ScheduleDialog options={scheduleOptions(ctx)} />} />
      <SurveyTabs active="lich" manage />
      <SimpleTable caption="Lịch gửi khảo sát" columns={["Lịch", "Thời điểm gửi", "Phạm vi", "Mẫu", "Hạn trả lời", "Người nhận", "Gửi gần nhất", "Đang bật"]} empty="Chưa có lịch gửi nào." rows={rows.map((s) => ({ key: s.id, cells: [
        <span key="n" className="font-medium">{s.name}</span>, s.triggerType === "periodic" ? `Ngày ${s.dayOfMonth} hằng tháng` : TRIGGER_LABEL.project_end, s.scopeLabel, s.templateName, `${s.responseDays} ngày`,
        s.recipients === 0 ? <span key="r" className="text-warning-fg">Chưa có người nhận</span> : <span key="r" className="tabular">{s.recipients}</span>, s.lastSentAt ? formatDateTime(s.lastSentAt) : "Chưa gửi", <ScheduleToggle key="t" id={s.id} name={s.name} active={s.active} />,
      ] }))} />
    </>
  );
}
