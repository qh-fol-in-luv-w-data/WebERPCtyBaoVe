import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCssVariables } from "@/lib/color/contrast";

const SRC = path.resolve(import.meta.dirname, "../../src");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = path.join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
});
const FILES = walk(SRC).map((p) => ({ rel: path.relative(SRC, p), text: readFileSync(p, "utf8") }));
const hits = (re: RegExp, skip: (rel: string) => boolean = () => false) =>
  FILES.filter((f) => !skip(f.rel) && re.test(f.text)).map((f) => f.rel);
const hue = (v: string) => Number(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(v)?.[1] ?? NaN);

describe("chặn màu và ô ngày cũ (spec 8)", () => {
  it("không còn token hay class brass", () => {
    expect(hits(/\bbrass\b/)).toEqual([]);
  });
  it("không còn màu hue 165 (xanh rêu cũ) trong src", () => {
    expect(hits(/oklch\([^)]*\s16[0-9](\.\d+)?\s*\)/)).toEqual([]);
  });
  it("--sidebar-primary không phải vàng (hue 60–100) ở cả sáng và tối", () => {
    const css = readFileSync(path.join(SRC, "app/globals.css"), "utf8");
    for (const sel of [":root", ".dark"] as const) {
      const v = parseCssVariables(css, sel)["sidebar-primary"];
      if (v === undefined) continue; // .dark có thể không ghi đè
      const h = hue(v);
      expect(h >= 60 && h <= 100, `${sel} --sidebar-primary ${v}`).toBe(false);
    }
  });
  it("--status-*-fg là màu chữ của chip: chỉ status-config/status-chip dùng (icon dùng -mark, chữ cảnh báo dùng warning-fg)", () => {
    const allowed = new Set([path.join("components", "patterns", "status-config.ts"), path.join("components", "patterns", "status-chip.tsx"), path.join("app", "globals.css")]);
    expect(hits(/\b(text|fill|stroke|border|bg)-status-[a-z-]+-fg\b/, (rel) => allowed.has(rel))).toEqual([]);
  });
  it('không còn <input type="date"> ngoài DateInput', () => {
    expect(hits(/type=\{?\s*["']date["']/, (rel) => rel === path.join("components", "ui", "date-input.tsx"))).toEqual([]);
  });
});
