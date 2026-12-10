# Đợt 1c – App bảo vệ (mobile-web) và trang khách hàng: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bảo vệ đăng nhập app `/m`, xem ô cần chụp, chụp ảnh bằng camera có đóng dấu giờ, chọn an toàn/không an toàn và gửi. Ảnh trùng bị chặn. Khi mất mạng, lượt chụp được lưu và tự gửi lại khi có mạng. Khách hàng mở link `/r/[token]` xem báo cáo ngày đã duyệt; link thu hồi/hết hạn hiện "Link không còn hiệu lực". Cuối đợt có cổng hoàn thành: quét giao diện mọi route.

**Architecture:** Nghiệp vụ nộp tuần tra là hàm thuần `submitPatrol(ctx, raw)` trong `src/lib/data/submissions.ts`, route handler `POST /api/m/submissions` chỉ là vỏ mỏng. App `/m` dùng route group `src/app/m/(app)` có layout riêng (thanh tab dưới, banner mạng). Màn chụp là hộp thoại toàn màn hình ngay trong trang Tuần tra, không chuyển route, nên chụp nhiều ô khi mất mạng vẫn chạy. Hàng đợi offline lưu ở IndexedDB phía trình duyệt. Trang KH dùng lại `DailyReportView` (1b) với `variant="client"`.

**Tech Stack:** như 1a/1b; không thêm gói. Camera: `navigator.mediaDevices.getUserMedia`; ảnh: `<canvas>` → JPEG; hàng đợi: IndexedDB thuần.

**Spec:** `docs/superpowers/specs/2026-12-10-ui-design-system-design.md` (mục 4.2, 4.3, 6.10, 7 – màn 11–17, 8.2). Phụ thuộc: plan `2026-12-10-dot-1a-nen-tang.md` và `2026-12-10-dot-1b-web-quan-tri.md` đã hoàn thành.

## Global Constraints

- Chỉ dữ liệu giả (NFR-9); CCCD giả tiền tố `999`; email `@example.com`.
- Mọi chữ hiển thị bằng tiếng Việt có dấu; ngày `dd/MM/yyyy`, giờ 24h, múi giờ `Asia/Ho_Chi_Minh`.
- Trạng thái luôn có icon + chữ, không chỉ màu.
- Nút chính trên app cao ≥ 56px (`h-14`), đặt ở vùng ngón cái; vùng chạm tối thiểu 44×44px.
- Mỗi E2E bắt đầu bằng `resetData(request)`. Test app nằm trong `tests/e2e/m/` (project Playwright `mobile`, Pixel 7, camera giả của Chromium). Test web nằm ngoài `m/` (project `desktop`).
- Giờ trình duyệt trong E2E app đặt bằng `page.clock.setFixedTime(...)`; giờ server đặt bằng `resetData`/`setClock` (1a). Mặc định server 21:30, trình duyệt 21:32 ngày 10/12/2026.
- Token link KH chỉ lưu SHA-256; không ghi token vào audit, log hay URL nào khác ngoài đường dẫn `/r/[token]`.
- Link KH sai/hết hạn/thu hồi trả **404** qua `notFound()` với trang "Link không còn hiệu lực" (spec 8.2 đã cập nhật).
- Ngoài phạm vi đợt 1: vào/ra ca, lịch ca, học tập, báo cáo tuần của chỉ huy (hiện trang "thuộc đợt N"); service worker; tải ảnh lên kho tệp thật.
- Không merge `main`, không deploy khi chưa được duyệt. Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Cấu trúc file thêm ở đợt 1c

```
apps/web/src/lib/domain/
  photo-hash.ts  submission-schema.ts
apps/web/src/lib/data/
  guard.ts  submissions.ts
apps/web/src/lib/client/
  photo.ts  submission-sender.ts  offline-queue.ts
apps/web/src/components/mobile/
  bottom-tabs.tsx  countdown.tsx  network-banner.tsx  use-camera.ts  use-queue.ts  coming-soon.tsx
apps/web/src/app/m/
  actions.ts
  dang-nhap/page.tsx
  (app)/layout.tsx  (app)/page.tsx
  (app)/tuan-tra/{page.tsx, patrol-list.tsx, capture-sheet.tsx}
  (app)/dong-bo/{page.tsx, queue-list.tsx}
  (app)/lich-ca/page.tsx  (app)/hoc-tap/page.tsx  (app)/tai-khoan/page.tsx
apps/web/src/app/api/m/submissions/route.ts
apps/web/src/app/r/layout.tsx  apps/web/src/app/r/[token]/{page.tsx, not-found.tsx}
apps/web/tests/unit/{guard-data.test.ts, photo-hash.test.ts, submissions.test.ts}
apps/web/tests/e2e/m/{guard-today.spec.ts, submission-api.spec.ts, patrol-capture.spec.ts, offline-sync.spec.ts, missed-slot.spec.ts}
apps/web/tests/e2e/{client-report.spec.ts, visual-sweep.spec.ts}
docs/superpowers/reports/2026-12-10-dot-1-kiem-chung.md
```
Xóa: `apps/web/src/app/m/page.tsx` (trang tạm của 1a Task 8).

---

### Task 1: Khung app bảo vệ – đăng nhập, Hôm nay, danh sách ô tuần tra

**Files:**
- Create: `apps/web/src/lib/data/guard.ts`
- Create: `apps/web/src/components/mobile/bottom-tabs.tsx`, `countdown.tsx`, `coming-soon.tsx`
- Create: `apps/web/src/app/m/actions.ts`, `apps/web/src/app/m/dang-nhap/page.tsx`
- Create: `apps/web/src/app/m/(app)/layout.tsx`, `(app)/page.tsx`, `(app)/tuan-tra/page.tsx`, `(app)/tuan-tra/patrol-list.tsx`, `(app)/lich-ca/page.tsx`, `(app)/hoc-tap/page.tsx`, `(app)/tai-khoan/page.tsx`
- Delete: `apps/web/src/app/m/page.tsx`
- Test: `apps/web/tests/unit/guard-data.test.ts`, `apps/web/tests/e2e/m/guard-today.spec.ts`

**Interfaces:**
- Consumes: `Ctx`, `getCtx`, `guardPage`, `requirePerm` (1b Task 1); `submissionIndex` (1b Task 8); `computeSlotStatus` (1a Task 4); `ensureSlotsFor`, `getDb` (1a Task 6); `SESSION_COOKIE`, `SCOPE_COOKIE`, `getCurrentUser` (1a Task 7); `can`, `ROLE_LABEL` (1a Task 5); `StatusChip`, `SLOT_STATUS_META`, `Tone` (1a Task 10); `formatTime`, `formatDateTime`, `toVnDate`, `addDays`.
- Produces:
  ```ts
  export type GuardSlotState = "open" | "upcoming" | "done" | "missed";
  export interface GuardSlot {
    slotId: ID; pointId: ID; pointCode: string; pointName: string; instruction: string;
    opensAt: ISODateTime; dueAt: ISODateTime; graceUntil: ISODateTime; minPhotos: number;
    state: GuardSlotState; status: SlotStatus;               // status = computeSlotStatus, để hiện nhãn khi đã nộp
    checklist: { id: ID; content: string; required: boolean }[];
  }
  export interface GuardToday { siteName: string; userName: string; roleLabel: string; open: GuardSlot[]; next: GuardSlot | null; done: number; missed: number }
  export function guardSiteId(ctx: Ctx): ID;            // ForbiddenError nếu không phải tài khoản gắn mục tiêu
  export function guardSlots(ctx: Ctx): GuardSlot[];     // ô của mục tiêu trong khoảng [now − 12 giờ, now + 12 giờ]
  export function guardToday(ctx: Ctx): GuardToday;
  ```
  Server action `mobileLogin(formData)` (trường `userId`, chỉ nhận tài khoản có `patrol.submit`) → `redirect("/m")`; `mobileLogout()` → `redirect("/m/dang-nhap")`. Component `Countdown({ to, serverNow, prefix })`, `BottomTabs()`, `ComingSoon({ title, batch, description })`. `PatrolList({ slots, now })` (client) – mỗi dòng có `data-testid="o-tuan-tra"`, `data-slot-id`, `data-state`; Task 3 thêm hộp thoại chụp, Task 4 thêm trạng thái hàng đợi.

- [ ] **Step 1: Viết unit test (fail)**

`apps/web/tests/unit/guard-data.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { guardSlots, guardToday } from "@/lib/data/guard";
import { ForbiddenError } from "@/lib/data/errors";
import { formatTime } from "@/lib/domain/format";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("app bảo vệ – ô của mục tiêu", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("21:30: 4 ô 20:00–22:00 đang mở (mỗi điểm một ô), ô kế tiếp mở lúc 22:00", () => {
    const t = guardToday(ctxFor(IDS.users.guardS1));
    expect(t.siteName).toBe("An Phú Tower (demo)");
    expect(t.open.map((s) => s.pointCode)).toEqual(["S01-P1", "S01-P2", "S01-P3", "S01-P4"]);
    expect(t.open.every((s) => formatTime(s.opensAt) === "20:00" && formatTime(s.dueAt) === "22:00")).toBe(true);
    expect(formatTime(t.next!.opensAt)).toBe("22:00");
    expect(t.open[0]!.checklist).toHaveLength(4);
  });
  it("chỉ lấy ô của mục tiêu được gán; ô đã nộp là done, quá ân hạn không nộp là missed", () => {
    const slots = guardSlots(ctxFor(IDS.users.guardS4));
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => s.pointCode.startsWith("S04-"))).toBe(true);
    const past = slots.filter((s) => Date.parse(s.graceUntil) < Date.parse(DEMO_NOW));
    expect(past.every((s) => s.state === "done" || s.state === "missed")).toBe(true);
    expect(past.filter((s) => s.state === "missed").every((s) => s.status === "missed")).toBe(true);
  });
  it("chỉ huy mục tiêu cũng dùng được app; quản trị (phạm vi công ty) bị từ chối", () => {
    expect(guardToday(ctxFor(IDS.users.commanderS1)).open).toHaveLength(4);
    expect(() => guardToday(ctxFor(IDS.users.admin))).toThrow(ForbiddenError);
  });
});
```

- [ ] **Step 2: Chạy `corepack pnpm test tests/unit/guard-data.test.ts` → FAIL (chưa có module).**

- [ ] **Step 3: Cài đặt `guard.ts`**

`apps/web/src/lib/data/guard.ts`:
```ts
import { computeSlotStatus } from "@/lib/domain/patrol";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { ID, ISODateTime, SlotStatus } from "@/lib/domain/types";
import { ensureSlotsFor } from "@/lib/mock/store";
import { ForbiddenError } from "./errors";
import { requirePerm } from "./guards";
import { submissionIndex } from "./patrol";
import type { Ctx } from "./types";

export type GuardSlotState = "open" | "upcoming" | "done" | "missed";
export interface GuardSlot {
  slotId: ID; pointId: ID; pointCode: string; pointName: string; instruction: string;
  opensAt: ISODateTime; dueAt: ISODateTime; graceUntil: ISODateTime; minPhotos: number;
  state: GuardSlotState; status: SlotStatus;
  checklist: { id: ID; content: string; required: boolean }[];
}
export interface GuardToday { siteName: string; userName: string; roleLabel: string; open: GuardSlot[]; next: GuardSlot | null; done: number; missed: number }

const WINDOW_MS = 12 * 3_600_000;

export function guardSiteId(ctx: Ctx): ID {
  requirePerm(ctx, "patrol.submit");
  const scope = ctx.user.scope;
  if (scope.type !== "site" || !ctx.user.employeeId) throw new ForbiddenError("Tài khoản chưa được gán mục tiêu.");
  return scope.siteId;
}

export function guardSlots(ctx: Ctx): GuardSlot[] {
  const siteId = guardSiteId(ctx);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  for (const d of [addDays(today, -1), today, addDays(today, 1)]) ensureSlotsFor(d);
  const subs = submissionIndex(db);
  const t = ctx.now.getTime();
  return db.slots
    .filter((s) => s.siteId === siteId && Date.parse(s.dueAt) > t - WINDOW_MS && Date.parse(s.opensAt) < t + WINDOW_MS)
    .map((slot) => {
      const point = db.patrolPoints.find((p) => p.id === slot.patrolPointId)!;
      const schedule = db.schedules.find((s) => s.id === slot.scheduleId)!;
      const checklist = db.checklists.find((c) => c.id === schedule.checklistTemplateId)!;
      const sub = subs.get(slot.id);
      const state: GuardSlotState = sub ? "done" : t < Date.parse(slot.opensAt) ? "upcoming" : t <= Date.parse(slot.graceUntil) ? "open" : "missed";
      return {
        slotId: slot.id, pointId: point.id, pointCode: point.code, pointName: point.name, instruction: point.instruction,
        opensAt: slot.opensAt, dueAt: slot.dueAt, graceUntil: slot.graceUntil, minPhotos: schedule.minPhotos,
        state, status: computeSlotStatus(slot, sub, ctx.now),
        checklist: checklist.items.map((it) => ({ id: it.id, content: it.content, required: it.required })),
      };
    })
    .sort((a, b) => a.opensAt.localeCompare(b.opensAt) || a.pointCode.localeCompare(b.pointCode));
}

export function guardToday(ctx: Ctx): GuardToday {
  const slots = guardSlots(ctx);
  const siteId = guardSiteId(ctx);
  return {
    siteName: ctx.db.sites.find((s) => s.id === siteId)!.name,
    userName: ctx.user.displayName,
    roleLabel: ROLE_LABEL[ctx.user.role],
    open: slots.filter((s) => s.state === "open").sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.pointCode.localeCompare(b.pointCode)),
    next: slots.find((s) => s.state === "upcoming") ?? null,
    done: slots.filter((s) => s.state === "done").length,
    missed: slots.filter((s) => s.state === "missed").length,
  };
}
```

