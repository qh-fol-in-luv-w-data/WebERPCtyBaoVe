import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULA, evalFormula, parseFormula, variablesUsed } from "@/lib/domain/formula";

const run = (src: string, vars: Record<string, number> = {}) => evalFormula(parseFormula(src, ["a", "b", ...Object.keys(vars)]), vars);

describe("bộ đánh giá công thức lương", () => {
  it("công thức mặc định", () => {
    const v = evalFormula(parseFormula(DEFAULT_FORMULA), { gio_thuong: 8, gio_dem: 0, gio_them: 2, gio_le: 0, don_gia: 30_000 });
    expect(v).toBe(330_000);
    expect(variablesUsed(parseFormula(DEFAULT_FORMULA)).size).toBe(5);
  });
  it("thứ tự phép tính, ngoặc, dấu âm, hàm", () => {
    expect(run("2 + 3 * 4")).toBe(14);
    expect(run("(2 + 3) * 4")).toBe(20);
    expect(run("-2 * -3")).toBe(6);
    expect(run("10 - 4 - 3")).toBe(3);
    expect(run("min(1, 2, 3) + max(4, 5) + round(2.5)")).toBe(9);
  });
  it("chặn biến, hàm và ký tự lạ (không chạy mã)", () => {
    expect(() => parseFormula("luong_cb * 2")).toThrow('Không có biến "luong_cb"');
    expect(() => parseFormula("eval(1)")).toThrow('Không có hàm "eval"');
    expect(() => parseFormula("process.exit()")).toThrow("Ký tự không dùng được");
    expect(() => parseFormula("constructor")).toThrow("Không có biến");
    expect(() => parseFormula("Don_gia")).toThrow("chữ thường");
    expect(() => parseFormula("x[0]")).toThrow("Ký tự không dùng được");
  });
  it("báo lỗi cú pháp dễ hiểu", () => {
    expect(() => parseFormula("")).toThrow("trống");
    expect(() => parseFormula("1 +")).toThrow("kết thúc giữa chừng");
    expect(() => parseFormula("(1 + 2")).toThrow('Thiếu ")"');
    expect(() => parseFormula("1 2")).toThrow('Thừa "2"');
    expect(() => parseFormula("round(1, 2)")).toThrow("đúng 1");
    expect(() => parseFormula("1+".repeat(260) + "1")).toThrow("dài quá");
    expect(() => parseFormula(`${"(".repeat(30)}1${")".repeat(30)}`)).toThrow("lồng quá sâu");
  });
  it("chia cho 0 là lỗi khi tính", () => {
    expect(() => run("a / b", { a: 1, b: 0 })).toThrow("chia cho 0");
  });
});
