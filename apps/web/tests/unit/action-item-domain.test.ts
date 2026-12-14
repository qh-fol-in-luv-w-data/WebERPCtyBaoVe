import { describe, expect, it } from "vitest";
import { actionCode, allowedTransitions, carriedWeeks, isOverdue, pickDefaultAssignee, reportDoneStatus } from "@/lib/domain/action-item";
import { actionReviewSchema, actionStatusSchema } from "@/lib/domain/action-schema";
import type { AppUser, WeeklyReport } from "@/lib/domain/types";

const user = (id: string, role: AppUser["role"], scope: AppUser["scope"]): AppUser => ({ id, username: id, displayName: id, role, scope, employeeId: null, status: "active", lastLoginAt: null });
const ADMIN = user("admin", "admin", { type: "company" });
const HN = user("hn", "branch_manager", { type: "branch", branchId: "b-hn" });
const CH1 = user("ch1", "site_commander", { type: "site", siteId: "s-01" });

describe("việc cần xử lý", () => {
  it("quá hạn khi còn mở và hạn trước hôm nay", () => {
    expect(isOverdue({ status: "open", dueDate: "2026-12-09" }, "2026-12-10")).toBe(true);
    expect(isOverdue({ status: "in_progress", dueDate: "2026-12-10" }, "2026-12-10")).toBe(false);
    expect(isOverdue({ status: "done", dueDate: "2026-12-01" }, "2026-12-10")).toBe(false);
  });
  it("người được giao chỉ đi tới; quản lý hủy và mở lại được (Q4)", () => {
    expect(allowedTransitions("open", "update", "manual")).toEqual(["in_progress", "done"]);
    expect(allowedTransitions("in_progress", "update", "manual")).toEqual(["done"]);
    expect(allowedTransitions("done", "update", "manual")).toEqual([]);
    expect(allowedTransitions("open", "manage", "manual")).toEqual(["in_progress", "done", "cancelled"]);
    expect(allowedTransitions("in_progress", "manage", "manual")).toEqual(["open", "done", "cancelled"]);
    expect(allowedTransitions("cancelled", "manage", "manual")).toEqual(["open"]);
  });
  it("việc khảo sát phải qua Chờ xác nhận, vẫn tính là còn mở (Q4)", () => {
    expect(allowedTransitions("in_progress", "update", "survey")).toEqual(["pending_confirm"]);
    expect(allowedTransitions("pending_confirm", "update", "survey")).toEqual([]);
    expect(allowedTransitions("in_progress", "manage", "survey")).not.toContain("done");
    expect(allowedTransitions("pending_confirm", "manage", "survey")).toEqual(["done", "in_progress", "cancelled"]);
    expect([reportDoneStatus("survey"), reportDoneStatus("incident")]).toEqual(["pending_confirm", "done"]);
    expect(isOverdue({ status: "pending_confirm", dueDate: "2026-12-09" }, "2026-12-10")).toBe(true);
    expect(actionReviewSchema.safeParse({ status: "in_progress", resolution: "" }).success).toBe(false);
    expect(actionReviewSchema.safeParse({ status: "done", resolution: "" }).success).toBe(true);
  });
  it("mã việc có 4 chữ số", () => {
    expect(actionCode(7)).toBe("VX-0007");
    expect(actionCode(12345)).toBe("VX-12345");
  });
  it("số tuần tồn chỉ đếm báo cáo đã nộp có chuyển việc đó", () => {
    const r = (status: WeeklyReport["status"], decision: "done" | "carry") => ({ status, backlog: [{ actionItemId: "a", decision, note: "" }] });
    expect(carriedWeeks("a", [r("submitted", "carry"), r("reviewed", "carry"), r("draft", "carry"), r("submitted", "done")])).toBe(2);
    expect(carriedWeeks("b", [r("submitted", "carry")])).toBe(0);
  });
  it("chọn người nhận: chỉ huy → quản lý chi nhánh của mục tiêu → quản trị (Q20)", () => {
    const users = [ADMIN, HN, CH1];
    expect(pickDefaultAssignee({ users, siteId: "s-01", siteBranchId: "b-hn" })).toBe("ch1");
    expect(pickDefaultAssignee({ users, siteId: "s-03", siteBranchId: "b-hn" })).toBe("hn");
    expect(pickDefaultAssignee({ users, siteId: "s-04", siteBranchId: "b-hcm" })).toBe("admin"); // khách hàng thuộc HN nhưng mục tiêu ở HCM;
  });
  it("đóng việc bắt buộc kết quả ≥ 5 ký tự, hủy bắt buộc lý do", () => {
    expect(actionStatusSchema.safeParse({ status: "done", resolution: "ok" }).success).toBe(false);
    expect(actionStatusSchema.safeParse({ status: "done", resolution: "Đã thay bóng" }).success).toBe(true);
    expect(actionStatusSchema.safeParse({ status: "cancelled", resolution: " " }).success).toBe(false);
    expect(actionStatusSchema.safeParse({ status: "in_progress", resolution: "" }).success).toBe(true);
  });
});
