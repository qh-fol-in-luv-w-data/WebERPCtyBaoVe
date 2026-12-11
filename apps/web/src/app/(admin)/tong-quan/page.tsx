import { Suspense } from "react";
import { createLoader, parseAsStringLiteral } from "nuqs/server";
import { PageHeader } from "@/components/patterns/page-header";
import { PanelBoundary } from "@/components/patterns/panel-boundary";
import { getCtx } from "@/lib/data/context";
import { DASHBOARD_RANGES, DEFAULT_DASHBOARD_RANGE } from "@/lib/domain/dashboard-range";
import { can } from "@/lib/domain/permissions";
import { CertsPanel, CompliancePanel, ExceptionsPanel, KpiPanel, PanelSkeleton } from "./panels";

export const metadata = { title: "Tổng quan" };

const loadParams = createLoader({ khoang: parseAsStringLiteral(DASHBOARD_RANGES).withDefault(DEFAULT_DASHBOARD_RANGE) });

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getCtx("dashboard.read");
  const { khoang } = loadParams(await searchParams);
  const patrol = can(ctx.user, "patrol.read");
  return (
    <>
      <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />
      <PanelBoundary title="Chỉ số chính">
        <Suspense fallback={<PanelSkeleton label="chỉ số chính" className="h-28" />}><KpiPanel ctx={ctx} /></Suspense>
      </PanelBoundary>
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
