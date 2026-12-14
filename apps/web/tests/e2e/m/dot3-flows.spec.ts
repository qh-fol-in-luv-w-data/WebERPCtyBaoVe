import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { createGuardAccount, loginAs, resetData, setClock } from "../helpers";
import { seedNow } from "../seed-expect";

const U = IDS.users;
const seed = seedNow();
const employeeOf = (uid: string) => seed.employees.find((e) => e.id === seed.users.find((u) => u.id === uid)!.employeeId)!;
const guard = employeeOf(U.guardS1);
const NEXT_WEEK = "2026-12-14";
const APP = { width: 412, height: 839 }, WEB = { width: 1440, height: 900 };

/** Đồng hồ máy chủ và trình duyệt cùng một giờ */
async function at(page: Page, iso: string) {
  await setClock(page.request, iso);
  await page.clock.setFixedTime(new Date(iso));
}
async function web(page: Page, userId: string, path: string) {
  await page.setViewportSize(WEB);
  await loginAs(page, userId);
  await page.goto(path);
}
async function app(page: Page, userId: string, path: string) {
  await page.setViewportSize(APP);
  await loginAs(page, userId);
  await page.goto(path);
}

/** Quản lý sửa lỗi có sẵn của lịch nháp S01 tuần sau (bỏ ca ngày thứ Ba xếp sai) rồi công bố */
async function publishNextWeek(page: Page) {
  await web(page, U.managerHn, `/phan-ca/${IDS.sites.s1}/${NEXT_WEEK}`);
  await expect(page.getByRole("button", { name: "Công bố lịch (1 lỗi)" })).toBeDisabled();
  await page.locator("td[aria-describedby]").getByRole("button", { name: /T3 15\/12, ca CA-N12/ }).click();
  await page.getByRole("button", { name: "Bỏ ca" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Bỏ ca" }).click();
  await page.getByRole("button", { name: "Công bố lịch", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Công bố" }).click();
  await expect(page.getByText(/Công bố lúc/)).toBeVisible();
}

/** Duyệt mọi bản khớp bộ lọc, từng trang một, tới khi bảng trống */
async function approveAll(page: Page, button: "Duyệt công" | "Duyệt lương", status: "pending" | "time_approved") {
  const main = page.getByRole("main");
  const empty = main.getByText("Không có kết quả phù hợp với bộ lọc");
  for (let i = 0; i < 10; i++) {
    await page.goto(`/cham-cong?tu=2026-12-01&den=2026-12-31&tt=${status}`);
    await expect(main.getByText(/^\d+ kết quả$/)).toBeVisible();
    if (await empty.isVisible()) return;
    await main.getByRole("checkbox", { name: "Chọn tất cả dòng trên trang" }).check();
    await main.getByRole("button", { name: button }).click();
    await expect(page.getByText(/^Đã cập nhật \d+ bản$/)).toBeVisible();
  }
  throw new Error(`Còn bản ${status} sau 10 lượt duyệt`);
}

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("xếp ca → vào/ra ca → duyệt công → tính lương → khóa kỳ → phiếu lương trên app", async ({ page, browser }) => {
  test.setTimeout(240_000);

  // 1. Lịch nháp chưa hiện trên app; công bố xong bảo vệ S01 thấy đúng ca của mình
  await app(page, U.guardS1, `/m/lich-ca?tuan=${NEXT_WEEK}`);
  await expect(page.getByTestId("the-ca")).toHaveCount(0);
  await publishNextWeek(page);
  await app(page, U.guardS1, `/m/lich-ca?tuan=${NEXT_WEEK}`);
  const mine = seed.shiftAssignments.filter((a) => a.rosterId === `ro-S01-${NEXT_WEEK}` && a.employeeId === guard.id);
  expect(mine.length).toBeGreaterThan(0);
  await expect(page.getByTestId("the-ca")).toHaveCount(mine.length);
  await expect(page.getByTestId("ngay-ca").filter({ hasText: "T3 15/12" }).getByTestId("the-ca")).toContainText("CA-D12");

  // 2. Ra ca đêm đang chạy, rồi làm trọn ca đêm 15/12 vừa công bố
  await at(page, "2026-12-11T06:00:00+07:00");
  await page.goto("/m");
  await page.getByRole("button", { name: "Ra ca" }).click();
  await expect(page.getByText("Đã ra ca lúc 06:00")).toBeVisible();
  await at(page, "2026-12-15T17:55:00+07:00");
  await page.goto("/m");
  await page.getByRole("button", { name: "Vào ca" }).click();
  await expect(page.getByText("Đã vào ca lúc 17:55").first()).toBeVisible();
  await at(page, "2026-12-15T22:30:00+07:00");
  await page.goto("/m");
  await expect(page.getByTestId("ca-hien-tai")).toContainText("Đã vào ca lúc 17:55");
  await at(page, "2026-12-16T06:00:00+07:00");
  await page.goto("/m");
  await page.getByRole("button", { name: "Ra ca" }).click();
  await expect(page.getByText("Đã ra ca lúc 06:00")).toBeVisible();

  // Chỉ huy mở sẵn hộp sửa giờ của một bản còn chờ duyệt ở cửa sổ khác: dùng ở bước 4, sau khi kỳ đã khóa
  const stale = await browser.newPage({ viewport: WEB, isMobile: false });
  await loginAs(stale, U.commanderS1);
  await stale.goto("/cham-cong?tu=2026-12-15&den=2026-12-15");
  await stale.getByRole("row", { name: new RegExp(`${guard.code}.*15/12/2026`) }).getByText(guard.fullName).click();
  await stale.getByRole("button", { name: "Sửa giờ" }).click();
  const staleForm = stale.getByRole("dialog", { name: "Sửa giờ vào ra" });
  await staleForm.getByLabel("Giờ ra").fill("05:30");
  await staleForm.getByLabel("Lý do sửa").fill("Về sớm theo sổ trực");

  const row = page.getByRole("row", { name: new RegExp(`${guard.code}.*15/12/2026`) });
  await web(page, U.commanderS1, "/cham-cong?tu=2026-12-15&den=2026-12-15");
  await expect(row).toContainText("Chờ duyệt công");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt công" }).click();
  await expect(row).toContainText("Chờ duyệt lương");
  await web(page, U.accountant, "/cham-cong?tu=2026-12-15&den=2026-12-15");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt lương" }).click();
  await expect(row).toContainText("Đã duyệt lương");
  // Vào sớm 5 phút không tính: 18:00–22:00 giờ thường, 22:00–06:00 giờ đêm
  await page.goto(`/cham-cong/bang-cong/${guard.id}?ky=2026-12`);
  const line = page.getByRole("row", { name: /15\/12\/2026/ });
  await expect(line.getByRole("cell").nth(4)).toHaveText("4 giờ");
  await expect(line.getByRole("cell").nth(5)).toHaveText("8 giờ");
  await expect(line.getByRole("cell").nth(6)).toHaveText("0 giờ");
  await expect(line).toContainText("Đã duyệt lương");

  // 3. Đơn giá mới giữa kỳ → tính; còn bản chờ duyệt thì chưa khóa được
  await page.goto("/luong/cau-hinh");
  await page.getByRole("button", { name: "Thêm đơn giá" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Áp cho").selectOption("employee");
  await sheet.getByLabel("Nhân viên").selectOption(guard.id);
  await sheet.getByLabel("Đơn giá (đồng/giờ)").fill("36000");
  await sheet.getByLabel("Từ ngày").fill("10/12/2026");
  await sheet.getByRole("button", { name: "Lưu đơn giá" }).click();
  await expect(page.getByText("Đã thêm đơn giá")).toBeVisible();
  await page.goto("/luong/2026-12");
  await page.getByRole("button", { name: "Tính lương" }).click();
  await expect(page.getByText(/Đã tính \d+ phiếu lương/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Khóa kỳ" })).toBeDisabled();

  // Sang tháng sau mới chốt kỳ (kỳ chỉ khóa sau ngày cuối kỳ)
  await at(page, "2027-01-02T09:00:00+07:00");
  // Bốn ca đêm 10/12 ở mục tiêu khác chưa chấm ra: quản trị ghi giờ ra, rồi duyệt công; kế toán duyệt lương hết
  await web(page, U.admin, "/cham-cong?tu=2026-12-10&den=2026-12-10&tt=open");
  const open = page.getByRole("main").locator("tbody tr").filter({ hasText: "Đang trong ca" });
  const left = seed.attendance.filter((r) => r.status === "open" && r.employeeId !== guard.id).length;
  for (let n = left; n > 0; n--) {
    await expect(open).toHaveCount(n);
    await open.first().getByText("CA-D12 18:00–06:00").click();
    await page.getByRole("button", { name: "Sửa giờ" }).click();
    const form = page.getByRole("dialog", { name: "Sửa giờ vào ra" });
    await form.getByLabel("Ngày ra").fill("11/12/2026");
    await form.getByLabel("Giờ ra").fill("06:00");
    await form.getByLabel("Lý do sửa").fill("Quên chấm ra, theo sổ trực");
    await form.getByRole("button", { name: "Lưu giờ mới" }).click();
    await expect(form).toHaveCount(0);
    await page.goto("/cham-cong?tu=2026-12-10&den=2026-12-10&tt=open");
  }
  await web(page, U.commanderS1, "/tong-quan");
  await approveAll(page, "Duyệt công", "pending");
  await web(page, U.admin, "/tong-quan");
  await approveAll(page, "Duyệt công", "pending");
  await web(page, U.accountant, "/tong-quan");
  await approveAll(page, "Duyệt lương", "time_approved");

  await page.goto("/luong/2026-12");
  await expect(page.getByRole("status").filter({ hasText: "Dữ liệu đã đổi sau lần tính" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Khóa kỳ" })).toBeDisabled();
  await page.getByRole("button", { name: "Tính lại" }).click();
  await expect(page.getByText(/Đã tính \d+ phiếu lương/)).toBeVisible();
  await page.getByRole("button", { name: "Khóa kỳ" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Khóa kỳ" }).click();
  await expect(page.getByText(/khóa lúc/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Tính lại|Khóa kỳ/ })).toHaveCount(0);

  // 4. Hộp sửa giờ mở từ trước: gửi sau khi khóa bị chặn ở máy chủ, giờ không đổi
  await staleForm.getByRole("button", { name: "Lưu giờ mới" }).click();
  await expect(stale.getByText(/Ngày 15\/12\/2026 thuộc kỳ lương đã khóa/)).toBeVisible();
  await stale.goto("/cham-cong?tu=2026-12-15&den=2026-12-15");
  const after = stale.getByRole("row", { name: new RegExp(`${guard.code}.*15/12/2026`) });
  await expect(after).toContainText("17:55 – 06:00");
  await after.getByText(guard.fullName).click();
  await expect(stale.getByRole("dialog")).toContainText("Ngày này thuộc kỳ lương đã khóa");
  await expect(stale.getByRole("button", { name: "Sửa giờ" })).toHaveCount(0);
  await stale.close();

  // 5. Phiếu trên app khớp bảng lương trên web; mỗi đơn giá trong kỳ một dòng
  const sheetRow = page.getByRole("row", { name: new RegExp(guard.code) });
  const net = (await sheetRow.getByRole("cell").last().innerText()).trim();
  await page.getByRole("link", { name: "Xuất CSV" }).click();
  await app(page, U.guardS1, "/m/phieu-luong");
  await page.getByRole("link", { name: /Tháng 12\/2026/ }).click();
  await expect(page.getByTestId("thuc-linh")).toHaveText(net);
  const income = page.getByTestId("phieu-thu-nhap");
  for (const rate of ["30.000", "32.000", "36.000"]) await expect(income.getByText(new RegExp(`Lương giờ công.*${rate.replace(".", "\\.")}`))).toHaveCount(1);

  // 6. Kế toán gõ URL HĐ lao động bị chặn; nhân sự mở được
  const labor = `/hop-dong/lao-dong/${seed.laborContracts.find((c) => c.employeeId === guard.id)!.id}`;
  await web(page, U.accountant, labor);
  await expect(page).toHaveURL(/\/khong-co-quyen/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bạn không có quyền xem trang này");
  await web(page, U.hr, labor);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("HĐ ");

  // 7. Audit log lọc module lương; so sánh trước/sau hiện trường đổi
  await web(page, U.admin, "/he-thong/audit-log?module=payroll");
  for (const action of ["payroll.calculate", "payroll.lock", "payroll.export"]) await expect(page.getByRole("cell", { name: action, exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Khóa kỳ lương 2026-12" }).click();
  const changed = page.getByTestId("so-sanh").locator("[data-changed]");
  await expect(changed).toContainText("status");
  await expect(changed).toContainText("calculated");
  await expect(changed).toContainText("locked");
});

test("xin nghỉ → chỉ huy duyệt → ca vắng → quản lý chọn người thay → người đó thấy ca trên app; audit đủ 3 bản ghi", async ({ page }) => {
  test.setTimeout(90_000);
  await app(page, U.guardS1, "/m/lich-ca");
  await page.getByRole("link", { name: "Xin nghỉ" }).click();
  await page.getByLabel("Từ ngày").fill("13/12/2026");
  await page.getByLabel("Đến ngày").fill("13/12/2026");
  await page.getByLabel("Lý do").fill("Đưa con đi khám bệnh");
  await page.getByRole("button", { name: "Gửi đơn" }).click();
  await expect(page.getByTestId("don-nghi").first()).toContainText("Chờ duyệt");

  await web(page, U.commanderS1, "/phan-ca/don");
  await page.getByRole("button", { name: `Duyệt đơn nghỉ của ${guard.fullName}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.getByText("Đã duyệt đơn nghỉ")).toBeVisible();

  await web(page, U.managerHn, "/phan-ca");
  const absent = page.locator("#ca-vang").getByRole("row", { name: new RegExp(`CN 13/12.*${guard.fullName}`) });
  await absent.getByRole("link").click();
  await page.getByRole("button", { name: new RegExp(`${guard.fullName}, CN 13/12.*vắng`) }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Chọn .* thay ca$/ }).first().click();
  const toast = page.getByText(/ đã nhận ca thay$/);
  await expect(toast).toBeVisible();
  const name = (await toast.innerText()).replace(" đã nhận ca thay", "");
  const chosen = seed.employees.find((e) => e.fullName === name)!;
  await expect(page.getByRole("button", { name: new RegExp(`${guard.fullName}, CN 13/12.*đã có người thay`) })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`${name}, CN 13/12, ca CA-N12`) })).toContainText("Thay ca");

  const existing = seed.users.find((u) => u.employeeId === chosen.id);
  let account = existing?.id ?? "";
  if (!account) {
    await web(page, U.admin, "/he-thong/nguoi-dung");
    account = await createGuardAccount(page, { username: "baove.thay", employeeCode: chosen.code, siteCode: "S01" });
  }
  await app(page, account, "/m/lich-ca");
  await expect(page.getByTestId("ngay-ca").filter({ hasText: "CN 13/12" }).getByTestId("the-ca")).toContainText("Thay ca");
  await app(page, U.guardS1, "/m/lich-ca");
  await expect(page.getByTestId("ngay-ca").filter({ hasText: "CN 13/12" }).getByTestId("the-ca")).toContainText("Đã có người thay");

  await web(page, U.admin, "/he-thong/audit-log");
  for (const action of ["leave.request", "leave.approve", "shift.replace"]) await expect(page.getByRole("cell", { name: action, exact: true }), action).toHaveCount(1);
});

test("nhường ca: A gửi → B nhận trên app → chỉ huy duyệt → ca đổi người, nguồn Đổi ca, A không còn ca", async ({ page }) => {
  test.setTimeout(90_000);
  const receiver = seed.employees.find((e) => e.code === "NV0006")!;
  const day = (p: Page) => p.getByTestId("ngay-ca").filter({ hasText: "T6 18/12" }).getByTestId("the-ca");
  await publishNextWeek(page);
  await web(page, U.admin, "/he-thong/nguoi-dung");
  const account = await createGuardAccount(page, { username: "baove.nhan", employeeCode: receiver.code, siteCode: "S01" });

  await app(page, U.guardS1, `/m/lich-ca?tuan=${NEXT_WEEK}`);
  await page.getByRole("link", { name: "Nhường ca T6 18/12" }).click();
  await page.getByLabel("Nhường cho").selectOption(receiver.id);
  await page.getByLabel("Lý do").fill("Có việc gia đình");
  await page.getByRole("button", { name: "Gửi đơn nhường ca" }).click();
  await expect(page).toHaveURL(/\/m\/lich-ca$/);

  // B chưa nhận thì chỉ huy chưa duyệt được
  await web(page, U.commanderS1, "/phan-ca/don?tab=nhuong-ca");
  const request = page.getByRole("row", { name: new RegExp(`${guard.fullName}.*T6 18/12`) });
  await expect(request).toContainText("Chờ người nhận");
  await expect(request.getByRole("button")).toHaveCount(0);

  await app(page, account, "/m/lich-ca");
  await page.getByTestId("ca-duoc-nhuong").getByRole("button", { name: /^Nhận ca/ }).click();
  await expect(page.getByText("Đã nhận ca. Chờ chỉ huy duyệt.")).toBeVisible();

  await web(page, U.commanderS1, "/phan-ca/don?tab=nhuong-ca");
  await request.getByRole("button", { name: /^Duyệt nhường ca/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.getByText("Đã duyệt nhường ca")).toBeVisible();

  await page.goto(`/phan-ca/${IDS.sites.s1}/${NEXT_WEEK}`);
  await expect(page.getByRole("button", { name: new RegExp(`${receiver.fullName}, T6 18/12, ca CA-N12`) })).toContainText("Đổi ca");
  await expect(page.getByRole("button", { name: new RegExp(`${guard.fullName}, T6 18/12, ca`) })).toHaveCount(0);
  await app(page, account, `/m/lich-ca?tuan=${NEXT_WEEK}`);
  await expect(day(page)).toContainText("Đổi ca");
  await app(page, U.guardS1, `/m/lich-ca?tuan=${NEXT_WEEK}`);
  await expect(day(page)).toHaveCount(0);
});
