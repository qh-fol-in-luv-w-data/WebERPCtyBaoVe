import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { LABOR_BOOK_COLUMNS } from "@/lib/data/labor-book";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("lọc chi nhánh HN → đủ 15 cột đúng thứ tự, số dòng = số NV của chi nhánh, xuất CSV", async ({ page }) => {
  const expected = seedNow().employees.filter((e) => e.branchId === IDS.branches.hn).length;
  await loginAs(page, IDS.users.hr);
  await page.goto("/nhan-su/so-quan-ly-lao-dong");
  await page.getByLabel("Chi nhánh").selectOption(IDS.branches.hn);
  await expect(page).toHaveURL(/cn=b-hn/);
  await expect(page.getByRole("columnheader")).toHaveText(["STT", ...LABOR_BOOK_COLUMNS]);
  await expect(page.getByRole("row")).toHaveCount(expected + 1);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Xuất Excel (CSV)" }).click()]);
  expect(download.suggestedFilename()).toBe("so-quan-ly-lao-dong-HN-2026-12-10.csv");
  const text = await readFile((await download.path())!, "utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.split("\r\n")[0]).toContain(LABOR_BOOK_COLUMNS[0]);
  expect(text.trim().split("\r\n")).toHaveLength(expected + 1);
});

test("chỉ huy không có quyền xem sổ", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/nhan-su/so-quan-ly-lao-dong");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
