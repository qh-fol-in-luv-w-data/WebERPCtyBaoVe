import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems, setActionItemStatus } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  commanderWeeks, ensureWeeklyReminders, getWeeklyForm, getWeeklyReport, getWeeklyTemplates, listWeeklyReports, reviewWeeklyReport, saveWeeklyDraft, submitWeeklyReport, updateWeeklyTemplate, weekOptions,
} from "@/lib/data/weekly-reports";
import type { WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, getNow, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const S = IDS.sites;
const W1 = "2026-11-30";
const cmd = () => ctxFor(U.commanderS1);
const mgr = () => ctxFor(U.managerHn);
const filled = (over: Partial<WeeklyFormInput> = {}): WeeklyFormInput => {
  const f = getWeeklyForm(cmd(), W1);
  return {
    answers: Object.fromEntries(f.items.map((i) => [i.id, { value: i.itemType === "checkbox" ? "ok" : i.itemType === "text" ? "Ổn định" : "3", note: "" }])),
    backlog: f.backlog.map((b) => ({ actionItemId: b.item.id, decision: "carry" as const, note: "Chờ cấp vật tư" })), newItems: [], recommendation: "", ...over,
  };
};
const reportId = () => getDb().weeklyReports.find((r) => r.siteId === S.s1 && r.weekStart === W1)!.id;

describe("data/weekly-reports", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("quản lý thấy mọi mục tiêu trong phạm vi kể cả chưa nộp; nhắc quá hạn ghi hộp thư một lần", () => {
    const rows = listWeeklyReports(mgr(), { weekStart: W1 });
    expect(rows.map((r) => [r.siteId, r.state])).toEqual([[S.s1, "overdue"], [S.s2, "submitted"], [S.s3, "reviewed"]]);
    expect(rows[0]!.remindedAt).not.toBeNull();
    listWeeklyReports(mgr(), { weekStart: W1 });
    const reminders = getDb().outbox.filter((m) => m.kind === "weekly_report_reminder");
    expect(reminders.map((m) => m.relatedId).sort()).toEqual([`${S.s1}:${W1}`, `${S.s4}:${W1}`]);
    const late = listWeeklyReports(ctxFor(U.admin), { weekStart: W1 }).find((r) => r.siteId === S.s5)!;
    expect(late.lateDays).toBe(1);
  });
  it("form của chỉ huy: mọi việc còn mở của mục tiêu là tồn đọng; chỉ đóng được việc của mình", () => {
    const f = getWeeklyForm(cmd(), W1);
    expect(f).toMatchObject({ state: "overdue", editable: true });
    expect(f.backlog.map((b) => [b.item.title, b.canClose])).toEqual([["Thay bóng đèn hỏng khu bãi xe B2", true]]);
    expect(() => getWeeklyForm(cmd(), "2026-12-01")).toThrow(NotFoundError);
    expect(() => getWeeklyForm(cmd(), "rac")).toThrow(NotFoundError);
    expect(getWeeklyForm(cmd(), "2026-12-07")).toMatchObject({ state: "not_open", editable: false });
    expect(() => getWeeklyForm(mgr(), W1)).toThrow(ForbiddenError);
  });
  it("lưu nháp rồi mở lại thấy nội dung; nháp quá hạn vẫn là quá hạn", () => {
    expect(saveWeeklyDraft(cmd(), W1, { ...filled(), answers: { "wi-7": { value: "Đang viết dở", note: "" } }, backlog: [] }).ok).toBe(true);
    const f = getWeeklyForm(cmd(), W1);
    expect(f.values.answers["wi-7"]).toEqual({ value: "Đang viết dở", note: "" });
    expect(f.state).toBe("overdue");
  });
  it("nộp: thiếu quyết định tồn đọng bị chặn; chuyển tuần giữ việc mở và tăng số tuần tồn; việc mới thành việc cần xử lý", () => {
    expect(submitWeeklyReport(cmd(), W1, filled({ backlog: [] }))).toMatchObject({ ok: false, fieldErrors: { "backlog.0.decision": expect.any(String) } });
    const res = submitWeeklyReport(cmd(), W1, filled({ newItems: [{ title: "Xin cấp 2 bộ đàm mới", dueDate: "2026-12-20" }], recommendation: "Cấp thêm bộ đàm" }));
    expect(res.ok).toBe(true);
    const d = getWeeklyReport(mgr(), reportId());
    expect(d).toMatchObject({ state: "submitted", lateDays: 4, can: { review: true } });
    expect(d.backlog[0]).toMatchObject({ decision: "carry", note: "Chờ cấp vật tư", carriedWeeks: 2 });
    expect(d.newItems.map((i) => i.title)).toEqual(["Xin cấp 2 bộ đàm mới"]);
    expect(getDb().actionItems.at(-1)).toMatchObject({ sourceType: "weekly_report", siteId: S.s1, assigneeUserId: U.commanderS1 });
    setNow("2026-12-11T08:00:00+07:00");
    expect(getWeeklyForm(cmd(), "2026-12-07").backlog.map((b) => b.item.title)).toEqual(["Thay bóng đèn hỏng khu bãi xe B2", "Xin cấp 2 bộ đàm mới"]);
    expect(submitWeeklyReport(cmd(), W1, filled())).toMatchObject({ ok: false, error: "Báo cáo tuần này đã nộp." });
  });
  it("xử lý xong trong báo cáo thì đóng việc; không đóng hộ việc giao cho người khác", () => {
    const item = getDb().actionItems.find((a) => a.title.startsWith("Thay bóng"))!;
    item.assigneeUserId = U.managerHn;
    const done = filled({ backlog: [{ actionItemId: item.id, decision: "done", note: "Đã thay 3 bóng" }] });
    expect(submitWeeklyReport(cmd(), W1, done)).toMatchObject({ ok: false, fieldErrors: { "backlog.0.decision": "Việc này giao cho người khác, chỉ chuyển tuần được" } });
    expect(item.status).toBe("open");
    item.assigneeUserId = U.commanderS1;
    expect(submitWeeklyReport(cmd(), W1, done).ok).toBe(true);
    expect(item).toMatchObject({ status: "done", resolution: "Đã thay 3 bóng", closedBy: U.commanderS1 });
  });
  it("duyệt; trả lại thì chỉ huy sửa và nộp lại, không tạo trùng việc mới", () => {
    submitWeeklyReport(cmd(), W1, filled({ newItems: [{ title: "Xin cấp 2 bộ đàm mới", dueDate: "2026-12-20" }] }));
    const id = reportId();
    expect(() => reviewWeeklyReport(cmd(), id, { decision: "approve", note: "" })).toThrow(ForbiddenError);
    expect(reviewWeeklyReport(mgr(), id, { decision: "return", note: "" })).toMatchObject({ ok: false });
    expect(reviewWeeklyReport(mgr(), id, { decision: "return", note: "Ghi rõ ca thiếu người" }).ok).toBe(true);
    const again = getWeeklyForm(cmd(), W1);
    expect(again).toMatchObject({ editable: true, returnedNote: "Ghi rõ ca thiếu người" });
    expect(again.backlog).toHaveLength(1);
    const n = getDb().actionItems.length;
    expect(submitWeeklyReport(cmd(), W1, filled()).ok).toBe(true);
    expect(getDb().actionItems).toHaveLength(n);
    expect(reviewWeeklyReport(mgr(), id, { decision: "approve", note: "Tốt" }).ok).toBe(true);
    expect(getWeeklyReport(mgr(), id)).toMatchObject({ state: "reviewed", reviewNote: "Tốt", reviewerName: "Quản lý CN Hà Nội", can: { review: false } });
    expect(listActionItems(mgr(), { weeklyReportId: id })).toHaveLength(1);
  });
  it("sửa mẫu đã dùng tạo phiên bản mới, báo cáo cũ giữ mẫu cũ (Q28)", () => {
    const items = [{ itemType: "checkbox", content: "Đủ quân số", required: true }];
    expect(() => updateWeeklyTemplate(mgr(), { name: "Mẫu mới", items })).toThrow(ForbiddenError);
    expect(updateWeeklyTemplate(ctxFor(U.admin), { name: "Mẫu mới", items }).ok).toBe(true);
    expect(getWeeklyTemplates(ctxFor(U.admin)).map((t) => [t.version, t.active])).toEqual([[2, true], [1, false]]);
    expect(getWeeklyForm(cmd(), W1).items).toHaveLength(1);
    expect(getWeeklyReport(mgr(), `wr-${S.s3}-${W1}`).answers).toHaveLength(8);
    updateWeeklyTemplate(ctxFor(U.admin), { name: "Mẫu sửa tiếp", items });
    expect(getWeeklyTemplates(ctxFor(U.admin))).toHaveLength(2); // bản 2 chưa dùng: sửa tại chỗ
  });
  it("danh sách tuần của chỉ huy: tuần này, tuần trước, và tuần cũ đã có báo cáo", () => {
    expect(commanderWeeks(cmd()).map((w) => [w.weekStart, w.state])).toEqual([
      ["2026-12-07", "not_open"], [W1, "overdue"], ["2026-11-23", "reviewed"],
    ]);
  });
  it("tuần bỏ lỡ và báo cáo bị trả lại còn trong danh sách sau nhiều tuần; mỗi tuần quá hạn nhắc một lần, bị trả lại không nhắc", () => {
    setNow("2026-12-31T08:00:00+07:00");
    Object.assign(getDb().weeklyReports.find((r) => r.siteId === S.s1 && r.weekStart === "2026-11-23")!, { status: "draft", returnedAt: "2026-12-30T09:00:00+07:00", reviewNote: "Ghi rõ ca thiếu" });
    expect(commanderWeeks(cmd()).map((w) => [w.weekStart, w.state])).toEqual([
      ["2026-12-28", "not_open"], ["2026-12-21", "overdue"], ["2026-12-14", "overdue"], ["2026-12-07", "overdue"], [W1, "overdue"], ["2026-11-23", "returned"],
    ]);
    ensureWeeklyReminders(getDb(), getNow());
    ensureWeeklyReminders(getDb(), getNow());
    const of = getDb().outbox.filter((m) => m.kind === "weekly_report_reminder" && m.relatedId!.startsWith(`${S.s1}:`)).map((m) => m.relatedId);
    expect(of).toEqual([W1, "2026-12-07", "2026-12-14", "2026-12-21"].map((w) => `${S.s1}:${w}`));
    expect(weekOptions(mgr())).toEqual(["2026-12-28", "2026-12-21", "2026-12-14", "2026-12-07", W1, "2026-11-23"]);
  });
  it("trả lại báo cáo nộp đúng hạn: trạng thái Trả lại, nộp lại không thành nộp trễ", () => {
    const wk = "2026-12-07";
    setNow("2026-12-13T20:00:00+07:00");
    const body = () => { const f = getWeeklyForm(cmd(), wk); return { ...filled(), backlog: f.backlog.map((b) => ({ actionItemId: b.item.id, decision: "carry" as const, note: "Chờ cấp vật tư" })) }; };
    const res = submitWeeklyReport(cmd(), wk, body());
    const id = res.ok ? res.data.id : "";
    setNow("2026-12-15T09:00:00+07:00");
    expect(reviewWeeklyReport(mgr(), id, { decision: "return", note: "Ghi rõ ca thiếu người" }).ok).toBe(true);
    expect(listWeeklyReports(mgr(), { weekStart: wk }).find((r) => r.siteId === S.s1)).toMatchObject({ state: "returned", lateDays: 0, remindedAt: null });
    expect(getWeeklyForm(cmd(), wk)).toMatchObject({ state: "returned", editable: true });
    expect(submitWeeklyReport(cmd(), wk, body()).ok).toBe(true);
    expect(getWeeklyReport(mgr(), id)).toMatchObject({ state: "submitted", lateDays: 0, submittedAt: "2026-12-15T09:00:00+07:00" });
  });
  it("đổi mẫu không làm mất câu trả lời của nháp và báo cáo bị trả lại (Q28)", () => {
    const items = [{ itemType: "checkbox", content: "Đủ quân số", required: true }];
    saveWeeklyDraft(cmd(), W1, { ...filled(), answers: { "wi-7": { value: "Đang viết dở", note: "" } }, backlog: [] });
    expect(updateWeeklyTemplate(ctxFor(U.admin), { name: "Mẫu mới", items }).ok).toBe(true);
    expect(getWeeklyForm(cmd(), W1).items).toHaveLength(8);
    expect(getWeeklyForm(cmd(), W1).values.answers["wi-7"]!.value).toBe("Đang viết dở");
    expect(submitWeeklyReport(cmd(), W1, filled()).ok).toBe(true);
    expect(getWeeklyReport(mgr(), reportId()).templateVersion).toBe(1);
    reviewWeeklyReport(mgr(), reportId(), { decision: "return", note: "Bổ sung" });
    expect(getWeeklyForm(cmd(), W1).items).toHaveLength(8);
    setNow("2026-12-11T08:00:00+07:00");
    expect(getWeeklyForm(cmd(), "2026-12-07").items).toHaveLength(1); // báo cáo mới dùng mẫu mới
  });
  it("việc khảo sát: báo xong trong báo cáo tuần chỉ tới Chờ xác nhận, vẫn là tồn đọng tuần sau (Q4)", () => {
    const item = getDb().actionItems.find((a) => a.sourceType === "survey")!;
    Object.assign(item, { siteId: S.s1, assigneeUserId: U.commanderS1, status: "in_progress" });
    const body = filled();
    body.backlog = body.backlog.map((b) => (b.actionItemId === item.id ? { ...b, decision: "done" as const, note: "Đã bổ sung người ca đêm" } : b));
    expect(submitWeeklyReport(cmd(), W1, body).ok).toBe(true);
    expect(item).toMatchObject({ status: "pending_confirm", resolution: "Đã bổ sung người ca đêm", reportedBy: U.commanderS1 });
    expect(getWeeklyReport(mgr(), reportId()).backlog.find((b) => b.id === item.id)).toMatchObject({ decision: "done", pending: true });
    expect(listWeeklyReports(mgr(), { weekStart: W1 })[0]!.backlog).toBe(2);
    setNow("2026-12-11T08:00:00+07:00");
    const next = getWeeklyForm(cmd(), "2026-12-07");
    const i = next.backlog.findIndex((b) => b.item.id === item.id);
    expect(next.backlog[i]).toMatchObject({ canClose: false, item: { status: "pending_confirm" } });
    expect(next.values.backlog[i]).toEqual({ actionItemId: item.id, decision: "carry", note: "Đã báo xong, chờ quản lý xác nhận" });
    const bad = { ...filled(), backlog: next.values.backlog.map((b) => ({ ...b, decision: "done" as const, note: "Báo lại lần nữa" })) };
    expect(submitWeeklyReport(cmd(), "2026-12-07", bad)).toMatchObject({ ok: false, fieldErrors: { [`backlog.${i}.decision`]: expect.stringContaining("chờ quản lý xác nhận") } });
  });
  it("việc khảo sát báo xong trong báo cáo rồi bị quản lý trả lại: lại tính là tồn đọng, đóng hẳn thì hết (Q4)", () => {
    const item = getDb().actionItems.find((a) => a.sourceType === "survey")!;
    Object.assign(item, { siteId: S.s1, assigneeUserId: U.commanderS1, status: "in_progress" });
    const body = filled();
    body.backlog = body.backlog.map((b) => (b.actionItemId === item.id ? { ...b, decision: "done" as const, note: "Đã bổ sung người ca đêm" } : b));
    expect(submitWeeklyReport(cmd(), W1, body).ok).toBe(true);
    const seen = () => ({ count: listWeeklyReports(mgr(), { weekStart: W1 })[0]!.backlog, row: getWeeklyReport(mgr(), reportId()).backlog.find((b) => b.id === item.id) });
    expect(seen()).toMatchObject({ count: 2, row: { pending: true, outcome: "Đã báo xong, chờ xác nhận" } });
    expect(setActionItemStatus(mgr(), item.id, { status: "in_progress", resolution: "Chưa thấy danh sách ca" }).ok).toBe(true);
    expect(seen()).toMatchObject({ count: 2, row: { pending: true, outcome: "Đã báo xong, nay đang mở lại" } });
    setActionItemStatus(cmd(), item.id, { status: "pending_confirm", resolution: "Đã gửi danh sách ca" });
    expect(setActionItemStatus(mgr(), item.id, { status: "done", resolution: "" }).ok).toBe(true);
    expect(seen()).toMatchObject({ count: 1, row: { pending: false, outcome: "Đã xử lý xong" } });
  });
  it("chi tiết liệt kê sự cố xảy ra trong tuần của đúng mục tiêu", () => {
    const db = getDb();
    const base = { projectId: IDS.projects.p1, submissionId: null, reportedBy: "", severity: "low" as const, incidentType: "Khác", description: "x", status: "open" as const };
    db.incidents.push({ ...base, id: "inc-901", siteId: S.s3, occurredAt: "2026-12-06T23:30:00+07:00" }, { ...base, id: "inc-902", siteId: S.s3, occurredAt: "2026-12-07T00:10:00+07:00" }, { ...base, id: "inc-903", siteId: S.s2, occurredAt: "2026-12-01T08:00:00+07:00" });
    const ids = getWeeklyReport(mgr(), `wr-${S.s3}-${W1}`).incidents!.map((i) => i.id);
    expect(ids).toContain("inc-901");
    expect(ids).not.toContain("inc-902");
    expect(ids).not.toContain("inc-903");
    expect(getWeeklyReport(mgr(), `wr-${S.s3}-${W1}`).incidents!.at(-1)).toMatchObject({ code: "SC-901" });
  });
});
