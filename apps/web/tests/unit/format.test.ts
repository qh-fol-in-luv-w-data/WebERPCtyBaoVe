import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatNumber, formatPercent, formatTime, formatVnd } from "@/lib/domain/format";
import { addDays, toIsoVn, toVnDate, vnDateTime, vnDayOfWeek } from "@/lib/domain/time";

const nb = (s: string) => s.replace(/ | /g, " ");

describe("format", () => {
  it("VND có dấu chấm nhóm nghìn và ký hiệu ₫", () => {
    expect(nb(formatVnd(1250000))).toBe("1.250.000 ₫");
    expect(nb(formatVnd(0))).toBe("0 ₫");
    expect(nb(formatVnd(-35000))).toBe("-35.000 ₫");
  });
  it("số nhóm nghìn kiểu Việt Nam", () => {
    expect(formatNumber(1250)).toBe("1.250");
  });
  it("phần trăm dùng dấu phẩy thập phân, null hiện gạch ngang", () => {
    expect(formatPercent(92.5)).toBe("92,5%");
    expect(formatPercent(100)).toBe("100%");
    expect(formatPercent(null)).toBe("—");
  });
  it("ngày giờ hiển thị theo giờ Việt Nam bất kể múi giờ máy", () => {
    expect(formatDate("2026-12-10T17:30:00Z")).toBe("11/12/2026");
    expect(formatTime("2026-12-10T17:30:00Z")).toBe("00:30");
    expect(formatDateTime("2026-12-10T14:05:00Z")).toBe("10/12/2026 21:05");
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
  });
});

describe("time", () => {
  it("vnDateTime tạo mốc giờ VN", () => {
    expect(vnDateTime("2026-12-10", "22:00").toISOString()).toBe("2026-12-10T15:00:00.000Z");
  });
  it("toVnDate đổi sang ngày VN", () => {
    expect(toVnDate(new Date("2026-12-10T17:30:00Z"))).toBe("2026-12-11");
  });
  it("addDays qua tháng/năm", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("vnDayOfWeek: 10/12/2026 là thứ Năm (4)", () => {
    expect(vnDayOfWeek("2026-12-10")).toBe(4);
  });
  it("toIsoVn ghi offset +07:00", () => {
    expect(toIsoVn(new Date("2026-12-10T15:00:00Z"))).toBe("2026-12-10T22:00:00+07:00");
  });
});
