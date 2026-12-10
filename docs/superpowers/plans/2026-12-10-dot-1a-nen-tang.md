# Đợt 1a – Nền tảng web (scaffold, token, domain, dữ liệu giả, shell, pattern) – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng `apps/web` (Next.js) với design token A+C, logic nghiệp vụ thuần có unit test, kho dữ liệu giả ghi được, đăng nhập giả theo vai trò, app shell và các pattern dùng chung — nền cho đợt 1b, 1c.

**Architecture:** pnpm workspace, một app `apps/web` (Next.js App Router). Logic nghiệp vụ thuần ở `src/lib/domain` (không phụ thuộc React). Dữ liệu giả sinh có seed cố định, lưu trong kho bộ nhớ phía server (`src/lib/mock`), truy cập qua lớp `src/lib/data` (server-only) — ranh giới sẽ thay bằng API thật. UI dùng shadcn/ui (copy vào repo) + pattern riêng ở `src/components/patterns`.

**Tech Stack:** Node 22 · pnpm 10.34.9 · Next.js 16.5.1 · React 19.3.1 · TypeScript 5.9.3 · Tailwind CSS 4.3.5 · shadcn CLI 4.24.1 · @tanstack/react-table 8.21.3 · nuqs 2.10.3 · react-hook-form 7.93.0 · zod 4.6.7 · @hookform/resolvers 7.0.13 · date-fns 4.4.0 · lucide-react 1.89.0 · Vitest 5.1.2 · @testing-library/react 16.3.3 · jsdom 31.0.1 · @playwright/test 1.65.2 · @axe-core/playwright 4.14.1.

**Spec:** [docs/superpowers/specs/2026-12-10-ui-design-system-design.md](../specs/2026-12-10-ui-design-system-design.md) (đọc mục 2–6, 8). Plan tiếp theo: [1b](2026-12-10-dot-1b-web-quan-tri.md), [1c](2026-12-10-dot-1c-app-bao-ve-va-trang-kh.md).

## Global Constraints

- Ngôn ngữ giao diện: **tiếng Việt**; nút bắt đầu bằng động từ; không dùng "Vui lòng"; lỗi nói rõ chuyện gì xảy ra và cần làm gì.
- **Chỉ dữ liệu giả** (NFR-9). CCCD giả có dạng `999` + 9 chữ số. Tên KH/mục tiêu có hậu tố "(demo)".
- Múi giờ nghiệp vụ cố định **Asia/Ho_Chi_Minh (+07:00)**; ngày `dd/MM/yyyy`, giờ 24h, tiền `1.250.000 ₫`.
- Trạng thái luôn có **icon + nhãn**, không chỉ màu. Vàng đồng (`--brass`) **không** dùng cho trạng thái.
- Form **một cột** (chỉ ghép 2–3 trường ngắn cùng cụm trên một dòng).
- Quyền được kiểm trong lớp `src/lib/data` (server), menu chỉ ẩn để tiện; tab nhạy cảm **không render** khi thiếu quyền (IA-9).
- Endpoint `/api/test/*` chỉ hoạt động khi `E2E=1`, ngược lại trả 404.
- Không copy code từ nguồn AGPL/GPL/thương mại. Component shadcn (MIT) sinh bằng CLI.
- Route tiếng Việt không dấu: `/dang-nhap`, `/tong-quan`, `/nhan-su`, `/tuan-tra`, `/muc-tieu`, `/bao-cao-ngay`, `/m`, `/r/[token]`.
- Commit theo Conventional Commits trên nhánh `feat/ui-design-system`, mỗi commit kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không merge vào `main`.
- Mạng trong sandbox: lệnh cài gói cần cho phép `registry.npmjs.org`; `shadcn add` cần `ui.shadcn.com`; cài trình duyệt Playwright cần `cdn.playwright.dev` và `playwright.download.prss.microsoft.com`. Cache npm của máy có file thuộc root → dùng `npm_config_cache=$TMPDIR/npm-cache` khi gọi `npx`/`pnpm dlx`.

## Cấu trúc file (sau đợt 1a)

```
package.json                     # workspace root, scripts uỷ quyền cho apps/web
pnpm-workspace.yaml
apps/web/
  package.json  next.config.ts  tsconfig.json  postcss.config.mjs  eslint.config.mjs
  components.json  vitest.config.ts  playwright.config.ts
  src/app/
    layout.tsx  globals.css  page.tsx
    dang-nhap/page.tsx  khong-co-quyen/page.tsx
    (admin)/layout.tsx  (admin)/tong-quan/page.tsx  (admin)/[...dang-xay-dung]/page.tsx
    api/test/reset/route.ts  api/test/clock/route.ts
  src/components/ui/*            # shadcn (CLI)
  src/components/shell/          # app-sidebar, topbar, scope-switcher, command-menu, theme-toggle, role-switcher, nav-config
  src/components/patterns/       # status-chip, data-table/*, record-layout, form-section, field, sticky-save-bar,
                                 # activity-timeline, empty-state, error-state, confirm-dialog, page-header
  src/lib/color/contrast.ts
  src/lib/domain/                # types, format, time, employee, patrol, permissions
  src/lib/mock/                  # prng, names, fixtures, seed, store
  src/lib/data/                  # session, audit, scope, employees (khung)
  src/lib/utils.ts               # cn() – do shadcn tạo
  tests/unit/  tests/component/  tests/e2e/
```

---

### Task 1: Scaffold workspace, Next.js app và bộ công cụ test

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`
- Create: `apps/web/package.json`, `apps/web/next.config.ts`, `apps/web/tsconfig.json`, `apps/web/postcss.config.mjs`, `apps/web/eslint.config.mjs`, `apps/web/vitest.config.ts`, `apps/web/playwright.config.ts`, `apps/web/next-env.d.ts` (Next tự tạo khi build)
- Create: `apps/web/src/app/layout.tsx`, `apps/web/src/app/page.tsx`, `apps/web/src/app/globals.css` (tạm)
- Create: `apps/web/tests/unit/harness.test.ts`, `apps/web/tests/e2e/smoke.spec.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces: scripts `pnpm dev|build|start|lint|typecheck|test|e2e` (chạy từ root hoặc `apps/web`); alias import `@/*` → `apps/web/src/*` dùng được trong app, Vitest và Playwright.

- [ ] **Step 1: Tạo file workspace root**

`package.json`:
```json
{
  "name": "weberp",
  "private": true,
  "packageManager": "pnpm@10.34.9",
  "scripts": {
    "dev": "pnpm --filter web dev",
    "build": "pnpm --filter web build",
    "start": "pnpm --filter web start",
    "lint": "pnpm --filter web lint",
    "typecheck": "pnpm --filter web typecheck",
    "test": "pnpm --filter web test",
    "e2e": "pnpm --filter web e2e"
  }
}
```

`pnpm-workspace.yaml`:
```yaml
packages:
  - apps/*
onlyBuiltDependencies:
  - sharp
  - esbuild
  - "@tailwindcss/oxide"
  - unrs-resolver
```

Thêm vào cuối `.gitignore`:
```
node_modules/
.next/
apps/web/test-results/
apps/web/playwright-report/
apps/web/tests/e2e/__screenshots__/*-actual*
*.tsbuildinfo
```

- [ ] **Step 2: Tạo `apps/web/package.json`**

```json
{
  "name": "web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev -p 3000",
    "build": "next build",
    "start": "next start -p 3000",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "e2e": "playwright test"
  },
  "dependencies": {
    "next": "16.5.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "@tanstack/react-table": "8.21.3",
    "nuqs": "2.10.3",
    "react-hook-form": "7.93.0",
    "zod": "4.6.7",
    "@hookform/resolvers": "7.0.13",
    "date-fns": "4.4.0",
    "lucide-react": "1.89.0",
    "next-themes": "0.4.6",
    "server-only": "0.0.1",
    "@fontsource/be-vietnam-pro": "5.2.6",
    "@fontsource/jetbrains-mono": "5.2.6"
  },
  "devDependencies": {
    "typescript": "5.9.3",
    "@types/node": "22.15.30",
    "@types/react": "19.2.2",
    "@types/react-dom": "19.2.2",
    "tailwindcss": "4.3.5",
    "@tailwindcss/postcss": "4.3.5",
    "tw-animate-css": "1.4.0",
    "eslint": "9.39.1",
    "eslint-config-next": "16.5.1",
    "vitest": "5.1.2",
    "@vitejs/plugin-react": "6.3.1",
    "jsdom": "31.0.1",
    "@testing-library/react": "16.3.3",
    "@testing-library/user-event": "14.6.1",
    "@testing-library/jest-dom": "6.9.1",
    "@playwright/test": "1.65.2",
    "@axe-core/playwright": "4.14.1"
  }
}
```

Các phiên bản `next-themes`, `@fontsource/*`, `@types/*`, `eslint`, `@testing-library/user-event|jest-dom` chưa tra ở bước chuẩn bị. Chạy để chốt và sửa lại số trong file nếu khác:
```bash
export npm_config_cache=$TMPDIR/npm-cache
for p in next-themes @fontsource/be-vietnam-pro @fontsource/jetbrains-mono @types/node@22 @types/react @types/react-dom eslint@9 @testing-library/user-event @testing-library/jest-dom server-only; do printf "%s " $p; npm view $p version | tail -1; done
```
Dùng **ESLint 9** (không phải 10) vì `eslint-config-next` 16 khai báo peer `eslint ^9` — kiểm bằng `npm view eslint-config-next@16.5.1 peerDependencies`; nếu peer đã cho phép 10 thì giữ 9 vẫn được.

- [ ] **Step 3: Tạo config Next, TypeScript, PostCSS, ESLint**

`apps/web/next.config.ts`:
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Ảnh tuần tra gửi dạng data URL qua server action / route handler
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
```

`apps/web/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "es2023"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "types": ["vitest/globals", "@testing-library/jest-dom"],
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```
Nếu `next build` tự sửa `jsx` thành `preserve` thì chấp nhận thay đổi của Next.

`apps/web/postcss.config.mjs`:
```js
export default { plugins: { "@tailwindcss/postcss": {} } };
```

`apps/web/eslint.config.mjs`:
```js
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "next-env.d.ts", "test-results/**", "playwright-report/**", "src/components/ui/**"]),
]);
```

- [ ] **Step 4: Tạo layout và trang chủ tạm**

`apps/web/src/app/globals.css` (tạm, Task 2 thay toàn bộ):
```css
@import "tailwindcss";
```

`apps/web/src/app/layout.tsx`:
```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WebERP Bảo vệ", template: "%s · WebERP Bảo vệ" },
  description: "Hệ thống quản lý công ty dịch vụ bảo vệ (bản demo, dữ liệu giả)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
```

`apps/web/src/app/page.tsx` (tạm, Task 9 đổi thành redirect):
```tsx
export default function Home() {
  return <main><h1>WebERP Bảo vệ</h1></main>;
}
```

- [ ] **Step 5: Tạo config Vitest và Playwright**

`apps/web/vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    globals: true,
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/component/**/*.test.tsx"],
    setupFiles: ["tests/setup.ts"],
  },
});
```
Component test khai báo môi trường jsdom bằng dòng đầu file `// @vitest-environment jsdom`.

`apps/web/tests/setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

`apps/web/playwright.config.ts`:
```ts
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  // Kho dữ liệu giả dùng chung trong một tiến trình server → chạy tuần tự
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /m\/.*\.spec\.ts/ },
    {
      name: "mobile",
      testMatch: /m\/.*\.spec\.ts/,
      use: {
        ...devices["Pixel 7"],
        permissions: ["camera"],
        launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
      },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm exec next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { E2E: "1" },
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
```

- [ ] **Step 6: Viết test harness (đang fail vì chưa cài gói)**

`apps/web/tests/unit/harness.test.ts`:
```ts
import { describe, expect, it } from "vitest";

describe("harness", () => {
  it("chạy được TypeScript và alias @", async () => {
    const mod = await import("@/app/page");
    expect(typeof mod.default).toBe("function");
  });
});
```

`apps/web/tests/e2e/smoke.spec.ts`:
```ts
import { expect, test } from "@playwright/test";

test("trang chủ trả về tiêu đề WebERP", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(/WebERP Bảo vệ/);
});
```

- [ ] **Step 7: Cài gói và trình duyệt**

```bash
cd apps/web && corepack pnpm install
corepack pnpm exec playwright install chromium
```
Expected: cài xong không lỗi peer nghiêm trọng; `node_modules/.bin/next` tồn tại. (Sandbox: cho phép `registry.npmjs.org`, `cdn.playwright.dev`, `playwright.download.prss.microsoft.com`.)

- [ ] **Step 8: Chạy toàn bộ cổng kiểm tra**

```bash
corepack pnpm typecheck && corepack pnpm lint && corepack pnpm test && corepack pnpm e2e --project=desktop
```
Expected: typecheck/lint sạch; Vitest `1 passed`; Playwright `1 passed`.

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-workspace.yaml pnpm-lock.yaml .gitignore apps/web
git commit -m "chore(web): scaffold Next.js app, Vitest và Playwright

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Design token A+C, font, shadcn và kiểm tra tương phản tự động

**Files:**
- Create: `apps/web/src/lib/color/contrast.ts`
- Create: `apps/web/tests/unit/contrast.test.ts`, `apps/web/tests/unit/contrast-tokens.test.ts`
- Create: `apps/web/components.json`
- Modify: `apps/web/src/app/globals.css` (thay toàn bộ), `apps/web/src/app/layout.tsx`
- Create (CLI): `apps/web/src/components/ui/*`, `apps/web/src/lib/utils.ts`

**Interfaces:**
- Produces: `parseOklch(value: string): { l: number; c: number; h: number } | null`; `oklchToLinearRgb(o): [number, number, number]`; `relativeLuminance(o): number`; `contrastRatio(a: string, b: string): number`; `parseCssVariables(css: string, selector: ":root" | ".dark"): Record<string, string>`.
- Produces token CSS (dùng trong Tailwind class): `bg-background text-foreground bg-card bg-muted text-muted-foreground bg-primary text-primary-foreground bg-accent border-border ring-ring bg-sidebar …` + `bg-brass text-brass-foreground` + cho mỗi trạng thái `s ∈ {on-time, late, missed, unsafe, upcoming, pending-sync}`: `bg-status-{s}` (ô đặc), `text-status-{s}-on` (icon trên ô đặc), `bg-status-{s}-bg` (nền chip), `text-status-{s}-fg` (chữ chip). Font: `font-sans` (Be Vietnam Pro), `font-mono` (JetBrains Mono).
- Produces shadcn components: `button badge card input label textarea select checkbox switch tabs table sheet dialog alert-dialog dropdown-menu popover command separator skeleton tooltip avatar sidebar sonner breadcrumb scroll-area radio-group` tại `@/components/ui/<name>`.

- [ ] **Step 1: Viết test thư viện tương phản (fail)**

`apps/web/tests/unit/contrast.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { contrastRatio, parseCssVariables, parseOklch, relativeLuminance } from "@/lib/color/contrast";

describe("parseOklch", () => {
  it("đọc oklch(L C H)", () => {
    expect(parseOklch("oklch(0.38 0.07 165)")).toEqual({ l: 0.38, c: 0.07, h: 165 });
  });
  it("đọc L dạng phần trăm", () => {
    expect(parseOklch("oklch(50% 0 0)")).toEqual({ l: 0.5, c: 0, h: 0 });
  });
  it("trả null với giá trị không phải oklch", () => {
    expect(parseOklch("#ffffff")).toBeNull();
  });
});

describe("contrastRatio", () => {
  it("trắng – đen = 21", () => {
    expect(contrastRatio("oklch(1 0 0)", "oklch(0 0 0)")).toBeCloseTo(21, 0);
  });
  it("đối xứng", () => {
    const a = "oklch(0.38 0.07 165)";
    const b = "oklch(0.985 0.002 75)";
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 6);
  });
  it("độ chói của trắng ≈ 1", () => {
    expect(relativeLuminance(parseOklch("oklch(1 0 0)")!)).toBeCloseTo(1, 3);
  });
});

describe("parseCssVariables", () => {
  it("tách biến trong :root và .dark", () => {
    const css = `:root { --a: oklch(1 0 0); --b: 1rem; }\n.dark { --a: oklch(0 0 0); }`;
    expect(parseCssVariables(css, ":root")).toEqual({ a: "oklch(1 0 0)", b: "1rem" });
    expect(parseCssVariables(css, ".dark")).toEqual({ a: "oklch(0 0 0)" });
  });
});
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `corepack pnpm test tests/unit/contrast.test.ts`
Expected: FAIL – `Cannot find module '@/lib/color/contrast'`.

- [ ] **Step 3: Cài đặt `contrast.ts`**

`apps/web/src/lib/color/contrast.ts`:
```ts
export interface Oklch { l: number; c: number; h: number }

export function parseOklch(value: string): Oklch | null {
  const m = value.trim().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/);
  if (!m) return null;
  const l = Number(m[1]) / (m[2] === "%" ? 100 : 1);
  return { l, c: Number(m[3]), h: Number(m[4]) };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** OKLCH → sRGB tuyến tính (Björn Ottosson), đã kẹp vào [0,1]. */
