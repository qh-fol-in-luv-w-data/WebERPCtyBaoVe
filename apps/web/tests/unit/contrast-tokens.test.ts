import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseCssVariables } from "@/lib/color/contrast";

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/app/globals.css"), "utf8");
const STATUSES = ["on-time", "late", "missed", "unsafe", "upcoming", "pending-sync"] as const;

/** [chữ/icon, nền, ngưỡng] – chữ thường 4.5, icon/chữ lớn 3 (spec 8.4) */
const PAIRS: [string, string, number][] = [
  ["foreground", "background", 4.5],
  ["card-foreground", "card", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["primary", "background", 4.5],
  ["secondary-foreground", "secondary", 4.5],
  ["accent-foreground", "accent", 4.5],
  ["destructive", "background", 4.5],
  ["destructive-foreground", "destructive", 4.5],
  ["brass-foreground", "brass", 4.5],
  ["sidebar-foreground", "sidebar", 4.5],
  ["sidebar-muted", "sidebar", 4.5],
  ["sidebar-accent-foreground", "sidebar-accent", 4.5],
  ["sidebar-primary-foreground", "sidebar-primary", 4.5],
  ...STATUSES.flatMap((s): [string, string, number][] => [
    [`status-${s}-fg`, `status-${s}-bg`, 4.5],
    [`status-${s}-on`, `status-${s}`, 3],
  ]),
];

for (const mode of [":root", ".dark"] as const) {
  describe(`tương phản token ${mode}`, () => {
    const light = parseCssVariables(css, ":root");
    const vars = { ...light, ...parseCssVariables(css, mode) };
    it.each(PAIRS)("%s trên %s ≥ %s", (fg, bg, min) => {
      const a = vars[fg];
      const b = vars[bg];
      expect(a, `thiếu --${fg}`).toBeDefined();
      expect(b, `thiếu --${bg}`).toBeDefined();
      expect(contrastRatio(a!, b!)).toBeGreaterThanOrEqual(min);
    });
  });
}