- [ ] **Step 4: Chạy unit test → PASS.**

- [ ] **Step 5: Viết E2E (fail)**

`apps/web/tests/e2e/m/guard-today.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("bảo vệ đăng nhập app → Hôm nay có 4 ô cần chụp, ô kế tiếp 22:00 → Tuần tra liệt kê ô theo khung giờ", async ({ page }) => {
  await page.goto("/m/dang-nhap");
  await page.locator(`button[value="${IDS.users.guardS1}"]`).click();
  await expect(page).toHaveURL(/\/m$/);
  await expect(page.getByRole("heading", { level: 1, name: "Hôm nay" })).toBeVisible();
  await expect(page.getByText("An Phú Tower (demo)")).toBeVisible();
  const open = page.getByTestId("o-can-chup");
  await expect(open).toHaveCount(4);
  await expect(open.first()).toContainText("Cổng chính");
  await expect(open.first()).toContainText("Hạn 22:00");
  await expect(open.first()).toContainText("Còn 28 phút");
  await expect(page.getByTestId("o-ke-tiep")).toContainText("Mở lúc 22:00");

  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Tuần tra" }).click();
  await expect(page).toHaveURL(/\/m\/tuan-tra$/);
  await expect(page.locator('[data-testid="o-tuan-tra"][data-state="open"]')).toHaveCount(4);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText("20:00–22:00");
  await expect(page.locator('[data-testid="o-tuan-tra"][data-state="open"]').first()).toContainText("Đang mở");
  await expect(page.locator('[data-testid="o-tuan-tra"][data-state="upcoming"]').first()).toContainText("Chưa tới giờ");
});

test("tab Lịch ca và Học tập báo đợt triển khai; Tài khoản có đăng xuất", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/lich-ca");
  await expect(page.getByText("Lịch ca thuộc đợt 3")).toBeVisible();
  await page.goto("/m/hoc-tap");
  await expect(page.getByText("Học tập thuộc đợt 2")).toBeVisible();
  await page.goto("/m/tai-khoan");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/m\/dang-nhap$/);
});

test("chưa đăng nhập vào /m → trang đăng nhập app; quản trị vào /m → không có quyền", async ({ page }) => {
  await page.goto("/m");
  await expect(page).toHaveURL(/\/m\/dang-nhap$/);
  await loginAs(page, IDS.users.admin);
  await page.goto("/m");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```
Ghi chú: bảng quyền 1a cho `admin` mọi quyền (kể cả `patrol.submit`), nên layout `/m` không chặn ở bước quyền; `guardToday` ném `ForbiddenError` vì tài khoản không gắn mục tiêu, `guardPage` chuyển sang `/khong-co-quyen`. Test thứ 3 kiểm đúng kết quả đó.

- [ ] **Step 6: Cài đặt action, đăng nhập app, layout**

Xóa `apps/web/src/app/m/page.tsx`.

`apps/web/src/app/m/actions.ts`:
```ts
"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";

export async function mobileLogin(formData: FormData) {
  const user = getDb().users.find((u) => u.id === String(formData.get("userId") ?? ""));
  if (!user || !can(user, "patrol.submit") || user.scope.type !== "site") redirect("/m/dang-nhap");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  jar.delete(SCOPE_COOKIE);
  redirect("/m");
}

export async function mobileLogout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SCOPE_COOKIE);
  redirect("/m/dang-nhap");
}
```

`apps/web/src/app/m/dang-nhap/page.tsx`:
```tsx
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { can, ROLE_LABEL } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";
import { mobileLogin } from "../actions";

export const metadata: Metadata = { title: "Đăng nhập app tuần tra" };
export const dynamic = "force-dynamic";

export default function MobileLoginPage() {
  const db = getDb();
  const users = db.users.filter((u) => can(u, "patrol.submit") && u.scope.type === "site");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-sidebar text-sidebar-primary"><ShieldCheck aria-hidden className="size-6" /></span>
        <div>
          <h1 className="text-xl font-semibold">App tuần tra</h1>
          <p className="text-sm text-muted-foreground">Bản demo – chọn tài khoản bảo vệ hoặc chỉ huy. Dữ liệu là dữ liệu giả.</p>
        </div>
      </div>
      <form action={mobileLogin} className="grid gap-3">
        {users.map((u) => {
          const site = u.scope.type === "site" ? db.sites.find((s) => s.id === u.scope.siteId) : undefined;
          return (
            <button key={u.id} name="userId" value={u.id} type="submit"
              className="flex min-h-14 items-center justify-between rounded-xl border bg-card px-4 py-3 text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span><span className="block font-medium">{u.displayName}</span><span className="block text-sm text-muted-foreground">{ROLE_LABEL[u.role]} · {site?.name}</span></span>
              <span className="text-sm text-primary">Vào</span>
            </button>
          );
        })}
      </form>
    </main>
  );
}
```

`apps/web/src/components/mobile/bottom-tabs.tsx`:
```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, GraduationCap, House, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/m", label: "Hôm nay", icon: House },
  { href: "/m/tuan-tra", label: "Tuần tra", icon: ScanLine },
  { href: "/m/lich-ca", label: "Lịch ca", icon: CalendarDays },
  { href: "/m/hoc-tap", label: "Học tập", icon: GraduationCap },
];

export function BottomTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Điều hướng chính" className="no-print fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md border-t bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="grid grid-cols-4">
        {TABS.map((t) => {
          const active = t.href === "/m" ? pathname === "/m" : pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? "page" : undefined}
                className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", active ? "font-semibold text-primary" : "text-muted-foreground")}>
                <t.icon aria-hidden className="size-5" />{t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

`apps/web/src/components/mobile/countdown.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";

function label(ms: number): string {
  const min = Math.max(0, Math.ceil(ms / 60_000));
  return min < 60 ? `${min} phút` : `${Math.floor(min / 60)} giờ ${min % 60} phút`;
}

/** Đếm ngược theo giờ thiết bị; lần render đầu dùng giờ server để khớp hydrate */
export function Countdown({ to, serverNow, prefix }: { to: string; serverNow: number; prefix: string }) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  return <span>{prefix} {label(Date.parse(to) - now)}</span>;
}
```

`apps/web/src/components/mobile/coming-soon.tsx`:
```tsx
import { Construction } from "lucide-react";

export function ComingSoon({ title, batch, description }: { title: string; batch: 2 | 3; description: string }) {
  return (
    <div className="space-y-3 rounded-xl border bg-card p-6 text-center">
      <Construction aria-hidden className="mx-auto size-8 text-muted-foreground" />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="font-medium">{title} thuộc đợt {batch}</p>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
```

`apps/web/src/app/m/(app)/layout.tsx`:
```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleUser, ShieldCheck } from "lucide-react";
import { BottomTabs } from "@/components/mobile/bottom-tabs";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";

export const dynamic = "force-dynamic";

export default async function MobileLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/m/dang-nhap");
  if (!can(user, "patrol.submit")) redirect("/khong-co-quyen");
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background">
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card px-4">
        <span className="flex items-center gap-2 font-semibold"><ShieldCheck aria-hidden className="size-5 text-primary" />Tuần tra</span>
        <Link href="/m/tai-khoan" aria-label="Tài khoản" className="grid size-11 place-items-center rounded-full hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <CircleUser aria-hidden className="size-6" />
        </Link>
      </header>
      <main id="noi-dung" className="flex-1 space-y-4 px-4 pt-4 pb-24">{children}</main>
      <BottomTabs />
    </div>
  );
}
```
Task 4 chèn `<NetworkBanner />` ngay dưới `</header>`.

- [ ] **Step 7: Cài đặt các trang app**

`apps/web/src/app/m/(app)/page.tsx`:
```tsx
import Link from "next/link";
import { Camera } from "lucide-react";
import { Countdown } from "@/components/mobile/countdown";
import { getCtx } from "@/lib/data/context";
import { guardToday } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { formatTime } from "@/lib/domain/format";

export const metadata = { title: "Hôm nay" };