export function oklchToLinearRgb({ l, c, h }: Oklch): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const [L, M, S] = [l_ ** 3, m_ ** 3, s_ ** 3];
  return [
    clamp01(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    clamp01(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    clamp01(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ];
}

export function relativeLuminance(o: Oklch): number {
  const [r, g, b] = oklchToLinearRgb(o);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const oa = parseOklch(a);
  const ob = parseOklch(b);
  if (!oa || !ob) throw new Error(`Không đọc được màu: ${a} / ${b}`);
  const [hi, lo] = [relativeLuminance(oa), relativeLuminance(ob)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

export function parseCssVariables(css: string, selector: ":root" | ".dark"): Record<string, string> {
  const escaped = selector.replace(".", "\\.");
  const block = css.match(new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[2] ?? "";
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `corepack pnpm test tests/unit/contrast.test.ts` → Expected: PASS (7 tests).

- [ ] **Step 5: Khởi tạo shadcn**

Tạo `apps/web/components.json`:
```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": { "config": "", "css": "src/app/globals.css", "baseColor": "stone", "cssVariables": true, "prefix": "" },
  "iconLibrary": "lucide",
  "aliases": { "components": "@/components", "utils": "@/lib/utils", "ui": "@/components/ui", "lib": "@/lib", "hooks": "@/hooks" }
}
```
Rồi thêm component:
```bash
cd apps/web && export npm_config_cache=$TMPDIR/npm-cache
corepack pnpm dlx shadcn@4.24.1 add button badge card input label textarea select checkbox switch tabs table sheet dialog alert-dialog dropdown-menu popover command separator skeleton tooltip avatar sidebar sonner breadcrumb scroll-area radio-group -y
```
Nếu CLI báo `style` không hợp lệ, chạy `corepack pnpm dlx shadcn@4.24.1 init --help`, chọn style mặc định **dùng Radix** của CLI, ghi tên style đã chọn vào message commit. CLI sẽ ghi biến CSS vào `globals.css` — Step 6 thay toàn bộ file nên không cần giữ.

- [ ] **Step 6: Thay `globals.css` bằng token A+C**

`apps/web/src/app/globals.css`:
```css
@import "tailwindcss";
@import "tw-animate-css";
@import "@fontsource/be-vietnam-pro/vietnamese-400.css";
@import "@fontsource/be-vietnam-pro/vietnamese-500.css";
@import "@fontsource/be-vietnam-pro/vietnamese-600.css";
@import "@fontsource/be-vietnam-pro/latin-400.css";
@import "@fontsource/be-vietnam-pro/latin-500.css";
@import "@fontsource/be-vietnam-pro/latin-600.css";
@import "@fontsource/jetbrains-mono/latin-400.css";

@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.5rem;
  --background: oklch(0.985 0.002 75);
  --foreground: oklch(0.216 0.006 56);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.216 0.006 56);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.216 0.006 56);
  --primary: oklch(0.38 0.07 165);
  --primary-foreground: oklch(0.985 0.01 160);
  --secondary: oklch(0.955 0.004 75);
  --secondary-foreground: oklch(0.268 0.007 34);
  --muted: oklch(0.955 0.004 75);
  --muted-foreground: oklch(0.47 0.01 60);
  --accent: oklch(0.94 0.02 165);
  --accent-foreground: oklch(0.3 0.06 165);
  --destructive: oklch(0.5 0.19 27);
  --destructive-foreground: oklch(0.985 0.01 27);
  --border: oklch(0.912 0.006 70);
  --input: oklch(0.88 0.006 70);
  --ring: oklch(0.45 0.08 165);
  --brass: oklch(0.72 0.12 80);
  --brass-foreground: oklch(0.25 0.05 70);
  --chart-1: oklch(0.45 0.08 165);
  --chart-2: oklch(0.6 0.13 245);
  --chart-3: oklch(0.72 0.12 80);
  --chart-4: oklch(0.58 0.2 27);
  --chart-5: oklch(0.55 0.02 60);
  --sidebar: oklch(0.29 0.05 165);
  --sidebar-foreground: oklch(0.93 0.015 160);
  --sidebar-primary: oklch(0.72 0.12 80);
  --sidebar-primary-foreground: oklch(0.25 0.05 70);
  --sidebar-accent: oklch(0.35 0.055 165);
  --sidebar-accent-foreground: oklch(0.98 0.01 160);
  --sidebar-border: oklch(0.36 0.04 165);
  --sidebar-ring: oklch(0.72 0.12 80);
  --sidebar-muted: oklch(0.8 0.03 160);

  --status-on-time: oklch(0.58 0.15 152);
  --status-on-time-on: oklch(0.99 0.01 152);
  --status-on-time-bg: oklch(0.95 0.04 152);
  --status-on-time-fg: oklch(0.38 0.1 152);
  --status-late: oklch(0.78 0.15 75);
  --status-late-on: oklch(0.3 0.07 60);
  --status-late-bg: oklch(0.96 0.05 85);
  --status-late-fg: oklch(0.45 0.1 65);
  --status-missed: oklch(0.56 0.2 27);
  --status-missed-on: oklch(0.99 0.01 27);
  --status-missed-bg: oklch(0.95 0.03 27);
  --status-missed-fg: oklch(0.45 0.17 27);
  --status-unsafe: oklch(0.4 0.15 20);
  --status-unsafe-on: oklch(0.99 0.01 20);
  --status-unsafe-bg: oklch(0.93 0.04 20);
  --status-unsafe-fg: oklch(0.36 0.13 20);
  --status-upcoming: oklch(0.97 0.003 75);
  --status-upcoming-on: oklch(0.45 0.01 60);
  --status-upcoming-bg: oklch(0.96 0.003 75);
  --status-upcoming-fg: oklch(0.45 0.01 60);
  --status-pending-sync: oklch(0.55 0.13 245);
  --status-pending-sync-on: oklch(0.99 0.01 245);
  --status-pending-sync-bg: oklch(0.95 0.03 245);
  --status-pending-sync-fg: oklch(0.42 0.12 250);
}

.dark {
  --background: oklch(0.17 0.006 60);
  --foreground: oklch(0.95 0.005 75);
  --card: oklch(0.21 0.006 60);
  --card-foreground: oklch(0.95 0.005 75);
  --popover: oklch(0.23 0.006 60);
  --popover-foreground: oklch(0.95 0.005 75);
  --primary: oklch(0.72 0.1 165);
  --primary-foreground: oklch(0.17 0.03 165);
  --secondary: oklch(0.26 0.006 60);
  --secondary-foreground: oklch(0.95 0.005 75);
  --muted: oklch(0.26 0.006 60);
  --muted-foreground: oklch(0.74 0.01 70);
  --accent: oklch(0.29 0.03 165);
  --accent-foreground: oklch(0.93 0.03 160);
  --destructive: oklch(0.68 0.18 25);
  --destructive-foreground: oklch(0.17 0.03 25);
  --border: oklch(0.31 0.006 60);
  --input: oklch(0.35 0.006 60);
  --ring: oklch(0.72 0.1 165);
  --brass: oklch(0.78 0.12 80);
  --brass-foreground: oklch(0.22 0.05 70);
  --sidebar: oklch(0.2 0.03 165);
  --sidebar-foreground: oklch(0.92 0.015 160);
  --sidebar-primary: oklch(0.78 0.12 80);
  --sidebar-primary-foreground: oklch(0.22 0.05 70);
  --sidebar-accent: oklch(0.27 0.04 165);
  --sidebar-accent-foreground: oklch(0.98 0.01 160);
  --sidebar-border: oklch(0.28 0.03 165);
  --sidebar-ring: oklch(0.78 0.12 80);
  --sidebar-muted: oklch(0.76 0.03 160);

  --status-on-time: oklch(0.7 0.16 152);
  --status-on-time-on: oklch(0.2 0.05 152);
  --status-on-time-bg: oklch(0.28 0.05 152);
  --status-on-time-fg: oklch(0.86 0.1 152);
  --status-late: oklch(0.8 0.15 75);
  --status-late-on: oklch(0.25 0.06 60);
  --status-late-bg: oklch(0.3 0.05 75);
  --status-late-fg: oklch(0.88 0.1 80);
  --status-missed: oklch(0.66 0.2 27);
  --status-missed-on: oklch(0.18 0.04 27);
  --status-missed-bg: oklch(0.3 0.06 27);
  --status-missed-fg: oklch(0.86 0.08 27);
  --status-unsafe: oklch(0.55 0.17 20);
  --status-unsafe-on: oklch(0.98 0.01 20);
  --status-unsafe-bg: oklch(0.28 0.07 20);
  --status-unsafe-fg: oklch(0.85 0.09 20);
  --status-upcoming: oklch(0.24 0.006 60);
  --status-upcoming-on: oklch(0.74 0.01 70);
  --status-upcoming-bg: oklch(0.24 0.006 60);
  --status-upcoming-fg: oklch(0.74 0.01 70);
  --status-pending-sync: oklch(0.68 0.13 245);
  --status-pending-sync-on: oklch(0.18 0.04 245);
  --status-pending-sync-bg: oklch(0.28 0.05 245);
  --status-pending-sync-fg: oklch(0.86 0.07 245);
}

@theme inline {
  --font-sans: "Be Vietnam Pro", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-brass: var(--brass);
  --color-brass-foreground: var(--brass-foreground);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-sidebar-muted: var(--sidebar-muted);
  --color-status-on-time: var(--status-on-time);
  --color-status-on-time-on: var(--status-on-time-on);
  --color-status-on-time-bg: var(--status-on-time-bg);
  --color-status-on-time-fg: var(--status-on-time-fg);
  --color-status-late: var(--status-late);
  --color-status-late-on: var(--status-late-on);
  --color-status-late-bg: var(--status-late-bg);
  --color-status-late-fg: var(--status-late-fg);
  --color-status-missed: var(--status-missed);
  --color-status-missed-on: var(--status-missed-on);
  --color-status-missed-bg: var(--status-missed-bg);
  --color-status-missed-fg: var(--status-missed-fg);
  --color-status-unsafe: var(--status-unsafe);
  --color-status-unsafe-on: var(--status-unsafe-on);
  --color-status-unsafe-bg: var(--status-unsafe-bg);
  --color-status-unsafe-fg: var(--status-unsafe-fg);
  --color-status-upcoming: var(--status-upcoming);
  --color-status-upcoming-on: var(--status-upcoming-on);
  --color-status-upcoming-bg: var(--status-upcoming-bg);
  --color-status-upcoming-fg: var(--status-upcoming-fg);
  --color-status-pending-sync: var(--status-pending-sync);
  --color-status-pending-sync-on: var(--status-pending-sync-on);
  --color-status-pending-sync-bg: var(--status-pending-sync-bg);
  --color-status-pending-sync-fg: var(--status-pending-sync-fg);
}

@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground font-sans antialiased; font-feature-settings: "tnum" 0; }
  .tabular { font-variant-numeric: tabular-nums; }
  .hatch { background-image: repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklch, currentColor 22%, transparent) 4px 6px); }
}

@media print {
  .no-print { display: none !important; }
  body { background: white; }
}
```

- [ ] **Step 7: Viết test tương phản token (fail nếu cặp nào dưới ngưỡng)**

`apps/web/tests/unit/contrast-tokens.test.ts`:
```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseCssVariables } from "@/lib/color/contrast";

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/app/globals.css"), "utf8");
const STATUSES = ["on-time", "late", "missed", "unsafe", "upcoming", "pending-sync"] as const;

/** [chữ/icon, nền, ngưỡng] – chữ thường 4.5, icon/chữ lớn 3 (spec 8.4) */
const PAIRS: [string, string, number][] = [
  ["foreground", "background", 4.5],
  ["card-foreground", "card", 4.5],
  ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5],
  ["muted-foreground", "muted", 4.5],
  ["primary-foreground", "primary", 4.5],
  ["primary", "background", 4.5],
  ["secondary-foreground", "secondary", 4.5],
  ["accent-foreground", "accent", 4.5],
  ["destructive", "background", 4.5],
  ["destructive-foreground", "destructive", 4.5],
  ["brass-foreground", "brass", 4.5],
  ["sidebar-foreground", "sidebar", 4.5],
  ["sidebar-muted", "sidebar", 4.5],
  ["sidebar-accent-foreground", "sidebar-accent", 4.5],
  ["sidebar-primary-foreground", "sidebar-primary", 4.5],
  ...STATUSES.flatMap((s): [string, string, number][] => [
    [`status-${s}-fg`, `status-${s}-bg`, 4.5],
    [`status-${s}-on`, `status-${s}`, 3],
  ]),
];

for (const mode of [":root", ".dark"] as const) {
  describe(`tương phản token ${mode}`, () => {
    const light = parseCssVariables(css, ":root");
    const vars = { ...light, ...parseCssVariables(css, mode) };
    it.each(PAIRS)("%s trên %s ≥ %s", (fg, bg, min) => {
      const a = vars[fg];
      const b = vars[bg];
      expect(a, `thiếu --${fg}`).toBeDefined();
      expect(b, `thiếu --${bg}`).toBeDefined();
      expect(contrastRatio(a!, b!)).toBeGreaterThanOrEqual(min);
    });
  });
}
```

- [ ] **Step 8: Chạy test; chỉnh token cho đến khi qua**

Run: `corepack pnpm test tests/unit/contrast-tokens.test.ts`
Expected cuối cùng: PASS toàn bộ (2 × 28 cặp). Nếu cặp nào fail: **chỉ chỉnh thành phần L** (độ sáng) của token chữ/icon trong cặp đó (giảm L ở chế độ sáng, tăng L ở chế độ tối) theo bước 0.02 cho tới khi đạt; không đổi C, H để giữ đúng sắc thái. Ghi các giá trị đã chỉnh vào message commit.

- [ ] **Step 9: Gắn font và Toaster vào layout**

Sửa `apps/web/src/app/layout.tsx`:
```tsx
import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "WebERP Bảo vệ", template: "%s · WebERP Bảo vệ" },
  description: "Hệ thống quản lý công ty dịch vụ bảo vệ (bản demo, dữ liệu giả)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <NuqsAdapter>{children}</NuqsAdapter>
          <Toaster position="bottom-right" richColors closeButton />
        </ThemeProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 10: Chạy toàn bộ cổng**

Run: `corepack pnpm typecheck && corepack pnpm lint && corepack pnpm test && corepack pnpm build`
Expected: tất cả sạch; build thành công.

- [ ] **Step 11: Commit**

```bash
git add apps/web
git commit -m "feat(web): design token A+C, font Be Vietnam Pro, shadcn và kiểm tra tương phản

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Domain – kiểu dữ liệu, định dạng, thời gian, hồ sơ nhân sự

**Files:**
- Create: `apps/web/src/lib/domain/types.ts`, `format.ts`, `time.ts`, `employee.ts`
- Test: `apps/web/tests/unit/format.test.ts`, `apps/web/tests/unit/employee.test.ts`

**Interfaces:**
- Produces (types.ts) – dùng xuyên suốt 1a/1b/1c:

```ts
export type ID = string;
export type ISODate = string;      // "yyyy-MM-dd" (ngày theo giờ VN)
export type ISODateTime = string;  // ISO 8601 có offset, ví dụ "2026-12-10T21:30:00+07:00" hoặc ...Z

export type RoleCode = "admin" | "branch_manager" | "hr" | "accountant" | "site_commander" | "guard";
export type ScopeType = "company" | "branch" | "site";
export interface Scope { type: ScopeType; branchId?: ID; siteId?: ID }

export interface Branch { id: ID; code: string; name: string; address: string; phone: string; active: boolean }
export interface Customer { id: ID; code: string; name: string; taxCode: string; address: string; branchId: ID; status: "active" | "inactive" }
export interface CustomerContact { id: ID; customerId: ID; fullName: string; jobTitle: string; email: string; phone: string; receiveDailyReport: boolean; receiveSurvey: boolean }
export interface Project { id: ID; code: string; customerId: ID; branchId: ID; name: string; serviceType: string; startDate: ISODate; endDate: ISODate | null; status: "planned" | "active" | "ended" }
export interface Site { id: ID; code: string; customerId: ID; branchId: ID; name: string; address: string; lat: number; lng: number; status: "active" | "inactive" }
export interface ProjectSite { projectId: ID; siteId: ID; fromDate: ISODate; toDate: ISODate | null }

export type EmployeeStatus = "active" | "on_leave" | "terminated";
export type EducationLevel = "primary" | "lower_secondary" | "upper_secondary" | "vocational" | "college" | "university";
export interface Employee {
  id: ID; code: string; userId: ID | null; branchId: ID;
  fullName: string; gender: "male" | "female"; dob: ISODate; birthPlace: string; hometown: string; ethnicity: string; nationality: string;
  idNumber: string; idIssueDate: ISODate; idIssuePlace: string; socialInsuranceNo: string | null;
  phone: string; email: string | null; permanentAddress: string; currentAddress: string;
  educationLevel: EducationLevel; professionalLevel: string | null;
  heightCm: number | null; weightKg: number | null; bloodType: string | null; healthCheckDate: ISODate | null;
  photoUrl: string | null; jobTitle: string; hireDate: ISODate; terminationDate: ISODate | null; terminationReason: string | null;
  status: EmployeeStatus;
}
export interface EmployeeContact { id: ID; employeeId: ID; kind: "emergency" | "family"; relation: string; fullName: string; birthYear: number | null; occupation: string | null; phone: string | null; address: string | null }
export type QualType = "security_guard_cert" | "degree" | "certificate";
export interface Qualification { id: ID; employeeId: ID; qualType: QualType; name: string; docNo: string | null; issuer: string; issueDate: ISODate; expiryDate: ISODate | null }
export type DocType = "id_card" | "health_check" | "judicial_record" | "cv_form" | "other";
export interface EmployeeDocument { id: ID; employeeId: ID; docType: DocType; docNo: string | null; issueDate: ISODate | null; expiryDate: ISODate | null; fileName: string }
export interface SiteAssignment { id: ID; employeeId: ID; siteId: ID; projectId: ID; assignmentRole: "guard" | "commander"; startDate: ISODate; endDate: ISODate | null; note: string | null }
export interface ConductRecord { id: ID; employeeId: ID; kind: "reward" | "discipline"; eventDate: ISODate; title: string; description: string; decisionNo: string | null; siteId: ID | null }
export interface LaborContract { id: ID; employeeId: ID; contractNo: string; laborType: "indefinite" | "definite" | "probation"; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; status: "active" | "expired" | "terminated" }
export interface CourseResult { id: ID; employeeId: ID; courseCode: string; courseName: string; completedAt: ISODate | null; bestScore: number | null; passed: boolean }

export interface PatrolPoint { id: ID; siteId: ID; code: string; name: string; instruction: string; active: boolean }
export interface ChecklistItem { id: ID; seq: number; content: string; required: boolean }
export interface ChecklistTemplate { id: ID; name: string; version: number; items: ChecklistItem[] }
export interface PatrolSchedule {
  id: ID; projectId: ID; siteId: ID; patrolPointId: ID; checklistTemplateId: ID;
  daysOfWeek: number[];             // 0 = Chủ nhật … 6 = Thứ bảy
  windowStart: string; windowEnd: string; // "HH:mm"; windowEnd ≤ windowStart nghĩa là qua đêm
  intervalMinutes: number; graceMinutes: number; minPhotos: number;
  effectiveFrom: ISODate; effectiveTo: ISODate | null;
}
export type SlotStatus = "upcoming" | "on_time" | "late" | "missed" | "unsafe" | "pending_sync";
export interface PatrolSlot { id: ID; scheduleId: ID; patrolPointId: ID; siteId: ID; projectId: ID; slotDate: ISODate; opensAt: ISODateTime; dueAt: ISODateTime; graceUntil: ISODateTime }
export interface ChecklistAnswer { itemId: ID; result: "safe" | "unsafe"; note?: string }
export interface PatrolSubmission {
  id: ID; slotId: ID; employeeId: ID; capturedAtDevice: ISODateTime; receivedAtServer: ISODateTime | null;
  overallResult: "safe" | "unsafe"; note: string | null; photoHashes: string[]; photoUrls: string[]; answers: ChecklistAnswer[];
  nearDuplicate: boolean;
}
export interface Incident { id: ID; siteId: ID; projectId: ID; submissionId: ID | null; reportedBy: ID; occurredAt: ISODateTime; severity: "low" | "medium" | "high"; incidentType: string; description: string; status: "open" | "in_progress" | "resolved" }
export interface DailyReport { id: ID; siteId: ID; projectId: ID; reportDate: ISODate; status: "draft" | "approved" | "sent"; approvedBy: ID | null; approvedAt: ISODateTime | null; commanderNote: string | null }
export interface AccessLink { id: ID; tokenHash: string; purpose: "daily_report"; customerContactId: ID; projectId: ID; siteId: ID; reportDate: ISODate; expiresAt: ISODateTime; revokedAt: ISODateTime | null }
export interface AppUser { id: ID; username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null }
export interface AuditEntry { id: ID; occurredAt: ISODateTime; userId: ID | null; action: string; entityType: string; entityId: ID; summary: string; before: unknown; after: unknown }
export interface ProfileExport { id: ID; exportedBy: ID; customerId: ID; projectId: ID | null; employeeIds: ID[]; hiddenGroups: string[]; exportedAt: ISODateTime }
```

- Produces (format.ts): `formatVnd(n: number): string` → `"1.250.000 ₫"`; `formatDate(d: ISODate | ISODateTime | Date): string` → `"dd/MM/yyyy"` theo giờ VN; `formatTime(d): string` → `"HH:mm"`; `formatDateTime(d): string` → `"dd/MM/yyyy HH:mm"`; `formatNumber(n: number): string` → `"1.250"`; `formatPercent(n: number | null): string` → `"92,5%"`, `null` → `"—"`.
- Produces (time.ts): `VN_OFFSET = "+07:00"`; `vnDateTime(date: ISODate, hhmm: string): Date`; `toVnDate(d: Date): ISODate`; `addDays(date: ISODate, n: number): ISODate`; `vnDayOfWeek(date: ISODate): number`; `toIsoVn(d: Date): ISODateTime` (chuỗi có `+07:00`).
- Produces (employee.ts): `formatTenure(hireDate: ISODate, until: ISODate): string`; `ageOn(dob: ISODate, on: ISODate): number`; `certStatus(expiry: ISODate | null | undefined, today: ISODate): "valid" | "expiring" | "expired" | "none"` (expiring khi còn ≤ 30 ngày); `EDUCATION_LABEL: Record<EducationLevel, string>`; `guardCompliance(input: { employee: Employee; qualifications: Qualification[]; documents: EmployeeDocument[]; contracts: LaborContract[]; today: ISODate }): ComplianceItem[]` với `interface ComplianceItem { key: "age18" | "education" | "health_check" | "background" | "guard_cert" | "labor_contract"; label: string; ok: boolean; detail: string }`; `EMPLOYEE_STATUS_LABEL: Record<EmployeeStatus, string>`.

- [ ] **Step 1: Viết test định dạng và thời gian (fail)**

`apps/web/tests/unit/format.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatNumber, formatPercent, formatTime, formatVnd } from "@/lib/domain/format";
import { addDays, toIsoVn, toVnDate, vnDateTime, vnDayOfWeek } from "@/lib/domain/time";

const nb = (s: string) => s.replace(/ | /g, " ");

describe("format", () => {
  it("VND có dấu chấm nhóm nghìn và ký hiệu ₫", () => {
    expect(nb(formatVnd(1250000))).toBe("1.250.000 ₫");
    expect(nb(formatVnd(0))).toBe("0 ₫");
    expect(nb(formatVnd(-35000))).toBe("-35.000 ₫");
  });
  it("số nhóm nghìn kiểu Việt Nam", () => {
    expect(formatNumber(1250)).toBe("1.250");
  });
  it("phần trăm dùng dấu phẩy thập phân, null hiện gạch ngang", () => {
    expect(formatPercent(92.5)).toBe("92,5%");
    expect(formatPercent(100)).toBe("100%");
    expect(formatPercent(null)).toBe("—");
  });
  it("ngày giờ hiển thị theo giờ Việt Nam bất kể múi giờ máy", () => {
    expect(formatDate("2026-12-10T17:30:00Z")).toBe("11/12/2026");
    expect(formatTime("2026-12-10T17:30:00Z")).toBe("00:30");
    expect(formatDateTime("2026-12-10T14:05:00Z")).toBe("10/12/2026 21:05");
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
  });
});

describe("time", () => {
  it("vnDateTime tạo mốc giờ VN", () => {
    expect(vnDateTime("2026-12-10", "22:00").toISOString()).toBe("2026-12-10T15:00:00.000Z");
  });
  it("toVnDate đổi sang ngày VN", () => {
    expect(toVnDate(new Date("2026-12-10T17:30:00Z"))).toBe("2026-12-11");
  });
  it("addDays qua tháng/năm", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("vnDayOfWeek: 10/12/2026 là thứ Năm (4)", () => {
    expect(vnDayOfWeek("2026-12-10")).toBe(4);
  });
  it("toIsoVn ghi offset +07:00", () => {
    expect(toIsoVn(new Date("2026-12-10T15:00:00Z"))).toBe("2026-12-10T22:00:00+07:00");
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail** — `corepack pnpm test tests/unit/format.test.ts` → FAIL (module not found).

- [ ] **Step 3: Cài đặt `types.ts` (đúng như khối Interfaces ở trên), `time.ts`, `format.ts`**

`apps/web/src/lib/domain/time.ts`:
```ts
import type { ISODate, ISODateTime } from "./types";

export const VN_OFFSET = "+07:00";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export function vnDateTime(date: ISODate, hhmm: string): Date {
  return new Date(`${date}T${hhmm}:00${VN_OFFSET}`);
}

/** Dịch Date sang "giờ tường VN" rồi đọc bằng getUTC* */
function shifted(d: Date): Date {
  return new Date(d.getTime() + VN_OFFSET_MS);
}

const pad = (n: number) => String(n).padStart(2, "0");

export function toVnDate(d: Date): ISODate {
  const s = shifted(d);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`;
}

export function toIsoVn(d: Date): ISODateTime {
  const s = shifted(d);
  return `${toVnDate(d)}T${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}:${pad(s.getUTCSeconds())}${VN_OFFSET}`;
}

export function vnParts(d: Date): { y: number; m: number; day: number; hh: number; mm: number } {
  const s = shifted(d);
  return { y: s.getUTCFullYear(), m: s.getUTCMonth() + 1, day: s.getUTCDate(), hh: s.getUTCHours(), mm: s.getUTCMinutes() };
}

export function addDays(date: ISODate, n: number): ISODate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function vnDayOfWeek(date: ISODate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}

export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
```

`apps/web/src/lib/domain/format.ts`:
```ts
import { vnParts } from "./time";

const numberFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const pad = (n: number) => String(n).padStart(2, "0");

function toDate(d: string | Date): Date {
  if (d instanceof Date) return d;
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00+07:00`) : new Date(d);
}

export function formatNumber(n: number): string {
  return numberFmt.format(n);
}

const percentFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function formatPercent(n: number | null): string {
  return n === null ? "—" : `${percentFmt.format(n)}%`;
}

export function formatVnd(n: number): string {
  return `${n < 0 ? "-" : ""}${numberFmt.format(Math.abs(n))} ₫`;
}

export function formatDate(d: string | Date): string {
  const p = vnParts(toDate(d));
  return `${pad(p.day)}/${pad(p.m)}/${p.y}`;
}

export function formatTime(d: string | Date): string {
  const p = vnParts(toDate(d));
  return `${pad(p.hh)}:${pad(p.mm)}`;
}

export function formatDateTime(d: string | Date): string {
  return `${formatDate(d)} ${formatTime(d)}`;
}
```

- [ ] **Step 4: Chạy test format → PASS.**

- [ ] **Step 5: Viết test hồ sơ nhân sự (fail)**

`apps/web/tests/unit/employee.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { ageOn, certStatus, formatTenure, guardCompliance } from "@/lib/domain/employee";
import type { Employee, EmployeeDocument, LaborContract, Qualification } from "@/lib/domain/types";

const baseEmployee: Employee = {
  id: "e1", code: "NV0001", userId: null, branchId: "b1", fullName: "Nguyễn Văn An", gender: "male", dob: "1995-03-15",
  birthPlace: "Hà Nội", hometown: "Nam Định", ethnicity: "Kinh", nationality: "Việt Nam", idNumber: "999000000001",
  idIssueDate: "2021-05-01", idIssuePlace: "Cục CS QLHC về TTXH", socialInsuranceNo: null, phone: "0900000001", email: null,
  permanentAddress: "Nam Định", currentAddress: "Hà Nội", educationLevel: "upper_secondary", professionalLevel: null,
  heightCm: 170, weightKg: 65, bloodType: "O", healthCheckDate: "2026-06-01", photoUrl: null, jobTitle: "Nhân viên bảo vệ",
  hireDate: "2023-09-01", terminationDate: null, terminationReason: null, status: "active",
};
const cert = (expiryDate: string | null): Qualification => ({
  id: "q1", employeeId: "e1", qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: "NVBV-001",
  issuer: "PC06", issueDate: "2022-01-10", expiryDate,
});
const doc = (docType: EmployeeDocument["docType"]): EmployeeDocument => ({ id: docType, employeeId: "e1", docType, docNo: null, issueDate: null, expiryDate: null, fileName: `${docType}.pdf` });
const contract: LaborContract = { id: "c1", employeeId: "e1", contractNo: "HĐLĐ-001", laborType: "definite", signedDate: "2023-09-01", effectiveFrom: "2023-09-01", effectiveTo: "2027-08-31", status: "active" };

describe("formatTenure", () => {
  it("năm và tháng", () => expect(formatTenure("2023-09-01", "2026-12-10")).toBe("3 năm 3 tháng"));
  it("chỉ tháng", () => expect(formatTenure("2026-07-01", "2026-12-10")).toBe("5 tháng"));
  it("chỉ năm", () => expect(formatTenure("2024-12-10", "2026-12-10")).toBe("2 năm"));
  it("dưới 1 tháng", () => expect(formatTenure("2026-11-20", "2026-12-10")).toBe("Dưới 1 tháng"));
});

describe("ageOn", () => {
  it("chưa tới sinh nhật trong năm", () => expect(ageOn("2008-12-11", "2026-12-10")).toBe(17));
  it("đúng sinh nhật", () => expect(ageOn("2008-12-10", "2026-12-10")).toBe(18));
});

describe("certStatus", () => {
  it("còn hạn", () => expect(certStatus("2027-06-01", "2026-12-10")).toBe("valid"));
  it("còn ≤ 30 ngày là sắp hết hạn", () => expect(certStatus("2027-01-09", "2026-12-10")).toBe("expiring"));
  it("đã hết hạn", () => expect(certStatus("2026-12-09", "2026-12-10")).toBe("expired"));
  it("không có", () => expect(certStatus(null, "2026-12-10")).toBe("none"));
});

describe("guardCompliance", () => {
  const today = "2026-12-10";
  it("đủ điều kiện khi có đủ giấy tờ", () => {
    const items = guardCompliance({ employee: baseEmployee, qualifications: [cert("2027-01-10")], documents: [doc("health_check"), doc("judicial_record")], contracts: [contract], today });
    expect(items.map((i) => i.key)).toEqual(["age18", "education", "health_check", "background", "guard_cert", "labor_contract"]);
    expect(items.every((i) => i.ok)).toBe(true);
  });
  it("báo thiếu giấy khám sức khỏe (dù có ngày khám) và chứng chỉ hết hạn", () => {
    const items = guardCompliance({ employee: baseEmployee, qualifications: [cert("2026-12-01")], documents: [doc("judicial_record")], contracts: [contract], today });
    const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
    expect(byKey.health_check!.ok).toBe(false);
    expect(byKey.guard_cert!.ok).toBe(false);
    expect(byKey.guard_cert!.detail).toContain("Hết hạn");
  });
  it("trình độ tiểu học không đạt (yêu cầu THCS)", () => {
    const items = guardCompliance({ employee: { ...baseEmployee, educationLevel: "primary" }, qualifications: [], documents: [], contracts: [], today });
    expect(items.find((i) => i.key === "education")!.ok).toBe(false);
  });
  it("chưa đủ 18 tuổi", () => {
    const items = guardCompliance({ employee: { ...baseEmployee, dob: "2009-01-01" }, qualifications: [], documents: [], contracts: [], today });
    expect(items.find((i) => i.key === "age18")!.ok).toBe(false);
  });
});
```

- [ ] **Step 6: Chạy, xác nhận fail.**

- [ ] **Step 7: Cài đặt `employee.ts`**

`apps/web/src/lib/domain/employee.ts`:
```ts
import { formatDate } from "./format";
import { diffDays } from "./time";
import type { EducationLevel, Employee, EmployeeDocument, EmployeeStatus, ISODate, LaborContract, Qualification } from "./types";

export const EDUCATION_LABEL: Record<EducationLevel, string> = {
  primary: "Tiểu học", lower_secondary: "THCS", upper_secondary: "THPT", vocational: "Trung cấp", college: "Cao đẳng", university: "Đại học",
};
const EDUCATION_RANK: EducationLevel[] = ["primary", "lower_secondary", "upper_secondary", "vocational", "college", "university"];

export const EMPLOYEE_STATUS_LABEL: Record<EmployeeStatus, string> = { active: "Đang làm", on_leave: "Tạm nghỉ", terminated: "Đã nghỉ việc" };

function ymd(d: ISODate) {
  const [y, m, day] = d.split("-").map(Number) as [number, number, number];
  return { y, m, day };
}

function monthsBetween(from: ISODate, to: ISODate): number {
  const a = ymd(from);
  const b = ymd(to);
  let months = (b.y - a.y) * 12 + (b.m - a.m);
  if (b.day < a.day) months -= 1;
  return Math.max(0, months);
}

export function formatTenure(hireDate: ISODate, until: ISODate): string {
  const total = monthsBetween(hireDate, until);
  if (total === 0) return "Dưới 1 tháng";
  const years = Math.floor(total / 12);
  const months = total % 12;
  return [years ? `${years} năm` : "", months ? `${months} tháng` : ""].filter(Boolean).join(" ");
}

export function ageOn(dob: ISODate, on: ISODate): number {
  return Math.floor(monthsBetween(dob, on) / 12);
}

export type CertStatus = "valid" | "expiring" | "expired" | "none";

export function certStatus(expiry: ISODate | null | undefined, today: ISODate): CertStatus {
  if (!expiry) return "none";
  const left = diffDays(today, expiry);
  if (left < 0) return "expired";
  return left <= 30 ? "expiring" : "valid";
}

export interface ComplianceItem {
  key: "age18" | "education" | "health_check" | "background" | "guard_cert" | "labor_contract";
  label: string;
  ok: boolean;
  detail: string;
}

/** Điều kiện nhân viên bảo vệ theo NĐ 96/2016 (sửa đổi 56/2023, 58/2026) – xem docs/ui-ux/ia-research.md [VN-7] */
export function guardCompliance(input: {
  employee: Employee; qualifications: Qualification[]; documents: EmployeeDocument[]; contracts: LaborContract[]; today: ISODate;
}): ComplianceItem[] {
  const { employee: e, qualifications, documents, contracts, today } = input;
  const age = ageOn(e.dob, today);
  const eduOk = EDUCATION_RANK.indexOf(e.educationLevel) >= EDUCATION_RANK.indexOf("lower_secondary");
  // Điều kiện tính theo giấy tờ đã nộp (tài liệu đính kèm), không theo ô "ngày khám" ở tab Cá nhân
  const healthDoc = documents.find((d) => d.docType === "health_check");
  const hasBackground = documents.some((d) => d.docType === "judicial_record" || d.docType === "cv_form");
  const guardCert = qualifications
    .filter((q) => q.qualType === "security_guard_cert")
    .sort((a, b) => (b.expiryDate ?? "").localeCompare(a.expiryDate ?? ""))[0];
  const cs = certStatus(guardCert?.expiryDate, today);
  const activeContract = contracts.find((c) => c.status === "active");

  const certDetail =
    cs === "none" ? "Chưa có chứng chỉ" :
    cs === "expired" ? `Hết hạn ${formatDate(guardCert!.expiryDate!)}` :
    cs === "expiring" ? `Sắp hết hạn ${formatDate(guardCert!.expiryDate!)}` :
    `Còn hạn đến ${formatDate(guardCert!.expiryDate!)}`;

  return [
    { key: "age18", label: "Đủ 18 tuổi", ok: age >= 18, detail: `${age} tuổi` },
    { key: "education", label: "Tốt nghiệp THCS trở lên", ok: eduOk, detail: EDUCATION_LABEL[e.educationLevel] },
    { key: "health_check", label: "Giấy khám sức khỏe", ok: Boolean(healthDoc), detail: !healthDoc ? "Chưa nộp" : healthDoc.issueDate ? `Khám ngày ${formatDate(healthDoc.issueDate)}` : "Đã nộp" },
    { key: "background", label: "Lý lịch tư pháp / bản khai lý lịch", ok: hasBackground, detail: hasBackground ? "Đã nộp" : "Chưa nộp" },
    { key: "guard_cert", label: "Chứng chỉ nghiệp vụ bảo vệ còn hạn", ok: cs === "valid" || cs === "expiring", detail: certDetail },
    { key: "labor_contract", label: "Đã ký hợp đồng lao động", ok: Boolean(activeContract), detail: activeContract ? activeContract.contractNo : "Chưa có hợp đồng hiệu lực" },
  ];
}
```

- [ ] **Step 8: Chạy `corepack pnpm test` → toàn bộ PASS.**

- [ ] **Step 9: Commit**

```bash
git add apps/web/src/lib/domain apps/web/tests/unit
git commit -m "feat(domain): kiểu dữ liệu, định dạng VN, thâm niên, điều kiện nhân viên bảo vệ

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Domain – sinh ô tuần tra và tính trạng thái ô

**Files:**
- Create: `apps/web/src/lib/domain/patrol.ts`
- Test: `apps/web/tests/unit/patrol.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `time.ts` (Task 3).
- Produces:
  - `generateSlots(schedule: PatrolSchedule, date: ISODate): PatrolSlot[]` – ô thứ k: `opensAt = start + k·interval`, `dueAt = start + (k+1)·interval`, `graceUntil = dueAt + grace`; `id = \`${schedule.id}:${date}:${k}\``; cửa sổ qua đêm khi `windowEnd ≤ windowStart`. Trả `[]` nếu ngày không thuộc `daysOfWeek` hoặc ngoài `effectiveFrom/To`.
  - `computeSlotStatus(slot: PatrolSlot, submission: PatrolSubmission | undefined, now: Date): SlotStatus`.
  - `classifyCapture(slot: PatrolSlot, capturedAt: Date): "too_early" | "on_time" | "late" | "too_late"`.
  - `summarizeStatuses(statuses: SlotStatus[]): StatusSummary` với `interface StatusSummary { total: number; on_time: number; late: number; missed: number; unsafe: number; upcoming: number; pending_sync: number; compliancePct: number | null }` – `compliancePct = round(on_time / (on_time + late + missed + unsafe) × 100)` (làm tròn 1 chữ số thập phân), `null` nếu mẫu số 0.
  - `SLOT_STATUS_ORDER: SlotStatus[]` = `["missed","unsafe","late","pending_sync","on_time","upcoming"]` (thứ tự ưu tiên ngoại lệ).

- [ ] **Step 1: Viết test (fail)**

`apps/web/tests/unit/patrol.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { classifyCapture, computeSlotStatus, generateSlots, summarizeStatuses } from "@/lib/domain/patrol";
import type { PatrolSchedule, PatrolSubmission } from "@/lib/domain/types";

const night: PatrolSchedule = {
  id: "sch1", projectId: "p1", siteId: "s1", patrolPointId: "pt1", checklistTemplateId: "ck1",
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6], windowStart: "22:00", windowEnd: "06:00",
  intervalMinutes: 60, graceMinutes: 10, minPhotos: 1, effectiveFrom: "2026-01-01", effectiveTo: null,
};
const sub = (over: Partial<PatrolSubmission>): PatrolSubmission => ({
  id: "sub1", slotId: "x", employeeId: "e1", capturedAtDevice: "", receivedAtServer: "2026-12-10T22:40:00+07:00",
  overallResult: "safe", note: null, photoHashes: ["h"], photoUrls: ["u"], answers: [], nearDuplicate: false, ...over,
});

describe("generateSlots", () => {
  it("ca đêm 22:00–06:00 mỗi 60 phút sinh 8 ô, ô cuối sang ngày hôm sau", () => {
    const slots = generateSlots(night, "2026-12-10");
    expect(slots).toHaveLength(8);
    expect(slots[0]).toMatchObject({ id: "sch1:2026-12-10:0", opensAt: "2026-12-10T22:00:00+07:00", dueAt: "2026-12-10T23:00:00+07:00", graceUntil: "2026-12-10T23:10:00+07:00", slotDate: "2026-12-10" });
    expect(slots[7]!.dueAt).toBe("2026-12-11T06:00:00+07:00");
  });
  it("ca ngày 06:00–22:00 mỗi 120 phút sinh 8 ô", () => {
    expect(generateSlots({ ...night, windowStart: "06:00", windowEnd: "22:00", intervalMinutes: 120 }, "2026-12-10")).toHaveLength(8);
  });
  it("bỏ ngày không thuộc daysOfWeek (10/12/2026 là thứ Năm = 4)", () => {
    expect(generateSlots({ ...night, daysOfWeek: [1, 2, 3] }, "2026-12-10")).toEqual([]);
  });
  it("bỏ ngày ngoài hiệu lực", () => {
    expect(generateSlots({ ...night, effectiveFrom: "2026-12-11" }, "2026-12-10")).toEqual([]);
    expect(generateSlots({ ...night, effectiveTo: "2026-12-09" }, "2026-12-10")).toEqual([]);
  });
  it("khoảng không chia hết: ô cuối không vượt windowEnd", () => {
    const slots = generateSlots({ ...night, windowStart: "08:00", windowEnd: "10:30", intervalMinutes: 60 }, "2026-12-10");
    expect(slots).toHaveLength(2);
  });
});

describe("classifyCapture", () => {
  const slot = generateSlots(night, "2026-12-10")[0]!; // mở 22:00, hạn 23:00, ân hạn 23:10
  it.each([
    ["2026-12-10T21:59:00+07:00", "too_early"],
    ["2026-12-10T22:00:00+07:00", "on_time"],
    ["2026-12-10T23:00:00+07:00", "on_time"],
    ["2026-12-10T23:05:00+07:00", "late"],
    ["2026-12-10T23:10:00+07:00", "late"],
    ["2026-12-10T23:10:01+07:00", "too_late"],
  ])("%s → %s", (at, expected) => {
    expect(classifyCapture(slot, new Date(at))).toBe(expected);
  });
});

describe("computeSlotStatus", () => {
  const slot = generateSlots(night, "2026-12-10")[0]!;
  it("chưa tới hạn ân hạn và chưa nộp → chưa tới giờ", () => {
    expect(computeSlotStatus(slot, undefined, new Date("2026-12-10T22:30:00+07:00"))).toBe("upcoming");
  });
  it("quá ân hạn chưa nộp → bỏ sót", () => {
    expect(computeSlotStatus(slot, undefined, new Date("2026-12-10T23:10:01+07:00"))).toBe("missed");
  });
  it("nộp trong cửa sổ → đúng giờ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T22:40:00+07:00" }), new Date("2026-12-10T22:41:00+07:00"))).toBe("on_time");
  });
  it("nộp trong ân hạn → trễ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T23:04:00+07:00" }), new Date("2026-12-11T01:00:00+07:00"))).toBe("late");
  });
  it("kết quả không an toàn ưu tiên hơn đúng giờ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T22:40:00+07:00", overallResult: "unsafe" }), new Date("2026-12-10T22:41:00+07:00"))).toBe("unsafe");
  });
  it("chưa tới server → chờ đồng bộ", () => {
    expect(computeSlotStatus(slot, sub({ capturedAtDevice: "2026-12-10T22:40:00+07:00", receivedAtServer: null }), new Date("2026-12-10T22:41:00+07:00"))).toBe("pending_sync");
  });
});

describe("summarizeStatuses", () => {
  it("đếm và tính % tuân thủ trên các ô đã tới hạn", () => {
    const s = summarizeStatuses(["on_time", "on_time", "on_time", "late", "missed", "upcoming", "pending_sync", "unsafe"]);
    expect(s).toMatchObject({ total: 8, on_time: 3, late: 1, missed: 1, unsafe: 1, upcoming: 1, pending_sync: 1 });
    expect(s.compliancePct).toBe(50);
  });
  it("không có ô tới hạn → null", () => {
    expect(summarizeStatuses(["upcoming"]).compliancePct).toBeNull();
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `patrol.ts`**

`apps/web/src/lib/domain/patrol.ts`:
```ts
import { addDays, addMinutes, toIsoVn, vnDateTime, vnDayOfWeek } from "./time";
import type { ISODate, PatrolSchedule, PatrolSlot, PatrolSubmission, SlotStatus } from "./types";

export const SLOT_STATUS_ORDER: SlotStatus[] = ["missed", "unsafe", "late", "pending_sync", "on_time", "upcoming"];

export function generateSlots(schedule: PatrolSchedule, date: ISODate): PatrolSlot[] {
  if (!schedule.daysOfWeek.includes(vnDayOfWeek(date))) return [];
  if (date < schedule.effectiveFrom) return [];
  if (schedule.effectiveTo && date > schedule.effectiveTo) return [];
  const start = vnDateTime(date, schedule.windowStart);
  const overnight = schedule.windowEnd <= schedule.windowStart;
  const end = vnDateTime(overnight ? addDays(date, 1) : date, schedule.windowEnd);
  const slots: PatrolSlot[] = [];
  for (let k = 0; ; k++) {
    const opens = addMinutes(start, k * schedule.intervalMinutes);
    const due = addMinutes(start, (k + 1) * schedule.intervalMinutes);
    if (due.getTime() > end.getTime()) break;
    slots.push({
      id: `${schedule.id}:${date}:${k}`,
      scheduleId: schedule.id, patrolPointId: schedule.patrolPointId, siteId: schedule.siteId, projectId: schedule.projectId,
      slotDate: date, opensAt: toIsoVn(opens), dueAt: toIsoVn(due), graceUntil: toIsoVn(addMinutes(due, schedule.graceMinutes)),
    });
  }
  return slots;
}

export function classifyCapture(slot: PatrolSlot, capturedAt: Date): "too_early" | "on_time" | "late" | "too_late" {
  const t = capturedAt.getTime();
  if (t < Date.parse(slot.opensAt)) return "too_early";
  if (t <= Date.parse(slot.dueAt)) return "on_time";
  if (t <= Date.parse(slot.graceUntil)) return "late";
  return "too_late";
}

export function computeSlotStatus(slot: PatrolSlot, submission: PatrolSubmission | undefined, now: Date): SlotStatus {
  if (submission) {
    if (submission.receivedAtServer === null) return "pending_sync";
    if (submission.overallResult === "unsafe") return "unsafe";
    const c = classifyCapture(slot, new Date(submission.capturedAtDevice));
    if (c === "on_time") return "on_time";
    if (c === "late") return "late";
    return "missed";
  }
  return now.getTime() > Date.parse(slot.graceUntil) ? "missed" : "upcoming";
}

export interface StatusSummary {
  total: number; on_time: number; late: number; missed: number; unsafe: number; upcoming: number; pending_sync: number;
  compliancePct: number | null;
}

export function summarizeStatuses(statuses: SlotStatus[]): StatusSummary {
  const s: StatusSummary = { total: statuses.length, on_time: 0, late: 0, missed: 0, unsafe: 0, upcoming: 0, pending_sync: 0, compliancePct: null };
  for (const st of statuses) s[st] += 1;
  const due = s.on_time + s.late + s.missed + s.unsafe;
  s.compliancePct = due === 0 ? null : Math.round((s.on_time / due) * 1000) / 10;
  return s;
}
```

- [ ] **Step 4: Chạy `corepack pnpm test tests/unit/patrol.test.ts` → PASS.**

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/domain/patrol.ts apps/web/tests/unit/patrol.test.ts
git commit -m "feat(domain): sinh ô tuần tra theo lịch và tính trạng thái đúng giờ/trễ/bỏ sót

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Domain – vai trò, quyền, phạm vi dữ liệu

**Files:**
- Create: `apps/web/src/lib/domain/permissions.ts`
- Test: `apps/web/tests/unit/permissions.test.ts`

**Interfaces:**
- Consumes: `AppUser`, `Scope`, `RoleCode`, `ID` (Task 3).
- Produces:
  - `type Permission = "dashboard.read" | "employee.read" | "employee.write" | "employee.read_sensitive" | "profile.export" | "labor_book.read" | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin"`.
  - `ROLE_LABEL: Record<RoleCode, string>`; `ROLE_PERMISSIONS: Record<RoleCode, Permission[]>`.
  - `can(user: Pick<AppUser, "role">, perm: Permission): boolean`.
  - `interface ScopeTarget { branchId: ID; siteIds: ID[] }` – một bản ghi thuộc chi nhánh nào, gắn với những mục tiêu nào.
  - `inScope(scope: Scope, target: ScopeTarget): boolean` – company: luôn true; branch: `target.branchId === scope.branchId`; site: `target.siteIds.includes(scope.siteId)`.
  - `narrowScope(userScope: Scope, requested: Scope | null, siteBranch: (siteId: ID) => ID | undefined): Scope` – trả phạm vi xem hiệu lực: chỉ chấp nhận `requested` nếu nằm trong `userScope`, ngược lại trả `userScope`.
  - `scopeKey(scope: Scope): string` ↔ `parseScopeKey(key: string): Scope | null` với dạng `"company" | "branch:<id>" | "site:<id>"`.

Bảng quyền (đúng theo NFR-1 và IA-9):

| Vai trò | Quyền |
|---|---|
| admin | tất cả |
| branch_manager | dashboard.read, employee.read, employee.write, profile.export, labor_book.read, site.read, patrol.read, patrol.configure, report.read, report.approve |
| hr | dashboard.read, employee.read, employee.write, employee.read_sensitive, profile.export, labor_book.read, site.read |
| accountant | dashboard.read, employee.read, employee.read_sensitive |
| site_commander | dashboard.read, employee.read, site.read, patrol.read, patrol.submit, report.read |
| guard | patrol.submit |

- [ ] **Step 1: Viết test (fail)**

`apps/web/tests/unit/permissions.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { can, inScope, narrowScope, parseScopeKey, scopeKey } from "@/lib/domain/permissions";
import type { Scope } from "@/lib/domain/types";

const siteBranch = (id: string) => ({ s1: "b1", s2: "b1", s4: "b2" } as Record<string, string>)[id];

describe("can", () => {
  it("admin có mọi quyền", () => expect(can({ role: "admin" }, "system.admin")).toBe(true));
  it("chỉ huy không xem được dữ liệu nhạy cảm", () => expect(can({ role: "site_commander" }, "employee.read_sensitive")).toBe(false));
  it("nhân sự xem được dữ liệu nhạy cảm", () => expect(can({ role: "hr" }, "employee.read_sensitive")).toBe(true));
  it("bảo vệ chỉ nộp tuần tra", () => {
    expect(can({ role: "guard" }, "patrol.submit")).toBe(true);
    expect(can({ role: "guard" }, "employee.read")).toBe(false);
  });
});

describe("inScope", () => {
  const target = { branchId: "b1", siteIds: ["s1"] };
  it("company thấy tất cả", () => expect(inScope({ type: "company" }, target)).toBe(true));
  it("đúng chi nhánh", () => expect(inScope({ type: "branch", branchId: "b1" }, target)).toBe(true));
  it("khác chi nhánh", () => expect(inScope({ type: "branch", branchId: "b2" }, target)).toBe(false));
  it("đúng mục tiêu", () => expect(inScope({ type: "site", siteId: "s1" }, target)).toBe(true));
  it("khác mục tiêu", () => expect(inScope({ type: "site", siteId: "s2" }, target)).toBe(false));
});

describe("narrowScope", () => {
  it("admin thu hẹp về chi nhánh", () => {
    expect(narrowScope({ type: "company" }, { type: "branch", branchId: "b2" }, siteBranch)).toEqual({ type: "branch", branchId: "b2" });
  });
  it("quản lý chi nhánh b1 thu hẹp về mục tiêu s1 thuộc b1", () => {
    expect(narrowScope({ type: "branch", branchId: "b1" }, { type: "site", siteId: "s1" }, siteBranch)).toEqual({ type: "site", siteId: "s1" });
  });
  it("không được mở rộng ra ngoài phạm vi gốc", () => {
    const own: Scope = { type: "branch", branchId: "b1" };
    expect(narrowScope(own, { type: "company" }, siteBranch)).toEqual(own);
    expect(narrowScope(own, { type: "site", siteId: "s4" }, siteBranch)).toEqual(own);
  });
  it("null → phạm vi gốc", () => expect(narrowScope({ type: "site", siteId: "s1" }, null, siteBranch)).toEqual({ type: "site", siteId: "s1" }));
});

describe("scopeKey", () => {
  it("chuyển qua lại", () => {
    for (const s of [{ type: "company" }, { type: "branch", branchId: "b1" }, { type: "site", siteId: "s9" }] as Scope[]) {
      expect(parseScopeKey(scopeKey(s))).toEqual(s);
    }
  });
  it("chuỗi sai → null", () => expect(parseScopeKey("abc:1")).toBeNull());
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `permissions.ts`**

`apps/web/src/lib/domain/permissions.ts`:
```ts
import type { AppUser, ID, RoleCode, Scope } from "./types";

export type Permission =
  | "dashboard.read" | "employee.read" | "employee.write" | "employee.read_sensitive" | "profile.export" | "labor_book.read"
  | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin";

const ALL: Permission[] = [
  "dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read",
  "site.read", "patrol.read", "patrol.configure", "patrol.submit", "report.read", "report.approve", "system.admin",
];

export const ROLE_LABEL: Record<RoleCode, string> = {
  admin: "Quản trị hệ thống", branch_manager: "Quản lý chi nhánh", hr: "Nhân sự", accountant: "Kế toán",
  site_commander: "Chỉ huy mục tiêu", guard: "Nhân viên bảo vệ",
};

export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
  admin: ALL,
  branch_manager: ["dashboard.read", "employee.read", "employee.write", "profile.export", "labor_book.read", "site.read", "patrol.read", "patrol.configure", "report.read", "report.approve"],
  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read"],
  accountant: ["dashboard.read", "employee.read", "employee.read_sensitive"],
  site_commander: ["dashboard.read", "employee.read", "site.read", "patrol.read", "patrol.submit", "report.read"],
  guard: ["patrol.submit"],
};

export function can(user: Pick<AppUser, "role">, perm: Permission): boolean {
  return ROLE_PERMISSIONS[user.role].includes(perm);
}

export interface ScopeTarget { branchId: ID; siteIds: ID[] }

export function inScope(scope: Scope, target: ScopeTarget): boolean {
  if (scope.type === "company") return true;
  if (scope.type === "branch") return target.branchId === scope.branchId;
  return scope.siteId !== undefined && target.siteIds.includes(scope.siteId);
}

export function narrowScope(userScope: Scope, requested: Scope | null, siteBranch: (siteId: ID) => ID | undefined): Scope {
  if (!requested) return userScope;
  if (userScope.type === "company") return requested;
  if (userScope.type === "branch") {
    if (requested.type === "branch" && requested.branchId === userScope.branchId) return requested;
    if (requested.type === "site" && requested.siteId && siteBranch(requested.siteId) === userScope.branchId) return requested;
    return userScope;
  }
  return userScope;
}

export function scopeKey(scope: Scope): string {
  if (scope.type === "company") return "company";
  return scope.type === "branch" ? `branch:${scope.branchId}` : `site:${scope.siteId}`;
}

export function parseScopeKey(key: string): Scope | null {
  if (key === "company") return { type: "company" };
  const [type, id] = key.split(":");
  if (!id) return null;
  if (type === "branch") return { type: "branch", branchId: id };
  if (type === "site") return { type: "site", siteId: id };
  return null;
}
```

- [ ] **Step 4: Chạy test → PASS.**

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/domain/permissions.ts apps/web/tests/unit/permissions.test.ts
git commit -m "feat(domain): vai trò, quyền và phạm vi dữ liệu theo chi nhánh/mục tiêu

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Dữ liệu giả có seed cố định, kho bộ nhớ, đồng hồ và endpoint test

**Files:**
- Create: `apps/web/src/lib/mock/prng.ts`, `names.ts`, `fixtures.ts`, `seed.ts`, `store.ts`, `photo.ts`
- Create: `apps/web/src/app/api/test/reset/route.ts`, `apps/web/src/app/api/test/clock/route.ts`
- Test: `apps/web/tests/unit/seed.test.ts`, `apps/web/tests/unit/store.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `time.ts`, `patrol.ts` (Task 3–4).
- Produces:
  - `prng.ts`: `createRng(seed: number): Rng` với `interface Rng { next(): number; int(min: number, max: number): number; pick<T>(arr: readonly T[]): T; chance(p: number): boolean }`.
  - `fixtures.ts` (hằng số dùng trong test E2E):
    ```ts
    export const DEMO_NOW = "2026-12-10T21:30:00+07:00";
    export const DEMO_SEED = 20261210;
    export const IDS = {
      branches: { hn: "b-hn", hcm: "b-hcm" },
      sites: { s1: "s-01", s2: "s-02", s3: "s-03", s4: "s-04", s5: "s-05" },
      projects: { p1: "p-01", p2: "p-02", p3: "p-03" },
      users: { admin: "u-admin", managerHn: "u-ql-hn", hr: "u-nhansu", accountant: "u-ketoan", commanderS1: "u-chihuy-s1", guardS1: "u-baove-s1", guardS4: "u-baove-s4" },
    } as const;
    export const DEMO_TOKENS = { s1Yesterday: "demo-s1-hom-qua-7f3a9c2e5b1d4a6f", s3Revoked: "demo-s3-thu-hoi-2c8e4f1a9b7d3e5c", s2Expired: "demo-s2-het-han-9d1b3f7a5c2e8a4b" } as const;
    ```
  - `seed.ts`: `createSeedData(opts: { seed?: number; now: Date }): Db` (xem kiểu `Db` ở store.ts).
  - `store.ts`:
    ```ts
    export interface Db {
      now: Date | null;            // null = dùng giờ thật
      seq: number;
      branches: Branch[]; customers: Customer[]; contacts: CustomerContact[]; projects: Project[]; sites: Site[]; projectSites: ProjectSite[];
      employees: Employee[]; employeeContacts: EmployeeContact[]; qualifications: Qualification[]; documents: EmployeeDocument[];
      assignments: SiteAssignment[]; conduct: ConductRecord[]; laborContracts: LaborContract[]; courseResults: CourseResult[];
      users: AppUser[]; patrolPoints: PatrolPoint[]; checklists: ChecklistTemplate[]; schedules: PatrolSchedule[];
      slots: PatrolSlot[]; slotDates: Set<string>; submissions: PatrolSubmission[]; incidents: Incident[];
      dailyReports: DailyReport[]; accessLinks: AccessLink[]; audit: AuditEntry[]; exports: ProfileExport[];
    }
    export function getDb(): Db;                       // khởi tạo lười bằng createSeedData({ now: new Date() })
    export function resetDb(opts?: { now?: string | null }): Db;
    export function getNow(): Date;                    // db.now ?? new Date()
    export function setNow(iso: string | null): void;
    export function nextId(prefix: string): string;    // `${prefix}-${++db.seq}`
    export function ensureSlotsFor(date: ISODate): void; // sinh ô cho mọi lịch nếu ngày đó chưa sinh
    ```
  - `photo.ts`: `sha256Hex(data: string | Uint8Array): string` (node:crypto); `placeholderPhoto(label: string, hue: number): string` (data URL SVG).
  - API test: `POST /api/test/reset` body `{ now?: string | null }` → `{ ok: true, now }`; `POST /api/test/clock` body `{ now: string | null }` → `{ ok: true }`. Cả hai trả 404 khi `process.env.E2E !== "1"`.

Nội dung seed (bắt buộc, test dựa vào):
- 2 chi nhánh: `b-hn` "Chi nhánh Hà Nội", `b-hcm` "Chi nhánh TP. Hồ Chí Minh".
- 3 KH: An Phú Land (demo) – `b-hn`; Hòa Bình Mart (demo) – `b-hn`; Trường Quốc tế Ánh Dương (demo) – `b-hcm`. Mỗi KH 1–2 người liên hệ (email `@example.com`).
- 5 mục tiêu: s-01 An Phú Tower (KH1, HN), s-02 An Phú Riverside (KH1, HN), s-03 Hòa Bình Mart Cầu Giấy (KH2, HN), s-04 Hòa Bình Mart Quận 7 (KH2, HCM), s-05 Trường Ánh Dương (KH3, HCM). 3 dự án: p-01 (KH1: s-01, s-02), p-02 (KH2: s-03, s-04), p-03 (KH3: s-05), đều `active`, bắt đầu 2026-01-01.
- 40 nhân viên `NV0001…NV0040`: mỗi mục tiêu 1 chỉ huy + 6 bảo vệ (35 người, có `SiteAssignment` hiện hành), 5 người văn phòng (HR, kế toán, quản lý) không gắn mục tiêu. Trạng thái: NV0034 `terminated`, NV0035 `on_leave`, còn lại `active`. CCCD `999` + 9 chữ số. Mỗi người có ≥ 1 quá trình công tác cũ ở mục tiêu khác (có ngày kết thúc) với xác suất 0.4.
- Chứng chỉ NVBV cho mọi bảo vệ/chỉ huy, hạn = cấp + 5 năm; **NV0002 hết hạn sau 20 ngày tính từ DEMO_NOW (2026-12-30), NV0003 đã hết hạn (2026-11-30)**. Giấy khám sức khỏe: thiếu ở NV0004 (`healthCheckDate = null`, không có tài liệu `health_check`). Lý lịch tư pháp: có cho mọi người trừ NV0005.
- Hợp đồng lao động hiện hành cho 39 người (NV0034 `terminated`).
- 3 khóa đào tạo (`VH01` Văn hóa công ty, `KL01` Kỷ luật & nội quy, `NV01` Nghiệp vụ tuần tra) với kết quả ngẫu nhiên có seed.
- Khen thưởng/kỷ luật: 6 khen thưởng, 3 kỷ luật rải ngẫu nhiên.
- Người dùng (`IDS.users`): admin (company), quản lý HN (branch b-hn), nhân sự (company), kế toán (company), chỉ huy s-01 (site s-01, gắn nhân viên chỉ huy s-01), bảo vệ s-01 (gắn bảo vệ đầu tiên của s-01), bảo vệ s-04.
- Mỗi mục tiêu 4 điểm tuần tra (`Cổng chính`, `Bãi xe`, `Kho/hầm kỹ thuật`, `Hành lang tầng 1`), mã `S01-P1…`. 1 checklist "Checklist tuần tra cơ bản" (4 mục: Cửa/cổng đã khóa đúng quy định · Không có người lạ hoặc hành vi đáng ngờ · Không có dấu hiệu cháy, chập điện, rò rỉ · Thiết bị PCCC nguyên vẹn).
- Mỗi điểm 2 lịch: đêm 22:00–06:00 mỗi 60 phút; ngày 06:00–22:00 mỗi 120 phút; ân hạn 10 phút; mọi ngày; hiệu lực từ 2026-01-01.
- Sinh ô cho **hôm qua và hôm nay** (theo `now`). Bản nộp cho ô đã qua `graceUntil` (theo `now`): 85% đúng giờ, 7% trễ, 3% không an toàn (kèm `Incident`), còn lại không nộp (bỏ sót). Ảnh là `placeholderPhoto`, hash = `sha256Hex` của data URL. Người nộp: một bảo vệ của mục tiêu.
- Báo cáo ngày cho **hôm qua** ở mọi mục tiêu: s-01 `approved` (người duyệt quản lý HN), còn lại `draft`. Access link: `DEMO_TOKENS.s1Yesterday` (s-01, hôm qua, hết hạn sau 7 ngày, còn hiệu lực), `s3Revoked` (s-03, `revokedAt` đã có), `s2Expired` (s-02, `expiresAt` trước `now`). Lưu `tokenHash = sha256Hex(token)`.

- [ ] **Step 1: Viết test seed và store (fail)**

`apps/web/tests/unit/seed.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { createSeedData } from "@/lib/mock/seed";
import { DEMO_NOW, DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { sha256Hex } from "@/lib/mock/photo";
import { certStatus } from "@/lib/domain/employee";
import { computeSlotStatus } from "@/lib/domain/patrol";

const now = new Date(DEMO_NOW);
const today = "2026-12-10";

describe("createSeedData", () => {
  it("cùng seed → cùng dữ liệu", () => {
    const a = createSeedData({ now });
    const b = createSeedData({ now });
    expect(a.employees).toEqual(b.employees);
    expect(a.submissions.map((s) => s.id)).toEqual(b.submissions.map((s) => s.id));
  });
  it("seed khác → dữ liệu khác", () => {
    expect(createSeedData({ now, seed: 1 }).employees[0]!.fullName).not.toBe(createSeedData({ now, seed: 2 }).employees[0]!.fullName);
  });
  it("mọi CCCD là dữ liệu giả 999xxxxxxxxx", () => {
    for (const e of createSeedData({ now }).employees) expect(e.idNumber).toMatch(/^999\d{9}$/);
  });
  it("đủ số lượng theo spec", () => {
    const db = createSeedData({ now });
    expect(db.branches).toHaveLength(2);
    expect(db.customers).toHaveLength(3);
    expect(db.sites).toHaveLength(5);
    expect(db.employees).toHaveLength(40);
    expect(db.patrolPoints).toHaveLength(20);
    expect(db.schedules).toHaveLength(40);
    expect(Object.values(IDS.users).every((id) => db.users.some((u) => u.id === id))).toBe(true);
  });
  it("mỗi mục tiêu có đúng 1 chỉ huy và 6 bảo vệ đang điều động", () => {
    const db = createSeedData({ now });
    for (const site of db.sites) {
      const current = db.assignments.filter((a) => a.siteId === site.id && a.endDate === null);
      expect(current.filter((a) => a.assignmentRole === "commander")).toHaveLength(1);
      expect(current.filter((a) => a.assignmentRole === "guard")).toHaveLength(6);
    }
  });
  it("có ca chứng chỉ sắp hết hạn, đã hết hạn, thiếu giấy khám", () => {
    const db = createSeedData({ now });
    const certOf = (code: string) => {
      const e = db.employees.find((x) => x.code === code)!;
      return db.qualifications.find((q) => q.employeeId === e.id && q.qualType === "security_guard_cert")!;
    };
    expect(certStatus(certOf("NV0002").expiryDate, today)).toBe("expiring");
    expect(certStatus(certOf("NV0003").expiryDate, today)).toBe("expired");
    const nv4 = db.employees.find((x) => x.code === "NV0004")!;
    expect(nv4.healthCheckDate).toBeNull();
    expect(db.documents.some((d) => d.employeeId === nv4.id && d.docType === "health_check")).toBe(false);
  });
  it("ô hôm qua đều đã có kết quả cuối (không còn chưa tới giờ), có đủ các loại trạng thái", () => {
    const db = createSeedData({ now });
    const statuses = db.slots
      .filter((s) => s.slotDate === "2026-12-09")
      .map((slot) => computeSlotStatus(slot, db.submissions.find((x) => x.slotId === slot.id), now));
    expect(statuses).not.toContain("upcoming");
    for (const st of ["on_time", "late", "missed", "unsafe"] as const) expect(statuses).toContain(st);
  });
  it("mỗi bản nộp không an toàn có sự cố", () => {
    const db = createSeedData({ now });
    for (const sub of db.submissions.filter((s) => s.overallResult === "unsafe")) {
      expect(db.incidents.some((i) => i.submissionId === sub.id)).toBe(true);
    }
  });
  it("link KH lưu hash, không lưu token gốc", () => {
    const db = createSeedData({ now });
    const link = db.accessLinks.find((l) => l.tokenHash === sha256Hex(DEMO_TOKENS.s1Yesterday))!;
    expect(link.siteId).toBe(IDS.sites.s1);
    expect(link.revokedAt).toBeNull();
    expect(JSON.stringify(db.accessLinks)).not.toContain(DEMO_TOKENS.s1Yesterday);
  });
});
```

`apps/web/tests/unit/store.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ensureSlotsFor, getDb, getNow, nextId, resetDb, setNow } from "@/lib/mock/store";
import { DEMO_NOW } from "@/lib/mock/fixtures";

describe("store", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("getNow dùng giờ cố định sau reset", () => {
    expect(getNow().toISOString()).toBe(new Date(DEMO_NOW).toISOString());
  });
  it("setNow đổi đồng hồ, null quay về giờ thật", () => {
    setNow("2026-12-11T08:00:00+07:00");
    expect(getNow().toISOString()).toBe("2026-12-11T01:00:00.000Z");
    setNow(null);
    expect(Math.abs(getNow().getTime() - Date.now())).toBeLessThan(1000);
  });
  it("reset xóa thay đổi", () => {
    getDb().employees.pop();
    resetDb({ now: DEMO_NOW });
    expect(getDb().employees).toHaveLength(40);
  });
  it("nextId tăng dần và duy nhất", () => {
    const a = nextId("emp");
    const b = nextId("emp");
    expect(a).not.toBe(b);
  });
  it("ensureSlotsFor sinh ô một lần cho ngày mới", () => {
    const before = getDb().slots.length;
    ensureSlotsFor("2026-12-11");
    const after = getDb().slots.length;
    expect(after - before).toBe(40 * 8);
    ensureSlotsFor("2026-12-11");
    expect(getDb().slots.length).toBe(after);
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `prng.ts`, `photo.ts`, `fixtures.ts` (đúng khối Interfaces), `names.ts`**

`apps/web/src/lib/mock/prng.ts`:
```ts
export interface Rng { next(): number; int(min: number, max: number): number; pick<T>(arr: readonly T[]): T; chance(p: number): boolean }

/** mulberry32 – đủ cho dữ liệu demo, không dùng cho bảo mật */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)]!,
    chance: (p) => next() < p,
  };
}
```

`apps/web/src/lib/mock/photo.ts`:
```ts
import { createHash } from "node:crypto";

