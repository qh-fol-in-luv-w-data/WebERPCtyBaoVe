import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";

test.beforeEach(async ({ request }) => { await resetData(request); });

test("ra ca sớm phải xác nhận; ra ca → web hiện Chờ duyệt công; vào ca ca sau", async ({ page, request }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m");
  const card = page.getByTestId("ca-hien-tai");
  await expect(card).toContainText("Đã vào ca lúc");
  await card.getByRole("button", { name: "Ra ca" }).click();
  await expect(page.getByRole("alertdialog")).toContainText(/Bạn ra ca sớm \d+ phút/);
  await page.getByRole("button", { name: "Ở lại" }).click();

  await setClock(request, "2026-12-11T06:05:00+07:00");
  await page.clock.setFixedTime(new Date("2026-12-11T06:05:00+07:00"));
  await page.reload();
  await card.getByRole("button", { name: "Ra ca" }).click();
  await expect(page.getByText(/Đã ra ca lúc 06:05/)).toBeVisible();

  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/cham-cong?tu=2026-12-10&den=2026-12-10");
  await expect(page.getByRole("row", { name: /NV0002.*10\/12\/2026/ })).toContainText("Chờ duyệt công");

  await setClock(request, "2026-12-13T05:40:00+07:00");
  await page.clock.setFixedTime(new Date("2026-12-13T05:40:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m");
  await card.getByRole("button", { name: "Vào ca" }).click();
  await expect(page.getByText(/Đã vào ca lúc 05:40/)).toBeVisible();
});

test("mất mạng: nút Vào/Ra ca tắt và có hướng dẫn", async ({ page, context }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m");
  await context.setOffline(true);
  const card = page.getByTestId("ca-hien-tai");
  await expect(card.getByRole("button", { name: "Ra ca" })).toBeDisabled();
  await expect(card).toContainText("Cần có mạng để vào ca. Báo chỉ huy chấm hộ nếu mạng không ổn định.");
  await context.setOffline(false);
});