export default async function TodayPage() {
  const ctx = await getCtx("patrol.submit");
  const t = guardPage(() => guardToday(ctx));
  const serverNow = ctx.now.getTime();
  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Hôm nay</h1>
        <p className="text-sm text-muted-foreground">{t.siteName} · {t.userName} ({t.roleLabel})</p>
      </div>
      <section aria-labelledby="can-chup" className="space-y-2">
        <h2 id="can-chup" className="text-base font-semibold">Cần chụp ngay</h2>
        {t.open.length === 0 ? <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Không có ô nào đang mở.</p> : (
          <ul className="space-y-2">
            {t.open.map((s) => (
              <li key={s.slotId} data-testid="o-can-chup" className="space-y-3 rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><p className="font-medium">{s.pointName}</p><p className="font-mono text-xs text-muted-foreground">{s.pointCode}</p></div>
                  <p className="text-right text-sm">Hạn {formatTime(s.dueAt)}<span className="block text-xs text-muted-foreground"><Countdown to={s.dueAt} serverNow={serverNow} prefix="Còn" /></span></p>
                </div>
                <Link href={`/m/tuan-tra?chup=${encodeURIComponent(s.slotId)}`}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  <Camera aria-hidden className="size-5" />Chụp {s.pointName}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="ke-tiep" className="space-y-2">
        <h2 id="ke-tiep" className="text-base font-semibold">Ô kế tiếp</h2>
        <div data-testid="o-ke-tiep" className="rounded-xl border bg-card p-4 text-sm">
          {t.next ? <><p className="font-medium">{t.next.pointName}</p><p>Mở lúc {formatTime(t.next.opensAt)} · <Countdown to={t.next.opensAt} serverNow={serverNow} prefix="còn" /></p></> : <p className="text-muted-foreground">Không còn ô nào trong 12 giờ tới.</p>}
        </div>
      </section>
      <section aria-labelledby="trong-ca" className="space-y-2">
        <h2 id="trong-ca" className="text-base font-semibold">Trong 12 giờ qua</h2>
        <p className="rounded-xl border bg-card p-4 text-sm">Đã chụp {t.done} ô · Bỏ sót {t.missed} ô</p>
      </section>
      <section aria-labelledby="viec-can-lam" className="space-y-2">
        <h2 id="viec-can-lam" className="text-base font-semibold">Việc cần làm</h2>
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Vào/ra ca có ở đợt 3; bài học bắt buộc và báo cáo tuần của chỉ huy có ở đợt 2.</p>
      </section>
    </>
  );
}
```

`apps/web/src/app/m/(app)/tuan-tra/patrol-list.tsx`:
```tsx
"use client";
import { CircleDashed, Clock, ScanLine } from "lucide-react";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META, type Tone } from "@/components/patterns/status-config";
import type { GuardSlot } from "@/lib/data/guard";
import { formatTime } from "@/lib/domain/format";

function chip(s: GuardSlot, now: number): { label: string; tone: Tone; icon: typeof Clock } {
  if (s.state === "done" || s.state === "missed") { const m = SLOT_STATUS_META[s.status]; return { label: m.label, tone: m.tone, icon: m.icon }; }
  if (s.state === "upcoming") return { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed };
  return now > Date.parse(s.dueAt) ? { label: "Quá giờ – còn ân hạn", tone: "late", icon: Clock } : { label: "Đang mở", tone: "pending-sync", icon: ScanLine };
}

type Group<T extends { opensAt: string; dueAt: string; state: string }> = { key: string; label: string; rank: number; slots: T[] };

/** Nhóm theo khung giờ: nhóm có ô đang mở/chờ gửi lên đầu, rồi nhóm sắp tới (tăng dần), rồi nhóm đã qua (mới nhất trước) */
function groupSlots<T extends { opensAt: string; dueAt: string; state: string }>(slots: T[]): Group<T>[] {
  const map = new Map<string, Group<T>>();
  for (const s of slots) {
    const key = `${s.opensAt}|${s.dueAt}`;
    const g = map.get(key) ?? { key, label: `${formatTime(s.opensAt)}–${formatTime(s.dueAt)}`, rank: 2, slots: [] };
    g.slots.push(s);
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) g.rank = g.slots.some((s) => s.state === "open" || s.state === "queued") ? 0 : g.slots.some((s) => s.state === "upcoming") ? 1 : 2;
  return groups.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? b.key.localeCompare(a.key) : a.key.localeCompare(b.key)));
}

export function PatrolList({ slots, now }: { slots: GuardSlot[]; now: number }) {
  if (slots.length === 0) return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Mục tiêu chưa có lịch tuần tra trong 12 giờ quanh thời điểm này.</p>;
  return (
    <div className="space-y-5">
      {groupSlots(slots).map((g) => (
        <section key={g.key} className="space-y-2">
          <h2 className="font-mono text-sm font-semibold text-muted-foreground">{g.label}</h2>
          <ul className="space-y-2">
            {g.slots.map((s) => {
              const c = chip(s, now);
              return (
                <li key={s.slotId} data-testid="o-tuan-tra" data-slot-id={s.slotId} data-state={s.state} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
                  <div className="min-w-0"><p className="truncate font-medium">{s.pointName}</p><StatusChip size="sm" tone={c.tone} icon={c.icon} label={c.label} /></div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
```
Task 3 thêm nút "Chụp" (mở hộp thoại chụp) cho dòng đang mở.

`apps/web/src/app/m/(app)/tuan-tra/page.tsx`:
```tsx
import { getCtx } from "@/lib/data/context";
import { guardSlots } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { PatrolList } from "./patrol-list";

export const metadata = { title: "Tuần tra" };

export default async function PatrolPage() {
  const ctx = await getCtx("patrol.submit");
  const slots = guardPage(() => guardSlots(ctx));
  return (
    <>
      <h1 className="text-xl font-semibold">Tuần tra</h1>
      <PatrolList slots={slots} now={ctx.now.getTime()} />
    </>
  );
}
```

`apps/web/src/app/m/(app)/lich-ca/page.tsx`:
```tsx
import { ComingSoon } from "@/components/mobile/coming-soon";
export const metadata = { title: "Lịch ca" };
export default function ShiftPage() {
  return <ComingSoon title="Lịch ca" batch={3} description="Xem ca tuần này, xin nghỉ và đổi ca sẽ có khi triển khai module Ca, công, lương." />;
}
```

`apps/web/src/app/m/(app)/hoc-tap/page.tsx`:
```tsx
import { ComingSoon } from "@/components/mobile/coming-soon";
export const metadata = { title: "Học tập" };
export default function LearningPage() {
  return <ComingSoon title="Học tập" batch={2} description="Khóa học được giao, bài học và bài kiểm tra sẽ có khi triển khai module Đào tạo." />;
}
```

`apps/web/src/app/m/(app)/tai-khoan/page.tsx`:
```tsx
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DefinitionList } from "@/components/patterns/section-card";
import { getCtx } from "@/lib/data/context";
import { guardToday } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { mobileLogout } from "../../actions";

export const metadata = { title: "Tài khoản" };

export default async function AccountPage() {
  const ctx = await getCtx("patrol.submit");
  const t = guardPage(() => guardToday(ctx));
  return (
    <>
      <h1 className="text-xl font-semibold">Tài khoản</h1>
      <div className="rounded-xl border bg-card p-4"><DefinitionList items={[{ label: "Họ tên", value: t.userName }, { label: "Vai trò", value: t.roleLabel }, { label: "Mục tiêu", value: t.siteName }]} /></div>
      <form action={mobileLogout} className="pt-8">
        <Button type="submit" variant="outline" className="h-12 w-full"><LogOut aria-hidden className="size-4" />Đăng xuất</Button>
      </form>
    </>
  );
}
```

- [ ] **Step 8: Chạy E2E → PASS.** `corepack pnpm e2e --project=mobile tests/e2e/m/guard-today.spec.ts`

Chạy lại `tests/e2e/auth.spec.ts` của 1a (`--project=desktop`): test "bảo vệ đăng nhập → `/m`" phải vẫn pass (giờ `/m` là trang Hôm nay thật, vẫn có heading "Hôm nay").

- [ ] **Step 9: Commit**

```bash
git add -A apps/web
git commit -m "feat(app): khung app tuần tra – đăng nhập, Hôm nay, danh sách ô theo khung giờ, tài khoản

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Nghiệp vụ nộp tuần tra (thuần) và API `POST /api/m/submissions`

**Files:**
- Create: `apps/web/src/lib/domain/photo-hash.ts`, `apps/web/src/lib/domain/submission-schema.ts`, `apps/web/src/lib/data/submissions.ts`
- Create: `apps/web/src/app/api/m/submissions/route.ts`
- Modify: `apps/web/src/lib/domain/types.ts` (thêm 2 trường tùy chọn vào `PatrolSubmission`)
- Test: `apps/web/tests/unit/photo-hash.test.ts`, `apps/web/tests/unit/submissions.test.ts`, `apps/web/tests/e2e/m/submission-api.spec.ts`

**Interfaces:**
- Consumes: `classifyCapture`, `computeSlotStatus` (1a Task 4); `sha256Hex` (1a Task 6); `nextId`, `getDb`, `getNow`; `recordAudit`; `fieldErrorsOf`, `INVALID_MESSAGE` (1b Task 1); `getCurrentUser`; `formatTime`, `toIsoVn`.
- Produces:
  - `types.ts`: `PatrolSubmission` thêm `clientId?: string` (khóa chống gửi lặp từ hàng đợi) và `photoAHashes?: string[]` (mã ảnh trung bình 8×8, hex 16 ký tự). Dữ liệu seed không có hai trường này.
  - `photo-hash.ts`: `averageHash(gray: ArrayLike<number>): string` (64 giá trị xám → 16 ký tự hex); `hammingHex(a: string, b: string): number`; `NEAR_DUPLICATE_MAX_DISTANCE = 5`.
  - `submission-schema.ts`: `submissionInputSchema` (zod) với `{ clientId, slotId, capturedAt, photos: { dataUrl, aHash }[], answers: { itemId, result }[], note? }`; `type SubmissionPayload = z.input<typeof submissionInputSchema>`.
  - `submissions.ts`:
    ```ts
    export type SubmitErrorCode = "FORBIDDEN" | "INVALID" | "SLOT_NOT_FOUND" | "SLOT_DONE" | "DUPLICATE_PHOTO" | "TOO_EARLY" | "TOO_LATE" | "CLOCK_AHEAD" | "NOTE_REQUIRED" | "PHOTOS_REQUIRED" | "CHECKLIST_INCOMPLETE" | "PHOTO_TOO_LARGE";
    export const SUBMIT_MESSAGES: Record<SubmitErrorCode, string>;
    export type SubmitResult =
      | { ok: true; httpStatus: 200 | 201; data: { id: ID; slotId: ID; status: SlotStatus; replay: boolean } }
      | { ok: false; httpStatus: 400 | 403 | 404 | 409 | 413 | 422; code: SubmitErrorCode; error: string; fieldErrors?: Record<string, string> };
    export function submitPatrol(ctx: Ctx, raw: unknown): SubmitResult;
    ```
  - Route `POST /api/m/submissions` (JSON) → 201 `{ id, slotId, status, replay }`; lỗi → `{ code, error, fieldErrors? }` với mã HTTP của kết quả; chưa đăng nhập → 401 `{ code: "UNAUTHENTICATED" }`; sai Content-Type → 415.

- [ ] **Step 1: Viết unit test (fail)**

`apps/web/tests/unit/photo-hash.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { averageHash, hammingHex } from "@/lib/domain/photo-hash";

describe("mã ảnh trung bình (aHash)", () => {
  it("ảnh đồng màu → mọi bit 1", () => expect(averageHash(new Array(64).fill(120))).toBe("ffffffffffffffff"));
  it("nửa trên tối, nửa dưới sáng → 8 hex 0 rồi 8 hex f", () => {
    const gray = [...new Array(32).fill(10), ...new Array(32).fill(240)];
    expect(averageHash(gray)).toBe("00000000ffffffff");
  });
  it("sai số điểm ảnh thì báo lỗi", () => expect(() => averageHash([1, 2, 3])).toThrow("Cần 64 điểm ảnh xám (8×8)"));
  it("khoảng cách Hamming theo bit", () => {
    expect(hammingHex("0000000000000000", "000000000000000f")).toBe(4);
    expect(hammingHex("ff", "00")).toBe(8);
    expect(hammingHex("abc", "abc")).toBe(0);
    expect(hammingHex("ab", "abc")).toBe(Number.POSITIVE_INFINITY);
  });
});
```

`apps/web/tests/unit/submissions.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { submitPatrol } from "@/lib/data/submissions";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const TODAY = "2026-12-10";
const slotAt = (siteId: string, pointCode: string, opensAt: string) => {
  const db = getDb();
  const point = db.patrolPoints.find((p) => p.siteId === siteId && p.code === pointCode)!;
  return db.slots.find((s) => s.patrolPointId === point.id && s.slotDate === TODAY && s.opensAt === opensAt)!;
};
const open = (code: string) => slotAt(IDS.sites.s1, code, `${TODAY}T20:00:00+07:00`);
const photo = (seed: string, aHash = "0123456789abcdef") => ({ dataUrl: `data:image/jpeg;base64,${Buffer.from(`anh-${seed}`).toString("base64")}`, aHash });
const allSafe = () => getDb().checklists[0]!.items.map((it) => ({ itemId: it.id, result: "safe" as const }));
const input = (over: Record<string, unknown> = {}) => ({
  clientId: `c-${Math.random().toString(36).slice(2, 12)}`, slotId: open("S01-P1").id, capturedAt: `${TODAY}T21:32:00+07:00`,
  photos: [photo("1")], answers: allSafe(), ...over,
});

describe("nộp tuần tra", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("nộp trong cửa sổ → đúng giờ; giữ giờ thiết bị, ghi giờ server, có audit", () => {
    const res = submitPatrol(ctxFor(IDS.users.guardS1), input());
    expect(res).toMatchObject({ ok: true, httpStatus: 201, data: { status: "on_time", replay: false } });
    const sub = getDb().submissions.at(-1)!;
    expect(sub.capturedAtDevice).toBe(`${TODAY}T21:32:00+07:00`);
    expect(sub.receivedAtServer).toBe(`${TODAY}T21:30:00+07:00`);
    expect(getDb().audit.at(-1)!.summary).toBe("Nộp tuần tra S01-P1 lúc 21:32");
  });
  it("gửi lặp cùng clientId (hàng đợi gửi lại) → trả bản cũ, không tạo bản mới", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const body = input();
    const first = submitPatrol(ctx, body);
    const again = submitPatrol(ctx, body);
    expect(again).toMatchObject({ ok: true, httpStatus: 200, data: { replay: true } });
    expect(first.ok && again.ok && again.data.id === first.data.id).toBe(true);
    expect(getDb().submissions.filter((s) => s.slotId === body.slotId)).toHaveLength(1);
  });
  it("ô đã nộp không nộp lần hai", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    submitPatrol(ctx, input());
    expect(submitPatrol(ctx, input({ photos: [photo("2", "fedcba9876543210")] }))).toMatchObject({ ok: false, httpStatus: 409, code: "SLOT_DONE" });
  });
  it("cùng ảnh (cùng SHA-256) cho ô khác → Ảnh đã được sử dụng; ô kia không đổi", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    submitPatrol(ctx, input());
    const other = open("S01-P2").id;
    const res = submitPatrol(ctx, input({ slotId: other }));
    expect(res).toMatchObject({ ok: false, httpStatus: 409, code: "DUPLICATE_PHOTO", error: "Ảnh đã được sử dụng" });
    expect(getDb().submissions.some((s) => s.slotId === other)).toBe(false);
  });
  it("khác byte → chấp nhận; aHash gần giống (≤ 5 bit) → chỉ gắn cờ", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    submitPatrol(ctx, input({ photos: [photo("1", "0000000000000000")] }));
    const res = submitPatrol(ctx, input({ slotId: open("S01-P2").id, photos: [photo("2", "0000000000000007")] }));
    expect(res.ok).toBe(true);
    expect(getDb().submissions.at(-1)!.nearDuplicate).toBe(true);
  });
  it("không an toàn: thiếu mô tả bị chặn; có mô tả → ô Không an toàn và sinh sự cố đang mở", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const answers = allSafe().map((a, i) => (i === 0 ? { ...a, result: "unsafe" as const } : a));
    expect(submitPatrol(ctx, input({ answers }))).toMatchObject({ ok: false, httpStatus: 422, code: "NOTE_REQUIRED", fieldErrors: { note: "Mô tả tình huống không an toàn" } });
    const before = getDb().incidents.length;
    const res = submitPatrol(ctx, input({ answers, note: "Cổng chính không khóa, đã khóa lại." }));
    expect(res).toMatchObject({ ok: true, data: { status: "unsafe" } });
    expect(getDb().incidents).toHaveLength(before + 1);
    expect(getDb().incidents.at(-1)).toMatchObject({ status: "open", description: "Cổng chính không khóa, đã khóa lại.", siteId: IDS.sites.s1 });
  });
  it("chưa tới giờ / quá ân hạn / giờ máy nhanh hơn server quá 5 phút", () => {
    const ctx = ctxFor(IDS.users.guardS1);
    const night = slotAt(IDS.sites.s1, "S01-P1", `${TODAY}T22:00:00+07:00`).id;
    expect(submitPatrol(ctx, input({ slotId: night }))).toMatchObject({ code: "TOO_EARLY", error: "Chưa đến giờ tuần tra ô này" });
    expect(submitPatrol(ctx, input({ capturedAt: `${TODAY}T22:11:00+07:00` }))).toMatchObject({ code: "CLOCK_AHEAD" });
    setNow(`${TODAY}T22:20:00+07:00`);
    expect(submitPatrol(ctxFor(IDS.users.guardS1), input({ capturedAt: `${TODAY}T22:15:00+07:00` }))).toMatchObject({ code: "TOO_LATE" });
  });
  it("chụp sau hạn nhưng trong ân hạn → trễ", () => {
    setNow(`${TODAY}T22:06:00+07:00`);
    const res = submitPatrol(ctxFor(IDS.users.guardS1), input({ capturedAt: `${TODAY}T22:05:00+07:00` }));
    expect(res).toMatchObject({ ok: true, data: { status: "late" } });
  });
  it("bảo vệ mục tiêu khác, quản trị và dữ liệu sai đều bị từ chối", () => {
    const s4 = slotAt(IDS.sites.s4, "S04-P1", `${TODAY}T20:00:00+07:00`).id;
    expect(submitPatrol(ctxFor(IDS.users.guardS1), input({ slotId: s4 }))).toMatchObject({ httpStatus: 403, code: "FORBIDDEN" });
    expect(submitPatrol(ctxFor(IDS.users.admin), input())).toMatchObject({ httpStatus: 403, code: "FORBIDDEN" });
    const bad = submitPatrol(ctxFor(IDS.users.guardS1), input({ photos: [] }));
    expect(bad).toMatchObject({ httpStatus: 400, code: "INVALID", fieldErrors: { photos: "Cần ít nhất 1 ảnh" } });
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.** `corepack pnpm test tests/unit/photo-hash.test.ts tests/unit/submissions.test.ts`

- [ ] **Step 3: Cài đặt `photo-hash.ts`, `submission-schema.ts`, sửa `types.ts`**

Trong `apps/web/src/lib/domain/types.ts`, interface `PatrolSubmission` thêm hai dòng cuối:
```ts
  clientId?: string;        // mã lượt chụp do app sinh, để gửi lại từ hàng đợi không tạo bản trùng
  photoAHashes?: string[];  // aHash 8×8 (hex 16 ký tự) của từng ảnh, để gắn cờ ảnh gần giống
```

`apps/web/src/lib/domain/photo-hash.ts`:
```ts
export const NEAR_DUPLICATE_MAX_DISTANCE = 5;

/** aHash: so từng điểm của ảnh xám 8×8 với giá trị trung bình → 64 bit → 16 ký tự hex */
export function averageHash(gray: ArrayLike<number>): string {
  if (gray.length !== 64) throw new Error("Cần 64 điểm ảnh xám (8×8)");
  let sum = 0;
  for (let i = 0; i < 64; i++) sum += gray[i]!;
  const avg = sum / 64;
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    let nibble = 0;
    for (let j = 0; j < 4; j++) nibble = (nibble << 1) | (gray[i + j]! >= avg ? 1 : 0);
    hex += nibble.toString(16);
  }
  return hex;
}

export function hammingHex(a: string, b: string): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}
```

`apps/web/src/lib/domain/submission-schema.ts`:
```ts
import { z } from "zod";

const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

export const submissionInputSchema = z.object({
  clientId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, "Mã lượt chụp không hợp lệ"),
  slotId: z.string().min(1, "Thiếu ô tuần tra").max(160),
  capturedAt: z.string().refine((v) => ISO_WITH_OFFSET.test(v) && !Number.isNaN(Date.parse(v)), "Giờ chụp không hợp lệ"),
  photos: z.array(z.object({
    dataUrl: z.string().startsWith("data:image/jpeg;base64,", "Ảnh phải là JPEG"),
    aHash: z.string().regex(/^[0-9a-f]{16}$/, "Mã ảnh không hợp lệ"),
  })).min(1, "Cần ít nhất 1 ảnh").max(2, "Tối đa 2 ảnh"),
  answers: z.array(z.object({ itemId: z.string(), result: z.enum(["safe", "unsafe"]) })),
  note: z.string().trim().max(500, "Mô tả tối đa 500 ký tự").optional().transform((v) => v || null),
});
export type SubmissionPayload = z.input<typeof submissionInputSchema>;
```

- [ ] **Step 4: Cài đặt `submissions.ts`**

`apps/web/src/lib/data/submissions.ts`:
```ts
import { formatTime } from "@/lib/domain/format";
import { classifyCapture, computeSlotStatus } from "@/lib/domain/patrol";
import { can } from "@/lib/domain/permissions";
import { hammingHex, NEAR_DUPLICATE_MAX_DISTANCE } from "@/lib/domain/photo-hash";
import { submissionInputSchema } from "@/lib/domain/submission-schema";
import { toIsoVn } from "@/lib/domain/time";
import type { ID, PatrolSubmission, SlotStatus } from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type SubmitErrorCode = "FORBIDDEN" | "INVALID" | "SLOT_NOT_FOUND" | "SLOT_DONE" | "DUPLICATE_PHOTO" | "TOO_EARLY" | "TOO_LATE" | "CLOCK_AHEAD" | "NOTE_REQUIRED" | "PHOTOS_REQUIRED" | "CHECKLIST_INCOMPLETE" | "PHOTO_TOO_LARGE";
type FailStatus = 400 | 403 | 404 | 409 | 413 | 422;
export type SubmitResult =
  | { ok: true; httpStatus: 200 | 201; data: { id: ID; slotId: ID; status: SlotStatus; replay: boolean } }
  | { ok: false; httpStatus: FailStatus; code: SubmitErrorCode; error: string; fieldErrors?: Record<string, string> };

export const SUBMIT_MESSAGES: Record<SubmitErrorCode, string> = {
  FORBIDDEN: "Tài khoản không được nộp tuần tra cho ô này.",
  INVALID: INVALID_MESSAGE,
  SLOT_NOT_FOUND: "Không tìm thấy ô tuần tra.",
  SLOT_DONE: "Ô này đã được ghi nhận.",
  DUPLICATE_PHOTO: "Ảnh đã được sử dụng",
  TOO_EARLY: "Chưa đến giờ tuần tra ô này",
  TOO_LATE: "Đã quá thời gian ân hạn – ô bị tính bỏ sót. Báo chỉ huy nếu có lý do.",
  CLOCK_AHEAD: "Giờ trên điện thoại nhanh hơn giờ hệ thống quá 5 phút. Chỉnh lại giờ điện thoại rồi chụp lại.",
  NOTE_REQUIRED: "Mô tả tình huống không an toàn",
  PHOTOS_REQUIRED: "Chưa đủ số ảnh tối thiểu cho điểm này.",
  CHECKLIST_INCOMPLETE: "Chưa trả lời đủ các mục checklist bắt buộc.",
  PHOTO_TOO_LARGE: "Ảnh quá lớn (tối đa 1,5 MB mỗi ảnh).",
};

const MAX_PHOTO_BYTES = 1_500_000;
const CLOCK_TOLERANCE_MS = 5 * 60_000;
const fail = (httpStatus: FailStatus, code: SubmitErrorCode, extra: { error?: string; fieldErrors?: Record<string, string> } = {}): SubmitResult =>
  ({ ok: false, httpStatus, code, error: extra.error ?? SUBMIT_MESSAGES[code], ...(extra.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}) });

export function submitPatrol(ctx: Ctx, raw: unknown): SubmitResult {
  const { db, user } = ctx;
  const scope = user.scope;
  if (!can(user, "patrol.submit") || scope.type !== "site" || !user.employeeId) return fail(403, "FORBIDDEN");
  const parsed = submissionInputSchema.safeParse(raw);
  if (!parsed.success) return fail(400, "INVALID", { fieldErrors: fieldErrorsOf(parsed.error) });
  const v = parsed.data;

  const replay = db.submissions.find((s) => s.clientId === v.clientId);
  if (replay) {
    if (replay.employeeId !== user.employeeId) return fail(403, "FORBIDDEN");
    const slot = db.slots.find((s) => s.id === replay.slotId)!;
    return { ok: true, httpStatus: 200, data: { id: replay.id, slotId: replay.slotId, status: computeSlotStatus(slot, replay, ctx.now), replay: true } };
  }

  const slot = db.slots.find((s) => s.id === v.slotId);
  if (!slot) return fail(404, "SLOT_NOT_FOUND");
  if (slot.siteId !== scope.siteId) return fail(403, "FORBIDDEN");
  if (db.submissions.some((s) => s.slotId === slot.id)) return fail(409, "SLOT_DONE");

  const captured = new Date(v.capturedAt);
  if (captured.getTime() > ctx.now.getTime() + CLOCK_TOLERANCE_MS) return fail(422, "CLOCK_AHEAD");
  const timing = classifyCapture(slot, captured);
  if (timing === "too_early") return fail(422, "TOO_EARLY");
  if (timing === "too_late") return fail(422, "TOO_LATE");

  const schedule = db.schedules.find((s) => s.id === slot.scheduleId)!;
  if (v.photos.length < schedule.minPhotos) return fail(422, "PHOTOS_REQUIRED", { error: `Cần ít nhất ${schedule.minPhotos} ảnh cho điểm này.` });
  const checklist = db.checklists.find((c) => c.id === schedule.checklistTemplateId)!;
  const answers = checklist.items.map((it) => ({ item: it, result: v.answers.find((a) => a.itemId === it.id)?.result }));
  if (answers.some((a) => a.item.required && !a.result)) return fail(422, "CHECKLIST_INCOMPLETE");
  const unsafe = answers.some((a) => a.result === "unsafe");
  if (unsafe && !v.note) return fail(422, "NOTE_REQUIRED", { fieldErrors: { note: SUBMIT_MESSAGES.NOTE_REQUIRED } });

  const bytes = v.photos.map((p) => Buffer.from(p.dataUrl.slice(p.dataUrl.indexOf(",") + 1), "base64"));
  if (bytes.some((b) => b.length === 0 || b.length > MAX_PHOTO_BYTES)) return fail(413, "PHOTO_TOO_LARGE");
  const hashes = bytes.map((b) => sha256Hex(b));
  const used = new Set(db.submissions.flatMap((s) => s.photoHashes));
  if (new Set(hashes).size !== hashes.length || hashes.some((h) => used.has(h))) return fail(409, "DUPLICATE_PHOTO");

  const siteSlotIds = new Set(db.slots.filter((s) => s.siteId === slot.siteId).map((s) => s.id));
  const siteAHashes = db.submissions.filter((s) => siteSlotIds.has(s.slotId)).flatMap((s) => s.photoAHashes ?? []);
  const nearDuplicate = v.photos.some((p) => siteAHashes.some((h) => hammingHex(h, p.aHash) <= NEAR_DUPLICATE_MAX_DISTANCE));

  const sub: PatrolSubmission = {
    id: nextId("ps"), clientId: v.clientId, slotId: slot.id, employeeId: user.employeeId,
    capturedAtDevice: toIsoVn(captured), receivedAtServer: toIsoVn(ctx.now),
    overallResult: unsafe ? "unsafe" : "safe", note: v.note,
    photoHashes: hashes, photoAHashes: v.photos.map((p) => p.aHash), photoUrls: v.photos.map((p) => p.dataUrl),
    answers: answers.map((a) => ({ itemId: a.item.id, result: a.result ?? "safe" })), nearDuplicate,
  };
  db.submissions.push(sub);
  if (unsafe) {
    db.incidents.push({ id: nextId("inc"), siteId: slot.siteId, projectId: slot.projectId, submissionId: sub.id, reportedBy: user.employeeId, occurredAt: sub.capturedAtDevice, severity: "medium", incidentType: "Không an toàn khi tuần tra", description: v.note!, status: "open" });
  }
  const point = db.patrolPoints.find((p) => p.id === slot.patrolPointId)!;
  recordAudit(db, {
    userId: user.id, action: "patrol.submit", entityType: "patrol_slot", entityId: slot.id,
    summary: `Nộp tuần tra ${point.code} lúc ${formatTime(captured)}${unsafe ? " – không an toàn" : ""}`, before: null, after: { submissionId: sub.id, nearDuplicate },
  });
  return { ok: true, httpStatus: 201, data: { id: sub.id, slotId: slot.id, status: computeSlotStatus(slot, sub, ctx.now), replay: false } };
}
```

- [ ] **Step 5: Chạy unit test → PASS.**

- [ ] **Step 6: Route handler và E2E API**

`apps/web/src/app/api/m/submissions/route.ts`:
```ts
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/data/session";
import { submitPatrol } from "@/lib/data/submissions";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ code: "UNAUTHENTICATED", error: "Phiên đăng nhập đã hết. Đăng nhập lại để gửi." }, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ code: "INVALID", error: "Chỉ nhận JSON." }, { status: 415 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ code: "INVALID", error: "Dữ liệu gửi lên không đọc được." }, { status: 400 }); }
  const res = submitPatrol({ db: getDb(), user, scope: user.scope, now: getNow() }, body);
  return res.ok
    ? NextResponse.json(res.data, { status: res.httpStatus })
    : NextResponse.json({ code: res.code, error: res.error, fieldErrors: res.fieldErrors }, { status: res.httpStatus });
}
```
Ghi chú bảo mật: cookie phiên `sameSite: "lax"` không đi kèm POST từ trang khác, và yêu cầu `application/json` buộc trình duyệt preflight CORS – route không bật CORS nên trang khác không gọi được.

`apps/web/tests/e2e/m/submission-api.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";
import { seedNow } from "../seed-expect";

