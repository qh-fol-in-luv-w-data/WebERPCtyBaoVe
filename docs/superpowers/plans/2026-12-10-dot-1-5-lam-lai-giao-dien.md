# Đợt 1.5 — làm lại giao diện – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm lại toàn bộ phần trình bày của WebERP Bảo vệ theo hướng A "Điều phối": token trung tính xanh, dấu trạng thái hình + chữ, form dài một cột có thanh nhóm, trang chi tiết có ô số liệu bấm được, dải KPI, app `/m` và trang khách hàng in được. Chức năng, route, dữ liệu, quyền và chữ trên màn giữ nguyên.

**Architecture:** Thay đổi nằm ở bốn lớp của `apps/web`: token (`src/app/globals.css`), primitive (`src/components/ui/*`), pattern (`src/components/patterns/*`) và màn hình (`src/components/{shell,patrol,reports,mobile}`, `src/app/**/page.tsx`). Task 1 làm token, primitive và mọi pattern dùng chung, rồi chốt API. Sáu task song song (2–7), mỗi task một worktree và một nhóm file riêng, không task nào chạm file của task khác. Task 8 quét giao diện, chạy gate cuối và chụp bộ ảnh cho chủ sản phẩm.

**Tech Stack:** Next.js 16 App Router (đọc `apps/web/AGENTS.md`; tài liệu ở `apps/web/node_modules/next/dist/docs`) · React 19 · TypeScript · Tailwind CSS 4 (`@theme inline`, `@utility`) · shadcn/Radix (`radix-ui`) · lucide-react · react-hook-form + zod · nuqs · TanStack Table · recharts · next-themes 0.4.6 · Vitest (`tests/unit`, `tests/component`) · Playwright (project `desktop` và `mobile`, spec mobile trong `tests/e2e/m`) · `corepack pnpm`.

**Spec:** [docs/superpowers/specs/2026-12-10-ui-redesign-design.md](../specs/2026-12-10-ui-redesign-design.md) (đọc hết, mục 2–9). Spec gọi các module chức năng sau là "Đợt 2" và "Đợt 3", nên công việc này gọi là **Đợt 1.5**.

**Nguyên mẫu đã kiểm:** code trong các bước "viết code" dưới đây đã được chạy thử ngoài repo (thư mục scratchpad, dùng `node_modules` và `src/lib` thật của repo): 47 test Vitest qua, `tsc --noEmit` sạch, 4 test chặn màu cũ **đỏ** trên code hiện tại như mong đợi. Bộ token ở Task 1 đã chạy qua `contrast-tokens.test.ts` mới: 120/120 test qua (117 cặp màu và 3 test kiểm token đã bỏ). Hai spec e2e mới ở Task 8 chỉ mới qua `tsc`, chưa chạy. Người làm vẫn phải chạy lại mọi lệnh trong repo và ghi số liệu thật; số trên chỉ cho biết code không phải viết mới từ đầu.

---

## Global Constraints

Trích nguyên văn từ spec, áp dụng cho mọi task:

