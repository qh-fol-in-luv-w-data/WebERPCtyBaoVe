import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseCssVariables } from "@/lib/color/contrast";

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/app/globals.css"), "utf8");
const STATUSES = ["on-time", "late", "missed", "unsafe", "upcoming", "pending-sync"] as const;
const MARKED = STATUSES.filter((s) => s !== "unsafe"); // unsafe là nhãn đặc: kiểm chữ trên nền nhãn, không kiểm dấu trên nền trang
const SOLID_CELLS = STATUSES.filter((s) => s !== "upcoming"); // upcoming không có nền đặc, chỉ có chấm

type Pair = [fg: string, bg: string, min: number];
/** Spec 2.1: chữ thường 4.5; icon, viền ô nhập, viền focus 3 */
const PAIRS: Pair[] = [
  ["foreground", "background", 4.5], ["foreground", "card", 4.5], ["card-foreground", "card", 4.5], ["popover-foreground", "popover", 4.5],
  ["muted-foreground", "background", 4.5], ["muted-foreground", "card", 4.5], ["muted-foreground", "muted", 4.5],
  ["secondary-foreground", "secondary", 4.5], ["primary-foreground", "primary", 4.5],
  ["accent-foreground", "accent", 4.5], ["accent-foreground", "background", 4.5], ["accent-foreground", "card", 4.5],
  ["destructive", "background", 4.5], ["destructive", "card", 4.5], ["destructive-foreground", "destructive", 4.5],
  ["sidebar-foreground", "sidebar", 4.5], ["sidebar-muted", "sidebar", 4.5], ["sidebar-accent-foreground", "sidebar-accent", 4.5], ["sidebar-primary-foreground", "sidebar-primary", 4.5],
  ["warning-fg", "warning-bg", 4.5], ["danger-fg", "danger-bg", 4.5],
  ["input", "background", 3], ["input", "card", 3],
  ["ring", "background", 3], ["ring", "card", 3], ["sidebar-ring", "sidebar", 3], ["primary", "background", 3],
  ...STATUSES.map((s): Pair => [`status-${s}-fg`, `status-${s}-bg`, 4.5]),
  ...MARKED.flatMap((s): Pair[] => [[`status-${s}-fg`, "background", 4.5], [`status-${s}-mark`, "background", 3], [`status-${s}-mark`, "card", 3]]),
  ...SOLID_CELLS.map((s): Pair => [`status-${s}-on`, `status-${s}`, 3]),
  ["status-upcoming-on", "card", 3],
];
/** Spec 6.1: chữ chính trên nền chính của app /m đạt 7:1 */
const AAA: Pair[] = [["foreground", "background", 7], ["foreground", "card", 7]];
/** Spec 2.1: biểu đồ bản tối đạt 3:1 với --card */
const DARK_CHARTS: Pair[] = [1, 2, 3, 4, 5].map((i): Pair => [`chart-${i}`, "card", 3]);

const vars = (mode: ":root" | ".dark") => ({ ...parseCssVariables(css, ":root"), ...(mode === ".dark" ? parseCssVariables(css, ".dark") : {}) });

for (const mode of [":root", ".dark"] as const) {
  describe(`tương phản token ${mode}`, () => {
    const v = vars(mode);
    const pairs = [...PAIRS, ...AAA, ...(mode === ".dark" ? DARK_CHARTS : [])];
    it.each(pairs)("%s trên %s ≥ %s", (fg, bg, min) => {
      expect(v[fg], `thiếu --${fg}`).toBeDefined();
      expect(v[bg], `thiếu --${bg}`).toBeDefined();
      expect(contrastRatio(v[fg]!, v[bg]!)).toBeGreaterThanOrEqual(min);
    });
  });
}

describe("token đã bỏ", () => {
  it("không còn --brass", () => {
    expect(parseCssVariables(css, ":root")).not.toHaveProperty("brass");
    expect(parseCssVariables(css, ".dark")).not.toHaveProperty("brass");
  });
  it("--sidebar bằng --background, --sidebar-primary bằng --primary", () => {
    for (const mode of [":root", ".dark"] as const) {
      const v = vars(mode);
      expect(v.sidebar).toBe(v.background);
      expect(v["sidebar-primary"]).toBe(v.primary);
    }
  });
  it("--radius là 0.375rem", () => expect(parseCssVariables(css, ":root").radius).toBe("0.375rem"));
  it("--sidebar-ring bằng --ring", () => {
    for (const mode of [":root", ".dark"] as const) {
      const v = vars(mode);
      expect(v["sidebar-ring"]).toBe(v.ring);
    }
  });
});

/** Ruling 15-11: bề mặt nhấn tự đặt màu chữ theo bộ cảnh báo 2.1; chữ trên nền đạt 4.5 ở cả sáng và tối */
describe("bề mặt nhấn", () => {
  for (const [name, bg, fg] of [["surface-warning", "warning-bg", "warning-fg"], ["surface-danger", "danger-bg", "danger-fg"]] as const) {
    it(`${name} dùng nền --${bg} và chữ --${fg}`, () => {
      const body = new RegExp(`@utility ${name}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
      expect(body).toMatch(new RegExp(`(^|;|\\s)background-color:\\s*var\\(--${bg}\\)`));
      expect(body).toMatch(new RegExp(`(^|;|\\s)color:\\s*var\\(--${fg}\\)`));
      for (const mode of [":root", ".dark"] as const) {
        const v = vars(mode);
        expect(contrastRatio(v[fg]!, v[bg]!), `${mode} ${name}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
