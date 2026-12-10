import { describe, expect, it } from "vitest";
import { contrastRatio, parseCssVariables, parseOklch, relativeLuminance } from "@/lib/color/contrast";

describe("parseOklch", () => {
  it("đọc oklch(L C H)", () => {
    expect(parseOklch("oklch(0.38 0.07 165)")).toEqual({ l: 0.38, c: 0.07, h: 165 });
  });
  it("đọc L dạng phần trăm", () => {
    expect(parseOklch("oklch(50% 0 0)")).toEqual({ l: 0.5, c: 0, h: 0 });
  });
  it("trả null với giá trị không phải oklch", () => {
    expect(parseOklch("#ffffff")).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("trắng – đen = 21", () => {
    expect(contrastRatio("oklch(1 0 0)", "oklch(0 0 0)")).toBeCloseTo(21, 0);
  });
  it("đối xứng", () => {
    const a = "oklch(0.38 0.07 165)";
    const b = "oklch(0.985 0.002 75)";
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 6);
  });
  it("độ chói của trắng ≈ 1", () => {
    expect(relativeLuminance(parseOklch("oklch(1 0 0)")!)).toBeCloseTo(1, 3);
  });
});

describe("parseCssVariables", () => {
  it("tách biến trong :root và .dark", () => {
    const css = `:root { --a: oklch(1 0 0); --b: 1rem; }\n.dark { --a: oklch(0 0 0); }`;
    expect(parseCssVariables(css, ":root")).toEqual({ a: "oklch(1 0 0)", b: "1rem" });
    expect(parseCssVariables(css, ".dark")).toEqual({ a: "oklch(0 0 0)" });
  });
});