const openSlotId = () => {
  const db = seedNow();
  const p1 = db.patrolPoints.find((p) => p.code === "S01-P1")!;
  return db.slots.find((s) => s.patrolPointId === p1.id && s.opensAt === "2026-12-10T20:00:00+07:00")!.id;
};
const body = (clientId: string) => ({
  clientId, slotId: openSlotId(), capturedAt: "2026-12-10T21:31:00+07:00",
  photos: [{ dataUrl: `data:image/jpeg;base64,${Buffer.from("anh-api").toString("base64")}`, aHash: "0123456789abcdef" }],
  answers: seedNow().checklists[0]!.items.map((it) => ({ itemId: it.id, result: "safe" })),
});

test.beforeEach(async ({ request }) => resetData(request));

test("nộp qua API: 201 → gửi lặp cùng clientId 200 → chưa đăng nhập 401", async ({ page, playwright }) => {
  await loginAs(page, IDS.users.guardS1);
  const first = await page.request.post("/api/m/submissions", { data: body("api-test-0001") });
  expect(first.status()).toBe(201);
  expect(await first.json()).toMatchObject({ status: "on_time", replay: false });
  const again = await page.request.post("/api/m/submissions", { data: body("api-test-0001") });
  expect(again.status()).toBe(200);
  expect(await again.json()).toMatchObject({ replay: true });

  const anon = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
  const res = await anon.post("/api/m/submissions", { data: body("api-test-0002") });
  expect(res.status()).toBe(401);
  await anon.dispose();
});
```
Lý do dùng `seedNow()`: id ô có dạng `<scheduleId>:<ngày>:<k>`, sinh từ seed cố định nên khớp với server sau `resetData`.

Run: `corepack pnpm e2e --project=mobile tests/e2e/m/submission-api.spec.ts` → PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(tuan-tra): nghiệp vụ nộp tuần tra – chặn ảnh trùng SHA-256, cờ ảnh gần giống, không an toàn sinh sự cố, API cho app

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Màn chụp – camera, đóng dấu giờ, an toàn/không an toàn, gửi

**Files:**
- Create: `apps/web/src/components/mobile/use-camera.ts`, `apps/web/src/lib/client/photo.ts`, `apps/web/src/lib/client/submission-sender.ts`
- Create: `apps/web/src/app/m/(app)/tuan-tra/capture-sheet.tsx`
- Modify: `apps/web/src/app/m/(app)/tuan-tra/patrol-list.tsx` (mở hộp thoại chụp), `apps/web/src/app/m/(app)/tuan-tra/page.tsx` (tham số `chup`)
- Test: `apps/web/tests/e2e/m/patrol-capture.spec.ts`

**Interfaces:**
- Consumes: `GuardSlot` (Task 1); `SubmissionPayload` (Task 2); `averageHash` (Task 2); `SLOT_STATUS_META`, `StatusChip`; `formatDateTime`, `formatTime`, `toIsoVn`; shadcn `Dialog`, `Button`, `Textarea`, `Checkbox`, `Label`.
- Produces:
  - `useCamera(active: boolean): { videoRef: RefObject<HTMLVideoElement | null>; state: "idle" | "starting" | "ready" | "error"; torch: { supported: boolean; on: boolean }; toggleTorch(): Promise<void>; retry(): void }`.
  - `capturePhoto(video: HTMLVideoElement, watermark: string): { dataUrl: string; aHash: string; takenAt: number }` – JPEG rộng 960px, dải đóng dấu cuối ảnh.
  - `type SendOutcome = { kind: "sent"; status: SlotStatus } | { kind: "queued" } | { kind: "rejected"; code: string; error: string; fieldErrors?: Record<string, string> }`; `postSubmission(payload): Promise<SendOutcome | { kind: "network" }>`; `sendSubmission(payload: SubmissionPayload, meta: { pointLabel: string }): Promise<SendOutcome>` (Task 3: lỗi mạng → `rejected` mã `NETWORK`; Task 4 đổi thành `queued`).
  - `CaptureSheet({ slot, onClose })` – hộp thoại toàn màn hình, tiêu đề `"<điểm> · <mã>"`; `PatrolList({ slots, now, initialCapture? })` mở hộp thoại theo nút "Chụp" hoặc tham số `?chup=`.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/m/patrol-capture.spec.ts`:
```ts
import { expect, test, type Browser, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
});

async function openRow(page: Page, pointName: string) {
  await page.goto("/m/tuan-tra");
  const row = page.locator('[data-testid="o-tuan-tra"][data-state="open"]', { hasText: pointName });
  const slotId = (await row.getAttribute("data-slot-id"))!;
  await row.getByRole("button", { name: "Chụp" }).click();
  return { slotId, dialog: page.getByRole("dialog") };
}
async function adminPage(browser: Browser) {
  const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const p = await ctx.newPage();
  await loginAs(p, IDS.users.admin);
  return p;
}

test("chụp ảnh camera giả → An toàn → gửi → app Đúng giờ; web thấy ô đúng giờ có ảnh, giờ thiết bị và giờ server", async ({ page, browser }) => {
  const { slotId, dialog } = await openRow(page, "Cổng chính");
  await expect(dialog.getByRole("heading", { name: "Cổng chính · S01-P1" })).toBeVisible();
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await expect(dialog.getByRole("img", { name: "Ảnh đã chụp 1" })).toBeVisible();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã ghi nhận")).toBeVisible();
  await expect(dialog.getByText("Đúng giờ")).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  const row = page.locator(`[data-slot-id="${slotId}"]`);
  await expect(row).toHaveAttribute("data-state", "done");
  await expect(row).toContainText("Đúng giờ");

  const admin = await adminPage(browser);
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}&o=${encodeURIComponent(slotId)}`);
  const sheet = admin.getByRole("dialog");
  await expect(sheet.getByText("Đúng giờ")).toBeVisible();
  await expect(sheet.getByRole("img", { name: /Ảnh tuần tra Cổng chính/ })).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:32")).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:30")).toBeVisible();
});

test("dùng lại đúng file ảnh đã gửi cho ô khác → Ảnh đã được sử dụng, ô kia vẫn đang mở", async ({ page }) => {
  let firstPhotos: unknown;
  page.on("request", (r) => { if (r.url().endsWith("/api/m/submissions") && !firstPhotos) firstPhotos = r.postDataJSON().photos; });
  let { dialog } = await openRow(page, "Cổng chính");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Đã ghi nhận")).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();

  // Lượt sau: thay ảnh trong yêu cầu bằng đúng ảnh đã gửi (mô phỏng chọn lại file cũ)
  await page.route("**/api/m/submissions", async (route) => {
    const body = route.request().postDataJSON();
    await route.continue({ postData: JSON.stringify({ ...body, photos: firstPhotos }) });
  });
  let slotId: string;
  ({ slotId, dialog } = await openRow(page, "Bãi xe"));
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Ảnh đã được sử dụng");
  await page.unroute("**/api/m/submissions");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(`[data-slot-id="${slotId}"]`)).toHaveAttribute("data-state", "open");
});

