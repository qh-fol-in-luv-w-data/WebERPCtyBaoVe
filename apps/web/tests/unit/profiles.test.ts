import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { buildProfileSheets, exportTargets, PROFILE_GROUPS, recordProfileExport } from "@/lib/data/profiles";
import { getEmployeeDetail } from "@/lib/data/employees";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const id = (code: string) => getDb().employees.find((e) => e.code === code)!.id;

describe("lý lịch", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("đủ 7 nhóm R2 theo đúng thứ tự", () => {
    expect(PROFILE_GROUPS.map((g) => g.label)).toEqual([
      "Thông tin cá nhân", "Trình độ, bằng cấp, chứng chỉ", "Các khóa đào tạo đã tham gia", "Thâm niên", "Các mục tiêu đã làm", "Khen thưởng", "Kỷ luật",
    ]);
  });
  it("phiếu lấy đúng dữ liệu hồ sơ; chỉ khóa đã hoàn thành; mục tiêu mới nhất trước", () => {
    const [sheet] = buildProfileSheets(ctxFor(IDS.users.hr), [id("NV0002")]);
    const db = getDb();
    const done = db.courseResults.filter((c) => c.employeeId === id("NV0002") && c.completedAt);
    expect(sheet!.training).toHaveLength(done.length);
    expect(sheet!.qualifications.some((q) => q.name === "Chứng chỉ nghiệp vụ bảo vệ")).toBe(true);
    const froms = sheet!.sites.map((s) => s.from);
    expect([...froms].sort().reverse()).toEqual(froms);
  });
  it("người không có quyền dữ liệu nhạy cảm thấy CCCD bị che", () => {
    const [sheet] = buildProfileSheets(ctxFor(IDS.users.managerHn), [id("NV0002")]);
    expect(sheet!.idNumber).toMatch(/^999•+\d{3}$/);
  });
  it("chỉ huy không có quyền xuất lý lịch", () => {
    expect(() => buildProfileSheets(ctxFor(IDS.users.commanderS1), [id("NV0002")])).toThrow(ForbiddenError);
  });
  it("quản lý HN chỉ thấy KH của chi nhánh HN", () => {
    expect(exportTargets(ctxFor(IDS.users.managerHn)).map((t) => t.customerName)).toEqual(["An Phú Land (demo)", "Hòa Bình Mart (demo)"]);
  });
  it("ghi nhận xuất: lưu lịch sử trên từng hồ sơ, audit từng người; dự án phải thuộc KH", () => {
    const ctx = ctxFor(IDS.users.hr);
    const ids = [id("NV0002"), id("NV0003"), id("NV0004")];
    const bad = recordProfileExport(ctx, { employeeIds: ids, customerId: "c-01", projectId: IDS.projects.p3, hiddenGroups: [], showIdNumber: false });
    expect(bad.ok).toBe(false);
    const res = recordProfileExport(ctx, { employeeIds: ids, customerId: "c-01", projectId: IDS.projects.p1, hiddenGroups: ["disciplines"], showIdNumber: false });
    expect(res.ok).toBe(true);
    const d = getEmployeeDetail(ctx, ids[1]!);
    expect(d.exports[0]).toMatchObject({ customerName: "An Phú Land (demo)", exportedByName: "Phòng Nhân sự" });
    expect(d.activity[0]!.summary).toBe("Xuất lý lịch cho An Phú Land (demo)");
  });
  // Review cuối S6 (1b T6): người thiếu read_sensitive chỉ xuất được CCCD đã che → audit phải ghi đúng là id_number bị ẩn
  it("người thiếu employee.read_sensitive xuất với showIdNumber=true: lịch sử và audit vẫn ghi id_number bị ẩn", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const res = recordProfileExport(ctx, { employeeIds: [id("NV0002")], customerId: "c-01", projectId: "", hiddenGroups: [], showIdNumber: true });
    expect(res.ok).toBe(true);
    expect(getDb().exports.at(-1)!.hiddenGroups).toContain("id_number");
    expect((getDb().audit.at(-1)!.after as { hiddenGroups: string[] }).hiddenGroups).toContain("id_number");
  });
  it("người có employee.read_sensitive chọn hiện CCCD: không ghi id_number bị ẩn", () => {
    expect(recordProfileExport(ctxFor(IDS.users.hr), { employeeIds: [id("NV0002")], customerId: "c-01", projectId: "", hiddenGroups: [], showIdNumber: true }).ok).toBe(true);
    expect(getDb().exports.at(-1)!.hiddenGroups).not.toContain("id_number");
  });
  it("thiếu khách hàng thì báo lỗi trường", () => {
    const res = recordProfileExport(ctxFor(IDS.users.hr), { employeeIds: [id("NV0002")], customerId: "", projectId: "", hiddenGroups: [], showIdNumber: false });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.customerId).toBe("Chọn khách hàng nhận lý lịch");
  });
  it("id không tồn tại thì báo NotFound, không bỏ qua; ghi nhận xuất cũng không ghi gì", () => {
    const ctx = ctxFor(IDS.users.hr);
    expect(() => buildProfileSheets(ctx, [id("NV0002"), "e-khong-co"])).toThrow(NotFoundError);
    const before = getDb().exports.length;
    expect(() => recordProfileExport(ctx, { employeeIds: [id("NV0002"), "e-khong-co"], customerId: "c-01", projectId: "", hiddenGroups: [], showIdNumber: false })).toThrow(NotFoundError);
    expect(getDb().exports.length).toBe(before);
  });
  it("nhân viên ngoài phạm vi thì bị chặn khi xem trước và khi ghi nhận", () => {
    const ctx = ctxFor(IDS.users.managerHn);
    const outside = getDb().employees.find((e) => e.branchId === IDS.branches.hcm)!.id;
    expect(() => buildProfileSheets(ctx, [outside])).toThrow(ForbiddenError);
    const before = getDb().exports.length;
    expect(() => recordProfileExport(ctx, { employeeIds: [id("NV0002"), outside], customerId: "c-01", projectId: "", hiddenGroups: [], showIdNumber: false })).toThrow(ForbiddenError);
    expect(getDb().exports.length).toBe(before);
  });
  it("khách hàng ngoài phạm vi bị từ chối", () => {
    const res = recordProfileExport(ctxFor(IDS.users.managerHn), { employeeIds: [id("NV0002")], customerId: "c-03", projectId: "", hiddenGroups: [], showIdNumber: true });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fieldErrors?.customerId).toBe("Khách hàng ngoài phạm vi của bạn");
  });
  it("id trùng chỉ tính một lần; chỉ huy không ghi nhận được", () => {
    const ctx = ctxFor(IDS.users.hr);
    const res = recordProfileExport(ctx, { employeeIds: [id("NV0002"), id("NV0002")], customerId: "c-01", projectId: "", hiddenGroups: [], showIdNumber: true });
    expect(res.ok).toBe(true);
    expect(getDb().exports.at(-1)!.employeeIds).toEqual([id("NV0002")]);
    expect(() => recordProfileExport(ctxFor(IDS.users.commanderS1), { employeeIds: [id("NV0002")], customerId: "c-01", projectId: "", hiddenGroups: [], showIdNumber: false })).toThrow(ForbiddenError);
  });
});
