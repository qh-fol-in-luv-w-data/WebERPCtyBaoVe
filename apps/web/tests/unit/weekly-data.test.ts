import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  commanderWeeks, getWeeklyForm, getWeeklyReport, getWeeklyTemplates, listWeeklyReports, reviewWeeklyReport, saveWeeklyDraft, submitWeeklyReport, updateWeeklyTemplate,
} from "@/lib/data/weekly-reports";
import type { WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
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
});