test("Không an toàn: thiếu mô tả bị chặn; đủ mô tả → ô Không an toàn, web có sự cố mới", async ({ page, browser }) => {
  const admin = await adminPage(browser);
  await admin.goto("/tong-quan");
  const before = Number((await admin.getByTestId("kpi-incidents").innerText()).match(/\d+/)![0]);

  const { slotId, dialog } = await openRow(page, "Kho/hầm kỹ thuật");
  await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
  await dialog.getByRole("button", { name: "Không an toàn" }).click();
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Chọn ít nhất một mục không an toàn")).toBeVisible();
  await expect(dialog.getByText("Mô tả tình huống không an toàn")).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Cửa/cổng đã khóa đúng quy định" }).check();
  await dialog.getByLabel(/^Mô tả tình huống/).fill("Cửa kho kỹ thuật không khóa, đã khóa lại và báo chỉ huy.");
  await dialog.getByRole("button", { name: "Gửi" }).click();
  await expect(dialog.getByText("Không an toàn")).toBeVisible();
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await expect(page.locator(`[data-slot-id="${slotId}"]`)).toContainText("Không an toàn");

  await admin.reload();
  await expect(admin.getByTestId("kpi-incidents")).toContainText(String(before + 1));
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}&o=${encodeURIComponent(slotId)}`);
  await expect(admin.getByRole("dialog").getByText("Cửa kho kỹ thuật không khóa, đã khóa lại và báo chỉ huy.").first()).toBeVisible();
});
```

- [ ] **Step 2: Chạy, xác nhận fail.** `corepack pnpm e2e --project=mobile tests/e2e/m/patrol-capture.spec.ts`

- [ ] **Step 3: Camera, ảnh, gửi**

`apps/web/src/components/mobile/use-camera.ts`:
```ts
"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type TorchCaps = MediaTrackCapabilities & { torch?: boolean };

export function useCamera(active: boolean) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"idle" | "starting" | "ready" | "error">("idle");
  const [torch, setTorch] = useState({ supported: false, on: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setState("starting");
    if (!navigator.mediaDevices?.getUserMedia) { setState("error"); return; }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false })
      .then(async (stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) { video.srcObject = stream; await video.play().catch(() => undefined); }
        const caps = stream.getVideoTracks()[0]?.getCapabilities?.() as TorchCaps | undefined;
        setTorch({ supported: Boolean(caps?.torch), on: false });
        setState("ready");
      })
      .catch(() => { if (!cancelled) setState("error"); });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [active, attempt]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const on = !torch.on;
    await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).catch(() => undefined);
    setTorch((t) => ({ ...t, on }));
  }, [torch.on]);

  return { videoRef, state, torch, toggleTorch, retry: () => setAttempt((a) => a + 1) };
}
```

`apps/web/src/lib/client/photo.ts`:
```ts
import { averageHash } from "@/lib/domain/photo-hash";

export interface CapturedPhoto { dataUrl: string; aHash: string; takenAt: number }

/** Chụp một khung hình: JPEG rộng 960px, dải đóng dấu (mã điểm + giờ thiết bị) ở cuối ảnh; aHash tính trên khung gốc */
export function capturePhoto(video: HTMLVideoElement, watermark: string): CapturedPhoto {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;
  const w = 960;
  const h = Math.round((w * vh) / vw);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  g.drawImage(video, 0, 0, w, h);
  const bar = 40;
  g.fillStyle = "rgba(0, 0, 0, 0.6)";
  g.fillRect(0, h - bar, w, bar);
  g.fillStyle = "#ffffff";
  g.font = "600 22px system-ui, sans-serif";
  g.textBaseline = "middle";
  g.fillText(watermark, 14, h - bar / 2);

  const small = document.createElement("canvas");
  small.width = 8;
  small.height = 8;
  const sg = small.getContext("2d", { willReadFrequently: true })!;
  sg.drawImage(video, 0, 0, 8, 8);
  const px = sg.getImageData(0, 0, 8, 8).data;
  const gray = Array.from({ length: 64 }, (_, i) => Math.round(0.299 * px[i * 4]! + 0.587 * px[i * 4 + 1]! + 0.114 * px[i * 4 + 2]!));
  return { dataUrl: canvas.toDataURL("image/jpeg", 0.75), aHash: averageHash(gray), takenAt: Date.now() };
}
```

`apps/web/src/lib/client/submission-sender.ts`:
```ts
import type { SubmissionPayload } from "@/lib/domain/submission-schema";
import type { SlotStatus } from "@/lib/domain/types";

export type SendOutcome =
  | { kind: "sent"; status: SlotStatus }
  | { kind: "queued" }
  | { kind: "rejected"; code: string; error: string; fieldErrors?: Record<string, string> };

export async function postSubmission(payload: SubmissionPayload): Promise<SendOutcome | { kind: "network" }> {
  let res: Response;
  try {
    res = await fetch("/api/m/submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  } catch {
    return { kind: "network" };
  }
  const body = (await res.json().catch(() => ({}))) as { status?: SlotStatus; code?: string; error?: string; fieldErrors?: Record<string, string> };
  if (res.ok && body.status) return { kind: "sent", status: body.status };
  return { kind: "rejected", code: body.code ?? `HTTP_${res.status}`, error: body.error ?? "Gửi không thành công.", fieldErrors: body.fieldErrors };
}

export async function sendSubmission(payload: SubmissionPayload, _meta: { pointLabel: string }): Promise<SendOutcome> {
  const r = await postSubmission(payload);
  return r.kind === "network" ? { kind: "rejected", code: "NETWORK", error: "Không gửi được. Kiểm tra mạng rồi thử lại." } : r;
}
```

- [ ] **Step 4: Hộp thoại chụp**

`apps/web/src/app/m/(app)/tuan-tra/capture-sheet.tsx`:
```tsx
"use client";
import { useState } from "react";
import { Camera, CircleCheck, Flashlight, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META } from "@/components/patterns/status-config";
import { useCamera } from "@/components/mobile/use-camera";
import { capturePhoto, type CapturedPhoto } from "@/lib/client/photo";
import { sendSubmission, type SendOutcome } from "@/lib/client/submission-sender";
import type { GuardSlot } from "@/lib/data/guard";
import { formatDateTime, formatTime } from "@/lib/domain/format";
import { toIsoVn } from "@/lib/domain/time";
import { cn } from "@/lib/utils";

export function CaptureSheet({ slot, onClose }: { slot: GuardSlot; onClose: () => void }) {
  const cam = useCamera(true);
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [result, setResult] = useState<"safe" | "unsafe" | null>(null);
  const [unsafeItems, setUnsafeItems] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome>();

  const shoot = () => {
    const video = cam.videoRef.current;
    if (!video || photos.length >= 2) return;
    setPhotos((p) => [...p, capturePhoto(video, `${slot.pointCode} · ${formatDateTime(new Date())}`)]);
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (photos.length < slot.minPhotos) e.photos = `Cần ít nhất ${slot.minPhotos} ảnh`;
    if (!result) e.result = "Chọn An toàn hoặc Không an toàn";
    if (result === "unsafe" && unsafeItems.length === 0) e.items = "Chọn ít nhất một mục không an toàn";
    if (result === "unsafe" && !note.trim()) e.note = "Mô tả tình huống không an toàn";
    setErrors(e);
    setServerError(undefined);
    if (Object.keys(e).length) return;
    setSending(true);
    const out = await sendSubmission({
      clientId: crypto.randomUUID(), slotId: slot.slotId, capturedAt: toIsoVn(new Date(photos[0]!.takenAt)),
      photos: photos.map((p) => ({ dataUrl: p.dataUrl, aHash: p.aHash })),
      answers: slot.checklist.map((it) => ({ itemId: it.id, result: result === "unsafe" && unsafeItems.includes(it.id) ? "unsafe" : "safe" })),
      note: result === "unsafe" ? note.trim() : undefined,
    }, { pointLabel: `${slot.pointName} · ${slot.pointCode}` });
    setSending(false);
    if (out.kind === "rejected") { setServerError(out.error); setErrors(out.fieldErrors ?? {}); return; }
    setOutcome(out);
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex h-dvh max-w-none flex-col gap-4 overflow-y-auto rounded-none p-4 sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>{slot.pointName} · {slot.pointCode}</DialogTitle>
          <DialogDescription>{slot.instruction} Khung giờ {formatTime(slot.opensAt)}–{formatTime(slot.dueAt)}, ân hạn đến {formatTime(slot.graceUntil)}.</DialogDescription>
        </DialogHeader>

        {outcome ? (
          <div className="space-y-4 py-6 text-center">
            {outcome.kind === "sent" ? (
              <><CircleCheck aria-hidden className="mx-auto size-12 text-status-on-time-fg" /><p className="text-lg font-semibold">Đã ghi nhận</p>
                <StatusChip status={outcome.status} /></>
            ) : (
              <><CircleCheck aria-hidden className="mx-auto size-12 text-status-pending-sync-fg" /><p className="text-lg font-semibold">Đã lưu trên máy</p>
                <p className="text-sm text-muted-foreground">Lượt chụp sẽ tự gửi khi có mạng. Giờ chụp được giữ nguyên.</p></>
            )}
            <Button className="h-14 w-full text-base" onClick={onClose}>Đóng</Button>
          </div>
        ) : (
          <>
            {serverError && <p role="alert" className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</p>}
            <section aria-label="Camera" className="space-y-2">
              <div className="relative overflow-hidden rounded-xl bg-black">
                <video ref={cam.videoRef} autoPlay playsInline muted aria-label="Khung camera" className="aspect-[4/3] w-full object-cover" />
                {cam.state === "error" && (
                  <div className="absolute inset-0 grid place-items-center bg-black/80 p-4 text-center text-sm text-white">
                    <div className="space-y-3"><p>Không mở được camera. Cho phép quyền camera trong trình duyệt rồi thử lại.</p>
                      <Button variant="secondary" onClick={cam.retry}><RotateCcw aria-hidden className="size-4" />Thử lại</Button></div>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button className="h-14 flex-1 text-base" onClick={shoot} disabled={cam.state !== "ready" || photos.length >= 2}><Camera aria-hidden className="size-5" />Chụp ảnh</Button>
                {cam.torch.supported && (
                  <Button variant="outline" className="h-14" aria-pressed={cam.torch.on} onClick={() => void cam.toggleTorch()}><Flashlight aria-hidden className="size-5" /><span className="sr-only">Đèn pin</span></Button>
                )}
              </div>
              {errors.photos && <p role="alert" className="text-sm text-destructive">{errors.photos}</p>}
              {photos.length > 0 && (
                <ul className="grid grid-cols-2 gap-2">
                  {photos.map((p, i) => (
                    <li key={p.takenAt + i} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element -- ảnh data URL vừa chụp */}
                      <img src={p.dataUrl} alt={`Ảnh đã chụp ${i + 1}`} className="aspect-[4/3] w-full rounded-md border object-cover" />
                      <Button size="icon" variant="secondary" className="absolute top-1 right-1 size-11" aria-label={`Xóa ảnh ${i + 1}`} onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))}><Trash2 aria-hidden className="size-4" /></Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-label="Kết quả kiểm tra" className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" aria-pressed={result === "safe"} className={cn("h-14 text-base", result === "safe" && "border-status-on-time-fg bg-status-on-time-bg")} onClick={() => setResult("safe")}>
                  <CircleCheck aria-hidden className="size-5" />An toàn</Button>
                <Button variant="outline" aria-pressed={result === "unsafe"} className={cn("h-14 text-base", result === "unsafe" && "border-status-unsafe-fg bg-status-unsafe-bg")} onClick={() => setResult("unsafe")}>
                  <TriangleAlert aria-hidden className="size-5" />Không an toàn</Button>
              </div>
              {errors.result && <p role="alert" className="text-sm text-destructive">{errors.result}</p>}
            </section>

            {result === "unsafe" && (
              <section aria-label="Chi tiết không an toàn" className="space-y-3">
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Mục không an toàn</legend>
                  {slot.checklist.map((it) => (
                    <div key={it.id} className="flex min-h-11 items-center gap-3">
                      <Checkbox id={`muc-${it.id}`} checked={unsafeItems.includes(it.id)} onCheckedChange={(v) => setUnsafeItems((xs) => (v ? [...xs, it.id] : xs.filter((x) => x !== it.id)))} />
                      <Label htmlFor={`muc-${it.id}`} className="font-normal">{it.content}</Label>
                    </div>
                  ))}
                  {errors.items && <p role="alert" className="text-sm text-destructive">{errors.items}</p>}
                </fieldset>
                <div className="grid gap-1">
                  <Label htmlFor="mo-ta">Mô tả tình huống<span aria-hidden className="text-destructive"> *</span><span className="sr-only"> (bắt buộc)</span></Label>
                  <Textarea id="mo-ta" rows={3} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={errors.note ? true : undefined} aria-describedby={errors.note ? "mo-ta-loi" : undefined} />
                  {errors.note && <p id="mo-ta-loi" role="alert" className="text-sm text-destructive">{errors.note}</p>}
                </div>
              </section>
            )}

            <Button className="mt-auto h-14 w-full text-base" onClick={() => void submit()} disabled={sending}>{sending ? "Đang gửi…" : "Gửi"}</Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
```
Ghi chú: lớp `text-status-on-time-fg`, `bg-status-on-time-bg`, `text-status-pending-sync-fg`, `border-status-unsafe-fg`, `bg-status-unsafe-bg` là token trạng thái của 1a Task 2 (`--status-<tone>-fg|bg`). Nếu tên token khác, dùng đúng tên trong `globals.css`.

- [ ] **Step 5: Nối hộp thoại vào danh sách**

Thay toàn bộ `apps/web/src/app/m/(app)/tuan-tra/patrol-list.tsx`:
```tsx
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleDashed, Clock, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META, type Tone } from "@/components/patterns/status-config";
import type { GuardSlot } from "@/lib/data/guard";
import { formatTime } from "@/lib/domain/format";
import { CaptureSheet } from "./capture-sheet";

function chip(s: GuardSlot, now: number): { label: string; tone: Tone; icon: typeof Clock } {
  if (s.state === "done" || s.state === "missed") { const m = SLOT_STATUS_META[s.status]; return { label: m.label, tone: m.tone, icon: m.icon }; }
  if (s.state === "upcoming") return { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed };
  return now > Date.parse(s.dueAt) ? { label: "Quá giờ – còn ân hạn", tone: "late", icon: Clock } : { label: "Đang mở", tone: "pending-sync", icon: ScanLine };
}

type Group<T extends { opensAt: string; dueAt: string; state: string }> = { key: string; label: string; rank: number; slots: T[] };

/** Nhóm theo khung giờ: nhóm có ô đang mở/chờ gửi lên đầu, rồi nhóm sắp tới (tăng dần), rồi nhóm đã qua (mới nhất trước) */
function groupSlots<T extends { opensAt: string; dueAt: string; state: string }>(slots: T[]): Group<T>[] {
  const map = new Map<string, Group<T>>();
  for (const s of slots) {
    const key = `${s.opensAt}|${s.dueAt}`;
    const g = map.get(key) ?? { key, label: `${formatTime(s.opensAt)}–${formatTime(s.dueAt)}`, rank: 2, slots: [] };
    g.slots.push(s);
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) g.rank = g.slots.some((s) => s.state === "open" || s.state === "queued") ? 0 : g.slots.some((s) => s.state === "upcoming") ? 1 : 2;
  return groups.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? b.key.localeCompare(a.key) : a.key.localeCompare(b.key)));
}

export function PatrolList({ slots, now, initialCapture }: { slots: GuardSlot[]; now: number; initialCapture?: string }) {
  const router = useRouter();
  const [capturing, setCapturing] = useState<string | null>(() =>
    initialCapture && slots.some((s) => s.slotId === initialCapture && s.state === "open") ? initialCapture : null);
  const openCapture = (slotId: string | null) => {
    setCapturing(slotId);
    const url = new URL(window.location.href);
    if (slotId) url.searchParams.set("chup", slotId); else url.searchParams.delete("chup");
    window.history.replaceState(null, "", url);          // không gọi server – vẫn chạy khi mất mạng
  };
  // Khi mất mạng, router.refresh() của Next thất bại sẽ chuyển sang điều hướng cứng (trang lỗi trình duyệt) → chỉ refresh khi có mạng
  const refreshIfOnline = () => { if (navigator.onLine) router.refresh(); };
  const current = slots.find((s) => s.slotId === capturing);

  return (
    <>
      {slots.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Mục tiêu chưa có lịch tuần tra trong 12 giờ quanh thời điểm này.</p>
      ) : (
        <div className="space-y-5">
          {groupSlots(slots).map((g) => (
            <section key={g.key} className="space-y-2">
              <h2 className="font-mono text-sm font-semibold text-muted-foreground">{g.label}</h2>
              <ul className="space-y-2">
                {g.slots.map((s) => {
                  const c = chip(s, now);
                  return (
                    <li key={s.slotId} data-testid="o-tuan-tra" data-slot-id={s.slotId} data-state={s.state} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
                      <div className="min-w-0"><p className="truncate font-medium">{s.pointName}</p><StatusChip size="sm" tone={c.tone} icon={c.icon} label={c.label} /></div>
                      {s.state === "open" && <Button className="h-12 min-w-24 text-base" onClick={() => openCapture(s.slotId)}>Chụp</Button>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {current && <CaptureSheet slot={current} onClose={() => { openCapture(null); refreshIfOnline(); }} />}
    </>
  );
}
```

Trong `tuan-tra/page.tsx`, nhận `searchParams` và truyền `initialCapture` (để nút "Chụp …" ở trang Hôm nay mở thẳng hộp thoại):
```tsx
import { getCtx } from "@/lib/data/context";
import { guardSlots } from "@/lib/data/guard";
import { guardPage } from "@/lib/data/page-guard";
import { PatrolList } from "./patrol-list";

export const metadata = { title: "Tuần tra" };

export default async function PatrolPage({ searchParams }: { searchParams: Promise<{ chup?: string }> }) {
  const { chup } = await searchParams;
  const ctx = await getCtx("patrol.submit");
  const slots = guardPage(() => guardSlots(ctx));
  return (
    <>
      <h1 className="text-xl font-semibold">Tuần tra</h1>
      <PatrolList slots={slots} now={ctx.now.getTime()} initialCapture={chup} />
    </>
  );
}
```

Thêm vào cuối `patrol-capture.spec.ts` một test cho lối vào từ Hôm nay:
```ts
test("bấm 'Chụp Cổng chính' ở Hôm nay mở thẳng hộp thoại chụp của ô đó", async ({ page }) => {
  await page.goto("/m");
  await page.getByRole("link", { name: "Chụp Cổng chính" }).click();
  await expect(page).toHaveURL(/\/m\/tuan-tra\?chup=/);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Cổng chính · S01-P1" })).toBeVisible();
});
```

- [ ] **Step 6: Chạy E2E → PASS.** `corepack pnpm e2e --project=mobile tests/e2e/m/patrol-capture.spec.ts tests/e2e/m/guard-today.spec.ts`

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(app): màn chụp tuần tra – camera, đóng dấu giờ và mã điểm, an toàn/không an toàn, báo lỗi ảnh trùng

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Hàng đợi offline, banner mạng, màn Đồng bộ

**Files:**
- Create: `apps/web/src/lib/client/offline-queue.ts`, `apps/web/src/components/mobile/use-queue.ts`, `apps/web/src/components/mobile/network-banner.tsx`
- Create: `apps/web/src/app/m/(app)/dong-bo/page.tsx`, `(app)/dong-bo/queue-list.tsx`
- Modify: `apps/web/src/lib/client/submission-sender.ts` (lỗi mạng → vào hàng đợi), `apps/web/src/app/m/(app)/layout.tsx` (banner), `apps/web/src/app/m/(app)/tuan-tra/patrol-list.tsx` (trạng thái "Chờ gửi", refresh khi gửi xong)
- Test: `apps/web/tests/e2e/m/offline-sync.spec.ts`

**Interfaces:**
- Consumes: `postSubmission`, `SendOutcome` (Task 3); `SubmissionPayload` (Task 2); `SLOT_STATUS_META`, `StatusChip`; `formatDateTime`.
- Produces:
  - `offline-queue.ts`: `interface QueueItem { clientId: string; slotId: string; pointLabel: string; capturedAt: string; payload: SubmissionPayload; state: "pending" | "sent" | "rejected"; status?: SlotStatus; error?: string; updatedAt: number }`; `putItem(item)`, `listItems(): Promise<QueueItem[]>` (mới nhất trước), `flushQueue(): Promise<void>` (gửi lần lượt các mục `pending` cũ nhất trước; dừng khi lỗi mạng hoặc 401), `pruneSent(maxAgeMs?)`, `subscribe(fn): () => void`. IndexedDB `weberp-m`, store `hang-doi`, khóa `clientId`.
  - `useQueue(): { items: QueueItem[]; online: boolean; pending: number }` – tự gửi khi trang mở, khi có sự kiện `online`, và mỗi 30 giây.
  - `NetworkBanner()` – `data-testid="banner-mang"`, chỉ hiện khi mất mạng hoặc còn mục chờ.
  - Route `/m/dong-bo`: mỗi mục `data-testid="muc-hang-doi"`.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/m/offline-sync.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
});

