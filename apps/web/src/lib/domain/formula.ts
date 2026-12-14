/** Bộ đánh giá công thức lương tự viết (R10: "không eval mã tùy ý"; không thêm gói npm). */
export const FORMULA_VARIABLES = ["gio_thuong", "gio_dem", "gio_them", "gio_le", "don_gia"] as const;
export type FormulaVariable = (typeof FORMULA_VARIABLES)[number];
export const FORMULA_FUNCTIONS = ["min", "max", "round"] as const;
type Fn = (typeof FORMULA_FUNCTIONS)[number];

export type FormulaNode =
  | { t: "num"; v: number }
  | { t: "var"; name: string }
  | { t: "neg"; e: FormulaNode }
  | { t: "bin"; op: "+" | "-" | "*" | "/"; l: FormulaNode; r: FormulaNode }
  | { t: "call"; fn: Fn; args: FormulaNode[] };

export class FormulaError extends Error {
  readonly pos: number;
  constructor(message: string, pos: number) { super(message); this.name = "FormulaError"; this.pos = pos; }
}

export const FORMULA_MAX_LENGTH = 500;
const MAX_DEPTH = 20;

type Tok = { k: "num"; v: number; pos: number } | { k: "id"; v: string; pos: number } | { k: "op"; v: string; pos: number } | { k: "end"; pos: number };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (c === " " || c === "\t" || c === "\n") { i++; continue; }
    const num = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (num) { out.push({ k: "num", v: Number(num[0]), pos: i }); i += num[0].length; continue; }
    const id = /^[a-z_][a-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ k: "id", v: id[0], pos: i }); i += id[0].length; continue; }
    if ("+-*/(),".includes(c)) { out.push({ k: "op", v: c, pos: i }); i++; continue; }
    if (/[A-Z]/.test(c)) throw new FormulaError("Tên biến viết chữ thường, không dấu.", i);
    throw new FormulaError(`Ký tự không dùng được: "${c}".`, i);
  }
  out.push({ k: "end", pos: src.length });
  return out;
}

export function parseFormula(src: string, allowed: readonly string[] = FORMULA_VARIABLES): FormulaNode {
  if (src.trim() === "") throw new FormulaError("Công thức đang trống.", 0);
  if (src.length > FORMULA_MAX_LENGTH) throw new FormulaError(`Công thức dài quá ${FORMULA_MAX_LENGTH} ký tự.`, FORMULA_MAX_LENGTH);
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p]!;
  const isOp = (v: string) => { const t = peek(); return t.k === "op" && t.v === v; };
  const expect = (v: string) => {
    if (!isOp(v)) throw new FormulaError(`Thiếu "${v}".`, peek().pos);
    p++;
  };
  const expr = (depth: number): FormulaNode => {
    if (depth > MAX_DEPTH) throw new FormulaError("Công thức lồng quá sâu.", peek().pos);
    let l = term(depth);
    while (isOp("+") || isOp("-")) { const op = (toks[p++] as { v: "+" | "-" }).v; l = { t: "bin", op, l, r: term(depth) }; }
    return l;
  };
  const term = (depth: number): FormulaNode => {
    let l = unary(depth);
    while (isOp("*") || isOp("/")) { const op = (toks[p++] as { v: "*" | "/" }).v; l = { t: "bin", op, l, r: unary(depth) }; }
    return l;
  };
  const unary = (depth: number): FormulaNode => {
    if (isOp("-")) { p++; if (depth + 1 > MAX_DEPTH) throw new FormulaError("Công thức lồng quá sâu.", peek().pos); return { t: "neg", e: unary(depth + 1) }; }
    return primary(depth);
  };
  const primary = (depth: number): FormulaNode => {
    const t = peek();
    if (t.k === "num") { p++; return { t: "num", v: t.v }; }
    if (t.k === "id") {
      p++;
      if (isOp("(")) {
        if (!(FORMULA_FUNCTIONS as readonly string[]).includes(t.v)) throw new FormulaError(`Không có hàm "${t.v}". Dùng: ${FORMULA_FUNCTIONS.join(", ")}.`, t.pos);
        p++;
        const args: FormulaNode[] = [];
        if (!isOp(")")) {
          args.push(expr(depth + 1));
          while (isOp(",")) { p++; args.push(expr(depth + 1)); }
        }
        expect(")");
        if (t.v === "round" && args.length !== 1) throw new FormulaError("Hàm round nhận đúng 1 giá trị.", t.pos);
        if (args.length === 0) throw new FormulaError(`Hàm ${t.v} cần ít nhất 1 giá trị.`, t.pos);
        return { t: "call", fn: t.v as Fn, args };
      }
      if (!allowed.includes(t.v)) throw new FormulaError(`Không có biến "${t.v}". Dùng: ${allowed.join(", ")}.`, t.pos);
      return { t: "var", name: t.v };
    }
    if (t.k === "op" && t.v === "(") { p++; const e = expr(depth + 1); expect(")"); return e; }
    throw new FormulaError(t.k === "end" ? "Công thức kết thúc giữa chừng." : `Không mong đợi "${t.v}" ở đây.`, t.pos);
  };
  const root = expr(0);
  if (peek().k !== "end") throw new FormulaError(`Thừa "${(peek() as { v: string }).v}" ở cuối.`, peek().pos);
  return root;
}

export function evalFormula(n: FormulaNode, vars: Readonly<Record<string, number>>): number {
  const v = ((): number => {
    switch (n.t) {
      case "num": return n.v;
      case "var": {
        const x = vars[n.name];
        if (x === undefined) throw new FormulaError(`Thiếu giá trị cho biến "${n.name}".`, -1);
        return x;
      }
      case "neg": return -evalFormula(n.e, vars);
      case "bin": {
        const l = evalFormula(n.l, vars), r = evalFormula(n.r, vars);
        if (n.op === "/" && r === 0) throw new FormulaError("Công thức chia cho 0.", -1);
        return n.op === "+" ? l + r : n.op === "-" ? l - r : n.op === "*" ? l * r : l / r;
      }
      case "call": {
        const a = n.args.map((x) => evalFormula(x, vars));
        return n.fn === "min" ? Math.min(...a) : n.fn === "max" ? Math.max(...a) : Math.round(a[0]!);
      }
    }
  })();
  if (!Number.isFinite(v)) throw new FormulaError("Kết quả không phải số hữu hạn.", -1);
  return v;
}

export function variablesUsed(n: FormulaNode, acc = new Set<string>()): Set<string> {
  if (n.t === "var") acc.add(n.name);
  else if (n.t === "neg") variablesUsed(n.e, acc);
  else if (n.t === "bin") { variablesUsed(n.l, acc); variablesUsed(n.r, acc); }
  else if (n.t === "call") n.args.forEach((a) => variablesUsed(a, acc));
  return acc;
}

/** Công thức mặc định của seed. Hệ số theo BLLĐ 2019 Điều 98 – tham khảo, chờ kế toán và pháp chế xác nhận (K2). */
export const DEFAULT_FORMULA = "gio_thuong * don_gia + gio_dem * don_gia * 1.3 + gio_them * don_gia * 1.5 + gio_le * don_gia * 3";