- **Không đổi** (spec mục 7): "`src/lib/**`, `src/app/api/**`, các file `actions.ts`, route, schema zod, seed, `data-testid` hiện có, chữ trên màn (trừ nhãn mới ở mục 1)." Nhãn mới được phép: "(không bắt buộc)", "Sắp triển khai (n)", "Tìm hoặc chuyển trang", "Các nhóm thông tin", "Chọn ngày", "Ngày không hợp lệ", "Còn n trường bắt buộc · m lỗi", "· xem", "Phân bổ lượt: …", nhãn ô số liệu ở Task 4, "Tháng trước", "Tháng sau", "Bỏ người thứ n". Không thêm chữ nào khác.
- **Quy tắc sửa test** (spec mục 8): "Toàn bộ test hiện có phải qua mà không sửa assertion nghiệp vụ." "Test chỉ được sửa khi selector bám vào cấu trúc trình bày đã bị bỏ, ví dụ mục lục form. Mọi lần sửa phải ghi lý do trong báo cáo task." Plan này liệt kê từng chỗ sửa test và lý do; không sửa test nào ngoài danh sách đó.
- **Thư viện:** spec mục 7: "không thêm thư viện lịch nếu tự viết được dưới khoảng 200 dòng; nếu dùng thư viện, chỉ chọn giấy phép MIT". Plan **không thêm gói nào**. Lịch tự viết (khoảng 90 dòng).
- **Chỉ dữ liệu giả** từ seed hiện có. Không nhập dữ liệu thật vào form, test hay ảnh chụp.
- **Git:** làm trên nhánh `feat/ui-redesign`, tách từ `feat/ui-design-system` **sau khi** sửa xong review cuối đợt 1 (spec mục 9). "Không merge vào `main`, không push và không deploy khi chưa có phê duyệt." Nhánh con của task song song chỉ gộp vào `feat/ui-redesign` sau khi review sạch, do controller làm.
- **Commit:** Conventional Commits, nội dung tiếng Việt. Mỗi commit kết thúc bằng dòng `Co-Authored-By:` ghi **đúng model đang thực hiện task**, ví dụ `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` nếu model đó là Opus 5.5.
- **Cổng e2e riêng:** Playwright đọc `E2E_PORT ?? 3100`. Mỗi task dùng một cổng: Task 1 = 3131, Task 2 = 3132, Task 3 = 3133, Task 4 = 3134, Task 5 = 3135, Task 6 = 3136, Task 7 = 3137, Task 8 = 3138.
- **Không đổi chữ ký API** đã chốt ở mục "Interfaces" của Task 1. Task song song chỉ dùng, không sửa.
- **Màu chữ nhấn:** `--primary` bản tối (#3D6BC4) chỉ đạt 3.4–3.7:1 trên nền tối, nên **không dùng `text-primary` cho chữ**. Chữ và link nhấn dùng `text-accent-foreground`; `text-primary` chỉ cho icon và viền.

## Môi trường và lệnh

- Worktree mới phải cài gói trước: `CI=true corepack pnpm install --frozen-lockfile --prefer-offline` (chạy ở gốc worktree).
- `git commit`, `git worktree add/remove` và `git merge` phải chạy **ngoài sandbox** (thư mục `.git/worktrees` chỉ đọc trong sandbox).
- e2e phải chạy **ngoài sandbox** và có `PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright`.
- Mọi lệnh `corepack pnpm …` dưới đây chạy trong `apps/web` của worktree đang làm.
- **Gate** (mỗi task, thay `<cổng>` bằng cổng của task; ghi số test qua/trượt vào báo cáo task):

```bash
cd apps/web
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build \
  && E2E_PORT=<cổng> PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop --project=mobile
```

- **Tạo worktree** (chạy ở gốc repo chính `/Users/_qh.fol_/WebERPCtyBaoVe`, ngoài sandbox):

```bash
# Task 1 – một lần
git worktree add .claude/worktrees/ui-redesign -b feat/ui-redesign feat/ui-design-system
# Task 2–7 – sau khi Task 1 đã commit trên feat/ui-redesign; <x> = a b c d e f
git worktree add .claude/worktrees/ui-redesign-<x> -b feat/ui-redesign-<x> feat/ui-redesign
# Gộp (controller, sau review sạch từng task), trong worktree ui-redesign:
git merge --no-ff feat/ui-redesign-<x>
```

## Cấu trúc file mới

```
apps/web/src/components/ui/calendar.tsx              # lịch tự viết, tuần bắt đầu thứ Hai (Task 1)
apps/web/src/components/ui/date-input.tsx            # ô ngày dd/mm/yyyy, giá trị ISO (Task 1)
apps/web/src/components/patterns/status-mark.tsx     # dấu hình 9×9 (Task 1)
apps/web/src/components/patterns/form-section-nav.tsx  # thanh nhóm dính (Task 3)
apps/web/src/components/patterns/stat-tile.tsx       # ô số liệu bấm được (Task 4)
apps/web/src/components/patterns/property-grid.tsx   # nhóm thuộc tính dạng dl (Task 4)
apps/web/src/app/(admin)/nhan-su/[id]/employee-stats.ts  # ô số liệu hồ sơ (Task 4)
apps/web/src/app/(admin)/muc-tieu/[id]/site-stats.ts     # ô số liệu mục tiêu (Task 4)
apps/web/src/app/(admin)/bao-cao-ngay/[id]/report-stats.ts  # ô số liệu báo cáo ngày (Task 4)
apps/web/tests/unit/legacy-guard.test.ts             # chặn màu cũ và <input type="date"> (Task 1)
apps/web/tests/unit/nav-split.test.ts                # nhóm "Sắp triển khai" (Task 2)
apps/web/tests/component/date-input.test.tsx         # (Task 1)
apps/web/tests/component/schema-date.test.tsx        # FieldInput type date (Task 1)
apps/web/tests/component/scroll-region-vertical.test.tsx  # (Task 1)
apps/web/tests/component/form-section-nav.test.tsx   # (Task 3)
apps/web/tests/component/field-grid.test.tsx         # lưới 6 cột, "(không bắt buộc)" (Task 3)
apps/web/tests/component/stat-tile.test.tsx          # (Task 4)
apps/web/tests/component/detail-stats.test.tsx       # PropertyGrid, ô mục tiêu, ô báo cáo (Task 4)
apps/web/tests/component/kpi-row.test.tsx            # (Task 5)
apps/web/tests/e2e/m/visual-sweep-m.spec.ts          # quét /m trên project mobile (Task 8)
apps/web/tests/e2e/client-report-print.spec.ts       # kiểm tra bản in /r (Task 8)
```

## Bảng sở hữu file

Đường dẫn tính từ `apps/web/`. Mỗi file thuộc đúng một task song song. File có ghi "Task 1 → Task x" do Task 1 sửa trước (tuần tự), sau đó chỉ Task x được sửa. Cột cuối liệt kê các task **chỉ import** file đó (không sửa).

| File | Sở hữu | Chỉ import |
|---|---|---|
| `src/app/globals.css`, `src/app/layout.tsx` | Task 1 | — |
| `src/components/ui/{button,input,textarea,select,badge,tabs,card,table,sheet,dialog,scroll-region}.tsx` (sửa) và `{popover,label,checkbox,radio-group,dropdown-menu,command,alert-dialog,avatar,separator,skeleton,switch,tooltip,sonner,scroll-area}.tsx` (không sửa, giữ chủ để không task song song nào sửa) | Task 1 | 2–7 |
| `src/components/ui/{calendar,date-input}.tsx` (mới) | Task 1 | 3, 4, 5 |
| `src/components/patterns/{status-config.ts,status-chip.tsx,status-mark.tsx,page-header.tsx,form-dialog.tsx}` | Task 1 | 2–7 |
| `src/app/(admin)/nhan-su/status-meta.ts` | Task 1 | 4, 5 |
| `src/components/patterns/schema-form.tsx` | Task 1 → Task 3 | 4, 5 |
| `src/components/patterns/url-filters.tsx` | Task 1 → Task 5 | — |
| `src/app/(admin)/muc-tieu/[id]/schedule-form.tsx` | Task 1 → Task 4 | — |
| `src/components/reports/daily-report-view.tsx` | Task 1 → Task 7 | 4 |
| `tests/unit/{contrast-tokens,legacy-guard}.test.ts`, `tests/component/{status-chip,date-input,schema-date,scroll-region-vertical}.test.tsx`, `tests/e2e/daily-report.spec.ts` | Task 1 | — |
| `src/components/ui/{sidebar,breadcrumb}.tsx`, `src/components/shell/*`, `src/app/(admin)/layout.tsx` | Task 2 | — |
| `tests/unit/nav-split.test.ts`, `tests/component/command-menu.test.tsx`, `tests/e2e/shell.spec.ts` | Task 2 | — |
| `src/components/patterns/{field.tsx,form-section.tsx,sticky-save-bar.tsx,error-summary.tsx,form-section-nav.tsx}` | Task 3 | 4 (`field`) |
| `src/app/(admin)/nhan-su/field-specs.ts`, `src/app/(admin)/nhan-su/moi/*` | Task 3 | 4 (`field-specs`) |
| `tests/component/{form-section-nav,field-grid}.test.tsx`, `tests/e2e/employee-create.spec.ts` | Task 3 | — |
| `src/components/patterns/{record-layout,section-card,editable-section,activity-timeline,simple-table,stat-tile,property-grid}.tsx` | Task 4 | 5, 6 (`section-card` → `DefinitionList`) |
| `src/app/(admin)/nhan-su/[id]/*`, `src/app/(admin)/muc-tieu/[id]/*` (trừ `actions.ts` của thư mục cha), `src/app/(admin)/bao-cao-ngay/[id]/*` | Task 4 | — |
| `tests/component/{stat-tile,detail-stats,record-layout}.test.tsx` | Task 4 | — |
| `src/components/patterns/data-table/*`, `src/components/patterns/{kpi-card,empty-state,error-state,confirm-dialog}.tsx` | Task 5 | 7 (`kpi-row`) |
| `src/components/patrol/*` | Task 5 | 7 |
| `src/app/(admin)/tong-quan/*`, `src/app/(admin)/tuan-tra/page.tsx`, `src/app/(admin)/[...dangXayDung]/page.tsx` | Task 5 | — |
| `src/app/(admin)/nhan-su/{page,employee-table}.tsx`, `src/app/(admin)/nhan-su/ly-lich/{page,profile-preview}.tsx`, `src/app/(admin)/nhan-su/so-quan-ly-lao-dong/page.tsx` | Task 5 | — |
| `src/app/(admin)/muc-tieu/{page,site-table}.tsx`, `src/app/(admin)/bao-cao-ngay/{page,report-table}.tsx` | Task 5 | — |
| `tests/component/kpi-row.test.tsx` | Task 5 | — |
| `src/components/mobile/*`, `src/app/m/(app)/**` | Task 6 | — |
| `tests/e2e/m/{patrol-capture,offline-sync}.spec.ts` | Task 6 | — |
| `src/components/reports/print-button.tsx`, `src/app/r/**`, `src/app/dang-nhap/page.tsx`, `src/app/m/dang-nhap/page.tsx`, `src/app/khong-co-quyen/page.tsx` | Task 7 | — |
| `tests/e2e/m/visual-sweep-m.spec.ts`, `tests/e2e/client-report-print.spec.ts` | Task 8 | — |

Kiểm chứng không trùng: mỗi dòng có đúng một chủ trong 2–7; file "Task 1 → Task x" chỉ có một chủ song song. `tests/component/form-patterns.test.tsx`, `tests/component/schema-form.test.tsx`, `tests/component/scroll-region.test.tsx`, `tests/component/data-table.test.tsx`, `tests/unit/nav-config.test.ts` và các e2e không có trong bảng **không ai sửa**; chúng phải qua nguyên trạng. Lệnh kiểm tra trước khi gộp mỗi nhánh con:

```bash
git diff --name-only feat/ui-redesign...feat/ui-redesign-<x>   # mọi dòng phải thuộc cột "Sở hữu" = task <x>
```

## Quyết định khi spec chưa rõ

| # | Chỗ chưa rõ | Quyết định trong plan |
|---|---|---|
| Q1 | Một số giá trị hex ở 2.1 không đạt ngưỡng của chính spec: `--input` #CBD1DA trên nền 1.44:1; #3A404B tối; dấu `late` #D97706 2.99:1 trên nền; `--chart-1` tối #2453A6 dưới 3:1 trên `--card`. | Theo quy tắc 2.1 "chỉnh L, giữ hue": `--input` và chấm `upcoming` sáng `oklch(0.649 0.014 258.3)` (≈#8A8F98), tối `oklch(0.512 0.021 262.6)` (≈#606773); dấu `late` sáng `oklch(0.661 0.157 58.3)`; `--chart-1` tối `oklch(0.516 0.144 260.8)` (≈#3464B9). Ghi lại trong báo cáo Task 1. |
| Q2 | Spec không cho giá trị `--destructive`. | Giữ giá trị hiện tại (sáng `oklch(0.5 0.19 27)`, tối `oklch(0.68 0.18 25)`), đã đạt 4.5:1. |
| Q3 | `--radius` 0.375rem, nhưng shadcn tính `rounded-md` = radius − 2px = 4px, trái với "ô nhập và nút 6px". | Đổi ánh xạ: `--radius-sm` = radius − 2px (4px), `--radius-md` = radius (6px), `--radius-lg` = radius + 2px (8px), `--radius-xl` = radius + 6px (12px). Nút/ô nhập dùng `rounded-md`, khung `rounded-lg`, chip `rounded-full`. |
| Q4 | "Tiêu đề nhóm 17px / 650": font tĩnh chỉ có 400/500/600/700. | Khai báo đúng 650 trong `@utility text-group`; trình duyệt vẽ bằng 700 (quy tắc khớp font). Ghi chú cho chủ sản phẩm. |
| Q5 | 6.1 "Chế độ tối theo `prefers-color-scheme` khi người dùng chưa chọn" chỉ nói `/m`; next-themes 0.4.6 bỏ qua `ThemeProvider` lồng nhau. | Đổi ở layout gốc: `defaultTheme="system" enableSystem`. Hệ quả: web quản trị cũng theo hệ điều hành khi chưa chọn. **Cần chủ sản phẩm xác nhận**; nếu không đồng ý thì `/m` giữ sáng mặc định và ghi là chưa đáp ứng 6.1. |
| Q6 | 3.1 "Dưới 1024px, sidebar thành sheet… như hiện nay", nhưng hiện nay ngưỡng là 768px (`useIsMobile`) và e2e 768/1024 mong sidebar mở. | Giữ 768px ("như hiện nay"). Báo chủ sản phẩm. |
| Q7 | 6.3 ghi `h1` "Đăng nhập", nhưng chữ hiện tại là "Đăng nhập bản demo" / "App tuần tra" và visual-sweep kiểm đúng chữ đó. | Giữ chữ hiện tại (quy tắc "không đổi chữ trên màn" và quy tắc sửa test). Báo chủ sản phẩm. |
| Q8 | 4.1 "`FieldSpec.row` hiện có ánh xạ sang số cột". `row` hiện là mã nhóm hàng ("gt", "cccd"…), không chứa số cột. | Thêm trường tùy chọn `FieldSpec.span?: 2 \| 3 \| 6`. `fieldSpan(spec) = spec.span ?? (textarea ? 6 : 3)`. `row` giữ trong type nhưng không còn quyết định bố cục. Không đổi schema dữ liệu. |
| Q9 | Nhóm form không có trường bắt buộc (Trình độ, Chứng chỉ NVBV) theo câu chữ sẽ "Xong" ngay khi mở form. | Nhóm không có trường bắt buộc giữ trạng thái thường (không ✓) cho tới khi có lỗi. |
| Q10 | Ô số liệu cho mục tiêu, báo cáo ngày, khách hàng "chọn theo cùng quy tắc trong plan". | Mục tiêu: Điểm tuần tra, Tuân thủ 7 ngày, Nhân sự đang điều động, Báo cáo chờ duyệt. Báo cáo ngày (chỉ trang quản trị): Sự cố, Ảnh tiêu biểu, Bảo vệ trực, Link còn hiệu lực. **Khách hàng: không có trang chi tiết** (`/khach-hang` là trang đợt 2) nên không làm. |
| Q11 | 5.3 "ô Bỏ sót/Không an toàn là link tới danh sách ngoại lệ"; trang `/r` không được có link nội bộ và số KPI admin/`/r` phải giống hệt. | `PatrolKpiRow` nhận `exceptionsHref?`. Chỉ `/tuan-tra` truyền `#ngoai-le`; `DailyReportView` (admin và `/r`) không truyền, nên ô vẫn nền đỏ nhạt nhưng không link và không có "· xem". Tổng quan dùng `/tuan-tra` (href hiện có). |
| Q12 | 6.1 "một nút chính … cho lượt sắp đến hạn" trong khi mỗi ô cần chụp đang có nút riêng; e2e cần đủ 4 `o-can-chup` và link "Chụp Cổng chính". | Giữ 4 mục `o-can-chup` (thông tin, không nút). Một nút chính "Chụp {tên điểm}" cho `open[0]` (giữ chữ hiện có). Các mục còn lại bấm được bằng link cả hàng tới cùng URL `?chup=`. |
| Q13 | 4.2 combobox cho danh sách > 15 lựa chọn. | Hiện không có ô chọn nào quá 15 lựa chọn (seed: 5 mục tiêu, 2 chi nhánh, 3 dự án). Không làm combobox; ghi là "chưa ánh xạ, chưa phát sinh". |
| Q14 | Gợi ý "Không bắt buộc. Khách hàng sẽ thấy ghi chú này." (hộp duyệt báo cáo) trùng với nhãn mới "(không bắt buộc)". | Giữ nguyên chữ gợi ý (quy tắc chữ trên màn), báo chủ sản phẩm quyết định có bỏ hay không. |
| Q15 | 5.1 bỏ dải `meta` của đầu hồ sơ. | Hồ sơ nhân sự: mọi giá trị của `meta` đã có trong tab "Công tác", bỏ thẳng. Mục tiêu: "Chi nhánh" và "Chỉ huy" chuyển vào nhóm "Vị trí" (nhãn giữ nguyên); "Dự án hiệu lực" đã có ở "Dự án áp dụng"; "Địa chỉ" đã có ở "Vị trí". |
| Q16 | `StatusChip` nhận prop `icon` ở nhiều nơi gọi. | Giữ prop trong type, đánh dấu `@deprecated`, bỏ qua khi render; dấu hình lấy theo `tone`. Không phải sửa nơi gọi. |
| Q17 | Ảnh "trước" cho bộ ảnh duyệt. | Task 1 bước 0 chụp bộ "trước" bằng visual-sweep trên `feat/ui-design-system`, lưu `tests/e2e/__screenshots__/truoc/` (thư mục đã gitignore). |

---

### Task 1: Token, chữ, primitive, DateInput, dấu trạng thái và test chặn (chạy trước, một mình)

**Worktree:** `.claude/worktrees/ui-redesign`, nhánh `feat/ui-redesign`, cổng e2e **3131**.

**Files:**
- Modify: `src/app/globals.css`, `src/app/layout.tsx`
- Modify: `src/components/ui/{button,input,textarea,select,badge,tabs,card,table,sheet,dialog,scroll-region}.tsx`
- Create: `src/components/ui/calendar.tsx`, `src/components/ui/date-input.tsx`
- Create: `src/components/patterns/status-mark.tsx`
- Modify: `src/components/patterns/{status-config.ts,status-chip.tsx,page-header.tsx,form-dialog.tsx,schema-form.tsx,url-filters.tsx}`
- Modify: `src/app/(admin)/muc-tieu/[id]/schedule-form.tsx`, `src/app/(admin)/nhan-su/status-meta.ts`, `src/components/reports/daily-report-view.tsx`
- Test (rewrite): `tests/unit/contrast-tokens.test.ts`, `tests/component/status-chip.test.tsx`
- Test (create): `tests/unit/legacy-guard.test.ts`, `tests/component/date-input.test.tsx`, `tests/component/schema-date.test.tsx`, `tests/component/scroll-region-vertical.test.tsx`
- Test (edit, có lý do): `tests/e2e/daily-report.spec.ts` dòng 10

**Interfaces — Consumes:** `parseCssVariables`, `contrastRatio` (`@/lib/color/contrast`); `formatDate`, `formatNumber`, `formatPercent` (`@/lib/domain/format`); `isRealDate`, `toVnDate` (`@/lib/domain/time`); `SlotStatus` (`@/lib/domain/types`); `CertStatus` (`@/lib/domain/employee`); `Popover*` (`@/components/ui/popover`).

**Interfaces — Produces (đóng băng; Task 2–7 chỉ dùng, không đổi chữ ký):**

```ts
// src/components/patterns/status-config.ts
export type Tone = "on-time" | "late" | "missed" | "unsafe" | "upcoming" | "pending-sync";
export type MarkShape = "dot" | "half" | "x" | "triangle" | "dashed-ring" | "ring";
export const SLOT_STATUS_META: Record<SlotStatus, { label: string; tone: Tone; icon: LucideIcon }>; // icon chỉ cho ô lưới
export const TONE_SHAPE: Record<Tone, MarkShape>;
export function toneClasses(tone: Tone): { solid: string; mark: string; text: string };
// src/components/patterns/status-mark.tsx
export function StatusMark(props: { tone: Tone; className?: string }): JSX.Element; // <svg data-shape aria-hidden>
// src/components/patterns/status-chip.tsx
type StatusChipProps = ({ status: SlotStatus } | { tone: Tone; label: string; /** @deprecated */ icon?: LucideIcon })
  & { className?: string; size?: "sm" | "md" | "lg"; detail?: string };
// render: <span data-slot="status-chip" data-tone data-variant="solid"|"mark">
// src/components/patterns/page-header.tsx
export function PageHeader(props: { title: string; description?: string; actions?: React.ReactNode }): JSX.Element;
// src/components/patterns/form-dialog.tsx
export function FormDialog(props: { title: string; description?: string; trigger: React.ReactNode; children: React.ReactNode; size?: "dialog" | "sheet" }): JSX.Element;
// src/components/ui/date-input.tsx
export const DATE_INVALID_MESSAGE = "Ngày không hợp lệ";
export function parseViDate(text: string): string | null;
export function maskViDate(raw: string): string;
export interface DateInputProps { id: string; value: string; onChange(iso: string): void; onBlur?(): void; name?: string; min?: string; max?: string;
  disabled?: boolean; inputRef?: React.Ref<HTMLInputElement>; className?: string; onErrorChange?(message: string | null): void;
  "aria-invalid"?: boolean; "aria-describedby"?: string; "aria-required"?: boolean }
export function DateInput(props: DateInputProps): JSX.Element;
// src/components/ui/scroll-region.tsx – chữ ký giữ nguyên { label?, className?, children }; đo tràn cả ngang lẫn dọc
// src/components/reports/daily-report-view.tsx
export function DailyReportView(props: { data: DailyReportData; variant: "admin" | "client"; linkExpiresAt?: string; headerExtra?: React.ReactNode }): JSX.Element;
// id các phần: tong-hop, luoi-tuan-tra, su-co, anh, bao-ve, phe-duyet
```

Lớp CSS dùng chung (đóng băng): `surface-flat`, `surface-frame` (nền `--card`, viền 1px `--border`, bo 8px, không bóng), `surface-warning`, `surface-danger` (nền/viền/chữ theo bộ cảnh báo 2.1, bo 8px), `text-title` (26px/700/-0.02em/1.25), `text-group` (17px/650/-0.01em), `tabular`, `hatch`; màu Tailwind mới `*-status-{tone}-mark`, `*-warning-{bg,border,fg}`, `*-danger-{bg,border,fg}`. Thuộc tính in: `data-print-keep-color` giữ nền khi in.

- [ ] **Step 0: Chụp bộ ảnh "trước"** (trên `feat/ui-design-system`, trước khi sửa gì)

```bash
cd .claude/worktrees/ui-redesign && CI=true corepack pnpm install --frozen-lockfile --prefer-offline
cd apps/web
E2E_PORT=3131 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/visual-sweep.spec.ts
mkdir -p tests/e2e/__screenshots__/truoc && cp tests/e2e/__screenshots__/*.png tests/e2e/__screenshots__/truoc/
ls tests/e2e/__screenshots__/truoc | wc -l   # mong đợi 100 (25 route × 2 cỡ × 2 chủ đề)
```

Nếu sweep trượt trên nhánh gốc thì ghi lại tên test trượt, vẫn giữ ảnh đã chụp và báo controller trước khi đi tiếp.

- [ ] **Step 1: Viết test tương phản mới (đỏ)** — thay toàn bộ `tests/unit/contrast-tokens.test.ts`:

```ts
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseCssVariables } from "@/lib/color/contrast";

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/app/globals.css"), "utf8");
const STATUSES = ["on-time", "late", "missed", "unsafe", "upcoming", "pending-sync"] as const;
const MARKED = STATUSES.filter((s) => s !== "unsafe"); // unsafe là nhãn đặc: kiểm chữ trên nền nhãn, không kiểm dấu trên nền trang
const SOLID_CELLS = STATUSES.filter((s) => s !== "upcoming"); // upcoming không có nền đặc, chỉ có chấm

type Pair = [fg: string, bg: string, min: number];
/** Spec 2.1: chữ thường 4.5; icon, viền ô nhập, viền focus 3 */
const PAIRS: Pair[] = [
  ["foreground", "background", 4.5], ["foreground", "card", 4.5], ["card-foreground", "card", 4.5], ["popover-foreground", "popover", 4.5],
  ["muted-foreground", "background", 4.5], ["muted-foreground", "card", 4.5], ["muted-foreground", "muted", 4.5],
  ["secondary-foreground", "secondary", 4.5], ["primary-foreground", "primary", 4.5],
  ["accent-foreground", "accent", 4.5], ["accent-foreground", "background", 4.5], ["accent-foreground", "card", 4.5],
  ["destructive", "background", 4.5], ["destructive", "card", 4.5], ["destructive-foreground", "destructive", 4.5],
  ["sidebar-foreground", "sidebar", 4.5], ["sidebar-muted", "sidebar", 4.5], ["sidebar-accent-foreground", "sidebar-accent", 4.5], ["sidebar-primary-foreground", "sidebar-primary", 4.5],
  ["warning-fg", "warning-bg", 4.5], ["danger-fg", "danger-bg", 4.5],
  ["input", "background", 3], ["input", "card", 3],
  ["ring", "background", 3], ["ring", "card", 3], ["sidebar-ring", "sidebar", 3], ["primary", "background", 3],
  ...STATUSES.map((s): Pair => [`status-${s}-fg`, `status-${s}-bg`, 4.5]),
  ...MARKED.flatMap((s): Pair[] => [[`status-${s}-fg`, "background", 4.5], [`status-${s}-mark`, "background", 3], [`status-${s}-mark`, "card", 3]]),
  ...SOLID_CELLS.map((s): Pair => [`status-${s}-on`, `status-${s}`, 3]),
  ["status-upcoming-on", "card", 3],
];
/** Spec 6.1: chữ chính trên nền chính của app /m đạt 7:1 */
const AAA: Pair[] = [["foreground", "background", 7], ["foreground", "card", 7]];
/** Spec 2.1: biểu đồ bản tối đạt 3:1 với --card */
const DARK_CHARTS: Pair[] = [1, 2, 3, 4, 5].map((i): Pair => [`chart-${i}`, "card", 3]);

const vars = (mode: ":root" | ".dark") => ({ ...parseCssVariables(css, ":root"), ...(mode === ".dark" ? parseCssVariables(css, ".dark") : {}) });

for (const mode of [":root", ".dark"] as const) {
  describe(`tương phản token ${mode}`, () => {
    const v = vars(mode);
    const pairs = [...PAIRS, ...AAA, ...(mode === ".dark" ? DARK_CHARTS : [])];
    it.each(pairs)("%s trên %s ≥ %s", (fg, bg, min) => {
      expect(v[fg], `thiếu --${fg}`).toBeDefined();
      expect(v[bg], `thiếu --${bg}`).toBeDefined();
      expect(contrastRatio(v[fg]!, v[bg]!)).toBeGreaterThanOrEqual(min);
    });
  });
}

describe("token đã bỏ", () => {
  it("không còn --brass", () => {
    expect(parseCssVariables(css, ":root")).not.toHaveProperty("brass");
    expect(parseCssVariables(css, ".dark")).not.toHaveProperty("brass");
  });
  it("--sidebar bằng --background, --sidebar-primary bằng --primary", () => {
    for (const mode of [":root", ".dark"] as const) {
      const v = vars(mode);
      expect(v.sidebar).toBe(v.background);
      expect(v["sidebar-primary"]).toBe(v.primary);
    }
  });
  it("--radius là 0.375rem", () => expect(parseCssVariables(css, ":root").radius).toBe("0.375rem"));
});
```

Test bỏ cặp `brass` (token bị bỏ theo 2.1) và hạ `primary` trên `background` từ 4.5 xuống 3: `--primary` mới là màu nút/viền, chữ nhấn dùng `--accent-foreground` (đã kiểm 4.5). Đây là cập nhật theo bảng 2.1, không phải assertion nghiệp vụ; ghi vào báo cáo task.

- [ ] **Step 2: Viết test chặn màu cũ (đỏ)** — `tests/unit/legacy-guard.test.ts`:

```ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCssVariables } from "@/lib/color/contrast";

const SRC = path.resolve(import.meta.dirname, "../../src");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = path.join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|css)$/.test(n) ? [p] : [];
});
const FILES = walk(SRC).map((p) => ({ rel: path.relative(SRC, p), text: readFileSync(p, "utf8") }));
const hits = (re: RegExp, skip: (rel: string) => boolean = () => false) =>
  FILES.filter((f) => !skip(f.rel) && re.test(f.text)).map((f) => f.rel);
const hue = (v: string) => Number(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(v)?.[1] ?? NaN);

describe("chặn màu và ô ngày cũ (spec 8)", () => {
  it("không còn token hay class brass", () => {
    expect(hits(/\bbrass\b/)).toEqual([]);
  });
  it("không còn màu hue 165 (xanh rêu cũ) trong src", () => {
    expect(hits(/oklch\([^)]*\s16[0-9](\.\d+)?\s*\)/)).toEqual([]);
  });
  it("--sidebar-primary không phải vàng (hue 60–100) ở cả sáng và tối", () => {
    const css = readFileSync(path.join(SRC, "app/globals.css"), "utf8");
    for (const sel of [":root", ".dark"] as const) {
      const v = parseCssVariables(css, sel)["sidebar-primary"];
      if (v === undefined) continue; // .dark có thể không ghi đè
      const h = hue(v);
      expect(h >= 60 && h <= 100, `${sel} --sidebar-primary ${v}`).toBe(false);
    }
  });
  it('không còn <input type="date"> ngoài DateInput', () => {
    expect(hits(/type=\{?\s*["']date["']/, (rel) => rel === path.join("components", "ui", "date-input.tsx"))).toEqual([]);
  });
});
```

- [ ] **Step 3: Chạy, xác nhận đỏ**

Run: `corepack pnpm exec vitest run tests/unit/contrast-tokens.test.ts tests/unit/legacy-guard.test.ts`
Expected: FAIL — thiếu `--status-*-mark`, `--warning-*`, `--danger-*`; còn `brass`; `--sidebar-primary` hue 80; 2 file còn `type="date"`.

- [ ] **Step 4: Thay token trong `src/app/globals.css`**

4a. Thay 7 dòng `@import "@fontsource/be-vietnam-pro/…"` bằng (thêm 700):

```css
@import "@fontsource/be-vietnam-pro/vietnamese-400.css";
@import "@fontsource/be-vietnam-pro/vietnamese-500.css";
@import "@fontsource/be-vietnam-pro/vietnamese-600.css";
@import "@fontsource/be-vietnam-pro/vietnamese-700.css";
@import "@fontsource/be-vietnam-pro/latin-400.css";
@import "@fontsource/be-vietnam-pro/latin-500.css";
@import "@fontsource/be-vietnam-pro/latin-600.css";
@import "@fontsource/be-vietnam-pro/latin-700.css";
```

4b. Thay toàn bộ khối `:root { … }` và `.dark { … }` bằng (giá trị literal oklch vì `parseCssVariables` chỉ đọc literal; chú thích là hex gốc của spec, dòng không có chú thích là giá trị đã chỉnh theo Q1/Q2):

```css
:root {
  --radius: 0.375rem;
  --background: oklch(0.979 0.003 264.5); /* #F7F8FA */
  --foreground: oklch(0.2 0.01 268.2); /* #14161B */
  --card: oklch(1 0 0); /* #FFFFFF */
  --card-foreground: oklch(0.2 0.01 268.2); /* #14161B */
  --popover: oklch(1 0 0); /* #FFFFFF */
  --popover-foreground: oklch(0.2 0.01 268.2); /* #14161B */
  --primary: oklch(0.458 0.144 260.8); /* #2453A6 */
  --primary-foreground: oklch(1 0 0); /* #FFFFFF */
  --secondary: oklch(0.963 0.005 258.3); /* #F1F3F6 */
  --secondary-foreground: oklch(0.2 0.01 268.2); /* #14161B */
  --muted: oklch(0.963 0.005 258.3); /* #F1F3F6 */
  --muted-foreground: oklch(0.495 0.024 264.3); /* #5B6270 */
  --accent: oklch(0.944 0.018 261.3); /* #E6EDF9 */
  --accent-foreground: oklch(0.381 0.118 261.1); /* #1B3F80 */
  --destructive: oklch(0.5 0.19 27);
  --destructive-foreground: oklch(0.985 0.01 27);
  --border: oklch(0.924 0.008 260.7); /* #E3E6EB */
  --input: oklch(0.649 0.014 258.3);
  --ring: oklch(0.458 0.144 260.8); /* #2453A6 */
  --chart-1: oklch(0.458 0.144 260.8); /* #2453A6 */
  --chart-2: oklch(0.631 0.111 181.6); /* #0E9F8E */
  --chart-3: oklch(0.769 0.165 70.1); /* #F59E0B */
  --chart-4: oklch(0.577 0.215 27.3); /* #DC2626 */
  --chart-5: oklch(0.652 0.019 264.4); /* #8A909C */
  --sidebar: oklch(0.979 0.003 264.5); /* #F7F8FA */
  --sidebar-foreground: oklch(0.2 0.01 268.2); /* #14161B */
  --sidebar-primary: oklch(0.458 0.144 260.8); /* #2453A6 */
  --sidebar-primary-foreground: oklch(1 0 0); /* #FFFFFF */
  --sidebar-accent: oklch(1 0 0); /* #FFFFFF */
  --sidebar-accent-foreground: oklch(0.381 0.118 261.1); /* #1B3F80 */
  --sidebar-border: oklch(0.924 0.008 260.7); /* #E3E6EB */
  --sidebar-ring: oklch(0.458 0.144 260.8); /* #2453A6 */
  --sidebar-muted: oklch(0.495 0.024 264.3); /* #5B6270 */
  --warning-bg: oklch(0.987 0.021 95.3); /* #FFFBEB */
  --warning-border: oklch(0.879 0.153 91.6); /* #FCD34D */
  --warning-fg: oklch(0.473 0.125 46.2); /* #92400E */
  --danger-bg: oklch(0.971 0.013 17.4); /* #FEF2F2 */
  --danger-border: oklch(0.808 0.103 19.6); /* #FCA5A5 */
  --danger-fg: oklch(0.444 0.161 26.9); /* #991B1B */
  --status-on-time: oklch(0.527 0.137 150.1); /* #15803D */
  --status-on-time-on: oklch(1 0 0); /* #FFFFFF */
  --status-on-time-mark: oklch(0.527 0.137 150.1); /* #15803D */
  --status-on-time-bg: oklch(1 0 0); /* #FFFFFF */
  --status-on-time-fg: oklch(0.2 0.01 268.2); /* #14161B */
  --status-late: oklch(0.769 0.165 70.1); /* #F59E0B */
  --status-late-on: oklch(0.286 0.064 53.8); /* #422006 */
  --status-late-mark: oklch(0.661 0.157 58.3);
  --status-late-bg: oklch(1 0 0); /* #FFFFFF */
  --status-late-fg: oklch(0.2 0.01 268.2); /* #14161B */
  --status-missed: oklch(0.577 0.215 27.3); /* #DC2626 */
  --status-missed-on: oklch(1 0 0); /* #FFFFFF */
  --status-missed-mark: oklch(0.577 0.215 27.3); /* #DC2626 */
  --status-missed-bg: oklch(1 0 0); /* #FFFFFF */
  --status-missed-fg: oklch(0.444 0.161 26.9); /* #991B1B */
  --status-unsafe: oklch(0.455 0.171 13.7); /* #9F1239 */
  --status-unsafe-on: oklch(1 0 0); /* #FFFFFF */
  --status-unsafe-mark: oklch(1 0 0); /* #FFFFFF */
  --status-unsafe-bg: oklch(0.455 0.171 13.7); /* #9F1239 */
  --status-unsafe-fg: oklch(1 0 0); /* #FFFFFF */
  --status-pending-sync: oklch(0.491 0.241 292.6); /* #6D28D9 */
  --status-pending-sync-on: oklch(1 0 0); /* #FFFFFF */
  --status-pending-sync-mark: oklch(0.491 0.241 292.6); /* #6D28D9 */
  --status-pending-sync-bg: oklch(1 0 0); /* #FFFFFF */
  --status-pending-sync-fg: oklch(0.495 0.024 264.3); /* #5B6270 */
  --status-upcoming: oklch(1 0 0); /* #FFFFFF */
  --status-upcoming-on: oklch(0.649 0.014 258.3);
  --status-upcoming-mark: oklch(0.652 0.019 264.4); /* #8A909C */
  --status-upcoming-bg: oklch(1 0 0); /* #FFFFFF */
  --status-upcoming-fg: oklch(0.495 0.024 264.3); /* #5B6270 */
}

.dark {
  --background: oklch(0.177 0.009 264.3); /* #0F1115 */
  --foreground: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --card: oklch(0.217 0.013 264.3); /* #171A20 */
  --card-foreground: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --popover: oklch(0.217 0.013 264.3); /* #171A20 */
  --popover-foreground: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --primary: oklch(0.542 0.148 262.1); /* #3D6BC4 */
  --primary-foreground: oklch(1 0 0); /* #FFFFFF */
  --secondary: oklch(0.247 0.016 264.2); /* #1D2129 */
  --secondary-foreground: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --muted: oklch(0.247 0.016 264.2); /* #1D2129 */
  --muted-foreground: oklch(0.707 0.019 261.3); /* #9AA1AD */
  --accent: oklch(0.276 0.049 265.3); /* #1C2740 */
  --accent-foreground: oklch(0.795 0.087 261.4); /* #9DBDF5 */
  --destructive: oklch(0.68 0.18 25);
  --destructive-foreground: oklch(0.17 0.03 25);
  --border: oklch(0.304 0.018 262.2); /* #2A2F38 */
  --input: oklch(0.512 0.021 262.6);
  --ring: oklch(0.726 0.117 262.1); /* #7EA6F0 */
  --chart-1: oklch(0.516 0.144 260.8);
  --chart-2: oklch(0.631 0.111 181.6); /* #0E9F8E */
  --chart-3: oklch(0.769 0.165 70.1); /* #F59E0B */
  --chart-4: oklch(0.577 0.215 27.3); /* #DC2626 */
  --chart-5: oklch(0.652 0.019 264.4); /* #8A909C */
  --sidebar: oklch(0.177 0.009 264.3); /* #0F1115 */
  --sidebar-foreground: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --sidebar-primary: oklch(0.542 0.148 262.1); /* #3D6BC4 */
  --sidebar-primary-foreground: oklch(1 0 0); /* #FFFFFF */
  --sidebar-accent: oklch(0.247 0.016 264.2); /* #1D2129 */
  --sidebar-accent-foreground: oklch(0.795 0.087 261.4); /* #9DBDF5 */
  --sidebar-border: oklch(0.304 0.018 262.2); /* #2A2F38 */
  --sidebar-ring: oklch(0.726 0.117 262.1); /* #7EA6F0 */
  --sidebar-muted: oklch(0.707 0.019 261.3); /* #9AA1AD */
  --warning-bg: oklch(0.252 0.041 89.3); /* #2A2108 */
  --warning-border: oklch(0.457 0.086 88.5); /* #6B5410 */
  --warning-fg: oklch(0.879 0.153 91.6); /* #FCD34D */
  --danger-bg: oklch(0.218 0.04 20.8); /* #2A1212 */
  --danger-border: oklch(0.396 0.133 25.7); /* #7F1D1D */
  --danger-fg: oklch(0.808 0.103 19.6); /* #FCA5A5 */
  --status-on-time-mark: oklch(0.8 0.182 151.7); /* #4ADE80 */
  --status-on-time-bg: oklch(0.217 0.013 264.3); /* #171A20 */
  --status-on-time-fg: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --status-late-mark: oklch(0.837 0.164 84.4); /* #FBBF24 */
  --status-late-bg: oklch(0.217 0.013 264.3); /* #171A20 */
  --status-late-fg: oklch(0.937 0.006 264.5); /* #E8EAEE */
  --status-missed-mark: oklch(0.711 0.166 22.2); /* #F87171 */
  --status-missed-bg: oklch(0.217 0.013 264.3); /* #171A20 */
  --status-missed-fg: oklch(0.808 0.103 19.6); /* #FCA5A5 */
  --status-unsafe: oklch(0.455 0.171 13.7); /* #9F1239 */
  --status-unsafe-bg: oklch(0.514 0.198 16.9); /* #BE123C */
  --status-pending-sync-mark: oklch(0.709 0.159 293.5); /* #A78BFA */
  --status-pending-sync-bg: oklch(0.217 0.013 264.3); /* #171A20 */
  --status-pending-sync-fg: oklch(0.707 0.019 261.3); /* #9AA1AD */
  --status-upcoming: oklch(0.217 0.013 264.3); /* #171A20 */
  --status-upcoming-on: oklch(0.512 0.021 262.6);
  --status-upcoming-mark: oklch(0.551 0.023 264.4); /* #6B7280 */
  --status-upcoming-bg: oklch(0.217 0.013 264.3); /* #171A20 */
  --status-upcoming-fg: oklch(0.707 0.019 261.3); /* #9AA1AD */
}
```

4c. Thay toàn bộ khối `@theme inline { … }` bằng:

```css
@theme inline {
  --font-sans: "Be Vietnam Pro", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
  --radius-sm: calc(var(--radius) - 2px);
  --radius-md: var(--radius);
  --radius-lg: calc(var(--radius) + 2px);
  --radius-xl: calc(var(--radius) + 6px);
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
  --color-warning-bg: var(--warning-bg);
  --color-warning-border: var(--warning-border);
  --color-warning-fg: var(--warning-fg);
  --color-danger-bg: var(--danger-bg);
  --color-danger-border: var(--danger-border);
  --color-danger-fg: var(--danger-fg);
  --color-status-on-time: var(--status-on-time);
  --color-status-on-time-on: var(--status-on-time-on);
  --color-status-on-time-mark: var(--status-on-time-mark);
  --color-status-on-time-bg: var(--status-on-time-bg);
  --color-status-on-time-fg: var(--status-on-time-fg);
  --color-status-late: var(--status-late);
  --color-status-late-on: var(--status-late-on);
  --color-status-late-mark: var(--status-late-mark);
  --color-status-late-bg: var(--status-late-bg);
  --color-status-late-fg: var(--status-late-fg);
  --color-status-missed: var(--status-missed);
  --color-status-missed-on: var(--status-missed-on);
  --color-status-missed-mark: var(--status-missed-mark);
  --color-status-missed-bg: var(--status-missed-bg);
  --color-status-missed-fg: var(--status-missed-fg);
  --color-status-unsafe: var(--status-unsafe);
  --color-status-unsafe-on: var(--status-unsafe-on);
  --color-status-unsafe-mark: var(--status-unsafe-mark);
  --color-status-unsafe-bg: var(--status-unsafe-bg);
  --color-status-unsafe-fg: var(--status-unsafe-fg);
  --color-status-upcoming: var(--status-upcoming);
  --color-status-upcoming-on: var(--status-upcoming-on);
  --color-status-upcoming-mark: var(--status-upcoming-mark);
  --color-status-upcoming-bg: var(--status-upcoming-bg);
  --color-status-upcoming-fg: var(--status-upcoming-fg);
  --color-status-pending-sync: var(--status-pending-sync);
  --color-status-pending-sync-on: var(--status-pending-sync-on);
  --color-status-pending-sync-mark: var(--status-pending-sync-mark);
  --color-status-pending-sync-bg: var(--status-pending-sync-bg);
  --color-status-pending-sync-fg: var(--status-pending-sync-fg);
}
```

4d. Thay khối `@layer base { … }` và **cả hai** khối `@media print { … }` cuối file bằng:

```css
@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground font-sans antialiased; font-size: 14px; line-height: 1.5; font-feature-settings: "tnum" 0; }
  .tabular { font-variant-numeric: tabular-nums; }
  .hatch { background-image: repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklch, currentColor 22%, transparent) 4px 6px); }
}

@utility surface-flat { background-color: transparent; }
@utility surface-frame { background-color: var(--card); border: 1px solid var(--border); border-radius: 8px; }
@utility surface-warning { background-color: var(--warning-bg); border: 1px solid var(--warning-border); border-radius: 8px; }
@utility surface-danger { background-color: var(--danger-bg); border: 1px solid var(--danger-border); border-radius: 8px; }
@utility text-title { font-size: 26px; line-height: 1.25; font-weight: 700; letter-spacing: -0.02em; }
@utility text-group { font-size: 17px; line-height: 1.35; font-weight: 650; letter-spacing: -0.01em; }

/* In dùng chung (spec 6.2 và 7.1): A4, lề 12mm, nền trắng, chỉ giữ màu ô lưới, chip và phần tử đánh dấu */
@media print {
  @page { size: A4; margin: 12mm; }
  html, body { background: #fff !important; color: #000 !important; }
  .no-print, [data-slot="sidebar"], header.sticky, [data-sonner-toaster] { display: none !important; }
  main#noi-dung { padding: 0 !important; max-width: none !important; }
  body *:not([data-slot="status-chip"]):not([data-slot-id]):not([data-slot-id] *):not([data-print-keep-color]):not([data-print-keep-color] *) {
    background-color: transparent !important; box-shadow: none !important;
  }
  [data-slot="status-chip"], [data-slot-id], [data-slot-id] *, [data-print-keep-color], [data-print-keep-color] * {
    print-color-adjust: exact; -webkit-print-color-adjust: exact;
  }
  section, figure, tr, li { break-inside: avoid; }
}
```

- [ ] **Step 5: Chế độ tối theo hệ điều hành** (Q5) — trong `src/app/layout.tsx` thay

```tsx
<ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
```

bằng

```tsx
<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
```

- [ ] **Step 6: Chạy test token**

Run: `corepack pnpm exec vitest run tests/unit/contrast-tokens.test.ts tests/unit/contrast.test.ts`
Expected: PASS, 120 test trong `contrast-tokens`: 56 cặp cho `:root`, 61 cặp cho `.dark` (thêm 5 cặp biểu đồ), và 3 test "token đã bỏ".
`legacy-guard` vẫn đỏ ở test `type="date"` (sửa ở Step 12).

- [ ] **Step 7: Test dấu trạng thái (đỏ)** — thay toàn bộ `tests/component/status-chip.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusChip } from "@/components/patterns/status-chip";
import { SLOT_STATUS_META, TONE_SHAPE } from "@/components/patterns/status-config";
import type { SlotStatus } from "@/lib/domain/types";

const SHAPE_BY_STATUS: Record<SlotStatus, string> = {
  on_time: "dot", late: "half", missed: "x", unsafe: "triangle", pending_sync: "dashed-ring", upcoming: "ring",
};

describe("StatusChip", () => {
  it.each(Object.entries(SHAPE_BY_STATUS))("%s có dấu hình %s ẩn với trình đọc màn hình và luôn có chữ", (status, shape) => {
    const { container } = render(<StatusChip status={status as SlotStatus} />);
    expect(screen.getByText(SLOT_STATUS_META[status as SlotStatus].label)).toBeInTheDocument();
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("data-shape")).toBe(shape);
    expect(svg.getAttribute("aria-hidden")).toBe("true");
  });
  it("mỗi trạng thái một hình khác nhau", () => {
    expect(new Set(Object.values(TONE_SHAPE)).size).toBe(6);
  });
  it("chỉ unsafe là nhãn đặc", () => {
    for (const status of Object.keys(SHAPE_BY_STATUS) as SlotStatus[]) {
      const { container, unmount } = render(<StatusChip status={status} />);
      expect(container.firstElementChild!.getAttribute("data-variant")).toBe(status === "unsafe" ? "solid" : "mark");
      unmount();
    }
  });
  it("chip theo tone dùng cùng dấu hình và hiện chi tiết", () => {
    const { container } = render(<StatusChip tone="late" label="Sắp hết hạn" detail="còn 20 ngày" />);
    expect(container.querySelector("svg")!.getAttribute("data-shape")).toBe("half");
    expect(container.firstElementChild).toHaveTextContent("Sắp hết hạn · còn 20 ngày");
  });
});
```

Lý do sửa test: test cũ "không an toàn có nền gạch chéo" bám vào kiểu chip nền pastel có sọc, kiểu này bị bỏ ở spec 2.1 (sọc chỉ còn trên ô lưới). Test thay thế kiểm đúng yêu cầu mới ở spec 8 ("chỉ `unsafe` là nhãn đặc"). Test "có nhãn chữ và icon ẩn" được giữ dưới dạng kiểm `data-shape` + `aria-hidden` + chữ.

Run: `corepack pnpm exec vitest run tests/component/status-chip.test.tsx` → FAIL (`TONE_SHAPE` chưa có).

- [ ] **Step 8: Viết dấu trạng thái**

`src/components/patterns/status-config.ts` (thay toàn bộ):

```ts
import { CircleCheck, CircleDashed, CircleX, Clock, CloudUpload, TriangleAlert, type LucideIcon } from "lucide-react";
import type { SlotStatus } from "@/lib/domain/types";

export type Tone = "on-time" | "late" | "missed" | "unsafe" | "upcoming" | "pending-sync";
export type MarkShape = "dot" | "half" | "x" | "triangle" | "dashed-ring" | "ring";

/** icon chỉ dùng trong ô lưới tuần tra (spec 5.3: "Icon trong ô giữ nguyên"); chip dùng dấu hình */
export const SLOT_STATUS_META: Record<SlotStatus, { label: string; tone: Tone; icon: LucideIcon }> = {
  on_time: { label: "Đúng giờ", tone: "on-time", icon: CircleCheck },
  late: { label: "Trễ", tone: "late", icon: Clock },
  missed: { label: "Bỏ sót", tone: "missed", icon: CircleX },
  unsafe: { label: "Không an toàn", tone: "unsafe", icon: TriangleAlert },
  upcoming: { label: "Chưa tới giờ", tone: "upcoming", icon: CircleDashed },
  pending_sync: { label: "Chờ đồng bộ", tone: "pending-sync", icon: CloudUpload },
};

export const TONE_SHAPE: Record<Tone, MarkShape> = {
  "on-time": "dot", late: "half", missed: "x", unsafe: "triangle", "pending-sync": "dashed-ring", upcoming: "ring",
};

/** Class đầy đủ (không ghép chuỗi động) để Tailwind quét được.
 *  solid: ô lưới tuần tra (nền đặc + màu icon) · mark: màu dấu hình · text: kiểu chữ của chip */
const TONE_CLASSES: Record<Tone, { solid: string; mark: string; text: string }> = {
  "on-time": { solid: "bg-status-on-time text-status-on-time-on", mark: "text-status-on-time-mark", text: "text-status-on-time-fg" },
  late: { solid: "bg-status-late text-status-late-on", mark: "text-status-late-mark", text: "text-status-late-fg" },
  missed: { solid: "bg-status-missed text-status-missed-on", mark: "text-status-missed-mark", text: "font-semibold text-status-missed-fg" },
  unsafe: { solid: "bg-status-unsafe text-status-unsafe-on hatch", mark: "text-status-unsafe-mark", text: "rounded-[4px] bg-status-unsafe-bg px-[7px] py-[2px] font-semibold text-status-unsafe-fg" },
  upcoming: { solid: "bg-transparent text-status-upcoming-on", mark: "text-status-upcoming-mark", text: "text-status-upcoming-fg" },
  "pending-sync": { solid: "bg-status-pending-sync text-status-pending-sync-on", mark: "text-status-pending-sync-mark", text: "text-status-pending-sync-fg" },
};

export function toneClasses(tone: Tone) {
  return TONE_CLASSES[tone];
}
```

`src/components/patterns/status-mark.tsx` (mới):

```tsx
import { cn } from "@/lib/utils";
import { TONE_SHAPE, toneClasses, type MarkShape, type Tone } from "./status-config";

const SHAPES: Record<MarkShape, React.ReactNode> = {
  dot: <circle cx="4.5" cy="4.5" r="4.5" fill="currentColor" />,
  half: (<><circle cx="4.5" cy="4.5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M4.5 0.75a3.75 3.75 0 0 1 0 7.5z" fill="currentColor" /></>),
  x: <path d="M1.5 1.5l6 6M7.5 1.5l-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />,
  triangle: <path d="M4.5 0.5L8.75 8.25H0.25z" fill="currentColor" />,
  "dashed-ring": <circle cx="4.5" cy="4.5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 1.6" />,
  ring: <circle cx="4.5" cy="4.5" r="3.75" fill="none" stroke="currentColor" strokeWidth="1.5" />,
};

/** Dấu hình 9×9px đứng trước chữ trạng thái (spec 2.1). Luôn aria-hidden: chữ bên cạnh mang nghĩa. */
export function StatusMark({ tone, className }: { tone: Tone; className?: string }) {
  const shape = TONE_SHAPE[tone];
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true" focusable="false" data-shape={shape}
      className={cn("shrink-0", toneClasses(tone).mark, className)}>
      {SHAPES[shape]}
    </svg>
  );
}
```

`src/components/patterns/status-chip.tsx` (thay toàn bộ):

```tsx
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SlotStatus } from "@/lib/domain/types";
import { SLOT_STATUS_META, toneClasses, type Tone } from "./status-config";
import { StatusMark } from "./status-mark";

type Props = ({ status: SlotStatus } | { tone: Tone; label: string; /** @deprecated Bỏ qua từ đợt 1.5: dấu hình lấy theo tone */ icon?: LucideIcon })
  & { className?: string; size?: "sm" | "md" | "lg"; detail?: string };

/** Trạng thái = dấu hình + chữ (spec 2.1). Chỉ "unsafe" là nhãn nền đặc. */
export function StatusChip(props: Props) {
  const meta = "status" in props ? SLOT_STATUS_META[props.status] : { tone: props.tone, label: props.label };
  const solid = meta.tone === "unsafe";
  return (
    <span data-slot="status-chip" data-tone={meta.tone} data-variant={solid ? "solid" : "mark"}
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", props.size === "lg" ? "text-sm" : "text-[13px]", toneClasses(meta.tone).text, props.className)}>
      <StatusMark tone={meta.tone} />
      <span>{meta.label}{props.detail && <span className={solid ? undefined : "text-muted-foreground"}> · {props.detail}</span>}</span>
    </span>
  );
}
```

`src/app/(admin)/nhan-su/status-meta.ts`: đổi đúng một giá trị, `terminated: { tone: "upcoming", icon: UserX }` → `terminated: { tone: "missed", icon: UserX }` (bảng chip 2.1: "Đã hết hạn / nghỉ việc → X, `missed`").

Run: `corepack pnpm exec vitest run tests/component/status-chip.test.tsx` → PASS (9 test).

- [ ] **Step 9: Test DateInput (đỏ)** — `tests/component/date-input.test.tsx`:

```tsx
// @vitest-environment jsdom
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DateInput } from "@/components/ui/date-input";

function Harness({ initial = "", min, max, onChange = () => {} }: { initial?: string; min?: string; max?: string; onChange?: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <label htmlFor="ngay">Ngày cấp</label>
      <DateInput id="ngay" value={v} min={min} max={max} onChange={(x) => { setV(x); onChange(x); }} />
      <output data-testid="gia-tri">{v}</output>
      <button type="button">Ra ngoài</button>
    </>
  );
}
const input = () => screen.getByLabelText("Ngày cấp");
const value = () => screen.getByTestId("gia-tri").textContent;
const leave = () => userEvent.click(screen.getByRole("button", { name: "Ra ngoài" }));

describe("DateInput", () => {
  it("gõ 05032026 tự chèn dấu / và cho ra 2026-03-05", async () => {
    render(<Harness />);
    await userEvent.type(input(), "05032026");
    expect(input()).toHaveValue("05/03/2026");
    expect(value()).toBe("2026-03-05");
  });
  it("chấp nhận 5/3/2026 và chuẩn hóa khi rời ô", async () => {
    render(<Harness />);
    await userEvent.type(input(), "5/3/2026");
    expect(value()).toBe("2026-03-05");
    await leave();
    expect(input()).toHaveValue("05/03/2026");
  });
  it("31/02/2026 báo Ngày không hợp lệ khi rời ô, không tự sửa", async () => {
    render(<Harness />);
    await userEvent.type(input(), "31/02/2026");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await leave();
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    expect(input()).toHaveValue("31/02/2026");
    expect(input()).toHaveAttribute("aria-invalid", "true");
    expect(input().getAttribute("aria-describedby")).toContain("ngay-ngay-loi");
    expect(value()).toBe("");
  });
  it("giá trị ISO ban đầu hiển thị dd/mm/yyyy", () => {
    render(<Harness initial="2026-12-09" />);
    expect(input()).toHaveValue("09/12/2026");
  });
  it("nhận chuỗi ISO dán vào (fill của e2e vẫn chạy)", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(input());
    await userEvent.paste("2026-11-20");
    expect(onChange).toHaveBeenLastCalledWith("2026-11-20");
  });
  it("nút lịch có tên, mở popover; chọn ngày bằng bàn phím cập nhật giá trị", async () => {
    render(<Harness initial="2026-03-05" />);
    await userEvent.click(screen.getByRole("button", { name: "Chọn ngày" }));
    expect(screen.getByRole("grid", { name: "Tháng 3 năm 2026" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("T2");
    expect(screen.getByRole("button", { name: "Thứ Năm, 5 tháng 3 năm 2026" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(value()).toBe("2026-03-06");
    expect(input()).toHaveValue("06/03/2026");
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });
  it("min/max báo lỗi khi vượt", async () => {
    render(<Harness min="2026-12-11" max="2026-12-31" />);
    await userEvent.type(input(), "10122026");
    await leave();
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn ngày từ 11/12/2026 trở đi");
    await userEvent.clear(input());
    await userEvent.type(input(), "01012027");
    await leave();
    expect(screen.getByRole("alert")).toHaveTextContent("Chọn ngày đến hết 31/12/2026");
  });
});
```

Run: `corepack pnpm exec vitest run tests/component/date-input.test.tsx` → FAIL (module chưa có).

- [ ] **Step 10: Viết lịch và DateInput**

`src/components/ui/calendar.tsx`:

```tsx
"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
const WEEKDAY_NAMES = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"]

/** Ngày ISO yyyy-mm-dd ↔ số ngày UTC: cộng trừ ngày không lệch múi giờ */
const toDays = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000
const fromDays = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10)
export const addDaysIso = (iso: string, n: number) => fromDays(toDays(iso) + n)
const addMonthsIso = (iso: string, n: number) => {
  const y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n, d = +iso.slice(8, 10)
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10)
}
/** 0 = Thứ Hai … 6 = Chủ Nhật */
const weekdayMon = (iso: string) => (new Date(toDays(iso) * 86_400_000).getUTCDay() + 6) % 7

export function Calendar({ value, focusDate, min, max, onSelect }: { value: string; focusDate: string; min?: string; max?: string; onSelect: (iso: string) => void }) {
  const [focused, setFocused] = React.useState(focusDate)
  const gridRef = React.useRef<HTMLTableElement>(null)
  const monthStart = `${focused.slice(0, 7)}-01`
  const gridStart = addDaysIso(monthStart, -weekdayMon(monthStart))
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysIso(gridStart, w * 7 + d)))
  const disabled = (iso: string) => Boolean((min && iso < min) || (max && iso > max))

  React.useEffect(() => {
    gridRef.current?.querySelector<HTMLButtonElement>(`button[data-date="${focused}"]`)?.focus()
  }, [focused])

  const move = (e: React.KeyboardEvent) => {
    const keys: Record<string, () => string> = {
      ArrowLeft: () => addDaysIso(focused, -1), ArrowRight: () => addDaysIso(focused, 1),
      ArrowUp: () => addDaysIso(focused, -7), ArrowDown: () => addDaysIso(focused, 7),
      Home: () => addDaysIso(focused, -weekdayMon(focused)), End: () => addDaysIso(focused, 6 - weekdayMon(focused)),
      PageUp: () => addMonthsIso(focused, -1), PageDown: () => addMonthsIso(focused, 1),
    }
    const next = keys[e.key]
    if (next) { e.preventDefault(); setFocused(next()) }
  }

  const [y, m] = [+focused.slice(0, 4), +focused.slice(5, 7)]
  return (
    <div className="w-[17rem] space-y-2">
      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Tháng trước" onClick={() => setFocused(addMonthsIso(focused, -1))}><ChevronLeft aria-hidden /></Button>
        <p aria-live="polite" className="text-sm font-semibold">Tháng {m} năm {y}</p>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Tháng sau" onClick={() => setFocused(addMonthsIso(focused, 1))}><ChevronRight aria-hidden /></Button>
      </div>
      <table ref={gridRef} role="grid" aria-label={`Tháng ${m} năm ${y}`} className="w-full border-collapse text-center text-[13px]" onKeyDown={move}>
        <thead><tr>{WEEKDAYS.map((d, i) => <th key={d} scope="col" abbr={WEEKDAY_NAMES[i]} className="h-8 font-medium text-muted-foreground">{d}</th>)}</tr></thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((iso) => {
                const inMonth = iso.slice(0, 7) === focused.slice(0, 7)
                const selected = iso === value
                return (
                  <td key={iso} className="p-0.5">
                    <button type="button" data-date={iso} tabIndex={iso === focused ? 0 : -1} disabled={disabled(iso)}
                      aria-label={`${WEEKDAY_NAMES[weekdayMon(iso)]}, ${+iso.slice(8, 10)} tháng ${+iso.slice(5, 7)} năm ${iso.slice(0, 4)}`}
                      aria-pressed={selected}
                      onClick={() => onSelect(iso)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!disabled(iso)) onSelect(iso) } }}
                      className={cn("tabular size-9 rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40",
                        !inMonth && "text-muted-foreground", selected && "bg-primary font-semibold text-primary-foreground hover:bg-primary")}>
                      {+iso.slice(8, 10)}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

`src/components/ui/date-input.tsx`:

```tsx
"use client"

import * as React from "react"
import { CalendarDays } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatDate } from "@/lib/domain/format"
import { isRealDate, toVnDate } from "@/lib/domain/time"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"

