import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";
import { seedNow } from "../seed-expect";

test.beforeEach(async ({ request }) => resetData(request));

test("tua đồng hồ quá 22:10: 4 ô 20:00–22:00 chưa chụp thành Bỏ sót trên app và web; API từ chối nộp muộn", async ({ page, request, browser }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/tuan-tra");
  const openRows = page.locator('[data-testid="o-tuan-tra"][data-state="open"]');
  await expect(openRows).toHaveCount(4);
  const ids = await openRows.evaluateAll((els) => els.map((e) => e.getAttribute("data-slot-id")!));

  await setClock(request, "2026-12-10T22:11:00+07:00");
  await page.clock.setFixedTime(new Date("2026-12-10T22:11:00+07:00"));
  await page.reload();
  for (const id of ids) {
    const row = page.locator(`[data-slot-id="${id}"]`);
    await expect(row).toHaveAttribute("data-state", "missed");
    await expect(row).toContainText("Bỏ sót");
    await expect(row.getByRole("button", { name: "Chụp" })).toHaveCount(0);
  }

  const res = await page.request.post("/api/m/submissions", { data: {
    clientId: "tre-han-0001", slotId: ids[0], capturedAt: "2026-12-10T22:11:00+07:00",
    photos: [{ dataUrl: `data:image/jpeg;base64,${Buffer.from("anh-tre").toString("base64")}`, aHash: "0123456789abcdef" }],
    answers: seedNow().checklists[0]!.items.map((it) => ({ itemId: it.id, result: "safe" })),
  } });
  expect(res.status()).toBe(422);
  expect((await res.json()).code).toBe("TOO_LATE");

  const admin = await (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();
  await loginAs(admin, IDS.users.admin);
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}`);
  for (const id of ids) await expect(admin.locator(`[data-slot-id="${id}"]`)).toHaveAttribute("data-status", "missed");
});
