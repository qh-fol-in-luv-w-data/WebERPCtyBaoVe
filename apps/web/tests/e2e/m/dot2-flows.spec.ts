import { expect, test } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";
import { seedNow } from "../seed-expect";

const seed = seedNow();
const employeeOf = (uid: string) => seed.employees.find((e) => e.id === seed.users.find((u) => u.id === uid)!.employeeId)!;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("nhân sự giao khóa → bảo vệ S04 thấy việc, học, trượt rồi đạt → điểm trong hồ sơ và danh sách học viên", async ({ page, request }) => {
  const guard = employeeOf(IDS.users.guardS4);
  await loginAs(page, IDS.users.hr);
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}`);
  await page.getByRole("button", { name: "Giao khóa" }).click();
  await page.getByLabel("Tìm nhân viên").fill(guard.code);
  await page.getByRole("checkbox", { name: new RegExp(guard.code) }).check();
  await page.getByRole("button", { name: "Giao", exact: true }).click();
  await expect(page.getByText("Đã giao 1 lượt")).toBeVisible();

  await loginAs(page, IDS.users.guardS4);
  await page.goto("/m");
  await page.getByRole("link", { name: /Học: Phòng cháy chữa cháy cơ bản/ }).click();
  for (const [i, lesson] of [/Nguyên nhân gây cháy/, /Sử dụng bình chữa cháy/].entries()) {
    if (i === 0) await page.getByRole("link", { name: lesson }).click();
    await expect(page.getByRole("heading", { level: 1, name: lesson })).toBeVisible();
    await setClock(request, `2026-12-10T21:3${i + 1}:00+07:00`);
    await page.reload();
    await page.getByRole("button", { name: "Hoàn thành bài" }).click();
    await expect(page.getByRole("heading", { level: 1, name: lesson })).toHaveCount(0);
  }
  const round = async (picks: string[]) => {
    await expect(page.getByTestId("cau-hoi")).toHaveCount(4);
    for (const [i, t] of picks.entries()) await page.getByTestId("cau-hoi").nth(i).getByText(t, { exact: true }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
  };
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await round(["Dọn tài sản", "113", "Chỉ chất rắn", "Khói"]);
  await expect(page.getByRole("heading", { level: 1, name: "Chưa đạt" })).toBeVisible();
  await page.getByRole("link", { name: "Về khóa học" }).click();
  await page.getByRole("button", { name: "Làm lại" }).click();
  await round(["Báo động cho mọi người", "114", "Chất rắn, lỏng, khí và thiết bị điện", "Gốc lửa"]);
  await expect(page.getByRole("heading", { level: 1, name: "Đạt" })).toBeVisible();

  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${guard.id}?tab=dao-tao`);
  await expect(page.locator("#khoa-dao-tao").getByRole("row", { name: /Phòng cháy chữa cháy/ })).toContainText("100");
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}?tab=hoc-vien`);
  await expect(page.getByRole("row", { name: new RegExp(guard.fullName) })).toContainText("Đạt");
});

test("việc của sự cố chưa đóng → tự vào tồn đọng báo cáo tuần của chỉ huy → đóng ở đó → bảng việc và sự cố thấy Xong", async ({ page }) => {
  // S01 không có sự cố mở trong seed nên chỉ huy báo một sự cố trước
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/su-co/moi");
  const next = page.getByRole("button", { name: "Tiếp tục" });
  await page.getByLabel("Mục tiêu").selectOption(IDS.sites.s1);
  await page.getByLabel("Giờ xảy ra").fill("20:15");
  await next.click();
  await page.getByLabel("Loại sự cố").selectOption("Mất trộm, mất tài sản");
  await page.getByLabel("Mức độ").selectOption("medium");
  await next.click();
  await page.getByLabel("Diễn biến").fill("Mất bóng đèn hành lang B2, khu vực tối hoàn toàn.");
  for (let i = 0; i < 3; i++) await next.click();
  await page.getByRole("button", { name: "Gửi báo cáo sự cố" }).click();
  await expect(page).toHaveURL(/\/su-co\/inc-\d+$/);
  const url = page.url();
  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await page.getByRole("button", { name: "Giao việc khắc phục" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nội dung việc").fill("Sửa đèn hành lang B2");
  await dialog.getByLabel("Người xử lý").selectOption(IDS.users.commanderS1);
  await dialog.getByRole("button", { name: "Giao việc" }).click();
  await expect(page.getByText("Sửa đèn hành lang B2").first()).toBeVisible();

  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m/bao-cao-tuan/2026-11-30");
  const backlog = page.locator('[data-testid^="ton-dong-"]');
  await expect(backlog).toHaveCount(2);
  const mine = backlog.filter({ hasText: "Sửa đèn hành lang B2" });
  await mine.getByText("Đã xử lý xong", { exact: true }).click();
  await mine.getByLabel("Kết quả xử lý").fill("Đã thay bóng và thử công tắc");
  const other = backlog.filter({ hasNotText: "Sửa đèn hành lang B2" });
  await other.getByText("Chuyển tuần sau", { exact: true }).click();
  await other.getByLabel("Lý do chuyển tuần").fill("Chờ cấp bóng mới");
  for (const g of await page.getByRole("radiogroup", { name: /^[1-4]\. / }).all()) await g.getByText("Đạt", { exact: true }).click();
  await page.getByLabel(/^5\. /).fill("2");
  await page.getByRole("radiogroup", { name: /^6\. / }).getByText("4", { exact: true }).click();
  await page.getByLabel(/^7\. /).fill("Ca trực ổn định");
  await page.getByRole("button", { name: "Nộp báo cáo" }).click();
  await expect(page).toHaveURL(/\/m\/bao-cao-tuan$/);

  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await expect(page.locator('[data-testid^="viec-VX-"]').filter({ hasText: "Sửa đèn hành lang B2" })).toContainText("Xong");
  await expect(page.getByText("Đã thay bóng và thử công tắc").first()).toBeVisible();
});

test("kết thúc dự án → khảo sát cuối dự án được gửi, trả lời được bằng link trong thư", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto(`/muc-tieu/du-an/${IDS.projects.p1}`);
  await page.getByRole("button", { name: "Kết thúc dự án" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Kết thúc dự án" }).click();
  await expect(page.getByText("Đã kết thúc dự án")).toBeVisible();
  await page.goto("/khao-sat?ky=END");
  await expect(page.getByTestId("kpi-tra-loi")).toContainText("0/1");
  await page.goto("/khao-sat/lan-gui");
  await page.getByRole("row", { name: /Kết thúc dự án/ }).getByRole("button", { name: /Xem thư/ }).click();
  const href = await page.getByTestId("thu-di").getByRole("link", { name: "Mở link trong thư" }).getAttribute("href");
  await page.goto(href!);
  await expect(page.getByText(/Bảo vệ tòa nhà An Phú 2026 · Kết thúc dự án/)).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: /An Phú Tower/ })).toHaveCount(2);
});

test("ranh giới quyền: chỉ huy và bảo vệ không vào màn của người khác", async ({ page }) => {
  // Bảo vệ mở trang quản trị thì về app (hành vi Đợt 1); các vai trò khác tới trang báo không có quyền
  const denied = /\/khong-co-quyen$/;
  const blocked: [string, string[], RegExp][] = [
    [IDS.users.commanderS1, ["/khao-sat", "/dao-tao", "/bao-cao-tuan/mau", `/bao-cao-tuan/wr-${IDS.sites.s3}-2026-11-30`, "/khach-hang/c-02"], denied],
    [IDS.users.guardS1, ["/su-co", "/khach-hang"], /\/m$/],
    [IDS.users.guardS1, ["/m/bao-cao-tuan"], denied],
    [IDS.users.managerHn, ["/khao-sat/mau", `/muc-tieu/du-an/${IDS.projects.p3}`, "/khach-hang/c-03"], denied],
    [IDS.users.accountant, ["/su-co", "/khao-sat", "/dao-tao"], denied],
  ];
  for (const [uid, paths, to] of blocked) {
    await loginAs(page, uid);
    for (const p of paths) { await page.goto(p); await expect(page, `${uid} ${p}`).toHaveURL(to); }
  }
});