export function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function placeholderPhoto(label: string, hue: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="100%" height="100%" fill="hsl(${hue} 25% 35%)"/><text x="50%" y="50%" fill="white" font-family="sans-serif" font-size="28" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}
```

`apps/web/src/lib/mock/names.ts`:
```ts
export const HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"] as const;
export const DEM_NAM = ["Văn", "Đức", "Minh", "Quang", "Hữu", "Thành", "Công", "Xuân"] as const;
export const DEM_NU = ["Thị", "Ngọc", "Thu", "Thanh", "Phương"] as const;
export const TEN_NAM = ["An", "Bình", "Cường", "Dũng", "Hải", "Hùng", "Khánh", "Long", "Mạnh", "Nam", "Phong", "Quân", "Sơn", "Tài", "Thắng", "Trung", "Tuấn", "Việt"] as const;
export const TEN_NU = ["Anh", "Hà", "Hạnh", "Hương", "Lan", "Linh", "Mai", "Nga", "Thảo", "Trang"] as const;
export const TINH = ["Hà Nội", "Nam Định", "Thái Bình", "Nghệ An", "Thanh Hóa", "Hải Dương", "Bắc Ninh", "TP. Hồ Chí Minh", "Đồng Nai", "Long An", "Quảng Ngãi", "Bình Định"] as const;
export const DAN_TOC = ["Kinh", "Kinh", "Kinh", "Kinh", "Tày", "Mường"] as const;
export const NHOM_MAU = ["O", "A", "B", "AB"] as const;
export const KHEN_THUONG = ["Hoàn thành xuất sắc nhiệm vụ quý", "Phát hiện và ngăn chặn kẻ gian", "Hỗ trợ khách hàng xử lý sự cố cháy nhỏ", "Nhân viên tiêu biểu tháng"] as const;
export const KY_LUAT = ["Đi trễ ca trực nhiều lần", "Không mặc đúng trang phục quy định", "Rời vị trí trực không báo cáo"] as const;
```

- [ ] **Step 4: Cài đặt `seed.ts`**

`apps/web/src/lib/mock/seed.ts` – hàm thuần, chỉ phụ thuộc `rng` và `now`:
```ts
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import { computeSlotStatus, generateSlots } from "@/lib/domain/patrol";
import type {
  AppUser, ChecklistTemplate, Employee, EmployeeDocument, PatrolPoint, PatrolSchedule, PatrolSubmission, Qualification, SiteAssignment,
} from "@/lib/domain/types";
import { DEMO_SEED, DEMO_TOKENS, IDS } from "./fixtures";
import { DAN_TOC, DEM_NAM, DEM_NU, HO, KHEN_THUONG, KY_LUAT, NHOM_MAU, TEN_NAM, TEN_NU, TINH } from "./names";
import { placeholderPhoto, sha256Hex } from "./photo";
import { createRng } from "./prng";
import type { Db } from "./store";

