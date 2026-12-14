import { beforeEach, describe, expect, it } from "vitest";
import { signIn, userForSession } from "@/lib/data/auth";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("khóa tài khoản, audit đăng nhập (H-3, H-4)", () => {
  it("tài khoản khóa không qua phiên, kể cả cookie còn hạn", () => {
    const db = getDb();
    expect(userForSession(db, IDS.users.guardS4)?.id).toBe(IDS.users.guardS4);
    db.users.find((u) => u.id === IDS.users.guardS4)!.status = "locked";
    expect(userForSession(db, IDS.users.guardS4)).toBeNull();
    expect(userForSession(db, undefined)).toBeNull();
  });
  it("đăng nhập ghi giờ và một audit auth.login; tài khoản khóa bị chặn, không ghi audit", () => {
    const db = getDb();
    const before = db.audit.length;
    const res = signIn(db, IDS.users.accountant, new Date(DEMO_NOW));
    expect(res.ok).toBe(true);
    expect(db.users.find((u) => u.id === IDS.users.accountant)!.lastLoginAt).toBe("2026-12-10T21:30:00+07:00");
    expect(db.audit.slice(before)).toMatchObject([{ action: "auth.login", entityType: "user", entityId: IDS.users.accountant, userId: IDS.users.accountant }]);
    db.users.find((u) => u.id === IDS.users.hr)!.status = "locked";
    expect(signIn(db, IDS.users.hr, new Date(DEMO_NOW))).toEqual({ ok: false, error: "locked" });
    expect(signIn(db, "khong-co", new Date(DEMO_NOW))).toEqual({ ok: false, error: "missing" });
    expect(db.audit.length).toBe(before + 1);
  });
});
