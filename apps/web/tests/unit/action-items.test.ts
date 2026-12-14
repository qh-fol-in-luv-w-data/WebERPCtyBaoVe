import { beforeEach, describe, expect, it } from "vitest";
import { assigneeOptions, createActionItem, defaultAssignee, ensureIncidentAction, listActionItems, reassignActionItem, setActionItemStatus } from "@/lib/data/action-items";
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
  it("việc khảo sát: báo xong → chờ xác nhận → trả lại → báo lại → xác nhận; người báo không tự xác nhận (Q4)", () => {
    const it = getDb().actionItems.find((a) => a.sourceType === "survey")!;
    Object.assign(it, { siteId: S.s1, assigneeUserId: U.commanderS1 });
    const cmd = ctxFor(U.commanderS1), mgr = ctxFor(U.managerHn);
    expect(setActionItemStatus(cmd, it.id, { status: "done", resolution: "Đã bổ sung người" })).toMatchObject({ ok: false });
    expect(setActionItemStatus(mgr, it.id, { status: "done", resolution: "Đã bổ sung người" })).toMatchObject({ ok: false });
    expect(setActionItemStatus(cmd, it.id, { status: "pending_confirm", resolution: "" })).toMatchObject({ ok: false, fieldErrors: { resolution: expect.any(String) } });
    expect(setActionItemStatus(cmd, it.id, { status: "pending_confirm", resolution: "Đã bổ sung người" }).ok).toBe(true);
    expect(it).toMatchObject({ status: "pending_confirm", reportedBy: U.commanderS1, resolution: "Đã bổ sung người", closedAt: null });
    expect(listActionItems(cmd, {}).find((r) => r.id === it.id)!.next).toEqual([]);
    expect(setActionItemStatus(cmd, it.id, { status: "done", resolution: "" })).toMatchObject({ ok: false });
    expect(reassignActionItem(mgr, it.id, { assigneeUserId: U.managerHn, dueDate: "2026-12-20" })).toMatchObject({ ok: false });
    expect(setActionItemStatus(mgr, it.id, { status: "in_progress", resolution: "" })).toMatchObject({ ok: false, fieldErrors: { resolution: "Ghi lý do trả lại (ít nhất 5 ký tự)" } });
    expect(setActionItemStatus(mgr, it.id, { status: "in_progress", resolution: "Chưa thấy danh sách ca" }).ok).toBe(true);
    expect(it).toMatchObject({ status: "in_progress", returnNote: "Chưa thấy danh sách ca", reportedBy: null });
    expect(setActionItemStatus(cmd, it.id, { status: "pending_confirm", resolution: "Đã gửi danh sách ca" }).ok).toBe(true);
    expect(setActionItemStatus(mgr, it.id, { status: "done", resolution: "" }).ok).toBe(true);
    expect(it).toMatchObject({ status: "done", closedBy: U.managerHn, resolution: "Đã gửi danh sách ca", reportedBy: U.commanderS1 });
    expect(getDb().audit.filter((a) => a.entityId === it.id && a.action === "action_item.status").map((a) => (a.after as { status: string }).status)).toEqual(["pending_confirm", "in_progress", "pending_confirm", "done"]);
  });
  it("quản lý tự báo xong việc khảo sát thì quản trị xác nhận; quản trị tự xác nhận được (Q4)", () => {
    const it = getDb().actionItems.find((a) => a.sourceType === "survey")!;
    const mgr = ctxFor(U.managerHn), admin = ctxFor(U.admin);
    expect(setActionItemStatus(mgr, it.id, { status: "pending_confirm", resolution: "Đã đổi đội trưởng" }).ok).toBe(true);
    expect(setActionItemStatus(mgr, it.id, { status: "done", resolution: "" })).toEqual({ ok: false, error: "Người báo xong không tự xác nhận được. Nhờ quản trị hoặc quản lý khác xác nhận." });
    expect(setActionItemStatus(admin, it.id, { status: "in_progress", resolution: "Bổ sung biên bản" }).ok).toBe(true);
    expect(setActionItemStatus(admin, it.id, { status: "pending_confirm", resolution: "Đã có biên bản" }).ok).toBe(true);
    expect(setActionItemStatus(admin, it.id, { status: "done", resolution: "" }).ok).toBe(true);
  });
  it("việc khảo sát: người được giao hoặc người báo xong không tự trả lại, không tự hủy; quản trị và quản lý khác thì được (Q4)", () => {
    const it = getDb().actionItems.find((a) => a.sourceType === "survey")!;
    const mgr = ctxFor(U.managerHn), cmd = ctxFor(U.commanderS1), admin = ctxFor(U.admin);
    const next = () => listActionItems(mgr, {}).find((r) => r.id === it.id)!.next;
    const noCancel = { ok: false, error: "Bạn được giao hoặc đã báo xong việc khảo sát này nên không tự hủy được. Nhờ quản trị hoặc quản lý khác hủy." };
    // Quản lý là người được giao
    expect(it.assigneeUserId).toBe(U.managerHn);
    expect(next()).toEqual(["open", "pending_confirm"]);
    expect(setActionItemStatus(mgr, it.id, { status: "cancelled", resolution: "Không cần nữa" })).toEqual(noCancel);
    setActionItemStatus(mgr, it.id, { status: "pending_confirm", resolution: "Đã đổi đội trưởng" });
    expect(next()).toEqual([]);
    expect(setActionItemStatus(mgr, it.id, { status: "in_progress", resolution: "Làm lại từ đầu" })).toEqual({ ok: false, error: "Bạn được giao hoặc đã báo xong việc khảo sát này nên không tự trả lại được. Nhờ quản trị hoặc quản lý khác trả lại." });
    expect(setActionItemStatus(mgr, it.id, { status: "cancelled", resolution: "Không cần nữa" })).toEqual(noCancel);
    expect(it.status).toBe("pending_confirm");
    // Giao cho chỉ huy sau khi bị trả lại: quản lý vẫn là người báo xong gần nhất
    Object.assign(it, { siteId: S.s1 });
    expect(setActionItemStatus(admin, it.id, { status: "in_progress", resolution: "Bổ sung biên bản" }).ok).toBe(true);
    expect(reassignActionItem(mgr, it.id, { assigneeUserId: U.commanderS1, dueDate: "2026-12-20" }).ok).toBe(true);
    expect(next()).not.toContain("cancelled");
    expect(setActionItemStatus(mgr, it.id, { status: "cancelled", resolution: "Không cần nữa" })).toEqual(noCancel);
    // Chỉ huy báo xong thì quản lý là người thứ hai
    expect(setActionItemStatus(cmd, it.id, { status: "pending_confirm", resolution: "Đã có biên bản" }).ok).toBe(true);
    expect(next()).toEqual(["done", "in_progress", "cancelled"]);
    expect(setActionItemStatus(mgr, it.id, { status: "cancelled", resolution: "Khách rút phản hồi" }).ok).toBe(true);
    expect(setActionItemStatus(admin, it.id, { status: "open", resolution: "" }).ok).toBe(true);
    expect(setActionItemStatus(admin, it.id, { status: "pending_confirm", resolution: "Đã có biên bản" }).ok).toBe(true);
    expect(setActionItemStatus(admin, it.id, { status: "cancelled", resolution: "Khách rút phản hồi" }).ok).toBe(true);
  });
  it("sự cố sinh đúng một việc; mở lại việc của sự cố đã đóng thì sự cố mở lại (Q5)", () => {
    const db = getDb();
    const incident = { id: "inc-x", siteId: S.s4, projectId: IDS.projects.p2, submissionId: null, reportedBy: "", occurredAt: DEMO_NOW, severity: "high" as const, incidentType: "Cháy nổ, chập điện", description: "Chập tủ điện", status: "open" as "open" | "in_progress" | "resolved" };
    db.incidents.push(incident);
    const first = ensureIncidentAction(db, incident, U.admin, new Date(DEMO_NOW));
    expect(ensureIncidentAction(db, incident, U.admin, new Date(DEMO_NOW))).toBe(first);
    expect(db.actionItems.filter((a) => a.incidentId === "inc-x")).toHaveLength(1);
    expect(first).toMatchObject({ title: "Khắc phục: Cháy nổ, chập điện", assigneeUserId: U.admin, dueDate: "2026-12-11", status: "open" });
    const admin = ctxFor(U.admin);
    setActionItemStatus(admin, first.id, { status: "done", resolution: "Đã thay tủ điện" });
    expect(incident.status).toBe("in_progress"); // xong việc chưa phải là đóng sự cố
    Object.assign(incident, { status: "resolved", resolvedAt: DEMO_NOW, resolution: "Đã an toàn" });
    setActionItemStatus(admin, first.id, { status: "open", resolution: "" });
    expect(incident.status).toBe("in_progress");
    expect(incident).not.toHaveProperty("resolution");
    expect(db.audit.at(-1)).toMatchObject({ action: "incident.reopen", entityId: "inc-x", before: { status: "resolved", resolution: "Đã an toàn" } });
  });
  it("người nhận hợp lệ theo mục tiêu", () => {
    expect(assigneeOptions(getDb(), S.s1).map((o) => o.value)).toEqual([U.commanderS1, U.managerHn, U.admin]);
    expect(assigneeOptions(getDb(), S.s5).map((o) => o.value)).toEqual([U.admin]);
    expect(assigneeOptions(getDb(), S.s4).map((o) => o.value)).toEqual([U.admin]); // mục tiêu ở HCM của khách hàng HN: quản lý HN không xem được nên không nhận được (Q20)
    expect(defaultAssignee(getDb(), S.s4)).toBe(U.admin);
  });
  it("token khảo sát không mở được trang báo cáo /r", () => {
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.surveyOpen, new Date(DEMO_NOW))).toBeNull();
  });
});
