import { PageHeader } from "@/components/patterns/page-header";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { DOC_KIND_LABEL } from "@/components/contract/contract-status";
import { getCtx } from "@/lib/data/context";
import { SCAN_EXTENSIONS } from "@/lib/data/contracts";
import { DOC_LABEL } from "@/lib/data/employees";
import { settingsView } from "@/lib/data/settings";
import { formatDate } from "@/lib/domain/format";
import { INCIDENT_TYPES } from "@/lib/domain/incident";
import {
  BranchActiveButton, BranchDialog, CompanyDialog, HolidayDialog, RemoveHolidayButton, ShiftTemplateActiveButton, ShiftTemplateDialog,
} from "./settings-actions";

export const metadata = { title: "Cài đặt" };

/** H-7: cài đặt chung. Không xóa chi nhánh hay ca mẫu, chỉ tắt */
export default async function SettingsPage() {
  const ctx = await getCtx("system.admin");
  const v = settingsView(ctx);
  return (
    <>
      <PageHeader title="Cài đặt" description="Thông tin công ty, chi nhánh, ca mẫu, ngày lễ và các danh mục dùng chung. Mọi thay đổi ghi vào Audit log." />
      <SectionCard id="cong-ty" title="Thông tin công ty" action={<CompanyDialog defaults={v.company} />}>
        <DefinitionList items={[
          { label: "Tên công ty", value: v.company.name },
          { label: "Hotline", value: v.company.hotline },
          { label: "Ân hạn tuần tra mặc định", value: `${v.company.defaultGraceMinutes} phút` },
        ]} />
      </SectionCard>
      <SectionCard id="chi-nhanh" title="Chi nhánh">
        <SimpleTable caption="Chi nhánh" empty="Chưa có chi nhánh." columns={["Mã", "Tên", "Địa chỉ", "Điện thoại", "Mục tiêu", "Trạng thái", ""]}
          rows={v.branches.map((b) => ({ key: b.id, cells: [
            <span key="c" className="font-mono">{b.code}</span>, b.name, b.address, b.phone, String(b.siteCount),
            <StatusChip key="s" tone={b.active ? "on-time" : "missed"} label={b.active ? "Đang dùng" : "Đã tắt"} />,
            <span key="a" className="flex justify-end gap-1"><BranchDialog branch={b} /><BranchActiveButton id={b.id} name={b.name} active={b.active} /></span>,
          ] }))} />
      </SectionCard>
      <SectionCard id="ca-mau" title="Ca mẫu" description="Dùng khi xếp lịch và đặt định mức. Ca đã dùng chỉ đổi được tên." action={<ShiftTemplateDialog />}>
        <SimpleTable caption="Ca mẫu" empty="Chưa có ca mẫu." columns={["Mã", "Tên", "Giờ", "Nghỉ", "Đang dùng ở", "Trạng thái", ""]}
          rows={v.shiftTemplates.map((t) => ({ key: t.id, cells: [
            <span key="c" className="font-mono">{t.code}</span>, t.name,
            <span key="g" className="whitespace-nowrap tabular-nums">{t.startTime}–{t.endTime}{t.isOvernight ? " (qua đêm)" : ""}</span>,
            `${t.breakMinutes} phút`, t.usedCount ? `${t.usedCount} ca và định mức` : "Chưa dùng",
            <StatusChip key="s" tone={t.active ? "on-time" : "missed"} label={t.active ? "Đang dùng" : "Ngừng dùng"} />,
            <span key="a" className="flex justify-end gap-1">
              <ShiftTemplateDialog edit={{ id: t.id, code: t.code, name: t.name, startTime: t.startTime, endTime: t.endTime, breakMinutes: t.breakMinutes, used: t.usedCount > 0 }} />
              <ShiftTemplateActiveButton id={t.id} code={t.code} active={t.active} />
            </span>,
          ] }))} />
      </SectionCard>
      <SectionCard id="ngay-le" title="Ngày lễ" description="Giờ làm vào ngày lễ tính hệ số lễ. Ngày đã qua không xóa được vì công đã tính theo ngày đó." action={<HolidayDialog />}>
        <SimpleTable caption="Ngày lễ" empty="Chưa có ngày lễ." columns={["Ngày", "Tên", ""]}
          rows={v.holidays.map((h) => ({ key: h.date, cells: [
            <span key="d" className="tabular-nums">{formatDate(h.date)}</span>, h.name,
            h.past ? <span key="a" className="text-[13px] text-muted-foreground">Đã qua</span> : <span key="a" className="flex justify-end"><RemoveHolidayButton date={h.date} label={formatDate(h.date)} /></span>,
          ] }))} />
      </SectionCard>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <SectionCard title="Loại sự cố" description="Cố định trong bản demo.">
          <ul className="list-disc space-y-1 pl-5 text-sm">{INCIDENT_TYPES.map((t) => <li key={t}>{t}</li>)}</ul>
        </SectionCard>
        <SectionCard title="Loại giấy tờ" description="Cố định trong bản demo.">
          <ul className="list-disc space-y-1 pl-5 text-sm">{Object.values(DOC_LABEL).map((l) => <li key={l}>{l}</li>)}</ul>
        </SectionCard>
        <SectionCard title="Loại văn bản hợp đồng" description="Cố định trong bản demo.">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {Object.values(DOC_KIND_LABEL).map((l) => <li key={l}>{l}</li>)}
            <li>Bản scan: {SCAN_EXTENSIONS.map((e) => e.slice(1).toUpperCase()).join(", ")}</li>
          </ul>
        </SectionCard>
        <SectionCard title="Loại thư gửi đi" description="Thư mô phỏng, không gửi thật.">
          <ul className="space-y-1 text-sm">{v.outboxKinds.map((k) => <li key={k.kind} className="flex justify-between gap-2"><span>{k.label}</span><span className="tabular-nums text-muted-foreground">{k.count} thư</span></li>)}</ul>
        </SectionCard>
      </div>
    </>
  );
}
