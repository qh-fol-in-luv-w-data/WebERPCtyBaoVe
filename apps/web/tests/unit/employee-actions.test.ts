import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/context", () => ({ getCtx: async () => ctxFor("u-nhansu") }));

const { saveSectionAction } = await import("@/app/(admin)/nhan-su/actions");
const { updateEmployeeSection } = await import("@/lib/data/employees");

// Review cuối S5 (1b T3): section lạ từ client không làm server ném lỗi 500
describe("saveSectionAction – allow-list section", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it.each(["khong-co", "__proto__", "constructor", "toString"])("section %s → {ok:false}, không ném lỗi, không đổi dữ liệu", async (section) => {
    const id = getDb().employees[0]!.id;
    const before = JSON.stringify(getDb().employees[0]);
    const auditCount = getDb().audit.length;
    await expect(saveSectionAction(id, section as never, { fullName: "X" })).resolves.toEqual({ ok: false, error: "Phần hồ sơ không hợp lệ." });
    expect(updateEmployeeSection(ctxFor(IDS.users.hr), id, section as never, {})).toEqual({ ok: false, error: "Phần hồ sơ không hợp lệ." });
    expect(JSON.stringify(getDb().employees[0])).toBe(before);
    expect(getDb().audit).toHaveLength(auditCount);
  });
});
