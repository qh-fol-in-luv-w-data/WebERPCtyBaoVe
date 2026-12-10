export interface Oklch { l: number; c: number; h: number }

export function parseOklch(value: string): Oklch | null {
  const m = value.trim().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/);
  if (!m) return null;
  const l = Number(m[1]) / (m[2] === "%" ? 100 : 1);
  return { l, c: Number(m[3]), h: Number(m[4]) };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** OKLCH → sRGB tuyến tính (Björn Ottosson), đã kẹp vào [0,1]. */
export function oklchToLinearRgb({ l, c, h }: Oklch): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const [L, M, S] = [l_ ** 3, m_ ** 3, s_ ** 3];
  return [
    clamp01(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    clamp01(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    clamp01(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ];
}

export function relativeLuminance(o: Oklch): number {
  const [r, g, b] = oklchToLinearRgb(o);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const oa = parseOklch(a);
  const ob = parseOklch(b);
  if (!oa || !ob) throw new Error(`Không đọc được màu: ${a} / ${b}`);
  const [hi, lo] = [relativeLuminance(oa), relativeLuminance(ob)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export function parseCssVariables(css: string, selector: ":root" | ".dark"): Record<string, string> {
  const escaped = selector.replace(".", "\\.");
  const block = css.match(new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[2] ?? "";
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
