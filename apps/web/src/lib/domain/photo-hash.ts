export const NEAR_DUPLICATE_MAX_DISTANCE = 5;

/** aHash: so từng điểm của ảnh xám 8×8 với giá trị trung bình → 64 bit → 16 ký tự hex */
export function averageHash(gray: ArrayLike<number>): string {
  if (gray.length !== 64) throw new Error("Cần 64 điểm ảnh xám (8×8)");
  let sum = 0;
  for (let i = 0; i < 64; i++) sum += gray[i]!;
  const avg = sum / 64;
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    let nibble = 0;
    for (let j = 0; j < 4; j++) nibble = (nibble << 1) | (gray[i + j]! >= avg ? 1 : 0);
    hex += nibble.toString(16);
  }
  return hex;
}

export function hammingHex(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}
