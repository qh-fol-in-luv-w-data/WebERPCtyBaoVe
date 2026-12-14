import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, DOT2, DOT3, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow, swappableShift } from "./seed-expect";

const db = seedNow();
const nv = (code: string) => db.employees.find((e) => e.code === code)!.id;
const firstSubmittedSlot = db.submissions.find((s) => s.slotId.includes(":2026-12-09:"))!.slotId;
const lateRecord = db.attendance.find((r) => r.workDate === "2026-12-10" && r.siteId === IDS.sites.s1 && r.lateMinutes > 5)!.id;
const laborContract = db.laborContracts.find((c) => c.employeeId === nv("NV0002"))!.id;
const openIncident = db.incidents.find((i) => i.status === "open")!.id;

const ROUTES: { name: string; path: string; user: string | null; status?: number; heading?: RegExp }[] = [
  { name: "dang-nhap", path: "/dang-nhap", user: null, heading: /^Đăng nhập$/ },
  { name: "khong-co-quyen", path: "/khong-co-quyen", user: IDS.users.commanderS1, heading: /Bạn không có quyền xem trang này/ },
  { name: "tong-quan", path: "/tong-quan", user: IDS.users.admin, heading: /Tổng quan/ },
  { name: "tuan-tra", path: "/tuan-tra", user: IDS.users.admin },
  { name: "tuan-tra-o", path: `/tuan-tra?ngay=2026-12-09&o=${encodeURIComponent(firstSubmittedSlot)}`, user: IDS.users.admin },
  { name: "nhan-su", path: "/nhan-su", user: IDS.users.hr },
  { name: "nhan-su-chi-tiet", path: `/nhan-su/${nv("NV0002")}`, user: IDS.users.hr },
  { name: "nhan-su-dao-tao", path: `/nhan-su/${nv("NV0002")}?tab=dao-tao`, user: IDS.users.hr },
  { name: "nhan-su-moi", path: "/nhan-su/moi", user: IDS.users.hr },
  { name: "nhan-su-nhap-excel", path: "/nhan-su/nhap-excel", user: IDS.users.hr },
  { name: "ly-lich", path: `/nhan-su/ly-lich?ids=${nv("NV0002")},${nv("NV0003")}`, user: IDS.users.hr },
  { name: "so-lao-dong", path: "/nhan-su/so-quan-ly-lao-dong", user: IDS.users.hr },
  { name: "muc-tieu", path: "/muc-tieu", user: IDS.users.admin },
  { name: "muc-tieu-chi-tiet", path: `/muc-tieu/${IDS.sites.s1}?tab=tuan-tra`, user: IDS.users.managerHn },
  { name: "bao-cao-ngay", path: "/bao-cao-ngay", user: IDS.users.managerHn },
  { name: "bao-cao-chi-tiet", path: "/bao-cao-ngay/dr-S01-2026-12-09", user: IDS.users.managerHn },
  // Đợt 2
  { name: "su-co", path: "/su-co", user: IDS.users.managerHn },
  { name: "viec-bang", path: "/su-co?muc=viec&kieu=bang", user: IDS.users.managerHn },
  { name: "viec-board", path: "/su-co?muc=viec", user: IDS.users.managerHn },
  { name: "su-co-moi", path: "/su-co/moi", user: IDS.users.managerHn },
  { name: "su-co-chi-tiet", path: `/su-co/${openIncident}`, user: IDS.users.admin },
  { name: "bao-cao-tuan", path: "/bao-cao-tuan", user: IDS.users.managerHn },
  { name: "bao-cao-tuan-chi-tiet", path: `/bao-cao-tuan/wr-${IDS.sites.s3}-2026-11-30`, user: IDS.users.managerHn },
  { name: "bao-cao-tuan-mau", path: "/bao-cao-tuan/mau", user: IDS.users.admin },
  { name: "dao-tao", path: "/dao-tao", user: IDS.users.hr },
  { name: "lo-trinh-chi-tiet", path: `/dao-tao/lo-trinh/${DOT2.paths.newHire}`, user: IDS.users.hr },
  { name: "khoa-hoc", path: "/dao-tao/khoa-hoc", user: IDS.users.hr },
  { name: "khoa-hoc-noi-dung", path: `/dao-tao/khoa-hoc/${DOT2.courses.pc01}?tab=noi-dung`, user: IDS.users.hr },
  { name: "khoa-hoc-kiem-tra", path: `/dao-tao/khoa-hoc/${DOT2.courses.pc01}?tab=kiem-tra`, user: IDS.users.hr },
  { name: "khoa-hoc-ket-qua", path: `/dao-tao/khoa-hoc/${DOT2.courses.vh01}?tab=hoc-vien`, user: IDS.users.hr },
  { name: "hoc-vien", path: "/dao-tao/hoc-vien", user: IDS.users.hr },
  { name: "khach-hang", path: "/khach-hang", user: IDS.users.admin },
  { name: "khach-hang-chi-tiet", path: "/khach-hang/c-01", user: IDS.users.managerHn },
  { name: "khach-hang-lien-he", path: "/khach-hang/c-01?tab=lien-he", user: IDS.users.managerHn },
  { name: "khach-hang-khao-sat", path: "/khach-hang/c-01?tab=khao-sat", user: IDS.users.managerHn },
  { name: "du-an", path: "/muc-tieu/du-an", user: IDS.users.admin },
  { name: "du-an-chi-tiet", path: `/muc-tieu/du-an/${IDS.projects.p1}`, user: IDS.users.managerHn },
  { name: "muc-tieu-bao-cao", path: `/muc-tieu/${IDS.sites.s2}?tab=bao-cao`, user: IDS.users.managerHn },
  { name: "khao-sat", path: "/khao-sat", user: IDS.users.admin },
  { name: "khao-sat-lan-gui", path: "/khao-sat/lan-gui", user: IDS.users.admin },
  { name: "khao-sat-lich", path: "/khao-sat/lich", user: IDS.users.admin },
  { name: "khao-sat-mau", path: "/khao-sat/mau", user: IDS.users.admin },
  { name: "khao-sat-soan-mau", path: `/khao-sat/mau/${DOT2.surveyTemplate}`, user: IDS.users.admin },
  { name: "khao-sat-phan-hoi", path: "/khao-sat/phan-hoi/sr-1", user: IDS.users.managerHn },
  { name: "m-bao-cao-tuan", path: "/m/bao-cao-tuan", user: IDS.users.commanderS1 },
  { name: "m-bao-cao-tuan-nop", path: "/m/bao-cao-tuan/2026-11-30", user: IDS.users.commanderS1 },
  { name: "m-khoa-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}`, user: IDS.users.guardS1 },
  { name: "m-bai-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}/bai/ls-pc01-1`, user: IDS.users.guardS1 },
  { name: "kh-khao-sat", path: `/s/${DEMO_TOKENS.surveyOpen}`, user: null, heading: /Đánh giá dịch vụ bảo vệ/ },
  { name: "kh-khao-sat-da-tra-loi", path: `/s/${DEMO_TOKENS.surveyAnswered}`, user: null, heading: /Cảm ơn Quý khách/ },
  { name: "kh-khao-sat-sai-link", path: "/s/link-khao-sat-khong-dung", user: null, status: 404, heading: /^Link không còn hiệu lực$/ },
  { name: "phan-ca", path: "/phan-ca", user: IDS.users.managerHn },
  { name: "phan-ca-tuan-nhap", path: `/phan-ca/${IDS.sites.s1}/2026-12-14`, user: IDS.users.managerHn },
  { name: "phan-ca-tuan-cong-bo", path: `/phan-ca/${IDS.sites.s3}/2026-12-07`, user: IDS.users.managerHn },
  { name: "phan-ca-don-nghi", path: "/phan-ca/don", user: IDS.users.commanderS1 },
  { name: "phan-ca-nhuong-ca", path: "/phan-ca/don?tab=nhuong-ca", user: IDS.users.managerHn },
  { name: "cham-cong", path: "/cham-cong", user: IDS.users.commanderS1 },
  { name: "cham-cong-ban-ghi", path: `/cham-cong?tu=2026-12-09&den=2026-12-10&xem=${lateRecord}`, user: IDS.users.managerHn },
  { name: "bang-cong", path: `/cham-cong/bang-cong/${nv("NV0002")}?ky=2026-12`, user: IDS.users.commanderS1 },
  { name: "luong", path: "/luong", user: IDS.users.accountant },
  { name: "luong-ky", path: "/luong/2026-11", user: IDS.users.accountant },
  { name: "luong-ky-dang-mo", path: "/luong/2026-12", user: IDS.users.accountant },
  { name: "luong-ky-dieu-chinh", path: "/luong/2026-12?tab=dieu-chinh", user: IDS.users.accountant },
  { name: "luong-ky-kiem-tra", path: "/luong/2026-12?tab=kiem-tra", user: IDS.users.accountant },
  { name: "luong-ky-nhat-ky", path: "/luong/2026-11?tab=nhat-ky", user: IDS.users.accountant },
  { name: "luong-phieu", path: "/luong/phieu/ps-2026-11-NV0002", user: IDS.users.accountant },
  { name: "luong-cau-hinh", path: "/luong/cau-hinh", user: IDS.users.accountant },
  { name: "luong-cong-thuc", path: "/luong/cau-hinh?tab=cong-thuc", user: IDS.users.accountant },
  { name: "luong-khoan", path: "/luong/cau-hinh?tab=khoan", user: IDS.users.accountant },
  { name: "hop-dong", path: "/hop-dong", user: IDS.users.admin },
  { name: "hop-dong-dich-vu", path: `/hop-dong/dich-vu/${DOT3.serviceContracts.c2}`, user: IDS.users.managerHn },
  { name: "hop-dong-tab-lao-dong", path: "/hop-dong?tab=lao-dong", user: IDS.users.hr },
  { name: "hop-dong-tab-sap-het-han", path: "/hop-dong?tab=sap-het-han", user: IDS.users.admin },
  { name: "hop-dong-tab-mau", path: "/hop-dong?tab=mau", user: IDS.users.hr },
  { name: "hop-dong-lao-dong", path: `/hop-dong/lao-dong/${laborContract}`, user: IDS.users.hr },
  { name: "hop-dong-van-ban", path: `/hop-dong/van-ban/cd-${DOT3.serviceContracts.c1}-1`, user: IDS.users.managerHn },
  { name: "hop-dong-ban-in", path: `/hop-dong/van-ban/cd-${DOT3.serviceContracts.c1}-1/in`, user: IDS.users.managerHn },
  { name: "hop-dong-soan", path: "/hop-dong/soan", user: IDS.users.managerHn },
  { name: "hop-dong-nhap", path: "/hop-dong/nhap", user: IDS.users.managerHn },
  { name: "hop-dong-soan-dien", path: `/hop-dong/soan?mau=${DOT3.templates.service}&hd=${DOT3.serviceContracts.draft}`, user: IDS.users.managerHn },
  { name: "khach-hang-hop-dong", path: "/khach-hang/c-01?tab=hop-dong", user: IDS.users.managerHn },
  { name: "nhan-su-hop-dong-luong", path: `/nhan-su/${nv("NV0002")}?tab=hop-dong-luong`, user: IDS.users.admin },
  { name: "hop-dong-mau", path: `/hop-dong/mau/${DOT3.templates.service}`, user: IDS.users.admin },
  { name: "m-phieu-luong", path: "/m/phieu-luong", user: IDS.users.guardS1 },
  { name: "m-phieu-luong-chi-tiet", path: "/m/phieu-luong/ps-2026-11-NV0002", user: IDS.users.guardS1 },
  { name: "m-xin-nghi", path: "/m/lich-ca/xin-nghi", user: IDS.users.guardS1 },
  { name: "m-nhuong-ca", path: `/m/lich-ca/doi-ca/${swappableShift(IDS.users.guardS4)}`, user: IDS.users.guardS4 },
  { name: "nguoi-dung", path: "/he-thong/nguoi-dung", user: IDS.users.admin },
  { name: "nguoi-dung-chi-tiet", path: `/he-thong/nguoi-dung/${IDS.users.guardS1}`, user: IDS.users.admin },
  { name: "vai-tro", path: "/he-thong/vai-tro", user: IDS.users.admin },
  { name: "audit-log", path: "/he-thong/audit-log", user: IDS.users.admin },
  { name: "cai-dat", path: "/he-thong/cai-dat", user: IDS.users.admin },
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
          await expect(page.locator('form input[name="username"]')).toHaveCount(1);
          await expect(page.locator('form input[name="password"][type="password"]')).toHaveCount(1);
          await expect(page.locator('form button[type="submit"]')).toHaveCount(1);
          await expect(page.locator('form button[name="userId"]')).toHaveCount(0);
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