export const DATE_INVALID_MESSAGE = "Ngày không hợp lệ"

/** "05/03/2026", "5/3/2026" hoặc "2026-03-05" → "2026-03-05"; rỗng → ""; chưa đủ hoặc sai → null */
export function parseViDate(text: string): string | null {
  const t = text.trim()
  if (t === "") return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return isRealDate(t) ? t : null
  const vi = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)
  if (!vi) return null
  const iso = `${vi[3]}-${vi[2]!.padStart(2, "0")}-${vi[1]!.padStart(2, "0")}`
  return isRealDate(iso) ? iso : null
}

/** Tự chèn "/" khi gõ: "05032026" → "05/03/2026", "5/3/2026" giữ nguyên. Có "-" (dán ISO) thì giữ nguyên. */
export function maskViDate(raw: string): string {
  if (raw.includes("-")) return raw.slice(0, 10)
  const parts = raw.replace(/[^\d/]/g, "").split("/")
  if (parts.length === 1) {
    const d = parts[0]!.slice(0, 8)
    if (d.length <= 2) return d
    return d.length <= 4 ? `${d.slice(0, 2)}/${d.slice(2)}` : `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
  }
  if (parts.length === 2) {
    const [day, rest] = parts as [string, string]
    return rest.length > 2 ? `${day}/${rest.slice(0, 2)}/${rest.slice(2, 6)}` : `${day}/${rest}`
  }
  return `${parts[0]}/${parts[1]}/${parts.slice(2).join("").slice(0, 4)}`
}

export interface DateInputProps {
  id: string
  value: string
  onChange: (iso: string) => void
  onBlur?: () => void
  name?: string
  min?: string
  max?: string
  disabled?: boolean
  inputRef?: React.Ref<HTMLInputElement>
  className?: string
  /** Có thì DateInput không tự hiện lỗi mà báo lên nơi gọi, để Field hiện một chỗ lỗi duy nhất */
  onErrorChange?: (message: string | null) => void
  "aria-invalid"?: boolean
  "aria-describedby"?: string
  "aria-required"?: boolean
}

export function DateInput({ id, value, onChange, onBlur, name, min, max, disabled, inputRef, className, onErrorChange, ...aria }: DateInputProps) {
  const [text, setText] = React.useState(() => (value ? formatDate(value) : ""))
  const [error, setError] = React.useState<string | null>(null)
  const [open, setOpen] = React.useState(false)
  const lastEmitted = React.useRef(value)

  // Giá trị đổi từ ngoài (reset form) → hiển thị lại dạng dd/mm/yyyy
  React.useEffect(() => {
    if (value === lastEmitted.current) return
    lastEmitted.current = value
    setText(value ? formatDate(value) : "")
    setError(null)
  }, [value])

  const report = (msg: string | null) => { setError(msg); onErrorChange?.(msg) }
  const emit = (iso: string) => { if (iso !== lastEmitted.current) { lastEmitted.current = iso; onChange(iso) } }
  const rangeError = (iso: string) =>
    min && iso < min ? `Chọn ngày từ ${formatDate(min)} trở đi` : max && iso > max ? `Chọn ngày đến hết ${formatDate(max)}` : null

  const onType = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = maskViDate(e.target.value)
    setText(next)
    const iso = parseViDate(next)
    emit(iso ?? "") // như <input type="date">: chưa đủ hoặc sai thì giá trị là ""
    if (error && iso !== null && !(iso && rangeError(iso))) report(null)
  }
  const onLeave = () => {
    const iso = parseViDate(text)
    if (iso === null) report(DATE_INVALID_MESSAGE)
    else if (iso) { setText(formatDate(iso)); report(rangeError(iso)) }
    else report(null)
    onBlur?.()
  }
  const pick = (iso: string) => {
    lastEmitted.current = iso
    setText(formatDate(iso))
    onChange(iso)
    report(rangeError(iso))
    setOpen(false)
  }

  const errorId = `${id}-ngay-loi`
  const showOwnError = Boolean(error) && !onErrorChange
  const describedBy = [aria["aria-describedby"], showOwnError ? errorId : null].filter(Boolean).join(" ") || undefined
  const today = toVnDate(new Date())
  const focusDate = parseViDate(text) || value || (min && today < min ? min : max && today > max ? max : today)

  return (
    <div className={cn("grid gap-1.5", className)}>
      <div className="relative">
        <input
          id={id} name={name} ref={inputRef} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/yyyy" maxLength={10}
          value={text} onChange={onType} onBlur={onLeave} disabled={disabled}
          aria-invalid={aria["aria-invalid"] || Boolean(error) || undefined} aria-describedby={describedBy} aria-required={aria["aria-required"]}
          data-slot="input"
          className="tabular h-10 w-full min-w-0 rounded-md border border-input bg-card pr-10 pl-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 aria-invalid:border-destructive md:text-sm"
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" aria-label="Chọn ngày" disabled={disabled}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <CalendarDays aria-hidden className="size-4" />
            </button>
          </PopoverTrigger>
          {/* Lịch tự đặt focus vào ngày đang chọn, nên chặn focus mặc định của Popover */}
          <PopoverContent align="end" className="w-auto p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
            <Calendar value={parseViDate(text) || value} focusDate={focusDate} min={min} max={max} onSelect={pick} />
          </PopoverContent>
        </Popover>
      </div>
      {showOwnError && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
```

Run: `corepack pnpm exec vitest run tests/component/date-input.test.tsx` → PASS (7 test).

- [ ] **Step 11: Test FieldInput kiểu ngày (đỏ)** — `tests/component/schema-date.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, type FieldValues } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { RenderFields, type FieldSpec } from "@/components/patterns/schema-form";

const FIELDS: FieldSpec[] = [{ name: "hireDate", label: "Ngày vào làm", type: "date", required: true }];
let read: () => FieldValues = () => ({});
function Harness({ initial = "" }: { initial?: string }) {
  const form = useForm<FieldValues>({ defaultValues: { hireDate: initial } });
  read = form.getValues;
  return <form><RenderFields fields={FIELDS} form={form} /><button type="button">Ra ngoài</button></form>;
}

describe("FieldInput type date", () => {
  it("dùng DateInput, không còn input type=date; giá trị form là ISO", async () => {
    const { container } = render(<Harness />);
    expect(container.querySelector('input[type="date"]')).toBeNull();
    const input = screen.getByLabelText(/^Ngày vào làm/);
    expect(input).toHaveAttribute("inputmode", "numeric");
    await userEvent.type(input, "08122026");
    expect(read().hireDate).toBe("2026-12-08");
  });
  it("ngày không tồn tại: lỗi hiện ở chỗ lỗi của Field (id -loi), nối aria", async () => {
    render(<Harness />);
    const input = screen.getByLabelText(/^Ngày vào làm/);
    await userEvent.type(input, "31022026");
    await userEvent.click(screen.getByRole("button", { name: "Ra ngoài" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày không hợp lệ");
    expect(screen.getByRole("alert")).toHaveAttribute("id", "hireDate-loi");
    expect(input).toHaveAttribute("aria-describedby", expect.stringContaining("hireDate-loi"));
    expect(read().hireDate).toBe("");
  });
  it("giá trị mặc định ISO hiển thị dd/mm/yyyy", () => {
    render(<Harness initial="2026-12-09" />);
    expect(screen.getByLabelText(/^Ngày vào làm/)).toHaveValue("09/12/2026");
  });
});
```

Run → FAIL (còn `input[type=date]`).

- [ ] **Step 12: Nối DateInput vào ba chỗ còn `type="date"`**

12a. `src/components/patterns/schema-form.tsx`:
- Import: `import { useState, useTransition } from "react";`, thêm `Controller` vào import `react-hook-form`, thêm `import { DateInput } from "@/components/ui/date-input";`.
- Thay phần đầu `FieldInput` (từ `const inputId` đến hết dòng `if (spec.type === "select") {`) bằng:

```tsx
  const inputId = id ?? spec.name;
  // Lỗi "Ngày không hợp lệ" của DateInput (khi rời ô) hiện cùng chỗ với lỗi zod: lỗi zod/server ưu tiên
  const [dateError, setDateError] = useState<string | null>(null);
  const error = errorAt(form.formState.errors, spec.name) ?? dateError ?? undefined;
  const describedBy = [spec.hint ? `${inputId}-goi-y` : null, error ? `${inputId}-loi` : null].filter(Boolean).join(" ") || undefined;
  const aria = { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, "aria-required": spec.required || undefined } as const;
  let control: React.ReactNode;
  if (spec.type === "date") {
    control = (
      <Controller control={form.control} name={spec.name} render={({ field }) => (
        <DateInput id={inputId} name={field.name} value={(field.value as string | undefined) ?? ""} onChange={field.onChange} onBlur={field.onBlur}
          inputRef={field.ref} onErrorChange={setDateError} {...aria} />
      )} />
    );
    return <Field label={spec.label} htmlFor={inputId} required={spec.required} hint={spec.hint} error={error}>{control}</Field>;
  }
  const common = { id: inputId, ...aria, ...form.register(spec.name) };
  if (spec.type === "select") {
```

- Thay `selectClass` bằng (ô chọn 40px, nền `--card`, viền `--input`, focus theo 4.2):

```ts
export const selectClass = "h-10 w-full rounded-md border border-input bg-card px-3 text-base md:text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive disabled:opacity-50";
```

12b. `src/components/patterns/url-filters.tsx`: bỏ import `Input`, thêm `import { DateInput } from "@/components/ui/date-input";`, thay thân `UrlDate`:

```tsx
export function UrlDate({ param, label, value }: { param: string; label: string; value: string }) {
  const set = useSetParam();
  const id = `loc-${param}`;
  return (
    <div className="grid gap-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <DateInput id={id} value={value} className="w-[10.5rem]" onChange={(iso) => iso && set(param, iso)} />
    </div>
  );
}
```

và trong `UrlSelect` đổi `className={`${selectClass} h-8 min-w-[12rem]`}` thành `className={`${selectClass} min-w-[12rem]`}`.

12c. `src/app/(admin)/muc-tieu/[id]/schedule-form.tsx`: thêm `Controller` vào import `react-hook-form` và `import { DateInput } from "@/components/ui/date-input";`; thay khối `<FieldRow>` chứa `effectiveFrom`/`effectiveTo` bằng:

```tsx
      <FieldRow>
        <Field label="Hiệu lực từ" htmlFor="effectiveFrom" required error={err("effectiveFrom")}>
          <Controller control={form.control} name="effectiveFrom" render={({ field }) => (
            <DateInput id="effectiveFrom" name={field.name} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} aria-required {...aria("effectiveFrom")} />
          )} />
        </Field>
        <Field label="Hiệu lực đến" htmlFor="effectiveTo" error={err("effectiveTo")}>
          <Controller control={form.control} name="effectiveTo" render={({ field }) => (
            <DateInput id="effectiveTo" name={field.name} value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} {...aria("effectiveTo")} />
          )} />
        </Field>
      </FieldRow>
```

(Ở form này DateInput tự hiện lỗi "Ngày không hợp lệ" dưới ô với id `<id>-ngay-loi`; lỗi zod vẫn hiện qua `Field`.)

12d. `tests/e2e/daily-report.spec.ts` dòng 10, đổi

```ts
  await expect(page.getByLabel("Ngày")).toHaveValue("2026-12-09");
```

thành

```ts
  await expect(page.getByLabel("Ngày", { exact: true })).toHaveValue("09/12/2026");
```

Lý do (ghi vào báo cáo): ô ngày gốc bị thay bằng `DateInput` theo 4.2, ô hiển thị `dd/mm/yyyy`; nút "Chọn ngày" cũng khớp chuỗi con "ngày" nên phải `exact`. Assertion nghiệp vụ (ngày mặc định 09/12/2026) giữ nguyên.

Run: `corepack pnpm exec vitest run tests/component/schema-date.test.tsx tests/component/schema-form.test.tsx tests/unit/legacy-guard.test.ts` → PASS.

- [ ] **Step 13: ScrollRegion đo tràn dọc** (cho tiêu đề bảng dính trong khung có `max-h`) — test `tests/component/scroll-region-vertical.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ScrollRegion } from "@/components/ui/scroll-region";

const props = ["scrollWidth", "clientWidth", "scrollHeight", "clientHeight"] as const;
function setBox(box: Record<(typeof props)[number], number>) {
  for (const p of props) Object.defineProperty(HTMLElement.prototype, p, { configurable: true, get: () => box[p] });
}
afterEach(() => { for (const p of props) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[p]; });

describe("ScrollRegion cuộn dọc", () => {
  it("tràn dọc trong khung có max-height: thành region có tên, một điểm dừng Tab", () => {
    setBox({ scrollWidth: 300, clientWidth: 300, scrollHeight: 900, clientHeight: 400 });
    const { container } = render(<ScrollRegion label="Danh sách thử" className="max-h-[400px]"><table><tbody><tr><td>a</td></tr></tbody></table></ScrollRegion>);
    expect(screen.getByRole("region", { name: "Danh sách thử" })).toHaveAttribute("tabindex", "0");
    expect(container.querySelectorAll("[tabindex]")).toHaveLength(1);
  });
  it("không tràn chiều nào: không role region", () => {
    setBox({ scrollWidth: 300, clientWidth: 300, scrollHeight: 400, clientHeight: 400 });
    render(<ScrollRegion label="Danh sách thử"><p>a</p></ScrollRegion>);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
```

Run → FAIL ở test đầu. Sửa `src/components/ui/scroll-region.tsx`, đổi một dòng:

```ts
    const measure = () => setOverflowing(el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
```

và đổi chú thích đầu file "Khung cuộn ngang cho bảng" thành "Khung cuộn cho bảng (ngang, và dọc khi có max-height)". Run lại cùng `tests/component/scroll-region.test.tsx` → PASS cả hai file.

- [ ] **Step 14: Restyle primitive** (chỉ đổi chuỗi class; giữ props, `data-slot`, `asChild`):
  - `button.tsx`: base thay `focus-visible:ring-[3px] focus-visible:ring-ring/50` bằng `focus-visible:ring-2 focus-visible:ring-ring/30`; `outline` = `"border border-input bg-card hover:bg-muted text-foreground"`; `secondary` = `"bg-secondary text-secondary-foreground hover:bg-muted"`; `ghost` = `"hover:bg-muted text-foreground"`; `link` = `"text-accent-foreground underline-offset-4 hover:underline"`; `size.default` = `"h-9 px-3.5 has-[>svg]:px-3"`. Bỏ mọi `shadow-xs`. Bo góc giữ `rounded-md` (6px sau Q3).
  - `input.tsx`, `textarea.tsx`: `h-10` (textarea giữ `min-h-16`), `rounded-md border border-input bg-card px-3 text-base md:text-sm`, bỏ `shadow-xs` và `dark:bg-input/30`, focus `focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30`, `aria-invalid:border-destructive`.
  - `select.tsx` (`SelectTrigger`): như input: `h-10 bg-card border-input rounded-md`, bỏ `shadow-xs`. `SelectContent` giữ bóng.
  - `badge.tsx`: base thêm `rounded-full`, variant `default` = `bg-accent text-accent-foreground border-transparent`, `secondary` = `bg-muted text-foreground border-transparent`, `outline` = `text-foreground border-border`.
  - `tabs.tsx` (gạch chân, 5.1): `TabsList` mặc định = `"inline-flex h-auto w-full items-end justify-start gap-5 overflow-x-auto border-b bg-transparent p-0 text-muted-foreground"`; `TabsTrigger` = `"relative -mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-0.5 pt-1 pb-2.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:border-primary data-[state=active]:font-semibold data-[state=active]:text-accent-foreground disabled:opacity-50"`. Giữ `tabsListVariants` nếu có, áp chuỗi trên cho variant mặc định.
  - `card.tsx` (`Card`): `"flex flex-col gap-4 rounded-lg border bg-card py-4 text-card-foreground"` (bỏ `shadow-sm`, `rounded-xl`); `CardHeader`/`CardContent`/`CardFooter` đổi `px-6` → `px-4`.
  - `table.tsx`: `Table` giữ `ScrollRegion`; `<table>` = `"w-full caption-bottom text-[13px]"`; `TableHead` = `"sticky top-0 z-[1] h-10 bg-card px-3 text-left align-middle text-xs font-medium whitespace-nowrap text-muted-foreground"`; `TableRow` = `"border-b transition-colors hover:bg-muted data-[state=selected]:bg-accent"`; `TableCell` = `"px-3 py-2 align-middle"`.
  - `dialog.tsx`, `sheet.tsx`: overlay `bg-black/40`; `DialogContent` `rounded-lg border bg-popover shadow-lg`; `SheetContent` bên phải `sm:max-w-[480px]` khi người gọi không truyền `className` rộng hơn; tiêu đề `text-group`.

- [ ] **Step 15: PageHeader và FormDialog**

`src/components/patterns/page-header.tsx` (thay toàn bộ):

```tsx
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-title">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
```

`src/components/patterns/form-dialog.tsx` (thay toàn bộ; 4.3: dưới 8 trường là dialog, từ 8 trường là sheet 480px):

```tsx
"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FormHostContext } from "./form-host";

export function FormDialog({ title, description, trigger, children, size = "dialog" }: { title: string; description?: string; trigger: React.ReactNode; children: React.ReactNode; size?: "dialog" | "sheet" }) {
  const [open, setOpen] = useState(false);
  const body = <FormHostContext.Provider value={{ close: () => setOpen(false) }}>{children}</FormHostContext.Provider>;
  if (size === "sheet") {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[480px]">
          <SheetHeader><SheetTitle>{title}</SheetTitle>{description && <SheetDescription>{description}</SheetDescription>}</SheetHeader>
          <div className="px-4 pb-6">{body}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 16: Chỗ cắm cho báo cáo ngày** — `src/components/reports/daily-report-view.tsx` (chỉ ba thay đổi; phần còn lại thuộc Task 7):
  - `function Part({ title, children })` → `function Part({ id, title, children }: { id: string; title: string; children: React.ReactNode })` và `<section id={id} …>`; thêm `scroll-mt-20` vào class của section.
  - Truyền id: "Tổng hợp tuần tra" `tong-hop`, "Lưới tuần tra" `luoi-tuan-tra`, "Sự cố" `su-co`, "Ảnh tiêu biểu" `anh`, "Bảo vệ trực tại mục tiêu" `bao-ve`, "Ghi chú của chỉ huy và phê duyệt" `phe-duyet`.
  - Props thêm `headerExtra?: React.ReactNode`, render ngay sau `</header>`: `{headerExtra}`.

- [ ] **Step 17: Gate**

```bash
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build \
  && E2E_PORT=3131 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop --project=mobile
```

Expected: tất cả PASS. Nếu visual-sweep báo axe `color-contrast` ở chỗ dùng `text-primary` cho chữ, ghi file và dòng vào báo cáo; file đó thuộc task nào thì task đó sửa (xem Global Constraints). Không sửa file của task khác trong Task 1.

- [ ] **Step 18: Commit**

```bash
git add -A apps/web && git commit -m "feat(ui): token hướng A, dấu trạng thái, DateInput, primitive và test chặn màu cũ

Co-Authored-By: <model đang thực hiện> <noreply@anthropic.com>"
```

---

### Task 2: Khung và điều hướng (song song)

**Worktree:** `.claude/worktrees/ui-redesign-a`, nhánh `feat/ui-redesign-a`, cổng **3132**.

**Files:**
- Modify: `src/components/ui/sidebar.tsx`, `src/components/ui/breadcrumb.tsx` (nếu cần class)
- Modify: `src/components/shell/{app-sidebar,topbar,nav-config,command-menu,scope-switcher,theme-toggle,user-menu}.tsx|ts`
- Modify: `src/app/(admin)/layout.tsx`
- Test (create): `tests/unit/nav-split.test.ts`
- Test (edit, có lý do): `tests/component/command-menu.test.tsx`, `tests/e2e/shell.spec.ts`

**Interfaces — Consumes:** `NAV`, `toNavData`, `visibleNav`, `findNav`, `iconFor`, `NavGroupData`, `NavItemData` (giữ nguyên); `ScopeSwitcher`, `CommandMenu`, `UserMenu` props hiện có; token Task 1.
**Interfaces — Produces:** `export function splitProposed(groups: NavGroupData[]): { main: NavGroupData[]; proposed: NavItemData[] }` (trong `nav-config.ts`). `AppSidebar` nhận thêm `scopeOptions: ScopeOption[]; scopeValue: string`. `Topbar` bỏ `scopeOptions`/`scopeValue` khỏi props.

- [ ] **Step 1: Test nhóm "Sắp triển khai" (đỏ)** — `tests/unit/nav-split.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { NAV, splitProposed, toNavData, visibleNav } from "@/components/shell/nav-config";

describe("splitProposed", () => {
  it("gom mọi mục đề xuất vào một nhóm, giữ thứ tự", () => {
    const { main, proposed } = splitProposed(toNavData(NAV));
    expect(proposed.map((i) => i.title)).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
    expect(main.flatMap((g) => g.items).some((i) => i.proposed)).toBe(false);
  });
  it("bỏ nhóm chỉ có mục đề xuất (Ca & công), giữ route", () => {
    const { main, proposed } = splitProposed(toNavData(NAV));
    expect(main.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Khách hàng", "Hệ thống"]);
    expect(proposed.find((i) => i.title === "Lương")?.href).toBe("/luong");
  });
  it("theo quyền: chỉ huy không có Lương, Hợp đồng trong nhóm đề xuất", () => {
    const { proposed } = splitProposed(toNavData(visibleNav({ role: "site_commander" })));
    expect(proposed.map((i) => i.title)).not.toContain("Lương");
    expect(proposed.map((i) => i.title)).not.toContain("Hợp đồng");
  });
});
```

Run: `corepack pnpm exec vitest run tests/unit/nav-split.test.ts tests/unit/nav-config.test.ts` → FAIL (`splitProposed` chưa có).

- [ ] **Step 2: Viết `splitProposed`** — thêm cuối `src/components/shell/nav-config.ts` (NAV không đổi, nên `nav-config.test.ts` "mục R8–R10 gắn nhãn đề xuất" vẫn qua):

```ts
/** Tách mục `proposed` ra nhóm gập "Sắp triển khai" (spec 3.1). NAV giữ nguyên; nhóm chỉ còn mục đề xuất thì bỏ. */
export function splitProposed(groups: NavGroupData[]): { main: NavGroupData[]; proposed: NavItemData[] } {
  const main = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.proposed) })).filter((g) => g.items.length > 0);
  return { main, proposed: groups.flatMap((g) => g.items.filter((i) => i.proposed)) };
}
```

Run lại → PASS (3 + 4 test).

- [ ] **Step 3: Sidebar sáng** — `src/components/ui/sidebar.tsx`: `SIDEBAR_WIDTH = "15rem"` (240px); giữ `SIDEBAR_WIDTH_MOBILE`, `useIsMobile` (768px, Q6). Container sidebar desktop: `bg-sidebar border-r`. `sidebarMenuButtonVariants` size mặc định `h-8 text-sm [&>svg]:size-4`; trạng thái chọn `data-[active=true]:border data-[active=true]:border-sidebar-border data-[active=true]:bg-sidebar-accent data-[active=true]:font-semibold data-[active=true]:text-sidebar-accent-foreground`; hover `hover:bg-muted`. `SidebarGroupLabel`: `text-[10.5px] font-medium uppercase tracking-[0.05em] text-sidebar-muted`.

- [ ] **Step 4: `AppSidebar`** — `src/components/shell/app-sidebar.tsx` (thay toàn bộ):

```tsx
"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, ShieldCheck } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu,
  SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { findNav, iconFor, splitProposed, type NavGroupData, type NavItemData } from "./nav-config";
