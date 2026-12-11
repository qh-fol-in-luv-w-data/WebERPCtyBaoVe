import { expect, test } from "@playwright/test";
import { certStatus } from "@/lib/domain/employee";
import { addDays, toVnDate } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));
const idOf = (code: string) => seedNow().employees.find((e) => e.code === code)!.id;

test("thêm chứng chỉ PCCC và khen thưởng hiện đúng tab, ghi dòng thời gian", async ({ page }) => {
  const id = idOf("NV0010");
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${id}?tab=dao-tao`);
  await page.locator("#bang-cap").getByRole("button", { name: "Thêm bằng cấp" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Tên bằng cấp/).fill("Chứng nhận huấn luyện PCCC cơ sở");
  await dlg.getByLabel(/^Nơi cấp/).fill("Cảnh sát PCCC Hà Nội");
  await dlg.getByLabel(/^Ngày cấp/).fill("2026-11-20");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#bang-cap").getByText("Chứng nhận huấn luyện PCCC cơ sở")).toBeVisible();

  await page.getByRole("tab", { name: "Khen thưởng & kỷ luật" }).click();
  await page.locator("#khen-thuong").getByRole("button", { name: "Thêm khen thưởng" }).click();
  await dlg.getByLabel(/^Ngày/).first().fill("2026-12-05");
  await dlg.getByLabel(/^Hình thức/).fill("Giấy khen");
  await dlg.getByLabel(/^Nội dung khen thưởng/).fill("Phát hiện và ngăn chặn kẻ gian đột nhập kho");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(page.locator("#khen-thuong").getByText("Phát hiện và ngăn chặn kẻ gian đột nhập kho")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Hoạt động" }).getByText("Thêm khen thưởng: Giấy khen")).toBeVisible();
});

test("dialog chặn ngày hết hạn trước ngày cấp", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${idOf("NV0010")}?tab=dao-tao`);
  await page.locator("#bang-cap").getByRole("button", { name: "Thêm bằng cấp" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel(/^Tên bằng cấp/).fill("Chứng chỉ sơ cứu");
  await dlg.getByLabel(/^Nơi cấp/).fill("Hội Chữ thập đỏ");
  await dlg.getByLabel(/^Ngày cấp/).fill("2026-11-20");
  await dlg.getByLabel(/^Ngày hết hạn/).fill("2026-01-01");
  await dlg.getByRole("button", { name: "Lưu" }).click();
  await expect(dlg.getByText("Ngày hết hạn phải sau ngày cấp")).toBeVisible();
});

test("tuân thủ: hạn chứng chỉ còn 20 ngày + xóa giấy khám → chip, checklist, bộ lọc danh sách", async ({ page }) => {
  const id = idOf("NV0010");
  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${id}?tab=dao-tao`);
  await page.locator("#chung-chi-nvbv").getByRole("button", { name: "Sửa" }).click();
  const today = toVnDate(new Date(DEMO_NOW));
  const in20Days = addDays(today, 20);
  await page.getByRole("dialog").getByLabel(/^Ngày hết hạn/).fill(in20Days);
  await page.getByRole("dialog").getByRole("button", { name: "Lưu chứng chỉ" }).click();
  await expect(page.getByText("Chứng chỉ NVBV sắp hết hạn")).toBeVisible();

  await page.getByRole("tab", { name: "Hồ sơ & tuân thủ" }).click();
  await page.locator("#giay-to-dinh-kem").getByRole("button", { name: "Xóa Giấy khám sức khỏe" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Xóa giấy tờ" }).click();
  // Review cuối S10 (M10): dòng giấy tờ bị gỡ → focus về tiêu đề nhóm "Giấy tờ đính kèm"
  await expect(page.getByRole("heading", { name: "Giấy tờ đính kèm" })).toBeFocused();
  const check = page.locator("#tuan-thu");
  await expect(check.getByText("Giấy khám sức khỏe: chưa đạt")).toBeAttached();
  await expect(check.getByText("Chưa nộp")).toBeVisible();
  await expect(page.getByText(/Thiếu \d+ điều kiện/)).toBeVisible();

  // Kỳ vọng tính từ seed: người có chứng chỉ mới nhất đang "expiring" + NV0010 (vừa sửa còn 20 ngày)
  const db = seedNow();
  const latestExpiry = (empId: string) =>
    db.qualifications
      .filter((q) => q.employeeId === empId && q.qualType === "security_guard_cert")
      .map((q) => q.expiryDate ?? "")
      .sort()
      .at(-1) || null;
  const expiringCodes = new Set(
    db.employees.filter((e) => certStatus(latestExpiry(e.id), today) === "expiring").map((e) => e.code),
  );
  expiringCodes.add("NV0010");
  const validEmp = db.employees.find(
    (e) => e.code !== "NV0010" && certStatus(latestExpiry(e.id), today) === "valid" && e.status !== "terminated",
  )!;
  expect(validEmp).toBeTruthy();
  expect(expiringCodes.has("NV0002")).toBe(true);

  await page.goto("/nhan-su?f.certStatus=expiring");
  await expect(page.getByRole("cell", { name: "NV0010" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "NV0002" })).toBeVisible();
  await expect(page.getByRole("cell", { name: validEmp.code, exact: true })).toHaveCount(0);
  await expect(page.getByText(`${expiringCodes.size} kết quả`)).toBeVisible();
});
