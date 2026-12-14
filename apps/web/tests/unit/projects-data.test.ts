import { beforeEach, describe, expect, it } from "vitest";
import { createSite } from "@/lib/data/customers";
import { ForbiddenError } from "@/lib/data/errors";
import { createProject, endProject, freeSiteOptions, getProject, listProjects } from "@/lib/data/projects";
import { runSurveySchedules } from "@/lib/data/surveys";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { ensureSlotsFor, getDb, getNow, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const mgr = () => ctxFor(IDS.users.managerHn);
const P1 = IDS.projects.p1;
const newSite = () => { const r = createSite(mgr(), "c-01", { name: "An Phú Plaza (demo)", address: "Tây Hồ, Hà Nội", branchId: IDS.branches.hn, lat: "21.06", lng: "105.82" }); if (!r.ok) throw new Error(r.error); return r.data.id; };
const values = (siteIds: string[], over = {}) => ({ name: "Bảo vệ An Phú 2027", serviceType: "Tòa nhà", startDate: "2027-01-01", endDate: "", siteIds, ...over });

describe("data/projects", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách và chi tiết theo phạm vi", () => {
    expect(listProjects(mgr()).map((p) => [p.code, p.sites, p.status])).toEqual([["DA01", 2, "active"], ["DA02", 1, "active"]]);
    expect(getProject(mgr(), P1)).toMatchObject({ customer: { code: "KH01" }, can: { write: true }, sites: [{ code: "S01", toDate: null }, { code: "S02" }] });
    expect(() => getProject(mgr(), IDS.projects.p3)).toThrow(ForbiddenError);
    expect(getProject(ctxFor(IDS.users.commanderS1), P1).sites.map((s) => s.code)).toEqual(["S01"]);
  });
  it("tạo dự án: chỉ nhận mục tiêu của khách hàng và chưa thuộc dự án nào; ngày bắt đầu sau hôm nay là sắp triển khai", () => {
    expect(freeSiteOptions(mgr(), "c-01")).toEqual([]);
    expect(createProject(mgr(), "c-01", values([IDS.sites.s1]))).toMatchObject({ ok: false, fieldErrors: { siteIds: "An Phú Tower (demo) đang thuộc dự án khác" } });
    const siteId = newSite();
    expect(freeSiteOptions(mgr(), "c-01").map((o) => o.value)).toEqual([siteId]);
    expect(createProject(mgr(), "c-02", values([siteId]))).toMatchObject({ ok: false, fieldErrors: { siteIds: "Có mục tiêu không thuộc khách hàng này" } });
    const r = createProject(mgr(), "c-01", values([siteId]));
    expect(r).toMatchObject({ ok: true, data: { code: "DA04" } });
    expect(getDb().projects.at(-1)).toMatchObject({ status: "planned", endDate: null, branchId: IDS.branches.hn });
    expect(freeSiteOptions(mgr(), "c-01")).toEqual([]);
    setNow("2027-01-01T08:00:00+07:00");
    expect(listProjects(mgr()).find((p) => p.code === "DA04")!.status).toBe("active");
  });
  it("kết thúc dự án chưa bắt đầu: không gửi khảo sát cuối dự án, mục tiêu được giải phóng", () => {
    const siteId = newSite();
    const r = createProject(mgr(), "c-01", values([siteId]));
    if (!r.ok) throw new Error(r.error);
    expect(endProject(mgr(), r.data.id).ok).toBe(true);
    const before = getDb().surveyInvitations.length;
    runSurveySchedules(getDb(), getNow());
    expect(getDb().surveyInvitations).toHaveLength(before);
    expect(endProject(mgr(), P1).ok).toBe(true); // dự án đã chạy thì vẫn gửi
    runSurveySchedules(getDb(), getNow());
    expect(getDb().surveyInvitations.slice(before).map((i) => [i.projectId, i.periodLabel])).toEqual([[P1, "END"]]);
    expect(freeSiteOptions(mgr(), "c-01").map((o) => o.value)).toContain(siteId);
  });
  it("kết thúc dự án: đóng mục tiêu, dừng lịch tuần tra từ mai, ô hôm nay giữ nguyên; không kết thúc hai lần", () => {
    ensureSlotsFor("2026-12-10"); ensureSlotsFor("2026-12-11");
    const today = getDb().slots.filter((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-10").length;
    expect(() => endProject(ctxFor(IDS.users.commanderS1), P1)).toThrow(ForbiddenError);
    expect(endProject(mgr(), P1).ok).toBe(true);
    const db = getDb();
    expect(db.projects.find((p) => p.id === P1)).toMatchObject({ status: "ended", endDate: "2026-12-10" });
    expect(db.projectSites.filter((p) => p.projectId === P1).every((p) => p.toDate === "2026-12-10")).toBe(true);
    expect(db.slots.filter((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-11")).toHaveLength(0);
    expect(db.slots.filter((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-10")).toHaveLength(today);
    ensureSlotsFor("2026-12-12");
    expect(db.slots.some((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-12")).toBe(false);
    expect(endProject(mgr(), P1)).toEqual({ ok: false, error: "Dự án đã kết thúc trước đó." });
    expect(freeSiteOptions(mgr(), "c-01")).toHaveLength(2);
  });
});