const pad = (n: number, w = 4) => String(n).padStart(w, "0");

export function createSeedData(opts: { seed?: number; now: Date }): Db {
  const rng = createRng(opts.seed ?? DEMO_SEED);
  const now = opts.now;
  const today = toVnDate(now);
  const yesterday = addDays(today, -1);
  const S = IDS.sites;

  const db: Db = {
    now, seq: 1000,
    branches: [
      { id: IDS.branches.hn, code: "HN", name: "Chi nhánh Hà Nội", address: "Cầu Giấy, Hà Nội", phone: "024 0000 0001", active: true },
      { id: IDS.branches.hcm, code: "HCM", name: "Chi nhánh TP. Hồ Chí Minh", address: "Quận 3, TP. Hồ Chí Minh", phone: "028 0000 0002", active: true },
    ],
    customers: [
      { id: "c-01", code: "KH01", name: "An Phú Land (demo)", taxCode: "0100000001", address: "Hà Nội", branchId: IDS.branches.hn, status: "active" },
      { id: "c-02", code: "KH02", name: "Hòa Bình Mart (demo)", taxCode: "0100000002", address: "Hà Nội", branchId: IDS.branches.hn, status: "active" },
      { id: "c-03", code: "KH03", name: "Trường Quốc tế Ánh Dương (demo)", taxCode: "0300000003", address: "TP. Hồ Chí Minh", branchId: IDS.branches.hcm, status: "active" },
    ],
    contacts: [
      { id: "cc-01", customerId: "c-01", fullName: "Trần Minh Khôi", jobTitle: "Trưởng ban quản lý tòa nhà", email: "khoi.tran@example.com", phone: "0910000001", receiveDailyReport: true, receiveSurvey: true },
      { id: "cc-02", customerId: "c-02", fullName: "Lê Thu Hà", jobTitle: "Giám đốc vận hành", email: "ha.le@example.com", phone: "0910000002", receiveDailyReport: true, receiveSurvey: true },
      { id: "cc-03", customerId: "c-03", fullName: "Phạm Quốc Bảo", jobTitle: "Trưởng phòng hành chính", email: "bao.pham@example.com", phone: "0910000003", receiveDailyReport: true, receiveSurvey: false },
    ],
    projects: [
      { id: IDS.projects.p1, code: "DA01", customerId: "c-01", branchId: IDS.branches.hn, name: "Bảo vệ tòa nhà An Phú 2026", serviceType: "Tòa nhà, căn hộ", startDate: "2026-01-01", endDate: "2026-12-31", status: "active" },
      { id: IDS.projects.p2, code: "DA02", customerId: "c-02", branchId: IDS.branches.hn, name: "Bảo vệ chuỗi siêu thị Hòa Bình", serviceType: "Siêu thị", startDate: "2026-01-01", endDate: null, status: "active" },
      { id: IDS.projects.p3, code: "DA03", customerId: "c-03", branchId: IDS.branches.hcm, name: "Bảo vệ trường Ánh Dương", serviceType: "Trường học", startDate: "2026-01-01", endDate: null, status: "active" },
    ],
    sites: [
      { id: S.s1, code: "S01", customerId: "c-01", branchId: IDS.branches.hn, name: "An Phú Tower (demo)", address: "Cầu Giấy, Hà Nội", lat: 21.03, lng: 105.79, status: "active" },
      { id: S.s2, code: "S02", customerId: "c-01", branchId: IDS.branches.hn, name: "An Phú Riverside (demo)", address: "Long Biên, Hà Nội", lat: 21.04, lng: 105.88, status: "active" },
      { id: S.s3, code: "S03", customerId: "c-02", branchId: IDS.branches.hn, name: "Hòa Bình Mart Cầu Giấy (demo)", address: "Cầu Giấy, Hà Nội", lat: 21.03, lng: 105.8, status: "active" },
      { id: S.s4, code: "S04", customerId: "c-02", branchId: IDS.branches.hcm, name: "Hòa Bình Mart Quận 7 (demo)", address: "Quận 7, TP. Hồ Chí Minh", lat: 10.73, lng: 106.72, status: "active" },
      { id: S.s5, code: "S05", customerId: "c-03", branchId: IDS.branches.hcm, name: "Trường Ánh Dương (demo)", address: "Thủ Đức, TP. Hồ Chí Minh", lat: 10.85, lng: 106.77, status: "active" },
    ],
    projectSites: [
      { projectId: IDS.projects.p1, siteId: S.s1, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p1, siteId: S.s2, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p2, siteId: S.s3, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p2, siteId: S.s4, fromDate: "2026-01-01", toDate: null },
      { projectId: IDS.projects.p3, siteId: S.s5, fromDate: "2026-01-01", toDate: null },
    ],
    employees: [], employeeContacts: [], qualifications: [], documents: [], assignments: [], conduct: [], laborContracts: [], courseResults: [],
    users: [], patrolPoints: [], checklists: [], schedules: [], slots: [], slotDates: new Set(), submissions: [], incidents: [],
    dailyReports: [], accessLinks: [], audit: [], exports: [],
  };

  const projectOf = (siteId: string) => db.projectSites.find((ps) => ps.siteId === siteId)!.projectId;
  const branchOf = (siteId: string) => db.sites.find((s) => s.id === siteId)!.branchId;
  const randDate = (fromYear: number, toYear: number) => `${rng.int(fromYear, toYear)}-${pad(rng.int(1, 12), 2)}-${pad(rng.int(1, 28), 2)}`;

  // --- Nhân viên: 5 mục tiêu × (1 chỉ huy + 6 bảo vệ) = 35, + 5 văn phòng
  const siteIds = Object.values(S);
  const plan: { siteId: string | null; role: "commander" | "guard" | "office"; title: string }[] = [];
  for (const siteId of siteIds) {
    plan.push({ siteId, role: "commander", title: "Chỉ huy mục tiêu" });
    for (let i = 0; i < 6; i++) plan.push({ siteId, role: "guard", title: "Nhân viên bảo vệ" });
  }
  // Đảm bảo NV0002–NV0005 là bảo vệ để các ca kiểm thử tuân thủ có nghĩa: thứ tự trên đã cho NV0002..NV0007 là bảo vệ s-01
  for (const title of ["Chuyên viên nhân sự", "Kế toán tiền lương", "Quản lý chi nhánh Hà Nội", "Quản lý chi nhánh HCM", "Điều phối viên"]) plan.push({ siteId: null, role: "office", title });

  plan.forEach((p, idx) => {
    const n = idx + 1;
    const male = p.role !== "office" || rng.chance(0.5);
    const fullName = `${rng.pick(HO)} ${male ? rng.pick(DEM_NAM) : rng.pick(DEM_NU)} ${male ? rng.pick(TEN_NAM) : rng.pick(TEN_NU)}`;
    const id = `e-${pad(n)}`;
    const branchId = p.siteId ? branchOf(p.siteId) : n % 2 ? IDS.branches.hn : IDS.branches.hcm;
    const hireDate = randDate(2018, 2025);
    const province = rng.pick(TINH);
    const e: Employee = {
      id, code: `NV${pad(n)}`, userId: null, branchId, fullName, gender: male ? "male" : "female",
      dob: randDate(1975, 2003), birthPlace: province, hometown: rng.pick(TINH), ethnicity: rng.pick(DAN_TOC), nationality: "Việt Nam",
      idNumber: `999${pad(rng.int(0, 999_999_999), 9)}`, idIssueDate: randDate(2021, 2024), idIssuePlace: "Cục CS QLHC về TTXH",
      socialInsuranceNo: `79${pad(rng.int(0, 99_999_999), 8)}`, phone: `09${pad(rng.int(0, 99_999_999), 8)}`, email: p.role === "office" ? `nv${pad(n)}@example.com` : null,
      permanentAddress: `${province}`, currentAddress: branchId === IDS.branches.hn ? "Hà Nội" : "TP. Hồ Chí Minh",
      educationLevel: rng.pick(["lower_secondary", "upper_secondary", "upper_secondary", "vocational", "college"] as const),
      professionalLevel: p.role === "office" ? "Cử nhân" : null,
      heightCm: rng.int(158, 182), weightKg: rng.int(52, 85), bloodType: rng.pick(NHOM_MAU), healthCheckDate: randDate(2025, 2026),
      photoUrl: null, jobTitle: p.title, hireDate, terminationDate: null, terminationReason: null, status: "active",
    };
    if (e.code === "NV0034") Object.assign(e, { status: "terminated", terminationDate: "2026-10-31", terminationReason: "Nghỉ việc theo nguyện vọng" });
    if (e.code === "NV0035") e.status = "on_leave";
    if (e.code === "NV0004") e.healthCheckDate = null;
    db.employees.push(e);

    db.employeeContacts.push(
      { id: `ec-${n}-1`, employeeId: id, kind: "emergency", relation: male ? "Vợ" : "Chồng", fullName: `${rng.pick(HO)} ${rng.pick(DEM_NU)} ${rng.pick(TEN_NU)}`, birthYear: null, occupation: null, phone: `09${pad(rng.int(0, 99_999_999), 8)}`, address: null },
      { id: `ec-${n}-2`, employeeId: id, kind: "family", relation: "Bố", fullName: `${e.fullName.split(" ")[0]} ${rng.pick(DEM_NAM)} ${rng.pick(TEN_NAM)}`, birthYear: rng.int(1945, 1970), occupation: "Làm ruộng", phone: null, address: e.hometown },
      { id: `ec-${n}-3`, employeeId: id, kind: "family", relation: "Mẹ", fullName: `${rng.pick(HO)} Thị ${rng.pick(TEN_NU)}`, birthYear: rng.int(1948, 1972), occupation: "Nội trợ", phone: null, address: e.hometown },
    );

    if (p.role !== "office") {
      const issue = randDate(2022, 2025);
      let expiry = `${Number(issue.slice(0, 4)) + 5}${issue.slice(4)}`;
      if (e.code === "NV0002") expiry = addDays(today, 20);
      if (e.code === "NV0003") expiry = addDays(today, -10);
      const q: Qualification = { id: `q-${n}-nvbv`, employeeId: id, qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: `NVBV-${pad(n, 5)}`, issuer: "Phòng PC06", issueDate: issue, expiryDate: expiry };
      db.qualifications.push(q);
    }
    if (rng.chance(0.3)) db.qualifications.push({ id: `q-${n}-pccc`, employeeId: id, qualType: "certificate", name: "Chứng nhận huấn luyện PCCC", docNo: null, issuer: "Cảnh sát PCCC", issueDate: randDate(2023, 2025), expiryDate: null });

    const docs: EmployeeDocument[] = [{ id: `d-${n}-cccd`, employeeId: id, docType: "id_card", docNo: e.idNumber, issueDate: e.idIssueDate, expiryDate: null, fileName: `cccd-${e.code}.pdf` }];
    if (e.code !== "NV0004") docs.push({ id: `d-${n}-sk`, employeeId: id, docType: "health_check", docNo: null, issueDate: e.healthCheckDate, expiryDate: null, fileName: `kham-suc-khoe-${e.code}.pdf` });
    if (e.code !== "NV0005") docs.push({ id: `d-${n}-lltp`, employeeId: id, docType: "judicial_record", docNo: null, issueDate: randDate(2023, 2025), expiryDate: null, fileName: `ly-lich-tu-phap-${e.code}.pdf` });
    db.documents.push(...docs);

    db.laborContracts.push({
      id: `lc-${n}`, employeeId: id, contractNo: `${pad(n, 3)}/2025/HĐLĐ`, laborType: rng.chance(0.6) ? "definite" : "indefinite",
      signedDate: hireDate, effectiveFrom: hireDate, effectiveTo: null, status: e.status === "terminated" ? "terminated" : "active",
    });

    if (p.siteId) {
      const a: SiteAssignment = { id: `sa-${n}`, employeeId: id, siteId: p.siteId, projectId: projectOf(p.siteId), assignmentRole: p.role === "commander" ? "commander" : "guard", startDate: "2026-01-01", endDate: null, note: null };
      if (e.status !== "terminated") db.assignments.push(a);
      if (rng.chance(0.4)) {
        const other = rng.pick(siteIds.filter((s) => s !== p.siteId));
        db.assignments.push({ id: `sa-${n}-old`, employeeId: id, siteId: other, projectId: projectOf(other), assignmentRole: "guard", startDate: "2025-03-01", endDate: "2025-12-31", note: "Điều động theo nhu cầu" });
      }
    }

    for (const [code, name] of [["VH01", "Văn hóa công ty"], ["KL01", "Kỷ luật và nội quy"], ["NV01", "Nghiệp vụ tuần tra"]] as const) {
      const done = rng.chance(0.75);
      const score = done ? rng.int(55, 100) : null;
      db.courseResults.push({ id: `cr-${n}-${code}`, employeeId: id, courseCode: code, courseName: name, completedAt: done ? randDate(2025, 2026) : null, bestScore: score, passed: score !== null && score >= 70 });
    }
  });

  // Đảm bảo NV0034 (đã nghỉ việc) không làm mục tiêu nào thiếu người: thay bằng một assignment cho NV0036 (văn phòng) nếu cần
  for (const site of db.sites) {
    const guards = db.assignments.filter((a) => a.siteId === site.id && a.endDate === null && a.assignmentRole === "guard");
    if (guards.length < 6) {
      const spare = db.employees.find((e) => e.code === "NV0040")!;
      spare.jobTitle = "Nhân viên bảo vệ";
      spare.branchId = site.branchId;
      db.assignments.push({ id: `sa-fill-${site.id}`, employeeId: spare.id, siteId: site.id, projectId: projectOf(site.id), assignmentRole: "guard", startDate: "2026-11-01", endDate: null, note: "Bổ sung thay người nghỉ việc" });
      db.qualifications.push({ id: `q-fill-nvbv`, employeeId: spare.id, qualType: "security_guard_cert", name: "Chứng chỉ nghiệp vụ bảo vệ", docNo: "NVBV-00040", issuer: "Phòng PC06", issueDate: "2024-05-10", expiryDate: "2029-05-10" });
    }
  }

  for (let i = 0; i < 6; i++) {
    const e = rng.pick(db.employees);
    db.conduct.push({ id: `cd-r-${i}`, employeeId: e.id, kind: "reward", eventDate: randDate(2024, 2026), title: rng.pick(KHEN_THUONG), description: "Theo đề xuất của chỉ huy mục tiêu", decisionNo: `${pad(i + 1, 2)}/2026/QĐ-KT`, siteId: db.assignments.find((a) => a.employeeId === e.id)?.siteId ?? null });
  }
  for (let i = 0; i < 3; i++) {
    const e = rng.pick(db.employees);
    db.conduct.push({ id: `cd-d-${i}`, employeeId: e.id, kind: "discipline", eventDate: randDate(2024, 2026), title: rng.pick(KY_LUAT), description: "Khiển trách bằng văn bản", decisionNo: `${pad(i + 1, 2)}/2026/QĐ-KL`, siteId: db.assignments.find((a) => a.employeeId === e.id)?.siteId ?? null });
  }

  // --- Người dùng
  const empAt = (siteId: string, role: "commander" | "guard") => db.assignments.find((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === role)!.employeeId;
  const users: AppUser[] = [
    { id: IDS.users.admin, username: "admin", displayName: "Quản trị hệ thống", role: "admin", scope: { type: "company" }, employeeId: null },
    { id: IDS.users.managerHn, username: "quanly.hn", displayName: "Quản lý CN Hà Nội", role: "branch_manager", scope: { type: "branch", branchId: IDS.branches.hn }, employeeId: null },
    { id: IDS.users.hr, username: "nhansu", displayName: "Phòng Nhân sự", role: "hr", scope: { type: "company" }, employeeId: null },
    { id: IDS.users.accountant, username: "ketoan", displayName: "Phòng Kế toán", role: "accountant", scope: { type: "company" }, employeeId: null },
    { id: IDS.users.commanderS1, username: "chihuy.s01", displayName: "", role: "site_commander", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "commander") },
    { id: IDS.users.guardS1, username: "baove.s01", displayName: "", role: "guard", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "guard") },
    { id: IDS.users.guardS4, username: "baove.s04", displayName: "", role: "guard", scope: { type: "site", siteId: S.s4 }, employeeId: empAt(S.s4, "guard") },
  ];
  for (const u of users) {
    if (!u.employeeId) continue;
    const e = db.employees.find((x) => x.id === u.employeeId)!;
    u.displayName = e.fullName;
    e.userId = u.id;
  }
  db.users = users;

  // --- Tuần tra
  const checklist: ChecklistTemplate = {
    id: "ck-01", name: "Checklist tuần tra cơ bản", version: 1,
    items: [
      { id: "ci-1", seq: 1, content: "Cửa/cổng đã khóa đúng quy định", required: true },
      { id: "ci-2", seq: 2, content: "Không có người lạ hoặc hành vi đáng ngờ", required: true },
      { id: "ci-3", seq: 3, content: "Không có dấu hiệu cháy, chập điện, rò rỉ", required: true },
      { id: "ci-4", seq: 4, content: "Thiết bị PCCC nguyên vẹn", required: false },
    ],
  };
  db.checklists.push(checklist);
  const pointNames = ["Cổng chính", "Bãi xe", "Kho/hầm kỹ thuật", "Hành lang tầng 1"];
  db.sites.forEach((site, si) => {
    pointNames.forEach((name, pi) => {
      const pt: PatrolPoint = { id: `pt-${si + 1}-${pi + 1}`, siteId: site.id, code: `${site.code}-P${pi + 1}`, name, instruction: `Kiểm tra ${name.toLowerCase()}, chụp toàn cảnh khu vực.`, active: true };
      db.patrolPoints.push(pt);
      const base = { projectId: projectOf(site.id), siteId: site.id, patrolPointId: pt.id, checklistTemplateId: checklist.id, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], graceMinutes: 10, minPhotos: 1, effectiveFrom: "2026-01-01", effectiveTo: null };
      const schedules: PatrolSchedule[] = [
        { ...base, id: `sch-${pt.id}-dem`, windowStart: "22:00", windowEnd: "06:00", intervalMinutes: 60 },
        { ...base, id: `sch-${pt.id}-ngay`, windowStart: "06:00", windowEnd: "22:00", intervalMinutes: 120 },
      ];
      db.schedules.push(...schedules);
    });
  });

  for (const date of [yesterday, today]) {
    for (const sch of db.schedules) db.slots.push(...generateSlots(sch, date));
    db.slotDates.add(date);
  }

  let subSeq = 0;
  for (const slot of db.slots) {
    if (Date.parse(slot.graceUntil) >= now.getTime()) continue;
    const r = rng.next();
    if (r >= 0.95) continue; // bỏ sót
    const guards = db.assignments.filter((a) => a.siteId === slot.siteId && a.endDate === null);
    const by = rng.pick(guards).employeeId;
    const late = r >= 0.85 && r < 0.92;
    const unsafe = r >= 0.92;
    const capturedMs = late
      ? Date.parse(slot.dueAt) + rng.int(1, 9) * 60_000
      : Date.parse(slot.opensAt) + rng.int(5, 55) * ((Date.parse(slot.dueAt) - Date.parse(slot.opensAt)) / 60);
    const captured = new Date(capturedMs);
    const point = db.patrolPoints.find((p) => p.id === slot.patrolPointId)!;
    const photo = placeholderPhoto(`${point.code} · ${toIsoVn(captured).slice(0, 16).replace("T", " ")}`, 150 + (subSeq % 60));
    const sub: PatrolSubmission = {
      id: `ps-${++subSeq}`, slotId: slot.id, employeeId: by, capturedAtDevice: toIsoVn(captured),
      receivedAtServer: toIsoVn(new Date(capturedMs + rng.int(5, 90) * 1000)),
      overallResult: unsafe ? "unsafe" : "safe", note: unsafe ? "Phát hiện cửa kho không khóa, đã khóa lại và báo chỉ huy." : null,
      photoHashes: [sha256Hex(photo)], photoUrls: [photo],
      answers: checklist.items.map((it) => ({ itemId: it.id, result: unsafe && it.id === "ci-1" ? "unsafe" : "safe" })),
      nearDuplicate: false,
    };
    db.submissions.push(sub);
    if (unsafe) {
      db.incidents.push({ id: `inc-${subSeq}`, siteId: slot.siteId, projectId: slot.projectId, submissionId: sub.id, reportedBy: by, occurredAt: sub.capturedAtDevice, severity: "medium", incidentType: "Không an toàn khi tuần tra", description: sub.note!, status: rng.chance(0.5) ? "open" : "resolved" });
    }
  }

  // --- Báo cáo ngày hôm qua và link KH
  for (const site of db.sites) {
    db.dailyReports.push({
      id: `dr-${site.code}-${yesterday}`, siteId: site.id, projectId: projectOf(site.id), reportDate: yesterday,
      status: site.id === S.s1 ? "approved" : "draft", approvedBy: site.id === S.s1 ? IDS.users.managerHn : null,
      approvedAt: site.id === S.s1 ? toIsoVn(new Date(now.getTime() - 12 * 3_600_000)) : null,
      commanderNote: site.id === S.s1 ? "Ca trực ổn định, đã xử lý 1 cửa kho chưa khóa." : null,
    });
  }
  const contactOf = (siteId: string) => db.contacts.find((c) => c.customerId === db.sites.find((s) => s.id === siteId)!.customerId)!.id;
  const link = (token: string, siteId: string, expiresInDays: number, revoked: boolean) => ({
    id: `al-${siteId}`, tokenHash: sha256Hex(token), purpose: "daily_report" as const, customerContactId: contactOf(siteId), projectId: projectOf(siteId), siteId,
    reportDate: yesterday, expiresAt: toIsoVn(new Date(now.getTime() + expiresInDays * 86_400_000)), revokedAt: revoked ? toIsoVn(new Date(now.getTime() - 3_600_000)) : null,
  });
  db.accessLinks.push(link(DEMO_TOKENS.s1Yesterday, S.s1, 7, false), link(DEMO_TOKENS.s3Revoked, S.s3, 7, true), link(DEMO_TOKENS.s2Expired, S.s2, -1, false));

  // Sanity: không còn ô "upcoming" ở hôm qua
  void computeSlotStatus;
  return db;
}
```
Ghi chú cho người thực hiện: nếu test "mỗi mục tiêu có đúng 1 chỉ huy và 6 bảo vệ" fail do NV0034 nằm ở mục tiêu khác s-05, khối "Đảm bảo NV0034…" đã xử lý bằng cách bổ sung NV0040; nếu NV0040 bị dùng ở hai mục tiêu thì đổi sang lấy nhân viên văn phòng chưa dùng kế tiếp (`NV0039`, `NV0038`…) cho mỗi mục tiêu thiếu, mỗi người chỉ một mục tiêu. Xóa dòng `void computeSlotStatus;` và import nếu lint báo không dùng.

- [ ] **Step 5: Cài đặt `store.ts`**

`apps/web/src/lib/mock/store.ts`:
```ts
import { generateSlots } from "@/lib/domain/patrol";
import type {
  AccessLink, AppUser, AuditEntry, Branch, ChecklistTemplate, ConductRecord, CourseResult, Customer, CustomerContact, DailyReport,
  Employee, EmployeeContact, EmployeeDocument, ISODate, Incident, LaborContract, PatrolPoint, PatrolSchedule, PatrolSlot,
  PatrolSubmission, ProfileExport, Project, ProjectSite, Qualification, Site, SiteAssignment,
} from "@/lib/domain/types";
import { createSeedData } from "./seed";

