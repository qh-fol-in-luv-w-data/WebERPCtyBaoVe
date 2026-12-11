import { expect, test } from "@playwright/test";
import { DEMO_TOKENS } from "@/lib/mock/fixtures";
import { resetData } from "./helpers";

test("bản in /r: ẩn nút Tải PDF, nền trắng, ô lưới giữ màu", async ({ page, request }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeHidden();
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBg).toMatch(/rgb\(255, 255, 255\)|rgba\(0, 0, 0, 0\)/);
  const cell = page.locator("[data-slot-id][data-status='on_time']").first();
  await expect(cell).toBeVisible();
  expect(await cell.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.setViewportSize({ width: 794, height: 1123 }); // A4 ở 96dpi
  await page.screenshot({ path: "tests/e2e/__screenshots__/kh-bao-cao-in.png", fullPage: true });
});

test("bản in /r từ chế độ tối: vẫn dùng màu sáng trên giấy trắng", async ({ page, request }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeHidden();

  await expect(page.locator("[data-print-keep-color]", { hasText: "Đã duyệt bởi" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Chú giải trạng thái" }).first().getByRole("listitem").filter({ hasText: "Không an toàn" })).toBeVisible();

  const result = await page.evaluate(() => {
    // Màu đã tính (rgb/oklch/…) → sRGB qua canvas, rồi tỉ lệ tương phản WCAG
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const rgba = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#000"; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return Array.from(ctx.getImageData(0, 0, 1, 1).data); };
    const lum = (c: string) => { const [r, g, b] = rgba(c).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };
    // Nền thật phía sau phần tử khi in: tổ tiên gần nhất có nền đặc, không có thì là giấy trắng
    const paper = (el: Element) => { for (let n: Element | null = el; n; n = n.parentElement) { const bg = getComputedStyle(n).backgroundColor; if (rgba(bg)[3] === 255) return bg; } return "#fff"; };
    const approvalBox = Array.from(document.querySelectorAll<HTMLElement>("[data-print-keep-color]")).find((e) => e.textContent?.includes("Đã duyệt bởi"))!;
    const mutedEl = Array.from(document.querySelectorAll<HTMLElement>(".text-muted-foreground")).find((e) => e.offsetParent !== null)!;
    const li = Array.from(document.querySelectorAll<HTMLElement>('ul[aria-label="Chú giải trạng thái"] li')).find((e) => e.textContent?.includes("Không an toàn"))!;
    const mark = li.querySelector("svg[data-shape]")!; // dấu hình StatusMark, không phải icon trong ô mẫu
    const markBg = paper(mark);
    const labelOnPaper = ratio(markBg, "#fff");
    return {
      approvalBorder: ratio(getComputedStyle(approvalBox).borderTopColor, "#fff"),
      mutedText: ratio(getComputedStyle(mutedEl).color, paper(mutedEl)),
      // Dấu Không an toàn thấy được trên nền ngay sau nó; nếu nằm trong nhãn đặc thì nhãn đó cũng phải nổi trên giấy trắng
      legendUnsafeMark: ratio(getComputedStyle(mark).color, markBg),
      legendUnsafeLabelOnPaper: labelOnPaper < 1.05 ? null : labelOnPaper,
    };
  });
  expect.soft(result.approvalBorder, "viền hộp Đã duyệt trên giấy trắng").toBeGreaterThanOrEqual(3);
  expect.soft(result.mutedText, "chữ phụ trên giấy trắng").toBeGreaterThanOrEqual(3);
  expect.soft(result.legendUnsafeMark, "dấu Không an toàn của chú giải").toBeGreaterThanOrEqual(3);
  if (result.legendUnsafeLabelOnPaper !== null) expect.soft(result.legendUnsafeLabelOnPaper, "nhãn Không an toàn của chú giải trên giấy trắng").toBeGreaterThanOrEqual(3);
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({ path: "tests/e2e/__screenshots__/kh-bao-cao-in-toi.png", fullPage: true });
});
