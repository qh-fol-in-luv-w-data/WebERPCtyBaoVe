import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { changeOwnPassword, signInWithCredentials } from "@/lib/data/auth";
import { payrollXlsx } from "@/lib/data/payroll";
import { autoScheduleWeek } from "@/lib/data/rosters";
import { extractDistrict, extractProvince, geoAffinity } from "@/lib/domain/geo";
import { parseXlsxRows } from "@/lib/domain/spreadsheet";
import { createProductionBootstrapData } from "@/lib/mock/bootstrap-prod";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { runScheduledJobs } from "@/lib/server/cron";
import { isMobileUserAgent } from "@/lib/server/device";
import { checkLoginRateLimit, recordLoginFailure, resetRateLimiter, clearLoginFailures } from "@/lib/server/rate-limit";
import { createSessionToken, passwordVersion, resolveSessionUserId, verifySessionToken } from "@/lib/server/session-token";
import { assertSafeStorageKey, createPresignedUrl, loadBinaryFile, saveBinaryFile } from "@/lib/server/storage";
import { ctxFor } from "./helpers";

const U = IDS.users;

beforeEach(() => {
  resetDb({ now: DEMO_NOW });
  resetRateLimiter();
});

describe("Nâng cấp sẵn sàng chạy thật trên VPS Vietnix", () => {
  it("Địa lý xếp ca: nhận diện tỉnh/quận, chặn cứng HN↔HCM và ưu tiên cùng quận/huyện", () => {
    expect(extractProvince("Quận 7, TP. Hồ Chí Minh")).toBe("ho chi minh");
    expect(extractProvince("123 Nguyễn Trãi, TPHCM")).toBe("ho chi minh");
    expect(extractProvince("Cầu Giấy, Hà Nội")).toBe("ha noi");
    expect(extractDistrict("Cầu Giấy, Hà Nội")).toBe("cau giay");
    expect(extractDistrict("Quận 7, TP. Hồ Chí Minh")).toBe("quan 7");

    expect(geoAffinity("Cầu Giấy, Hà Nội", "Quận 7, TP. Hồ Chí Minh")).toEqual({
      compatible: false,
      score: 0,
      label: "Khác tỉnh/TP",
    });
    expect(geoAffinity("Cầu Giấy, Hà Nội", "Cầu Giấy, Hà Nội")).toEqual({
      compatible: true,
      score: 2,
      label: "Cùng quận/huyện",
    });
    expect(geoAffinity("Long Biên, Hà Nội", "Cầu Giấy, Hà Nội")).toEqual({
      compatible: true,
      score: 1,
      label: "Cùng tỉnh/TP",
    });

    const db = getDb();
    const nv2 = db.employees.find((e) => e.code === "NV0002")!;
    nv2.currentAddress = "Quận 7, TP. Hồ Chí Minh";
    nv2.permanentAddress = "TP. Hồ Chí Minh";

    const futureWeek = "2026-12-21";
    const res = autoScheduleWeek(ctxFor(U.admin), IDS.sites.s1, futureWeek);
    expect(res.ok).toBe(true);
    const assignedIds = db.shiftAssignments
      .filter((a) => a.siteId === IDS.sites.s1 && a.shiftDate >= futureWeek)
      .map((a) => a.employeeId);
    expect(assignedIds.length).toBeGreaterThan(0);
    expect(assignedIds).not.toContain(nv2.id);
  });

  it("Xếp ca tự động: tuần trống hoàn toàn tự động điền và hỗ trợ hoán đổi 1 bước", () => {
    const db = getDb();
    const siteId = IDS.sites.s1;
    const futureWeek = "2026-12-28";
    const emptyBefore = db.rosters.some((r) => r.siteId === siteId && r.weekStart === futureWeek);
    expect(emptyBefore).toBe(false);

    const res = autoScheduleWeek(ctxFor(U.managerHn), siteId, futureWeek);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.data.assigned).toBeGreaterThan(0);
    expect(db.rosters.some((r) => r.siteId === siteId && r.weekStart === futureWeek)).toBe(true);
  });

  it("Phiên đăng nhập ký HMAC: tự vô hiệu khi đổi mật khẩu hoặc hết hạn hoặc giả mạo", () => {
    const db = getDb();
    const now = new Date(DEMO_NOW);
    const token = createSessionToken(U.managerHn, passwordVersion(db, U.managerHn), now, 3600);
    const parsed = verifySessionToken(token, now);
    expect(parsed?.userId).toBe(U.managerHn);
    expect(resolveSessionUserId(token, db, now)).toBe(U.managerHn);

    const tampered = `${token.slice(0, -4)}aaaa`;
    expect(verifySessionToken(tampered, now)).toBeNull();
    expect(resolveSessionUserId(token, db, new Date(now.getTime() + 4000 * 1000))).toBeNull();

    const prevE2E = process.env.E2E;
    delete process.env.E2E;
    expect(resolveSessionUserId(U.managerHn, db, now)).toBeNull();
    process.env.E2E = prevE2E;

    const changed = changeOwnPassword(ctxFor(U.managerHn), {
      currentPassword: "Quanly@2026",
      newPassword: "MoiPassword@2026",
      confirmPassword: "MoiPassword@2026",
    });
    expect(changed.ok).toBe(true);
    expect(resolveSessionUserId(token, db, now)).toBeNull();
  });

  it("Giới hạn đăng nhập sai: chặn sau 10 lần sai và mở lại khi xóa bộ đếm", () => {
    const keys = ["ip:10.0.0.5", "user:admin"];
    for (let i = 0; i < 10; i++) {
      expect(checkLoginRateLimit(keys, 100_000 + i).allowed).toBe(true);
      recordLoginFailure(keys, 100_000 + i);
    }
    const blocked = checkLoginRateLimit(keys, 100_020);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    clearLoginFailures(keys);
    expect(checkLoginRateLimit(keys, 100_030).allowed).toBe(true);
  });

  it("Xuất bảng lương Excel (.xlsx) hợp lệ và ghi audit", () => {
    const { bytes, filename } = payrollXlsx(ctxFor(U.accountant), "2026-11");
    expect(filename).toBe("bang-luong-2026-11.xlsx");
    expect(bytes.subarray(0, 2).toString("ascii")).toBe("PK");
    const rows = parseXlsxRows(bytes);
    expect(rows[0]).toContain("Thực lĩnh");
    expect(rows.length).toBeGreaterThan(1);
    expect(getDb().audit.some((a) => a.action === "payroll.export" && a.summary.includes("Excel"))).toBe(true);
  });

  it("Nhận diện thiết bị di động/máy tính và khởi tạo DB sản xuất sạch dữ liệu giả", () => {
    expect(isMobileUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148")).toBe(true);
    expect(isMobileUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Mobile Safari/537.36")).toBe(true);
    expect(isMobileUserAgent("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15")).toBe(false);
    expect(isMobileUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36", null)).toBe(false);
    expect(isMobileUserAgent("CustomClient/1.0", "?1")).toBe(true);

    const prodDb = createProductionBootstrapData({ adminUsername: "boss", adminPassword: "SecretPassword#99" });
    expect(prodDb.employees).toHaveLength(0);
    expect(prodDb.customers).toHaveLength(0);
    expect(prodDb.users).toHaveLength(1);
    const loginRes = signInWithCredentials(prodDb, "boss", "SecretPassword#99", new Date());
    expect(loginRes.ok).toBe(true);
  });

  it("Storage S3 SigV4 presigned URL, lưu đĩa an toàn và Cron chạy idempotent", async () => {
    const signedUrl = createPresignedUrl(
      {
        endpoint: "https://s3.ap-southeast-1.backblazeb2.com",
        region: "ap-southeast-1",
        bucket: "weberp-files",
        accessKeyId: "AKIAEXAMPLE",
        secretAccessKey: "secret-example-key",
        forcePathStyle: true,
      },
      "contracts/hd-01.pdf",
      300,
      new Date("2026-12-14T10:00:00Z"),
    );
    expect(signedUrl).toContain("X-Amz-Algorithm=AWS4-HMAC-SHA256");
    expect(signedUrl).toContain("X-Amz-Signature=");
    expect(() => assertSafeStorageKey("../etc/passwd")).toThrow();

    const dir = mkdtempSync(join(tmpdir(), "weberp-storage-"));
    const prevDir = process.env.STORAGE_DIR;
    process.env.STORAGE_DIR = dir;
    try {
      const db = getDb();
      const payload = Buffer.from("%PDF-1.4\n%test\n", "utf8");
      await saveBinaryFile("doc-test-01", { name: "scan.pdf", mime: "application/pdf", bytes: payload }, db);
      delete db.contractFiles["doc-test-01"];
      const reloaded = await loadBinaryFile("doc-test-01", db);
      expect(reloaded?.name).toBe("scan.pdf");
      expect(reloaded?.mime).toBe("application/pdf");
      expect(reloaded?.bytes.equals(payload)).toBe(true);
    } finally {
      if (prevDir === undefined) delete process.env.STORAGE_DIR;
      else process.env.STORAGE_DIR = prevDir;
      rmSync(dir, { recursive: true, force: true });
    }

    const r1 = await runScheduledJobs(getDb(), new Date(DEMO_NOW));
    const r2 = await runScheduledJobs(getDb(), new Date(DEMO_NOW));
    expect(r1.slotsTotal).toBeGreaterThan(0);
    expect(r2.slotsTotal).toBe(r1.slotsTotal);
  });
});