export interface Db {
  now: Date | null; seq: number;
  branches: Branch[]; customers: Customer[]; contacts: CustomerContact[]; projects: Project[]; sites: Site[]; projectSites: ProjectSite[];
  employees: Employee[]; employeeContacts: EmployeeContact[]; qualifications: Qualification[]; documents: EmployeeDocument[];
  assignments: SiteAssignment[]; conduct: ConductRecord[]; laborContracts: LaborContract[]; courseResults: CourseResult[];
  users: AppUser[]; patrolPoints: PatrolPoint[]; checklists: ChecklistTemplate[]; schedules: PatrolSchedule[];
  slots: PatrolSlot[]; slotDates: Set<string>; submissions: PatrolSubmission[]; incidents: Incident[];
  dailyReports: DailyReport[]; accessLinks: AccessLink[]; audit: AuditEntry[]; exports: ProfileExport[];
}

const g = globalThis as unknown as { __weberpDb?: Db };

export function getDb(): Db {
  if (!g.__weberpDb) {
    const db = createSeedData({ now: new Date() });
    db.now = null;
    g.__weberpDb = db;
  }
  return g.__weberpDb;
}

export function resetDb(opts: { now?: string | null } = {}): Db {
  const fixed = opts.now ? new Date(opts.now) : null;
  const db = createSeedData({ now: fixed ?? new Date() });
  db.now = fixed;
  g.__weberpDb = db;
  return db;
}

export function getNow(): Date {
  return getDb().now ?? new Date();
}

export function setNow(iso: string | null): void {
  getDb().now = iso ? new Date(iso) : null;
}

export function nextId(prefix: string): string {
  const db = getDb();
  db.seq += 1;
  return `${prefix}-${db.seq}`;
}

export function ensureSlotsFor(date: ISODate): void {
  const db = getDb();
  if (db.slotDates.has(date)) return;
  for (const sch of db.schedules) db.slots.push(...generateSlots(sch, date));
  db.slotDates.add(date);
}
```

- [ ] **Step 6: Cài đặt endpoint test**

`apps/web/src/app/api/test/reset/route.ts`:
```ts
import { NextResponse } from "next/server";
import { resetDb } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.E2E !== "1") return new NextResponse(null, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { now?: string | null };
  const db = resetDb({ now: body.now ?? null });
  return NextResponse.json({ ok: true, now: db.now?.toISOString() ?? null });
}
```

`apps/web/src/app/api/test/clock/route.ts`:
```ts
import { NextResponse } from "next/server";
import { setNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (process.env.E2E !== "1") return new NextResponse(null, { status: 404 });
  const body = (await req.json()) as { now: string | null };
  setNow(body.now);
  return NextResponse.json({ ok: true });
}
```

Tạo helper dùng chung cho E2E `apps/web/tests/e2e/helpers.ts`:
```ts
import type { APIRequestContext, Page } from "@playwright/test";
import { DEMO_NOW } from "@/lib/mock/fixtures";

export async function resetData(request: APIRequestContext, now: string = DEMO_NOW) {
  const res = await request.post("/api/test/reset", { data: { now } });
  if (!res.ok()) throw new Error(`reset thất bại: ${res.status()} (server phải chạy với E2E=1)`);
}

export async function setClock(request: APIRequestContext, now: string | null) {
  await request.post("/api/test/clock", { data: { now } });
}

/** Đăng nhập giả bằng cookie (Task 8 tạo cookie `weberp_uid`) */
export async function loginAs(page: Page, userId: string) {
  await page.context().addCookies([{ name: "weberp_uid", value: userId, url: page.context()["_options"]?.baseURL ?? "http://localhost:3100" }]);
}
```
Sửa `loginAs` dùng `test.info().project.use.baseURL` nếu truy cập `_options` không được TypeScript chấp nhận:
```ts
import { test } from "@playwright/test";
export async function loginAs(page: Page, userId: string) {
  const baseURL = test.info().project.use.baseURL!;
  await page.context().addCookies([{ name: "weberp_uid", value: userId, url: baseURL }]);
}
```
(Dùng phiên bản thứ hai; xóa phiên bản đầu.)

Test E2E endpoint `apps/web/tests/e2e/test-api.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { DEMO_NOW } from "@/lib/mock/fixtures";

test("reset trả về giờ cố định", async ({ request }) => {
  const res = await request.post("/api/test/reset", { data: { now: DEMO_NOW } });
  expect(res.status()).toBe(200);
  expect((await res.json()).now).toBe(new Date(DEMO_NOW).toISOString());
});
```

- [ ] **Step 7: Chạy unit test và E2E**

Run: `corepack pnpm test && corepack pnpm e2e --project=desktop tests/e2e/test-api.spec.ts`
Expected: unit PASS (seed + store + các task trước); E2E 1 passed.

Kiểm tra thủ công endpoint bị khóa khi không có E2E:
```bash
corepack pnpm build && (PORT=3200 corepack pnpm exec next start -p 3200 &) && sleep 5 && curl -s -o /dev/null -w "%{http_code}\n" -X POST localhost:3200/api/test/reset; kill %1
```
Expected: `404`.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/lib/mock apps/web/src/app/api apps/web/tests
git commit -m "feat(mock): dữ liệu giả có seed, kho bộ nhớ, đồng hồ giả và endpoint test (chỉ khi E2E=1)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Lớp dữ liệu – phiên đăng nhập, phạm vi xem, audit

**Files:**
- Create: `apps/web/src/lib/data/session.ts`, `scope.ts`, `audit.ts`, `errors.ts`
- Test: `apps/web/tests/unit/data-scope.test.ts`, `apps/web/tests/unit/audit.test.ts`

**Interfaces:**
- Consumes: store (Task 6), permissions (Task 5).
- Produces:
  - `session.ts` (server-only): `SESSION_COOKIE = "weberp_uid"`, `SCOPE_COOKIE = "weberp_scope"`; `getCurrentUser(): Promise<AppUser | null>`; `requireUser(perm?: Permission): Promise<AppUser>` – không đăng nhập → `redirect("/dang-nhap")`, thiếu quyền → `redirect("/khong-co-quyen")`; `getViewScope(user: AppUser): Promise<Scope>` – đọc cookie phạm vi, `narrowScope` theo phạm vi user.
  - `scope.ts` (thuần, test được không cần cookie): `siteBranch(db: Db, siteId: ID): ID | undefined`; `employeeTarget(db: Db, employeeId: ID): ScopeTarget` (chi nhánh + các mục tiêu đang điều động); `siteTarget(db: Db, siteId: ID): ScopeTarget`; `sitesInScope(db: Db, scope: Scope): Site[]`; `employeesInScope(db: Db, scope: Scope): Employee[]`; `scopeOptions(db: Db, user: AppUser): { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }[]`.
  - `audit.ts`: `recordAudit(db: Db, entry: Omit<AuditEntry, "id" | "occurredAt">): AuditEntry` (dùng `nextId("audit")`, `toIsoVn(getNow())`); `auditFor(db: Db, entityType: string, entityId: ID): AuditEntry[]` (mới nhất trước).
  - `errors.ts`: `class ForbiddenError extends Error`; `type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> }`.

- [ ] **Step 1: Viết test (fail)**

`apps/web/tests/unit/data-scope.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDb } from "@/lib/mock/store";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { employeeTarget, employeesInScope, scopeOptions, sitesInScope } from "@/lib/data/scope";

describe("scope", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chi nhánh HN có 3 mục tiêu", () => {
    expect(sitesInScope(getDb(), { type: "branch", branchId: IDS.branches.hn }).map((s) => s.id)).toEqual([IDS.sites.s1, IDS.sites.s2, IDS.sites.s3]);
  });
  it("phạm vi mục tiêu s1 chỉ thấy nhân viên đang điều động tại s1", () => {
    const list = employeesInScope(getDb(), { type: "site", siteId: IDS.sites.s1 });
    expect(list).toHaveLength(7);
    for (const e of list) expect(employeeTarget(getDb(), e.id).siteIds).toContain(IDS.sites.s1);
  });
  it("company thấy cả nhân viên đã nghỉ việc", () => {
    expect(employeesInScope(getDb(), { type: "company" })).toHaveLength(40);
  });
  it("lựa chọn phạm vi của quản lý HN không có chi nhánh HCM", () => {
    const user = getDb().users.find((u) => u.id === IDS.users.managerHn)!;
    const keys = scopeOptions(getDb(), user).map((o) => o.key);
    expect(keys).toContain(`branch:${IDS.branches.hn}`);
    expect(keys).toContain(`site:${IDS.sites.s1}`);
    expect(keys).not.toContain("company");
    expect(keys).not.toContain(`site:${IDS.sites.s4}`);
  });
});
```

`apps/web/tests/unit/audit.test.ts`:
```ts
import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDb } from "@/lib/mock/store";
import { DEMO_NOW } from "@/lib/mock/fixtures";
import { auditFor, recordAudit } from "@/lib/data/audit";

