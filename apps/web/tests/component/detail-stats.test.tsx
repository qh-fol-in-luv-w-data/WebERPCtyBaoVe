// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PropertyGrid } from "@/components/patterns/property-grid";
import { siteStats } from "@/app/(admin)/muc-tieu/[id]/site-stats";
import { reportStats } from "@/app/(admin)/bao-cao-ngay/[id]/report-stats";
import type { SiteDetail } from "@/lib/data/sites";

const site = (over: Partial<Record<string, unknown>> = {}) => ({
  site: { id: "s-01" }, points: [{}, {}, {}], compliance7d: 91.5, staff: [{}, {}], reports: [{ status: "draft" }, { status: "approved" }], ...over,
}) as unknown as Pick<SiteDetail, "site" | "points" | "compliance7d" | "staff" | "reports">;

describe("PropertyGrid", () => {
  it("dl nhãn trên giá trị; trống hiện Chưa có", () => {
    render(<PropertyGrid items={[{ label: "Email", value: null }, { label: "Điện thoại", value: "0912 000 111", mono: true }]} />);
    expect(screen.getByText("Email").tagName).toBe("DT");
    expect(screen.getByText("Chưa có")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("0912 000 111")).toHaveClass("font-mono");
  });
});

describe("siteStats", () => {
  it("4 ô, link đúng tab và lưới tuần tra theo mục tiêu", () => {
    const s = siteStats(site());
    expect(s.map((t) => [t.label, t.href])).toEqual([
      ["Điểm tuần tra", "?tab=tuan-tra"], ["Tuân thủ 7 ngày", "/tuan-tra?muc-tieu=s-01"], ["Nhân sự đang điều động", "?tab=nhan-su"], ["Báo cáo chờ duyệt", "?tab=bao-cao"],
    ]);
    expect(s[3]).toMatchObject({ value: "1", tone: "warning" });
  });
  it("chưa có số tuân thủ thì ô đó không có giá trị; không báo cáo chờ thì tone thường", () => {
    const s = siteStats(site({ compliance7d: null, reports: [] }));
    expect(s[1]!.value).toBeNull();
    expect(s[3]!.tone).toBe("default");
  });
});

describe("reportStats", () => {
  it("neo tới các phần của báo cáo, đếm link còn hiệu lực", () => {
    const s = reportStats({ incidents: [{}] as never, photos: [{}, {}] as never, guards: [{}, {}, {}] as never }, [{ state: "active" }, { state: "revoked" }]);
    expect(s.map((t) => [t.href, t.value])).toEqual([["#su-co", "1"], ["#anh", "2"], ["#bao-ve", "3"], ["#link-gui-kh", "1"]]);
    expect(s[0]!.tone).toBe("warning");
  });
});
