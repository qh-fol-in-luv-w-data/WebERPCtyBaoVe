import { Suspense } from "react";
import { createLoader, parseAsStringLiteral } from "nuqs/server";
import { PageHeader } from "@/components/patterns/page-header";
import { PanelBoundary } from "@/components/patterns/panel-boundary";
import { getCtx } from "@/lib/data/context";
import { DASHBOARD_RANGES, DEFAULT_DASHBOARD_RANGE } from "@/lib/domain/dashboard-range";
import { can } from "@/lib/domain/permissions";
import Link from "next/link";
import { CONTRACT_TYPE_LABEL } from "@/components/contract/contract-status";
import { SectionCard } from "@/components/patterns/section-card";
import { ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
import { formatDate } from "@/lib/domain/format";
import { AcknowledgeButton } from "../hop-dong/contract-actions";
import { CertsPanel, CompliancePanel, ExceptionsPanel, KpiPanel, OverdueAbsencesPanel, PanelSkeleton } from "./panels";

export const metadata = { title: "Tổng quan" };

const loadParams = createLoader({ khoang: parseAsStringLiteral(DASHBOARD_RANGES).withDefault(DEFAULT_DASHBOARD_RANGE) });

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getCtx("dashboard.read");
  const { khoang } = loadParams(await searchParams);
  const patrol = can(ctx.user, "patrol.read");
  if (can(ctx.user, "contract.read")) ensureContractReminders(ctx);
  const reminders = myReminders(ctx);
  return (
    <>
      <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />
      {reminders.length > 0 && (
        <SectionCard title={`Hợp đồng sắp hết hạn cần bạn xử lý (${reminders.length})`}>
          <ul className="divide-y text-sm">{reminders.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div><Link className="font-mono font-medium text-accent-foreground hover:underline" href={r.href}>{r.contractNo}</Link> · {r.partyName}
                <span className="block text-[13px] text-muted-foreground">{CONTRACT_TYPE_LABEL[r.contractType]} · hết hạn {r.effectiveTo ? formatDate(r.effectiveTo) : "—"}</span></div>
              <AcknowledgeButton id={r.id} />
            </li>
          ))}</ul>
        </SectionCard>
      )}
      <PanelBoundary title="Chỉ số chính">
        <Suspense fallback={<PanelSkeleton label="chỉ số chính" className="h-28" />}><KpiPanel ctx={ctx} /></Suspense>
      </PanelBoundary>
      {can(ctx.user, "shift.read") && (
        <PanelBoundary title="Ca vắng chưa có người thay">
          <Suspense fallback={null}><OverdueAbsencesPanel ctx={ctx} /></Suspense>
        </PanelBoundary>
      )}
      {patrol && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <PanelBoundary title="Tuân thủ tuần tra theo mục tiêu">
            <Suspense key={khoang} fallback={<PanelSkeleton label="biểu đồ tuân thủ" />}><CompliancePanel ctx={ctx} range={khoang} /></Suspense>
          </PanelBoundary>
          <PanelBoundary title="Ngoại lệ hôm nay">
            <Suspense fallback={<PanelSkeleton label="ngoại lệ" />}><ExceptionsPanel ctx={ctx} /></Suspense>
          </PanelBoundary>
        </div>
      )}
      {can(ctx.user, "employee.read") && (
        <PanelBoundary title="Chứng chỉ nghiệp vụ bảo vệ cần gia hạn">
          <Suspense fallback={<PanelSkeleton label="chứng chỉ cần gia hạn" />}><CertsPanel ctx={ctx} /></Suspense>
        </PanelBoundary>
      )}
    </>
  );
}