import { ScopeSwitcher, type ScopeOption } from "./scope-switcher";

function Item({ item, active }: { item: NavItemData; active: boolean }) {
  const Icon = iconFor(item.href);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
        <Link href={item.href} aria-current={active ? "page" : undefined}><Icon aria-hidden /><span>{item.title}</span></Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function AppSidebar({ groups, scopeOptions, scopeValue }: { groups: NavGroupData[]; scopeOptions: ScopeOption[]; scopeValue: string }) {
  const pathname = usePathname();
  const active = findNav(pathname)?.href;
  const { main, proposed } = splitProposed(groups);
  const [open, setOpen] = useState(() => proposed.some((i) => i.href === active));
  return (
    <Sidebar collapsible="icon" aria-label="Điều hướng chính">
      <SidebarHeader className="gap-3">
        <Link href="/tong-quan" className="flex items-center gap-2 px-2 py-1.5">
          <ShieldCheck aria-hidden className="size-5 shrink-0 text-primary" />
          <span className="truncate text-[15px] font-bold group-data-[collapsible=icon]:hidden">WebERP Bảo vệ</span>
        </Link>
        <div className="group-data-[collapsible=icon]:hidden"><ScopeSwitcher options={scopeOptions} value={scopeValue} /></div>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Điều hướng chính">
          {main.map((g) => (
            <SidebarGroup key={g.label ?? "root"}>
              {g.label && <SidebarGroupLabel>{g.label}</SidebarGroupLabel>}
              <SidebarGroupContent><SidebarMenu>{g.items.map((i) => <Item key={i.href} item={i} active={i.href === active} />)}</SidebarMenu></SidebarGroupContent>
            </SidebarGroup>
          ))}
          {proposed.length > 0 && (
            <SidebarGroup>
              <button type="button" aria-expanded={open} aria-controls="sap-trien-khai" onClick={() => setOpen((o) => !o)}
                className="flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-left text-[10.5px] font-medium tracking-[0.05em] text-sidebar-muted uppercase outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:hidden">
                <ChevronRight aria-hidden className={`size-3.5 transition-transform ${open ? "rotate-90" : ""}`} />Sắp triển khai ({proposed.length})
              </button>
              {open && <SidebarGroupContent id="sap-trien-khai"><SidebarMenu>{proposed.map((i) => <Item key={i.href} item={i} active={i.href === active} />)}</SidebarMenu></SidebarGroupContent>}
            </SidebarGroup>
          )}
        </nav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
```

Ghi chú: nhãn sr-only "(Đề xuất)" và badge "Đề xuất" bị bỏ theo 3.1 ("bỏ nhãn 'Đề xuất' rải rác"). Ở chế độ thu gọn icon, nút gập ẩn; mục đề xuất chỉ thấy khi mở rộng (giữ route).

- [ ] **Step 5: Topbar 52px, breadcrumb, nút tìm, avatar** — `src/components/shell/topbar.tsx`: bỏ `ScopeSwitcher` và `ThemeToggle` khỏi topbar; props bỏ `scopeOptions`, `scopeValue`. Giữ thẻ `<header>` có class `sticky` (CSS in ẩn `header.sticky`). Khung: `"@container sticky top-0 z-20 flex h-[52px] items-center gap-2 border-b bg-background px-3"`. Bên trái: `SidebarTrigger` (giữ `aria-label`), rồi breadcrumb dùng `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbPage` với một mục `current?.title` (nhóm cha nếu có `label` thì thêm `BreadcrumbItem` chữ phụ trước, ngăn bằng `BreadcrumbSeparator`; dùng dữ liệu `props.nav`, không truy vấn mới). Bên phải: `CommandMenu`, `UserMenu`.
  - `layout.tsx` của `(admin)`: truyền `scopeOptions`, `scopeValue` cho `AppSidebar` thay vì `Topbar`.
  - `command-menu.tsx`: nút mở đổi thành `<Button variant="outline" className="h-8 w-[15rem] justify-start gap-2 text-muted-foreground max-sm:w-8 max-sm:px-0 max-sm:justify-center">` với `<Search aria-hidden />`, chữ `<span className="max-sm:sr-only">Tìm hoặc chuyển trang</span>` và `<kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[11px] max-sm:hidden">Ctrl K</kbd>`. Tên đọc được của nút: "Tìm hoặc chuyển trang". Chức năng (Ctrl+K, placeholder, nhóm kết quả) giữ nguyên.
  - `user-menu.tsx`: nút kích hoạt là avatar tròn 32px (chữ cái đầu, `bg-accent text-accent-foreground`), giữ `data-testid="user-menu"` và `data-testid="current-user"`. Thêm vào menu một `DropdownMenuItem` "Đổi giao diện sáng/tối" (icon `SunMoon`) gọi `setTheme(resolvedTheme === "dark" ? "light" : "dark")` từ `next-themes` (chữ giữ nguyên aria-label cũ của `ThemeToggle`).
  - `theme-toggle.tsx`: không còn được import ở topbar; giữ nguyên file (ESLint không báo file không dùng, xóa là đổi ngoài phạm vi).
  - `scope-switcher.tsx`: trigger full width trong sidebar: `w-full justify-between bg-card h-9`; giữ `role="combobox"` và tên "Phạm vi dữ liệu".

- [ ] **Step 6: Sửa test bám cấu trúc cũ** (ghi lý do vào báo cáo):
  - `tests/component/command-menu.test.tsx`: `screen.getByRole("button", { name: /Tìm nhanh/ })` → `screen.getByRole("button", { name: /Tìm hoặc chuyển trang/ })`. Lý do: nhãn nút do spec 3.1 định nghĩa lại.
  - `tests/e2e/shell.spec.ts` test "mục đề xuất có nhãn Đề xuất": thay thân bằng

```ts
  await loginAs(page, IDS.users.admin);
  await page.goto("/tong-quan");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link", { name: "Lương" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Sắp triển khai (4)" }).click();
  await expect(nav.getByRole("button", { name: "Sắp triển khai (4)" })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Lương" })).toBeVisible();
```

    Lý do: 3.1 bỏ nhãn "Đề xuất" rải rác, gom vào nhóm gập. Nghiệp vụ "mục đề xuất được đánh dấu là đề xuất" vẫn được kiểm qua nhóm "Sắp triển khai".
  - Test "chuyển giao diện tối": `await page.getByRole("button", { name: "Đổi giao diện sáng/tối" }).click();` → `await page.getByTestId("user-menu").click(); await page.getByRole("menuitem", { name: "Đổi giao diện sáng/tối" }).click();`. Lý do: 3.1 chuyển nút vào `user-menu`.
  - Test "không cuộn ngang ở 390px": hai dòng `await expect(page.getByRole("combobox", { name: "Phạm vi dữ liệu" })).toBeVisible();` → `await expect(page.getByRole("heading", { level: 1 })).toBeVisible();`. Lý do: bộ chọn phạm vi chuyển vào sidebar, dưới 768px sidebar là sheet đóng. Test 768/1024 giữ nguyên (sidebar mở, bộ chọn thấy được).

- [ ] **Step 7: Gate** với `E2E_PORT=3132`. Expected: PASS, gồm toàn bộ `shell.spec.ts` (9 test), `dashboard-scope.spec.ts` (bộ chọn phạm vi trong sidebar ở 1440px).

- [ ] **Step 8: Commit** `feat(shell): sidebar sáng, nhóm Sắp triển khai, topbar 52px và nút tìm` + trailer.

---

### Task 3: Form — lưới 6 cột, "(không bắt buộc)", thanh nhóm, form tạo hồ sơ (song song)

**Worktree:** `.claude/worktrees/ui-redesign-b`, nhánh `feat/ui-redesign-b`, cổng **3133**.

**Files:**
- Modify: `src/components/patterns/{field.tsx,schema-form.tsx,sticky-save-bar.tsx}`
- Create: `src/components/patterns/form-section-nav.tsx`
- Modify: `src/app/(admin)/nhan-su/field-specs.ts`, `src/app/(admin)/nhan-su/moi/employee-create-form.tsx`, `src/app/(admin)/nhan-su/moi/page.tsx`
- Test (create): `tests/component/form-section-nav.test.tsx`, `tests/component/field-grid.test.tsx`
- Test (edit, có lý do): `tests/e2e/employee-create.spec.ts` dòng 37

**Interfaces — Consumes:** `DateInput` (qua `FieldInput`, Task 1), `selectClass`, `useFormHost`, `useUnsavedWarning`, `FORM_SCHEMAS`, `createEmployeeAction`.
**Interfaces — Produces:**

```ts
// field.tsx (chữ ký cũ giữ nguyên)
export function FormSection(props: { title: string; description?: string; children: React.ReactNode; id?: string }): JSX.Element; // legend chứa <h2 id={`${id}-tieu-de`} tabIndex={-1}>
export function Field(props: { label: string; htmlFor: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode; className?: string }): JSX.Element;
export function FieldRow(props: { children: React.ReactNode; className?: string }): JSX.Element; // giữ cho form cũ
// schema-form.tsx
export interface FieldSpec { /* như cũ */ span?: 2 | 3 | 6 }
export function fieldSpan(spec: FieldSpec): 2 | 3 | 6;
export const SPAN_CLASS: Record<2 | 3 | 6, string>;
export function RenderFields(props: { fields: FieldSpec[]; form: UseFormReturn<FieldValues>; idPrefix?: string }): JSX.Element; // bọc lưới 6 cột
// form-section-nav.tsx
export interface FormSectionDef { id: string; title: string; fields: string[]; required: string[] }
export type SectionState = "done" | "error" | "idle";
export interface SectionStatus { state: SectionState; errorCount: number; missing: number }
export function sectionStatuses(sections: FormSectionDef[], values: unknown, errors: unknown): Record<string, SectionStatus>;
export function useSectionStatuses(sections: FormSectionDef[], control: Control<FieldValues>): Record<string, SectionStatus>;
export function remainingSummary(statuses: Record<string, SectionStatus>): string;
export function FormSectionNav(props: { sections: FormSectionDef[]; control: Control<FieldValues> }): JSX.Element;
// sticky-save-bar.tsx
export function StickySaveBar(props: { visible: boolean; saving: boolean; onCancel: () => void; submitLabel: string; status?: string }): JSX.Element | null;
```

- [ ] **Step 1: Test thanh nhóm (đỏ)** — `tests/component/form-section-nav.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { describe, expect, it } from "vitest";
import { FormSectionNav, remainingSummary, sectionStatuses, type FormSectionDef } from "@/components/patterns/form-section-nav";

const schema = z.object({ name: z.string().min(1, "Nhập họ tên"), phone: z.string().regex(/^0\d{9}$/, "Số điện thoại gồm 10 chữ số"), note: z.string() });
const SECTIONS: FormSectionDef[] = [
  { id: "a", title: "Nhận dạng", fields: ["name"], required: ["name"] },
  { id: "b", title: "Liên hệ", fields: ["phone", "note"], required: ["phone"] },
];

function Harness() {
  const form = useForm<FieldValues>({ defaultValues: { name: "", phone: "", note: "" }, resolver: zodResolver(schema as never) as unknown as Resolver<FieldValues> });
  return (
    <form noValidate onSubmit={form.handleSubmit(() => {})}>
      <FormSectionNav control={form.control} sections={SECTIONS} />
      <section id="a"><h2 id="a-tieu-de" tabIndex={-1}>Nhận dạng</h2><label htmlFor="name">Họ tên</label><input id="name" {...form.register("name")} /></section>
      <section id="b"><h2 id="b-tieu-de" tabIndex={-1}>Liên hệ</h2><label htmlFor="phone">Điện thoại</label><input id="phone" {...form.register("phone")} /></section>
      <button type="submit">Lưu</button>
    </form>
  );
}
const nav = () => screen.getByRole("navigation", { name: "Các nhóm thông tin" });

describe("FormSectionNav", () => {
  it("nhóm đủ trường bắt buộc chuyển xong", async () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Nhận dạng" })).toHaveAttribute("data-state", "idle");
    await userEvent.type(screen.getByLabelText("Họ tên"), "Lương Văn Kiên");
    expect(screen.getByRole("button", { name: "Nhận dạng, đã xong" })).toHaveAttribute("data-state", "done");
  });
  it("sau khi lưu còn lỗi: nhóm lỗi hiện số lỗi và nhận focus", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Họ tên"), "Lương Văn Kiên");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const b = await screen.findByRole("button", { name: "Liên hệ, 1 lỗi" });
    expect(b).toHaveFocus();
    expect(b).toHaveTextContent("Liên hệ · 1 lỗi");
    expect(nav()).toContainElement(b);
  });
  it("bấm nút nhóm thì focus vào tiêu đề nhóm", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Liên hệ" }));
    expect(screen.getByRole("heading", { name: "Liên hệ" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Liên hệ" })).toHaveAttribute("aria-current", "true");
  });
  it("đếm lỗi lồng nhau theo tiền tố (nhóm lặp)", () => {
    const s = sectionStatuses(
      [{ id: "gia-dinh", title: "Quan hệ gia đình", fields: ["family"], required: ["family.0.relation", "family.0.fullName"] }],
      { family: [{ relation: "Bố", fullName: "" }] },
      { family: [{ fullName: { message: "Nhập họ tên", type: "too_small" } }] },
    );
    expect(s["gia-dinh"]).toEqual({ state: "error", errorCount: 1, missing: 1 });
  });
  it("nhóm không có trường bắt buộc không tự hiện xong", () => {
    const s = sectionStatuses([{ id: "trinh-do", title: "Trình độ", fields: ["educationLevel"], required: [] }], { educationLevel: "" }, {});
    expect(s["trinh-do"]!.state).toBe("idle");
  });
  it("dòng trạng thái thanh lưu đếm trường bắt buộc còn thiếu và lỗi", () => {
    const s = sectionStatuses(SECTIONS, { name: "", phone: "" }, { phone: { message: "Số điện thoại gồm 10 chữ số", type: "invalid_string" } });
    expect(remainingSummary(s)).toBe("Còn 2 trường bắt buộc · 1 lỗi");
  });
});
```

Run: `corepack pnpm exec vitest run tests/component/form-section-nav.test.tsx` → FAIL.

- [ ] **Step 2: Viết thanh nhóm** — `src/components/patterns/form-section-nav.tsx`:

```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { useFormState, useWatch, type Control, type FieldValues } from "react-hook-form";
import { Check, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** fields: tên trường (hoặc tiền tố như "family") thuộc nhóm; required: tên đầy đủ các trường bắt buộc hiện có */
export interface FormSectionDef { id: string; title: string; fields: string[]; required: string[] }
export type SectionState = "done" | "error" | "idle";
export interface SectionStatus { state: SectionState; errorCount: number; missing: number }

const at = (obj: unknown, path: string): unknown => path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
const isEmpty = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
function countErrors(node: unknown): number {
  if (!node || typeof node !== "object") return 0;
  if ("message" in node && typeof (node as { message?: unknown }).message === "string") return 1;
  return Object.values(node).reduce<number>((n, v) => n + countErrors(v), 0);
}

/** Trạng thái từng nhóm (spec 4.1): có lỗi → error; có trường bắt buộc và tất cả đã có giá trị → done.
 *  Nhóm không có trường bắt buộc nào (Trình độ, Chứng chỉ NVBV…) giữ idle: không tự hiện ✓ khi chưa nhập gì. */
export function sectionStatuses(sections: FormSectionDef[], values: unknown, errors: unknown): Record<string, SectionStatus> {
  return Object.fromEntries(sections.map((s) => {
    const errorCount = s.fields.reduce((n, f) => n + countErrors(at(errors, f)), 0);
    const missing = s.required.filter((f) => isEmpty(at(values, f))).length;
    return [s.id, { state: errorCount > 0 ? "error" : s.required.length > 0 && missing === 0 ? "done" : "idle", errorCount, missing }];
  }));
}

export function useSectionStatuses(sections: FormSectionDef[], control: Control<FieldValues>) {
  const values = useWatch({ control });
  const { errors } = useFormState({ control });
  return sectionStatuses(sections, values, errors);
}

/** Dòng trạng thái của thanh lưu dính đáy (spec 4.1) */
export function remainingSummary(statuses: Record<string, SectionStatus>): string {
  const list = Object.values(statuses);
  const missing = list.reduce((n, s) => n + s.missing, 0);
  const errors = list.reduce((n, s) => n + s.errorCount, 0);
  return `Còn ${missing} trường bắt buộc · ${errors} lỗi`;
}

export function FormSectionNav({ sections, control }: { sections: FormSectionDef[]; control: Control<FieldValues> }) {
  const statuses = useSectionStatuses(sections, control);
  const { submitCount } = useFormState({ control });
  const [current, setCurrent] = useState(sections[0]?.id);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const handledSubmit = useRef(0);
  const firstError = sections.find((s) => statuses[s.id]!.state === "error")?.id;

  // Sau mỗi lần bấm lưu còn lỗi (lỗi kiểm tra ở client hoặc lỗi server trả về sau đó): focus nút nhóm lỗi đầu tiên, một lần
  useEffect(() => {
    if (submitCount > handledSubmit.current && firstError) {
      handledSubmit.current = submitCount;
      buttons.current[firstError]?.focus();
    }
  }, [submitCount, firstError]);

  // "Đang xem" theo vị trí cuộn
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setCurrent(top.target.id);
    }, { rootMargin: "-120px 0px -60% 0px" });
    for (const s of sections) { const el = document.getElementById(s.id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [sections]);

  const go = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById(`${id}-tieu-de`)?.focus({ preventScroll: true });
    setCurrent(id);
  };

  return (
    <nav aria-label="Các nhóm thông tin" className="sticky top-[52px] z-10 -mx-4 border-y bg-card md:-mx-6">
      <ul className="flex gap-1 overflow-x-auto px-4 py-2 md:px-6">
        {sections.map((s) => {
          const st = statuses[s.id]!;
          const isCurrent = current === s.id;
          return (
            <li key={s.id} className="shrink-0">
              <button type="button" ref={(el) => { buttons.current[s.id] = el; }} onClick={() => go(s.id)}
                aria-current={isCurrent ? "true" : undefined} data-state={st.state}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  st.state === "error" ? "bg-danger-bg font-medium text-danger-fg"
                    : isCurrent ? "bg-accent font-semibold text-accent-foreground"
                    : st.state === "done" ? "text-status-on-time-fg" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                {st.state === "error" ? <CircleAlert aria-hidden className="size-3.5" /> : st.state === "done" ? <Check aria-hidden className="size-3.5 text-status-on-time-mark" /> : null}
                <span>{s.title}</span>
                {st.state === "error" && (<><span aria-hidden> · {st.errorCount} lỗi</span><span className="sr-only">, {st.errorCount} lỗi</span></>)}
                {st.state === "done" && <span className="sr-only">, đã xong</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

Run → PASS (6 test).

- [ ] **Step 3: Test lưới 6 cột và "(không bắt buộc)" (đỏ)** — `tests/component/field-grid.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { useForm, type FieldValues } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { Field, FormSection } from "@/components/patterns/field";
import { fieldSpan, RenderFields, SPAN_CLASS, type FieldSpec } from "@/components/patterns/schema-form";
import { CONTACT_FIELDS, IDENTITY_FIELDS } from "@/app/(admin)/nhan-su/field-specs";

describe("fieldSpan", () => {
  it("mặc định 3 cột, textarea 6 cột, span ghi đè", () => {
    expect(fieldSpan({ name: "a", label: "A", type: "text" })).toBe(3);
    expect(fieldSpan({ name: "b", label: "B", type: "textarea" })).toBe(6);
    expect(fieldSpan({ name: "c", label: "C", type: "text", span: 2 })).toBe(2);
  });
  it("field-specs: địa chỉ chiếm 6 cột, chiều cao 2 cột", () => {
    expect(fieldSpan(CONTACT_FIELDS.find((f) => f.name === "permanentAddress")!)).toBe(6);
    expect(fieldSpan(IDENTITY_FIELDS.find((f) => f.name === "fullName")!)).toBe(3);
  });
  it("lớp cột: dưới 640px luôn 6 cột", () => {
    expect(SPAN_CLASS[2]).toBe("col-span-6 sm:col-span-2");
    expect(SPAN_CLASS[3]).toBe("col-span-6 sm:col-span-3");
    expect(SPAN_CLASS[6]).toBe("col-span-6");
  });
});

function Harness({ fields }: { fields: FieldSpec[] }) {
  const form = useForm<FieldValues>({ defaultValues: {} });
  return <RenderFields fields={fields} form={form} />;
}

describe("Field và RenderFields", () => {
  it("trường không bắt buộc có '(không bắt buộc)', trường bắt buộc giữ sr-only 'bắt buộc' và không có dấu *", () => {
    render(<><Field label="Email" htmlFor="email"><input id="email" /></Field><Field label="Họ và tên" htmlFor="ten" required><input id="ten" /></Field></>);
    expect(screen.getByLabelText("Email (không bắt buộc)")).toHaveAttribute("id", "email");
    expect(screen.getByText("bắt buộc")).toHaveClass("sr-only");
    expect(screen.queryByText("*")).not.toBeInTheDocument();
  });
  it("RenderFields đặt ô vào lưới 6 cột theo span", () => {
    const { container } = render(<Harness fields={[{ name: "a", label: "A", type: "text" }, { name: "b", label: "B", type: "textarea" }]} />);
    const grid = container.firstElementChild!;
    expect(grid.className).toContain("grid-cols-6");
    expect(grid.children[0]!.className).toContain("sm:col-span-3");
    expect(grid.children[1]!.className).toContain("col-span-6");
  });
  it("FormSection: legend chứa h2 nhận focus được, tên nhóm giữ nguyên", () => {
    render(<FormSection id="nhan-dang" title="Nhận dạng"><p>x</p></FormSection>);
    expect(screen.getByRole("group", { name: "Nhận dạng" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Nhận dạng" })).toHaveAttribute("tabindex", "-1");
  });
});
```

Run → FAIL.

- [ ] **Step 4: Viết `field.tsx`** (thay toàn bộ; nhãn trên ô, gợi ý **dưới** ô, lỗi thay gợi ý, có icon):

```tsx
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export function FormSection({ title, description, children, id }: { title: string; description?: string; children: React.ReactNode; id?: string }) {
  return (
    <fieldset id={id} className="scroll-mt-28 space-y-4 border-t pt-6 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="float-left w-full">
        <h2 id={id ? `${id}-tieu-de` : undefined} tabIndex={-1} className="text-group outline-none">{title}</h2>
      </legend>
      {description && <p className="clear-both -mt-2 text-[13px] text-muted-foreground">{description}</p>}
      <div className="clear-both space-y-4">{children}</div>
    </fieldset>
  );
}

export function Field({ label, htmlFor, required, hint, error, children, className }: { label: string; htmlFor: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {required ? <span className="sr-only">bắt buộc</span> : <span className="font-normal text-muted-foreground"> (không bắt buộc)</span>}
      </label>
      {children}
      {error
        ? <p id={`${htmlFor}-loi`} role="alert" className="flex items-start gap-1 text-[13px] text-destructive"><CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />{error}</p>
        : hint && <p id={`${htmlFor}-goi-y`} className="text-[13px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function FieldRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]", className)}>{children}</div>;
}
```

Lưu ý: khi có lỗi, `p#…-goi-y` không render; `aria-describedby` của `FieldInput` vẫn chứa id gợi ý — giữ nguyên hành vi đang có ở `schema-form.test.tsx` (chỉ kiểm `-loi`). Để không trỏ tới id không tồn tại, ở Step 5 `describedBy` chỉ thêm `-goi-y` khi **không** có lỗi.

- [ ] **Step 5: `schema-form.tsx`** — thêm vào `FieldSpec`: `span?: 2 | 3 | 6;`. Thêm:

```ts
export const SPAN_CLASS: Record<2 | 3 | 6, string> = { 2: "col-span-6 sm:col-span-2", 3: "col-span-6 sm:col-span-3", 6: "col-span-6" };
export function fieldSpan(spec: FieldSpec): 2 | 3 | 6 {
  return spec.span ?? (spec.type === "textarea" ? 6 : 3);
}
```

Trong `FieldInput`: `describedBy` = `[spec.hint && !error ? `${inputId}-goi-y` : null, error ? `${inputId}-loi` : null]…`; thêm prop tùy chọn `className?: string` và truyền `className` cho `Field` (cả nhánh `date`). Thay `RenderFields`:

```tsx
export function RenderFields({ fields, form, idPrefix = "" }: { fields: FieldSpec[]; form: UseFormReturn<FieldValues>; idPrefix?: string }) {
  return (
    <div className="grid grid-cols-6 gap-x-4 gap-y-4">
      {fields.map((f) => <FieldInput key={f.name} spec={f} form={form} id={`${idPrefix}${f.name}`} className={SPAN_CLASS[fieldSpan(f)]} />)}
    </div>
  );
}
```

`SchemaForm`: `className="max-w-2xl space-y-4"` → `className="space-y-4"`; hai nút cuối giữ.

- [ ] **Step 6: `field-specs.ts`** — thêm `span` (không đổi `name`, `label`, `required`, `row`): `span: 6` cho đúng 5 trường `permanentAddress`, `currentAddress` (`CONTACT_FIELDS`), `idIssuePlace` (`ID_DOC_FIELDS`), `certIssuer` (`GUARD_CERT_FIELDS`), `issuer` (`QUALIFICATION_FIELDS`); `span: 2` cho `heightCm`, `weightKg`, `bloodType` (`HEALTH_FIELDS`). `description` là `textarea` nên tự 6 cột. Trường `birthYear` của `FAMILY_FIELDS` (trong `employee-create-form.tsx`, Step 8) dùng `span: 2`. Các tên này đã đối chiếu với file hiện tại.

Run: `corepack pnpm exec vitest run tests/component/field-grid.test.tsx tests/component/form-patterns.test.tsx tests/component/schema-form.test.tsx tests/component/schema-date.test.tsx` → PASS.

- [ ] **Step 7: Thanh lưu dính đáy** — `sticky-save-bar.tsx`:

```tsx
"use client";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StickySaveBar({ visible, saving, onCancel, submitLabel, status }: { visible: boolean; saving: boolean; onCancel: () => void; submitLabel: string; status?: string }) {
  if (!visible) return null;
  return (
    <div role="region" aria-label="Lưu thay đổi" className="sticky bottom-0 z-10 -mx-4 flex items-center gap-3 border-t bg-card px-4 py-3 md:-mx-6 md:px-6">
      <p aria-live="polite" className="text-sm text-muted-foreground">{status ?? "Bạn có thay đổi chưa lưu"}</p>
      <div className="ml-auto flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Hủy</Button>
        <Button type="submit" disabled={saving}>{saving && <Loader2 aria-hidden className="size-4 animate-spin" />}{submitLabel}</Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 8: Form tạo hồ sơ** — `employee-create-form.tsx`:
  - Bỏ `nav aria-label="Mục lục form"`, `ErrorSummary`, state `summary`, hàm `collect` và đối số thứ hai của `handleSubmit` (thanh nhóm thay `error-summary`, 4.1). Trong nhánh lỗi server bỏ `setSummary(...)`, giữ `form.setError`.
  - `<form onSubmit={onSubmit} noValidate className="mx-auto w-full max-w-[720px] space-y-6">`.
  - Ngay đầu form: `<FormSectionNav control={form.control} sections={sections} />`, với `sections` tính trong component:

```tsx
  const familyRequired = family.fields.flatMap((_, i) => [`family.${i}.relation`, `family.${i}.fullName`]);
  const req = (fs: FieldSpec[]) => fs.filter((f) => f.required).map((f) => f.name);
  const names = (fs: FieldSpec[]) => fs.map((f) => f.name);
  const sections: FormSectionDef[] = [
    { id: "nhan-dang", title: "Nhận dạng", fields: names(IDENTITY_FIELDS), required: req(IDENTITY_FIELDS) },
    { id: "giay-to", title: "Giấy tờ tùy thân", fields: names(ID_DOC_FIELDS), required: req(ID_DOC_FIELDS) },
    { id: "lien-he", title: "Liên hệ và địa chỉ", fields: names(CONTACT_FIELDS), required: req(CONTACT_FIELDS) },
    { id: "khan-cap", title: "Liên hệ khẩn cấp", fields: names(EMERGENCY_FIELDS), required: req(EMERGENCY_FIELDS) },
    { id: "gia-dinh", title: "Quan hệ gia đình", fields: ["family"], required: familyRequired },
    { id: "trinh-do", title: "Trình độ", fields: names(EDUCATION_FIELDS), required: req(EDUCATION_FIELDS) },
    { id: "chung-chi-nvbv", title: "Chứng chỉ nghiệp vụ bảo vệ", fields: names(GUARD_CERT_FIELDS), required: req(GUARD_CERT_FIELDS) },
    { id: "vao-lam", title: "Vào làm", fields: names(positionFields(branches)), required: req(positionFields(branches)) },
  ];
  const statuses = useSectionStatuses(sections, form.control);
```

    Hằng `SECTIONS` cũ bị thay bằng mảng trên (tiêu đề giữ nguyên chữ).
  - Nhóm lặp gia đình (4.1): mỗi người một hàng lưới `grid grid-cols-6 items-start gap-x-3 gap-y-2 border-b py-3 sm:grid-cols-[repeat(5,minmax(0,1fr))_2.5rem]` gồm 5 `FieldInput` (class `col-span-6 sm:col-span-1`) và nút icon-only `<Button type="button" variant="ghost" size="icon" aria-label={`Bỏ người thứ ${i + 1}`} onClick={() => family.remove(i)}><Trash2 aria-hidden /></Button>`; bỏ dòng tiêu đề "Người thứ n" và nút chữ "Bỏ người này". Dưới danh sách: `<Button type="button" variant="link" className="px-0" …><Plus aria-hidden className="size-4" />Thêm người</Button>` (chữ "Thêm người" giữ nguyên; e2e bấm theo tên này).
  - `StickySaveBar`: `visible` luôn `true`, `status={remainingSummary(statuses)}`.
  - `moi/page.tsx`: bọc nội dung trong `<div className="space-y-6">`, `PageHeader` giữ chữ.

- [ ] **Step 9: Sửa e2e bám `error-summary`** — `tests/e2e/employee-create.spec.ts` dòng 37, đổi

```ts
  await expect(page.getByRole("alert").filter({ hasText: "Có 1 trường cần sửa" })).toBeVisible();
```

thành

```ts
  await expect(page.getByRole("navigation", { name: "Các nhóm thông tin" }).getByRole("button", { name: "Giấy tờ tùy thân, 1 lỗi" })).toBeFocused();
```

Lý do: 4.1 "Thanh nhóm thay `error-summary` trên form dài" và "Sau khi bấm lưu mà còn lỗi, focus chuyển tới nút nhóm lỗi đầu tiên". Nghiệp vụ "đúng 1 lỗi, ở trường CCCD" vẫn được kiểm (dòng 34–36 giữ nguyên, và nút nêu "1 lỗi"). Dòng 31 (`getByRole("group").first()` tên "Nhận dạng") giữ nguyên và phải qua.

- [ ] **Step 10: Gate** với `E2E_PORT=3133`. Expected PASS, gồm `employee-create.spec.ts` 3 test, `employee-records.spec.ts`, `profile-export.spec.ts` (form trong dialog dùng lưới mới), `site-config.spec.ts` (form `SchemaForm`).

- [ ] **Step 11: Commit** `feat(form): lưới 6 cột, nhãn không bắt buộc, thanh nhóm và thanh lưu cho form tạo hồ sơ` + trailer.

---

### Task 4: Trang chi tiết — RecordHeader, ô số liệu, PropertyGrid, tab (song song)

**Worktree:** `.claude/worktrees/ui-redesign-c`, nhánh `feat/ui-redesign-c`, cổng **3134**.

**Files:**
- Create: `src/components/patterns/stat-tile.tsx`, `src/components/patterns/property-grid.tsx`
- Modify: `src/components/patterns/{record-layout,section-card,editable-section,activity-timeline,simple-table}.tsx`
- Create: `src/app/(admin)/nhan-su/[id]/employee-stats.ts`, `src/app/(admin)/muc-tieu/[id]/site-stats.ts`, `src/app/(admin)/bao-cao-ngay/[id]/report-stats.ts`
- Modify: `src/app/(admin)/nhan-su/[id]/{employee-header,page,tabs,qualification-dialog}.tsx`, `src/app/(admin)/muc-tieu/[id]/{page,schedule-form}.tsx`, `src/app/(admin)/bao-cao-ngay/[id]/{page,report-actions}.tsx`
- Test (create): `tests/component/stat-tile.test.tsx`, `tests/component/detail-stats.test.tsx`
- Test (thêm, không sửa test cũ): `tests/component/record-layout.test.tsx`

**Interfaces — Consumes:** `EmployeeDetail` (`@/lib/data/employees`), `SiteDetail` (`@/lib/data/sites`), `DailyReportData`, `LinkRow` (`@/lib/data/reports`), `CertStatus`, `formatDate|Number|Percent`, `StatusChip`, `FormDialog({ size })`, `DailyReportView({ headerExtra })`, `RenderFields` (Task 3, chữ ký không đổi).
**Interfaces — Produces:**

```ts
// stat-tile.tsx
export type StatTone = "default" | "warning" | "danger";
export interface StatTileData { id: string; label: string; value: React.ReactNode | null | undefined; href?: string; tone?: StatTone; hint?: string }
export function StatTile(props: StatTileData): JSX.Element | null;
export function StatTiles(props: { items: StatTileData[] }): JSX.Element | null; // tối đa 4, bỏ ô trống
// property-grid.tsx
export interface PropertyItem { label: string; value: React.ReactNode; mono?: boolean; span?: 1 | 2 | 3 }
export function PropertyGrid(props: { items: PropertyItem[]; className?: string }): JSX.Element;
// record-layout.tsx (bỏ meta, thêm stats)
export function RecordHeader(props: { title: string; subtitle?: React.ReactNode; avatar?: React.ReactNode; chips?: React.ReactNode; stats?: StatTileData[]; actions?: React.ReactNode }): JSX.Element;
export function RecordLayout(props: { header: React.ReactNode; tabs: RecordTab[]; activity: AuditEntry[]; users: Record<ID, string>; defaultTab?: string }): JSX.Element; // không đổi
// section-card.tsx – chữ ký không đổi
export function SectionCard(props: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; id?: string; className?: string }): JSX.Element;
export function DefinitionList(props: { items: { label: string; value: React.ReactNode; mono?: boolean }[] }): JSX.Element; // vẽ bằng PropertyGrid
// builders
export function certTone(status: CertStatus): StatTone;
export function employeeStats(d: Pick<EmployeeDetail, "site" | "tenure" | "certStatus" | "guardCert" | "rewards" | "disciplines">): StatTileData[];
export function siteStats(d: Pick<SiteDetail, "site" | "points" | "compliance7d" | "staff" | "reports">): StatTileData[];
export function reportStats(data: Pick<DailyReportData, "incidents" | "photos" | "guards">, links: Pick<LinkRow, "state">[]): StatTileData[];
```

Ô số liệu từng trang (Q10; chỉ dữ liệu trang đã nạp, mỗi trang ≤ 4 ô):

| Trang | Ô | Dẫn tới | Tone |
|---|---|---|---|
| Hồ sơ nhân sự | Đang trực tại · Thâm niên · Chứng chỉ NVBV · Khen thưởng · kỷ luật | `/muc-tieu/{id}` · không link · `?tab=dao-tao` · `?tab=khen-thuong-ky-luat` | chứng chỉ: `warning` khi `expiring`, `danger` khi `expired` (ngưỡng từ `certStatus` của domain) |
| Mục tiêu | Điểm tuần tra · Tuân thủ 7 ngày · Nhân sự đang điều động · Báo cáo chờ duyệt | `?tab=tuan-tra` · `/tuan-tra?muc-tieu={id}` · `?tab=nhan-su` · `?tab=bao-cao` | báo cáo chờ duyệt > 0: `warning` |
| Báo cáo ngày (quản trị) | Sự cố · Ảnh tiêu biểu · Bảo vệ trực · Link còn hiệu lực | `#su-co` · `#anh` · `#bao-ve` · `#link-gui-kh` | sự cố > 0: `warning` |
| Khách hàng | — | không có trang chi tiết | — |

- [ ] **Step 1: Test ô số liệu (đỏ)** — `tests/component/stat-tile.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatTile, StatTiles } from "@/components/patterns/stat-tile";
import { employeeStats } from "@/app/(admin)/nhan-su/[id]/employee-stats";
import type { EmployeeDetail } from "@/lib/data/employees";

const base = { site: { id: "s-01", name: "An Phú Tower (demo)" }, tenure: "3 năm 2 tháng", certStatus: "valid", guardCert: { expiryDate: "2029-05-01" }, rewards: [{}], disciplines: [] };
const stats = (over: Record<string, unknown> = {}) => employeeStats({ ...base, ...over } as unknown as EmployeeDetail);

describe("StatTile", () => {
  it("là link tới đúng ?tab=, tên đọc được gồm nhãn và giá trị", () => {
    render(<StatTile id="chung-chi" label="Chứng chỉ NVBV" value="Hết hạn 01/05/2029" href="?tab=dao-tao" />);
    const link = screen.getByRole("link", { name: /Chứng chỉ NVBV.*Hết hạn 01\/05\/2029/ });
    expect(link).toHaveAttribute("href", "?tab=dao-tao");
  });
  it("không có href thì không phải link", () => {
    render(<StatTile id="tham-nien" label="Thâm niên" value="3 năm" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("3 năm")).toBeInTheDocument();
  });
  it("không render khi thiếu dữ liệu", () => {
    const { container } = render(<StatTile id="x" label="Đang trực tại" value={null} href="/muc-tieu/x" />);
    expect(container).toBeEmptyDOMElement();
  });
  it("lưới bỏ ô trống và tối đa 4 ô", () => {
    render(<StatTiles items={[1, 2, 3, 4, 5].map((n) => ({ id: `o${n}`, label: `Ô ${n}`, value: n === 2 ? undefined : String(n) }))} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByText("Ô 2")).not.toBeInTheDocument();
  });
});

describe("employeeStats", () => {
  const tile = (list: ReturnType<typeof stats>, id: string) => list.find((t) => t.id === id);
  it("đúng 4 ô theo spec, ô chứng chỉ dẫn tới tab Đào tạo", () => {
    const list = stats();
    expect(list.map((t) => t.label)).toEqual(["Đang trực tại", "Thâm niên", "Chứng chỉ NVBV", "Khen thưởng · kỷ luật"]);
    expect(tile(list, "chung-chi")).toMatchObject({ href: "?tab=dao-tao", tone: "default", value: "Hết hạn 01/05/2029" });
    expect(tile(list, "khen-thuong-ky-luat")).toMatchObject({ href: "?tab=khen-thuong-ky-luat", value: "1 · 0" });
    expect(tile(list, "tham-nien")!.href).toBeUndefined();
  });
  it("tone warning khi sắp hết hạn, danger khi đã hết hạn", () => {
    expect(tile(stats({ certStatus: "expiring" }), "chung-chi")!.tone).toBe("warning");
    expect(tile(stats({ certStatus: "expired" }), "chung-chi")!.tone).toBe("danger");
  });
  it("không có chứng chỉ hoặc chưa điều động thì ô đó không có giá trị", () => {
    const list = stats({ guardCert: null, certStatus: "none", site: null });
    render(<StatTiles items={list} />);
    expect(screen.queryByText("Chứng chỉ NVBV")).not.toBeInTheDocument();
    expect(screen.queryByText("Đang trực tại")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
```

Run → FAIL.

- [ ] **Step 2: Viết `stat-tile.tsx` và `employee-stats.ts`**

`src/components/patterns/stat-tile.tsx`:

```tsx
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatTone = "default" | "warning" | "danger";
export interface StatTileData { id: string; label: string; value: React.ReactNode | null | undefined; href?: string; tone?: StatTone; hint?: string }

const SURFACE: Record<StatTone, string> = { default: "surface-frame", warning: "surface-warning", danger: "surface-danger" };
const LABEL: Record<StatTone, string> = { default: "text-muted-foreground", warning: "text-warning-fg", danger: "text-danger-fg" };

/** Ô số liệu của trang chi tiết (spec 5.1). Không có giá trị thì không render. */
export function StatTile({ id, label, value, href, tone = "default", hint }: StatTileData) {
  if (value === null || value === undefined || value === "") return null;
  const body = (
    <>
      <span className={cn("text-xs", LABEL[tone])}>{label}</span>
      <span className="tabular truncate text-lg font-bold">{value}</span>
      {hint && <span className={cn("truncate text-xs", LABEL[tone])}>{hint}</span>}
      {href && <ArrowUpRight aria-hidden className="absolute top-3 right-3 size-4 text-muted-foreground" />}
    </>
  );
  const cls = cn("relative flex h-full min-w-0 flex-col gap-0.5 p-3 pr-8", SURFACE[tone]);
  return href
    ? <Link href={href} data-stat={id} className={cn(cls, "outline-none hover:border-ring/60 focus-visible:ring-2 focus-visible:ring-ring")}>{body}</Link>
    : <div data-stat={id} className={cls}>{body}</div>;
}

/** Lưới 2–4 ô (4 cột, 2 cột dưới 768px). Bỏ ô không có dữ liệu, tối đa 4 ô. */
export function StatTiles({ items }: { items: StatTileData[] }) {
  const shown = items.filter((i) => i.value !== null && i.value !== undefined && i.value !== "").slice(0, 4);
  if (shown.length === 0) return null;
  return (
    <ul aria-label="Số liệu nhanh" className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {shown.map((i) => <li key={i.id} className="min-w-0"><StatTile {...i} /></li>)}
    </ul>
  );
}
```

`src/app/(admin)/nhan-su/[id]/employee-stats.ts`:

```ts
import type { StatTileData, StatTone } from "@/components/patterns/stat-tile";
import type { EmployeeDetail } from "@/lib/data/employees";
import type { CertStatus } from "@/lib/domain/employee";
import { formatDate } from "@/lib/domain/format";

/** Ngưỡng lấy từ certStatus của domain (≤ 30 ngày → expiring, quá hạn → expired) */
export function certTone(status: CertStatus): StatTone {
  return status === "expired" ? "danger" : status === "expiring" ? "warning" : "default";
}

type Input = Pick<EmployeeDetail, "site" | "tenure" | "certStatus" | "guardCert" | "rewards" | "disciplines">;

/** Ô số liệu hồ sơ nhân sự theo bảng spec 5.1. Chỉ dùng dữ liệu trang đã nạp. */
export function employeeStats(d: Input): StatTileData[] {
  return [
    { id: "dang-truc", label: "Đang trực tại", value: d.site?.name, href: d.site ? `/muc-tieu/${d.site.id}` : undefined },
    { id: "tham-nien", label: "Thâm niên", value: d.tenure },
    {
      id: "chung-chi", label: "Chứng chỉ NVBV", href: "?tab=dao-tao", tone: certTone(d.certStatus),
      value: d.guardCert ? (d.guardCert.expiryDate ? `Hết hạn ${formatDate(d.guardCert.expiryDate)}` : "Không thời hạn") : null,
    },
    { id: "khen-thuong-ky-luat", label: "Khen thưởng · kỷ luật", value: `${d.rewards.length} · ${d.disciplines.length}`, href: "?tab=khen-thuong-ky-luat" },
  ];
}
```

Run → PASS (7 test).

- [ ] **Step 3: Test PropertyGrid, ô mục tiêu, ô báo cáo (đỏ)** — `tests/component/detail-stats.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PropertyGrid } from "@/components/patterns/property-grid";
import { siteStats } from "@/app/(admin)/muc-tieu/[id]/site-stats";
import { reportStats } from "@/app/(admin)/bao-cao-ngay/[id]/report-stats";
import type { SiteDetail } from "@/lib/data/sites";

const site = (over: Partial<Record<string, unknown>> = {}) => ({
  site: { id: "s-01" }, points: [{}, {}, {}], compliance7d: 91.5, staff: [{}, {}], reports: [{ status: "draft" }, { status: "approved" }], ...over,
}) as unknown as Pick<SiteDetail, "site" | "points" | "compliance7d" | "staff" | "reports">;

describe("PropertyGrid", () => {
  it("dl nhãn trên giá trị; trống hiện Chưa có", () => {
    render(<PropertyGrid items={[{ label: "Email", value: null }, { label: "Điện thoại", value: "0912 000 111", mono: true }]} />);
    expect(screen.getByText("Email").tagName).toBe("DT");
    expect(screen.getByText("Chưa có")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("0912 000 111")).toHaveClass("font-mono");
  });
});

describe("siteStats", () => {
  it("4 ô, link đúng tab và lưới tuần tra theo mục tiêu", () => {
    const s = siteStats(site());
    expect(s.map((t) => [t.label, t.href])).toEqual([
      ["Điểm tuần tra", "?tab=tuan-tra"], ["Tuân thủ 7 ngày", "/tuan-tra?muc-tieu=s-01"], ["Nhân sự đang điều động", "?tab=nhan-su"], ["Báo cáo chờ duyệt", "?tab=bao-cao"],
    ]);
    expect(s[3]).toMatchObject({ value: "1", tone: "warning" });
  });
  it("chưa có số tuân thủ thì ô đó không có giá trị; không báo cáo chờ thì tone thường", () => {
    const s = siteStats(site({ compliance7d: null, reports: [] }));
    expect(s[1]!.value).toBeNull();
    expect(s[3]!.tone).toBe("default");
  });
});

describe("reportStats", () => {
  it("neo tới các phần của báo cáo, đếm link còn hiệu lực", () => {
    const s = reportStats({ incidents: [{}] as never, photos: [{}, {}] as never, guards: [{}, {}, {}] as never }, [{ state: "active" }, { state: "revoked" }]);
    expect(s.map((t) => [t.href, t.value])).toEqual([["#su-co", "1"], ["#anh", "2"], ["#bao-ve", "3"], ["#link-gui-kh", "1"]]);
    expect(s[0]!.tone).toBe("warning");
  });
});
```

- [ ] **Step 4: Viết** `src/components/patterns/property-grid.tsx`:

```tsx
import { cn } from "@/lib/utils";

export interface PropertyItem { label: string; value: React.ReactNode; mono?: boolean; /** số cột chiếm ở lưới 3 cột (địa chỉ, ghi chú dài) */ span?: 1 | 2 | 3 }

/** Nhóm thuộc tính (spec 5.1): nhãn 12px trên giá trị 14px/500, lưới 3 cột (2 cột dưới 1024px, 1 cột dưới 640px), không kẻ dòng. */
export function PropertyGrid({ items, className }: { items: PropertyItem[]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map((it) => (
        <div key={it.label} className={cn("min-w-0", it.span === 2 && "sm:col-span-2", it.span === 3 && "sm:col-span-2 lg:col-span-3")}>
          <dt className="text-xs text-muted-foreground">{it.label}</dt>
          <dd className={cn("mt-0.5 min-w-0 text-sm font-medium break-words", it.mono && "font-mono")}>
            {it.value ?? <span className="font-normal text-muted-foreground">Chưa có</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
```

`src/app/(admin)/muc-tieu/[id]/site-stats.ts`:

```ts
import type { StatTileData } from "@/components/patterns/stat-tile";
import type { SiteDetail } from "@/lib/data/sites";
import { formatNumber, formatPercent } from "@/lib/domain/format";

/** Ô số liệu trang mục tiêu (plan Task 4, theo quy tắc spec 5.1). Chỉ dùng dữ liệu getSiteDetail đã trả về. */
export function siteStats(d: Pick<SiteDetail, "site" | "points" | "compliance7d" | "staff" | "reports">): StatTileData[] {
  const pending = d.reports.filter((r) => r.status === "draft").length;
  return [
    { id: "diem-tuan-tra", label: "Điểm tuần tra", value: formatNumber(d.points.length), href: "?tab=tuan-tra" },
    { id: "tuan-thu-7-ngay", label: "Tuân thủ 7 ngày", value: d.compliance7d === null ? null : formatPercent(d.compliance7d), href: `/tuan-tra?muc-tieu=${d.site.id}` },
    { id: "nhan-su-dieu-dong", label: "Nhân sự đang điều động", value: formatNumber(d.staff.length), href: "?tab=nhan-su" },
    { id: "bao-cao-cho-duyet", label: "Báo cáo chờ duyệt", value: formatNumber(pending), href: "?tab=bao-cao", tone: pending > 0 ? "warning" : "default" },
  ];
}
```

`src/app/(admin)/bao-cao-ngay/[id]/report-stats.ts`:

```ts
import type { StatTileData } from "@/components/patterns/stat-tile";
import type { DailyReportData, LinkRow } from "@/lib/data/reports";
import { formatNumber } from "@/lib/domain/format";

/** Ô số liệu báo cáo ngày (chỉ trang quản trị). Neo # trỏ tới id các phần của DailyReportView và khung link. */
export function reportStats(data: Pick<DailyReportData, "incidents" | "photos" | "guards">, links: Pick<LinkRow, "state">[]): StatTileData[] {
  const incidents = data.incidents.length;
  return [
    { id: "su-co", label: "Sự cố", value: formatNumber(incidents), href: "#su-co", tone: incidents > 0 ? "warning" : "default" },
    { id: "anh", label: "Ảnh tiêu biểu", value: formatNumber(data.photos.length), href: "#anh" },
    { id: "bao-ve", label: "Bảo vệ trực", value: formatNumber(data.guards.length), href: "#bao-ve" },
    { id: "link-con-hieu-luc", label: "Link còn hiệu lực", value: formatNumber(links.filter((l) => l.state === "active").length), href: "#link-gui-kh" },
  ];
}
```

Run: `corepack pnpm exec vitest run tests/component/detail-stats.test.tsx` → PASS (4 test).

- [ ] **Step 5: Test RecordHeader có ô số liệu (đỏ)** — **thêm** vào cuối `describe` trong `tests/component/record-layout.test.tsx` (không sửa 4 test cũ):

```tsx
  it("đầu hồ sơ phẳng: h1, ô số liệu là link, không còn dải meta", () => {
    render(<RecordHeader title="Nguyễn Văn An" stats={[{ id: "tham-nien", label: "Thâm niên", value: "3 năm" }, { id: "chung-chi", label: "Chứng chỉ NVBV", value: "Hết hạn 01/05/2029", href: "?tab=dao-tao" }]} />);
    expect(screen.getByRole("heading", { level: 1, name: "Nguyễn Văn An" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Chứng chỉ NVBV/ })).toHaveAttribute("href", "?tab=dao-tao");
    expect(screen.getByRole("list", { name: "Số liệu nhanh" })).toBeInTheDocument();
  });
```

Run → FAIL (prop `stats` chưa có).

- [ ] **Step 6: `record-layout.tsx`** — thay `RecordHeader`:

```tsx
export function RecordHeader(props: { title: string; subtitle?: React.ReactNode; avatar?: React.ReactNode; chips?: React.ReactNode; stats?: StatTileData[]; actions?: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-4">
        {props.avatar}
        <div className="min-w-0 flex-1">
          <h1 className="text-title">{props.title}</h1>
          {props.subtitle && <div className="mt-1 text-sm text-muted-foreground">{props.subtitle}</div>}
          {props.chips && <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">{props.chips}</div>}
        </div>
        {props.actions && <div className="flex flex-wrap gap-2">{props.actions}</div>}
      </div>
      {props.stats && <StatTiles items={props.stats} />}
    </div>
  );
}
```

(import `StatTiles`, `type StatTileData` từ `./stat-tile`). Trong `RecordLayout`: `TabsList` bỏ `className` riêng (dùng kiểu gạch chân của Task 1); lưới `xl:grid-cols-[minmax(0,1fr)_320px]` giữ; `aside aria-label="Hoạt động"` giữ, nội dung đổi thành `<div className="sticky top-20 border-l pl-5"><h2 className="mb-3 text-[13px] font-semibold">Hoạt động</h2><ActivityTimeline …/></div>` (bỏ khung thẻ, 5.1). Tab "Hoạt động" vẫn `xl:hidden`.

Run → PASS (5 test).

- [ ] **Step 7: Pattern còn lại**
  - `section-card.tsx`: `SectionCard` thành mức Phẳng: `<section id aria-labelledby className={cn("scroll-mt-20 space-y-3 border-t pt-5 first:border-t-0 first:pt-0", className)}>`; tiêu đề `h2.text-group` giữ id `${id}-tieu-de`; mô tả `text-[13px] text-muted-foreground`; `action` bên phải. Bỏ khung thẻ và vùng `p-4`. `DefinitionList` = `return <PropertyGrid items={items} />;`.
  - `editable-section.tsx`: nút "Sửa" = `<Button variant="link" size="sm" className="h-7 px-0" …><Pencil aria-hidden className="size-3.5" />Sửa</Button>` (giữ `aria-label`). Form tại chỗ nằm trong section, `RenderFields` đã là lưới 6 cột.
  - `simple-table.tsx`: bọc bảng trong khung `surface-frame overflow-hidden` (bảng con mức Khung, chữ 13px theo primitive).
  - `activity-timeline.tsx`: mỗi mục tiêu đề `text-[13px] font-medium`, dòng phụ `text-xs text-muted-foreground` (chữ và định dạng "người · dd/mm/yyyy hh:mm" giữ nguyên; `record-layout.test` kiểm chuỗi này).

- [ ] **Step 8: Ghép vào các trang**
  - `employee-header.tsx`: bỏ `meta`; `stats={employeeStats(d)}`; avatar `size-12` (48px) `rounded-full bg-accent text-accent-foreground text-base font-semibold`; chip giữ nguyên lời gọi `StatusChip` (prop `icon` bị bỏ qua theo Q16).
  - `nhan-su/[id]/tabs.tsx`, `qualification-dialog.tsx`: không đổi logic; chỗ nào dùng `text-primary` cho chữ đổi sang `text-accent-foreground`; giữ `#lien-he`, `#khoa-dao-tao`, `#gia-dinh`.
  - `muc-tieu/[id]/page.tsx`: `RecordHeader` bỏ `meta`, thêm `stats={siteStats(d)}`. Nhóm "Vị trí": `DefinitionList items={[{ label: "Địa chỉ", … }, { label: "Tọa độ", … }, { label: "Chi nhánh", value: d.branch.name }, { label: "Chỉ huy", value: d.commanderName }]}` (Q15; nhãn cũ của meta). `FormDialog` "Thêm lịch tuần tra" thêm `size="sheet"` (ScheduleForm 10 trường, 4.3); "Thêm điểm tuần tra" giữ dialog. Tiêu đề "Điểm tuần tra" (heading) vẫn duy nhất: nhãn ô số liệu là `span`, không phải heading.
  - `muc-tieu/[id]/schedule-form.tsx`: ô chọn và nhóm ngày trong tuần theo lưới 6 cột (`grid grid-cols-6 gap-4`, các `Field` `col-span-6 sm:col-span-3`); logic và chữ không đổi.
  - `bao-cao-ngay/[id]/page.tsx`: `<DailyReportView data={r.data} variant="admin" headerExtra={<StatTiles items={reportStats(r.data, r.links)} />} />`. Không truyền gì ở `/r` (Task 7 không dùng `headerExtra`).
  - `report-actions.tsx`: chỉ restyle; chữ gợi ý giữ nguyên (Q14).

- [ ] **Step 9: Gate** với `E2E_PORT=3134`. Expected PASS, gồm `employee-detail`, `employee-records`, `site-config` (heading "Điểm tuần tra" duy nhất), `daily-report`, `client-report`.

- [ ] **Step 10: Commit** `feat(chi-tiet): đầu hồ sơ phẳng, ô số liệu bấm được, nhóm thuộc tính và tab gạch chân` + trailer.

---

### Task 5: Danh sách, tổng quan, tuần tra (song song)

**Worktree:** `.claude/worktrees/ui-redesign-d`, nhánh `feat/ui-redesign-d`, cổng **3135**.

**Files:**
- Modify: `src/components/patterns/data-table/{data-table,faceted-filter,saved-views,view-options}.tsx`, `src/components/patterns/{kpi-card,empty-state,url-filters}.tsx`
- Modify: `src/components/patrol/{kpi-row,patrol-grid,exception-list,slot-detail,slot-sheet}.tsx`
- Modify: `src/app/(admin)/tong-quan/{page,compliance-chart}.tsx`, `src/app/(admin)/tuan-tra/page.tsx`, `src/app/(admin)/nhan-su/{page,employee-table}.tsx`, `src/app/(admin)/nhan-su/ly-lich/{page,profile-preview}.tsx`, `src/app/(admin)/nhan-su/so-quan-ly-lao-dong/page.tsx`, `src/app/(admin)/muc-tieu/{page,site-table}.tsx`, `src/app/(admin)/bao-cao-ngay/{page,report-table}.tsx`, `src/app/(admin)/[...dangXayDung]/page.tsx`
- Test (create): `tests/component/kpi-row.test.tsx`

**Interfaces — Consumes:** `StatusSummary` (`@/lib/domain/patrol`), `toneClasses().solid`, `StatusMark`, `StatusChip`, `SectionCard` (prop `id` có sẵn), `ScrollRegion` (đo dọc, Task 1), `DateInput` (qua `UrlDate`).
**Interfaces — Produces:**

```ts
// kpi-card.tsx – KpiCard giữ chữ ký cũ (form-patterns.test dùng); prop icon bị bỏ qua
export interface KpiStripItem { id: string; label: string; value: string; primary?: boolean; context?: string; tone?: Tone; alert?: boolean; href?: string }
export interface KpiDistributionPart { tone: Tone; label: string; count: number }
export function KpiStrip(props: { items: KpiStripItem[]; distribution?: KpiDistributionPart[]; label: string }): JSX.Element; // data-testid={`kpi-${id}`} trên từng ô
// kpi-row.tsx – chỉ thêm prop tùy chọn
export function PatrolKpiRow(props: { summary: StatusSummary; exceptionsHref?: string; context?: string }): JSX.Element;
```

- [ ] **Step 1: Test dải KPI (đỏ)** — `tests/component/kpi-row.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PatrolKpiRow } from "@/components/patrol/kpi-row";
import type { StatusSummary } from "@/lib/domain/patrol";

const sum = (over: Partial<StatusSummary> = {}): StatusSummary => ({ total: 140, on_time: 120, late: 10, missed: 6, unsafe: 2, upcoming: 0, pending_sync: 2, compliancePct: 87, ...over });

describe("PatrolKpiRow (dải KPI)", () => {
  it("ô Bỏ sót / Không an toàn > 0: là link tới ngoại lệ, có nền cảnh báo và nhãn · xem", () => {
    render(<PatrolKpiRow summary={sum()} exceptionsHref="#ngoai-le" />);
    for (const id of ["missed", "unsafe"]) {
      const cell = screen.getByTestId(`kpi-${id}`);
      expect(cell.tagName).toBe("A");
      expect(cell).toHaveAttribute("href", "#ngoai-le");
      expect(cell.className).toContain("bg-danger-bg");
      expect(cell).toHaveTextContent("· xem");
    }
  });
  it("ô Bỏ sót / Không an toàn = 0 là ô thường, không link", () => {
    render(<PatrolKpiRow summary={sum({ missed: 0, unsafe: 0 })} exceptionsHref="#ngoai-le" />);
    for (const id of ["missed", "unsafe"]) {
      const cell = screen.getByTestId(`kpi-${id}`);
      expect(cell.tagName).toBe("DIV");
      expect(cell.className).not.toContain("bg-danger-bg");
      expect(cell).not.toHaveTextContent("xem");
    }
  });
  it("không truyền exceptionsHref (trang báo cáo): vẫn nền cảnh báo nhưng không link", () => {
    render(<PatrolKpiRow summary={sum()} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.getByTestId("kpi-missed").className).toContain("bg-danger-bg");
  });
  it("ô chính Tuân thủ có dòng bối cảnh và giữ data-testid", () => {
    render(<PatrolKpiRow summary={sum()} />);
    expect(within(screen.getByTestId("kpi-compliance")).getByText("140 lượt")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-compliance")).toHaveTextContent("87");
    for (const id of ["on-time", "late", "pending"]) expect(screen.getByTestId(`kpi-${id}`)).toBeInTheDocument();
  });
  it("thanh phân bổ có aria-label đúng số từng phần", () => {
    render(<PatrolKpiRow summary={sum()} />);
    expect(screen.getByRole("img", { name: "Phân bổ lượt: Đúng giờ 120, Trễ 10, Bỏ sót 6, Không an toàn 2, Chờ đồng bộ 2" })).toBeInTheDocument();
  });
  it("thanh phân bổ ẩn khi tổng = 0", () => {
    render(<PatrolKpiRow summary={sum({ total: 3, on_time: 0, late: 0, missed: 0, unsafe: 0, pending_sync: 0, upcoming: 3, compliancePct: null })} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
```

Run → FAIL.

- [ ] **Step 2: Viết `kpi-card.tsx`** (thay toàn bộ) và `kpi-row.tsx` (thay toàn bộ):

```tsx
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusMark } from "./status-mark";
import type { Tone } from "./status-config";

/** Thẻ đơn (giữ cho nơi cần một số lẻ). Không còn icon góc: prop icon được bỏ qua. */
export function KpiCard({ label, value, delta, href, footnote = "so với hôm qua" }: { label: string; value: string; delta?: { value: string; direction: "up" | "down" | "flat"; good: boolean }; /** @deprecated */ icon?: LucideIcon; href?: string; footnote?: string }) {
  const DeltaIcon = delta?.direction === "up" ? ArrowUpRight : delta?.direction === "down" ? ArrowDownRight : ArrowRight;
  const body = (
    <div className="surface-frame flex h-full flex-col gap-1 p-4">
      <span className="text-xs text-muted-foreground">{label}</span>
      <p className="tabular text-2xl font-bold">{value}</p>
      {delta && (
        <p className="flex items-center gap-1 text-xs">
          <span className={cn("inline-flex items-center gap-0.5 font-medium", delta.good ? "text-status-on-time-fg" : "text-status-missed-fg")}>
            <DeltaIcon aria-hidden className="size-3.5" />{delta.value}<span> · {delta.good ? "tốt" : "xấu"}</span>
          </span>
          <span className="text-muted-foreground">{footnote}</span>
        </p>
      )}
    </div>
  );
  return href ? <Link href={href} className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</Link> : body;
}

export interface KpiStripItem {
  /** data-testid = kpi-{id} */
  id: string; label: string; value: string;
  /** Ô chính: đúng một ô mỗi dải, số 34px, rộng 1.6 phần */
  primary?: boolean;
  /** Dòng phụ 12px từ dữ liệu đã có */
  context?: string;
  /** Dấu trạng thái đứng trước nhãn khi ô là số đếm theo trạng thái */
  tone?: Tone;
  /** Ô cần xử lý (Bỏ sót, Không an toàn): true khi giá trị > 0 → nền đỏ nhạt */
  alert?: boolean;
  href?: string;
}
export interface KpiDistributionPart { tone: Tone; label: string; count: number }

const BAR: Record<Tone, string> = {
  "on-time": "bg-status-on-time", late: "bg-status-late", missed: "bg-status-missed", unsafe: "bg-status-unsafe", "pending-sync": "bg-status-pending-sync", upcoming: "bg-status-upcoming-on",
};

function Cell({ item }: { item: KpiStripItem }) {
  const linkable = Boolean(item.href);
  const inner = (
    <>
      <span className={cn("flex items-center gap-1.5 text-xs", item.alert ? "font-medium text-danger-fg" : "text-muted-foreground")}>
        {item.tone && <StatusMark tone={item.tone} />}
        <span>{item.label}{item.alert && linkable && " · xem"}</span>
      </span>
      <span className={cn("tabular font-bold", item.primary ? "text-[34px] leading-tight" : "text-2xl", item.alert && "text-danger-fg")}>{item.value}</span>
      {item.context && <span className="text-xs text-muted-foreground">{item.context}</span>}
    </>
  );
  const cls = cn("flex h-full min-w-0 flex-col gap-1 p-4", item.alert && "bg-danger-bg");
  return linkable
    ? <Link href={item.href!} data-testid={`kpi-${item.id}`} className={cn(cls, "outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", item.alert && "hover:bg-danger-bg")}>{inner}</Link>
    : <div data-testid={`kpi-${item.id}`} className={cls}>{inner}</div>;
}

/** Dải số liệu (spec 5.3): một khung, các ô ngăn bằng viền dọc; dưới 768px lưới 2 cột, ô chính chiếm hàng đầu. */
export function KpiStrip({ items, distribution, label }: { items: KpiStripItem[]; distribution?: KpiDistributionPart[]; label: string }) {
  const total = distribution?.reduce((n, p) => n + p.count, 0) ?? 0;
  return (
    <div role="group" aria-label={label} className="surface-frame overflow-hidden">
      {/* gap-px trên nền --border vẽ đường ngăn 1px giữa các ô, cả lưới 2 cột (< 768px) lẫn hàng ngang */}
      <div className="grid grid-cols-2 gap-px bg-border md:flex [&>*:last-child:nth-child(even)]:col-span-2">
        {items.map((i) => (
          <div key={i.id} className={cn("min-w-0 bg-card md:flex-1", i.primary && "col-span-2 md:flex-[1.6]")}><Cell item={i} /></div>
        ))}
      </div>
      {distribution && total > 0 && (
        <div role="img" data-print-keep-color aria-label={`Phân bổ lượt: ${distribution.map((p) => `${p.label} ${p.count}`).join(", ")}`} className="flex h-1.5 w-full">
          {distribution.filter((p) => p.count > 0).map((p) => <span key={p.tone} className={BAR[p.tone]} style={{ width: `${(p.count / total) * 100}%` }} />)}
        </div>
      )}
    </div>
  );
}
```

```tsx
import { KpiStrip, type KpiStripItem } from "@/components/patterns/kpi-card";
import { formatNumber, formatPercent } from "@/lib/domain/format";
import type { StatusSummary } from "@/lib/domain/patrol";

/** Dải KPI tuần tra. exceptionsHref: có thì ô Bỏ sót / Không an toàn > 0 là link tới danh sách ngoại lệ.
 *  Trang báo cáo (admin và /r) không truyền: /r không được có link nội bộ, và số liệu hai bên phải giống hệt. */
export function PatrolKpiRow({ summary, exceptionsHref, context }: { summary: StatusSummary; exceptionsHref?: string; context?: string }) {
  const alertCell = (id: "missed" | "unsafe", label: string, n: number): KpiStripItem => ({
    id, label, value: formatNumber(n), tone: id, alert: n > 0, href: n > 0 ? exceptionsHref : undefined,
  });
  const items: KpiStripItem[] = [
    { id: "compliance", label: "Tuân thủ", value: formatPercent(summary.compliancePct), primary: true, context: context ?? `${formatNumber(summary.total)} lượt` },
    { id: "on-time", label: "Đúng giờ", value: formatNumber(summary.on_time), tone: "on-time" },
    { id: "late", label: "Trễ", value: formatNumber(summary.late), tone: "late" },
    alertCell("missed", "Bỏ sót", summary.missed),
    alertCell("unsafe", "Không an toàn", summary.unsafe),
    { id: "pending", label: "Chờ đồng bộ", value: formatNumber(summary.pending_sync), tone: "pending-sync" },
  ];
  const distribution = [
    { tone: "on-time" as const, label: "Đúng giờ", count: summary.on_time },
    { tone: "late" as const, label: "Trễ", count: summary.late },
    { tone: "missed" as const, label: "Bỏ sót", count: summary.missed },
    { tone: "unsafe" as const, label: "Không an toàn", count: summary.unsafe },
    { tone: "pending-sync" as const, label: "Chờ đồng bộ", count: summary.pending_sync },
  ];
  return <KpiStrip label="Tổng hợp tuần tra" items={items} distribution={distribution} />;
}
```

Thanh phân bổ có `data-print-keep-color` để bản in giữ màu (CSS in của Task 1). Ô có `alert` không có `href` (trang báo cáo) vẫn nền đỏ nhạt nhưng không link (Q11).

Run: `corepack pnpm exec vitest run tests/component/kpi-row.test.tsx tests/component/form-patterns.test.tsx` → PASS (6 + 5 test).

- [ ] **Step 3: Tổng quan** — `tong-quan/page.tsx`: đổi import `KpiCard` thành `import { KpiStrip } from "@/components/patterns/kpi-card";` và thay lưới `KpiCard` bằng

```tsx
      <KpiStrip label="Chỉ số hôm nay" items={[
        { id: "compliance", label: "Tuân thủ tuần tra hôm nay", value: formatPercent(d.today.compliancePct), primary: true, href: "/tuan-tra",
          context: diff === null ? undefined : `${diff > 0 ? "+" : ""}${formatNumber(diff)} điểm · ${diff >= 0 ? "tốt" : "xấu"} so với hôm qua` },
        { id: "missed", label: "Ô bỏ sót hôm nay", value: formatNumber(d.today.missed), tone: "missed", alert: d.today.missed > 0, href: d.today.missed > 0 ? "/tuan-tra" : undefined },
        { id: "incidents", label: "Sự cố đang mở", value: formatNumber(d.openIncidents), href: "/su-co" },
        { id: "certs", label: "Chứng chỉ NVBV sắp/đã hết hạn", value: formatNumber(d.certExpiring + d.certExpired), href: "/nhan-su?f.certStatus=expiring,expired" },
        { id: "pending-reports", label: "Báo cáo ngày chờ duyệt", value: formatNumber(d.pendingReports), href: "/bao-cao-ngay" },
      ]} />
```

    Bỏ import icon không còn dùng. Chữ "so với hôm qua", "tốt"/"xấu" là chữ hiện có của `KpiCard`. Nhãn KPI không chứa "· xem" vì chỉ ô Bỏ sót > 0 có `alert` và có `href` → hiện "· xem" (đúng 5.3). Biểu đồ và cột ngoại lệ: `SectionCard` giữ; `compliance-chart.tsx` dùng màu `var(--chart-1)`…, nền khung.
  - Danh sách chứng chỉ: `StatusChip size="sm"` giữ.

- [ ] **Step 4: Giám sát tuần tra** — `tuan-tra/page.tsx`: `<PatrolKpiRow summary={board.summary} exceptionsHref="#ngoai-le" />`; `SectionCard` "Ngoại lệ cần xử lý" thêm `id="ngoai-le"`. Không thêm heading h2 nào (patrol-monitor kiểm đúng 2 heading cấp 2 cho chỉ huy).
  - `patrol-grid.tsx`: ô `size-7` (28px) `rounded-[4px]`; ô `upcoming` vẽ chấm: thay `icon` bằng `<span aria-hidden className="size-1.5 rounded-full bg-current" />` khi `c.status === "upcoming"`; giữ `data-slot-id`, `data-status`, `aria-label`, `title`, `role="img"`. Cột tên điểm `sticky left-0 z-[1] bg-card`. `PatrolLegend` dùng `StatusMark` + chữ cho từng trạng thái (ô mẫu giữ `toneClasses().solid` cho trạng thái có nền đặc).
  - `exception-list.tsx`: `ul` mức Khung (`surface-frame divide-y`), mỗi hàng `flex items-center justify-between gap-3 px-3 py-2.5`, `StatusChip` bên phải; giữ link `hrefFor`.
  - `slot-detail.tsx`, `slot-sheet.tsx`: restyle chữ theo 2.2, `DefinitionList` giữ lời gọi.

- [ ] **Step 5: Bảng dữ liệu** (5.2) — `data-table.tsx`: `rowH` = `compact` `h-10`, `comfortable` `h-12`; `Table containerClassName="surface-frame max-h-[70vh]"` (tiêu đề cột dính dọc nhờ `TableHead sticky` của Task 1 và `ScrollRegion` đo dọc); hàng `cursor-pointer hover:bg-muted`, bấm hàng (trừ khi bấm link/checkbox/nút) gọi `router.push(href của link ô đầu)` — chỉ khi hàng có link đó; link ô đầu giữ cho bàn phím. Thanh công cụ: giữ `role="group" aria-label="Bộ lọc"` và các nút lọc bên trong; ô tìm `w-[280px] max-sm:w-full`; nút lọc `variant="outline" size="sm"`. Bộ lọc đang bật: hàng chip **bên ngoài** nhóm "Bộ lọc", mỗi chip là nút `aria-label={`Bỏ lọc ${nhãn}: ${giá trị}`}` với chữ "{nhãn}: {giá trị}" và icon X; nút "Xóa bộ lọc" giữ. Phân trang ("Trang x/y", "n kết quả") và thanh hàng loạt giữ chữ. Cột số và tiền: `text-right tabular`.
  - `faceted-filter.tsx`: chữ dùng `text-accent-foreground` thay `text-primary`.
  - `empty-state.tsx`: `"grid place-items-center gap-2 rounded-lg border border-dashed px-6 py-12 text-center"`, tiêu đề `h2.text-group`, chữ giữ.
  - `url-filters.tsx`: `UrlSelect` và `UrlDate` xếp trong thanh lọc mức Khung ở trang gọi (`surface-frame flex flex-wrap items-end gap-3 p-3`) — sửa ở `tuan-tra/page.tsx`, `bao-cao-ngay/page.tsx`.

- [ ] **Step 6: Các trang danh sách** — `nhan-su/page.tsx`, `employee-table.tsx`, `ly-lich/*`, `so-quan-ly-lao-dong/page.tsx`, `muc-tieu/page.tsx`, `site-table.tsx`, `bao-cao-ngay/page.tsx`, `report-table.tsx`, `[...dangXayDung]/page.tsx`: đầu trang dùng `PageHeader` (Task 1), tối đa một nút `variant="default"` mỗi màn, nút khác `variant="outline"`; cột trạng thái dùng `StatusChip`; không đổi cột, chữ, testid.

- [ ] **Step 7: Gate** với `E2E_PORT=3135`. Expected PASS, gồm `patrol-monitor`, `dashboard-scope`, `employees-list`, `data-table-paging`, `labor-book`, `profile-export`, `client-report` (số KPI giống hệt admin và `/r`).

- [ ] **Step 8: Commit** `feat(danh-sach): dải KPI có thanh phân bổ, lưới tuần tra, bảng mức khung và chip bộ lọc` + trailer.

---

### Task 6: App bảo vệ `/m` (song song)

**Worktree:** `.claude/worktrees/ui-redesign-e`, nhánh `feat/ui-redesign-e`, cổng **3136**.

**Files:**
- Modify: `src/components/mobile/{bottom-tabs,network-banner,coming-soon,countdown}.tsx`
- Modify: `src/app/m/(app)/{layout,page}.tsx`, `src/app/m/(app)/tuan-tra/{page,patrol-list,capture-sheet}.tsx`, `src/app/m/(app)/dong-bo/{page,queue-list}.tsx`, `src/app/m/(app)/{lich-ca,hoc-tap}/page.tsx`, `src/app/m/(app)/tai-khoan/{page,logout-form}.tsx`
- Test (edit, có lý do): `tests/e2e/m/patrol-capture.spec.ts` dòng 30, 53, 67, 83, 119, 133, 158; `tests/e2e/m/offline-sync.spec.ts` dòng 23, 66

**Interfaces — Consumes:** `StatusChip size="lg"`, `StatusMark`, `RadioGroup` (`radix-ui`), `useQueue`, `QueueOwnerProvider`, `guardToday` (không đổi). **Produces:** không có API mới.

- [ ] **Step 1: Sửa e2e trước (đỏ)** — thay mọi `dialog.getByRole("button", { name: "An toàn", exact: true })` bằng `dialog.getByRole("radio", { name: "An toàn", exact: true })` và `dialog.getByRole("button", { name: "Không an toàn" })` bằng `dialog.getByRole("radio", { name: "Không an toàn" })` ở các dòng đã liệt kê. Lý do: 6.1 "Đây là radio group có `aria`"; hành động người dùng và kết quả nghiệp vụ không đổi.

Run: `E2E_PORT=3136 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=mobile tests/e2e/m/patrol-capture.spec.ts` → FAIL (còn là button).

- [ ] **Step 2: Màn chụp** — `capture-sheet.tsx`: thay hai `Button aria-pressed` bằng

```tsx
              <RadioGroup.Root aria-label="Kết quả kiểm tra" value={result ?? ""} onValueChange={(v) => setResult(v as "safe" | "unsafe")} className="grid grid-cols-2 gap-2">
                <RadioGroup.Item value="safe" className="flex h-14 items-center justify-center gap-2 rounded-md border border-input bg-card text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-2 data-[state=checked]:border-status-on-time-mark">
                  <CircleCheck aria-hidden className="size-5 text-status-on-time-mark" />An toàn
                </RadioGroup.Item>
                <RadioGroup.Item value="unsafe" className="flex h-14 items-center justify-center gap-2 rounded-md border border-input bg-card text-base font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-2 data-[state=checked]:border-destructive data-[state=checked]:text-destructive">
                  <TriangleAlert aria-hidden className="size-5" />Không an toàn
                </RadioGroup.Item>
              </RadioGroup.Root>
```

    với `import { RadioGroup } from "radix-ui";`. `section aria-label="Kết quả kiểm tra"` giữ; lỗi `errors.result` giữ. Sheet toàn màn hình (`h-dvh w-full max-w-none`), ảnh xem trước `w-full`, mỗi mục kiểm tra `min-h-12`, nút "Gửi" trong thanh `sticky bottom-0 border-t bg-card p-3`. Không đổi logic chụp, aHash, clientId, hàng đợi, SLOT_DONE.

Run lại → PASS.

- [ ] **Step 3: Hôm nay** (Q12) — `m/(app)/page.tsx`:
  - Phần đầu mức Khung full-width: dòng `text-xs text-muted-foreground` "{t.siteName} · {t.userName} ({t.roleLabel})" (chữ cũ), `h1` "Hôm nay" `text-xl font-bold`, đồng hồ `Countdown` tới `t.open[0]?.dueAt ?? t.next?.opensAt` (component có sẵn, chữ prefix giữ "Còn"/"còn").
  - Một nút chính: khi `t.open.length > 0`, `Link` full-width `h-14` `bg-primary text-primary-foreground` tới `/m/tuan-tra?chup=${encodeURIComponent(t.open[0].slotId)}` với chữ "Chụp {t.open[0].pointName}" (icon `Camera`). Không có ô mở thì không có nút chính.
  - Mục "Cần chụp ngay": giữ `h2`, mỗi ô vẫn `li data-testid="o-can-chup"`, nội dung tên điểm, mã, "Hạn hh:mm", "Còn n phút" như cũ; bỏ nút "Chụp …" trong từng mục; cả mục là `Link` tới `?chup=` của ô đó với `aria-label` = "Chụp {pointName}" **chỉ cho các mục từ thứ 2 trở đi** (mục 1 đã có nút chính cùng tên, tránh trùng tên link). Bố cục dòng thời gian dọc: danh sách có đường kẻ trái `border-l pl-4`, mỗi mục có `StatusChip size="lg" tone="late" label="Đang mở"` (chữ "Đang mở" đang dùng ở `patrol-list.tsx`). Không thêm chữ mới.
  - `o-ke-tiep`, "Trong 12 giờ qua", "Việc cần làm" giữ chữ, khung `surface-frame`.
  - Kiểm: `guard-today.spec.ts` vẫn có 4 `o-can-chup`, mục đầu chứa "Cổng chính", "Hạn 22:00", "Còn 28 phút"; `patrol-capture.spec.ts` test "bấm 'Chụp Cổng chính'" tìm đúng một link.

- [ ] **Step 4: Khung app** — `layout.tsx`: header `h-14 border-b bg-card`, icon khiên `text-primary` (icon, 3:1 đạt), chữ `text-base font-semibold`. `bottom-tabs.tsx` (3.2): thanh `border-t bg-card`, mỗi tab `min-h-14`, tab chọn `font-semibold text-accent-foreground` (bỏ `text-primary`), không nền viên thuốc. `network-banner.tsx` (6.1): mất mạng `surface-warning text-warning-fg` (giữ `data-testid="banner-mang"` và chữ); chờ đồng bộ n: `StatusMark tone="pending-sync"` + chữ hiện có; hàng đợi người khác: `surface-warning`. Băng `sticky top-14 z-10`. Chữ thân ≥ 16px: `main` thêm `text-base`. `patrol-list.tsx`, `queue-list.tsx`: `StatusChip size="lg"`, hàng `min-h-12`; giữ `data-testid="o-tuan-tra"`, `data-state`, h2 khung giờ. `coming-soon.tsx`, `lich-ca`, `hoc-tap`, `tai-khoan`: restyle mức Khung, chữ giữ.

- [ ] **Step 5: Gate** với `E2E_PORT=3136`. Expected PASS, gồm 5 spec trong `tests/e2e/m` (project mobile) và visual-sweep các route `m-*` (project desktop).

- [ ] **Step 6: Commit** `feat(m): Hôm nay một nút chính, màn chụp radio lớn, thanh tab và băng trạng thái` + trailer.

---

### Task 7: Trang khách hàng `/r`, bản in, đăng nhập, không có quyền (song song)

**Worktree:** `.claude/worktrees/ui-redesign-f`, nhánh `feat/ui-redesign-f`, cổng **3137**.

**Files:**
- Modify: `src/components/reports/{daily-report-view,print-button}.tsx`
- Modify: `src/app/r/layout.tsx`, `src/app/r/[token]/{page,not-found}.tsx`
- Modify: `src/app/dang-nhap/page.tsx`, `src/app/m/dang-nhap/page.tsx`, `src/app/khong-co-quyen/page.tsx`

**Interfaces — Consumes:** `PatrolKpiRow` (không truyền `exceptionsHref`), `PatrolGrid`, `PatrolLegend`, `StatusChip`, CSS in của Task 1. **Produces:** giữ `DailyReportView` props và id phần do Task 1 chốt.

- [ ] **Step 1: Đầu báo cáo** (6.2) — `daily-report-view.tsx`: `header` mức Phẳng: `p.text-xs uppercase tracking-wide text-muted-foreground` tên công ty, `h1.text-title` "Báo cáo hoạt động ngày {dd/mm/yyyy}" (chữ giữ), dòng "{khách hàng} · {mục tiêu}", dòng hạn link (nếu có), `PrintButton` bên phải. Bỏ ô logo `bg-sidebar`. `Part`: mức Phẳng (`space-y-3 border-t pt-5`), tiêu đề `h2.text-group`; giữ `id` và `break-inside-avoid`.
  - Ảnh: `grid grid-cols-2 gap-3 md:grid-cols-3` (2 cột ở 390px, 3 cột ≥ 768px).
  - Dấu duyệt: thay `StatusChip` bằng khung `div data-print-keep-color className="inline-flex max-w-full items-start gap-2 rounded-lg border border-status-on-time-mark px-3 py-2 text-sm whitespace-normal"` với `CircleCheck` màu `text-status-on-time-mark` và chữ `Đã duyệt bởi … lúc …` (chữ giữ; e2e tìm bằng `getByText`).
  - KPI: `<PatrolKpiRow summary={data.board.summary} />` giữ, không truyền `exceptionsHref` (Q11).
- [ ] **Step 2: Nút in** — `print-button.tsx`: `Button variant="outline"`, chữ "Tải PDF" và class `no-print` giữ.
- [ ] **Step 3: `/r`** — `r/layout.tsx`: nền `bg-background`, nội dung `mx-auto max-w-5xl px-4 py-6`, không điều hướng, không link nội bộ (client-report kiểm `a[href^="/"]` = 0). `not-found.tsx`: cùng kiểu đầu trang (tên công ty nhỏ + `h1` "Link không còn hiệu lực" + câu hiện có), không dữ liệu.
- [ ] **Step 4: Đăng nhập và không có quyền** (6.3) — `dang-nhap/page.tsx`, `m/dang-nhap/page.tsx`: khung `surface-frame mx-auto mt-[10vh] w-full max-w-[400px] p-6`, icon khiên `text-primary` nhỏ, `h1.text-title` giữ chữ hiện có (Q7). Mỗi tài khoản là `button type="submit"` (giữ `name`/`value`) dạng hàng `flex min-h-12 w-full flex-col items-start rounded-md border px-3 py-2 text-left hover:bg-muted` với tên vai trò `text-sm font-semibold` và mô tả quyền `text-xs text-muted-foreground` (chữ hiện có). Bỏ `bg-sidebar text-sidebar-primary`. `khong-co-quyen/page.tsx`: cùng khung, chữ hiện có và một nút "về trang chủ" hiện có.
- [ ] **Step 5: Kiểm bản in thủ công** (Task 8 tự động hóa):

```bash
E2E_PORT=3137 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/client-report.spec.ts tests/e2e/visual-sweep.spec.ts -g "kh-|dang-nhap|khong-co-quyen"
```

- [ ] **Step 6: Gate** với `E2E_PORT=3137`.
- [ ] **Step 7: Commit** `feat(bao-cao-kh): đầu báo cáo, dấu duyệt, bản in A4, trang đăng nhập và không có quyền` + trailer.

---

### Task 8: Quét giao diện mở rộng, gate cuối, bộ ảnh duyệt (chạy sau khi gộp 2–7)

**Worktree:** `.claude/worktrees/ui-redesign` sau khi controller đã gộp `feat/ui-redesign-{a..f}`, cổng **3138**.

**Files:**
- Create: `tests/e2e/m/visual-sweep-m.spec.ts`, `tests/e2e/client-report-print.spec.ts`

**Interfaces — Consumes:** `loginAs`, `resetData` (`tests/e2e/helpers.ts`), `IDS`, `DEMO_TOKENS` (`@/lib/mock/fixtures`). **Produces:** ảnh trong `tests/e2e/__screenshots__/` (gitignored).

- [ ] **Step 1: Quét `/m` trên project mobile** — `tests/e2e/m/visual-sweep-m.spec.ts`:

```ts
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

const ROUTES = [
  { name: "m-dang-nhap", path: "/m/dang-nhap", user: null },
  { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
  { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
  { name: "m-dong-bo", path: "/m/dong-bo", user: IDS.users.guardS1 },
  { name: "m-lich-ca", path: "/m/lich-ca", user: IDS.users.guardS1 },
  { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
  { name: "m-tai-khoan", path: "/m/tai-khoan", user: IDS.users.guardS1 },
] as const;

test.describe.configure({ timeout: 120_000 });

for (const scheme of ["light", "dark"] as const) {
  for (const r of ROUTES) {
    test(`quét mobile ${r.name} ${scheme}`, async ({ page, request }) => {
      await resetData(request);
      await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
      // Không đặt localStorage: kiểm chế độ tối theo prefers-color-scheme (spec 6.1)
      await page.emulateMedia({ colorScheme: scheme });
      if (r.user) await loginAs(page, r.user);
      const errors: string[] = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(r.path);
      expect(res!.status()).toBe(200);
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL((u) => u.pathname === r.path);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator("html")).toHaveClass(scheme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/);
      await page.screenshot({ path: `tests/e2e/__screenshots__/mobile-${r.name}-${scheme}.png`, fullPage: true });
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      // Vùng chạm ≥ 48px cho nút và link trong main (spec 6.1)
      const small = await page.locator("main a:visible, main button:visible, nav a:visible").evaluateAll((els) =>
        els.filter((e) => { const b = e.getBoundingClientRect(); return b.height < 48 && b.width < 48; }).map((e) => (e.textContent ?? e.getAttribute("aria-label") ?? "").trim()));
      expect(small).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
  test(`quét mobile màn chụp ${scheme}`, async ({ page, request }) => {
    await resetData(request);
    await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
    await page.emulateMedia({ colorScheme: scheme });
    await loginAs(page, IDS.users.guardS1);
    await page.goto("/m");
    await page.getByRole("link", { name: "Chụp Cổng chính" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("radiogroup", { name: "Kết quả kiểm tra" })).toBeVisible();
    await page.screenshot({ path: `tests/e2e/__screenshots__/mobile-man-chup-${scheme}.png`, fullPage: true });
    const axe = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
}
```

- [ ] **Step 2: Kiểm tra bản in `/r`** — `tests/e2e/client-report-print.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS } from "@/lib/mock/fixtures";
import { resetData } from "./helpers";

test("bản in /r: ẩn nút Tải PDF, nền trắng, ô lưới giữ màu", async ({ page, request }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Tải PDF" })).toBeHidden();
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBg).toMatch(/rgb\(255, 255, 255\)|rgba\(0, 0, 0, 0\)/);
  const cell = page.locator("[data-slot-id][data-status='on_time']").first();
  await expect(cell).toBeVisible();
  expect(await cell.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.setViewportSize({ width: 794, height: 1123 }); // A4 ở 96dpi
  await page.screenshot({ path: "tests/e2e/__screenshots__/kh-bao-cao-in.png", fullPage: true });
});
```

`data-status` của ô lưới là giá trị `SlotStatus` (`patrol-grid.tsx`: `data-status={c.status}`), nên ô đúng giờ có `data-status="on_time"`.

- [ ] **Step 3: Chạy hai spec mới**

```bash
E2E_PORT=3138 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=mobile tests/e2e/m/visual-sweep-m.spec.ts
E2E_PORT=3138 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/client-report-print.spec.ts
```

Expected: 16 + 1 test PASS (7 route × 2 chế độ + màn chụp × 2; bản in). Lỗi nào thì sửa ở file của task tương ứng **trong worktree này** (sau gộp không còn chạy song song), ghi file và lý do.

- [ ] **Step 4: Gate cuối toàn nhánh** (cổng 3138) và ghi: số test Vitest qua/tổng, số test Playwright desktop/mobile qua/tổng, thời gian, commit SHA đầu nhánh.

- [ ] **Step 5: Bộ ảnh duyệt** — sau gate, thư mục `apps/web/tests/e2e/__screenshots__/` có ảnh "sau"; `…/truoc/` có ảnh "trước" (Task 1 bước 0). Controller **tự xem** ít nhất các file sau trước khi gửi chủ sản phẩm (spec 8, "Duyệt bằng mắt"), mỗi màn đủ 1440/390 × sáng/tối:

| Màn | File "sau" (và cùng tên trong `truoc/`) |
|---|---|
| Tổng quan | `tong-quan-{1440,390}-{light,dark}.png` |
| Tuần tra | `tuan-tra-{1440,390}-{light,dark}.png`, `tuan-tra-o-1440-light.png` |
| Danh sách nhân sự | `nhan-su-{1440,390}-{light,dark}.png` |
| Tạo hồ sơ | `nhan-su-moi-{1440,390}-{light,dark}.png` |
| Chi tiết hồ sơ | `nhan-su-chi-tiet-{1440,390}-{light,dark}.png`, `nhan-su-dao-tao-1440-light.png` |
| Báo cáo ngày chi tiết | `bao-cao-chi-tiet-{1440,390}-{light,dark}.png` |
| Trang khách hàng | `kh-bao-cao-{1440,390}-{light,dark}.png`, `kh-bao-cao-in.png` (chỉ có bản "sau") |
| `/m` Hôm nay | `m-hom-nay-{1440,390}-{light,dark}.png`, `mobile-m-hom-nay-{light,dark}.png` |
| Màn chụp | `mobile-man-chup-{light,dark}.png` (chỉ có bản "sau"; sweep cũ không mở màn chụp) |
| Đăng nhập | `dang-nhap-{1440,390}-{light,dark}.png`, `m-dang-nhap-{1440,390}-{light,dark}.png`, `mobile-m-dang-nhap-{light,dark}.png` |

Gửi bộ ảnh cho chủ sản phẩm **chỉ khi người dùng yêu cầu gửi** (gửi ra ngoài cần xác nhận). Kèm danh sách Q5, Q6, Q7, Q13, Q14 cần chủ sản phẩm quyết.

- [ ] **Step 6: Commit** `test(e2e): quét /m trên mobile và kiểm tra bản in trang khách hàng` + trailer. Không merge vào `main`, không push.

---

## Tự rà soát

Đã chạy theo checklist của skill writing-plans sau khi viết xong; các lỗi tìm thấy đã sửa ngay trong plan.

**1. Phủ spec**

| Mục spec | Task |
|---|---|
| 2.1 token sáng/tối, bỏ xanh rêu và `--brass`, dấu trạng thái, chip ngoài tuần tra, bộ cảnh báo, biểu đồ, tương phản | Task 1 (Step 1–8), Q1, Q2 |
| 2.2 font 700, cỡ chữ, tabular-nums | Task 1 (Step 4, `text-title`, `text-group`), Task 4 (ô số 18px/700), Task 6 (≥ 16px) |
| 2.3 ba mức bề mặt, bo góc, bóng, `--radius` | Task 1 (Step 4, 14), Q3 |
| 3.1 sidebar, Sắp triển khai, topbar, page-header, một nút chính | Task 1 (PageHeader), Task 2, Task 5 Step 6 |
| 3.2 thanh tab `/m` | Task 6 Step 4 |
| 4.1 form dài | Task 3 |
| 4.2 quy tắc form, DateInput, select | Task 1 (DateInput, select), Task 3 (nhãn, gợi ý, lỗi) |
| 4.3 dialog/sheet theo số trường | Task 1 (`FormDialog size`), Task 4 (ScheduleForm dùng sheet) |
| 5.1 trang chi tiết | Task 1 (tab gạch chân), Task 4 |
| 5.2 danh sách và bảng | Task 1 (Table, ScrollRegion dọc), Task 5 |
| 5.3 dải KPI, lưới, ngoại lệ, biểu đồ | Task 5, Q11 |
| 6.1 app `/m`, 7:1, tối theo hệ điều hành, vùng chạm 48px | Task 1 (test 7:1, Q5), Task 6, Task 8 (quét mobile) |
| 6.2 `/r` và in A4 | Task 1 (CSS in, chỗ cắm), Task 7, Task 8 (kiểm in) |
| 6.3 đăng nhập, không có quyền | Task 7, Q7 |
| 7 phạm vi thay đổi | Global Constraints, bảng sở hữu |
| 8 test bắt buộc, quét, duyệt ảnh | Task 1, 3, 4, 5 (test mới), Task 8 |
| 9 nhánh, thứ tự, rủi ro chạm cùng file | Môi trường và lệnh, bảng sở hữu, Interfaces Task 1 |

Không ánh xạ được (ghi rõ, không làm):
- Combobox cho ô chọn > 15 lựa chọn (4.2): hiện không có ô nào như vậy (Q13).
- Ô số liệu trang chi tiết khách hàng (5.1): không có route chi tiết khách hàng (Q10).
- Số đếm trên mục menu (3.1, tùy chọn): layout không có sẵn số nào, spec cấm thêm truy vấn; không làm.
- Ngưỡng sidebar 1024px (3.1): giữ 768px "như hiện nay" (Q6), chờ chủ sản phẩm.
- `h1` "Đăng nhập" (6.3): giữ chữ hiện có (Q7), chờ chủ sản phẩm.

**2. Quét chỗ trống:** không có từ giữ chỗ, không có bước "viết test" thiếu code, không có tham chiếu "giống Task N". Bước chỉ đổi kiểu (primitive, trang danh sách, `/m`, đăng nhập) ghi chuỗi class cụ thể, đúng yêu cầu "pure restyle steps give concrete classes". Bước kiểm điều kiện chưa chắc (tên trường `field-specs`, `data-status` của ô lưới) đã được đối chiếu với code hiện tại và ghi kết quả.

**3. Nhất quán kiểu:**
- `toneClasses()` trả `{ solid, mark, text }` (Task 1); `patrol-grid` (Task 5) chỉ dùng `.solid`; `status-chip` là nơi duy nhất từng dùng `.chip` và được viết lại ở Task 1.
- `StatTileData`, `StatTiles` (Task 4) được `RecordHeader.stats`, `employeeStats`, `siteStats`, `reportStats` và trang báo cáo dùng đúng tên.
- `DailyReportView.headerExtra` và id phần (`su-co`, `anh`, `bao-ve`) chốt ở Task 1, dùng ở Task 4 (`reportStats` href) và giữ ở Task 7.
- `PatrolKpiRow({ summary, exceptionsHref?, context? })` (Task 5) được `tuan-tra` truyền `exceptionsHref="#ngoai-le"`, `DailyReportView` không truyền; `SectionCard` có sẵn prop `id` cho neo `#ngoai-le`.
- `FieldSpec.span`, `fieldSpan`, `SPAN_CLASS`, `FieldInput` thêm `className` (Task 3) không đổi chữ ký `RenderFields` mà Task 4 dùng.
- `FormSection` đặt id tiêu đề `${id}-tieu-de`; `FormSectionNav.go()` focus đúng id này.
- `AppSidebar` nhận `scopeOptions`, `scopeValue`; `Topbar` bỏ hai prop đó; cả hai và `(admin)/layout.tsx` thuộc Task 2.
- `DateInput` nhận ISO khi dán/`fill` (e2e hiện có điền `"2026-12-08"`), xác nhận bằng test "nhận chuỗi ISO dán vào".

**Test hiện có bị sửa (đủ danh sách, mỗi chỗ có lý do trong bước tương ứng):** `tests/unit/contrast-tokens.test.ts` (viết lại theo bảng 2.1), `tests/component/status-chip.test.tsx` (bỏ test sọc chip), `tests/component/command-menu.test.tsx` (tên nút), `tests/e2e/daily-report.spec.ts:10`, `tests/e2e/shell.spec.ts` (3 test), `tests/e2e/employee-create.spec.ts:37`, `tests/e2e/m/patrol-capture.spec.ts` (7 dòng), `tests/e2e/m/offline-sync.spec.ts` (2 dòng). `tests/component/record-layout.test.tsx` chỉ được thêm test.