describe("audit", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));
  it("ghi và đọc lại theo đối tượng, mới nhất trước", () => {
    const db = getDb();
    recordAudit(db, { userId: "u1", action: "employee.create", entityType: "employee", entityId: "e-x", summary: "Tạo hồ sơ", before: null, after: { a: 1 } });
    recordAudit(db, { userId: "u1", action: "employee.update", entityType: "employee", entityId: "e-x", summary: "Sửa địa chỉ", before: { a: 1 }, after: { a: 2 } });
    const list = auditFor(db, "employee", "e-x");
    expect(list.map((x) => x.summary)).toEqual(["Sửa địa chỉ", "Tạo hồ sơ"]);
    expect(list[0]!.occurredAt).toBe("2026-12-10T21:30:00+07:00");
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt**

`apps/web/src/lib/data/errors.ts`:
```ts
export class ForbiddenError extends Error {
  constructor(message = "Bạn không có quyền thực hiện thao tác này.") { super(message); this.name = "ForbiddenError"; }
}
export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };
```

`apps/web/src/lib/data/scope.ts`:
```ts
import { inScope, scopeKey, type ScopeTarget } from "@/lib/domain/permissions";
import type { AppUser, Employee, ID, Scope, Site } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export function siteBranch(db: Db, siteId: ID): ID | undefined {
  return db.sites.find((s) => s.id === siteId)?.branchId;
}

export function employeeTarget(db: Db, employeeId: ID): ScopeTarget {
  const e = db.employees.find((x) => x.id === employeeId);
  return {
    branchId: e?.branchId ?? "",
    siteIds: db.assignments.filter((a) => a.employeeId === employeeId && a.endDate === null).map((a) => a.siteId),
  };
}

export function siteTarget(db: Db, siteId: ID): ScopeTarget {
  return { branchId: siteBranch(db, siteId) ?? "", siteIds: [siteId] };
}

export function sitesInScope(db: Db, scope: Scope): Site[] {
  return db.sites.filter((s) => inScope(scope, siteTarget(db, s.id)));
}

export function employeesInScope(db: Db, scope: Scope): Employee[] {
  return db.employees.filter((e) => inScope(scope, employeeTarget(db, e.id)));
}

export function scopeOptions(db: Db, user: AppUser): { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }[] {
  const out: { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }[] = [];
  if (user.scope.type === "company") out.push({ key: "company", label: "Toàn công ty", group: "Công ty" });
  for (const b of db.branches) {
    if (user.scope.type === "company" || (user.scope.type === "branch" && user.scope.branchId === b.id)) {
      out.push({ key: scopeKey({ type: "branch", branchId: b.id }), label: b.name, group: "Chi nhánh" });
    }
  }
  for (const s of sitesInScope(db, user.scope)) out.push({ key: scopeKey({ type: "site", siteId: s.id }), label: s.name, group: "Mục tiêu" });
  return out;
}
```

`apps/web/src/lib/data/audit.ts`:
```ts
import { toIsoVn } from "@/lib/domain/time";
import type { AuditEntry, ID } from "@/lib/domain/types";
import { getNow, nextId, type Db } from "@/lib/mock/store";

export function recordAudit(db: Db, entry: Omit<AuditEntry, "id" | "occurredAt">): AuditEntry {
  const full: AuditEntry = { ...entry, id: nextId("audit"), occurredAt: toIsoVn(getNow()) };
  db.audit.push(full);
  return full;
}

export function auditFor(db: Db, entityType: string, entityId: ID): AuditEntry[] {
  return db.audit.filter((a) => a.entityType === entityType && a.entityId === entityId).reverse();
}
```

`apps/web/src/lib/data/session.ts`:
```ts
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { can, narrowScope, parseScopeKey, type Permission } from "@/lib/domain/permissions";
import type { AppUser, Scope } from "@/lib/domain/types";
import { getDb } from "@/lib/mock/store";
import { siteBranch } from "./scope";

export const SESSION_COOKIE = "weberp_uid";
export const SCOPE_COOKIE = "weberp_scope";

export async function getCurrentUser(): Promise<AppUser | null> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  return id ? getDb().users.find((u) => u.id === id) ?? null : null;
}

export async function requireUser(perm?: Permission): Promise<AppUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/dang-nhap");
  if (perm && !can(user, perm)) redirect("/khong-co-quyen");
  return user;
}

export async function getViewScope(user: AppUser): Promise<Scope> {
  const raw = (await cookies()).get(SCOPE_COOKIE)?.value;
  const db = getDb();
  return narrowScope(user.scope, raw ? parseScopeKey(raw) : null, (id) => siteBranch(db, id));
}
```
Lưu ý: `scope.ts` và `audit.ts` **không** import `server-only` để unit test chạy được; chỉ `session.ts` và các file action/query trong 1b/1c có `import "server-only"`. Vitest không chạy được file có `server-only` → test chỉ nhắm vào hàm thuần.

- [ ] **Step 4: Chạy test → PASS.**

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/data apps/web/tests/unit
git commit -m "feat(data): phiên đăng nhập giả, phạm vi xem theo vai trò và audit log

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Đăng nhập giả, trang không có quyền, bộ chuyển vai trò

**Files:**
- Create: `apps/web/src/app/dang-nhap/page.tsx`, `apps/web/src/app/dang-nhap/actions.ts`, `apps/web/src/app/khong-co-quyen/page.tsx`
- Modify: `apps/web/src/app/page.tsx`
- Test: `apps/web/tests/e2e/auth.spec.ts`

**Interfaces:**
- Consumes: `SESSION_COOKIE`, `SCOPE_COOKIE`, `getCurrentUser` (Task 7); `ROLE_LABEL` (Task 5).
- Produces: server action `loginAs(formData: FormData)` (trường `userId`) → set cookie, xóa cookie phạm vi, `redirect(homeFor(role))`; `logout()` → xóa cookie, `redirect("/dang-nhap")`; `homeFor(role: RoleCode): string` – `guard` → `/m`, còn lại → `/tong-quan`. Trang `/` redirect theo phiên.

- [ ] **Step 1: Viết E2E (fail)**

`apps/web/tests/e2e/auth.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("chưa đăng nhập bị chuyển về trang đăng nhập", async ({ page }) => {
  await page.goto("/tong-quan");
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await expect(page.getByRole("heading", { name: "Đăng nhập bản demo" })).toBeVisible();
});

test("đăng nhập quản lý chi nhánh vào tổng quan", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByRole("button", { name: /Quản lý CN Hà Nội/ }).click();
  await expect(page).toHaveURL(/\/tong-quan$/);
  await expect(page.getByTestId("current-user")).toContainText("Quản lý CN Hà Nội");
});

test("đăng nhập bảo vệ vào app di động", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.locator(`button[value="${IDS.users.guardS1}"]`).click();
  await expect(page).toHaveURL(/\/m$/);
});

test("đăng xuất xóa phiên", async ({ page }) => {
  await page.goto("/dang-nhap");
  await page.getByRole("button", { name: /Quản trị hệ thống/ }).click();
  await page.getByTestId("user-menu").click();
  await page.getByRole("menuitem", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await page.goto("/tong-quan");
  await expect(page).toHaveURL(/\/dang-nhap$/);
});
```
Test thứ 2 và 4 cần topbar (Task 9) – chạy lại sau Task 9. Test bảo vệ cần route `/m` (đợt 1c) – tạm thời Task 8 tạo `apps/web/src/app/m/page.tsx` tối giản (`<h1>Hôm nay</h1>`, gọi `requireUser("patrol.submit")`); đợt 1c thay thế.

- [ ] **Step 2: Cài đặt action và trang**

`apps/web/src/app/dang-nhap/actions.ts`:
```ts
"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { RoleCode } from "@/lib/domain/types";
import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
import { getDb } from "@/lib/mock/store";

export async function homeFor(role: RoleCode): Promise<string> {
  return role === "guard" ? "/m" : "/tong-quan";
}

export async function loginAs(formData: FormData) {
  const userId = String(formData.get("userId") ?? "");
  const user = getDb().users.find((u) => u.id === userId);
  if (!user) redirect("/dang-nhap");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  jar.delete(SCOPE_COOKIE);
  redirect(await homeFor(user.role));
}

export async function logout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(SCOPE_COOKIE);
  redirect("/dang-nhap");
}
```

`apps/web/src/app/dang-nhap/page.tsx`:
```tsx
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { getDb } from "@/lib/mock/store";
import { loginAs } from "./actions";

export const metadata: Metadata = { title: "Đăng nhập" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const users = getDb().users;
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-lg bg-sidebar text-sidebar-primary"><ShieldCheck aria-hidden className="size-5" /></span>
        <div>
          <h1 className="text-xl font-semibold">Đăng nhập bản demo</h1>
          <p className="text-sm text-muted-foreground">Chọn một tài khoản để xem hệ thống theo vai trò. Toàn bộ dữ liệu là dữ liệu giả.</p>
        </div>
      </div>
      <form action={loginAs} className="grid gap-2">
        {users.map((u) => (
          <button key={u.id} name="userId" value={u.id} type="submit"
            className="flex items-center justify-between rounded-lg border bg-card px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <span>
              <span className="block font-medium">{u.displayName}</span>
              <span className="block text-sm text-muted-foreground">{ROLE_LABEL[u.role]} · {u.username}</span>
            </span>
            <span className="text-sm text-primary">Vào</span>
          </button>
        ))}
      </form>
    </main>
  );
}
```

`apps/web/src/app/khong-co-quyen/page.tsx`:
```tsx
import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Không có quyền truy cập" };

export default function Forbidden() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Lock aria-hidden className="size-8 text-muted-foreground" />
      <h1 className="text-xl font-semibold">Bạn không có quyền xem trang này</h1>
      <p className="text-sm text-muted-foreground">Trang này nằm ngoài vai trò hoặc phạm vi dữ liệu của tài khoản. Liên hệ quản trị hệ thống nếu bạn cần quyền.</p>
      <Button asChild><Link href="/">Về trang chính</Link></Button>
    </main>
  );
}
```

`apps/web/src/app/page.tsx`:
```tsx
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/data/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(!user ? "/dang-nhap" : user.role === "guard" ? "/m" : "/tong-quan");
}
```
Cập nhật `tests/unit/harness.test.ts` để import `@/lib/domain/format` thay cho `@/app/page` (vì page giờ dùng `server-only`):
```ts
const mod = await import("@/lib/domain/format");
expect(typeof mod.formatVnd).toBe("function");
```
và `tests/e2e/smoke.spec.ts` đổi thành: truy cập `/` → chuyển tới `/dang-nhap`, tiêu đề chứa "WebERP Bảo vệ".

- [ ] **Step 3: Chạy E2E test 1 và 3 → PASS** (`corepack pnpm e2e --project=desktop tests/e2e/auth.spec.ts -g "chưa đăng nhập|bảo vệ"`).

- [ ] **Step 4: Commit**

```bash
git add apps/web
git commit -m "feat(web): đăng nhập giả theo vai trò, trang không có quyền

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: App shell quản trị – sidebar, topbar, phạm vi, Cmd+K, giao diện tối

**Files:**
- Create: `apps/web/src/components/shell/nav-config.ts`, `app-sidebar.tsx`, `topbar.tsx`, `scope-switcher.tsx`, `command-menu.tsx`, `theme-toggle.tsx`, `user-menu.tsx`, `actions.ts`
- Create: `apps/web/src/app/(admin)/layout.tsx`, `apps/web/src/app/(admin)/tong-quan/page.tsx` (tạm – 1b thay), `apps/web/src/app/(admin)/[...dangXayDung]/page.tsx`
- Create: `apps/web/src/components/patterns/page-header.tsx`
- Test: `apps/web/tests/unit/nav-config.test.ts`, `apps/web/tests/e2e/shell.spec.ts`

**Interfaces:**
- Consumes: session, scope (Task 7); permissions (Task 5); shadcn `sidebar`, `command`, `dropdown-menu`, `select`.
- Produces:
  - `nav-config.ts`: `interface NavItem { title: string; href: string; icon: LucideIcon; permission?: Permission; proposed?: boolean; batch: 1 | 2 | 3 }`; `interface NavGroup { label: string | null; items: NavItem[] }`; `NAV: NavGroup[]` (đúng bảng menu spec 4.1); `visibleNav(user: Pick<AppUser,"role">): NavGroup[]` (lọc theo quyền, bỏ nhóm rỗng); `findNav(pathname: string): NavItem | undefined` (khớp tiền tố dài nhất).
  - `actions.ts`: `setViewScope(key: string): Promise<void>` (ghi cookie `weberp_scope`, `revalidatePath("/", "layout")`).
  - `PageHeader({ title, description?, actions? })`.
  - Layout `(admin)` cung cấp `<SidebarProvider>`; mọi trang trong nhóm `(admin)` render trong `<main id="noi-dung">`.

`NAV` (href – batch – permission – proposed):

| Nhóm | Mục | href | batch | permission | proposed |
|---|---|---|---|---|---|
| null | Tổng quan | /tong-quan | 1 | dashboard.read | |
| Vận hành | Giám sát tuần tra | /tuan-tra | 1 | patrol.read | |
| | Sự cố & việc cần xử lý | /su-co | 2 | patrol.read | |
| | Báo cáo ngày | /bao-cao-ngay | 1 | report.read | |
| | Báo cáo tuần | /bao-cao-tuan | 2 | report.read | |
| Nhân sự | Hồ sơ nhân sự | /nhan-su | 1 | employee.read | |
| | Lý lịch | /nhan-su/ly-lich | 1 | profile.export | |
| | Sổ quản lý lao động | /nhan-su/so-quan-ly-lao-dong | 1 | labor_book.read | |
| | Đào tạo | /dao-tao | 2 | employee.read | |
| Ca & công | Phân ca | /phan-ca | 3 | employee.read | ✓ |
| | Chấm công | /cham-cong | 3 | employee.read | ✓ |
| | Lương | /luong | 3 | employee.read_sensitive | ✓ |
| Khách hàng | Khách hàng | /khach-hang | 2 | site.read | |
| | Dự án & mục tiêu | /muc-tieu | 1 | site.read | |
| | Khảo sát | /khao-sat | 2 | report.read | |
| | Hợp đồng | /hop-dong | 3 | employee.read_sensitive | ✓ |
| Hệ thống | Người dùng & phân quyền | /he-thong/nguoi-dung | 3 | system.admin | |
| | Audit log | /he-thong/audit-log | 3 | system.admin | |
| | Cài đặt | /he-thong/cai-dat | 3 | system.admin | |

Icon (lucide): LayoutDashboard, Footprints, Siren, FileText, ClipboardList, Users, IdCard, BookUser, GraduationCap, CalendarRange, Clock, Wallet, Building2, MapPin, MessageSquareHeart, FileSignature, UserCog, ScrollText, Settings.

- [ ] **Step 1: Viết unit test nav (fail)**

`apps/web/tests/unit/nav-config.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { findNav, NAV, visibleNav } from "@/components/shell/nav-config";

describe("nav-config", () => {
  it("có đúng 6 nhóm theo spec", () => {
    expect(NAV.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Ca & công", "Khách hàng", "Hệ thống"]);
  });
  it("chỉ huy mục tiêu không thấy Lương, Hợp đồng, Hệ thống", () => {
    const titles = visibleNav({ role: "site_commander" }).flatMap((g) => g.items.map((i) => i.title));
    expect(titles).toContain("Giám sát tuần tra");
    expect(titles).not.toContain("Lương");
    expect(titles).not.toContain("Hợp đồng");
    expect(visibleNav({ role: "site_commander" }).map((g) => g.label)).not.toContain("Hệ thống");
  });
  it("mục R8–R10 gắn nhãn đề xuất", () => {
    const proposed = NAV.flatMap((g) => g.items).filter((i) => i.proposed).map((i) => i.title);
    expect(proposed).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
  });
  it("findNav khớp tiền tố dài nhất", () => {
    expect(findNav("/nhan-su/ly-lich")?.title).toBe("Lý lịch");
    expect(findNav("/nhan-su/e-0001")?.title).toBe("Hồ sơ nhân sự");
  });
});
```

- [ ] **Step 2: Chạy, fail → cài `nav-config.ts`**

`apps/web/src/components/shell/nav-config.ts`:
```ts
import {
  BookUser, Building2, CalendarRange, ClipboardList, Clock, FileSignature, FileText, Footprints, GraduationCap, IdCard,
  LayoutDashboard, MapPin, MessageSquareHeart, ScrollText, Settings, Siren, UserCog, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { can, type Permission } from "@/lib/domain/permissions";
import type { AppUser } from "@/lib/domain/types";

export interface NavItem { title: string; href: string; icon: LucideIcon; permission?: Permission; proposed?: boolean; batch: 1 | 2 | 3 }
export interface NavGroup { label: string | null; items: NavItem[] }

export const NAV: NavGroup[] = [
  { label: null, items: [{ title: "Tổng quan", href: "/tong-quan", icon: LayoutDashboard, permission: "dashboard.read", batch: 1 }] },
  { label: "Vận hành", items: [
    { title: "Giám sát tuần tra", href: "/tuan-tra", icon: Footprints, permission: "patrol.read", batch: 1 },
    { title: "Sự cố & việc cần xử lý", href: "/su-co", icon: Siren, permission: "patrol.read", batch: 2 },
    { title: "Báo cáo ngày", href: "/bao-cao-ngay", icon: FileText, permission: "report.read", batch: 1 },
    { title: "Báo cáo tuần", href: "/bao-cao-tuan", icon: ClipboardList, permission: "report.read", batch: 2 },
  ] },
  { label: "Nhân sự", items: [
    { title: "Hồ sơ nhân sự", href: "/nhan-su", icon: Users, permission: "employee.read", batch: 1 },
    { title: "Lý lịch", href: "/nhan-su/ly-lich", icon: IdCard, permission: "profile.export", batch: 1 },
    { title: "Sổ quản lý lao động", href: "/nhan-su/so-quan-ly-lao-dong", icon: BookUser, permission: "labor_book.read", batch: 1 },
    { title: "Đào tạo", href: "/dao-tao", icon: GraduationCap, permission: "employee.read", batch: 2 },
  ] },
  { label: "Ca & công", items: [
    { title: "Phân ca", href: "/phan-ca", icon: CalendarRange, permission: "employee.read", proposed: true, batch: 3 },
    { title: "Chấm công", href: "/cham-cong", icon: Clock, permission: "employee.read", proposed: true, batch: 3 },
    { title: "Lương", href: "/luong", icon: Wallet, permission: "employee.read_sensitive", proposed: true, batch: 3 },
  ] },
  { label: "Khách hàng", items: [
    { title: "Khách hàng", href: "/khach-hang", icon: Building2, permission: "site.read", batch: 2 },
    { title: "Dự án & mục tiêu", href: "/muc-tieu", icon: MapPin, permission: "site.read", batch: 1 },
    { title: "Khảo sát", href: "/khao-sat", icon: MessageSquareHeart, permission: "report.read", batch: 2 },
    { title: "Hợp đồng", href: "/hop-dong", icon: FileSignature, permission: "employee.read_sensitive", proposed: true, batch: 3 },
  ] },
  { label: "Hệ thống", items: [
    { title: "Người dùng & phân quyền", href: "/he-thong/nguoi-dung", icon: UserCog, permission: "system.admin", batch: 3 },
    { title: "Audit log", href: "/he-thong/audit-log", icon: ScrollText, permission: "system.admin", batch: 3 },
    { title: "Cài đặt", href: "/he-thong/cai-dat", icon: Settings, permission: "system.admin", batch: 3 },
  ] },
];

export function visibleNav(user: Pick<AppUser, "role">): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || can(user, i.permission)) })).filter((g) => g.items.length > 0);
}

export function findNav(pathname: string): NavItem | undefined {
  return NAV.flatMap((g) => g.items)
    .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
```
Chạy lại test → PASS.

- [ ] **Step 3: Viết E2E shell (fail)**

`apps/web/tests/e2e/shell.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request }) => resetData(request));

test("sidebar theo vai trò: chỉ huy không có nhóm Hệ thống", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/tong-quan");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link", { name: "Giám sát tuần tra" })).toBeVisible();
  await expect(nav.getByText("Hệ thống")).toHaveCount(0);
});

test("mục đề xuất có nhãn Đề xuất", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await expect(page.getByRole("link", { name: /Lương.*Đề xuất/ })).toBeVisible();
});

test("đổi phạm vi được giữ sau khi tải lại", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await page.getByRole("combobox", { name: "Phạm vi dữ liệu" }).click();
  await page.getByRole("option", { name: "Chi nhánh TP. Hồ Chí Minh" }).click();
  await expect(page.getByRole("combobox", { name: "Phạm vi dữ liệu" })).toContainText("Chi nhánh TP. Hồ Chí Minh");
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Phạm vi dữ liệu" })).toContainText("Chi nhánh TP. Hồ Chí Minh");
});

test("Ctrl+K mở tìm nhanh và điều hướng", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("Tìm nhân viên, mục tiêu hoặc lệnh").fill("Hồ sơ nhân sự");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/nhan-su$/);
});

test("trang module chưa làm hiển thị đợt dự kiến", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/phan-ca");
  await expect(page.getByRole("heading", { name: "Phân ca" })).toBeVisible();
  await expect(page.getByText("Màn này thuộc đợt 3")).toBeVisible();
});