test("mất mạng → chụp 2 ô → có mạng: Chờ gửi → Đã gửi, giờ chụp giữ nguyên giờ lúc offline", async ({ page, context, request, browser }) => {
  await page.goto("/m/tuan-tra");
  await context.setOffline(true);
  await expect(page.getByTestId("banner-mang")).toContainText("Mất kết nối");

  const ids: string[] = [];
  for (const point of ["Cổng chính", "Bãi xe"]) {
    const row = page.locator('[data-testid="o-tuan-tra"][data-state="open"]', { hasText: point });
    ids.push((await row.getAttribute("data-slot-id"))!);
    await row.getByRole("button", { name: "Chụp" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Chụp ảnh" }).click();
    await dialog.getByRole("button", { name: "An toàn", exact: true }).click();
    await dialog.getByRole("button", { name: "Gửi" }).click();
    await expect(dialog.getByText("Đã lưu trên máy")).toBeVisible();
    await dialog.getByRole("button", { name: "Đóng" }).click();
  }
  for (const id of ids) {
    await expect(page.locator(`[data-slot-id="${id}"]`)).toHaveAttribute("data-state", "queued");
    await expect(page.locator(`[data-slot-id="${id}"]`)).toContainText("Chờ gửi");
  }
  await expect(page.getByTestId("banner-mang")).toContainText("2 lượt chờ gửi");

  // 18 phút sau mới có mạng: server nhận lúc 21:50, giờ chụp vẫn là 21:32
  await setClock(request, "2026-12-10T21:50:00+07:00");
  await page.clock.setFixedTime(new Date("2026-12-10T21:50:00+07:00"));
  await context.setOffline(false);
  await expect(page.getByTestId("banner-mang")).toHaveCount(0);
  for (const id of ids) await expect(page.locator(`[data-slot-id="${id}"]`)).toContainText("Đúng giờ");

  await page.goto("/m/dong-bo");
  const items = page.getByTestId("muc-hang-doi");
  await expect(items).toHaveCount(2);
  for (const i of [0, 1]) {
    await expect(items.nth(i)).toContainText("Đã gửi");
    await expect(items.nth(i)).toContainText("Chụp lúc 10/12/2026 21:32");
  }

  const admin = await (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();
  await loginAs(admin, IDS.users.admin);
  await admin.goto(`/tuan-tra?muc-tieu=${IDS.sites.s1}&o=${encodeURIComponent(ids[0]!)}`);
  const sheet = admin.getByRole("dialog");
  await expect(sheet.getByText("Đúng giờ")).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:32")).toBeVisible();
  await expect(sheet.getByText("10/12/2026 21:50")).toBeVisible();
  await expect(sheet.getByText("Giờ server nhận chênh 18 phút so với giờ thiết bị")).toBeVisible();
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Hàng đợi IndexedDB**

`apps/web/src/lib/client/offline-queue.ts`:
```ts
import type { SubmissionPayload } from "@/lib/domain/submission-schema";
import type { SlotStatus } from "@/lib/domain/types";
import { postSubmission } from "./submission-sender";

export interface QueueItem {
  clientId: string; slotId: string; pointLabel: string; capturedAt: string; payload: SubmissionPayload;
  state: "pending" | "sent" | "rejected"; status?: SlotStatus; error?: string; updatedAt: number;
}

const DB_NAME = "weberp-m";
const STORE = "hang-doi";
const EVENT = "weberp:hang-doi";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "clientId" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

const notify = () => window.dispatchEvent(new Event(EVENT));

export async function putItem(item: QueueItem): Promise<void> {
  await run("readwrite", (s) => s.put(item));
  notify();
}

export async function listItems(): Promise<QueueItem[]> {
  const items = await run<QueueItem[]>("readonly", (s) => s.getAll());
  return items.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
}

export async function pruneSent(maxAgeMs = 24 * 3_600_000): Promise<void> {
  const cutoff = Date.now() - maxAgeMs;
  for (const it of await listItems()) if (it.state === "sent" && it.updatedAt < cutoff) await run("readwrite", (s) => s.delete(it.clientId));
}

let flushing: Promise<void> | null = null;

export function flushQueue(): Promise<void> {
  flushing ??= (async () => {
    try {
      const pending = (await listItems()).filter((i) => i.state === "pending").sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
      for (const item of pending) {
        const r = await postSubmission(item.payload);
        if (r.kind === "network" || (r.kind === "rejected" && r.code === "UNAUTHENTICATED")) break;
        await putItem({ ...item, state: r.kind === "sent" ? "sent" : "rejected", status: r.kind === "sent" ? r.status : undefined, error: r.kind === "rejected" ? r.error : undefined, updatedAt: Date.now() });
      }
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

export function subscribe(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
```

Thay `sendSubmission` trong `submission-sender.ts` (giữ nguyên `postSubmission`, `SendOutcome`):
```ts
export async function sendSubmission(payload: SubmissionPayload, meta: { pointLabel: string }): Promise<SendOutcome> {
  const { putItem } = await import("./offline-queue");   // import động: tránh vòng import offline-queue ↔ submission-sender lúc nạp module
  const queue = () => putItem({ clientId: payload.clientId, slotId: payload.slotId, pointLabel: meta.pointLabel, capturedAt: payload.capturedAt, payload, state: "pending", updatedAt: Date.now() });
  if (!navigator.onLine) { await queue(); return { kind: "queued" }; }
  const r = await postSubmission(payload);
  if (r.kind === "network") { await queue(); return { kind: "queued" }; }
  if (r.kind === "sent") await putItem({ clientId: payload.clientId, slotId: payload.slotId, pointLabel: meta.pointLabel, capturedAt: payload.capturedAt, payload, state: "sent", status: r.status, updatedAt: Date.now() });
  return r;
}
```
Lượt gửi thành công ngay cũng được ghi (trạng thái `sent`) để màn Đồng bộ hiện lịch sử 24 giờ.

- [ ] **Step 4: Hook, banner, màn Đồng bộ**

`apps/web/src/components/mobile/use-queue.ts`:
```ts
"use client";
import { useEffect, useState } from "react";
import { flushQueue, listItems, pruneSent, subscribe, type QueueItem } from "@/lib/client/offline-queue";

export function useQueue() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    let alive = true;
    const load = () => { listItems().then((x) => { if (alive) setItems(x); }).catch(() => undefined); };
    const goOnline = () => { setOnline(true); void flushQueue(); };
    const goOffline = () => setOnline(false);
    setOnline(navigator.onLine);
    void pruneSent().finally(load);
    if (navigator.onLine) void flushQueue();
    const unsubscribe = subscribe(load);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    const timer = setInterval(() => { if (navigator.onLine) void flushQueue(); }, 30_000);
    return () => { alive = false; unsubscribe(); window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); clearInterval(timer); };
  }, []);
  return { items, online, pending: items.filter((i) => i.state === "pending").length };
}
```

`apps/web/src/components/mobile/network-banner.tsx`:
```tsx
"use client";
import Link from "next/link";
import { CloudUpload, WifiOff } from "lucide-react";
import { useQueue } from "./use-queue";

export function NetworkBanner() {
  const { online, pending } = useQueue();
  if (online && pending === 0) return null;
  return (
    <div data-testid="banner-mang" role="status" className={online ? "flex items-center gap-2 bg-status-pending-sync-bg px-4 py-2 text-sm text-status-pending-sync-fg" : "flex items-center gap-2 bg-status-late-bg px-4 py-2 text-sm text-status-late-fg"}>
      {online ? <CloudUpload aria-hidden className="size-4 shrink-0" /> : <WifiOff aria-hidden className="size-4 shrink-0" />}
      <span className="flex-1">{online ? "Đang gửi các lượt chụp đã lưu." : "Mất kết nối. Lượt chụp được lưu trên máy và tự gửi khi có mạng."}</span>
      {pending > 0 && <Link href="/m/dong-bo" className="font-medium underline">{pending} lượt chờ gửi</Link>}
    </div>
  );
}
```

Trong `(app)/layout.tsx`: `import { NetworkBanner } from "@/components/mobile/network-banner";` và chèn `<NetworkBanner />` ngay sau `</header>`.

`apps/web/src/app/m/(app)/dong-bo/queue-list.tsx`:
```tsx
"use client";
import { CircleCheck, CircleX, CloudUpload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META } from "@/components/patterns/status-config";
import { useQueue } from "@/components/mobile/use-queue";
import { flushQueue } from "@/lib/client/offline-queue";
import { formatDateTime } from "@/lib/domain/format";

export function QueueList() {
  const { items, online, pending } = useQueue();
  if (items.length === 0) return <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Không có lượt chụp nào lưu trên máy trong 24 giờ qua.</p>;
  return (
    <div className="space-y-3">
      {pending > 0 && <Button className="h-12 w-full" disabled={!online} onClick={() => void flushQueue()}><CloudUpload aria-hidden className="size-4" />{online ? "Gửi ngay" : "Chờ có mạng để gửi"}</Button>}
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.clientId} data-testid="muc-hang-doi" className="space-y-1 rounded-xl border bg-card p-3">
            <p className="font-medium">{it.pointLabel}</p>
            <p className="text-sm text-muted-foreground">Chụp lúc {formatDateTime(it.capturedAt)}</p>
            {it.state === "pending" && <StatusChip size="sm" tone="pending-sync" icon={CloudUpload} label="Chờ gửi" />}
            {it.state === "sent" && <span className="flex flex-wrap gap-2"><StatusChip size="sm" tone="on-time" icon={CircleCheck} label="Đã gửi" />{it.status && <StatusChip size="sm" status={it.status} />}</span>}
            {it.state === "rejected" && <><StatusChip size="sm" tone="missed" icon={CircleX} label="Bị từ chối" /><p className="text-sm text-destructive">{it.error}</p></>}
          </li>
        ))}
      </ul>
    </div>
  );
}
```
Ghi chú: `SLOT_STATUS_META` không cần nếu `StatusChip` nhận `status` trực tiếp (1a Task 10) – bỏ import nếu lint báo.

`apps/web/src/app/m/(app)/dong-bo/page.tsx`:
```tsx
import { QueueList } from "./queue-list";
export const metadata = { title: "Đồng bộ" };
export default function SyncPage() {
  return (<><h1 className="text-xl font-semibold">Đồng bộ</h1><p className="text-sm text-muted-foreground">Các lượt chụp lưu trên máy này. Lượt chờ gửi tự gửi khi có mạng.</p><QueueList /></>);
}
```
Thêm liên kết "Đồng bộ" vào trang Tài khoản (`/m/tai-khoan`), trên nút Đăng xuất: `<Link href="/m/dong-bo" className="flex h-12 items-center justify-between rounded-xl border bg-card px-4">Hàng đợi đồng bộ<ChevronRight aria-hidden className="size-4" /></Link>`.

- [ ] **Step 5: Trạng thái hàng đợi trên danh sách ô**

Thay toàn bộ `apps/web/src/app/m/(app)/tuan-tra/patrol-list.tsx` (thêm trạng thái `queued` lấy từ hàng đợi và tự refresh khi hàng đợi gửi xong):
```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleDashed, Clock, CloudUpload, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META, type Tone } from "@/components/patterns/status-config";
import { useQueue } from "@/components/mobile/use-queue";
import type { GuardSlot } from "@/lib/data/guard";
import { formatTime } from "@/lib/domain/format";
import { CaptureSheet } from "./capture-sheet";

type ViewSlot = Omit<GuardSlot, "state"> & { state: GuardSlot["state"] | "queued" };

function chip(s: ViewSlot, now: number): { label: string; tone: Tone; icon: typeof Clock } {
  if (s.state === "queued") return { label: "Chờ gửi", tone: "pending-sync", icon: CloudUpload };
  if (s.state === "done" || s.state === "missed") { const m = SLOT_STATUS_META[s.status]; return { label: m.label, tone: m.tone, icon: m.icon }; }
  if (s.state === "upcoming") return { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed };
  return now > Date.parse(s.dueAt) ? { label: "Quá giờ – còn ân hạn", tone: "late", icon: Clock } : { label: "Đang mở", tone: "pending-sync", icon: ScanLine };
}

type Group<T extends { opensAt: string; dueAt: string; state: string }> = { key: string; label: string; rank: number; slots: T[] };

/** Nhóm theo khung giờ: nhóm có ô đang mở/chờ gửi lên đầu, rồi nhóm sắp tới (tăng dần), rồi nhóm đã qua (mới nhất trước) */
function groupSlots<T extends { opensAt: string; dueAt: string; state: string }>(slots: T[]): Group<T>[] {
  const map = new Map<string, Group<T>>();
  for (const s of slots) {
    const key = `${s.opensAt}|${s.dueAt}`;
    const g = map.get(key) ?? { key, label: `${formatTime(s.opensAt)}–${formatTime(s.dueAt)}`, rank: 2, slots: [] };
    g.slots.push(s);
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) g.rank = g.slots.some((s) => s.state === "open" || s.state === "queued") ? 0 : g.slots.some((s) => s.state === "upcoming") ? 1 : 2;
  return groups.sort((a, b) => a.rank - b.rank || (a.rank === 2 ? b.key.localeCompare(a.key) : a.key.localeCompare(b.key)));
}


export function PatrolList({ slots, now, initialCapture }: { slots: GuardSlot[]; now: number; initialCapture?: string }) {
  const router = useRouter();
  const { items } = useQueue();
  const [capturing, setCapturing] = useState<string | null>(() =>
    initialCapture && slots.some((s) => s.slotId === initialCapture && s.state === "open") ? initialCapture : null);
  const openCapture = (slotId: string | null) => {
    setCapturing(slotId);
    const url = new URL(window.location.href);
    if (slotId) url.searchParams.set("chup", slotId); else url.searchParams.delete("chup");
    window.history.replaceState(null, "", url);
  };
  const refreshIfOnline = () => { if (navigator.onLine) router.refresh(); };

  // Hàng đợi gửi xong một mục → tải lại trạng thái ô từ server
  const sentCount = items.filter((i) => i.state === "sent").length;
  const lastSent = useRef(sentCount);
  useEffect(() => {
    if (sentCount > lastSent.current && navigator.onLine) router.refresh();
    lastSent.current = sentCount;
  }, [sentCount, router]);

  const queued = new Set(items.filter((i) => i.state === "pending").map((i) => i.slotId));
  const view: ViewSlot[] = slots.map((s) => (s.state === "open" && queued.has(s.slotId) ? { ...s, state: "queued" } : s));
  const current = slots.find((s) => s.slotId === capturing);   // giữ hộp thoại (kể cả khi đang hiện "Đã lưu trên máy") đến khi bấm Đóng

  return (
    <>
      {view.length === 0 ? (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Mục tiêu chưa có lịch tuần tra trong 12 giờ quanh thời điểm này.</p>
      ) : (
        <div className="space-y-5">
          {groupSlots(view).map((g) => (
            <section key={g.key} className="space-y-2">
              <h2 className="font-mono text-sm font-semibold text-muted-foreground">{g.label}</h2>
              <ul className="space-y-2">
                {g.slots.map((s) => {
                  const c = chip(s, now);
                  return (
                    <li key={s.slotId} data-testid="o-tuan-tra" data-slot-id={s.slotId} data-state={s.state} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
                      <div className="min-w-0"><p className="truncate font-medium">{s.pointName}</p><StatusChip size="sm" tone={c.tone} icon={c.icon} label={c.label} /></div>
                      {s.state === "open" && <Button className="h-12 min-w-24 text-base" onClick={() => openCapture(s.slotId)}>Chụp</Button>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {current && <CaptureSheet slot={current} onClose={() => { openCapture(null); refreshIfOnline(); }} />}
    </>
  );
}
```
- [ ] **Step 6: Chạy E2E → PASS.** `corepack pnpm e2e --project=mobile tests/e2e/m/`

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(app): hàng đợi offline bằng IndexedDB, tự gửi khi có mạng, banner mạng và màn Đồng bộ

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Bỏ sót khi quá ân hạn – kiểm trên app và web

**Files:**
- Test: `apps/web/tests/e2e/m/missed-slot.spec.ts`
- Modify (chỉ khi test lộ lỗi): `apps/web/src/lib/data/guard.ts`, `apps/web/src/app/m/(app)/tuan-tra/patrol-list.tsx`

**Interfaces:**
- Consumes: `guardSlots` (Task 1), API Task 2, lưới web 1b Task 9, `setClock` (1a Task 6).
- Produces: không có API mới.

- [ ] **Step 1: Viết E2E**

`apps/web/tests/e2e/m/missed-slot.spec.ts`:
```ts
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
```

- [ ] **Step 2: Chạy.** `corepack pnpm e2e --project=mobile tests/e2e/m/missed-slot.spec.ts`
Expected: PASS ngay nếu Task 1–4 đúng (trạng thái tính từ đồng hồ server, không lưu sẵn). Nếu fail: dùng superpowers:systematic-debugging, sửa nguyên nhân gốc trong `guard.ts`/`patrol-list.tsx`, chạy lại cả thư mục `tests/e2e/m/`.

- [ ] **Step 3: Commit**

```bash
git add apps/web
git commit -m "test(app): ô quá ân hạn thành bỏ sót trên app và web, API từ chối nộp muộn

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Trang báo cáo ngày cho khách hàng `/r/[token]`

**Files:**
- Create: `apps/web/src/app/r/layout.tsx`, `apps/web/src/app/r/[token]/page.tsx`, `apps/web/src/app/r/[token]/not-found.tsx`
- Test: `apps/web/tests/e2e/client-report.spec.ts`

**Interfaces:**
- Consumes: `resolveAccessToken`, `buildDailyReportData` (1b Task 12); `DailyReportView` (1b Task 12); `COMPANY` (1b Task 6); `getDb`, `getNow`.
- Produces: route công khai `/r/[token]` (không cần đăng nhập, không có điều hướng sang dữ liệu khác); token sai/hết hạn/thu hồi/chưa duyệt → 404 với trang "Link không còn hiệu lực".

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/client-report.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

const guestPage = async (browser: import("@playwright/test").Browser) =>
  (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();

test("quản lý duyệt báo cáo s-02 → tạo link → khách mở không cần đăng nhập: số liệu khớp, có dấu Đã duyệt, không lối sang dữ liệu khác", async ({ page, browser }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-ngay/dr-S02-2026-12-09");
  const compliance = await page.getByTestId("kpi-compliance").innerText();
  const missed = await page.getByTestId("kpi-missed").innerText();
  const cells = await page.locator("[data-slot-id]").count();
  await page.getByRole("button", { name: "Duyệt báo cáo" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Xác nhận duyệt" }).click();
  await page.getByRole("button", { name: "Tạo link gửi KH" }).click();
  await page.getByRole("dialog").getByLabel("Người nhận").selectOption({ index: 1 });
  await page.getByRole("dialog").getByRole("button", { name: "Tạo link" }).click();
  const path = new URL(await page.getByTestId("link-moi").innerText()).pathname;

  const guest = await guestPage(browser);
  const res = await guest.goto(path);
  expect(res!.status()).toBe(200);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Báo cáo hoạt động ngày 09/12/2026");
  await expect(guest.getByText("An Phú Land (demo) · An Phú Riverside (demo)")).toBeVisible();
  await expect(guest.getByText("Link xem báo cáo hiệu lực đến 17/12/2026 21:30")).toBeVisible();
  await expect(guest.getByTestId("kpi-compliance")).toHaveText(compliance);
  await expect(guest.getByTestId("kpi-missed")).toHaveText(missed);
  await expect(guest.locator("[data-slot-id]")).toHaveCount(cells);
  await expect(guest.getByText(/Đã duyệt bởi Quản lý CN Hà Nội lúc 10\/12\/2026 21:30/)).toBeVisible();
  await expect(guest.getByRole("button", { name: "Tải PDF" })).toBeVisible();
  expect(await guest.locator('a[href^="/"]').count()).toBe(0);
  await expect(guest.getByRole("navigation")).toHaveCount(0);
});

test("link mục tiêu A chỉ thấy A; link thu hồi, hết hạn, sai đều 404 'Link không còn hiệu lực'", async ({ page }) => {
  const ok = await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  expect(ok!.status()).toBe(200);
  await expect(page.getByText("An Phú Land (demo) · An Phú Tower (demo)")).toBeVisible();
  await expect(page.getByText("An Phú Riverside (demo)")).toHaveCount(0);
  await expect(page.getByText("Hòa Bình Mart Cầu Giấy (demo)")).toHaveCount(0);

  for (const token of [DEMO_TOKENS.s3Revoked, DEMO_TOKENS.s2Expired, "khong-phai-token-that-1234567890"]) {
    const res = await page.goto(`/r/${token}`);
    expect(res!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Link không còn hiệu lực");
    await expect(page.getByText("Hòa Bình Mart Cầu Giấy (demo)")).toHaveCount(0);
    await expect(page.getByText("An Phú Riverside (demo)")).toHaveCount(0);
  }
});

test("quản lý thu hồi link đang dùng → khách mở lại thấy Link không còn hiệu lực", async ({ page, browser }) => {
  const guest = await guestPage(browser);
  expect((await guest.goto(`/r/${DEMO_TOKENS.s1Yesterday}`))!.status()).toBe(200);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-ngay/dr-S01-2026-12-09");
  await page.locator("#link-gui-kh").getByRole("button", { name: "Thu hồi" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi link" }).click();
  await expect(page.locator("#link-gui-kh").getByText("Đã thu hồi")).toBeVisible();
  const res = await guest.reload();
  expect(res!.status()).toBe(404);
  await expect(guest.getByRole("heading", { level: 1 })).toHaveText("Link không còn hiệu lực");
});
```

- [ ] **Step 2: Chạy, xác nhận fail.** `corepack pnpm e2e --project=desktop tests/e2e/client-report.spec.ts`

- [ ] **Step 3: Cài đặt trang KH**

`apps/web/src/app/r/layout.tsx`:
```tsx
import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return <main id="noi-dung" className="mx-auto max-w-4xl px-4 py-6 print:max-w-none print:p-0">{children}</main>;
}
```
`referrer: "no-referrer"` để đường dẫn chứa token không lọt sang trang khác qua header Referer.

`apps/web/src/app/r/[token]/page.tsx`:
```tsx
import { notFound } from "next/navigation";
import { DailyReportView } from "@/components/reports/daily-report-view";
import { buildDailyReportData, resolveAccessToken } from "@/lib/data/reports";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Báo cáo hoạt động ngày" };

export default async function ClientReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = getDb();
  const now = getNow();
  const access = resolveAccessToken(db, token, now);
  if (!access) notFound();
  const data = buildDailyReportData(db, access.report, now);
  return <DailyReportView data={data} variant="client" linkExpiresAt={access.link.expiresAt} />;
}
```

`apps/web/src/app/r/[token]/not-found.tsx`:
```tsx
import { LinkIcon } from "lucide-react";
import { COMPANY } from "@/lib/domain/company";

export default function LinkInvalid() {
  return (
    <div className="mx-auto max-w-md space-y-3 rounded-xl border bg-card p-8 text-center">
      <LinkIcon aria-hidden className="mx-auto size-8 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Link không còn hiệu lực</h1>
      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {COMPANY.name} qua số {COMPANY.hotline} để nhận link mới.</p>
    </div>
  );
}
```
Kiểm tra `DailyReportView` (1b) với `variant="client"`: `PatrolGrid` dùng `<span role="img">` (không phải link), danh sách sự cố không có link – đúng yêu cầu "không có điều hướng sang dữ liệu khác" (spec 4.3, NFR-5). Nếu E2E thấy `a[href^="/"]`, sửa trong `DailyReportView` để nhánh `client` không render link.

- [ ] **Step 4: Chạy E2E → PASS.** Chạy kèm `tests/e2e/daily-report.spec.ts` (1b) để chắc không vỡ luồng duyệt.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(kh): trang báo cáo ngày cho khách hàng qua link có hạn, link thu hồi/hết hạn trả 404

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Cổng hoàn thành đợt 1 – quét giao diện mọi route, báo cáo kiểm chứng

**Files:**
- Create: `apps/web/tests/e2e/visual-sweep.spec.ts`, `docs/superpowers/reports/2026-12-10-dot-1-kiem-chung.md`
- Modify: `apps/web/.gitignore` (thêm `tests/e2e/__screenshots__/`)

**Interfaces:**
- Consumes: mọi route của 1a/1b/1c; `@axe-core/playwright` (1a); `resetData`, `loginAs`; `seedNow`.
- Produces: ảnh chụp mọi route ở 1440 và 390px, sáng và tối, trong `apps/web/tests/e2e/__screenshots__/` (không commit – dùng để duyệt); báo cáo kiểm chứng đợt 1.

- [ ] **Step 1: Viết spec quét**

`apps/web/tests/e2e/visual-sweep.spec.ts`:
```ts
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const db = seedNow();
const nv = (code: string) => db.employees.find((e) => e.code === code)!.id;
const firstSubmittedSlot = db.submissions.find((s) => s.slotId.includes(":2026-12-09:"))!.slotId;

const ROUTES: { name: string; path: string; user: string | null; status?: number }[] = [
  { name: "dang-nhap", path: "/dang-nhap", user: null },
  { name: "khong-co-quyen", path: "/khong-co-quyen", user: IDS.users.commanderS1 },
  { name: "tong-quan", path: "/tong-quan", user: IDS.users.admin },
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
  { name: "m-dang-nhap", path: "/m/dang-nhap", user: null },
  { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
  { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
  { name: "m-dong-bo", path: "/m/dong-bo", user: IDS.users.guardS1 },
  { name: "m-lich-ca", path: "/m/lich-ca", user: IDS.users.guardS1 },
  { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
  { name: "m-tai-khoan", path: "/m/tai-khoan", user: IDS.users.guardS1 },
  { name: "kh-bao-cao", path: `/r/${DEMO_TOKENS.s1Yesterday}`, user: null },
  { name: "kh-het-hieu-luc", path: `/r/${DEMO_TOKENS.s3Revoked}`, user: null, status: 404 },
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
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    for (const theme of THEMES) {
      await page.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        const res = await page.goto(r.path);
        expect(res!.status(), r.path).toBe(r.status ?? 200);
        await page.waitForLoadState("networkidle");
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
```
Thêm vào `apps/web/.gitignore`: `tests/e2e/__screenshots__/`.

- [ ] **Step 2: Chạy quét, sửa đến khi sạch**

Run: `corepack pnpm e2e --project=desktop tests/e2e/visual-sweep.spec.ts`
Với mỗi lỗi axe/cuộn ngang/console: sửa ở component gây lỗi (không tắt rule, không thêm ngoại lệ trong test). Mở ảnh trong `apps/web/tests/e2e/__screenshots__/` và tự kiểm: vàng đồng chỉ ở vạch mục đang chọn sidebar; chip trạng thái có icon + chữ; chữ không tràn; nút chính app ở vùng ngón cái; trang KH in được (chạy thêm `page.emulateMedia({ media: "print" })` cho `kh-bao-cao` nếu cần đối chiếu).

- [ ] **Step 3: Cổng đầy đủ**

```bash
cd apps/web && corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build && corepack pnpm e2e
```
Expected: lint/typecheck sạch; mọi unit/component test pass; build thành công; mọi E2E của cả hai project `desktop` và `mobile` pass. Ghi lại số test chạy/đạt của từng lệnh (lấy từ output, không ước lượng).

- [ ] **Step 4: Viết báo cáo kiểm chứng**

`docs/superpowers/reports/2026-12-10-dot-1-kiem-chung.md` gồm các mục, điền bằng số liệu thật từ Step 2–3:
1. **Phạm vi đã làm** – 17 màn đợt 1 (spec mục 7), mỗi màn: route, trạng thái (xong/chưa), test E2E bao phủ.
2. **Kết quả kiểm thử** – lệnh đã chạy, số test chạy/đạt/bỏ qua cho unit, component, E2E desktop, E2E mobile, quét giao diện; commit SHA lúc chạy.
3. **Đối chiếu kịch bản spec 8.2** – bảng 19 dòng: kịch bản → file test → kết quả.
4. **Lệch so với spec/plan** – từng mục kèm lý do (ví dụ: 404 thay 410; sổ lao động xuất CSV thay xlsx; PDF qua hộp thoại in của trình duyệt chờ câu B3; ảnh lưu data URL trong bộ nhớ thay kho tệp).
5. **Ngoài phạm vi, để đợt sau** – upload tệp, gửi email, điều động, sửa quan hệ gia đình sau khi tạo, vào/ra ca, học tập, báo cáo tuần, service worker.
6. **Rủi ro và việc chờ người khác** – ERD bổ sung (spec 6.11) chờ dev duyệt; pháp chế xác nhận NĐ 145/2020 và câu B3–B5; camera/offline mới kiểm ở mức trình duyệt, app thật cần test riêng.

Không ghi "hoàn thành" cho mục nào chưa có test pass tương ứng.

- [ ] **Step 5: Commit**

```bash
git add apps/web docs/superpowers
git commit -m "test: quét giao diện mọi route (axe, cuộn ngang, lỗi console), báo cáo kiểm chứng đợt 1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Báo cáo cho người dùng**

Báo: commit SHA cuối, số test từng loại đã chạy/đạt, đường dẫn báo cáo kiểm chứng, các lệch và rủi ro. Không merge `main`, không mở PR khi chưa được yêu cầu; đề xuất bước tiếp theo (review nhánh `feat/ui-design-system`, demo với khách).
