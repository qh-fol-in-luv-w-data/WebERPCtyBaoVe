import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { can } from "@/lib/domain/permissions";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const db = seedNow();
const nv = (code: string) => db.employees.find((e) => e.code === code)!.id;
const firstSubmittedSlot = db.submissions.find((s) => s.slotId.includes(":2026-12-09:"))!.slotId;

const ROUTES: { name: string; path: string; user: string | null; status?: number; heading?: RegExp }[] = [
  { name: "dang-nhap", path: "/dang-nhap", user: null, heading: /Đăng nhập bản demo/ },
  { name: "khong-co-quyen", path: "/khong-co-quyen", user: IDS.users.commanderS1, heading: /Bạn không có quyền xem trang này/ },
  { name: "tong-quan", path: "/tong-quan", user: IDS.users.admin, heading: /Tổng quan/ },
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
  { name: "m-dang-nhap", path: "/m/dang-nhap", user: null, heading: /App tuần tra/ },
  { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
  { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
  { name: "m-dong-bo", path: "/m/dong-bo", user: IDS.users.guardS1 },
  { name: "m-lich-ca", path: "/m/lich-ca", user: IDS.users.guardS1 },
  { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
  { name: "m-tai-khoan", path: "/m/tai-khoan", user: IDS.users.guardS1 },
  { name: "kh-bao-cao", path: `/r/${DEMO_TOKENS.s1Yesterday}`, user: null },
  { name: "kh-het-hieu-luc", path: `/r/${DEMO_TOKENS.s3Revoked}`, user: null, status: 404, heading: /^Link không còn hiệu lực$/ },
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
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      // Chỉ bỏ qua đúng lỗi tải tài nguyên 404 của chính URL /r/ đang kiểm
      const own404 = r.status === 404 && m.text().includes("Failed to load resource") && m.text().includes("404") && m.location().url.includes(r.path);
      if (!own404) errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    for (const theme of THEMES) {
      await page.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        const res = await page.goto(r.path);
        expect(res!.status(), r.path).toBe(r.status ?? 200);
        await page.waitForLoadState("networkidle");
        // Không bị chuyển hướng: URL cuối cùng đúng route đã mở
        const want = new URL(r.path, "http://x");
        await expect(page, `${r.name} URL cuối`).toHaveURL((u) => u.pathname === want.pathname && u.search === want.search);
        await expect(page.locator("main").first(), `${r.name} có main`).toBeVisible();
        // `?o=` mở sheet modal: Radix đặt aria-hidden cho phần còn lại nên chỉ kiểm h1 có trong DOM
        const h1 = page.locator("h1").first();
        await expect(h1, `${r.name} có h1`).toBeAttached();
        if (r.name === "tuan-tra-o") await expect(page.getByRole("dialog")).toBeVisible();
        if (r.heading) await expect(h1, `${r.name} tiêu đề`).toHaveText(r.heading);
        if (r.name === "khong-co-quyen") await expect(page.getByText("Trang này nằm ngoài vai trò hoặc phạm vi dữ liệu của tài khoản")).toBeVisible();
        if (r.name === "dang-nhap" || r.name === "m-dang-nhap") {
          // Trang chọn tài khoản demo: không có ô nhập, mỗi tài khoản là một nút gửi có tên
          const buttons = page.locator("form button[type=submit]");
          await expect(buttons).toHaveCount(r.name === "dang-nhap" ? db.users.length : db.users.filter((u) => can(u, "patrol.submit") && u.scope.type === "site").length);
          for (const b of await buttons.all()) expect((await b.innerText()).trim().length).toBeGreaterThan(0);
        }
        if (r.status === 404) {
          await expect(page.getByText(/Link đã hết hạn, đã bị thu hồi hoặc không đúng/)).toBeVisible();
          await expect(page.locator('[data-testid^="kpi-"]')).toHaveCount(0);
          await expect(page.locator("table")).toHaveCount(0);
          await expect(page.getByText("Hòa Bình Mart")).toHaveCount(0);
        }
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
