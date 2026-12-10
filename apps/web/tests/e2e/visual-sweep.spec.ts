import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const db = seedNow();
const nv = (code: string) => db.employees.find((e) => e.code === code)!.id;
const firstSubmittedSlot = db.submissions.find((s) => s.slotId.includes(":2026-12-09:"))!.slotId;

const ROUTES: { name: string; path: string; user: string | null; status?: number }[] = [
  { name: "dang-nhap", path: "/dang-nhap", user: null },
  { name: "khong-co-quyen", path: "/khong-co-quyen", user: IDS.users.commanderS1 },
  { name: "tong-quan", path: "/tong-quan", user: IDS.users.admin },
  { name: "tuan-tra", path: "/tuan-tra", user: IDS.users.admin },
  { name: "tuan-tra-o", path: `/tuan-tra?ngay=2026-12-09&o=${encodeURIComponent(firstSubmittedSlot)}`, user: IDS.users.admin },
  { name: "nhan-su", path: "/nhan-su", user: IDS.users.hr },
  { name: "nhan-su-chi-tiet", path: `/nhan-su/${nv("NV0002")}`, user: IDS.users.hr },
  { name: "nhan-su-dao-tao", path: `/nhan-su/${nv("NV0002")}?tab=dao-tao`, user: IDS.users.hr },
  { name: "nhan-su-moi", path: "/nhan-su/moi", user: IDS.users.hr },
  { name: "ly-lich", path: `/nhan-su/ly-lich?ids=${nv("NV0002")},${nv("NV0003")}`, user: IDS.users.hr },
  { name: "so-lao-dong", path: "/nhan-su/so-quan-ly-lao-dong", user: IDS.users.hr },
  { name: "muc-tieu", path: "/muc-tieu", user: IDS.users.admin },
  { name: "muc-tieu-chi-tiet", path: `/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`, user: IDS.users.managerHn },
  { name: "bao-cao-ngay", path: "/bao-cao-ngay", user: IDS.users.managerHn },
  { name: "bao-cao-chi-tiet", path: "/bao-cao-ngay/dr-S01-2026-12-09", user: IDS.users.managerHn },
  { name: "dang-xay-dung", path: "/hop-dong", user: IDS.users.admin },
  { name: "m-dang-nhap", path: "/m/dang-nhap", user: null },
  { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
  { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
  { name: "m-dong-bo", path: "/m/dong-bo", user: IDS.users.guardS1 },
  { name: "m-lich-ca", path: "/m/lich-ca", user: IDS.users.guardS1 },
  { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
  { name: "m-tai-khoan", path: "/m/tai-khoan", user: IDS.users.guardS1 },
  { name: "kh-bao-cao", path: `/r/${DEMO_TOKENS.s1Yesterday}`, user: null },
  { name: "kh-het-hieu-luc", path: `/r/${DEMO_TOKENS.s3Revoked}`, user: null, status: 404 },
];
const VIEWPORTS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
const THEMES = ["light", "dark"] as const;

test.describe.configure({ timeout: 180_000 });

for (const r of ROUTES) {
  test(`quét ${r.name}`, async ({ page, request }) => {
    await resetData(request);
    await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
    if (r.user) await loginAs(page, r.user);
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    for (const theme of THEMES) {
      await page.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        const res = await page.goto(r.path);
        expect(res!.status(), r.path).toBe(r.status ?? 200);
        await page.waitForLoadState("networkidle");
        await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/);
        await page.screenshot({ path: `tests/e2e/__screenshots__/${r.name}-${vp.width}-${theme}.png`, fullPage: true });
        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
        const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
        expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`), `${r.name} ${vp.width} ${theme}`).toEqual([]);
        if (vp.width === 390) {
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow, `${r.name} cuộn ngang ở 390px`).toBeLessThanOrEqual(1);
        }
      }
    }
    // Trang 404 có một lỗi console "Failed to load resource … 404" là đúng hành vi
    const unexpected = errors.filter((e) => !(r.status === 404 && /404/.test(e)));
    expect(unexpected, `${r.name} lỗi console`).toEqual([]);
  });
}
