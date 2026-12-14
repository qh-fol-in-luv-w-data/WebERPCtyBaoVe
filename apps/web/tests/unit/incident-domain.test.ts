import { describe, expect, it } from "vitest";
import { INCIDENT_TYPES, incidentCode } from "@/lib/domain/incident";
import { incidentReportSchema } from "@/lib/domain/incident-schema";

const valid = {
  siteId: "s-01",
  patrolPointId: "",
  incidentType: INCIDENT_TYPES[0],
  severity: "high",
  occurredDate: "2026-12-10",
  occurredTime: "20:15",
  narrative: "Phát hiện xe máy bị mất tại bãi B1.",
  personsInvolved: "",
  witnesses: "",
  damage: "",
  actionsTaken: "",
  authoritiesNotified: "",
  attachments: [],
};

describe("sự cố", () => {
  it("mã hiển thị lấy phần số của id", () => {
    expect(incidentCode("inc-12")).toBe("SC-12");
  });
  it("loại sự cố có sẵn loại của luồng tuần tra", () => {
    expect(INCIDENT_TYPES).toContain("Không an toàn khi tuần tra");
  });
  it("bắt diễn biến, giờ đúng dạng, tối đa 5 tệp", () => {
    expect(incidentReportSchema.safeParse(valid).success).toBe(true);
    expect(incidentReportSchema.safeParse({ ...valid, narrative: "ngắn" }).success).toBe(false);
    expect(incidentReportSchema.safeParse({ ...valid, occurredTime: "25:00" }).success).toBe(false);
    expect(incidentReportSchema.safeParse({ ...valid, attachments: Array(6).fill("a.jpg") }).success).toBe(false);
  });
});
