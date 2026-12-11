import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

const ROUTES = [
  { name: "m-dang-nhap", path: "/m/dang-nhap", user: null },
  { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
  { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
  { name: "m-dong-bo", path: "/m/dong-bo", user: IDS.users.guardS1 },
  { name: "m-lich-ca", path: "/m/lich-ca", user: IDS.users.guardS1 },
  { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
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
      const small = await page.locator("main a:visible, main button:visible, nav a:visible").evaluateAll((els) =>
        els.filter((e) => { const b = e.getBoundingClientRect(); return b.height < 48 && b.width < 48; }).map((e) => (e.textContent ?? e.getAttribute("aria-label") ?? "").trim()));
      expect(small).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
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
  });
}
