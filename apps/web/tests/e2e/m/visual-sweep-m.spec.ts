import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";
import { swappableShift } from "../seed-expect";

/** Vùng chạm < 48px chiều cao (spec 6.1). Bỏ qua link nằm trong đoạn chữ; control bọc trong <label> tính theo label. */
function smallTargets(els: Element[]) {
  return els.filter((e) => {
    if (e.tagName === "A" && getComputedStyle(e).display === "inline"
      && (e.parentElement?.textContent ?? "").trim().length > (e.textContent ?? "").trim().length) return false;
    const target = e.closest("label") ?? e;
    return target.getBoundingClientRect().height < 48;
  }).map((e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").trim()}" ${Math.round(e.getBoundingClientRect().height)}px`);
}

const ROUTES = [
  { name: "m-dang-nhap", path: "/m/dang-nhap", user: null },
  { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
  { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
  { name: "m-dong-bo", path: "/m/dong-bo", user: IDS.users.guardS1 },
  { name: "m-lich-ca", path: "/m/lich-ca", user: IDS.users.guardS1 },
  { name: "m-lich-ca-s04", path: "/m/lich-ca", user: IDS.users.guardS4 },
  { name: "m-xin-nghi", path: "/m/lich-ca/xin-nghi", user: IDS.users.guardS1 },
  { name: "m-nhuong-ca", path: `/m/lich-ca/doi-ca/${swappableShift(IDS.users.guardS4)}`, user: IDS.users.guardS4 },
  { name: "m-phieu-luong", path: "/m/phieu-luong", user: IDS.users.guardS1 },
  { name: "m-phieu-luong-chi-tiet", path: "/m/phieu-luong/ps-2026-11-NV0002", user: IDS.users.guardS1 },
  { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
  { name: "m-khoa-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}`, user: IDS.users.guardS1 },
  { name: "m-bai-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}/bai/ls-pc01-1`, user: IDS.users.guardS1 },
  { name: "m-hom-nay-chi-huy", path: "/m", user: IDS.users.commanderS1 },
  { name: "m-bao-cao-tuan", path: "/m/bao-cao-tuan", user: IDS.users.commanderS1 },
  { name: "m-bao-cao-tuan-nop", path: "/m/bao-cao-tuan/2026-11-30", user: IDS.users.commanderS1 },
  { name: "m-tai-khoan", path: "/m/tai-khoan", user: IDS.users.guardS1 },
] as const;

test.describe.configure({ timeout: 120_000 });

for (const scheme of ["light", "dark"] as const) {
  for (const r of ROUTES) {
    test(`quét mobile ${r.name} ${scheme}`, async ({ page, request }) => {
      await resetData(request);
      await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
      // Không đặt localStorage: kiểm chế độ tối theo prefers-color-scheme (spec 6.1)
      await page.emulateMedia({ colorScheme: scheme });
      if (r.user) await loginAs(page, r.user);
      const errors: string[] = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(r.path);
      expect(res!.status()).toBe(200);
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL((u) => u.pathname === r.path);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("html")).toHaveClass(scheme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/);
      await page.screenshot({ path: `tests/e2e/__screenshots__/mobile-${r.name}-${scheme}.png`, fullPage: true });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      // Vùng chạm ≥ 48px cho nút và link trong main (spec 6.1)
      expect(await page.locator("main a:visible, main button:visible, main summary:visible, main input:visible, main select:visible, main textarea:visible, nav a:visible").evaluateAll(smallTargets)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
  test(`quét mobile làm bài và kết quả ${scheme}`, async ({ page, request }) => {
    await resetData(request);
    await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
    await page.emulateMedia({ colorScheme: scheme });
    await loginAs(page, IDS.users.guardS1);
    const course = `/m/hoc-tap/${DOT2.enrollmentPc01}`;
    for (const [i, lesson] of ["ls-pc01-1", "ls-pc01-2"].entries()) {
      await page.goto(`${course}/bai/${lesson}`);
      await setClock(request, `2026-12-10T21:3${i + 1}:00+07:00`);
      await page.reload();
      await page.getByRole("button", { name: "Hoàn thành bài" }).click();
      await page.waitForURL((u) => !u.pathname.endsWith(lesson));
    }
    await page.goto(course);
    await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
    await expect(page.getByTestId("cau-hoi")).toHaveCount(4);
    const check = async (name: string) => {
      await page.screenshot({ path: `tests/e2e/__screenshots__/mobile-${name}-${scheme}.png`, fullPage: true });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
      expect(await page.locator("main a:visible, main button:visible, main input:visible").evaluateAll(smallTargets)).toEqual([]);
    };
    await check("m-lam-bai");
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByTestId("ket-qua")).toBeVisible();
    await check("m-ket-qua");
  });
  test(`quét mobile màn chụp ${scheme}`, async ({ page, request }) => {
    await resetData(request);
    await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
    await page.emulateMedia({ colorScheme: scheme });
    await loginAs(page, IDS.users.guardS1);
    await page.goto("/m");
    await page.getByRole("link", { name: "Chụp Cổng chính" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radiogroup", { name: "Kết quả kiểm tra" })).toBeVisible();
    await page.screenshot({ path: `tests/e2e/__screenshots__/mobile-man-chup-${scheme}.png`, fullPage: true });
    const axe = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    // Vùng chạm trong màn chụp: sau khi chụp một ảnh (nút Xóa ảnh) và chọn Không an toàn (danh sách mục kiểm tra)
    await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
    await expect(dialog.getByRole("img", { name: "Ảnh đã chụp 1" })).toBeVisible();
    await dialog.getByRole("radio", { name: "Không an toàn" }).click();
    await expect(dialog.getByRole("group", { name: "Mục không an toàn" })).toBeVisible();
    expect(await dialog.locator("a:visible, button:visible").evaluateAll(smallTargets)).toEqual([]);
  });
}
