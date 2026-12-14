import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems, setActionItemStatus } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { assignIncidentAction, getIncident, incidentFormOptions, listIncidents, reportIncident, resolveIncident } from "@/lib/data/incidents";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const S = IDS.sites;
const input = {
  siteId: S.s1, patrolPointId: "pt-1-2", incidentType: "Mất trộm, mất tài sản", severity: "high", occurredDate: "2026-12-10", occurredTime: "20:15",
  narrative: "Khách báo mất xe máy tại bãi B1, camera thấy người lạ dắt xe.", personsInvolved: "", witnesses: "Anh An (bảo vệ)", damage: "01 xe máy", actionsTaken: "Phong tỏa lối ra", authoritiesNotified: "Công an phường", attachments: ["camera-b1.mp4"],
};
const report = (user: string, over: Record<string, unknown> = {}) => reportIncident(ctxFor(user), { ...input, ...over });

describe("data/incidents", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách theo phạm vi, mới nhất trước; nhân sự không có quyền", () => {
    const rows = listIncidents(ctxFor(U.managerHn));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => [S.s1, S.s2, S.s3].includes(r.siteId as never))).toBe(true);
    const times = rows.map((r) => Date.parse(r.occurredAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(() => listIncidents(ctxFor(U.hr))).toThrow(ForbiddenError);
  });
  it("chỉ huy báo sự cố của mục tiêu mình: lưu biên bản, người báo là hồ sơ nhân viên", () => {
    const res = report(U.commanderS1);
    if (!res.ok) throw new Error(res.error);
    const d = getIncident(ctxFor(U.commanderS1), res.data.id);
    expect(d.incident).toMatchObject({ status: "open", severity: "high", siteId: S.s1, projectId: IDS.projects.p1, occurredAt: "2026-12-10T20:15:00+07:00", submissionId: null });
    expect(d.incident.details).toMatchObject({ witnesses: "Anh An (bảo vệ)", attachments: ["camera-b1.mp4"] });
    expect(d.pointName).toBe("Bãi xe");
    expect(d.reporterName).toBe(ctxFor(U.commanderS1).user.displayName);
    expect(d.can).toEqual({ assign: false, resolve: false });
    expect(getDb().audit.some((a) => a.action === "incident.create" && a.entityId === res.data.id)).toBe(true);
    expect(d.items).toMatchObject([{ title: "Khắc phục: Mất trộm, mất tài sản", assigneeUserId: U.commanderS1, dueDate: "2026-12-11", status: "open" }]); // Q5: mức Cao, hạn 1 ngày
    expect(() => report(U.commanderS1, { siteId: S.s2 })).toThrow(ForbiddenError);
  });
  it("quản trị không có hồ sơ: ghi tên tài khoản; giờ tương lai và điểm khác mục tiêu bị chặn", () => {
    const res = report(U.admin);
    if (!res.ok) throw new Error(res.error);
    expect(getIncident(ctxFor(U.admin), res.data.id).reporterName).toBe("Quản trị hệ thống");
    expect(report(U.admin, { occurredTime: "22:00" })).toMatchObject({ ok: false, fieldErrors: { occurredTime: "Thời điểm xảy ra không được sau hiện tại" } });
    expect(report(U.admin, { patrolPointId: "pt-2-1" })).toMatchObject({ ok: false, fieldErrors: { patrolPointId: "Điểm này không thuộc mục tiêu đã chọn" } });
    expect(report(U.admin, { incidentType: "Bịa ra" })).toMatchObject({ ok: false, fieldErrors: { incidentType: "Chọn loại sự cố" } });
  });
  it("báo → giao thêm việc → đóng các việc → đóng sự cố; còn việc mở thì không đóng được", () => {
    const res = report(U.commanderS1);
    const id = res.ok ? res.data.id : "";
    const mgr = ctxFor(U.managerHn);
    const assigned = assignIncidentAction(mgr, id, { title: "Trích xuất camera và báo công an", description: "", assigneeUserId: U.commanderS1, dueDate: "2026-12-12" });
    expect(assigned.ok).toBe(true);
    expect(getIncident(mgr, id).incident.status).toBe("in_progress");
    expect(resolveIncident(mgr, id, { resolution: "Đã xử lý xong" })).toEqual({ ok: false, error: "Còn 2 việc chưa xong. Hoàn thành hoặc hủy các việc trước khi đóng sự cố." });
    const items = listActionItems(mgr, { incidentId: id });
    expect(items).toHaveLength(2);
    for (const it of items) expect(setActionItemStatus(ctxFor(U.commanderS1), it.id, { status: "done", resolution: "Đã nộp dữ liệu camera" }).ok).toBe(true);
    expect(() => resolveIncident(ctxFor(U.commanderS1), id, { resolution: "Đã xử lý xong" })).toThrow(ForbiddenError);
    expect(resolveIncident(mgr, id, { resolution: "" })).toMatchObject({ ok: false, fieldErrors: { resolution: expect.any(String) } });
    expect(resolveIncident(mgr, id, { resolution: "Công an đã thu hồi xe" }).ok).toBe(true);
    expect(getIncident(mgr, id).incident).toMatchObject({ status: "resolved", resolution: "Công an đã thu hồi xe", resolvedAt: DEMO_NOW });
    expect(resolveIncident(mgr, id, { resolution: "Đóng lần nữa" })).toMatchObject({ ok: false });
    expect(assignIncidentAction(mgr, id, { title: "Việc thêm sau", description: "", assigneeUserId: U.managerHn, dueDate: "2026-12-12" })).toMatchObject({ ok: false, error: "Sự cố đã đóng, không giao thêm việc." });
    // Mở lại một việc thì sự cố không còn là đã xử lý, và có dấu vết trong Hoạt động
    expect(setActionItemStatus(mgr, items[0]!.id, { status: "open", resolution: "" }).ok).toBe(true);
    const again = getIncident(mgr, id);
    expect(again.incident.status).toBe("in_progress");
    expect(again.incident.resolution).toBeUndefined();
    expect(again.can.resolve).toBe(true);
    expect(again.activity[0]).toMatchObject({ action: "incident.reopen" });
  });
  it("sự cố từ tuần tra có ảnh; ngoài phạm vi và id lạ bị chặn", () => {
    const fromPatrol = getDb().incidents.find((i) => i.submissionId && i.siteId === S.s4)!;
    expect(getIncident(ctxFor(U.admin), fromPatrol.id).photoUrls).toHaveLength(1);
    expect(() => getIncident(ctxFor(U.managerHn), fromPatrol.id)).toThrow(ForbiddenError);
    expect(() => getIncident(ctxFor(U.admin), "inc-khong-co")).toThrow(NotFoundError);
  });
  it("lựa chọn của form chỉ gồm mục tiêu trong phạm vi", () => {
    expect(incidentFormOptions(ctxFor(U.commanderS1)).sites.map((s) => s.value)).toEqual([S.s1]);
    expect(incidentFormOptions(ctxFor(U.commanderS1)).points[S.s1]).toHaveLength(4);
  });
});
