import { expect, test } from "@playwright/test";
import { DOT3, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const U = IDS.users;
const db = seedNow();
const ROSTER = `/phan-ca/${IDS.sites.s1}/2026-12-14`;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:30:00+07:00"));
});

test("mọi trang Phân ca, Chấm công, Lương, Hợp đồng ghi rõ là module đề xuất", async ({ page }) => {
  await loginAs(page, U.admin);
  for (const path of [
    "/phan-ca", "/phan-ca/don", ROSTER, "/cham-cong", "/cham-cong/bang-cong/e-0002?ky=2026-12", "/luong", "/luong/2026-11", "/luong/cau-hinh", "/luong/phieu/ps-2026-11-NV0002",
    "/hop-dong", "/hop-dong/soan", `/hop-dong/dich-vu/${DOT3.serviceContracts.c1}`, `/hop-dong/lao-dong/${db.laborContracts[0]!.id}`, `/hop-dong/mau/${DOT3.templates.service}`, `/hop-dong/van-ban/cd-${DOT3.serviceContracts.c1}-1`,
  ]) {
    await page.goto(path);
    await expect(page.getByText("Module đề xuất – khách hàng chưa yêu cầu."), path).toBeVisible();
  }
});

test("Tổng quan: ca vắng quá 24 giờ chưa thay hiện với người xem được Phân ca, đúng phạm vi", async ({ page }) => {
  const a = db.shiftAssignments.find((x) => x.status === "absent")!;
  const site = db.sites.find((s) => s.id === a.siteId)!.name, name = db.employees.find((e) => e.id === a.employeeId)!.fullName;
  const card = page.getByRole("region", { name: /^Ca vắng chưa có người thay/ });
  await loginAs(page, U.managerHn);
  await page.goto("/tong-quan");
  await expect(card.getByRole("listitem")).toHaveCount(1);
  await expect(card.getByRole("listitem")).toContainText(name);
  await expect(card.getByRole("listitem")).toContainText("Quá 24 giờ");
  await card.getByRole("link", { name: site }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(site);
  // Chỉ huy S01 có shift.read nhưng ca vắng ở mục tiêu khác; kế toán không có shift.read
  for (const u of [U.commanderS1, U.accountant]) {
    await loginAs(page, u);
    await page.goto("/tong-quan");
    await expect(page.getByRole("heading", { level: 1, name: "Tổng quan" })).toBeVisible();
    await expect(card, u).toHaveCount(0);
  }
});

test("dự án: tab Định biên dẫn sang section Định biên ở Phân ca của mục tiêu", async ({ page }) => {
  const link = db.projectSites.find((x) => x.siteId === IDS.sites.s1)!;
  await loginAs(page, U.managerHn);
  await page.goto(`/muc-tieu/du-an/${link.projectId}?tab=dinh-bien`);
  await page.getByRole("link", { name: `Định biên ${db.sites.find((s) => s.id === IDS.sites.s1)!.name}` }).click();
  await expect(page).toHaveURL(new RegExp(`/phan-ca/${IDS.sites.s1}/2026-12-07#dinh-bien$`));
  await expect(page.getByRole("region", { name: "Định biên" }).getByRole("table", { name: "Định biên của mục tiêu" })).toBeVisible();
});

test("lịch tuần: dạng danh sách lọc được, mở được ca; bấm lỗi nhảy tới đúng ô của lưới", async ({ page }) => {
  const shifts = db.shiftAssignments.filter((a) => a.rosterId === "ro-S01-2026-12-14");
  await loginAs(page, U.managerHn);
  await page.goto(ROSTER);
  await page.getByRole("link", { name: "Danh sách", exact: true }).click();
  const main = page.getByRole("main");
  await expect(main.getByText(`${shifts.length} kết quả`)).toBeVisible();
  await expect(page.getByRole("table", { name: "Lịch trực theo nhân viên và ngày" })).toHaveCount(0);
  await main.getByRole("textbox", { name: "Tìm nhân viên, ca" }).fill("NV0007");
  const mine = shifts.filter((a) => a.employeeId === "e-0007").length;
  await expect(main.getByText(`${mine} kết quả`)).toBeVisible();
  await main.getByRole("button", { name: /^Mở ca của .* T3 15\/12 CA-N12$/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Bỏ ca" })).toBeVisible();
  await page.keyboard.press("Escape");

  const issue = page.getByRole("button", { name: /T3 15\/12: .* chỉ nghỉ 0 giờ giữa hai ca/ });
  const cell = page.locator('[id="o-lich-e-0007-2026-12-15"]');
  await issue.click();
  await expect(cell).toBeFocused();
  await expect(cell).toBeInViewport();
  await expect(cell).toContainText("CA-N12");
  // Đang ở lưới: bấm lại vẫn nhảy tới ô; thiếu người thì tới hàng Ca trống
  await page.getByRole("button", { name: /CN 20\/12: Thiếu 1 người/ }).click();
  await expect(page.locator('[id="o-lich-trong-2026-12-20"]')).toBeFocused();
  await issue.click();
  await expect(cell).toBeFocused();
});

test("bảng chấm công: bốn nhóm giờ, KPI thiếu giờ ra và vào trễ", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto("/cham-cong?tu=2026-12-01&den=2026-12-10");
  for (const name of ["Giờ thường", "Giờ đêm", "Giờ làm thêm", "Giờ lễ"]) await expect(page.getByRole("columnheader", { name })).toBeVisible();
  const hn = new Set(db.sites.filter((s) => s.branchId === IDS.branches.hn).map((s) => s.id));
  const late = db.attendance.filter((r) => hn.has(r.siteId) && r.workDate >= "2026-12-01" && r.lateMinutes > 5).length;
  expect(late).toBeGreaterThan(0);
  await expect(page.getByTestId("kpi-vao-tre")).toContainText(String(late));
  await expect(page.getByTestId("kpi-thieu-gio-ra")).toContainText("0");
  // Ca đêm 08/12 của NV0002: 4 giờ thường, 8 giờ đêm (hoặc ngược lại theo dữ liệu seed)
  const r = db.attendance.find((x) => x.employeeId === "e-0002" && x.minutes.night > 0 && x.workDate >= "2026-12-01")!;
  await page.goto(`/cham-cong?tu=${r.workDate}&den=${r.workDate}&q=NV0002`);
  const row = page.getByRole("main").locator("tbody tr");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(`${Math.floor(r.minutes.night / 60)} giờ`);

  // 3 giờ sau giờ hết ca mà chưa ra ca thì thành "Thiếu giờ ra"
  await page.request.post("/api/test/clock", { data: { now: "2026-12-11T09:00:00+07:00" } });
  await page.goto("/cham-cong?tu=2026-12-10&den=2026-12-10");
  await expect(page.getByTestId("kpi-thieu-gio-ra")).toContainText(String(db.attendance.filter((x) => hn.has(x.siteId) && x.status === "open").length));
});

test("bản ghi chấm công: kế hoạch và thực tế, phút tách, lịch sử, thao tác đổi theo trạng thái", async ({ page }) => {
  const rec = db.attendance.find((r) => r.siteId === IDS.sites.s1 && r.status === "pending" && r.employeeId !== "e-0001")!;
  const url = `/cham-cong?tu=${rec.workDate}&den=${rec.workDate}&xem=${rec.id}`;
  const sheet = page.getByRole("dialog");
  const actions = sheet.getByRole("group", { name: "Thao tác với bản ghi" });
  await loginAs(page, U.commanderS1);
  await page.goto(url);
  for (const title of ["Kế hoạch và thực tế", "Phút công", "Ngoại lệ", "Cách chấm", "Lịch sử"]) await expect(sheet.getByRole("region", { name: title })).toBeVisible();
  const times = sheet.getByRole("table", { name: "Giờ kế hoạch và giờ thực tế" });
  const shift = db.shiftAssignments.find((a) => a.id === rec.shiftAssignmentId)!;
  await expect(times.getByRole("row", { name: /^Vào/ })).toContainText(shift.plannedStart.slice(11, 16));
  await expect(times.getByRole("row", { name: /^Vào/ })).toContainText(rec.checkInAt.slice(11, 16));
  await expect(times.getByRole("row", { name: /^Ra/ })).toContainText(rec.checkOutAt!.slice(11, 16));
  await expect(actions.getByRole("button")).toHaveText(["Duyệt công", "Sửa giờ", "Từ chối"]);

  await actions.getByRole("button", { name: "Duyệt công" }).click();
  await expect(sheet.getByText("Chờ duyệt lương")).toBeVisible();
  await expect(sheet.getByRole("region", { name: "Lịch sử" })).toContainText("Duyệt công");
  await expect(actions).toHaveCount(0);

  await loginAs(page, U.accountant);
  await page.goto(url);
  await expect(actions.getByRole("button")).toHaveText(["Duyệt lương", "Trả lại", "Từ chối"]);
  await actions.getByRole("button", { name: "Trả lại" }).click();
  const reason = page.getByRole("dialog", { name: /Trả lại bản chấm công/ });
  await reason.getByLabel("Chỗ cần kiểm lại").fill("Kiểm lại giờ ra theo sổ trực");
  await reason.getByRole("button", { name: "Trả lại" }).click();
  await expect(sheet.getByText("Chờ duyệt công")).toBeVisible();
  await expect(sheet.getByRole("region", { name: "Cách chấm" })).toContainText("Kiểm lại giờ ra theo sổ trực");
  await expect(actions).toHaveCount(0);
});

test("bảng công: liên kết phiếu lương chỉ khi kỳ đã tính và người xem mở được", async ({ page }) => {
  const link = page.getByRole("link", { name: "Phiếu lương kỳ này" });
  await loginAs(page, U.accountant);
  await page.goto("/cham-cong/bang-cong/e-0002?ky=2026-12");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bảng công");
  await expect(link).toHaveCount(0);
  await page.goto("/cham-cong/bang-cong/e-0002?ky=2026-11");
  await link.click();
  await expect(page).toHaveURL(/\/luong\/phieu\/ps-2026-11-NV0002$/);
  await loginAs(page, U.managerHn);
  await page.goto("/cham-cong/bang-cong/e-0002?ky=2026-11");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Bảng công");
  await expect(link).toHaveCount(0);
});
