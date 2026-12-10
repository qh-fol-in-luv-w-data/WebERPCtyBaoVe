import { describe, expect, it } from "vitest";
import { createSeedData } from "@/lib/mock/seed";
import { DEMO_NOW, DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { sha256Hex } from "@/lib/mock/photo";
import { certStatus } from "@/lib/domain/employee";
import { computeSlotStatus } from "@/lib/domain/patrol";

const now = new Date(DEMO_NOW);
const today = "2026-12-10";

describe("createSeedData", () => {
  it("cùng seed → cùng dữ liệu", () => {
    const a = createSeedData({ now });
    const b = createSeedData({ now });
    expect(a.employees).toEqual(b.employees);
    expect(a.submissions.map((s) => s.id)).toEqual(b.submissions.map((s) => s.id));
  });
  it("seed khác → dữ liệu khác", () => {
    expect(createSeedData({ now, seed: 1 }).employees[0]!.fullName).not.toBe(createSeedData({ now, seed: 2 }).employees[0]!.fullName);
  });
  it("mọi CCCD là dữ liệu giả 999xxxxxxxxx", () => {
    for (const e of createSeedData({ now }).employees) expect(e.idNumber).toMatch(/^999\d{9}$/);
  });
  it("đủ số lượng theo spec", () => {
    const db = createSeedData({ now });
    expect(db.branches).toHaveLength(2);
    expect(db.customers).toHaveLength(3);
    expect(db.sites).toHaveLength(5);
    expect(db.employees).toHaveLength(40);
    expect(db.patrolPoints).toHaveLength(20);
    expect(db.schedules).toHaveLength(40);
    expect(Object.values(IDS.users).every((id) => db.users.some((u) => u.id === id))).toBe(true);
  });
  it("mỗi mục tiêu có đúng 1 chỉ huy và 6 bảo vệ đang điều động", () => {
    const db = createSeedData({ now });
    for (const site of db.sites) {
      const current = db.assignments.filter((a) => a.siteId === site.id && a.endDate === null);
      expect(current.filter((a) => a.assignmentRole === "commander")).toHaveLength(1);
      expect(current.filter((a) => a.assignmentRole === "guard")).toHaveLength(6);
    }
  });
  it("có ca chứng chỉ sắp hết hạn, đã hết hạn, thiếu giấy khám", () => {
    const db = createSeedData({ now });
    const certOf = (code: string) => {
      const e = db.employees.find((x) => x.code === code)!;
      return db.qualifications.find((q) => q.employeeId === e.id && q.qualType === "security_guard_cert")!;
    };
    expect(certStatus(certOf("NV0002").expiryDate, today)).toBe("expiring");
    expect(certStatus(certOf("NV0003").expiryDate, today)).toBe("expired");
    const nv4 = db.employees.find((x) => x.code === "NV0004")!;
    expect(nv4.healthCheckDate).toBeNull();
    expect(db.documents.some((d) => d.employeeId === nv4.id && d.docType === "health_check")).toBe(false);
  });
  it("ô hôm qua đều đã có kết quả cuối (không còn chưa tới giờ), có đủ các loại trạng thái", () => {
    const db = createSeedData({ now });
    const statuses = db.slots
      .filter((s) => s.slotDate === "2026-12-09")
      .map((slot) => computeSlotStatus(slot, db.submissions.find((x) => x.slotId === slot.id), now));
    expect(statuses).not.toContain("upcoming");
    for (const st of ["on_time", "late", "missed", "unsafe"] as const) expect(statuses).toContain(st);
  });
  it("mỗi bản nộp không an toàn có sự cố", () => {
    const db = createSeedData({ now });
    for (const sub of db.submissions.filter((s) => s.overallResult === "unsafe")) {
      expect(db.incidents.some((i) => i.submissionId === sub.id)).toBe(true);
    }
  });
  it("link KH lưu hash, không lưu token gốc", () => {
    const db = createSeedData({ now });
    const link = db.accessLinks.find((l) => l.tokenHash === sha256Hex(DEMO_TOKENS.s1Yesterday))!;
    expect(link.siteId).toBe(IDS.sites.s1);
    expect(link.revokedAt).toBeNull();
    expect(JSON.stringify(db.accessLinks)).not.toContain(DEMO_TOKENS.s1Yesterday);
  });
});
