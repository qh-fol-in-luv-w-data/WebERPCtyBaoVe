// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/phan-ca/s-01/2026-12-14" }));
import { RosterGrid } from "@/components/shift/roster-grid";
import { RosterIssues } from "@/components/shift/roster-issues";
import { getRosterWeek } from "@/lib/data/rosters";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "../unit/helpers";

const w1 = addDays(weekStartOf(toVnDate(new Date(DEMO_NOW))), 7);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

function setup(onAdd = vi.fn(), onOpen = vi.fn()) {
  const d = getRosterWeek(ctxFor(IDS.users.managerHn), IDS.sites.s1, w1);
  render(<><RosterGrid days={d.days} rows={d.rows} gaps={d.gaps} issues={d.issues} editable={d.editable} today={d.today} onAdd={onAdd} onOpen={onOpen} /><RosterIssues issues={d.issues} days={d.days} shifts={d.assignments} /></>);
  return { d, onAdd, onOpen };
}

it("vẽ một chip cho mỗi ca và nhãn ngày dạng T2 14/12", () => {
  const { d } = setup();
  expect(screen.getAllByTestId("chip-ca")).toHaveLength(d.assignments.length);
  expect(screen.getByRole("columnheader", { name: /^T2 \d\d\/12/ })).toBeTruthy();
  expect(screen.getByRole("rowheader", { name: "Ca trống" })).toBeTruthy();
});

it("ô có lỗi có viền đỏ và aria-describedby trỏ tới dòng lỗi", () => {
  const { d } = setup();
  const rest = d.issues.findIndex((i) => i.code === "rest");
  const bad = document.querySelectorAll("td[aria-describedby]");
  expect(bad.length).toBe(2);
  for (const td of bad) {
    expect(td.className).toContain("border-destructive");
    const target = document.getElementById(td.getAttribute("aria-describedby")!.split(" ")[0]!);
    expect(target?.textContent).toContain(d.issues[rest]!.message);
  }
});

it("bấm ô trống gọi xếp ca; bấm chip mở chi tiết; phím mũi tên đi giữa các ô", () => {
  const { d, onAdd, onOpen } = setup();
  const first = d.rows[0]!;
  fireEvent.click(screen.getAllByTestId("chip-ca")[0]!);
  expect(onOpen).toHaveBeenCalledTimes(1);
  const add = screen.getAllByRole("button", { name: new RegExp(`^Xếp ca cho ${first.name}`) });
  fireEvent.click(add[0]!);
  expect(onAdd).toHaveBeenCalledWith(first.employeeId, expect.any(String));
  const cell00 = document.querySelector<HTMLElement>('[data-cell="0-0"] button')!;
  cell00.focus();
  fireEvent.keyDown(cell00, { key: "ArrowRight" });
  expect(document.activeElement?.closest("[data-cell]")?.getAttribute("data-cell")).toBe("0-1");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement?.closest("[data-cell]")?.getAttribute("data-cell")).toBe("1-1");
});

it("bấm lỗi đưa focus tới ô của nhân viên và ngày đó; bấm thiếu người tới hàng Ca trống", () => {
  Element.prototype.scrollIntoView = vi.fn();
  const { d } = setup();
  const rest = d.issues.find((i) => i.code === "rest")!;
  fireEvent.click(screen.getByRole("button", { name: new RegExp(rest.message.replace(/[()]/g, "\\$&")) }));
  expect(document.activeElement?.id).toBe(`o-lich-${rest.employeeId}-${rest.date}`);
  const short = d.issues.find((i) => i.code === "understaffed")!;
  fireEvent.click(screen.getAllByRole("button", { name: /Thiếu \d+ người/ })[0]!);
  expect(document.activeElement?.id).toBe(`o-lich-trong-${short.date}`);
  expect(push).not.toHaveBeenCalled();
});

it("đang xem danh sách (không có lưới): bấm lỗi chuyển về lưới kèm mã ô", () => {
  const d = getRosterWeek(ctxFor(IDS.users.managerHn), IDS.sites.s1, w1);
  render(<RosterIssues issues={d.issues} days={d.days} shifts={d.assignments} />);
  const rest = d.issues.find((i) => i.code === "rest")!;
  fireEvent.click(screen.getByRole("button", { name: new RegExp(rest.message.replace(/[()]/g, "\\$&")) }));
  expect(push).toHaveBeenCalledWith(`/phan-ca/s-01/2026-12-14#o-lich-${rest.employeeId}-${rest.date}`);
});
