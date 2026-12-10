import { describe, expect, it } from "vitest";
import { averageHash, hammingHex } from "@/lib/domain/photo-hash";

describe("mã ảnh trung bình (aHash)", () => {
  it("ảnh đồng màu → mọi bit 1", () => expect(averageHash(new Array(64).fill(120))).toBe("ffffffffffffffff"));
  it("nửa trên tối, nửa dưới sáng → 8 hex 0 rồi 8 hex f", () => {
    const gray = [...new Array(32).fill(10), ...new Array(32).fill(240)];
    expect(averageHash(gray)).toBe("00000000ffffffff");
  });
  it("sai số điểm ảnh thì báo lỗi", () => expect(() => averageHash([1, 2, 3])).toThrow("Cần 64 điểm ảnh xám (8×8)"));
  it("khoảng cách Hamming theo bit", () => {
    expect(hammingHex("0000000000000000", "000000000000000f")).toBe(4);
    expect(hammingHex("ff", "00")).toBe(8);
    expect(hammingHex("abc", "abc")).toBe(0);
    expect(hammingHex("ab", "abc")).toBe(Number.POSITIVE_INFINITY);
  });
});
