import { beforeEach, describe, expect, it } from "vitest";
import { guardTodos } from "@/lib/data/todos";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("guardTodos (Việc cần làm trên app)", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chỉ huy: báo cáo tuần trước quá hạn đứng đầu, link tới form của tuần đó", () => {
    const [first] = guardTodos(ctxFor(IDS.users.commanderS1));
    expect(first).toMatchObject({ kind: "weekly_report", tone: "overdue", href: "/m/bao-cao-tuan/2026-11-30", title: "Nộp báo cáo tuần 30/11 – 06/12/2026", detail: "Quá hạn từ 12:00 07/12/2026" });
  });
  it("từ thứ Sáu có thêm báo cáo tuần này; nộp rồi thì hết", () => {
    setNow("2026-12-11T08:00:00+07:00");
    const weekly = () => guardTodos(ctxFor(IDS.users.commanderS1)).filter((t) => t.kind === "weekly_report").map((t) => [t.href, t.tone]);
    expect(weekly()).toEqual([["/m/bao-cao-tuan/2026-11-30", "overdue"], ["/m/bao-cao-tuan/2026-12-07", "normal"]]);
    const r = getDb().weeklyReports.find((x) => x.siteId === IDS.sites.s2 && x.weekStart === "2026-11-30")!;
    getDb().weeklyReports.push({ ...r, id: "wr-x", siteId: IDS.sites.s1 });
    expect(weekly()).toEqual([["/m/bao-cao-tuan/2026-12-07", "normal"]]);
  });
  it("bảo vệ: khóa học chưa xong có hạn; không có báo cáo tuần; hạn gần nhất trước", () => {
    const todos = guardTodos(ctxFor(IDS.users.guardS1));
    expect(todos.every((t) => t.kind === "lesson")).toBe(true);
    expect(todos[0]).toMatchObject({ href: `/m/hoc-tap/${DOT2.enrollmentPc01}`, title: "Học: Phòng cháy chữa cháy cơ bản", detail: "Hạn 17/12/2026", tone: "normal" });
    setNow("2026-12-18T08:00:00+07:00");
    expect(guardTodos(ctxFor(IDS.users.guardS1))[0]).toMatchObject({ href: `/m/hoc-tap/${DOT2.enrollmentPc01}`, tone: "overdue", detail: "Quá hạn từ 17/12/2026" });
  });
});
