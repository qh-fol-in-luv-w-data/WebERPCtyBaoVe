import { expect, test } from "@playwright/test";
import { can, type Permission } from "@/lib/domain/permissions";
import { NAV } from "@/components/shell/nav-config";
import { DOT3, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow, swappableShift } from "./seed-expect";

const U = IDS.users;
const db = seedNow();
const laborContract = db.laborContracts.find((c) => c.employeeId === "e-0002")!.id;
// Mỗi vai trò một tài khoản thấy được dữ liệu của các đường dẫn bên dưới (S01, chi nhánh Hà Nội)
const ACCOUNTS = [U.admin, U.managerHn, U.hr, U.accountant, U.commanderS1, U.guardS1];

/** Đường dẫn con của Đợt 3 và quyền mở (spec mục 4). Trang gốc lấy từ menu. */
const CHILD_ROUTES: [path: string, permission: Permission][] = [
  [`/phan-ca/${IDS.sites.s1}/2026-12-14`, "shift.read"], ["/phan-ca/don", "shift.read"], ["/phan-ca/don?tab=nhuong-ca", "shift.read"],
  ["/cham-cong/bang-cong/e-0002?ky=2026-12", "attendance.read"],
  ["/luong/2026-11", "payroll.read"], ["/luong/cau-hinh", "payroll.read"], ["/luong/phieu/ps-2026-11-NV0002", "payroll.read"],
  [`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}`, "contract.service.read"], [`/hop-dong/van-ban/cd-${DOT3.serviceContracts.c1}-1`, "contract.service.read"], [`/hop-dong/van-ban/cd-${DOT3.serviceContracts.c1}-1/in`, "contract.service.read"],
  [`/hop-dong/lao-dong/${laborContract}`, "contract.labor.read"],
  [`/he-thong/nguoi-dung/${U.guardS1}`, "system.admin"], ["/he-thong/vai-tro", "system.admin"],
  ["/m/lich-ca", "shift.self"], ["/m/lich-ca/xin-nghi", "shift.self"], [`/m/lich-ca/doi-ca/${swappableShift(U.guardS4)}`, "shift.self"], ["/m/phieu-luong", "payslip.self"],
];
const ROUTES = [...NAV.flatMap((g) => g.items).filter((i) => i.batch === 3).map((i): [string, Permission] => [i.href, i.permission!]), ...CHILD_ROUTES];

test.beforeEach(async ({ request }) => { await resetData(request); });

for (const uid of ACCOUNTS) {
  const user = db.users.find((u) => u.id === uid)!;
  test(`quyền mở trang Đợt 3: ${user.username}`, async ({ page }) => {
    await loginAs(page, uid);
    for (const [path, permission] of ROUTES) {
      const allowed = can(user, permission) && (!path.startsWith("/m/") || (user.scope.type === "site" && Boolean(user.scope.siteId && user.employeeId)));
      if (path.includes("/doi-ca/") && allowed) continue; // ca của S04: người cùng quyền nhưng khác chủ ca, đã kiểm ở luồng nhường ca
      await page.goto(path);
      if (allowed) {
        await expect(page, path).not.toHaveURL(/khong-co-quyen/);
        await expect(page.getByRole("heading", { level: 1 }), path).not.toHaveText(/không có quyền|Không tìm thấy/i);
      } else {
        await expect(page, path).toHaveURL(/\/khong-co-quyen$/);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bạn không có quyền xem trang này");
      }
    }
    const csv = await page.request.get("/api/xuat/bang-luong?ky=2026-11");
    expect(csv.status(), "CSV bảng lương").toBe(can(user, "payroll.read") ? 200 : 403);

    await page.goto("/hop-dong/nhap");
    if (can(user, "contract.service.manage") || can(user, "contract.labor.manage")) {
      await expect(page).toHaveURL(/\/hop-dong\/nhap$/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Nhập hợp đồng");
    } else {
      await expect(page).toHaveURL(/\/khong-co-quyen$/);
    }
  });
}
