import { beforeEach, describe, expect, it } from "vitest";
import { assigneeOptions, createActionItem, listActionItems, reassignActionItem, setActionItemStatus } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { resolveAccessToken } from "@/lib/data/reports";
import { DEMO_NOW, DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const S = IDS.sites;
const valid = { title: "Sửa rào chắn cổng sau", description: "", assigneeUserId: U.managerHn, dueDate: "2026-12-15" };
const idOf = (title: string) => getDb().actionItems.find((a) => a.title.startsWith(title))!.id;

describe("data/action-items", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách theo phạm vi; quá hạn lên đầu; kế toán không có quyền", () => {
    const rows = listActionItems(ctxFor(U.commanderS1), { statuses: ["open", "in_progress"] });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.siteId === S.s1)).toBe(true);
    expect(rows[0]).toMatchObject({ title: "Thay bóng đèn hỏng khu bãi xe B2", overdue: true, carriedWeeks: 1, canUpdate: true, canManage: false });
    expect(listActionItems(ctxFor(U.managerHn), {}).some((r) => r.siteId === S.s5)).toBe(false);
    expect(() => listActionItems(ctxFor(U.accountant), {})).toThrow(ForbiddenError);
  });
  it("link nguồn: khảo sát trỏ tới phản hồi", () => {
    const row = listActionItems(ctxFor(U.admin), { sourceType: "survey" })[0]!;
    expect(row.sourceHref).toBe("/khao-sat/phan-hoi/sr-1");
    expect(listActionItems(ctxFor(U.admin), { surveyResponseId: "sr-1" })).toHaveLength(1);
  });
  it("tạo việc: kiểm phạm vi, người nhận phải phụ trách mục tiêu, hạn không trước hôm nay", () => {
    const ctx = ctxFor(U.managerHn);
    expect(() => createActionItem(ctx, valid, { siteId: S.s5, sourceType: "manual" })).toThrow(ForbiddenError);
    expect(() => createActionItem(ctxFor(U.commanderS1), valid, { siteId: S.s1, sourceType: "manual" })).toThrow(ForbiddenError);
    expect(createActionItem(ctx, { ...valid, assigneeUserId: U.commanderS1 }, { siteId: S.s3, sourceType: "manual" })).toMatchObject({ ok: false, fieldErrors: { assigneeUserId: "Người này không phụ trách mục tiêu" } });
    expect(createActionItem(ctx, { ...valid, dueDate: "2026-12-09" }, { siteId: S.s1, sourceType: "manual" })).toMatchObject({ ok: false, fieldErrors: { dueDate: "Hạn không được trước hôm nay (10/12/2026)" } });
    const n = getDb().actionItems.length;
    const res = createActionItem(ctx, valid, { siteId: S.s1, sourceType: "manual" });
    expect(res.ok).toBe(true);
    const created = getDb().actionItems.at(-1)!;
    expect(created).toMatchObject({ code: `VX-${String(n + 1).padStart(4, "0")}`, status: "open", createdBy: U.managerHn, projectId: IDS.projects.p1 });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "action_item.create", entityId: created.id });
  });
  it("người được giao hoàn thành việc của mình, không đụng được việc của người khác", () => {
    const cmd = ctxFor(U.commanderS1);
    const id = idOf("Thay bóng đèn");
    expect(setActionItemStatus(cmd, id, { status: "done", resolution: "" })).toMatchObject({ ok: false, fieldErrors: { resolution: "Ghi kết quả xử lý (ít nhất 5 ký tự)" } });
    expect(setActionItemStatus(cmd, id, { status: "cancelled", resolution: "Không cần nữa" })).toMatchObject({ ok: false });
    expect(setActionItemStatus(cmd, id, { status: "done", resolution: "Đã thay 3 bóng" }).ok).toBe(true);
    expect(getDb().actionItems.find((a) => a.id === id)).toMatchObject({ status: "done", closedBy: U.commanderS1, resolution: "Đã thay 3 bóng" });
    const other = createActionItem(ctxFor(U.managerHn), valid, { siteId: S.s1, sourceType: "manual" });
    expect(() => setActionItemStatus(cmd, other.ok ? other.data.id : "", { status: "done", resolution: "Đã làm xong" })).toThrow(ForbiddenError);
    expect(() => setActionItemStatus(cmd, "khong-co", { status: "done", resolution: "Đã làm xong" })).toThrow(NotFoundError);
  });
  it("quản lý mở lại việc đã đóng: xóa dấu đóng, giữ audit; giao lại cho người khác", () => {
    const ctx = ctxFor(U.managerHn);
    const id = idOf("Bổ sung 2 bình");
    expect(setActionItemStatus(ctx, id, { status: "open", resolution: "" }).ok).toBe(true);
    expect(getDb().actionItems.find((a) => a.id === id)).toMatchObject({ status: "open", closedAt: null, resolution: null });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "action_item.status", before: { status: "done" }, after: { status: "open" } });
    expect(reassignActionItem(ctx, id, { assigneeUserId: U.managerHn, dueDate: "2026-12-20" }).ok).toBe(true);
    expect(getDb().actionItems.find((a) => a.id === id)).toMatchObject({ assigneeUserId: U.managerHn, dueDate: "2026-12-20" });
  });
  it("người nhận hợp lệ theo mục tiêu", () => {
    expect(assigneeOptions(getDb(), S.s1).map((o) => o.value)).toEqual([U.commanderS1, U.managerHn, U.admin]);
    expect(assigneeOptions(getDb(), S.s5).map((o) => o.value)).toEqual([U.admin]);
    expect(assigneeOptions(getDb(), S.s4).map((o) => o.value)).toEqual([U.managerHn, U.admin]);
  });
  it("token khảo sát không mở được trang báo cáo /r", () => {
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.surveyOpen, new Date(DEMO_NOW))).toBeNull();
  });
});