test("chuyển giao diện tối", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  await page.getByRole("button", { name: "Đổi giao diện sáng/tối" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});
```
(Ctrl+K: trên macOS dùng cùng phím vì Playwright Chromium chạy headless; component nghe cả `metaKey` và `ctrlKey`.)

- [ ] **Step 4: Cài đặt shell**

`apps/web/src/components/shell/actions.ts`:
```ts
"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { parseScopeKey } from "@/lib/domain/permissions";
import { SCOPE_COOKIE } from "@/lib/data/session";

export async function setViewScope(key: string) {
  if (!parseScopeKey(key)) return;
  (await cookies()).set(SCOPE_COOKIE, key, { httpOnly: true, sameSite: "lax", path: "/" });
  revalidatePath("/", "layout");
}
```

`apps/web/src/components/shell/app-sidebar.tsx`:
```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuBadge,
  SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { findNav, type NavGroup } from "./nav-config";

export function AppSidebar({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const active = findNav(pathname)?.href;
  return (
    <Sidebar collapsible="icon" aria-label="Điều hướng chính">
      <SidebarHeader>
        <Link href="/tong-quan" className="flex items-center gap-2 px-2 py-1.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"><ShieldCheck aria-hidden className="size-4" /></span>
          <span className="truncate font-semibold group-data-[collapsible=icon]:hidden">WebERP Bảo vệ</span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Điều hướng chính">
          {groups.map((g) => (
            <SidebarGroup key={g.label ?? "root"}>
              {g.label && <SidebarGroupLabel className="text-sidebar-muted">{g.label}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.items.map((item) => {
                    const isActive = item.href === active;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}
                          className="relative data-[active=true]:bg-sidebar-accent data-[active=true]:before:absolute data-[active=true]:before:inset-y-1 data-[active=true]:before:left-0 data-[active=true]:before:w-0.5 data-[active=true]:before:rounded-full data-[active=true]:before:bg-sidebar-primary">
                          <Link href={item.href} aria-current={isActive ? "page" : undefined}>
                            <item.icon aria-hidden />
                            <span>{item.title}{item.proposed && <span className="sr-only"> (Đề xuất)</span>}</span>
                          </Link>
                        </SidebarMenuButton>
                        {item.proposed && <SidebarMenuBadge aria-hidden className="text-[10px] text-sidebar-muted">Đề xuất</SidebarMenuBadge>}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
```
Lưu ý: shadcn `Sidebar` có thể đã render phần tử bao; nếu E2E thấy hai landmark "Điều hướng chính" (strict mode lỗi), bỏ `aria-label` trên `<Sidebar>` và giữ trên `<nav>`.

`apps/web/src/components/shell/scope-switcher.tsx`:
```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setViewScope } from "./actions";

export interface ScopeOption { key: string; label: string; group: "Công ty" | "Chi nhánh" | "Mục tiêu" }

export function ScopeSwitcher({ options, value }: { options: ScopeOption[]; value: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const groups = ["Công ty", "Chi nhánh", "Mục tiêu"] as const;
  return (
    <Select value={value} disabled={pending} onValueChange={(key) => start(async () => { await setViewScope(key); router.refresh(); })}>
      <SelectTrigger aria-label="Phạm vi dữ liệu" className="h-8 w-[15rem] max-w-[45vw]"><SelectValue /></SelectTrigger>
      <SelectContent>
        {groups.map((g) => {
          const items = options.filter((o) => o.group === g);
          if (!items.length) return null;
          return (
            <SelectGroup key={g}>
              <SelectLabel>{g}</SelectLabel>
              {items.map((o) => <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>)}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
```

`apps/web/src/components/shell/command-menu.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import type { NavGroup } from "./nav-config";

export interface CommandEntity { id: string; label: string; hint: string; href: string; group: "Nhân viên" | "Mục tiêu" }
export interface CommandAction { label: string; href: string }

export function CommandMenu({ nav, entities, actions }: { nav: NavGroup[]; entities: CommandEntity[]; actions: CommandAction[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const go = (href: string) => { setOpen(false); router.push(href); };
  return (
    <>
      <Button variant="outline" size="sm" className="h-8 gap-2 text-muted-foreground" onClick={() => setOpen(true)}>
        <Search aria-hidden className="size-4" /><span className="hidden md:inline">Tìm nhanh</span>
        <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[11px] md:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Tìm nhanh" description="Tìm nhân viên, mục tiêu hoặc chạy lệnh">
        <CommandInput placeholder="Tìm nhân viên, mục tiêu hoặc lệnh" />
        <CommandList>
          <CommandEmpty>Không tìm thấy kết quả phù hợp.</CommandEmpty>
          <CommandGroup heading="Lệnh">
            {actions.map((a) => <CommandItem key={a.href} value={a.label} onSelect={() => go(a.href)}>{a.label}</CommandItem>)}
          </CommandGroup>
          <CommandGroup heading="Đi tới">
            {nav.flatMap((g) => g.items).map((i) => (
              <CommandItem key={i.href} value={i.title} onSelect={() => go(i.href)}><i.icon aria-hidden />{i.title}</CommandItem>
            ))}
          </CommandGroup>
          {(["Nhân viên", "Mục tiêu"] as const).map((group) => (
            <CommandGroup key={group} heading={group}>
              {entities.filter((e) => e.group === group).map((e) => (
                <CommandItem key={e.id} value={`${e.label} ${e.hint}`} onSelect={() => go(e.href)}>
                  <span>{e.label}</span><span className="ml-auto font-mono text-xs text-muted-foreground">{e.hint}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
```

`apps/web/src/components/shell/theme-toggle.tsx`:
```tsx
"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon" className="size-8" aria-label="Đổi giao diện sáng/tối" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun aria-hidden className="size-4 dark:hidden" /><Moon aria-hidden className="hidden size-4 dark:block" />
    </Button>
  );
}
```

`apps/web/src/components/shell/user-menu.tsx`:
```tsx
"use client";
import { ChevronDown, LogOut, Repeat } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { logout } from "@/app/dang-nhap/actions";

export function UserMenu({ name, roleLabel }: { name: string; roleLabel: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-2" data-testid="user-menu">
          <span data-testid="current-user" className="max-w-[10rem] truncate">{name}</span>
          <ChevronDown aria-hidden className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal"><span className="block font-medium">{name}</span><span className="text-xs text-muted-foreground">{roleLabel}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/dang-nhap"><Repeat aria-hidden />Đổi vai trò demo</Link></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => { void logout(); }}><LogOut aria-hidden />Đăng xuất</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

`apps/web/src/components/shell/topbar.tsx`:
```tsx
"use client";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { CommandMenu, type CommandAction, type CommandEntity } from "./command-menu";
import { findNav, type NavGroup } from "./nav-config";
import { ScopeSwitcher, type ScopeOption } from "./scope-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";

export function Topbar(props: { nav: NavGroup[]; scopeOptions: ScopeOption[]; scopeValue: string; entities: CommandEntity[]; actions: CommandAction[]; userName: string; roleLabel: string }) {
  const pathname = usePathname();
  const current = findNav(pathname);
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <SidebarTrigger aria-label="Thu gọn/mở thanh bên" />
      <Separator orientation="vertical" className="h-5" />
      <span className="hidden truncate text-sm font-medium sm:inline">{current?.title ?? ""}</span>
      <div className="ml-auto flex items-center gap-2">
        <ScopeSwitcher options={props.scopeOptions} value={props.scopeValue} />
        <CommandMenu nav={props.nav} entities={props.entities} actions={props.actions} />
        <ThemeToggle />
        <UserMenu name={props.userName} roleLabel={props.roleLabel} />
      </div>
    </header>
  );
}
```

`apps/web/src/components/patterns/page-header.tsx`:
```tsx
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
```

`apps/web/src/app/(admin)/layout.tsx`:
```tsx
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { visibleNav } from "@/components/shell/nav-config";
import { Topbar } from "@/components/shell/topbar";
import { can, ROLE_LABEL, scopeKey } from "@/lib/domain/permissions";
import { getViewScope, requireUser } from "@/lib/data/session";
import { employeesInScope, scopeOptions, sitesInScope } from "@/lib/data/scope";
import { getDb } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role === "guard") {
    const { redirect } = await import("next/navigation");
    redirect("/m");
  }
  const db = getDb();
  const scope = await getViewScope(user);
  const nav = visibleNav(user);
  const entities = [
    ...(can(user, "employee.read") ? employeesInScope(db, scope).map((e) => ({ id: e.id, label: e.fullName, hint: e.code, href: `/nhan-su/${e.id}`, group: "Nhân viên" as const })) : []),
    ...(can(user, "site.read") ? sitesInScope(db, scope).map((s) => ({ id: s.id, label: s.name, hint: s.code, href: `/muc-tieu/${s.id}`, group: "Mục tiêu" as const })) : []),
  ];
  const actions = [
    ...(can(user, "employee.write") ? [{ label: "Tạo hồ sơ nhân sự", href: "/nhan-su/moi" }] : []),
    ...(can(user, "profile.export") ? [{ label: "Xuất lý lịch", href: "/nhan-su/ly-lich" }] : []),
  ];
  return (
    <SidebarProvider>
      <AppSidebar groups={nav} />
      <SidebarInset>
        <Topbar nav={nav} scopeOptions={scopeOptions(db, user)} scopeValue={scopeKey(scope)} entities={entities} actions={actions} userName={user.displayName} roleLabel={ROLE_LABEL[user.role]} />
        <main id="noi-dung" className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
```
(Dùng `import { redirect } from "next/navigation"` ở đầu file thay cho dynamic import nếu lint không phàn nàn – kết quả như nhau.)

`apps/web/src/app/(admin)/tong-quan/page.tsx` (tạm):
```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { requireUser } from "@/lib/data/session";

export default async function Page() {
  await requireUser("dashboard.read");
  return <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />;
}
```

`apps/web/src/app/(admin)/[...dangXayDung]/page.tsx`:
```tsx
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { PageHeader } from "@/components/patterns/page-header";
import { findNav } from "@/components/shell/nav-config";
import { can } from "@/lib/domain/permissions";
import { requireUser } from "@/lib/data/session";

export default async function ComingSoon({ params }: { params: Promise<{ dangXayDung: string[] }> }) {
  const { dangXayDung } = await params;
  const item = findNav(`/${dangXayDung.join("/")}`);
  if (!item || item.batch === 1) notFound();
  const user = await requireUser();
  if (item.permission && !can(user, item.permission)) {
    const { redirect } = await import("next/navigation");
    redirect("/khong-co-quyen");
  }
  return (
    <>
      <PageHeader title={item.title} description={item.proposed ? "Module đề xuất – khách hàng chưa yêu cầu." : undefined} />
      <div className="grid place-items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-16 text-center">
        <Construction aria-hidden className="size-8 text-muted-foreground" />
        <p className="font-medium">Màn này thuộc đợt {item.batch}</p>
        <p className="max-w-md text-sm text-muted-foreground">Thiết kế đã có trong spec. Màn sẽ được dựng ở đợt {item.batch} theo kế hoạch.</p>
      </div>
    </>
  );
}
```

- [ ] **Step 5: Chạy E2E shell + auth → PASS**

Run: `corepack pnpm e2e --project=desktop tests/e2e/shell.spec.ts tests/e2e/auth.spec.ts`
Expected: tất cả passed. Mở `corepack pnpm dev`, đăng nhập admin, tự kiểm tra: sidebar xanh rêu, vạch vàng đồng ở mục đang chọn, thu gọn bằng Ctrl+B, mobile (390px) sidebar thành ngăn kéo.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(shell): sidebar theo vai trò, bộ chọn phạm vi, Ctrl+K, giao diện tối

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Pattern StatusChip và DataTable (lọc, tìm, cột, mật độ, chế độ xem, thao tác hàng loạt, xem nhanh)

**Files:**
- Create: `apps/web/src/components/patterns/status-chip.tsx`, `status-config.ts`
- Create: `apps/web/src/components/patterns/data-table/data-table.tsx`, `faceted-filter.tsx`, `view-options.tsx`, `saved-views.tsx`, `use-table-url-state.ts`, `index.ts`
- Test: `apps/web/tests/component/status-chip.test.tsx`, `apps/web/tests/component/data-table.test.tsx`

**Interfaces:**
- Consumes: `SlotStatus` (Task 3); shadcn `table`, `badge`, `popover`, `command`, `checkbox`, `dropdown-menu`, `sheet`, `button`, `input`.
- Produces:
  - `status-config.ts`: `type Tone = "on-time" | "late" | "missed" | "unsafe" | "upcoming" | "pending-sync"`; `SLOT_STATUS_META: Record<SlotStatus, { label: string; tone: Tone; icon: LucideIcon }>` – nhãn: Đúng giờ / Trễ / Bỏ sót / Không an toàn / Chưa tới giờ / Chờ đồng bộ; icon: CircleCheck / Clock / CircleX / TriangleAlert / CircleDashed / CloudUpload.
  - `StatusChip(props: { status: SlotStatus } | { tone: Tone; label: string; icon?: LucideIcon })` – render `<span data-tone=…>` gồm icon `aria-hidden` + nhãn chữ; tone `unsafe` thêm class `hatch`; `upcoming` viền gạch; `pending-sync` viền chấm.
  - `toneClasses(tone: Tone): { chip: string; solid: string }` – class Tailwind cho chip và ô đặc (dùng lại trong PatrolGrid ở 1b).
  - `DataTable<T>(props: DataTableProps<T>)`:
    ```ts
    export interface FacetConfig { columnId: string; title: string; options: { value: string; label: string }[] }
    export interface DataTableProps<T> {
      tableId: string;                          // khóa localStorage cho cột ẩn, mật độ, chế độ xem
      data: T[];
      columns: ColumnDef<T, unknown>[];         // cột có meta.label để hiện trong menu cột
      getRowId: (row: T) => string;
      getSearchText: (row: T) => string;        // chuỗi để tìm (không dấu hóa trong component)
      searchPlaceholder: string;
      facets?: FacetConfig[];
      pageSize?: number;                        // mặc định 20
      renderPreview?: (row: T) => React.ReactNode; // có → bấm dòng mở sheet, URL ?xem=<id>
      previewTitle?: (row: T) => string;
      bulkActions?: (rows: T[], clear: () => void) => React.ReactNode;
      emptyState?: React.ReactNode;             // khi data rỗng
      toolbarExtra?: React.ReactNode;
    }
    ```
  - URL state (nuqs, `shallow: true`): `q` (string), `f.<columnId>` (mảng phân tách bởi `,`), `sort` (`<id>.asc|desc`), `trang` (số, bắt đầu 1), `xem` (id dòng xem nhanh). Cột ẩn + mật độ lưu `localStorage["dt:<tableId>:prefs"]`; chế độ xem đã lưu lưu `localStorage["dt:<tableId>:views"]` dạng `{ name: string; query: string }[]`.
  - `normalizeVi(s: string): string` – bỏ dấu tiếng Việt, chữ thường (đ → d) – export từ `data-table/index.ts` để test.

- [ ] **Step 1: Viết component test (fail)**

`apps/web/tests/component/status-chip.test.tsx`:
```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META } from "@/components/patterns/status-config";

describe("StatusChip", () => {
  it.each(Object.entries(SLOT_STATUS_META))("%s có nhãn chữ và icon ẩn với trình đọc màn hình", (status, meta) => {
    const { container } = render(<StatusChip status={status as keyof typeof SLOT_STATUS_META} />);
    expect(screen.getByText(meta.label)).toBeInTheDocument();
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });
  it("không an toàn có nền gạch chéo", () => {
    const { container } = render(<StatusChip status="unsafe" />);
    expect(container.firstElementChild?.className).toContain("hatch");
  });
});
```

`apps/web/tests/component/data-table.test.tsx`:
```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable, normalizeVi } from "@/components/patterns/data-table";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }), usePathname: () => "/x", useSearchParams: () => new URLSearchParams() }));

interface Row { id: string; name: string; branch: string; status: string }
const rows: Row[] = Array.from({ length: 25 }, (_, i) => ({
  id: `r${i + 1}`, name: i === 0 ? "Nguyễn Văn Đức" : `Người ${i + 1}`, branch: i % 2 ? "HN" : "HCM", status: i < 3 ? "terminated" : "active",
}));
const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: "name", header: "Họ tên", meta: { label: "Họ tên" } },
  { accessorKey: "branch", header: "Chi nhánh", meta: { label: "Chi nhánh" } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" } },
];
const facets = [
  { columnId: "branch", title: "Chi nhánh", options: [{ value: "HN", label: "Hà Nội" }, { value: "HCM", label: "Hồ Chí Minh" }] },
  { columnId: "status", title: "Trạng thái", options: [{ value: "active", label: "Đang làm" }, { value: "terminated", label: "Đã nghỉ" }] },
];

function setup(search = "", extra: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) {
  return render(
    <DataTable<Row> tableId="t" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm theo tên" facets={facets} {...extra} />,
    { wrapper: withNuqsTestingAdapter({ searchParams: search }) },
  );
}
const bodyRows = () => screen.getAllByRole("row").slice(1);

describe("normalizeVi", () => {
  it("bỏ dấu và đ", () => expect(normalizeVi("Nguyễn Văn Đức")).toBe("nguyen van duc"));
});

describe("DataTable", () => {
  beforeEach(() => localStorage.clear());

  it("phân trang 20 dòng và hiện tổng số", () => {
    setup();
    expect(bodyRows()).toHaveLength(20);
    expect(screen.getByText("25 kết quả")).toBeInTheDocument();
  });
  it("tìm không dấu vẫn ra", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText("Tìm theo tên"), "nguyen van duc");
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText("Nguyễn Văn Đức")).toBeInTheDocument();
  });
  it("lọc phân loại có đếm số", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Trạng thái/ }));
    const opt = await screen.findByRole("option", { name: /Đã nghỉ/ });
    expect(opt).toHaveTextContent("3");
    await userEvent.click(opt);
    expect(screen.getByText("3 kết quả")).toBeInTheDocument();
  });
  it("đọc bộ lọc từ URL", () => {
    setup("?f.branch=HN&q=Người");
    expect(screen.getByText("12 kết quả")).toBeInTheDocument();
  });
  it("ẩn cột và nhớ lựa chọn", async () => {
    const { unmount } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Cột hiển thị" }));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Chi nhánh" }));
    expect(screen.queryByRole("columnheader", { name: "Chi nhánh" })).not.toBeInTheDocument();
    unmount();
    setup();
    expect(screen.queryByRole("columnheader", { name: "Chi nhánh" })).not.toBeInTheDocument();
  });
  it("chọn dòng hiện thanh thao tác hàng loạt", async () => {
    setup("", { bulkActions: (sel) => <button type="button">Xuất {sel.length} người</button> });
    await userEvent.click(within(bodyRows()[0]!).getByRole("checkbox"));
    await userEvent.click(within(bodyRows()[1]!).getByRole("checkbox"));
    expect(screen.getByRole("button", { name: "Xuất 2 người" })).toBeInTheDocument();
    expect(screen.getByText("Đã chọn 2")).toBeInTheDocument();
  });
  it("lưu chế độ xem", async () => {
    setup("?f.status=terminated");
    await userEvent.click(screen.getByRole("button", { name: "Chế độ xem" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Lưu chế độ xem hiện tại" }));
    await userEvent.type(screen.getByLabelText("Tên chế độ xem"), "Đã nghỉ việc");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(JSON.parse(localStorage.getItem("dt:t:views")!)).toEqual([{ name: "Đã nghỉ việc", query: "f.status=terminated" }]);
  });
  it("rỗng hiện trạng thái rỗng", () => {
    render(<DataTable<Row> tableId="t2" data={[]} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => r.name} searchPlaceholder="Tìm" emptyState={<p>Chưa có hồ sơ nào</p>} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.getByText("Chưa có hồ sơ nào")).toBeInTheDocument();
  });
  it("lọc không ra kết quả hiện gợi ý xóa bộ lọc", async () => {
    setup();
    await userEvent.type(screen.getByPlaceholderText("Tìm theo tên"), "zzz");
    expect(screen.getByText("Không có kết quả phù hợp với bộ lọc")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Xóa bộ lọc" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt `status-config.ts` và `status-chip.tsx`**

`apps/web/src/components/patterns/status-config.ts`:
```ts
import { CircleCheck, CircleDashed, CircleX, Clock, CloudUpload, TriangleAlert, type LucideIcon } from "lucide-react";
import type { SlotStatus } from "@/lib/domain/types";

export type Tone = "on-time" | "late" | "missed" | "unsafe" | "upcoming" | "pending-sync";

export const SLOT_STATUS_META: Record<SlotStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  on_time: { label: "Đúng giờ", tone: "on-time", icon: CircleCheck },
  late: { label: "Trễ", tone: "late", icon: Clock },
  missed: { label: "Bỏ sót", tone: "missed", icon: CircleX },
  unsafe: { label: "Không an toàn", tone: "unsafe", icon: TriangleAlert },
  upcoming: { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed },
  pending_sync: { label: "Chờ đồng bộ", tone: "pending-sync", icon: CloudUpload },
};

/** Class đầy đủ (không ghép chuỗi động) để Tailwind quét được */
const TONE_CLASSES: Record<Tone, { chip: string; solid: string }> = {
  "on-time": { chip: "bg-status-on-time-bg text-status-on-time-fg border-transparent", solid: "bg-status-on-time text-status-on-time-on" },
  late: { chip: "bg-status-late-bg text-status-late-fg border-transparent", solid: "bg-status-late text-status-late-on" },
  missed: { chip: "bg-status-missed-bg text-status-missed-fg border-transparent", solid: "bg-status-missed text-status-missed-on" },
  unsafe: { chip: "bg-status-unsafe-bg text-status-unsafe-fg border-transparent hatch", solid: "bg-status-unsafe text-status-unsafe-on hatch" },
  upcoming: { chip: "bg-status-upcoming-bg text-status-upcoming-fg border-dashed border-border", solid: "bg-status-upcoming text-status-upcoming-on border border-dashed border-border" },
  "pending-sync": { chip: "bg-status-pending-sync-bg text-status-pending-sync-fg border-dotted border-status-pending-sync", solid: "bg-status-pending-sync text-status-pending-sync-on border-2 border-dotted border-status-pending-sync-on/60" },
};

export function toneClasses(tone: Tone) {
  return TONE_CLASSES[tone];
}
```

`apps/web/src/components/patterns/status-chip.tsx`:
```tsx
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SlotStatus } from "@/lib/domain/types";
import { SLOT_STATUS_META, toneClasses, type Tone } from "./status-config";

type Props = ({ status: SlotStatus } | { tone: Tone; label: string; icon?: LucideIcon }) & { className?: string; size?: "sm" | "md" };

export function StatusChip(props: Props) {
  const meta = "status" in props ? SLOT_STATUS_META[props.status] : { tone: props.tone, label: props.label, icon: props.icon };
  const Icon = meta.icon;
  return (
    <span data-tone={meta.tone}
      className={cn("inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap", props.size === "sm" ? "px-1.5 py-0.5 text-xs" : "px-2 py-0.5 text-sm", toneClasses(meta.tone).chip, props.className)}>
      {Icon && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      {meta.label}
    </span>
  );
}
```

- [ ] **Step 4: Cài đặt DataTable**

`apps/web/src/components/patterns/data-table/use-table-url-state.ts`:
```ts
"use client";
import { parseAsArrayOf, parseAsInteger, parseAsString, useQueryStates } from "nuqs";

export function useTableUrlState(facetIds: string[]) {
  const parsers = {
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    trang: parseAsInteger.withDefault(1),
    xem: parseAsString.withDefault(""),
    ...Object.fromEntries(facetIds.map((id) => [`f.${id}`, parseAsArrayOf(parseAsString, ",").withDefault([])])),
  } as Record<string, ReturnType<typeof parseAsString.withDefault>>;
  return useQueryStates(parsers, { shallow: true, history: "replace" });
}
```
(Nếu TypeScript phàn nàn kiểu hỗn hợp trong `parsers`, khai báo `parsers` với kiểu `Record<string, any>` và thêm `// eslint-disable-next-line @typescript-eslint/no-explicit-any` – giới hạn trong file này.)

`apps/web/src/components/patterns/data-table/index.ts`:
```ts
export { DataTable } from "./data-table";
export type { DataTableProps, FacetConfig } from "./data-table";

export function normalizeVi(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();
}
```

`apps/web/src/components/patterns/data-table/faceted-filter.tsx`:
```tsx
"use client";
import { Check, PlusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function FacetedFilter(props: { title: string; options: { value: string; label: string }[]; counts: Map<unknown, number>; selected: string[]; onChange: (v: string[]) => void }) {
  const { title, options, counts, selected, onChange } = props;
  const toggle = (v: string) => onChange(selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 border-dashed">
          <PlusCircle aria-hidden className="size-4" />{title}
          {selected.length > 0 && <Badge variant="secondary" className="ml-1 rounded-sm px-1 font-normal">{selected.length}</Badge>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>Không có lựa chọn.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const on = selected.includes(o.value);
                return (
                  <CommandItem key={o.value} value={o.label} onSelect={() => toggle(o.value)} aria-selected={on}>
                    <span className={cn("grid size-4 place-items-center rounded-sm border", on ? "border-primary bg-primary text-primary-foreground" : "opacity-60")}>{on && <Check aria-hidden className="size-3" />}</span>
                    <span>{o.label}</span>
                    <span className="ml-auto font-mono text-xs tabular">{counts.get(o.value) ?? 0}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            {selected.length > 0 && (<><CommandSeparator /><CommandGroup><CommandItem onSelect={() => onChange([])} className="justify-center">Bỏ chọn</CommandItem></CommandGroup></>)}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
```

`apps/web/src/components/patterns/data-table/view-options.tsx`:
```tsx
"use client";
import type { Table } from "@tanstack/react-table";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type Density = "compact" | "comfortable";

export function ViewOptions<T>({ table, density, onDensity }: { table: Table<T>; density: Density; onDensity: (d: Density) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8" aria-label="Cột hiển thị"><Settings2 aria-hidden className="size-4" /><span className="hidden lg:inline">Hiển thị</span></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Cột</DropdownMenuLabel>
        {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
          <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(Boolean(v))} onSelect={(e) => e.preventDefault()}>
            {(c.columnDef.meta as { label?: string } | undefined)?.label ?? c.id}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Mật độ</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={density} onValueChange={(v) => onDensity(v as Density)}>
          <DropdownMenuRadioItem value="compact">Gọn</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="comfortable">Thoáng</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

`apps/web/src/components/patterns/data-table/saved-views.tsx`:
```tsx
"use client";
import { useEffect, useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface SavedView { name: string; query: string }

function load(key: string): SavedView[] {
  try { return JSON.parse(localStorage.getItem(key) ?? "[]") as SavedView[]; } catch { return []; }
}

export function SavedViews({ storageKey, currentQuery, onApply }: { storageKey: string; currentQuery: string; onApply: (query: string) => void }) {
  const [views, setViews] = useState<SavedView[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  useEffect(() => setViews(load(storageKey)), [storageKey]);
  const persist = (next: SavedView[]) => { setViews(next); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* bộ nhớ trình duyệt không khả dụng */ } };
  const save = () => {
    const n = name.trim();
    if (!n) { setError("Nhập tên chế độ xem"); return; }
    persist([...views.filter((v) => v.name !== n), { name: n, query: currentQuery }]);
    setOpen(false); setName(""); setError("");
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-8" aria-label="Chế độ xem"><Bookmark aria-hidden className="size-4" /><span className="hidden lg:inline">Chế độ xem</span></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          {views.map((v) => (
            <DropdownMenuItem key={v.name} onSelect={() => onApply(v.query)} className="justify-between">
              <span className="truncate">{v.name}</span>
              <button type="button" aria-label={`Xóa chế độ xem ${v.name}`} className="rounded p-0.5 hover:bg-muted" onClick={(e) => { e.stopPropagation(); e.preventDefault(); persist(views.filter((x) => x.name !== v.name)); }}><Trash2 aria-hidden className="size-3.5" /></button>
            </DropdownMenuItem>
          ))}
          {views.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={() => setOpen(true)}>Lưu chế độ xem hiện tại</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Lưu chế độ xem</DialogTitle></DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="ten-che-do-xem">Tên chế độ xem</Label>
            <Input id="ten-che-do-xem" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} placeholder="Chứng chỉ sắp hết hạn – CN Hà Nội" aria-invalid={Boolean(error)} aria-describedby={error ? "ten-che-do-xem-loi" : undefined} />
            {error && <p id="ten-che-do-xem-loi" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button><Button onClick={save}>Lưu</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
```

`apps/web/src/components/patterns/data-table/data-table.tsx`:
```tsx
"use client";
import { useEffect, useMemo, useState } from "react";
import {
  flexRender, getCoreRowModel, getFacetedRowModel, getFacetedUniqueValues, getFilteredRowModel, getPaginationRowModel, getSortedRowModel,
  useReactTable, type ColumnDef, type ColumnFiltersState, type RowSelectionState, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { FacetedFilter } from "./faceted-filter";
import { normalizeVi } from "./index";
import { SavedViews } from "./saved-views";
import { useTableUrlState } from "./use-table-url-state";
import { ViewOptions, type Density } from "./view-options";

export interface FacetConfig { columnId: string; title: string; options: { value: string; label: string }[] }
export interface DataTableProps<T> {
  tableId: string; data: T[]; columns: ColumnDef<T, unknown>[]; getRowId: (row: T) => string; getSearchText: (row: T) => string;
  searchPlaceholder: string; facets?: FacetConfig[]; pageSize?: number;
  renderPreview?: (row: T) => React.ReactNode; previewTitle?: (row: T) => string;
  bulkActions?: (rows: T[], clear: () => void) => React.ReactNode; emptyState?: React.ReactNode; toolbarExtra?: React.ReactNode;
}

interface Prefs { hidden: VisibilityState; density: Density }

export function DataTable<T>(props: DataTableProps<T>) {
  const { tableId, data, getRowId, getSearchText, facets = [], pageSize = 20, renderPreview, bulkActions } = props;
  const [url, setUrl] = useTableUrlState(facets.map((f) => f.columnId));
  const prefsKey = `dt:${tableId}:prefs`;
  const [prefs, setPrefs] = useState<Prefs>(() => {
    if (typeof window === "undefined") return { hidden: {}, density: "compact" };
    try { return { hidden: {}, density: "compact", ...(JSON.parse(localStorage.getItem(prefsKey) ?? "{}") as Partial<Prefs>) }; } catch { return { hidden: {}, density: "compact" }; }
  });
  useEffect(() => { try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch { /* bỏ qua */ } }, [prefs, prefsKey]);
  const [selection, setSelection] = useState<RowSelectionState>({});

  const q = String(url.q ?? "");
  const searchIndex = useMemo(() => new Map(data.map((r) => [getRowId(r), normalizeVi(getSearchText(r))])), [data, getRowId, getSearchText]);
  const searched = useMemo(() => {
    const nq = normalizeVi(q);
    return nq ? data.filter((r) => searchIndex.get(getRowId(r))!.includes(nq)) : data;
  }, [data, q, searchIndex, getRowId]);

  const columnFilters: ColumnFiltersState = facets
    .map((f) => ({ id: f.columnId, value: (url[`f.${f.columnId}`] as unknown as string[]) ?? [] }))
    .filter((f) => f.value.length > 0);
  const sortParam = String(url.sort ?? "");
  const sorting: SortingState = sortParam ? [{ id: sortParam.split(".")[0]!, desc: sortParam.endsWith(".desc") }] : [];
  const pageIndex = Math.max(0, Number(url.trang ?? 1) - 1);

  const columns = useMemo<ColumnDef<T, unknown>[]>(() => {
    const withFilter = props.columns.map((c) => {
      const id = (c as { accessorKey?: string }).accessorKey ?? c.id;
      return facets.some((f) => f.columnId === id)
        ? { ...c, filterFn: (row: { getValue: (id: string) => unknown }, colId: string, value: string[]) => value.length === 0 || value.includes(String(row.getValue(colId))) }
        : c;
    }) as ColumnDef<T, unknown>[];
    if (!bulkActions) return withFilter;
    return [{
      id: "_chon", enableHiding: false, enableSorting: false,
      header: ({ table }) => <Checkbox aria-label="Chọn tất cả dòng trên trang" checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))} />,
      cell: ({ row }) => <Checkbox aria-label="Chọn dòng" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(Boolean(v))} onClick={(e) => e.stopPropagation()} />,
    }, ...withFilter];
  }, [props.columns, facets, bulkActions]);

  const table = useReactTable({
    data: searched, columns, getRowId,
    state: { columnFilters, sorting, columnVisibility: prefs.hidden, rowSelection: selection, pagination: { pageIndex, pageSize } },
    onColumnVisibilityChange: (u) => setPrefs((p) => ({ ...p, hidden: typeof u === "function" ? u(p.hidden) : u })),
    onRowSelectionChange: setSelection,
    onSortingChange: (u) => {
      const next = typeof u === "function" ? u(sorting) : u;
      void setUrl({ sort: next[0] ? `${next[0].id}.${next[0].desc ? "desc" : "asc"}` : null, trang: null });
    },
    onPaginationChange: (u) => {
      const next = typeof u === "function" ? u({ pageIndex, pageSize }) : u;
      void setUrl({ trang: next.pageIndex + 1 === 1 ? null : next.pageIndex + 1 });
    },
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(), getFacetedRowModel: getFacetedRowModel(), getFacetedUniqueValues: getFacetedUniqueValues(),
  });

  const filteredCount = table.getFilteredRowModel().rows.length;
  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const anyFilter = q !== "" || columnFilters.length > 0;
  const clearFilters = () => void setUrl({ q: null, trang: null, ...Object.fromEntries(facets.map((f) => [`f.${f.columnId}`, null])) });
  const currentQuery = [
    q && `q=${encodeURIComponent(q)}`,
    ...columnFilters.map((f) => `f.${f.id}=${(f.value as string[]).join(",")}`),
    sortParam && `sort=${sortParam}`,
  ].filter(Boolean).join("&");
  const applyQuery = (query: string) => {
    const sp = new URLSearchParams(query);
    void setUrl({
      q: sp.get("q"), sort: sp.get("sort"), trang: null,
      ...Object.fromEntries(facets.map((f) => [`f.${f.columnId}`, sp.get(`f.${f.columnId}`)?.split(",") ?? null])),
    });
  };
  const previewRow = url.xem ? data.find((r) => getRowId(r) === url.xem) : undefined;
  const rowH = prefs.density === "compact" ? "h-9" : "h-11";

  if (data.length === 0 && props.emptyState) return <>{props.emptyState}</>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input value={q} onChange={(e) => void setUrl({ q: e.target.value || null, trang: null })} placeholder={props.searchPlaceholder} aria-label={props.searchPlaceholder} className="h-8 w-full sm:w-64" />
        {facets.map((f) => (
          <FacetedFilter key={f.columnId} title={f.title} options={f.options} counts={table.getColumn(f.columnId)?.getFacetedUniqueValues() ?? new Map()}
            selected={(url[`f.${f.columnId}`] as unknown as string[]) ?? []} onChange={(v) => void setUrl({ [`f.${f.columnId}`]: v.length ? v : null, trang: null })} />
        ))}
        {anyFilter && <Button variant="ghost" size="sm" className="h-8" onClick={clearFilters}><X aria-hidden className="size-4" />Xóa bộ lọc</Button>}
        <div className="ml-auto flex items-center gap-2">
          {props.toolbarExtra}
          <SavedViews storageKey={`dt:${tableId}:views`} currentQuery={currentQuery} onApply={applyQuery} />
          <ViewOptions table={table} density={prefs.density} onDensity={(density) => setPrefs((p) => ({ ...p, density }))} />
        </div>
      </div>

      {bulkActions && selectedRows.length > 0 && (
        <div role="region" aria-label="Thao tác với các dòng đã chọn" className="flex items-center gap-3 rounded-lg border bg-accent px-3 py-2 text-sm text-accent-foreground">
          <span className="font-medium">Đã chọn {selectedRows.length}</span>
          {bulkActions(selectedRows, () => setSelection({}))}
          <Button variant="ghost" size="sm" className="ml-auto h-7" onClick={() => setSelection({})}>Bỏ chọn</Button>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  return (
                    <TableHead key={h.id} aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined} className="whitespace-nowrap">
                      {h.isPlaceholder ? null : h.column.getCanSort() && h.column.id !== "_chon" ? (
                        <button type="button" className="inline-flex items-center gap-1 hover:text-foreground" onClick={h.column.getToggleSortingHandler()}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === "asc" ? <ArrowUp aria-hidden className="size-3.5" /> : sorted === "desc" ? <ArrowDown aria-hidden className="size-3.5" /> : null}
                        </button>
                      ) : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow><TableCell colSpan={columns.length} className="h-40 text-center">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                  <SearchX aria-hidden className="size-6" />
                  <p>Không có kết quả phù hợp với bộ lọc</p>
                  {anyFilter && <Button variant="outline" size="sm" onClick={clearFilters}>Xóa bộ lọc</Button>}
                </div>
              </TableCell></TableRow>
            ) : table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} data-state={row.getIsSelected() ? "selected" : undefined}
                className={cn(rowH, renderPreview && "cursor-pointer")}
                onClick={renderPreview ? () => void setUrl({ xem: row.id }) : undefined}
                onKeyDown={renderPreview ? (e) => { if (e.key === "Enter") void setUrl({ xem: row.id }); } : undefined}
                tabIndex={renderPreview ? 0 : undefined}>
                {row.getVisibleCells().map((cell) => <TableCell key={cell.id} className="py-1.5">{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span className="tabular">{filteredCount} kết quả</span>
        <div className="flex items-center gap-2">
          <span className="tabular">Trang {table.getState().pagination.pageIndex + 1}/{Math.max(1, table.getPageCount())}</span>
          <Button variant="outline" size="icon" className="size-8" aria-label="Trang trước" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}><ChevronLeft aria-hidden className="size-4" /></Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Trang sau" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}><ChevronRight aria-hidden className="size-4" /></Button>
        </div>
      </div>

      {renderPreview && (
        <Sheet open={Boolean(previewRow)} onOpenChange={(o) => { if (!o) void setUrl({ xem: null }); }}>
          <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
            {previewRow && (<><SheetHeader><SheetTitle>{props.previewTitle?.(previewRow) ?? "Xem nhanh"}</SheetTitle></SheetHeader><div className="px-4 pb-6">{renderPreview(previewRow)}</div></>)}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
```
Ghi chú: `import { normalizeVi } from "./index"` tạo vòng import index ↔ data-table. Nếu bundler cảnh báo, chuyển `normalizeVi` sang `data-table/normalize.ts` và để `index.ts` re-export.

- [ ] **Step 5: Chạy component test → PASS**

Run: `corepack pnpm test tests/component`
Expected: PASS (status-chip 7, data-table 10). Nếu test "lọc phân loại" không tìm thấy role `option`: `CommandItem` của shadcn render `role="option"` (cmdk) – kiểm tra phiên bản; nếu khác, đổi query sang `getByText("Đã nghỉ").closest('[cmdk-item]')`.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/patterns apps/web/tests/component
git commit -m "feat(patterns): StatusChip và DataTable (lọc có đếm, tìm không dấu, cột, mật độ, chế độ xem, thao tác hàng loạt)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Pattern trang chi tiết, form, dòng thời gian, trạng thái rỗng/lỗi, xác nhận

**Files:**
- Create: `apps/web/src/components/patterns/record-layout.tsx`, `form-section.tsx`, `field.tsx`, `sticky-save-bar.tsx`, `use-unsaved-warning.ts`, `activity-timeline.tsx`, `empty-state.tsx`, `error-state.tsx`, `confirm-dialog.tsx`, `kpi-card.tsx`, `section-card.tsx`
- Test: `apps/web/tests/component/record-layout.test.tsx`, `apps/web/tests/component/form-patterns.test.tsx`

**Interfaces:**
- Produces:
  - `RecordLayout({ header, tabs, activity, defaultTab })` với `tabs: { value: string; label: string; content: React.ReactNode }[]` (tab không có quyền thì **không truyền vào mảng**, IA-9), tab hiện tại lưu ở URL `?tab=` (nuqs); `activity: AuditEntry[]` hiển thị ở cột phải từ `xl` (≥1280px), dưới `xl` thành tab cuối "Hoạt động".
  - `RecordHeader({ title, subtitle?, avatar?, chips?, meta?: { label: string; value: React.ReactNode }[], actions? })`.
  - `SectionCard({ title, description?, action?, children, id? })` – card có `<h2>`; `action` thường là nút "Sửa".
  - `DefinitionList({ items: { label: string; value: React.ReactNode; mono?: boolean }[] })` – hiển thị trường chỉ đọc một cột (label trên, giá trị dưới; ≥ sm: 2 cột label/giá trị trong cùng dòng).
  - `FormSection({ title, description?, children, id? })` – `<fieldset>` + `<legend>`; dùng trong form tạo/sửa.
  - `Field({ label, htmlFor, required?, hint?, error?, children })` – label (dấu `*` kèm `<span class="sr-only">bắt buộc</span>`), hint trước input, lỗi sau input với `id=<htmlFor>-loi` và `role="alert"`.
  - `FieldRow({ children })` – ghép 2–3 trường ngắn trên một dòng (≥ sm), một cột trên mobile.
  - `StickySaveBar({ visible, saving, onCancel, submitLabel })` – thanh dính đáy, nút submit là `type="submit"`.
  - `useUnsavedWarning(dirty: boolean)` – `beforeunload` + chặn click vào `<a>` nội bộ bằng `window.confirm("Bạn có thay đổi chưa lưu. Rời trang và bỏ thay đổi?")`.
  - `ActivityTimeline({ entries: AuditEntry[]; users: Record<ID, string> })` – mỗi dòng: tóm tắt, người, thời điểm `dd/MM/yyyy HH:mm`.
  - `EmptyState({ icon?, title, description, action? })`, `ErrorState({ title?, description?, onRetry? })`.
  - `ConfirmDialog({ trigger, title, description, confirmLabel, destructive?, onConfirm })`.
  - `KpiCard({ label, value, delta?, tone?, icon?, href? })` – `delta: { value: string; direction: "up" | "down" | "flat"; good: boolean }`.

- [ ] **Step 1: Viết component test (fail)**

`apps/web/tests/component/record-layout.test.tsx`:
```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";

const tabs = [
  { value: "cong-tac", label: "Công tác", content: <p>Nội dung công tác</p> },
  { value: "ca-nhan", label: "Cá nhân", content: <p>Nội dung cá nhân</p> },
];
const activity = [{ id: "a1", occurredAt: "2026-12-10T21:30:00+07:00", userId: "u1", action: "employee.update", entityType: "employee", entityId: "e1", summary: "Sửa địa chỉ", before: null, after: null }];

describe("RecordLayout", () => {
  it("mở tab đầu tiên mặc định và đổi tab", async () => {
    render(<RecordLayout header={<RecordHeader title="Nguyễn Văn An" />} tabs={tabs} activity={activity} users={{ u1: "Phòng Nhân sự" }} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.getByRole("heading", { level: 1, name: "Nguyễn Văn An" })).toBeInTheDocument();
    expect(screen.getByText("Nội dung công tác")).toBeVisible();
    await userEvent.click(screen.getByRole("tab", { name: "Cá nhân" }));
    expect(screen.getByText("Nội dung cá nhân")).toBeVisible();
  });
  it("đọc tab từ URL", () => {
    render(<RecordLayout header={<RecordHeader title="X" />} tabs={tabs} activity={[]} users={{}} />, { wrapper: withNuqsTestingAdapter({ searchParams: "?tab=ca-nhan" }) });
    expect(screen.getByRole("tab", { name: "Cá nhân" })).toHaveAttribute("aria-selected", "true");
  });
  it("tab không được truyền thì không có trong DOM", () => {
    render(<RecordLayout header={<RecordHeader title="X" />} tabs={tabs.slice(0, 1)} activity={[]} users={{}} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.queryByRole("tab", { name: "Cá nhân" })).not.toBeInTheDocument();
  });
  it("có dòng thời gian hoạt động", () => {
    render(<RecordLayout header={<RecordHeader title="X" />} tabs={tabs} activity={activity} users={{ u1: "Phòng Nhân sự" }} />, { wrapper: withNuqsTestingAdapter() });
    expect(screen.getAllByText("Sửa địa chỉ").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Phòng Nhân sự · 10\/12\/2026 21:30/).length).toBeGreaterThan(0);
  });
});
```

`apps/web/tests/component/form-patterns.test.tsx`:
```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Field, FieldRow, FormSection } from "@/components/patterns/field";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiCard } from "@/components/patterns/kpi-card";

describe("Field", () => {
  it("gắn nhãn, đánh dấu bắt buộc và nối lỗi với input", () => {
    render(<Field label="Họ và tên" htmlFor="fullName" required error="Nhập họ và tên"><input id="fullName" aria-invalid aria-describedby="fullName-loi" /></Field>);
    const input = screen.getByLabelText(/Họ và tên/);
    expect(input).toHaveAttribute("aria-describedby", "fullName-loi");
    expect(screen.getByRole("alert")).toHaveTextContent("Nhập họ và tên");
    expect(screen.getByText("bắt buộc")).toHaveClass("sr-only");
  });
  it("FormSection có legend", () => {
    render(<FormSection title="Nhận dạng"><FieldRow><span>a</span></FieldRow></FormSection>);
    expect(screen.getByRole("group", { name: "Nhận dạng" })).toBeInTheDocument();
  });
});

describe("EmptyState và KpiCard", () => {
  it("EmptyState có tiêu đề, mô tả, hành động", () => {
    render(<EmptyState title="Chưa có hồ sơ nào" description="Tạo hồ sơ đầu tiên để bắt đầu." action={<button type="button">Tạo hồ sơ</button>} />);
    expect(screen.getByRole("heading", { name: "Chưa có hồ sơ nào" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạo hồ sơ" })).toBeInTheDocument();
  });
  it("KpiCard hiện chênh lệch có ý nghĩa tốt/xấu bằng chữ", () => {
    render(<KpiCard label="Tuân thủ tuần tra" value="92,5%" delta={{ value: "+1,2 điểm", direction: "up", good: true }} />);
    expect(screen.getByText("92,5%")).toBeInTheDocument();
    expect(screen.getByText(/\+1,2 điểm/)).toBeInTheDocument();
    expect(screen.getByText("so với hôm qua")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Chạy, xác nhận fail.**

- [ ] **Step 3: Cài đặt các pattern**

`apps/web/src/components/patterns/activity-timeline.tsx`:
```tsx
import { formatDateTime } from "@/lib/domain/format";
import type { AuditEntry, ID } from "@/lib/domain/types";

export function ActivityTimeline({ entries, users }: { entries: AuditEntry[]; users: Record<ID, string> }) {
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">Chưa có hoạt động nào được ghi lại.</p>;
  return (
    <ol className="relative space-y-4 border-l pl-4">
      {entries.map((e) => (
        <li key={e.id} className="relative">
          <span aria-hidden className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-primary" />
          <p className="text-sm font-medium">{e.summary}</p>
          <p className="text-xs text-muted-foreground">{(e.userId && users[e.userId]) || "Hệ thống"} · {formatDateTime(e.occurredAt)}</p>
        </li>
      ))}
    </ol>
  );
}
```

`apps/web/src/components/patterns/record-layout.tsx`:
```tsx
"use client";
import { parseAsString, useQueryState } from "nuqs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AuditEntry, ID } from "@/lib/domain/types";
import { ActivityTimeline } from "./activity-timeline";

export interface RecordTab { value: string; label: string; content: React.ReactNode }

export function RecordHeader(props: { title: string; subtitle?: React.ReactNode; avatar?: React.ReactNode; chips?: React.ReactNode; meta?: { label: string; value: React.ReactNode }[]; actions?: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-4">
        {props.avatar}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold tracking-tight">{props.title}</h1>
          {props.subtitle && <div className="mt-0.5 text-sm text-muted-foreground">{props.subtitle}</div>}
          {props.chips && <div className="mt-2 flex flex-wrap gap-1.5">{props.chips}</div>}
        </div>
        {props.actions && <div className="flex flex-wrap gap-2">{props.actions}</div>}
      </div>
      {props.meta && props.meta.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-t pt-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {props.meta.map((m) => (<div key={m.label} className="min-w-0"><dt className="text-xs text-muted-foreground">{m.label}</dt><dd className="truncate font-medium">{m.value}</dd></div>))}
        </dl>
      )}
    </div>
  );
}

export function RecordLayout({ header, tabs, activity, users, defaultTab }: { header: React.ReactNode; tabs: RecordTab[]; activity: AuditEntry[]; users: Record<ID, string>; defaultTab?: string }) {
  const first = defaultTab ?? tabs[0]?.value ?? "";
  const [tab, setTab] = useQueryState("tab", parseAsString.withDefault(first).withOptions({ history: "replace", shallow: true }));
  const allTabs: RecordTab[] = [...tabs, { value: "hoat-dong", label: "Hoạt động", content: <ActivityTimeline entries={activity} users={users} /> }];
  const valid = allTabs.some((t) => t.value === tab) ? tab : first;
  return (
    <div className="space-y-4">
      {header}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Tabs value={valid} onValueChange={(v) => void setTab(v === first ? null : v)} className="min-w-0">
          <TabsList className="h-auto w-full justify-start overflow-x-auto">
            {allTabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className={t.value === "hoat-dong" ? "xl:hidden" : undefined}>{t.label}</TabsTrigger>
            ))}
          </TabsList>
          {allTabs.map((t) => <TabsContent key={t.value} value={t.value} className="mt-4 space-y-4">{t.content}</TabsContent>)}
        </Tabs>
        <aside aria-label="Hoạt động" className="hidden xl:block">
          <div className="sticky top-20 rounded-xl border bg-card p-4">
            <h2 className="mb-3 text-sm font-semibold">Hoạt động</h2>
            <ActivityTimeline entries={activity} users={users} />
          </div>
        </aside>
      </div>
    </div>
  );
}
```

`apps/web/src/components/patterns/section-card.tsx`:
```tsx
import { cn } from "@/lib/utils";

export function SectionCard({ title, description, action, children, id, className }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-tieu-de` : undefined} className={cn("rounded-xl border bg-card", className)}>
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 id={id ? `${id}-tieu-de` : undefined} className="text-sm font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function DefinitionList({ items }: { items: { label: string; value: React.ReactNode; mono?: boolean }[] }) {
  return (
    <dl className="divide-y text-sm">
      {items.map((it) => (
        <div key={it.label} className="grid gap-0.5 py-2 first:pt-0 last:pb-0 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
          <dt className="text-muted-foreground">{it.label}</dt>
          <dd className={cn("min-w-0 break-words", it.mono && "font-mono")}>{it.value ?? <span className="text-muted-foreground">Chưa có</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
```

`apps/web/src/components/patterns/field.tsx`:
```tsx
import { cn } from "@/lib/utils";

export function FormSection({ title, description, children, id }: { title: string; description?: string; children: React.ReactNode; id?: string }) {
  return (
    <fieldset id={id} className="scroll-mt-20 space-y-4 rounded-xl border bg-card p-4 md:p-5">
      <legend className="float-left mb-1 w-full text-base font-semibold">{title}</legend>
      {description && <p className="clear-both -mt-2 text-sm text-muted-foreground">{description}</p>}
      <div className="clear-both max-w-2xl space-y-4">{children}</div>
    </fieldset>
  );
}

export function Field({ label, htmlFor, required, hint, error, children }: { label: string; htmlFor: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}{required && (<><span aria-hidden className="text-destructive"> *</span><span className="sr-only">bắt buộc</span></>)}
      </label>
      {hint && <p id={`${htmlFor}-goi-y`} className="text-xs text-muted-foreground">{hint}</p>}
      {children}
      {error && <p id={`${htmlFor}-loi`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function FieldRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]", className)}>{children}</div>;
}
```
`form-section.tsx` re-export: `export { FormSection } from "./field";`.

`apps/web/src/components/patterns/use-unsaved-warning.ts`:
```ts
"use client";
import { useEffect } from "react";

export const UNSAVED_MESSAGE = "Bạn có thay đổi chưa lưu. Rời trang và bỏ thay đổi?";

export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.origin !== location.origin) return;
      if (!window.confirm(UNSAVED_MESSAGE)) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => { window.removeEventListener("beforeunload", onBeforeUnload); document.removeEventListener("click", onClick, true); };
  }, [dirty]);
}
```

`apps/web/src/components/patterns/sticky-save-bar.tsx`:
```tsx
"use client";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StickySaveBar({ visible, saving, onCancel, submitLabel }: { visible: boolean; saving: boolean; onCancel: () => void; submitLabel: string }) {
  if (!visible) return null;
  return (
    <div role="region" aria-label="Lưu thay đổi" className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
      <p className="text-sm text-muted-foreground">Bạn có thay đổi chưa lưu</p>
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Hủy</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </div>
  );
}
```

`apps/web/src/components/patterns/empty-state.tsx`:
```tsx
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

export function EmptyState({ icon: Icon = Inbox, title, description, action }: { icon?: LucideIcon; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="grid place-items-center gap-2 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      <Icon aria-hidden className="size-7 text-muted-foreground" />
      <h2 className="font-medium">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
```

`apps/web/src/components/patterns/error-state.tsx`:
```tsx
"use client";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorState({ title = "Không tải được dữ liệu", description = "Đã có lỗi khi tải phần này. Thử lại sau ít phút.", onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="grid place-items-center gap-2 rounded-xl border border-destructive/30 bg-card px-6 py-10 text-center">
      <TriangleAlert aria-hidden className="size-6 text-destructive" />
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Thử lại</Button>}
    </div>
  );
}
```

`apps/web/src/components/patterns/confirm-dialog.tsx`:
```tsx
"use client";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

export function ConfirmDialog({ trigger, title, description, confirmLabel, destructive, onConfirm }: { trigger: React.ReactNode; title: string; description: string; confirmLabel: string; destructive?: boolean; onConfirm: () => void | Promise<void> }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Hủy</AlertDialogCancel>
          <AlertDialogAction className={destructive ? buttonVariants({ variant: "destructive" }) : undefined} onClick={() => void onConfirm()}>{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
```

`apps/web/src/components/patterns/kpi-card.tsx`:
```tsx
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({ label, value, delta, icon: Icon, href, footnote = "so với hôm qua" }: { label: string; value: string; delta?: { value: string; direction: "up" | "down" | "flat"; good: boolean }; icon?: LucideIcon; href?: string; footnote?: string }) {
  const DeltaIcon = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : ArrowRight;
  const body = (
    <div className="flex h-full flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-ring/40">
      <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{label}</span>{Icon && <Icon aria-hidden className="size-4" />}</div>
      <p className="text-2xl font-semibold tabular tracking-tight">{value}</p>
      {delta && (
        <p className="flex items-center gap-1 text-xs">
          <span className={cn("inline-flex items-center gap-0.5 font-medium", delta.good ? "text-status-on-time-fg" : "text-status-missed-fg")}>
            <DeltaIcon aria-hidden className="size-3.5" />{delta.value}<span className="sr-only">{delta.good ? " (tốt)" : " (xấu)"}</span>
          </span>
          <span className="text-muted-foreground">{footnote}</span>
        </p>
      )}
    </div>
  );
  return href ? <Link href={href} className="block rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">{body}</Link> : body;
}
```

- [ ] **Step 4: Chạy toàn bộ unit/component test → PASS**

Run: `corepack pnpm test && corepack pnpm typecheck && corepack pnpm lint`
Expected: tất cả sạch.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/patterns apps/web/tests/component
git commit -m "feat(patterns): RecordLayout, form một cột, dòng thời gian, trạng thái rỗng/lỗi, KPI, xác nhận

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Cổng hoàn thành đợt 1a

**Files:** không tạo mới (chỉ chạy kiểm tra, sửa lỗi nếu có).

- [ ] **Step 1: Chạy toàn bộ cổng**

```bash
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build && corepack pnpm e2e --project=desktop
```
Expected: lint/typecheck sạch; Vitest: toàn bộ passed (ghi số test); build thành công; Playwright desktop: toàn bộ passed (smoke, test-api, auth trừ test bảo vệ nếu `/m` tạm chưa có – Task 8 đã tạo trang tạm nên phải pass, shell).

- [ ] **Step 2: Tự kiểm tra trực quan**

`corepack pnpm dev`, mở trình duyệt ở 1440px và 390px, sáng và tối: trang đăng nhập, `/tong-quan` của admin và chỉ huy, `/phan-ca`. Ghi lại vấn đề hiển thị (nếu có) và sửa trước khi báo xong.

- [ ] **Step 3: Báo cáo**

Báo cho dev: commit SHA cuối, số unit/component test đã chạy/đạt, số E2E đã chạy/đạt, các giá trị token đã chỉnh ở Task 2 (nếu có), mọi bước đã bỏ qua và lý do. Không báo "xong" nếu còn test fail.
