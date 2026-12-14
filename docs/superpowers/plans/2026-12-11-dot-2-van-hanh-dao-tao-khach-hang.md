# Đợt 2 — Vận hành, đào tạo, khách hàng – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng 10 màn của Đợt 2 trên dữ liệu giả: Sự cố & việc cần xử lý (bảng + board), Báo cáo tuần (kèm tồn đọng), Đào tạo (lộ trình/khóa/bài, đề kiểm tra + kết quả), Khách hàng, Dự án & mục tiêu, Khảo sát (mẫu, lịch gửi, tổng hợp) trên web; Học tập và Báo cáo tuần của chỉ huy trên app `/m`; trang khảo sát `/s/[token]` cho khách hàng. Kèm mô hình `action_item` dùng chung cho sự cố (R4), báo cáo tuần (R7) và khảo sát (R6), và hộp thư đi giả thay cho email thật.

**Architecture:** Giữ đúng ba lớp đã có ở `apps/web`: `src/lib/domain` (kiểu + logic thuần, test bằng Vitest), `src/lib/mock` (seed cố định + kho trong bộ nhớ), `src/lib/data` (hàm truy vấn/ghi nhận `Ctx`, kiểm quyền + phạm vi, ghi audit). Trang là server component gọi `getCtx(perm)` + `guardPage`; form là client component gọi server action trong `actions.ts` cạnh trang, action bọc `withCtx`. Task 1 (chạy một mình) chốt toàn bộ kiểu dữ liệu, seed, quyền, menu, `action_item` dùng chung, hộp thư đi, schema zod của mọi module và các pattern UI dùng chung. Sáu task module (2–7) chạy song song, mỗi task một worktree và một nhóm file riêng. Task 8 quét giao diện, chạy luồng xuyên module và gate cuối.

**Tech Stack:** Next.js 16.5 App Router (đọc `apps/web/AGENTS.md`; tài liệu ở `apps/web/node_modules/next/dist/docs` — đọc `app/api-reference/functions/revalidatePath.md` và `app/getting-started/mutating-data.md` trước khi viết action) · React 19.3 · TypeScript strict · Tailwind CSS 4 · shadcn/Radix (`radix-ui`) · lucide-react · react-hook-form 7 + zod 4 (`{ error: "…" }`) · nuqs · TanStack Table (qua `DataTable`) · Vitest (`tests/unit`, `tests/component`, `// @vitest-environment jsdom`) · Playwright (project `desktop`; spec trong `tests/e2e/m/**` chạy project `mobile` Pixel 7) · `corepack pnpm`. **Không thêm gói npm nào.**

**Spec:**
- [docs/superpowers/specs/2026-12-10-ui-design-system-design.md](../specs/2026-12-10-ui-design-system-design.md): mục 4 (shell, app), 5 (pattern), 6.1 (IA-1…IA-10), 6.4–6.6, 6.10, 6.11, 7 ("Đợt 2"), 8.2 (E2E tối thiểu Đợt 2), 8.3–8.5.
- [docs/superpowers/specs/2026-12-10-ui-redesign-design.md](../specs/2026-12-10-ui-redesign-design.md): ngôn ngữ hình ảnh hiện hành (đợt 1.5).
- [docs/requirements.md](../../requirements.md) R3, R6, R7, NFR-1…NFR-10; [docs/erd.md](../../erd.md) mục 3, 5, 6 (`incident`), 7, 8, 12; [docs/plan.md](../../plan.md) "Giai đoạn 2".

**Nền code:** `feat/ui-redesign` tại `c90d760` (đợt 1.5 đã chốt). Mọi chỗ sửa file có sẵn trong plan này neo theo **nội dung** (đoạn code cần thay), không theo số dòng.

---

## Global Constraints

Áp dụng cho mọi task; trích từ spec, requirements và plan các đợt trước.

- **Chỉ dữ liệu giả** (NFR-9): "Demo và môi trường dev/test chỉ dùng dữ liệu giả." Không nhập dữ liệu thật vào seed, form, test hay ảnh chụp.
- **Không email thật:** mọi "email" (lời mời khảo sát, nhắc báo cáo tuần) là bản ghi `OutboxMessage` trong `db.outbox`, xem được trên giao diện. Không gọi dịch vụ ngoài.
- **Không lưu tệp thật** (NFR-10 hoãn): bài học PDF/video chỉ có tên tệp và kích thước giả; ảnh bài học là SVG sinh bằng `placeholderPhoto`; đính kèm sự cố chỉ lưu tên tệp.
- **Quyền kiểm ở lớp `data`** (spec 2: "Menu và dữ liệu lọc theo vai trò/phạm vi ngay trong lớp `data`… không chỉ ẩn trên giao diện"). Mọi hàm `data` công khai gọi `requirePerm` và kiểm phạm vi (`assert*InScope` hoặc lọc bằng `inScope`). Ngoài phạm vi → `ForbiddenError`; không tồn tại → `NotFoundError`; trang bọc bằng `guardPage`.
- **Audit** (NFR-4): mọi thao tác ghi gọi `recordAudit` với `action` dạng `module.verb`, `entityType`, `entityId`, `summary` tiếng Việt, `before`/`after`.
- **Cách ly KH** (NFR-5): link chỉ lưu `sha256` của token (`tokenHash`), có `expiresAt`, thu hồi được (`revokedAt`). Link sai/hết hạn/thu hồi → `notFound()` cùng một trang "Link không còn hiệu lực", không phân biệt ba trường hợp. Trang KH không có điều hướng sang dữ liệu khác.
- **Ngôn ngữ hình ảnh 1.5** (spec redesign): không dùng `text-primary` cho chữ (chữ/link nhấn dùng `text-accent-foreground`); trạng thái luôn là `StatusChip` (dấu hình + chữ), chỉ "nghiêm trọng" mới dùng tone `unsafe` (nhãn đặc); mỗi màn tối đa **một** nút `variant="default"`, còn lại `outline`/`ghost`/`link`; trang chi tiết dùng `RecordHeader` + `stats` (`StatTile`, tối đa 4) + `RecordLayout` + `SectionCard` + `PropertyGrid`/`DefinitionList`; danh sách dùng `DataTable` (hoặc `SimpleTable` cho bảng con); số liệu đầu trang danh sách dùng `KpiStrip`; form dùng lưới 6 cột (`SPAN_CLASS`, `fieldSpan`), nhãn trên ô, "(không bắt buộc)" thay dấu `*`, ô ngày là `DateInput` (không bao giờ `<input type="date">`), form dài ≥ 3 nhóm có `FormSectionNav` + `StickySaveBar`; form < 8 trường trong `FormDialog`, ≥ 8 trường dùng `FormDialog size="sheet"`.
- **Màu trạng thái (legacy-guard):** `text-status-*-fg` chỉ được dùng trong `status-config.ts` và `status-chip.tsx`. Chỗ khác: icon dùng `text-status-*-mark`, chữ cảnh báo dùng `text-warning-fg`, chữ lỗi dùng `text-destructive`.
- **Bảng:** ô bảng mặc định `whitespace-nowrap`. Cột chữ dài của `DataTable` khai `meta: { label, wrap: true }`; trong `SimpleTable` bọc nội dung dài bằng `<span className="block min-w-[16rem] whitespace-normal">…</span>`.
- **Chế độ tối:** `dark:` chỉ áp trên màn hình; bản in luôn dùng token sáng, không viết thêm luật in cho chế độ tối.
- **Văn phong** (spec 5): tiếng Việt, câu ngắn, nút bắt đầu bằng động từ, không "Vui lòng…", lỗi nói rõ chuyện gì và cần làm gì.
- **App `/m`** (spec redesign 6.1): chữ thân ≥ 16px, vùng chạm ≥ 48px (`min-h-12`; bài quét `/m` kiểm tự động mọi `a`, `button` trong `main`), nút chính cao 56px full-width, `h1` 20px/700 (`text-xl font-bold`).
- **Trang KH `/s/[token]`**: một cột, không điều hướng, `robots: noindex`, `referrer: no-referrer` như `/r`.
- **Test** (spec 8): "test theo nghiệp vụ thật… kiểm tra kết quả (dữ liệu đổi, trạng thái đổi, màn khác phản ánh đúng)". Mỗi test E2E bắt đầu bằng `resetData(request)`. Test cũ phải qua; chỉ sửa test khi plan liệt kê chỗ sửa và lý do.
- **Giấy phép:** không thêm gói; nếu buộc phải thêm thì chỉ MIT và ghi lý do trong báo cáo task.
- **Git:** nhánh tích hợp `feat/dot-2`, tạo từ `feat/ui-redesign` tại `c90d760`. Không merge vào `main`, không push, không deploy khi chưa có phê duyệt.
- **Commit:** Conventional Commits, nội dung tiếng Việt, kết thúc bằng dòng `Co-Authored-By:` ghi **đúng model thực hiện task**, ví dụ `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Không đổi chữ ký** các interface mà Task 1 công bố ở mục "Produces". Task 2–7 chỉ dùng. Cần thêm thì thêm hàm mới trong file mình sở hữu.

## Môi trường và lệnh

- Thư mục gốc controller: `/Users/_qh.fol_/WebERPCtyBaoVe/.claude/worktrees/continue-folder-work-09ca26` (gọi tắt `$ROOT`).
- Worktree tích hợp: `$ROOT/.superpowers/wt/d2`, nhánh `feat/dot-2`. Worktree task: `$ROOT/.superpowers/wt/d2-<N>`, nhánh `feat/dot-2-t<N>`.
- Worktree mới phải cài gói: `CI=true corepack pnpm install --frozen-lockfile --prefer-offline` (ở gốc worktree).
- `git worktree add/remove`, `git commit`, `git merge` chạy **ngoài sandbox** (`.git/worktrees` chỉ đọc trong sandbox).
- e2e chạy **ngoài sandbox**, có `PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright` (thư mục mặc định của Playwright trên macOS, đang có đúng bản trình duyệt của `@playwright/test` trong lockfile). Lệnh trong các khối bên dưới còn ghi `/tmp/claude-501/ms-playwright`: thay bằng thư mục này.
- Cổng e2e (Playwright đọc `E2E_PORT`): Task 1 = **3141**, Task 2 = **3142**, Task 3 = **3143**, Task 4 = **3144**, Task 5 = **3145**, Task 6 = **3146**, Task 7 = **3147**, Task 8 = **3148**, gate tích hợp của controller sau mỗi lần gộp = **3149**.
- Mọi lệnh `corepack pnpm …` chạy trong `apps/web` của worktree đang làm.
- **Gate** (mỗi task, thay `<cổng>`; ghi số test qua/trượt vào báo cáo task):

```bash
cd apps/web
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build \
  && E2E_PORT=<cổng> PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop --project=mobile
```

- **Tạo worktree và gộp** (ở `$ROOT`, ngoài sandbox):

```bash
# Một lần (bỏ qua nếu .superpowers/wt/d2 đã có)
git worktree add .superpowers/wt/d2 -b feat/dot-2 feat/ui-redesign
# Task 1
git worktree add .superpowers/wt/d2-1 -b feat/dot-2-t1 feat/dot-2
# Sau khi review Task 1 sạch, trong .superpowers/wt/d2:
git merge --no-ff feat/dot-2-t1 -m "merge: đợt 2 task 1 — nền tảng (feat/dot-2-t1)"
# Task 2–7 (song song), N = 2..7, tạo từ feat/dot-2 đã có Task 1
git worktree add .superpowers/wt/d2-<N> -b feat/dot-2-t<N> feat/dot-2
# Gộp từng task sau review sạch, rồi chạy gate tích hợp ở cổng 3149
git merge --no-ff feat/dot-2-t<N> -m "merge: đợt 2 task <N> — <tên> (feat/dot-2-t<N>)"
# Kiểm tra sở hữu file trước khi gộp: mọi dòng phải thuộc cột "Sở hữu" = task N
git diff --name-only feat/dot-2...feat/dot-2-t<N>
# Task 8 sau khi đã gộp 2–7
git worktree add .superpowers/wt/d2-8 -b feat/dot-2-t8 feat/dot-2
```

## Danh sách task

| # | Task | Chạy | Model gợi ý |
|---|---|---|---|
| 1 | Nền tảng: kiểu, seed, quyền, menu, `action_item`, hộp thư đi, schema, pattern dùng chung | Một mình, trước | Opus (khả năng cao nhất) |
| 2 | Sự cố & việc cần xử lý (bảng + board, báo sự cố theo bước, chi tiết, in biên bản) | Song song | Opus |
| 3 | Báo cáo tuần: web (danh sách, chi tiết, duyệt, mẫu) + app chỉ huy (nộp, tồn đọng) | Song song | Opus |
| 4 | Đào tạo – app Học tập: chấm điểm, học bài, làm bài | Song song | Sonnet |
| 5 | Đào tạo – web quản trị: lộ trình, khóa, bài, đề kiểm tra, kết quả, giao khóa | Song song | Opus |
| 6 | Khách hàng, dự án & mục tiêu | Song song | Sonnet |
| 7 | Khảo sát: mẫu, lịch gửi, lần gửi + hộp thư, tổng hợp, `/s/[token]` | Song song | Opus |
| 8 | Quét giao diện, luồng xuyên module, gate cuối | Một mình, sau cùng | Sonnet |

## Cấu trúc file mới

```
apps/web/src/lib/domain/
  action-item.ts          # T1  nhãn, quá hạn, chuyển trạng thái, chọn người nhận mặc định, số tuần tồn
  action-schema.ts        # T1  zod: giao việc, đổi trạng thái
  weekly-report.ts        # T1→T3  tuần, hạn nộp, trạng thái tuần
  incident.ts             # T2  loại sự cố, mã hiển thị
  incident-schema.ts      # T1→T2
  weekly-schema.ts        # T1→T3  schema động theo mẫu
  quiz.ts                 # T4  chấm điểm, thứ tự câu, hạn giờ
  training-learn-schema.ts# T1→T4
  training-schema.ts      # T1→T5
  survey.ts               # T7  kỳ gửi, đến hạn gửi, kết quả đạt
  survey-schema.ts        # T1→T7
  customer-schema.ts      # T1→T6
  dot2-form-schemas.ts    # T1  gộp các bảng schema module vào FORM_SCHEMAS
apps/web/src/lib/mock/seed-dot2.ts                 # T1
apps/web/src/lib/data/
  action-items.ts outbox.ts training-results.ts todos.ts   # T1
  incidents.ts            # T2
  weekly-reports.ts       # T3
  training-learn.ts       # T4
  training-admin.ts       # T5
  customers.ts projects.ts# T6
  surveys.ts              # T7
apps/web/src/app/actions/action-items.ts           # T1 (server action dùng chung)
apps/web/src/components/patterns/
  business-status.ts action-item-list.tsx action-item-controls.tsx link-tabs.tsx outbox-preview.tsx  # T1
apps/web/src/components/mobile/todo-list.tsx       # T1
apps/web/src/components/incidents/{action-board,action-table,incident-table}.tsx # T2
apps/web/src/app/(admin)/su-co/**                  # T1 (trang tạm) → T2
apps/web/src/app/(admin)/bao-cao-tuan/**           # T1 (trang tạm) → T3
apps/web/src/app/m/(app)/bao-cao-tuan/**           # T3
apps/web/src/app/m/(app)/hoc-tap/**                # T4 (trang có sẵn)
apps/web/src/app/(admin)/dao-tao/**                # T1 (trang tạm) → T5
apps/web/src/app/(admin)/khach-hang/**             # T1 (trang tạm) → T6
apps/web/src/app/(admin)/muc-tieu/du-an/**         # T6
apps/web/src/app/(admin)/khao-sat/**               # T1 (trang tạm) → T7
apps/web/src/app/s/**                              # T7
```

## Bảng sở hữu file

Đường dẫn tính từ `apps/web/`. "T1 → Tx" nghĩa là Task 1 tạo/sửa trước (tuần tự), sau đó **chỉ** Task x được sửa. Cột cuối là các task chỉ import.

| File | Sở hữu | Chỉ import |
|---|---|---|
| `src/lib/domain/{types,permissions,time,form-schemas,dot2-form-schemas,action-item,action-schema}.ts` | T1 | 2–8 |
| `src/lib/domain/weekly-report.ts`, `src/lib/domain/weekly-schema.ts` | T1 → T3 | 6 (`weekly-report`), 1 (`todos.ts` dùng `weekly-report`) |
| `src/lib/domain/incident-schema.ts` | T1 → T2 | — |
| `src/lib/domain/training-learn-schema.ts` | T1 → T4 | — |
| `src/lib/domain/training-schema.ts` | T1 → T5 | — |
| `src/lib/domain/survey-schema.ts` | T1 → T7 | — |
| `src/lib/domain/customer-schema.ts` | T1 → T6 | — |
| `src/lib/mock/{store,seed,seed-dot2,fixtures}.ts` | T1 | 2–8 |
| `src/lib/data/{scope,action-items,outbox,training-results,todos}.ts` | T1 | 2–7 |
| `src/lib/data/{employees,profiles,labor-book,reports}.ts` (sửa 1–3 dòng) | T1 | — |
| `src/app/actions/action-items.ts` | T1 | 2, 3, 6, 7 (qua `ActionItemList`) |
| `src/components/patterns/{business-status.ts,action-item-list.tsx,action-item-controls.tsx,link-tabs.tsx,outbox-preview.tsx}` | T1 | 2–7 |
| `src/components/mobile/todo-list.tsx`, `src/app/m/(app)/page.tsx` | T1 | — |
| `src/components/shell/nav-config.ts`, `src/app/(admin)/[...dangXayDung]/page.tsx` | T1 | — |
| `tests/unit/{week,action-item-domain,action-items,seed-dot2,todos,permissions-dot2}.test.ts`, `tests/component/{action-item-list,link-tabs,todo-list}.test.tsx`, `tests/unit/profiles.test.ts` (1 dòng) | T1 | — |
| `src/lib/domain/incident.ts`, `src/lib/data/incidents.ts`, `src/components/incidents/**`, `src/app/(admin)/su-co/**` | T2 (trang tạm do T1) | — |
| `tests/unit/{incident-domain,incidents-data}.test.ts`, `tests/component/action-board.test.tsx`, `tests/e2e/incidents.spec.ts` | T2 | — |
| `src/lib/data/weekly-reports.ts`, `src/app/(admin)/bao-cao-tuan/**`, `src/app/m/(app)/bao-cao-tuan/**` | T3 (trang tạm do T1) | — |
| `tests/unit/{weekly-domain,weekly-data}.test.ts`, `tests/component/weekly-form.test.tsx`, `tests/e2e/weekly-report.spec.ts`, `tests/e2e/m/weekly-report-app.spec.ts` | T3 | — |
| `src/lib/domain/quiz.ts`, `src/lib/data/training-learn.ts`, `src/app/m/(app)/hoc-tap/**` | T4 | — |
| `tests/unit/{quiz,training-learn}.test.ts`, `tests/component/quiz-form.test.tsx`, `tests/e2e/m/training-app.spec.ts`, `tests/e2e/m/guard-today.spec.ts` (sửa 1 dòng) | T4 | — |
| `src/lib/data/training-admin.ts`, `src/app/(admin)/dao-tao/**` | T5 (trang tạm do T1) | — |
| `tests/unit/training-admin.test.ts`, `tests/e2e/training-admin.spec.ts` | T5 | — |
| `src/lib/data/{customers,projects,sites}.ts`, `src/app/(admin)/khach-hang/**`, `src/app/(admin)/muc-tieu/**` | T6 (trang tạm do T1) | — |
| `tests/unit/{customers-data,projects-data}.test.ts`, `tests/e2e/customers.spec.ts` | T6 | — |
| `src/lib/domain/survey.ts`, `src/lib/data/surveys.ts`, `src/app/(admin)/khao-sat/**`, `src/app/s/**` | T7 (trang tạm do T1) | — |
| `tests/unit/{survey-domain,surveys-data}.test.ts`, `tests/component/survey-form.test.tsx`, `tests/e2e/survey.spec.ts` | T7 | — |
| `tests/e2e/visual-sweep.spec.ts`, `tests/e2e/m/visual-sweep-m.spec.ts`, `tests/e2e/m/dot2-flows.spec.ts` | T8 | — |

Kiểm chứng không trùng: mỗi file chỉ có một chủ trong 2–7. File không có trong bảng (vd. `src/components/patterns/*` của 1.5, `src/components/patrol/*`, `src/lib/data/{patrol,submissions,dashboard,guard}.ts`) **không ai sửa** trong Đợt 2. Task 2–7 chỉ **thêm** route/file trong thư mục của mình.

## Sửa sau review (2026-12-14)

Code của Đợt 2 đã gộp từ bản plan trước review. Các sửa dưới đây làm thẳng vào code trên nhánh `feat/dot-2-fix`. **Từ đây code là nguồn đúng; các khối code trong plan giữ nguyên như lúc viết và không cập nhật theo.** Bảng "Quyết định" ở dưới đã sửa khớp với code.

| Mục | Đã sửa trong code | Test chính |
|---|---|---|
| Việc từ khảo sát (Q4) | Báo xong → Chờ xác nhận → Xác nhận hoặc Trả lại; board 4 cột; người báo không tự xác nhận, trừ quản trị | `action-items.test.ts`, `weekly-data.test.ts`, `survey.spec.ts` |
| Sự cố tự sinh việc (Q5) | `ensureIncidentAction` gọi từ `submitPatrol` và `reportIncident`; mở lại việc thì sự cố mở lại; quản lý có nút Giao lại | `submissions.test.ts`, `action-items.test.ts`, `incidents.spec.ts` |
| Người nhận mặc định (Q20) | Bỏ chi nhánh của khách hàng | `action-item-domain.test.ts`, `action-items.test.ts` (S04) |
| Form báo sự cố | Thứ tự bước và chi tiết theo spec 6.5, bước cuối hiện đủ thông tin | `incidents.spec.ts` |
| Nợ báo cáo tuần (Q2) | `weekly-due.ts`: `owedWeeks` dùng chung cho Việc cần làm, thư nhắc, danh sách tuần; tối đa 12 tuần | `todos.test.ts`, `weekly-data.test.ts` |
| Báo cáo bị trả lại (Q32) | Trạng thái Trả lại; nộp trễ tính từ `firstSubmittedAt`; không nhắc quá hạn | `weekly-data.test.ts`, `m/weekly-report-app.spec.ts` |
| Mẫu báo cáo tuần (Q28) | Nháp và báo cáo bị trả lại đã có nội dung giữ mẫu của nó | `weekly-data.test.ts` |
| Chi tiết báo cáo tuần | Thêm mục Sự cố trong tuần | `weekly-data.test.ts`, `weekly-report.spec.ts` |
| Phiên bản khóa học (Q15) | Nhân bản khi khóa đã có người học; sửa được khóa, bài học, câu hỏi; bài hình ảnh; loại bài Trắc nghiệm/Checklist; tab Tiến độ học viên ở lộ trình | `training-admin.test.ts`, `training-admin.spec.ts` |
| Khảo sát theo mục tiêu (Q34) | Kết quả và phản hồi theo phạm vi của mục tiêu | `surveys-data.test.ts` |
| Dự án chưa chạy (Q16) | Kết thúc trước ngày bắt đầu thì không gửi khảo sát cuối dự án | `survey-domain.test.ts`, `projects-data.test.ts` |
| Nhật ký khách hàng (Q23) | Chỉ người có `customer.write`; `RecordLayout` nhận `activity: null` | `customers-data.test.ts`, `customers.spec.ts` |

Test cũ phải đổi vì luật đổi: `seed-dot2.test.ts` (sự cố còn mở nay có việc), `incidents-data.test.ts` (thêm việc tự sinh), `training-admin.test.ts` (bỏ ca "đang có người làm bài", vì sửa không còn đụng đề họ đang làm), `m/dot2-flows.spec.ts` (dùng việc tự sinh). Test Đợt 1 không đổi; `submissions.test.ts` chỉ thêm ca.

File mới so với bảng sở hữu: `src/lib/data/weekly-due.ts`, `src/app/(admin)/dao-tao/khoa-hoc/[id]/course-edit.tsx`. File Đợt 1 bị sửa thêm: `src/lib/data/submissions.ts`, `src/components/patterns/record-layout.tsx`.

Vẫn là giả định, chờ khách: Q8, Q9, Q12 và hạn xử lý theo mức độ ở Q5.

## Quyết định khi spec chưa rõ

| # | Chỗ chưa rõ hoặc mâu thuẫn | Quyết định | Vì sao | Giá phải trả nếu sai |
|---|---|---|---|---|
| Q1 | Tuần báo cáo, hạn nộp (R7, câu G1) | **Chủ sản phẩm chốt 2026-12-14.** Tuần = thứ Hai → Chủ nhật (giờ VN). Mở nộp từ 00:00 thứ Sáu của tuần đó; hạn 12:00 thứ Hai tuần sau. Tuần đầu tiên phải nộp là tuần tạo mẫu báo cáo đầu tiên. | Chỉ huy tổng kết cuối tuần; sáng thứ Hai quản lý cần số liệu. | Đổi 2 hằng số trong `weekly-report.ts` + test tuần; seed tự theo. |
| Q2 | "Quá hạn" lưu hay tính (ERD có `status=overdue`, "job đánh overdue"); nợ báo cáo nhiều tuần | **Tính**, không lưu: `weeklyState(report, weekStart, now)`. Lưu chỉ `draft/submitted/reviewed`. Một hàm `owedWeeks(db, siteId, now)` liệt kê **mọi** tuần chưa nộp hoặc bị trả lại, từ tuần đầu tiên dùng hệ thống, chỉ các tuần mục tiêu có dự án, tối đa 12 tuần trước tuần này. Ba nơi dùng chung: "Việc cần làm", thư nhắc, danh sách tuần của chỉ huy. Thư "Nhắc nộp báo cáo tuần" tạo **một lần** cho mỗi (mục tiêu, tuần) quá hạn; báo cáo bị trả lại không bị nhắc là quá hạn. | Không cần tiến trình nền; tuần bỏ lỡ không biến mất. | API thật có thể vẫn tính; đổi `WEEKLY_LOOKBACK` nếu cần dài hơn. |
| Q3 | Tồn đọng chuyển tuần thế nào; ERD có `carried_from_id` | Tồn đọng của báo cáo tuần W = **mọi việc cần xử lý còn mở** (mọi nguồn) của mục tiêu lúc nộp. Lúc nộp, mỗi việc được chụp lại vào `report.backlog` với quyết định "Đã xử lý xong" (đóng việc) hoặc "Chuyển tuần sau" (giữ mở). Việc còn mở tự xuất hiện ở báo cáo tuần sau; số tuần tồn = số báo cáo đã nộp có chứa việc đó (`carriedWeeks`). Không tạo bản ghi mới mỗi tuần; `carriedFromId` giữ trong kiểu theo ERD nhưng luôn `null`. | Một việc một bản ghi → board, khảo sát, sự cố không thấy bản trùng; "tránh ém giấu" vì việc không biến mất. | Nếu khách muốn mỗi tuần một dòng riêng: thêm bước nhân bản lúc nộp, `carriedFromId` đã sẵn. |
| Q4 | Ai được đóng việc cần xử lý | **Chủ sản phẩm chốt 2026-12-14.** **Việc từ câu "Không đạt" của khảo sát:** người được giao bấm "Báo xong" kèm kết quả (≥ 5 ký tự) → trạng thái **Chờ xác nhận**, vẫn tính là còn mở (kể cả trong tồn đọng tuần). Người có `action.manage` trong phạm vi bấm "Xác nhận" → Xong, hoặc "Trả lại" kèm lý do → Đang xử lý. Người đã báo xong không tự xác nhận được, trừ quản trị. "Đã xử lý xong" trong báo cáo tuần cũng chỉ đưa việc khảo sát tới Chờ xác nhận. Cả hai bước ghi audit. **Việc nguồn khác:** người được giao (quyền `action.update`) đổi Mở → Đang xử lý → Xong; người có `action.manage` làm mọi chuyển đổi, kể cả Hủy và Mở lại. Xong bắt buộc ghi kết quả ≥ 5 ký tự; Hủy bắt buộc lý do. | Chống "ém, giấu" phản hồi của khách (R6). | Đổi hai bảng `TRANSITIONS` trong `action-item.ts`. |
| Q5 | Sự cố sinh `action_item` tự động? (ERD: "Sinh action_item để xử lý") | **Chủ sản phẩm chốt 2026-12-14.** **Có.** Mỗi sự cố mới sinh đúng một việc "Khắc phục: <loại>", từ cả lượt tuần tra Không an toàn lẫn báo trên web, qua `ensureIncidentAction` (gọi lại không tạo thêm; gửi lại cùng `clientId` cũng vậy). Người nhận theo `pickDefaultAssignee`. Hạn từ ngày ghi nhận: mức Cao 1 ngày, Trung bình 3 ngày, Thấp 7 ngày. Sự cố giữ "Mới" tới khi có người bắt đầu việc hoặc quản lý giao thêm việc → "Đang xử lý". Đóng sự cố chỉ được khi mọi việc của nó đã Xong/Hủy, kèm kết quả. Mở lại việc của sự cố đã đóng thì sự cố mở lại. Seed: sự cố còn mở có một việc Mở, sự cố đã xử lý có một việc Xong. | Không sự cố nào bị bỏ quên. | Hạn theo mức độ là giả định: đổi `INCIDENT_DUE_DAYS`. |
| Q6 | Board của việc cần xử lý | 4 cột: Mở · Đang xử lý · Chờ xác nhận (chỉ việc từ khảo sát) · Xong (7 ngày gần nhất). Đã hủy chỉ hiện ở dạng bảng. **Không kéo thả**: mỗi thẻ có nút chuyển trạng thái; quản lý có thêm "Giao lại" (bàn phím dùng được, không thêm thư viện). | WCAG + không thêm gói. | Kéo thả là cải tiến thuần UI, không đổi dữ liệu. |
| Q7 | Báo sự cố trên app? | Báo sự cố theo bước (IA-7) chỉ làm trên **web** (`/su-co/moi`). App giữ luồng "Không an toàn" của Đợt 1 (đã sinh sự cố). Đính kèm chỉ lưu tên tệp (tối đa 5). | Spec 7 liệt kê màn app Đợt 2 chỉ có Học tập + Báo cáo tuần. | Thêm màn app ở Đợt 3. |
| Q8 | Quy tắc chấm điểm (câu C2 chưa trả lời) | Mỗi câu có `points`; đúng/sai cả câu (không điểm từng phần). `single`/`true_false`: đúng khi chọn đúng 1 phương án đúng. `multi`: đúng khi tập chọn **bằng đúng** tập đáp án. `checklist`: đúng khi đã tích mọi mục `isCorrect` (tích thêm mục khác không trừ). Điểm = `round(100 × điểm đạt / tổng điểm)`; đạt khi ≥ `passScore`. Câu tự luận (`text`) **không** có ở Đợt 2. | Đơn giản, giải thích được cho bảo vệ; không cần chấm tay. | Thêm điểm từng phần hoặc câu tự luận cần thêm trạng thái "chờ chấm" và màn chấm. |
| Q9 | Số lần làm bài, làm lại | Tối đa `maxAttempts` lượt; đạt rồi thì không làm nữa; hết lượt chưa đạt → ghi danh `failed`. Muốn học lại thì nhân sự giao lại khóa (ghi danh mới; chỉ được khi không còn ghi danh đang mở). Bài kiểm tra mở khi đã học xong mọi bài. Lượt chưa nộp được làm tiếp (không tính lượt mới). | Theo Moodle; "học hết bài → làm bài" đúng kịch bản 8.2. | Đổi `canStartAttempt`. |
| Q10 | Hoàn thành khóa | Xong mọi bài + đạt bài kiểm tra (nếu khóa có bài kiểm tra; không có thì xong bài là đạt). `completedAt` là **ngày** (ISODate) để khớp `CourseResult` cũ; `bestScore` = điểm cao nhất. | Phiếu lý lịch R2 cần ngày, không cần giờ. | ERD ghi `timestamptz`: đổi kiểu khi có API. |
| Q11 | `min_read_seconds` | Server kiểm `now − openedAt ≥ minReadSeconds` khi bấm "Hoàn thành bài". Video/PDF là khung giữ chỗ ("Bản demo không phát video/không lưu tệp"). | ERD: "chống bấm qua"; không có lưu trữ tệp (NFR-10 hoãn). | Khi có storage: thay khung giữ chỗ bằng trình phát, logic không đổi. |
| Q12 | Giới hạn thời gian làm bài | Hạn = `startedAt + timeLimitMin`. App tự nộp khi đồng hồ về 0. Server nhận tới hạn + 60 giây; nộp sau đó → lượt bị chấm **0 điểm**, `late=true`. | Chống sửa đồng hồ máy; có ân hạn cho mạng chậm. | Đổi `SUBMIT_GRACE_MS` hoặc cách xử lý trễ. |
| Q13 | Xáo trộn câu hỏi | Thứ tự câu xáo trộn **cố định theo id lượt làm** (lưu `questionOrder`), phương án giữ thứ tự. | Tải lại trang không đổi thứ tự; test được. | — |
| Q14 | `CourseResult` (Đợt 1) và một nguồn sự thật (IA-5) | Bỏ `db.courseResults`. Seed chuyển từng kết quả cũ thành `CourseEnrollment` (giữ nguyên số lần gọi RNG nên dữ liệu Đợt 1 không đổi). Hồ sơ, lý lịch, sổ lao động đọc qua `courseResultsOf(db, employeeId)`: mỗi khóa một dòng (lượt đạt mới nhất, chưa đạt thì lượt giao mới nhất), tên và điểm theo phiên bản đã học. | R3: "Kết quả đào tạo đổ vào hồ sơ… cho R2" từ một nguồn. | Nếu cần nhập kết quả khóa học trực tiếp: tạo enrollment `source: "offline"`. |
| Q15 | Sửa khóa đã phát hành (ERD: "tạo version mới") | **Chủ sản phẩm chốt 2026-12-14.** Khóa **đã có người được giao**: lưu thay đổi tạo phiên bản mới (`version + 1`), gồm bản sao khóa, bài học, bài kiểm tra; các phiên bản chung `familyId`. Ghi danh và lượt làm cũ ở lại phiên bản cũ, kể cả số lượt làm và điểm đạt; giao mới và lộ trình dùng phiên bản mới nhất. Phiên bản cũ chỉ để xem. Khóa đang soạn hoặc chưa giao ai: sửa tại chỗ, không tăng phiên bản. Người đang học dở phiên bản cũ không được giao thêm phiên bản mới cho tới khi xong. | Kết quả luôn khớp đề đã làm; giảm số lượt làm không làm ai kẹt khóa. | Gom nhiều lần sửa vào một bản nháp phiên bản mới nếu khách cần duyệt nội dung trước. |
| Q16 | Lịch gửi khảo sát (R6, F1) | Định kỳ: ngày `dayOfMonth` (1–28) lúc 08:00 VN, mỗi tháng một kỳ `yyyy-MM`. Chỉ gửi **kỳ hiện tại**, khi `now ≥ giờ gửi` và **ngày** gửi ≥ ngày tạo lịch (tạo lịch đúng ngày thì gửi luôn trong ngày); không gửi bù kỳ trước. Kết thúc dự án: dự án `ended`, `endDate` ≥ ngày tạo lịch và `startDate` ≤ `endDate` (dự án chưa chạy ngày nào thì không hỏi), kỳ `END`. Người nhận = liên hệ `receiveSurvey` của KH dự án. Một lời mời cho mỗi (lịch, dự án, người liên hệ, kỳ). Hạn trả lời mặc định 14 ngày (3–30). | Giữ ý khách "mùng 1, mùng 5"; không spam khi bật lịch giữa tháng. | Đổi `dueSurveyPeriods`; dữ liệu cũ không ảnh hưởng. |
| Q17 | "Job" gửi khảo sát chạy lúc nào | Chạy **khi đọc** (giống `ensureDailyReports`): mọi trang `/khao-sat/**` gọi `runSurveySchedules` trước khi lấy dữ liệu; có nút "Chạy lịch gửi ngay" (quản trị). | Không có tiến trình nền trong demo. | API thật cần cron; hàm thuần dùng lại được. |
| Q18 | Hộp thư đi chứa token gốc? | Có: `OutboxMessage.linkPath = "/s/<token>"` mô phỏng hộp thư đã gửi; chỉ người có `survey.manage` xem được. Kho link vẫn chỉ lưu hash. | Không có email thật nên đây là cách duy nhất demo được luồng KH. | Khi có email thật: không lưu link trong hộp thư nữa. |
| Q19 | Câu cấp dự án "Không đạt" sinh việc cho mục tiêu nào (`action_item.site_id` bắt buộc) | Câu `perSite` → việc cho đúng mục tiêu đó. Câu cấp dự án → **một** việc gắn mục tiêu đầu tiên (theo mã) của dự án, `projectId` có giá trị, tiêu đề ghi "(toàn dự án)". "Không đạt" bắt buộc nêu vấn đề. Mỗi câu không đạt một việc; hạn 7 ngày. | ERD bắt buộc `site_id`; tránh nhân bản việc. | Nếu khách muốn việc theo từng mục tiêu: vòng lặp trong `submitPublicSurvey`. |
| Q20 | Giao việc khắc phục cho ai (R6 "giao xuống cấp dưới") | `pickDefaultAssignee`: tài khoản chỉ huy của mục tiêu → quản lý chi nhánh **của mục tiêu** → quản trị. Không dùng chi nhánh của khách hàng: quản lý chi nhánh khác không xem được mục tiêu nên không đóng được việc. Danh sách người nhận (`assigneeOptions`) theo cùng luật. | Người nhận luôn thấy và làm được việc của mình. | Đổi thứ tự trong một hàm. |
| Q21 | Link khảo sát đã trả lời | Mở lại hiện "Khảo sát đã được trả lời lúc …", **không** hiện câu trả lời. Hết hạn/thu hồi/sai → trang 404 chung. | NFR-5; người khác cầm link không xem được ý kiến. | — |
| Q22 | Chế độ tối ở `/s` | Luôn sáng như `/r` (spec 3.2 "Trang KH luôn sáng"). | Đồng bộ trang KH. | — |
| Q23 | Phạm vi màn Khách hàng | Danh sách + chi tiết (6 tab theo spec 6.4) + tạo KH + sửa thông tin pháp lý + thêm liên hệ + thêm mục tiêu (KH mới không có mục tiêu thì không lập được dự án) + bật/tắt nhận báo cáo/khảo sát. Không xóa KH. Nhật ký hoạt động chỉ người có `customer.write` xem được. Tab "Hợp đồng dịch vụ" là `EmptyState` "Hợp đồng dịch vụ sắp triển khai" (R9 đề xuất). | R9 chưa được yêu cầu. | — |
| Q24 | Route dự án | `/muc-tieu/du-an` (danh sách) và `/muc-tieu/du-an/[id]` (chi tiết): menu "Dự án & mục tiêu" sáng đúng mục; `/muc-tieu` thêm `LinkTabs` Mục tiêu · Dự án. Đoạn tĩnh `du-an` được Next ưu tiên hơn `[id]`. | Không thêm mục menu mới. | Đổi đường dẫn ở `LinkTabs` và link. |
| Q25 | Kết thúc dự án | "Kết thúc dự án" (quyền `customer.write`): `status=ended`, `endDate=hôm nay`, các dòng `project_site` đang mở nhận `toDate=hôm nay`, lịch tuần tra của dự án dừng từ ngày mai (ô tới hết hôm nay giữ làm bằng chứng). Mục tiêu không còn dự án hiện hành thì không thêm được lịch tuần tra (hành vi Đợt 1 sẵn có). Lời mời khảo sát cuối dự án sinh ở lần chạy lịch kế tiếp. | Đúng ERD (`end_date` + `status=ended` kích hoạt khảo sát). | — |
| Q26 | Tab "Định biên" (staffing, R8 đề xuất) | `EmptyState` "Định biên sắp triển khai". | R8 chưa được yêu cầu. | — |
| Q27 | Quyền mới | Xem bảng trong Task 1 Step 3. Tóm tắt: quản lý chi nhánh quản lý sự cố/việc/duyệt báo cáo tuần/KH-dự án/xem khảo sát; chỉ huy báo sự cố, cập nhật việc của mình, nộp báo cáo tuần, học; bảo vệ chỉ học; nhân sự quản lý đào tạo; cấu hình mẫu báo cáo tuần và khảo sát chỉ quản trị. | Bám ERD mục 12. | Sửa một bảng `ROLE_PERMISSIONS`. |
| Q28 | Phiên bản mẫu (báo cáo tuần, khảo sát) | Sửa mẫu **chưa dùng**: sửa tại chỗ. Mẫu **đã có báo cáo/lời mời**: tạo phiên bản mới (`version+1`, `active=true`), bản cũ `active=false`; báo cáo/lời mời cũ giữ `templateId` cũ. Nháp và báo cáo bị trả lại đã có nội dung cũng giữ mẫu của nó tới khi nộp; báo cáo chưa có nội dung dùng mẫu mới. | ERD "Có version"; câu trả lời cũ luôn hiển thị đúng câu hỏi, câu trả lời nháp không biến mất. | — |
| Q29 | Số liệu "Tổng hợp tuần" | Tính lúc mở form, **chốt** vào `report.summary` lúc nộp (như báo cáo ngày). Tuần trước ngày seed không có ô tuần tra (seed chỉ có 2 ngày, Ruling F-4) → hiện "Chưa có số liệu tuần tra". | Báo cáo đã nộp không đổi số khi dữ liệu sống đổi. | — |
| Q30 | Mã hiển thị | Sự cố `SC-` + phần số của id (`inc-12` → `SC-12`); việc `VX-0001` (đánh theo thứ tự tạo). | Dễ đọc qua điện thoại. | — |
| Q31 | Seed Đợt 2 có làm đổi dữ liệu Đợt 1? | `seedDot2` **không dùng RNG**, chạy sau seed Đợt 1, chỉ thêm bảng mới; không đổi trạng thái sự cố hay báo cáo ngày có sẵn. | Test Đợt 1 bám dữ liệu seed. | — |
| Q32 | Duyệt báo cáo tuần | Quản lý chọn "Duyệt" (ghi chú tùy chọn) hoặc "Trả lại" (ghi chú bắt buộc) → báo cáo về `draft`, `returnedAt`, hiện là **Trả lại** (không phải Quá hạn, không bị nhắc); chỉ huy sửa và nộp lại. Nộp trễ tính từ **lần nộp đầu tiên** (`firstSubmittedAt`), nên sửa theo yêu cầu không thành trễ. | Câu G1 (người duyệt) chưa trả lời; cần vòng sửa. | — |
| Q33 | Chỉ huy nộp báo cáo tuần ở web? | Không: nộp chỉ trên app (`/m/bao-cao-tuan`); web cho chỉ huy xem danh sách và chi tiết mục tiêu mình. | Spec 7: "App: … Báo cáo tuần của chỉ huy". | Thêm form web dùng lại `WeeklyForm`. |
| Q34 | Ai thấy "Khảo sát" | `survey.read`: quản trị, quản lý chi nhánh. Lần gửi theo phạm vi dự án; **kết quả theo mục tiêu và phản hồi theo phạm vi mục tiêu**: chi nhánh quản lý mục tiêu thấy được dù dự án thuộc chi nhánh khác, và chỉ thấy câu của mục tiêu mình cùng câu chung của dự án. Mẫu, lịch, hộp thư: chỉ `survey.manage` (quản trị). | Cấu hình là việc công ty; quản lý cần thấy kết quả để giao việc. | — |
| Q35 | Ai đóng được sự cố | Chỉ người có `action.manage` (quản lý chi nhánh, quản trị). Chỉ huy báo sự cố và cập nhật việc của mình. Sự cố nhẹ: quản lý hoàn thành luôn việc tự sinh rồi đóng sự cố. | Người báo không tự đóng vụ việc của mình (R6 "ém, giấu"). | Đổi một dòng `requirePerm` trong `resolveIncident`. |

---

### Task 1: Nền tảng (chạy một mình, trước mọi task khác)

**Model gợi ý:** Opus. **Cổng e2e:** 3141. **Worktree:** `.superpowers/wt/d2-1`, nhánh `feat/dot-2-t1`.

Đường dẫn trong mọi task tính từ `apps/web/`.

**Files:**
- Create: `src/lib/domain/{action-item,action-schema,weekly-report,weekly-schema,incident-schema,training-learn-schema,training-schema,survey-schema,customer-schema,dot2-form-schemas}.ts`
- Create: `src/lib/mock/seed-dot2.ts`, `src/lib/data/{action-items,outbox,training-results,todos}.ts`, `src/app/actions/action-items.ts`
- Create: `src/components/patterns/{business-status.ts,action-item-list.tsx,action-item-controls.tsx,link-tabs.tsx,outbox-preview.tsx}`, `src/components/mobile/todo-list.tsx`
- Create (trang tạm, sau đó thuộc T2/T3/T5/T6/T7): `src/app/(admin)/{su-co,bao-cao-tuan,dao-tao,khach-hang,khao-sat}/page.tsx`
- Modify: `src/lib/domain/{types,permissions,time,form-schemas}.ts`, `src/lib/mock/{store,seed,fixtures}.ts`, `src/lib/data/{scope,reports,employees,profiles,labor-book}.ts`, `src/components/shell/nav-config.ts`, `src/app/(admin)/[...dangXayDung]/page.tsx`, `src/app/m/(app)/page.tsx`
- Test: `tests/unit/{week,action-item-domain,action-items,seed-dot2,todos,permissions-dot2}.test.ts`, `tests/component/{action-item-list,link-tabs,todo-list}.test.tsx`; sửa `tests/unit/profiles.test.ts`

**Interfaces:**
- Consumes: `Ctx`, `recordAudit`, `requirePerm`, `assertSiteInScope`, `inScope`, `nextId`, `resetDb`, `StatusChip`, `FormDialog`, `SchemaForm` (đã có).
- Produces: toàn bộ kiểu, hàm và component ghi ở các bước dưới. Đây là hợp đồng cho Task 2–7; tên và chữ ký không đổi sau khi gộp.

- [ ] **Step 1: Viết test trượt cho tuần báo cáo và quyền**

`tests/unit/week.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { monthKey, weekStartOf } from "@/lib/domain/time";
import { lateDays, weekEnd, weekLabel, weeklyDueAt, weeklyOpensAt, weeklyState } from "@/lib/domain/weekly-report";

const at = (iso: string) => new Date(iso);

describe("tuần báo cáo (Q1, Q2)", () => {
  it("tuần bắt đầu thứ Hai, Chủ nhật thuộc tuần trước đó", () => {
    expect(weekStartOf("2026-12-10")).toBe("2026-12-07");
    expect(weekStartOf("2026-12-07")).toBe("2026-12-07");
    expect(weekStartOf("2026-12-13")).toBe("2026-12-07");
    expect(weekStartOf("2027-01-01")).toBe("2026-12-28");
    expect(weekEnd("2026-12-07")).toBe("2026-12-13");
    expect(monthKey("2026-12-10")).toBe("2026-12");
  });
  it("nhãn tuần ghi năm ở ngày cuối", () => {
    expect(weekLabel("2026-11-30")).toBe("30/11 – 06/12/2026");
  });
  it("mở nộp từ thứ Sáu 00:00, hạn 12:00 thứ Hai tuần sau", () => {
    expect(weeklyOpensAt("2026-12-07").getTime()).toBe(at("2026-12-11T00:00:00+07:00").getTime());
    expect(weeklyDueAt("2026-12-07").getTime()).toBe(at("2026-12-14T12:00:00+07:00").getTime());
  });
  it("trạng thái tính theo giờ và báo cáo", () => {
    const w = "2026-12-07";
    expect(weeklyState(null, w, at("2026-12-10T21:30:00+07:00"))).toBe("not_open");
    expect(weeklyState(null, w, at("2026-12-11T00:00:00+07:00"))).toBe("not_started");
    expect(weeklyState({ status: "draft" }, w, at("2026-12-12T08:00:00+07:00"))).toBe("draft");
    expect(weeklyState(null, w, at("2026-12-14T12:00:00+07:00"))).toBe("not_started");
    expect(weeklyState(null, w, at("2026-12-14T12:00:01+07:00"))).toBe("overdue");
    expect(weeklyState({ status: "draft" }, w, at("2026-12-15T08:00:00+07:00"))).toBe("overdue");
    expect(weeklyState({ status: "submitted" }, w, at("2026-12-20T08:00:00+07:00"))).toBe("submitted");
    expect(weeklyState({ status: "reviewed" }, w, at("2026-12-20T08:00:00+07:00"))).toBe("reviewed");
  });
  it("số ngày nộp trễ làm tròn lên, đúng hạn là 0", () => {
    expect(lateDays("2026-12-14T11:00:00+07:00", "2026-12-07")).toBe(0);
    expect(lateDays("2026-12-14T12:30:00+07:00", "2026-12-07")).toBe(1);
    expect(lateDays("2026-12-16T13:00:00+07:00", "2026-12-07")).toBe(3);
  });
});
```

`tests/unit/permissions-dot2.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { can, ROLE_PERMISSIONS, type Permission } from "@/lib/domain/permissions";
import { visibleNav } from "@/components/shell/nav-config";
import type { RoleCode } from "@/lib/domain/types";

const has = (role: RoleCode, perm: Permission) => can({ role }, perm);
const hrefs = (role: RoleCode) => visibleNav({ role }).flatMap((g) => g.items.map((i) => i.href));

describe("quyền Đợt 2 (Q27, Q34)", () => {
  it("chỉ quản trị có quyền cấu hình mẫu báo cáo tuần và khảo sát", () => {
    const only = (p: Permission) => (Object.keys(ROLE_PERMISSIONS) as RoleCode[]).filter((r) => has(r, p));
    expect(only("weekly_report.configure")).toEqual(["admin"]);
    expect(only("survey.manage")).toEqual(["admin"]);
    expect(only("training.manage")).toEqual(["admin", "hr"]);
    expect(only("weekly_report.submit")).toEqual(["admin", "site_commander"]);
    expect(only("action.manage")).toEqual(["admin", "branch_manager"]);
  });
  it("bảo vệ chỉ thêm quyền học; kế toán không đổi", () => {
    expect(ROLE_PERMISSIONS.guard).toEqual(["patrol.submit", "training.learn"]);
    expect(ROLE_PERMISSIONS.accountant).toEqual(["dashboard.read", "employee.read", "employee.read_sensitive"]);
  });
  it("menu theo vai trò", () => {
    expect(hrefs("site_commander")).toEqual(expect.arrayContaining(["/su-co", "/bao-cao-tuan", "/khach-hang"]));
    expect(hrefs("site_commander")).not.toContain("/khao-sat");
    expect(hrefs("site_commander")).not.toContain("/dao-tao");
    expect(hrefs("hr")).toContain("/dao-tao");
    expect(hrefs("hr")).not.toContain("/su-co");
    expect(hrefs("accountant")).not.toContain("/dao-tao");
    expect(hrefs("branch_manager")).toEqual(expect.arrayContaining(["/su-co", "/bao-cao-tuan", "/dao-tao", "/khach-hang", "/khao-sat"]));
  });
});
```

Chạy: `corepack pnpm test tests/unit/week.test.ts tests/unit/permissions-dot2.test.ts`. Kỳ vọng: FAIL vì chưa có `@/lib/domain/weekly-report` và quyền mới.

- [ ] **Step 2: Kiểu dữ liệu, thời gian, quyền, menu, kho**

Sửa theo diff dưới đây (neo theo nội dung, bỏ qua số dòng trong `@@`). Trong `types.ts`, khối "Đợt 2" nối vào cuối file.

`src/lib/domain/types.ts`:

```diff
@@ -35,2 +35,3 @@
 export interface LaborContract { id: ID; employeeId: ID; contractNo: string; laborType: "indefinite" | "definite" | "probation"; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; status: "active" | "expired" | "terminated" }
+/** Kết quả khóa học để hiển thị (hồ sơ, lý lịch, sổ lao động): suy ra từ CourseEnrollment qua courseResultsOf (Q14), không lưu riêng */
 export interface CourseResult { id: ID; employeeId: ID; courseCode: string; courseName: string; completedAt: ISODate | null; bestScore: number | null; passed: boolean }
@@ -60,5 +61,13 @@
 }
-export interface Incident { id: ID; siteId: ID; projectId: ID; submissionId: ID | null; reportedBy: ID; occurredAt: ISODateTime; severity: "low" | "medium" | "high"; incidentType: string; description: string; status: "open" | "in_progress" | "resolved" }
+export interface Incident { id: ID; siteId: ID; projectId: ID; submissionId: ID | null; reportedBy: ID; occurredAt: ISODateTime; severity: "low" | "medium" | "high"; incidentType: string; description: string; status: "open" | "in_progress" | "resolved";
+  /** Đợt 2 – báo từ web: tài khoản không gắn hồ sơ nhân viên thì reportedBy = "" và dùng reportedByUserId */
+  reportedByUserId?: ID; details?: IncidentDetails; resolvedAt?: ISODateTime; resolution?: string;
+}
+/** Nội dung biên bản sự cố (Mẫu 1.9). attachments chỉ là tên tệp (NFR-10 hoãn) */
+export interface IncidentDetails {
+  patrolPointId: ID | null; narrative: string; personsInvolved: string; witnesses: string; damage: string;
+  actionsTaken: string; authoritiesNotified: string; attachments: string[];
+}
 export interface DailyReport { id: ID; siteId: ID; projectId: ID; reportDate: ISODate; status: "draft" | "approved" | "sent"; approvedBy: ID | null; approvedAt: ISODateTime | null; commanderNote: string | null }
-export interface AccessLink { id: ID; tokenHash: string; purpose: "daily_report"; customerContactId: ID; projectId: ID; siteId: ID; reportDate: ISODate; expiresAt: ISODateTime; revokedAt: ISODateTime | null }
+export interface AccessLink { id: ID; tokenHash: string; purpose: "daily_report" | "survey"; customerContactId: ID; projectId: ID; siteId: ID | null; reportDate: ISODate | null; expiresAt: ISODateTime; revokedAt: ISODateTime | null }
 export interface AppUser { id: ID; username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null }
@@ -66 +75,78 @@
 export interface ProfileExport { id: ID; exportedBy: ID; customerId: ID; projectId: ID | null; employeeIds: ID[]; hiddenGroups: string[]; exportedAt: ISODateTime }
+
+// ===== Đợt 2: việc cần xử lý (dùng chung cho sự cố, báo cáo tuần, khảo sát) =====
+export type ActionSource = "incident" | "weekly_report" | "survey" | "manual";
+export type ActionStatus = "open" | "in_progress" | "done" | "cancelled";
+export interface ActionItem {
+  id: ID; code: string; sourceType: ActionSource; incidentId: ID | null; weeklyReportId: ID | null; surveyAnswerId: ID | null;
+  siteId: ID; projectId: ID | null; title: string; description: string; assigneeUserId: ID; createdBy: ID | null;
+  createdAt: ISODateTime; dueDate: ISODate; status: ActionStatus; startedAt: ISODateTime | null; closedAt: ISODateTime | null;
+  closedBy: ID | null; resolution: string | null; carriedFromId: ID | null;
+}
+
+// ===== Đợt 2: báo cáo tuần =====
+export type WeeklyItemType = "checkbox" | "text" | "number" | "rating";
+export interface WeeklyTemplateItem { id: ID; seq: number; itemType: WeeklyItemType; content: string; required: boolean }
+export interface WeeklyReportTemplate { id: ID; name: string; version: number; active: boolean; items: WeeklyTemplateItem[]; createdAt: ISODateTime }
+export type WeeklyReportStatus = "draft" | "submitted" | "reviewed";
+/** value: checkbox → "ok" | "not_ok"; number/rating → chuỗi số; text → nội dung. "" = chưa trả lời */
+export interface WeeklyAnswer { itemId: ID; value: string; note: string }
+export interface WeeklyBacklogEntry { actionItemId: ID; decision: "done" | "carry"; note: string }
+/** Việc mới chỉ huy ghi trong báo cáo; lúc nộp mới thành ActionItem nguồn weekly_report */
+export interface WeeklyNewItem { title: string; dueDate: ISODate }
+export interface WeeklySummary { compliancePct: number | null; slotTotal: number; missed: number; unsafe: number; incidents: number; actionsOpened: number; actionsClosed: number }
+export interface WeeklyReport {
+  id: ID; siteId: ID; projectId: ID; templateId: ID; commanderId: ID; weekStart: ISODate; status: WeeklyReportStatus;
+  answers: WeeklyAnswer[]; backlog: WeeklyBacklogEntry[]; newItems: WeeklyNewItem[]; recommendation: string; summary: WeeklySummary | null;
+  submittedAt: ISODateTime | null; submittedBy: ID | null; reviewedAt: ISODateTime | null; reviewedBy: ID | null;
+  reviewNote: string | null; returnedAt: ISODateTime | null;
+}
+
+// ===== Đợt 2: đào tạo =====
+export type TrainingTarget = "new_hire" | "periodic" | "commander";
+export interface TrainingPath { id: ID; name: string; description: string; target: TrainingTarget; active: boolean; courses: { courseId: ID; seq: number; required: boolean }[] }
+export type CourseCategory = "company" | "culture" | "discipline" | "professional";
+export type CourseStatus = "draft" | "published" | "archived";
+export interface TrainingCourse { id: ID; code: string; name: string; category: CourseCategory; description: string; version: number; status: CourseStatus }
+export type LessonType = "text" | "pdf" | "video" | "image";
+export interface LessonFile { name: string; sizeKb: number; durationSec?: number }
+export interface Lesson { id: ID; courseId: ID; seq: number; title: string; contentType: LessonType; body: string | null; file: LessonFile | null; imageUrl: string | null; minReadSeconds: number }
+export type QuizType = "test" | "checklist";
+export type QuestionType = "single" | "multi" | "true_false" | "checklist";
+export interface QuizOption { id: ID; seq: number; content: string; isCorrect: boolean }
+export interface QuizQuestion { id: ID; seq: number; questionType: QuestionType; content: string; points: number; options: QuizOption[] }
+export interface Quiz { id: ID; courseId: ID; title: string; quizType: QuizType; passScore: number; maxAttempts: number; timeLimitMin: number | null; shuffleQuestions: boolean; questions: QuizQuestion[] }
+export type EnrollmentStatus = "assigned" | "in_progress" | "passed" | "failed";
+export interface CourseEnrollment {
+  id: ID; employeeId: ID; courseId: ID; pathId: ID | null; source: "app" | "offline"; assignedAt: ISODateTime; assignedBy: ID | null;
+  dueDate: ISODate | null; completedAt: ISODate | null; bestScore: number | null; passed: boolean; status: EnrollmentStatus;
+}
+export interface LessonProgress { enrollmentId: ID; lessonId: ID; openedAt: ISODateTime; completedAt: ISODateTime | null }
+export interface QuizAnswer { questionId: ID; selectedOptionIds: ID[]; isCorrect: boolean; pointsAwarded: number }
+export interface QuizAttempt {
+  id: ID; enrollmentId: ID; quizId: ID; attemptNo: number; questionOrder: ID[]; startedAt: ISODateTime;
+  submittedAt: ISODateTime | null; score: number | null; passed: boolean | null; late: boolean; answers: QuizAnswer[];
+}
+
+// ===== Đợt 2: khảo sát =====
+export type SurveyQuestionType = "pass_fail" | "rating" | "text";
+export interface SurveyQuestion { id: ID; seq: number; questionType: SurveyQuestionType; content: string; perSite: boolean; required: boolean }
+export interface SurveyTemplate { id: ID; name: string; version: number; active: boolean; questions: SurveyQuestion[]; createdAt: ISODateTime }
+export type SurveyTrigger = "periodic" | "project_end";
+export type SurveyScope = "all" | "customer" | "project";
+export interface SurveySchedule {
+  id: ID; name: string; templateId: ID; triggerType: SurveyTrigger; dayOfMonth: number | null; scope: SurveyScope;
+  customerId: ID | null; projectId: ID | null; responseDays: number; active: boolean; createdAt: ISODateTime; createdBy: ID | null;
+}
+export interface SurveyInvitation {
+  id: ID; scheduleId: ID; templateId: ID; projectId: ID; customerContactId: ID; accessLinkId: ID; periodLabel: string;
+  sentAt: ISODateTime; expiresAt: ISODateTime; status: "sent" | "answered" | "revoked";
+}
+export interface SurveyAnswer { id: ID; responseId: ID; questionId: ID; siteId: ID | null; pass: boolean | null; rating: number | null; comment: string }
+export interface SurveyResponse { id: ID; invitationId: ID; submittedAt: ISODateTime; overallPass: boolean; generalComment: string; answers: SurveyAnswer[] }
+
+// ===== Đợt 2: hộp thư đi giả (không gửi email thật) =====
+export interface OutboxMessage {
+  id: ID; kind: "survey_invitation" | "weekly_report_reminder"; toName: string; toAddress: string; subject: string; body: string;
+  linkPath: string | null; createdAt: ISODateTime; relatedType: "survey_invitation" | "weekly_report"; relatedId: ID;
+}
```

`src/lib/domain/time.ts`:

```diff
@@ -55 +55,11 @@
 }
+
+/** Thứ Hai của tuần chứa `date` (tuần = thứ Hai → Chủ nhật) */
+export function weekStartOf(date: ISODate): ISODate {
+  return addDays(date, -((vnDayOfWeek(date) + 6) % 7));
+}
+
+/** "yyyy-MM" */
+export function monthKey(date: ISODate): string {
+  return date.slice(0, 7);
+}
```

`src/lib/domain/permissions.ts`:

```diff
@@ -4,3 +4,6 @@
   | "dashboard.read" | "employee.read" | "employee.write" | "employee.read_sensitive" | "profile.export" | "labor_book.read"
-  | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin";
+  | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin"
+  | "incident.read" | "incident.write" | "action.read" | "action.manage" | "action.update"
+  | "weekly_report.read" | "weekly_report.submit" | "weekly_report.review" | "weekly_report.configure"
+  | "training.read" | "training.manage" | "training.learn" | "customer.write" | "survey.read" | "survey.manage";
 
@@ -9,2 +12,5 @@
   "site.read", "patrol.read", "patrol.configure", "patrol.submit", "report.read", "report.approve", "system.admin",
+  "incident.read", "incident.write", "action.read", "action.manage", "action.update",
+  "weekly_report.read", "weekly_report.submit", "weekly_report.review", "weekly_report.configure",
+  "training.read", "training.manage", "training.learn", "customer.write", "survey.read", "survey.manage",
 ];
@@ -18,7 +24,9 @@
   admin: ALL,
-  branch_manager: ["dashboard.read", "employee.read", "employee.write", "profile.export", "labor_book.read", "site.read", "patrol.read", "patrol.configure", "report.read", "report.approve"],
-  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read"],
+  branch_manager: ["dashboard.read", "employee.read", "employee.write", "profile.export", "labor_book.read", "site.read", "patrol.read", "patrol.configure", "report.read", "report.approve",
+    "incident.read", "incident.write", "action.read", "action.manage", "weekly_report.read", "weekly_report.review", "training.read", "customer.write", "survey.read"],
+  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read", "training.read", "training.manage"],
   accountant: ["dashboard.read", "employee.read", "employee.read_sensitive"],
-  site_commander: ["dashboard.read", "employee.read", "site.read", "patrol.read", "patrol.submit", "report.read"],
-  guard: ["patrol.submit"],
+  site_commander: ["dashboard.read", "employee.read", "site.read", "patrol.read", "patrol.submit", "report.read",
+    "incident.read", "incident.write", "action.read", "action.update", "weekly_report.read", "weekly_report.submit", "training.learn"],
+  guard: ["patrol.submit", "training.learn"],
 };
```

`src/lib/mock/fixtures.ts`:

```diff
@@ -8,2 +8,12 @@
 } as const;
-export const DEMO_TOKENS = { s1Yesterday: "demo-s1-hom-qua-7f3a9c2e5b1d4a6f", s3Revoked: "demo-s3-thu-hoi-2c8e4f1a9b7d3e5c", s2Expired: "demo-s2-het-han-9d1b3f7a5c2e8a4b" } as const;
+export const DEMO_TOKENS = { s1Yesterday: "demo-s1-hom-qua-7f3a9c2e5b1d4a6f", s3Revoked: "demo-s3-thu-hoi-2c8e4f1a9b7d3e5c", s2Expired: "demo-s2-het-han-9d1b3f7a5c2e8a4b",
+  surveyOpen: "demo-ks-dang-mo-4b7e1c9a2f6d8e3b", surveyAnswered: "demo-ks-da-tra-loi-8c2a5e7f1b3d9a6c" } as const;
+/** Mã cố định của dữ liệu Đợt 2 (seed-dot2.ts) */
+export const DOT2 = {
+  courses: { vh01: "tc-vh01", kl01: "tc-kl01", nv01: "tc-nv01", pc01: "tc-pc01", ch01: "tc-ch01" },
+  paths: { newHire: "lt-01", periodic: "lt-02" },
+  weeklyTemplate: "wt-01",
+  surveyTemplate: "st-01",
+  schedules: { monthly: "ss-01", projectEnd: "ss-02" },
+  enrollmentPc01: "en-pc01-gs1",
+} as const;
```

`src/lib/mock/store.ts`:

```diff
@@ -2,5 +2,6 @@
 import type {
-  AccessLink, AppUser, AuditEntry, Branch, ChecklistTemplate, ConductRecord, CourseResult, Customer, CustomerContact, DailyReport,
-  Employee, EmployeeContact, EmployeeDocument, ISODate, Incident, LaborContract, PatrolPoint, PatrolSchedule, PatrolSlot,
-  PatrolSubmission, ProfileExport, Project, ProjectSite, Qualification, Site, SiteAssignment,
+  AccessLink, ActionItem, AppUser, AuditEntry, Branch, ChecklistTemplate, ConductRecord, CourseEnrollment, Customer, CustomerContact, DailyReport,
+  Employee, EmployeeContact, EmployeeDocument, ISODate, Incident, LaborContract, Lesson, LessonProgress, OutboxMessage, PatrolPoint, PatrolSchedule, PatrolSlot,
+  PatrolSubmission, ProfileExport, Project, ProjectSite, Qualification, Quiz, QuizAttempt, Site, SiteAssignment,
+  SurveyInvitation, SurveyResponse, SurveySchedule, SurveyTemplate, TrainingCourse, TrainingPath, WeeklyReport, WeeklyReportTemplate,
 } from "@/lib/domain/types";
@@ -13,3 +14,3 @@
   employees: Employee[]; employeeContacts: EmployeeContact[]; qualifications: Qualification[]; documents: EmployeeDocument[];
-  assignments: SiteAssignment[]; conduct: ConductRecord[]; laborContracts: LaborContract[]; courseResults: CourseResult[];
+  assignments: SiteAssignment[]; conduct: ConductRecord[]; laborContracts: LaborContract[];
   users: AppUser[]; patrolPoints: PatrolPoint[]; checklists: ChecklistTemplate[]; schedules: PatrolSchedule[];
@@ -19,2 +20,8 @@
   reportSnapshots: Record<string, DailyReportData>;
+  // Đợt 2
+  actionItems: ActionItem[]; weeklyTemplates: WeeklyReportTemplate[]; weeklyReports: WeeklyReport[];
+  trainingPaths: TrainingPath[]; trainingCourses: TrainingCourse[]; lessons: Lesson[]; quizzes: Quiz[];
+  enrollments: CourseEnrollment[]; lessonProgress: LessonProgress[]; quizAttempts: QuizAttempt[];
+  surveyTemplates: SurveyTemplate[]; surveySchedules: SurveySchedule[]; surveyInvitations: SurveyInvitation[]; surveyResponses: SurveyResponse[];
+  outbox: OutboxMessage[];
 }
```

`src/components/shell/nav-config.ts`:

```diff
@@ -14,5 +14,5 @@
     { title: "Giám sát tuần tra", href: "/tuan-tra", icon: Footprints, permission: "patrol.read", batch: 1 },
-    { title: "Sự cố & việc cần xử lý", href: "/su-co", icon: Siren, permission: "patrol.read", batch: 2 },
+    { title: "Sự cố & việc cần xử lý", href: "/su-co", icon: Siren, permission: "incident.read", batch: 2 },
     { title: "Báo cáo ngày", href: "/bao-cao-ngay", icon: FileText, permission: "report.read", batch: 1 },
-    { title: "Báo cáo tuần", href: "/bao-cao-tuan", icon: ClipboardList, permission: "report.read", batch: 2 },
+    { title: "Báo cáo tuần", href: "/bao-cao-tuan", icon: ClipboardList, permission: "weekly_report.read", batch: 2 },
   ] },
@@ -22,3 +22,3 @@
     { title: "Sổ quản lý lao động", href: "/nhan-su/so-quan-ly-lao-dong", icon: BookUser, permission: "labor_book.read", batch: 1 },
-    { title: "Đào tạo", href: "/dao-tao", icon: GraduationCap, permission: "employee.read", batch: 2 },
+    { title: "Đào tạo", href: "/dao-tao", icon: GraduationCap, permission: "training.read", batch: 2 },
   ] },
@@ -32,3 +32,3 @@
     { title: "Dự án & mục tiêu", href: "/muc-tieu", icon: MapPin, permission: "site.read", batch: 1 },
-    { title: "Khảo sát", href: "/khao-sat", icon: MessageSquareHeart, permission: "report.read", batch: 2 },
+    { title: "Khảo sát", href: "/khao-sat", icon: MessageSquareHeart, permission: "survey.read", batch: 2 },
     { title: "Hợp đồng", href: "/hop-dong", icon: FileSignature, permission: "employee.read_sensitive", proposed: true, batch: 3 },
```

`src/app/(admin)/[...dangXayDung]/page.tsx`:

```diff
@@ -10,3 +10,3 @@
   const item = findNav(`/${dangXayDung.join("/")}`);
-  if (!item || item.batch === 1) notFound();
+  if (!item || item.batch < 3) notFound();
   const user = await requireUser();
```

`src/lib/domain/weekly-report.ts`:

```ts
import { formatDate } from "./format";
import { addDays, vnDateTime } from "./time";
import type { ISODate, ISODateTime, WeeklyReport } from "./types";

/** Hạn nộp: giờ này của thứ Hai tuần sau (Q1) */
export const WEEKLY_DUE_HOUR = "12:00";

export type WeeklyState = "not_open" | "not_started" | "draft" | "overdue" | "submitted" | "reviewed";

/** Chủ nhật của tuần */
export function weekEnd(weekStart: ISODate): ISODate {
  return addDays(weekStart, 6);
}

export function weeklyDueAt(weekStart: ISODate): Date {
  return vnDateTime(addDays(weekStart, 7), WEEKLY_DUE_HOUR);
}

/** Mở nộp từ 00:00 thứ Sáu của tuần */
export function weeklyOpensAt(weekStart: ISODate): Date {
  return vnDateTime(addDays(weekStart, 4), "00:00");
}

/** "Quá hạn" được tính, không lưu (Q2) */
export function weeklyState(report: Pick<WeeklyReport, "status"> | null, weekStart: ISODate, now: Date): WeeklyState {
  if (report?.status === "reviewed" || report?.status === "submitted") return report.status;
  if (now.getTime() > weeklyDueAt(weekStart).getTime()) return "overdue";
  if (report) return "draft";
  return now.getTime() < weeklyOpensAt(weekStart).getTime() ? "not_open" : "not_started";
}

/** Số ngày nộp trễ (làm tròn lên); nộp đúng hạn = 0 */
export function lateDays(submittedAt: ISODateTime, weekStart: ISODate): number {
  const ms = Date.parse(submittedAt) - weeklyDueAt(weekStart).getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}

/** "30/11 – 06/12/2026" */
export function weekLabel(weekStart: ISODate): string {
  return `${formatDate(weekStart).slice(0, 5)} – ${formatDate(weekEnd(weekStart))}`;
}
```

Chạy: `corepack pnpm test tests/unit/week.test.ts tests/unit/permissions-dot2.test.ts`. Kỳ vọng: PASS. (`typecheck` còn lỗi tới hết Step 6 vì `seed.ts` và lớp `data` chưa theo kho mới.)

- [ ] **Step 3: Logic việc cần xử lý (test trước, rồi cài đặt)**

`tests/unit/action-item-domain.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { actionCode, allowedTransitions, carriedWeeks, isOverdue, pickDefaultAssignee } from "@/lib/domain/action-item";
import { actionStatusSchema } from "@/lib/domain/action-schema";
import type { AppUser, WeeklyReport } from "@/lib/domain/types";

const user = (id: string, role: AppUser["role"], scope: AppUser["scope"]): AppUser => ({ id, username: id, displayName: id, role, scope, employeeId: null });
const ADMIN = user("admin", "admin", { type: "company" });
const HN = user("hn", "branch_manager", { type: "branch", branchId: "b-hn" });
const CH1 = user("ch1", "site_commander", { type: "site", siteId: "s-01" });

describe("việc cần xử lý", () => {
  it("quá hạn khi còn mở và hạn trước hôm nay", () => {
    expect(isOverdue({ status: "open", dueDate: "2026-12-09" }, "2026-12-10")).toBe(true);
    expect(isOverdue({ status: "in_progress", dueDate: "2026-12-10" }, "2026-12-10")).toBe(false);
    expect(isOverdue({ status: "done", dueDate: "2026-12-01" }, "2026-12-10")).toBe(false);
  });
  it("người được giao chỉ đi tới; quản lý hủy và mở lại được (Q4)", () => {
    expect(allowedTransitions("open", "update")).toEqual(["in_progress", "done"]);
    expect(allowedTransitions("in_progress", "update")).toEqual(["done"]);
    expect(allowedTransitions("done", "update")).toEqual([]);
    expect(allowedTransitions("open", "manage")).toEqual(["in_progress", "done", "cancelled"]);
    expect(allowedTransitions("in_progress", "manage")).toEqual(["open", "done", "cancelled"]);
    expect(allowedTransitions("cancelled", "manage")).toEqual(["open"]);
  });
  it("mã việc có 4 chữ số", () => {
    expect(actionCode(7)).toBe("VX-0007");
    expect(actionCode(12345)).toBe("VX-12345");
  });
  it("số tuần tồn chỉ đếm báo cáo đã nộp có chuyển việc đó", () => {
    const r = (status: WeeklyReport["status"], decision: "done" | "carry") => ({ status, backlog: [{ actionItemId: "a", decision, note: "" }] });
    expect(carriedWeeks("a", [r("submitted", "carry"), r("reviewed", "carry"), r("draft", "carry"), r("submitted", "done")])).toBe(2);
    expect(carriedWeeks("b", [r("submitted", "carry")])).toBe(0);
  });
  it("chọn người nhận: chỉ huy → quản lý chi nhánh mục tiêu → quản lý chi nhánh KH → quản trị (Q20)", () => {
    const users = [ADMIN, HN, CH1];
    expect(pickDefaultAssignee({ users, siteId: "s-01", siteBranchId: "b-hn", customerBranchId: "b-hn" })).toBe("ch1");
    expect(pickDefaultAssignee({ users, siteId: "s-03", siteBranchId: "b-hn", customerBranchId: "b-hn" })).toBe("hn");
    expect(pickDefaultAssignee({ users, siteId: "s-04", siteBranchId: "b-hcm", customerBranchId: "b-hn" })).toBe("hn");
    expect(pickDefaultAssignee({ users, siteId: "s-05", siteBranchId: "b-hcm", customerBranchId: "b-hcm" })).toBe("admin");
  });
  it("đóng việc bắt buộc kết quả ≥ 5 ký tự, hủy bắt buộc lý do", () => {
    expect(actionStatusSchema.safeParse({ status: "done", resolution: "ok" }).success).toBe(false);
    expect(actionStatusSchema.safeParse({ status: "done", resolution: "Đã thay bóng" }).success).toBe(true);
    expect(actionStatusSchema.safeParse({ status: "cancelled", resolution: " " }).success).toBe(false);
    expect(actionStatusSchema.safeParse({ status: "in_progress", resolution: "" }).success).toBe(true);
  });
});
```

Chạy `corepack pnpm test tests/unit/action-item-domain.test.ts` → FAIL (chưa có module). Viết:

`src/lib/domain/action-item.ts`:

```ts
import type { ActionItem, ActionSource, ActionStatus, AppUser, ID, ISODate, WeeklyReport } from "./types";

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = { open: "Mở", in_progress: "Đang xử lý", done: "Xong", cancelled: "Đã hủy" };
export const ACTION_SOURCE_LABEL: Record<ActionSource, string> = { incident: "Sự cố", weekly_report: "Báo cáo tuần", survey: "Khảo sát", manual: "Giao trực tiếp" };

export function isActive(item: Pick<ActionItem, "status">): boolean {
  return item.status === "open" || item.status === "in_progress";
}

export function isOverdue(item: Pick<ActionItem, "status" | "dueDate">, today: ISODate): boolean {
  return isActive(item) && item.dueDate < today;
}

export type ActionRight = "manage" | "update";
const TRANSITIONS: Record<ActionRight, Record<ActionStatus, ActionStatus[]>> = {
  manage: { open: ["in_progress", "done", "cancelled"], in_progress: ["open", "done", "cancelled"], done: ["open"], cancelled: ["open"] },
  update: { open: ["in_progress", "done"], in_progress: ["done"], done: [], cancelled: [] },
};
export function allowedTransitions(from: ActionStatus, right: ActionRight): ActionStatus[] {
  return TRANSITIONS[right][from];
}

export function actionCode(n: number): string {
  return `VX-${String(n).padStart(4, "0")}`;
}

/** Số tuần việc này đã bị chuyển: số báo cáo đã nộp có quyết định "carry" cho việc (Q3) */
export function carriedWeeks(itemId: ID, reports: Pick<WeeklyReport, "status" | "backlog">[]): number {
  return reports.filter((r) => r.status !== "draft" && r.backlog.some((b) => b.actionItemId === itemId && b.decision === "carry")).length;
}

/** Người nhận mặc định (Q20). Luôn trả về một tài khoản (quản trị là chốt cuối). */
export function pickDefaultAssignee(input: { users: AppUser[]; siteId: ID; siteBranchId: ID; customerBranchId: ID }): ID {
  const { users } = input;
  const managerOf = (branchId: ID) => users.find((u) => u.role === "branch_manager" && u.scope.type === "branch" && u.scope.branchId === branchId);
  const found = users.find((u) => u.role === "site_commander" && u.scope.type === "site" && u.scope.siteId === input.siteId)
    ?? managerOf(input.siteBranchId) ?? managerOf(input.customerBranchId) ?? users.find((u) => u.role === "admin");
  if (!found) throw new Error("Không có tài khoản nhận việc");
  return found.id;
}
```

`src/lib/domain/action-schema.ts`:

```ts
import { z } from "zod";
import { isRealDate } from "./time";

export const requiredDate = (message: string) => z.string().min(1, message).refine(isRealDate, "Ngày không hợp lệ");

export const actionItemSchema = z.object({
  title: z.string().trim().min(5, "Ghi nội dung việc (ít nhất 5 ký tự)").max(150, "Nội dung việc tối đa 150 ký tự"),
  description: z.string().trim().max(1000, "Mô tả tối đa 1000 ký tự"),
  assigneeUserId: z.string().min(1, "Chọn người xử lý"),
  dueDate: requiredDate("Chọn hạn xử lý"),
});
export const manualActionItemSchema = actionItemSchema.extend({ siteId: z.string().min(1, "Chọn mục tiêu") });

export const actionStatusSchema = z.object({
  status: z.enum(["open", "in_progress", "done", "cancelled"], { error: "Chọn trạng thái" }),
  resolution: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"),
}).superRefine((v, ctx) => {
  if (v.status === "done" && v.resolution.length < 5) ctx.addIssue({ code: "custom", path: ["resolution"], message: "Ghi kết quả xử lý (ít nhất 5 ký tự)" });
  if (v.status === "cancelled" && v.resolution.length === 0) ctx.addIssue({ code: "custom", path: ["resolution"], message: "Ghi lý do hủy việc" });
});
export const reassignSchema = z.object({ assigneeUserId: z.string().min(1, "Chọn người xử lý"), dueDate: requiredDate("Chọn hạn xử lý") });

/** Form trong hộp thoại Hoàn thành / Hủy việc chỉ có ô resolution; trạng thái do nút quyết định */
export const actionDoneSchema = z.object({ resolution: z.string().trim().min(5, "Ghi kết quả xử lý (ít nhất 5 ký tự)").max(1000, "Nội dung tối đa 1000 ký tự") });
export const actionCancelSchema = z.object({ resolution: z.string().trim().min(1, "Ghi lý do hủy việc").max(1000, "Nội dung tối đa 1000 ký tự") });

export const ACTION_FORM_SCHEMAS = {
  actionItem: actionItemSchema, manualActionItem: manualActionItemSchema, actionDone: actionDoneSchema, actionCancel: actionCancelSchema, reassign: reassignSchema,
} as const;
```

Chạy lại → PASS (6 test).

- [ ] **Step 4: Schema zod của các module (chốt hợp đồng form)**

Các schema này chỉ kiểm hình dạng và luật trong một form; luật cần dữ liệu (phạm vi, thời điểm) nằm ở lớp `data` của từng task. Không cần test riêng ở bước này: mỗi task module test schema của mình qua hàm `data`.

`src/lib/domain/incident-schema.ts`:

```ts
import { z } from "zod";
import { requiredDate } from "./action-schema";

export const MAX_ATTACHMENTS = 5;
const optionalText = (max: number) => z.string().trim().max(max, `Nội dung tối đa ${max} ký tự`);

export const incidentReportSchema = z.object({
  siteId: z.string().min(1, "Chọn mục tiêu"),
  patrolPointId: z.string(), // "" = không thuộc điểm tuần tra nào
  incidentType: z.string().min(1, "Chọn loại sự cố"),
  severity: z.enum(["low", "medium", "high"], { error: "Chọn mức độ" }),
  occurredDate: requiredDate("Chọn ngày xảy ra"),
  occurredTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ xảy ra dạng giờ:phút, ví dụ 21:15"),
  narrative: z.string().trim().min(10, "Mô tả diễn biến (ít nhất 10 ký tự)").max(4000, "Diễn biến tối đa 4000 ký tự"),
  personsInvolved: optionalText(1000),
  witnesses: optionalText(1000),
  damage: optionalText(1000),
  actionsTaken: optionalText(2000),
  authoritiesNotified: optionalText(500),
  attachments: z.array(z.string().trim().min(1).max(200)).max(MAX_ATTACHMENTS, `Đính kèm tối đa ${MAX_ATTACHMENTS} tệp`),
});
export type IncidentReportInput = z.infer<typeof incidentReportSchema>;

export const resolveIncidentSchema = z.object({ resolution: z.string().trim().min(5, "Ghi kết quả xử lý sự cố (ít nhất 5 ký tự)").max(2000, "Nội dung tối đa 2000 ký tự") });

export const INCIDENT_FORM_SCHEMAS = { incidentReport: incidentReportSchema, resolveIncident: resolveIncidentSchema } as const;
```

`src/lib/domain/weekly-schema.ts`:

```ts
import { z } from "zod";
import { requiredDate } from "./action-schema";
import type { ID, WeeklyTemplateItem } from "./types";

const answer = z.object({ value: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"), note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự") });
const base = {
  answers: z.record(z.string(), answer),
  backlog: z.array(z.object({ actionItemId: z.string().min(1), decision: z.enum(["", "done", "carry"], { error: "Chọn cách xử lý" }), note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự") })),
  newItems: z.array(z.object({ title: z.string().trim().min(5, "Ghi nội dung việc (ít nhất 5 ký tự)").max(150, "Nội dung việc tối đa 150 ký tự"), dueDate: requiredDate("Chọn hạn xử lý") })).max(10, "Tối đa 10 việc mới mỗi tuần"),
  recommendation: z.string().trim().max(2000, "Đề xuất tối đa 2000 ký tự"),
};

/** Lưu nháp: chỉ kiểm hình dạng và độ dài, việc mới chưa ghi xong vẫn lưu được */
export const weeklyDraftSchema = z.object({ ...base, newItems: z.array(z.object({ title: z.string().trim().max(150, "Nội dung việc tối đa 150 ký tự"), dueDate: z.string() })).max(10, "Tối đa 10 việc mới mỗi tuần") });
export type WeeklyFormInput = z.infer<typeof weeklyDraftSchema>;

/** Nộp: kiểm theo từng mục của mẫu đang dùng và mọi việc tồn đọng */
export function weeklySubmitSchema(items: WeeklyTemplateItem[], backlogIds: ID[]) {
  return z.object(base).superRefine((v, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    for (const it of items) {
      const a = v.answers[it.id] ?? { value: "", note: "" };
      if (a.value === "") {
        if (it.required) issue(["answers", it.id, "value"], it.itemType === "text" ? "Nhập nội dung" : it.itemType === "number" ? "Nhập số" : "Chọn một mức");
        continue;
      }
      if (it.itemType === "checkbox" && a.value !== "ok" && a.value !== "not_ok") issue(["answers", it.id, "value"], "Chọn Đạt hoặc Không đạt");
      if (it.itemType === "checkbox" && a.value === "not_ok" && a.note.length < 5) issue(["answers", it.id, "note"], "Ghi rõ chỗ chưa đạt (ít nhất 5 ký tự)");
      if (it.itemType === "number" && !/^\d{1,6}$/.test(a.value)) issue(["answers", it.id, "value"], "Nhập số nguyên từ 0");
      if (it.itemType === "rating" && !/^[1-5]$/.test(a.value)) issue(["answers", it.id, "value"], "Chọn mức từ 1 đến 5");
    }
    const at = new Map(v.backlog.map((b, i) => [b.actionItemId, i]));
    backlogIds.forEach((id, i) => {
      const k = at.get(id);
      const b = k === undefined ? undefined : v.backlog[k];
      if (!b || b.decision === "") issue(["backlog", k ?? i, "decision"], "Chọn Đã xử lý xong hoặc Chuyển tuần sau");
      else if (b.note.length < 5) issue(["backlog", k!, "note"], b.decision === "done" ? "Ghi kết quả xử lý (ít nhất 5 ký tự)" : "Ghi lý do chuyển tuần (ít nhất 5 ký tự)");
    });
  });
}

export const weeklyReviewSchema = z.object({
  decision: z.enum(["approve", "return"], { error: "Chọn Duyệt hoặc Trả lại" }),
  note: z.string().trim().max(1000, "Nhận xét tối đa 1000 ký tự"),
}).superRefine((v, ctx) => {
  if (v.decision === "return" && v.note.length < 5) ctx.addIssue({ code: "custom", path: ["note"], message: "Ghi rõ chỗ cần sửa (ít nhất 5 ký tự)" });
});

export const weeklyTemplateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên mẫu").max(120, "Tên mẫu tối đa 120 ký tự"),
  items: z.array(z.object({
    itemType: z.enum(["checkbox", "text", "number", "rating"], { error: "Chọn kiểu trả lời" }),
    content: z.string().trim().min(3, "Nhập nội dung mục").max(300, "Nội dung tối đa 300 ký tự"),
    required: z.boolean(),
  })).min(1, "Mẫu cần ít nhất 1 mục").max(30, "Mẫu tối đa 30 mục"),
});

export const WEEKLY_FORM_SCHEMAS = { weeklyReview: weeklyReviewSchema } as const;
```

`src/lib/domain/training-learn-schema.ts`:

```ts
import { z } from "zod";

/** Bài làm gửi lên: câu hỏi → các phương án đã chọn. Câu bỏ trống là mảng rỗng. */
export const submitAttemptSchema = z.object({ answers: z.record(z.string(), z.array(z.string()).max(20)) });
export type AttemptAnswers = z.infer<typeof submitAttemptSchema>["answers"];
```

`src/lib/domain/training-schema.ts`:

```ts
import { z } from "zod";
import { requiredDate } from "./action-schema";

const int = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);

export const trainingPathSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên lộ trình").max(120, "Tên lộ trình tối đa 120 ký tự"),
  description: z.string().trim().max(500, "Mô tả tối đa 500 ký tự"),
  target: z.enum(["new_hire", "periodic", "commander"], { error: "Chọn đối tượng" }),
});
export const pathCourseSchema = z.object({ courseId: z.string().min(1, "Chọn khóa học"), required: z.enum(["co", "khong"], { error: "Chọn bắt buộc hay không" }).transform((v) => v === "co") });
export const trainingCourseSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}\d{2}$/, "Mã khóa gồm 2 chữ cái và 2 chữ số, ví dụ PC02"),
  name: z.string().trim().min(3, "Nhập tên khóa học").max(120, "Tên khóa tối đa 120 ký tự"),
  category: z.enum(["company", "culture", "discipline", "professional"], { error: "Chọn nhóm nội dung" }),
  description: z.string().trim().max(500, "Mô tả tối đa 500 ký tự"),
});
export const lessonSchema = z.object({
  title: z.string().trim().min(3, "Nhập tên bài").max(150, "Tên bài tối đa 150 ký tự"),
  contentType: z.enum(["text", "pdf", "video", "image"], { error: "Chọn loại nội dung" }),
  body: z.string().trim().max(10_000, "Nội dung tối đa 10.000 ký tự"),
  fileName: z.string().trim().max(200, "Tên tệp tối đa 200 ký tự"),
  minReadSeconds: int(0, 3600, "Thời gian đọc từ 0 đến 3600 giây"),
}).superRefine((v, ctx) => {
  if (v.contentType === "text" && v.body.length < 20) ctx.addIssue({ code: "custom", path: ["body"], message: "Nhập nội dung bài (ít nhất 20 ký tự)" });
  if ((v.contentType === "pdf" || v.contentType === "video") && v.fileName === "") ctx.addIssue({ code: "custom", path: ["fileName"], message: "Nhập tên tệp" });
});
export const quizSettingsSchema = z.object({
  title: z.string().trim().min(3, "Nhập tên bài kiểm tra").max(150, "Tên tối đa 150 ký tự"),
  passScore: int(1, 100, "Điểm đạt từ 1 đến 100"),
  maxAttempts: int(1, 10, "Số lượt làm từ 1 đến 10"),
  timeLimitMin: z.union([z.literal("").transform(() => null), int(1, 180, "Thời gian từ 1 đến 180 phút, bỏ trống nếu không giới hạn")]),
  shuffleQuestions: z.enum(["co", "khong"], { error: "Chọn có xáo trộn hay không" }).transform((v) => v === "co"),
});
export const quizQuestionSchema = z.object({
  questionType: z.enum(["single", "multi", "true_false", "checklist"], { error: "Chọn dạng câu hỏi" }),
  content: z.string().trim().min(5, "Nhập câu hỏi (ít nhất 5 ký tự)").max(500, "Câu hỏi tối đa 500 ký tự"),
  points: int(1, 100, "Điểm từ 1 đến 100"),
  options: z.array(z.object({ content: z.string().trim().min(1, "Nhập phương án").max(300, "Phương án tối đa 300 ký tự"), isCorrect: z.boolean() })).max(8, "Tối đa 8 phương án"),
}).superRefine((v, ctx) => {
  const correct = v.options.filter((o) => o.isCorrect).length;
  const fail = (message: string) => ctx.addIssue({ code: "custom", path: ["options"], message });
  if (v.options.length < (v.questionType === "checklist" ? 1 : 2)) fail(v.questionType === "checklist" ? "Thêm ít nhất 1 mục" : "Thêm ít nhất 2 phương án");
  else if ((v.questionType === "single" || v.questionType === "true_false") && correct !== 1) fail("Đánh dấu đúng 1 phương án đúng");
  else if (correct === 0) fail("Đánh dấu ít nhất 1 phương án đúng");
});
export const assignTrainingSchema = z.object({
  employeeIds: z.array(z.string()).min(1, "Chọn ít nhất 1 nhân viên").max(200, "Mỗi lần giao tối đa 200 người"),
  dueDate: requiredDate("Chọn hạn hoàn thành"),
});

export const TRAINING_FORM_SCHEMAS = {
  trainingPath: trainingPathSchema, pathCourse: pathCourseSchema, trainingCourse: trainingCourseSchema, lesson: lessonSchema, quizSettings: quizSettingsSchema,
} as const;
```

`src/lib/domain/survey-schema.ts`:

```ts
import { z } from "zod";
import type { ID, SurveyQuestion } from "./types";

const int = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);

export const surveyScheduleSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên lịch gửi").max(120, "Tên lịch tối đa 120 ký tự"),
  templateId: z.string().min(1, "Chọn mẫu khảo sát"),
  triggerType: z.enum(["periodic", "project_end"], { error: "Chọn thời điểm gửi" }),
  dayOfMonth: z.union([z.literal("").transform(() => null), z.null(), int(1, 28, "Ngày gửi từ 1 đến 28")]),
  scope: z.enum(["all", "customer", "project"], { error: "Chọn phạm vi" }),
  customerId: z.string().transform((v) => v || null),
  projectId: z.string().transform((v) => v || null),
  responseDays: int(3, 30, "Hạn trả lời từ 3 đến 30 ngày"),
}).superRefine((v, ctx) => {
  if (v.triggerType === "periodic" && v.dayOfMonth === null) ctx.addIssue({ code: "custom", path: ["dayOfMonth"], message: "Chọn ngày gửi trong tháng" });
  if (v.scope === "customer" && !v.customerId) ctx.addIssue({ code: "custom", path: ["customerId"], message: "Chọn khách hàng" });
  if (v.scope === "project" && !v.projectId) ctx.addIssue({ code: "custom", path: ["projectId"], message: "Chọn dự án" });
});

export const surveyTemplateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên mẫu").max(120, "Tên mẫu tối đa 120 ký tự"),
  questions: z.array(z.object({
    questionType: z.enum(["pass_fail", "rating", "text"], { error: "Chọn kiểu trả lời" }),
    content: z.string().trim().min(5, "Nhập câu hỏi (ít nhất 5 ký tự)").max(300, "Câu hỏi tối đa 300 ký tự"),
    perSite: z.boolean(),
    required: z.boolean(),
  })).min(1, "Mẫu cần ít nhất 1 câu hỏi").max(20, "Mẫu tối đa 20 câu hỏi"),
}).superRefine((v, ctx) => {
  if (!v.questions.some((q) => q.questionType === "pass_fail" && q.required)) ctx.addIssue({ code: "custom", path: ["questions"], message: "Cần ít nhất 1 câu Đạt/Không đạt bắt buộc để tính kết quả" });
});

/** Khóa câu trả lời trong form: câu cấp dự án "sq-1", câu theo mục tiêu "sq-2__s-01" */
export function answerKey(questionId: ID, siteId: ID | null): string {
  return siteId ? `${questionId}__${siteId}` : questionId;
}

/** Form KH trả lời. value: "pass" | "fail" | "1".."5" | nội dung; "" = chưa trả lời */
export function publicSurveySchema(questions: SurveyQuestion[], siteIds: ID[]) {
  return z.object({
    answers: z.record(z.string(), z.object({ value: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự"), comment: z.string().trim().max(1000, "Nội dung tối đa 1000 ký tự") })),
    generalComment: z.string().trim().max(2000, "Ý kiến tối đa 2000 ký tự"),
  }).superRefine((v, ctx) => {
    for (const q of questions) {
      for (const siteId of q.perSite ? siteIds : [null]) {
        const key = answerKey(q.id, siteId);
        const a = v.answers[key] ?? { value: "", comment: "" };
        const issue = (field: "value" | "comment", message: string) => ctx.addIssue({ code: "custom", path: ["answers", key, field], message });
        if (a.value === "") { if (q.required) issue("value", q.questionType === "text" ? "Nhập ý kiến" : "Chọn câu trả lời"); continue; }
        if (q.questionType === "pass_fail") {
          if (a.value !== "pass" && a.value !== "fail") issue("value", "Chọn Đạt hoặc Không đạt");
          if (a.value === "fail" && a.comment.length < 5) issue("comment", "Nêu vấn đề chưa đạt (ít nhất 5 ký tự)");
        }
        if (q.questionType === "rating" && !/^[1-5]$/.test(a.value)) issue("value", "Chọn mức từ 1 đến 5");
      }
    }
  });
}
export type PublicSurveyInput = { answers: Record<string, { value: string; comment: string }>; generalComment: string };

export const SURVEY_FORM_SCHEMAS = { surveySchedule: surveyScheduleSchema } as const;
```

`src/lib/domain/customer-schema.ts`:

```ts
import { z } from "zod";
import { requiredDate } from "./action-schema";
import { isRealDate } from "./time";

const yesNo = z.enum(["co", "khong"], { error: "Chọn Có hoặc Không" }).transform((v) => v === "co");
const legal = {
  name: z.string().trim().min(3, "Nhập tên khách hàng").max(200, "Tên tối đa 200 ký tự"),
  taxCode: z.string().trim().regex(/^\d{10}(-\d{3})?$/, "Mã số thuế gồm 10 số, hoặc 10 số kèm -3 số chi nhánh"),
  address: z.string().trim().min(3, "Nhập địa chỉ").max(300, "Địa chỉ tối đa 300 ký tự"),
};
export const customerCreateSchema = z.object({ ...legal, branchId: z.string().min(1, "Chọn chi nhánh phụ trách") });
export const customerLegalSchema = z.object({ ...legal, status: z.enum(["active", "inactive"], { error: "Chọn trạng thái" }) });
export const customerContactSchema = z.object({
  fullName: z.string().trim().min(2, "Nhập họ tên").max(100, "Họ tên tối đa 100 ký tự"),
  jobTitle: z.string().trim().min(2, "Nhập chức vụ").max(100, "Chức vụ tối đa 100 ký tự"),
  email: z.email({ error: "Email chưa đúng, ví dụ ten@congty.vn" }),
  phone: z.string().trim().regex(/^0\d{9,10}$/, "Số điện thoại gồm 10–11 số, bắt đầu bằng 0"),
  receiveDailyReport: yesNo,
  receiveSurvey: yesNo,
});
export const siteCreateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên mục tiêu").max(200, "Tên mục tiêu tối đa 200 ký tự"),
  address: legal.address,
  branchId: z.string().min(1, "Chọn chi nhánh quản lý"),
  lat: z.coerce.number({ error: "Vĩ độ là số, ví dụ 21.03" }).min(8, "Vĩ độ Việt Nam từ 8 đến 24").max(24, "Vĩ độ Việt Nam từ 8 đến 24"),
  lng: z.coerce.number({ error: "Kinh độ là số, ví dụ 105.79" }).min(102, "Kinh độ Việt Nam từ 102 đến 110").max(110, "Kinh độ Việt Nam từ 102 đến 110"),
});
export const projectCreateSchema = z.object({
  name: z.string().trim().min(3, "Nhập tên dự án").max(200, "Tên dự án tối đa 200 ký tự"),
  serviceType: z.string().trim().min(2, "Nhập loại dịch vụ").max(100, "Loại dịch vụ tối đa 100 ký tự"),
  startDate: requiredDate("Chọn ngày bắt đầu"),
  endDate: z.string().refine((v) => v === "" || isRealDate(v), "Ngày không hợp lệ").transform((v) => v || null),
  siteIds: z.array(z.string()).min(1, "Chọn ít nhất 1 mục tiêu"),
}).superRefine((v, ctx) => {
  if (v.endDate && v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
});

export const CUSTOMER_FORM_SCHEMAS = { customerCreate: customerCreateSchema, customerLegal: customerLegalSchema, customerContact: customerContactSchema, siteCreate: siteCreateSchema, projectCreate: projectCreateSchema } as const;
```

`src/lib/domain/dot2-form-schemas.ts`:

```ts
import { ACTION_FORM_SCHEMAS } from "./action-schema";
import { CUSTOMER_FORM_SCHEMAS } from "./customer-schema";
import { INCIDENT_FORM_SCHEMAS } from "./incident-schema";
import { SURVEY_FORM_SCHEMAS } from "./survey-schema";
import { TRAINING_FORM_SCHEMAS } from "./training-schema";
import { WEEKLY_FORM_SCHEMAS } from "./weekly-schema";

/** Thêm form mới cho một module: thêm khóa vào bảng `*_FORM_SCHEMAS` trong file schema của module đó, không sửa file này */
export const DOT2_FORM_SCHEMAS = {
  ...ACTION_FORM_SCHEMAS, ...INCIDENT_FORM_SCHEMAS, ...WEEKLY_FORM_SCHEMAS, ...TRAINING_FORM_SCHEMAS, ...SURVEY_FORM_SCHEMAS, ...CUSTOMER_FORM_SCHEMAS,
} as const;
```

`src/lib/domain/form-schemas.ts`:

```diff
@@ -1,2 +1,3 @@
 import { conductSchema, createEmployeeSchema, qualificationSchema, SECTION_SCHEMAS } from "./employee-schema";
+import { DOT2_FORM_SCHEMAS } from "./dot2-form-schemas";
 import { patrolPointSchema } from "./patrol-schema";
@@ -12,2 +13,3 @@
   reportLink: reportLinkSchema,
+  ...DOT2_FORM_SCHEMAS,
 } as const;
```

- [ ] **Step 5: Seed Đợt 2 (test trước, rồi cài đặt)**

`tests/unit/seed-dot2.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { carriedWeeks, isOverdue } from "@/lib/domain/action-item";
import { weeklyState } from "@/lib/domain/weekly-report";
import { DEMO_NOW, DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
import { sha256Hex } from "@/lib/mock/photo";
import { createSeedData } from "@/lib/mock/seed";
import type { Db } from "@/lib/mock/store";

const now = new Date(DEMO_NOW);
let db: Db;
beforeEach(() => { db = createSeedData({ now }); });

describe("seed Đợt 2", () => {
  it("mọi khóa ngoại trỏ tới bản ghi có thật", () => {
    const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
    const users = ids(db.users), sites = ids(db.sites), projects = ids(db.projects), courses = ids(db.trainingCourses), emps = ids(db.employees);
    for (const a of db.actionItems) { expect(users.has(a.assigneeUserId)).toBe(true); expect(sites.has(a.siteId)).toBe(true); }
    for (const e of db.enrollments) { expect(courses.has(e.courseId)).toBe(true); expect(emps.has(e.employeeId)).toBe(true); }
    for (const p of db.trainingPaths) for (const c of p.courses) expect(courses.has(c.courseId)).toBe(true);
    const questionIds = new Set(db.surveyTemplates.flatMap((t) => t.questions.map((q) => q.id)));
    for (const r of db.surveyResponses) for (const a of r.answers) expect(questionIds.has(a.questionId)).toBe(true);
    for (const i of db.surveyInvitations) { expect(projects.has(i.projectId)).toBe(true); expect(db.accessLinks.some((l) => l.id === i.accessLinkId && l.purpose === "survey")).toBe(true); }
    for (const r of db.weeklyReports) for (const b of r.backlog) expect(db.actionItems.some((a) => a.id === b.actionItemId)).toBe(true);
  });
  it("id và mã việc không trùng", () => {
    for (const xs of [db.actionItems, db.enrollments, db.lessons, db.quizzes, db.weeklyReports, db.surveyInvitations, db.outbox, db.accessLinks]) {
      expect(new Set(xs.map((x) => x.id)).size).toBe(xs.length);
    }
    const codes = db.actionItems.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect([...codes].sort()).toEqual(codes);
  });
  it("mỗi nhân viên có đủ 3 ghi danh cũ; trạng thái khớp kết quả", () => {
    expect(db.enrollments.filter((e) => e.pathId === DOT2.paths.newHire)).toHaveLength(40 * 3);
    for (const e of db.enrollments) {
      if (e.status === "passed") expect(e.passed && e.completedAt !== null).toBe(true);
      if (e.status === "assigned") expect(e.completedAt).toBeNull();
    }
    const pc01 = db.enrollments.find((e) => e.id === DOT2.enrollmentPc01)!;
    expect(pc01).toMatchObject({ courseId: DOT2.courses.pc01, status: "assigned", dueDate: "2026-12-17", employeeId: db.users.find((u) => u.id === IDS.users.guardS1)!.employeeId });
  });
  it("khóa đã phát hành có ≥ 1 bài và một bài kiểm tra chấm được", () => {
    for (const c of db.trainingCourses.filter((x) => x.status === "published")) {
      expect(db.lessons.filter((l) => l.courseId === c.id).length).toBeGreaterThan(0);
      const quiz = db.quizzes.find((q) => q.courseId === c.id)!;
      for (const q of quiz.questions) expect(q.options.some((o) => o.isCorrect)).toBe(true);
    }
  });
  it("tuần trước: S01 quá hạn chưa nộp, S02 chờ duyệt, S03 đã duyệt, S04 nháp quá hạn, S05 nộp trễ", () => {
    const W1 = "2026-11-30";
    const st = (siteId: string) => weeklyState(db.weeklyReports.find((r) => r.siteId === siteId && r.weekStart === W1) ?? null, W1, now);
    expect([IDS.sites.s1, IDS.sites.s2, IDS.sites.s3, IDS.sites.s4, IDS.sites.s5].map(st)).toEqual(["overdue", "submitted", "reviewed", "overdue", "submitted"]);
    expect(db.weeklyReports.filter((r) => r.weekStart === "2026-11-23" && r.status === "reviewed")).toHaveLength(5);
  });
  it("S01 có một tồn đọng quá hạn đã chuyển 1 tuần, giao cho chỉ huy", () => {
    const item = db.actionItems.find((a) => a.title.startsWith("Thay bóng đèn"))!;
    expect(item).toMatchObject({ siteId: IDS.sites.s1, status: "open", assigneeUserId: IDS.users.commanderS1 });
    expect(isOverdue(item, "2026-12-10")).toBe(true);
    expect(carriedWeeks(item.id, db.weeklyReports)).toBe(1);
  });
  it("khảo sát tháng này còn mở qua token demo; tháng trước có câu Không đạt sinh việc", () => {
    const by = (t: string) => db.accessLinks.find((l) => l.tokenHash === sha256Hex(t))!;
    const open = db.surveyInvitations.find((i) => i.accessLinkId === by(DEMO_TOKENS.surveyOpen).id)!;
    expect(open).toMatchObject({ status: "sent", periodLabel: "2026-12", projectId: IDS.projects.p1 });
    const answered = db.surveyInvitations.find((i) => i.accessLinkId === by(DEMO_TOKENS.surveyAnswered).id)!;
    expect(answered).toMatchObject({ status: "answered", periodLabel: "2026-12" }); // link còn hạn để mở xem được màn "đã trả lời"
    const old = db.surveyInvitations.find((i) => i.id === "si-1")!;
    expect(old).toMatchObject({ status: "answered", periodLabel: "2026-11" });
    const res = db.surveyResponses.find((r) => r.invitationId === old.id)!;
    const bad = res.answers.filter((a) => a.pass === false);
    expect(bad).toHaveLength(1);
    expect(db.actionItems.find((a) => a.surveyAnswerId === bad[0]!.id)).toMatchObject({ siteId: IDS.sites.s2, status: "in_progress", assigneeUserId: IDS.users.managerHn });
    expect(db.outbox).toHaveLength(db.surveyInvitations.length);
  });
  it("không đổi dữ liệu Đợt 1: số lần gọi RNG giữ nguyên nên hồ sơ và bài nộp như cũ; trạng thái sự cố chỉ open/resolved", () => {
    expect(db.employees).toHaveLength(40);
    expect(db.incidents.every((i) => i.status === "open" || i.status === "resolved")).toBe(true);
    for (const i of db.incidents.filter((x) => x.status === "resolved")) expect(db.actionItems.find((a) => a.incidentId === i.id)?.status).toBe("done");
    expect(db.actionItems.some((a) => a.incidentId && db.incidents.find((i) => i.id === a.incidentId)!.status === "open")).toBe(false);
  });
  it("dựng được với mọi ngày trong tháng (demo chạy giờ thật)", () => {
    for (const iso of ["2026-12-01T07:00:00+07:00", "2027-01-31T23:00:00+07:00", "2027-03-01T09:00:00+07:00"]) {
      const d = createSeedData({ now: new Date(iso) });
      expect(d.surveyInvitations.every((i) => Date.parse(i.sentAt) <= Date.parse(iso))).toBe(true);
    }
  });
});
```

Chạy `corepack pnpm test tests/unit/seed-dot2.test.ts` → FAIL. Viết seed (không gọi RNG; chỉ import `domain` và `mock`, **không** import `@/lib/data` vì `store.ts` import ngược lại seed):

`src/lib/mock/seed-dot2.ts`:

```ts
import { actionCode, pickDefaultAssignee } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";
import { addDays, monthKey, toIsoVn, toVnDate, vnDateTime, weekStartOf } from "@/lib/domain/time";
import type {
  ActionItem, ID, ISODate, Lesson, QuizQuestion, SurveyAnswer, SurveyQuestion, WeeklyAnswer, WeeklyReport,
} from "@/lib/domain/types";
import { DEMO_TOKENS, DOT2, IDS } from "./fixtures";
import { placeholderPhoto, sha256Hex } from "./photo";
import type { Db } from "./store";

export interface LegacyCourseResult { id: ID; employeeId: ID; courseCode: "VH01" | "KL01" | "NV01"; completedAt: ISODate | null; bestScore: number | null; passed: boolean }

const C = DOT2.courses;
const COURSE_BY_CODE = { VH01: C.vh01, KL01: C.kl01, NV01: C.nv01 } as const;
const at = (date: ISODate, hhmm: string) => toIsoVn(vnDateTime(date, hhmm));

/** Dữ liệu Đợt 2. Không dùng RNG và không đổi bản ghi nghiệp vụ của Đợt 1 (Q31). */
export function seedDot2(db: Db, opts: { now: Date; legacyResults: LegacyCourseResult[] }): void {
  const today = toVnDate(opts.now);
  seedTraining(db, today, opts.legacyResults);
  const items: Omit<ActionItem, "code">[] = [...incidentItems(db), ...seedWeekly(db, today), ...seedSurvey(db, opts.now, today)];
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  db.actionItems = items.map((it, i) => ({ ...it, code: actionCode(i + 1) }));
}

function assigneeOf(db: Db, siteId: ID): ID {
  const site = db.sites.find((s) => s.id === siteId)!;
  return pickDefaultAssignee({ users: db.users, siteId, siteBranchId: site.branchId, customerBranchId: db.customers.find((c) => c.id === site.customerId)!.branchId });
}

function item(db: Db, over: Partial<ActionItem> & Pick<ActionItem, "id" | "siteId" | "title" | "createdAt" | "dueDate" | "sourceType">): Omit<ActionItem, "code"> {
  return {
    incidentId: null, weeklyReportId: null, surveyAnswerId: null, projectId: db.projectSites.find((p) => p.siteId === over.siteId && p.toDate === null)?.projectId ?? null,
    description: "", assigneeUserId: assigneeOf(db, over.siteId), createdBy: null, status: "open", startedAt: null, closedAt: null, closedBy: null, resolution: null, carriedFromId: null,
    ...over,
  };
}

/** Sự cố đã xử lý của Đợt 1 có việc đã đóng kèm theo; sự cố còn mở chưa giao ai (Q5) */
function incidentItems(db: Db): Omit<ActionItem, "code">[] {
  return db.incidents.filter((i) => i.status === "resolved").map((i) => {
    const assignee = assigneeOf(db, i.siteId);
    return item(db, {
      id: `ai-${i.id}`, sourceType: "incident", incidentId: i.id, siteId: i.siteId, projectId: i.projectId, title: "Khóa lại cửa kho và nhắc ca trực",
      description: i.description, createdAt: i.occurredAt, dueDate: addDays(toVnDate(new Date(i.occurredAt)), 1), createdBy: IDS.users.managerHn,
      status: "done", startedAt: i.occurredAt, closedAt: i.occurredAt, closedBy: assignee, resolution: "Đã khóa cửa, nhắc ca trực kiểm tra lại đầu ca.",
    });
  });
}

// ===== Đào tạo =====
type Q = [content: string, options: string[], correct: number[], type?: QuizQuestion["questionType"]];
const questions = (prefix: string, qs: Q[]): QuizQuestion[] => qs.map(([content, options, correct, type = "single"], i) => ({
  id: `${prefix}-q${i + 1}`, seq: i + 1, questionType: type, content, points: 1,
  options: options.map((o, k) => ({ id: `${prefix}-q${i + 1}-${"abcdefgh"[k]}`, seq: k + 1, content: o, isCorrect: correct.includes(k) })),
}));

function seedTraining(db: Db, today: ISODate, legacy: LegacyCourseResult[]): void {
  const course = (id: ID, code: string, name: string, category: "culture" | "discipline" | "professional", description: string, status: "published" | "draft" = "published") => ({ id, code, name, category, description, version: 1, status });
  db.trainingCourses.push(
    course(C.vh01, "VH01", "Văn hóa công ty", "culture", "Giá trị cốt lõi và cách ứng xử với khách hàng."),
    course(C.kl01, "KL01", "Kỷ luật và nội quy", "discipline", "Nội quy ca trực, giờ giấc, đồng phục."),
    course(C.nv01, "NV01", "Nghiệp vụ tuần tra", "professional", "Cách đi tuần, chụp ảnh và báo tình huống."),
    course(C.pc01, "PC01", "Phòng cháy chữa cháy cơ bản", "professional", "Nhận biết nguy cơ cháy và dùng bình chữa cháy."),
    course(C.ch01, "CH01", "Kỹ năng chỉ huy mục tiêu", "professional", "Khóa đang soạn.", "draft"),
  );
  db.trainingPaths.push(
    { id: DOT2.paths.newHire, name: "Lộ trình nhân viên mới", description: "Bắt buộc trong 30 ngày đầu.", target: "new_hire", active: true, courses: [C.vh01, C.kl01, C.nv01].map((courseId, i) => ({ courseId, seq: i + 1, required: true })) },
    { id: DOT2.paths.periodic, name: "Huấn luyện định kỳ 2026", description: "Nhắc lại nghiệp vụ hằng năm.", target: "periodic", active: true, courses: [{ courseId: C.pc01, seq: 1, required: true }] },
  );
  const lesson = (id: ID, courseId: ID, seq: number, title: string, over: Partial<Lesson>): Lesson => ({ id, courseId, seq, title, contentType: "text", body: null, file: null, imageUrl: null, minReadSeconds: 5, ...over });
  db.lessons.push(
    lesson("ls-vh01-1", C.vh01, 1, "Giới thiệu công ty", { body: "Công ty cung cấp dịch vụ bảo vệ cho tòa nhà, siêu thị và trường học.\n\nMỗi nhân viên là hình ảnh của công ty trước khách hàng." }),
    lesson("ls-vh01-2", C.vh01, 2, "Chào hỏi và ứng xử", { contentType: "image", body: "Đứng thẳng, mỉm cười, chào trước khi hỏi.", imageUrl: placeholderPhoto("Tư thế chào khách", 200) }),
    lesson("ls-kl01-1", C.kl01, 1, "Nội quy ca trực", { contentType: "pdf", file: { name: "noi-quy-ca-truc.pdf", sizeKb: 840 } }),
    lesson("ls-nv01-1", C.nv01, 1, "Quy trình đi tuần", { body: "Đi đúng tuyến, đúng giờ. Tới điểm thì quan sát trước, chụp ảnh sau.\n\nThấy bất thường: chọn Không an toàn, ghi rõ tình huống và báo chỉ huy." }),
    lesson("ls-pc01-1", C.pc01, 1, "Nguyên nhân gây cháy thường gặp", { minReadSeconds: 10, body: "Phần lớn vụ cháy bắt đầu từ chập điện, quên tắt bếp, vứt tàn thuốc và để vật dễ cháy gần nguồn nhiệt.\n\nTrong ca trực, chú ý: ổ điện nóng, mùi khét, dây điện hở, thùng giấy để sát tủ điện." }),
    lesson("ls-pc01-2", C.pc01, 2, "Sử dụng bình chữa cháy", { contentType: "video", minReadSeconds: 10, body: "Rút chốt, hướng vòi vào gốc lửa, bóp cò, quét qua lại.", file: { name: "su-dung-binh-chua-chay.mp4", sizeKb: 18_400, durationSec: 95 } }),
  );
  const quiz = (id: ID, courseId: ID, title: string, passScore: number, timeLimitMin: number, shuffleQuestions: boolean, qs: Q[]) => ({ id, courseId, title, quizType: "test" as const, passScore, maxAttempts: 3, timeLimitMin, shuffleQuestions, questions: questions(id, qs) });
  db.quizzes.push(
    quiz("qz-vh01", C.vh01, "Kiểm tra: Văn hóa công ty", 70, 15, true, [
      ["Gặp khách lần đầu, việc làm trước tiên là gì?", ["Chào khách", "Hỏi giấy tờ", "Gọi điện cho quản lý"], [0]],
      ["Những hành vi nào không được làm trong ca?", ["Dùng điện thoại cá nhân", "Chỉ đường cho khách", "Ngủ gật"], [0, 2], "multi"],
      ["Nhân viên bảo vệ là hình ảnh của công ty trước khách hàng.", ["Đúng", "Sai"], [0], "true_false"],
    ]),
    quiz("qz-kl01", C.kl01, "Kiểm tra: Kỷ luật và nội quy", 70, 15, true, [
      ["Phải có mặt trước giờ giao ca bao lâu?", ["15 phút", "Đúng giờ", "Trễ 5 phút được"], [0]],
      ["Muốn đổi ca phải báo ai?", ["Chỉ huy mục tiêu", "Đồng nghiệp", "Khách hàng"], [0]],
      ["Được rời vị trí khi chưa có người thay.", ["Đúng", "Sai"], [1], "true_false"],
    ]),
    quiz("qz-nv01", C.nv01, "Kiểm tra: Nghiệp vụ tuần tra", 70, 15, true, [
      ["Tới điểm tuần tra, làm gì trước?", ["Quan sát", "Chụp ảnh ngay", "Đi tiếp"], [0]],
      ["Thấy cửa kho không khóa thì chọn gì trên app?", ["An toàn", "Không an toàn"], [1]],
      ["Tích các việc phải làm khi gặp tình huống không an toàn.", ["Ghi mô tả", "Báo chỉ huy"], [0, 1], "checklist"],
    ]),
    quiz("qz-pc01", C.pc01, "Kiểm tra: Phòng cháy chữa cháy cơ bản", 75, 10, false, [
      ["Phát hiện cháy, việc làm đầu tiên là gì?", ["Báo động cho mọi người", "Dọn tài sản", "Chụp ảnh đăng mạng"], [0]],
      ["Số điện thoại báo cháy là số nào?", ["113", "114", "115"], [1]],
      ["Bình bột dùng được cho đám cháy nào?", ["Chỉ chất rắn", "Chỉ chất lỏng", "Chất rắn, lỏng, khí và thiết bị điện"], [2]],
      ["Khi phun, hướng vòi vào đâu?", ["Ngọn lửa", "Gốc lửa", "Khói"], [1]],
    ]),
  );
  for (const r of legacy) {
    db.enrollments.push({
      id: r.id.replace(/^cr-/, "en-"), employeeId: r.employeeId, courseId: COURSE_BY_CODE[r.courseCode], pathId: DOT2.paths.newHire, source: r.completedAt ? "offline" : "app",
      assignedAt: at(addDays(r.completedAt ?? today, r.completedAt ? -14 : -5), "08:00"), assignedBy: IDS.users.hr, dueDate: r.completedAt ? null : addDays(today, 25),
      completedAt: r.completedAt, bestScore: r.bestScore, passed: r.passed, status: !r.completedAt ? "assigned" : r.passed ? "passed" : "failed",
    });
  }
  db.enrollments.push({
    id: DOT2.enrollmentPc01, employeeId: db.users.find((u) => u.id === IDS.users.guardS1)!.employeeId!, courseId: C.pc01, pathId: DOT2.paths.periodic, source: "app",
    assignedAt: at(addDays(today, -3), "09:00"), assignedBy: IDS.users.hr, dueDate: addDays(today, 7), completedAt: null, bestScore: null, passed: false, status: "assigned",
  });
}

// ===== Báo cáo tuần =====
function seedWeekly(db: Db, today: ISODate): Omit<ActionItem, "code">[] {
  const W1 = addDays(weekStartOf(today), -7);
  const W2 = addDays(W1, -7);
  const S = IDS.sites;
  db.weeklyTemplates.push({
    id: DOT2.weeklyTemplate, name: "Báo cáo tuần của chỉ huy", version: 1, active: true, createdAt: at("2026-01-01", "08:00"),
    items: ([
      ["checkbox", "Quân số đủ theo phương án bảo vệ", true], ["checkbox", "Đồng phục, tác phong đúng quy định", true],
      ["checkbox", "Sổ trực, sổ giao ca ghi đầy đủ", true], ["checkbox", "Bộ đàm, công cụ hỗ trợ, thiết bị PCCC dùng tốt", true],
      ["number", "Số lần kiểm tra đột xuất ca đêm", true], ["rating", "Tự đánh giá chất lượng bảo vệ trong tuần", true],
      ["text", "Tình hình nổi bật trong tuần", true], ["text", "Ý kiến của khách hàng trong tuần", false],
    ] as const).map(([itemType, content, required], i) => ({ id: `wi-${i + 1}`, seq: i + 1, itemType, content, required })),
  });
  const answers = (over: Record<string, Partial<WeeklyAnswer>> = {}): WeeklyAnswer[] => {
    const base = ["ok", "ok", "ok", "ok", "2", "4", "Ca trực ổn định, không có vụ việc lớn.", ""];
    return base.map((value, i) => ({ itemId: `wi-${i + 1}`, value, note: "", ...over[`wi-${i + 1}`] }));
  };
  const report = (siteId: ID, weekStart: ISODate, status: WeeklyReport["status"], submittedAt: string | null, over: Partial<WeeklyReport> = {}): WeeklyReport => {
    const commanderId = db.assignments.find((a) => a.siteId === siteId && a.assignmentRole === "commander" && a.endDate === null)!.employeeId;
    const reviewed = status === "reviewed";
    return {
      id: `wr-${siteId}-${weekStart}`, siteId, projectId: db.projectSites.find((p) => p.siteId === siteId)!.projectId, templateId: DOT2.weeklyTemplate, commanderId, weekStart, status,
      answers: answers(), backlog: [], newItems: [], recommendation: "", summary: status === "draft" ? null : { compliancePct: null, slotTotal: 0, missed: 0, unsafe: 0, incidents: 0, actionsOpened: 0, actionsClosed: 0 },
      submittedAt, submittedBy: submittedAt ? db.users.find((u) => u.employeeId === commanderId)?.id ?? null : null,
      reviewedAt: reviewed ? at(addDays(weekStart, 7), "15:00") : null, reviewedBy: reviewed ? IDS.users.managerHn : null, reviewNote: reviewed ? "Đã xem. Tiếp tục duy trì." : null, returnedAt: null,
      ...over,
    };
  };
  const items = [
    item(db, { id: "ai-s1-den", siteId: S.s1, sourceType: "manual", title: "Thay bóng đèn hỏng khu bãi xe B2", description: "3 bóng hỏng, camera nhìn không rõ ban đêm.", createdAt: at(addDays(W2, 2), "09:00"), dueDate: addDays(W1, 2), createdBy: IDS.users.managerHn }),
    item(db, { id: "ai-s1-binh", siteId: S.s1, sourceType: "manual", title: "Bổ sung 2 bình chữa cháy tầng hầm", createdAt: at(addDays(W2, 1), "10:00"), dueDate: addDays(W1, 4), createdBy: IDS.users.managerHn, status: "done", startedAt: at(W1, "08:00"), closedAt: at(addDays(W1, 3), "16:00"), closedBy: IDS.users.commanderS1, resolution: "Đã nhận 2 bình MFZ4 và đặt đúng vị trí." }),
    item(db, { id: "ai-s3-khoa", siteId: S.s3, sourceType: "weekly_report", weeklyReportId: `wr-${S.s3}-${W2}`, title: "Sửa khóa cửa kho hàng sau", description: "Ổ khóa kẹt, phải gài tạm.", createdAt: at(addDays(W2, 6), "19:00"), dueDate: addDays(W1, 11), createdBy: null }),
    item(db, { id: "ai-s5-so-do", siteId: S.s5, sourceType: "manual", title: "Rà soát sơ đồ thoát hiểm khu nhà ăn", createdAt: at(addDays(W1, 1), "09:00"), dueDate: addDays(today, 5), createdBy: IDS.users.admin }),
  ];
  const sun = (w: ISODate) => at(addDays(w, 6), "19:00");
  db.weeklyReports.push(
    report(S.s1, W2, "reviewed", sun(W2), { backlog: [{ actionItemId: "ai-s1-den", decision: "carry", note: "Chờ ban quản lý cấp bóng." }, { actionItemId: "ai-s1-binh", decision: "carry", note: "Đã đặt mua, chờ giao." }] }),
    report(S.s2, W2, "reviewed", sun(W2)), report(S.s3, W2, "reviewed", sun(W2)), report(S.s4, W2, "reviewed", sun(W2)), report(S.s5, W2, "reviewed", sun(W2)),
    report(S.s2, W1, "submitted", sun(W1), { answers: answers({ "wi-1": { value: "not_ok", note: "Thiếu 1 người ca đêm thứ Năm." } }), recommendation: "Đề nghị bổ sung 1 người dự phòng ca đêm." }),
    report(S.s3, W1, "reviewed", sun(W1), { backlog: [{ actionItemId: "ai-s3-khoa", decision: "carry", note: "Thợ hẹn tuần sau." }] }),
    report(S.s4, W1, "draft", null, { answers: answers({ "wi-7": { value: "" } }) }),
    report(S.s5, W1, "submitted", at(addDays(W1, 8), "10:00")),
  );
  return items;
}

// ===== Khảo sát =====
function seedSurvey(db: Db, now: Date, today: ISODate): Omit<ActionItem, "code">[] {
  const thisFirst = `${monthKey(today)}-01`;
  const prevFirst = `${monthKey(addDays(thisFirst, -1))}-01`;
  const qs: SurveyQuestion[] = ([
    ["pass_fail", "Dịch vụ bảo vệ trong kỳ đạt yêu cầu", false, true], ["pass_fail", "Quân số và giờ trực đúng thỏa thuận", true, true],
    ["pass_fail", "Thái độ, tác phong của nhân viên bảo vệ", true, true], ["rating", "Mức hài lòng chung", false, true], ["text", "Đề nghị của Quý khách", false, false],
  ] as const).map(([questionType, content, perSite, required], i) => ({ id: `sq-${i + 1}`, seq: i + 1, questionType, content, perSite, required }));
  db.surveyTemplates.push({ id: DOT2.surveyTemplate, name: "Khảo sát chất lượng dịch vụ", version: 1, active: true, questions: qs, createdAt: at("2026-01-01", "08:00") });
  const createdAt = at(addDays(prevFirst, -17), "09:00");
  db.surveySchedules.push(
    { id: DOT2.schedules.monthly, name: "Khảo sát hằng tháng", templateId: DOT2.surveyTemplate, triggerType: "periodic", dayOfMonth: 1, scope: "all", customerId: null, projectId: null, responseDays: 30, active: true, createdAt, createdBy: IDS.users.admin },
    { id: DOT2.schedules.projectEnd, name: "Khảo sát khi kết thúc dự án", templateId: DOT2.surveyTemplate, triggerType: "project_end", dayOfMonth: null, scope: "all", customerId: null, projectId: null, responseDays: 14, active: true, createdAt, createdBy: IDS.users.admin },
  );
  const out: Omit<ActionItem, "code">[] = [];
  const invite = (n: number, first: ISODate, contactId: ID, projectId: ID, token: string, answer: { bad?: { siteId: ID; questionId: ID; comment: string }; general: string } | null) => {
    const sentAt = at(first, "08:00");
    if (Date.parse(sentAt) > now.getTime()) return; // demo chạy giờ thật, sáng mùng 1 trước 08:00
    const contact = db.contacts.find((c) => c.id === contactId)!;
    const project = db.projects.find((p) => p.id === projectId)!;
    const expiresAt = at(addDays(first, 30), "08:00");
    const id = `si-${n}`;
    db.accessLinks.push({ id: `al-ks-${n}`, tokenHash: sha256Hex(token), purpose: "survey", customerContactId: contactId, projectId, siteId: null, reportDate: null, expiresAt, revokedAt: null });
    db.surveyInvitations.push({ id, scheduleId: DOT2.schedules.monthly, templateId: DOT2.surveyTemplate, projectId, customerContactId: contactId, accessLinkId: `al-ks-${n}`, periodLabel: monthKey(first), sentAt, expiresAt, status: answer ? "answered" : "sent" });
    db.outbox.push({
      id: `ob-ks-${n}`, kind: "survey_invitation", toName: contact.fullName, toAddress: contact.email, subject: `Mời đánh giá dịch vụ bảo vệ – ${project.name}`,
      body: `Kính gửi ${contact.fullName},\n\nMời Quý khách dành 2 phút đánh giá dịch vụ bảo vệ. Link có hiệu lực đến ${formatDate(expiresAt)}.`, linkPath: `/s/${token}`, createdAt: sentAt, relatedType: "survey_invitation", relatedId: id,
    });
    if (!answer) return;
    const submittedAt = [at(addDays(first, 2), "10:00"), toIsoVn(now)].sort((a, b) => Date.parse(a) - Date.parse(b))[0]!;
    const siteIds = db.projectSites.filter((p) => p.projectId === projectId).map((p) => p.siteId);
    const answers: SurveyAnswer[] = qs.flatMap((q) => (q.perSite ? siteIds : [null]).map((siteId) => {
      const bad = answer.bad && answer.bad.questionId === q.id && answer.bad.siteId === siteId ? answer.bad : null;
      return { id: `sa-${n}-${q.id}-${siteId ?? "da"}`, responseId: `sr-${n}`, questionId: q.id, siteId, pass: q.questionType === "pass_fail" ? !bad : null, rating: q.questionType === "rating" ? (answer.bad ? 3 : 5) : null, comment: bad?.comment ?? "" };
    }));
    db.surveyResponses.push({ id: `sr-${n}`, invitationId: id, submittedAt, overallPass: !answer.bad, generalComment: answer.general, answers });
    if (answer.bad) {
      const { siteId, questionId, comment } = answer.bad;
      out.push(item(db, { id: `ai-ks-${n}`, siteId, projectId, sourceType: "survey", surveyAnswerId: `sa-${n}-${questionId}-${siteId}`, title: "Khắc phục: Quân số và giờ trực đúng thỏa thuận", description: comment, createdAt: submittedAt, dueDate: addDays(toVnDate(new Date(submittedAt)), 45), status: "in_progress", startedAt: submittedAt }));
    }
  };
  invite(1, prevFirst, "cc-01", IDS.projects.p1, "demo-ks-an-phu-thang-truoc-9b8a7c6d", { bad: { siteId: IDS.sites.s2, questionId: "sq-2", comment: "Ca đêm một số ngày thiếu 1 bảo vệ tại cổng phụ." }, general: "Nhân viên lịch sự." });
  invite(2, prevFirst, "cc-02", IDS.projects.p2, "demo-ks-hoa-binh-thang-truoc-1a2b3c4d", { general: "Hài lòng." });
  invite(3, thisFirst, "cc-01", IDS.projects.p1, DEMO_TOKENS.surveyOpen, null);
  invite(4, thisFirst, "cc-02", IDS.projects.p2, DEMO_TOKENS.surveyAnswered, { general: "Duy trì như hiện tại." });
  return out;
}
```

`src/lib/mock/seed.ts`:

```diff
@@ -9,2 +9,3 @@
 import { createRng } from "./prng";
+import { seedDot2, type LegacyCourseResult } from "./seed-dot2";
 import type { Db } from "./store";
@@ -59,6 +60,11 @@
     ],
-    employees: [], employeeContacts: [], qualifications: [], documents: [], assignments: [], conduct: [], laborContracts: [], courseResults: [],
+    employees: [], employeeContacts: [], qualifications: [], documents: [], assignments: [], conduct: [], laborContracts: [],
     users: [], patrolPoints: [], checklists: [], schedules: [], slots: [], slotDates: new Set(), submissions: [], incidents: [],
     dailyReports: [], accessLinks: [], audit: [], exports: [], reportSnapshots: {},
+    actionItems: [], weeklyTemplates: [], weeklyReports: [], trainingPaths: [], trainingCourses: [], lessons: [], quizzes: [],
+    enrollments: [], lessonProgress: [], quizAttempts: [], surveyTemplates: [], surveySchedules: [], surveyInvitations: [], surveyResponses: [],
+    outbox: [],
   };
+  // Kết quả khóa học của Đợt 1: vẫn sinh ở đây (giữ nguyên thứ tự gọi RNG), seedDot2 chuyển thành CourseEnrollment (Q14)
+  const legacyResults: LegacyCourseResult[] = [];
 
@@ -137,6 +143,6 @@
 
-    for (const [code, name] of [["VH01", "Văn hóa công ty"], ["KL01", "Kỷ luật và nội quy"], ["NV01", "Nghiệp vụ tuần tra"]] as const) {
+    for (const code of ["VH01", "KL01", "NV01"] as const) {
       const done = rng.chance(0.75);
       const score = done ? rng.int(55, 100) : null;
-      db.courseResults.push({ id: `cr-${n}-${code}`, employeeId: id, courseCode: code, courseName: name, completedAt: done ? randDate(2025, 2026) : null, bestScore: score, passed: score !== null && score >= 70 });
+      legacyResults.push({ id: `cr-${n}-${code}`, employeeId: id, courseCode: code, completedAt: done ? randDate(2025, 2026) : null, bestScore: score, passed: score !== null && score >= 70 });
     }
@@ -259,2 +265,3 @@
 
+  seedDot2(db, { now, legacyResults });
   return db;
```

- [ ] **Step 6: Chuyển nơi đọc `courseResults` sang một nguồn, chặn token khảo sát ở `/r`**

`src/lib/data/training-results.ts`:

```ts
import type { CourseResult, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Một nguồn kết quả đào tạo cho hồ sơ, lý lịch và sổ lao động (Q14). Hàm nội bộ: nơi gọi đã kiểm quyền và phạm vi. */
export function courseResultsOf(db: Db, employeeId: ID): CourseResult[] {
  return db.enrollments.filter((e) => e.employeeId === employeeId).map((e) => {
    const course = db.trainingCourses.find((c) => c.id === e.courseId);
    return { id: e.id, employeeId, courseCode: course?.code ?? "", courseName: course?.name ?? "Khóa học đã xóa", completedAt: e.completedAt, bestScore: e.bestScore, passed: e.passed };
  });
}
```

`src/lib/data/employees.ts`:

```diff
@@ -15,2 +15,3 @@
 import { employeesInScope, employeeTarget } from "./scope";
+import { courseResultsOf } from "./training-results";
 import type { Ctx } from "./types";
@@ -126,3 +127,3 @@
     guardCert, otherQualifications: quals.filter((q) => q.id !== guardCert?.id).sort((a, b) => b.issueDate.localeCompare(a.issueDate)),
-    courses: db.courseResults.filter((c) => c.employeeId === id),
+    courses: courseResultsOf(db, id),
     rewards: conduct.filter((c) => c.kind === "reward"), disciplines: conduct.filter((c) => c.kind === "discipline"),
```

`src/lib/data/profiles.ts`:

```diff
@@ -10,2 +10,3 @@
 import { assertEmployeeInScope, requirePerm } from "./guards";
+import { courseResultsOf } from "./training-results";
 import type { Ctx } from "./types";
@@ -52,3 +53,3 @@
         .map((q) => ({ name: q.name, docNo: q.docNo, issuer: q.issuer, issueDate: q.issueDate, expiryDate: q.expiryDate })),
-      training: db.courseResults.filter((c) => c.employeeId === id && c.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
+      training: courseResultsOf(db, id).filter((c) => c.completedAt).sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
         .map((c) => ({ courseName: c.courseName, completedAt: c.completedAt!, score: c.bestScore, passed: c.passed })),
```

`src/lib/data/labor-book.ts`:

```diff
@@ -9,2 +9,3 @@
 import { requirePerm } from "./guards";
+import { courseResultsOf } from "./training-results";
 import type { Ctx } from "./types";
@@ -50,3 +51,3 @@
       const contract = db.laborContracts.filter((c) => c.employeeId === e.id).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
-      const courses = db.courseResults.filter((c) => c.employeeId === e.id && c.completedAt);
+      const courses = courseResultsOf(db, e.id).filter((c) => c.completedAt);
       const disciplines = db.conduct.filter((c) => c.employeeId === e.id && c.kind === "discipline");
```

`src/lib/data/reports.ts`:

```diff
@@ -127,3 +127,3 @@
     data,
-    links: db.accessLinks.filter((l) => l.siteId === r.siteId && l.reportDate === r.reportDate).map((l) => ({ id: l.id, contactName: db.contacts.find((c) => c.id === l.customerContactId)?.fullName ?? "", expiresAt: l.expiresAt, state: linkState(l, ctx.now) })),
+    links: db.accessLinks.filter((l) => l.purpose === "daily_report" && l.siteId === r.siteId && l.reportDate === r.reportDate).map((l) => ({ id: l.id, contactName: db.contacts.find((c) => c.id === l.customerContactId)?.fullName ?? "", expiresAt: l.expiresAt, state: linkState(l, ctx.now) })),
     contacts: !can(ctx.user, "report.approve") ? [] : db.contacts.filter((c) => c.customerId === db.sites.find((s) => s.id === r.siteId)!.customerId && c.receiveDailyReport).map((c) => ({ value: c.id, label: `${c.fullName} – ${c.email}` })),
@@ -172,3 +172,3 @@
   const r = findReport(ctx, reportId);
-  const l = ctx.db.accessLinks.find((x) => x.id === linkId && x.siteId === r.siteId && x.reportDate === r.reportDate);
+  const l = ctx.db.accessLinks.find((x) => x.id === linkId && x.purpose === "daily_report" && x.siteId === r.siteId && x.reportDate === r.reportDate);
   if (!l) throw new NotFoundError("Không tìm thấy link.");
@@ -184,3 +184,3 @@
   const link = db.accessLinks.find((l) => l.tokenHash === hash);
-  if (!link || link.revokedAt || Date.parse(link.expiresAt) <= now.getTime()) return null;
+  if (!link || link.purpose !== "daily_report" || link.revokedAt || Date.parse(link.expiresAt) <= now.getTime()) return null;
   const report = db.dailyReports.find((r) => r.siteId === link.siteId && r.reportDate === link.reportDate);
```

`tests/unit/profiles.test.ts`:

```diff
@@ -21,3 +21,3 @@
     const db = getDb();
-    const done = db.courseResults.filter((c) => c.employeeId === id("NV0002") && c.completedAt);
+    const done = db.enrollments.filter((c) => c.employeeId === id("NV0002") && c.completedAt);
     expect(sheet!.training).toHaveLength(done.length);
```

Lý do sửa test cũ: bảng `courseResults` không còn (Q14); ý nghĩa kiểm tra giữ nguyên.

Chạy: `corepack pnpm typecheck && corepack pnpm test`. Kỳ vọng: PASS toàn bộ (565 test cũ + test mới).

- [ ] **Step 7: Lớp data dùng chung cho việc cần xử lý và hộp thư đi (test trước)**

`tests/unit/action-items.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { assigneeOptions, createActionItem, listActionItems, reassignActionItem, setActionItemStatus } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { resolveAccessToken } from "@/lib/data/reports";
import { DEMO_NOW, DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const S = IDS.sites;
const valid = { title: "Sửa rào chắn cổng sau", description: "", assigneeUserId: U.managerHn, dueDate: "2026-12-15" };
const idOf = (title: string) => getDb().actionItems.find((a) => a.title.startsWith(title))!.id;

describe("data/action-items", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách theo phạm vi; quá hạn lên đầu; kế toán không có quyền", () => {
    const rows = listActionItems(ctxFor(U.commanderS1), { statuses: ["open", "in_progress"] });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.siteId === S.s1)).toBe(true);
    expect(rows[0]).toMatchObject({ title: "Thay bóng đèn hỏng khu bãi xe B2", overdue: true, carriedWeeks: 1, canUpdate: true, canManage: false });
    expect(listActionItems(ctxFor(U.managerHn), {}).some((r) => r.siteId === S.s5)).toBe(false);
    expect(() => listActionItems(ctxFor(U.accountant), {})).toThrow(ForbiddenError);
  });
  it("link nguồn: khảo sát trỏ tới phản hồi", () => {
    const row = listActionItems(ctxFor(U.admin), { sourceType: "survey" })[0]!;
    expect(row.sourceHref).toBe("/khao-sat/phan-hoi/sr-1");
    expect(listActionItems(ctxFor(U.admin), { surveyResponseId: "sr-1" })).toHaveLength(1);
  });
  it("tạo việc: kiểm phạm vi, người nhận phải phụ trách mục tiêu, hạn không trước hôm nay", () => {
    const ctx = ctxFor(U.managerHn);
    expect(() => createActionItem(ctx, valid, { siteId: S.s5, sourceType: "manual" })).toThrow(ForbiddenError);
    expect(() => createActionItem(ctxFor(U.commanderS1), valid, { siteId: S.s1, sourceType: "manual" })).toThrow(ForbiddenError);
    expect(createActionItem(ctx, { ...valid, assigneeUserId: U.commanderS1 }, { siteId: S.s3, sourceType: "manual" })).toMatchObject({ ok: false, fieldErrors: { assigneeUserId: "Người này không phụ trách mục tiêu" } });
    expect(createActionItem(ctx, { ...valid, dueDate: "2026-12-09" }, { siteId: S.s1, sourceType: "manual" })).toMatchObject({ ok: false, fieldErrors: { dueDate: "Hạn không được trước hôm nay (10/12/2026)" } });
    const n = getDb().actionItems.length;
    const res = createActionItem(ctx, valid, { siteId: S.s1, sourceType: "manual" });
    expect(res.ok).toBe(true);
    const created = getDb().actionItems.at(-1)!;
    expect(created).toMatchObject({ code: `VX-${String(n + 1).padStart(4, "0")}`, status: "open", createdBy: U.managerHn, projectId: IDS.projects.p1 });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "action_item.create", entityId: created.id });
  });
  it("người được giao hoàn thành việc của mình, không đụng được việc của người khác", () => {
    const cmd = ctxFor(U.commanderS1);
    const id = idOf("Thay bóng đèn");
    expect(setActionItemStatus(cmd, id, { status: "done", resolution: "" })).toMatchObject({ ok: false, fieldErrors: { resolution: "Ghi kết quả xử lý (ít nhất 5 ký tự)" } });
    expect(setActionItemStatus(cmd, id, { status: "cancelled", resolution: "Không cần nữa" })).toMatchObject({ ok: false });
    expect(setActionItemStatus(cmd, id, { status: "done", resolution: "Đã thay 3 bóng" }).ok).toBe(true);
    expect(getDb().actionItems.find((a) => a.id === id)).toMatchObject({ status: "done", closedBy: U.commanderS1, resolution: "Đã thay 3 bóng" });
    const other = createActionItem(ctxFor(U.managerHn), valid, { siteId: S.s1, sourceType: "manual" });
    expect(() => setActionItemStatus(cmd, other.ok ? other.data.id : "", { status: "done", resolution: "Đã làm xong" })).toThrow(ForbiddenError);
    expect(() => setActionItemStatus(cmd, "khong-co", { status: "done", resolution: "Đã làm xong" })).toThrow(NotFoundError);
  });
  it("quản lý mở lại việc đã đóng: xóa dấu đóng, giữ audit; giao lại cho người khác", () => {
    const ctx = ctxFor(U.managerHn);
    const id = idOf("Bổ sung 2 bình");
    expect(setActionItemStatus(ctx, id, { status: "open", resolution: "" }).ok).toBe(true);
    expect(getDb().actionItems.find((a) => a.id === id)).toMatchObject({ status: "open", closedAt: null, resolution: null });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "action_item.status", before: { status: "done" }, after: { status: "open" } });
    expect(reassignActionItem(ctx, id, { assigneeUserId: U.managerHn, dueDate: "2026-12-20" }).ok).toBe(true);
    expect(getDb().actionItems.find((a) => a.id === id)).toMatchObject({ assigneeUserId: U.managerHn, dueDate: "2026-12-20" });
  });
  it("người nhận hợp lệ theo mục tiêu", () => {
    expect(assigneeOptions(getDb(), S.s1).map((o) => o.value)).toEqual([U.commanderS1, U.managerHn, U.admin]);
    expect(assigneeOptions(getDb(), S.s5).map((o) => o.value)).toEqual([U.admin]);
    expect(assigneeOptions(getDb(), S.s4).map((o) => o.value)).toEqual([U.managerHn, U.admin]);
  });
  it("token khảo sát không mở được trang báo cáo /r", () => {
    expect(resolveAccessToken(getDb(), DEMO_TOKENS.surveyOpen, new Date(DEMO_NOW))).toBeNull();
  });
});
```

Chạy `corepack pnpm test tests/unit/action-items.test.ts` → FAIL. Viết:

`src/lib/data/scope.ts`:

```diff
@@ -39 +39,11 @@
 }
+
+/** Dự án: chi nhánh quản lý + các mục tiêu đã hoặc đang thuộc dự án (dự án đã kết thúc vẫn xem được) */
+export function projectTarget(db: Db, projectId: ID): ScopeTarget {
+  return { branchId: db.projects.find((p) => p.id === projectId)?.branchId ?? "", siteIds: db.projectSites.filter((x) => x.projectId === projectId).map((x) => x.siteId) };
+}
+
+/** Khách hàng: chi nhánh phụ trách + mọi mục tiêu của KH */
+export function customerTarget(db: Db, customerId: ID): ScopeTarget {
+  return { branchId: db.customers.find((c) => c.id === customerId)?.branchId ?? "", siteIds: db.sites.filter((s) => s.customerId === customerId).map((s) => s.id) };
+}
```

`src/lib/data/outbox.ts`:

```ts
import { toIsoVn } from "@/lib/domain/time";
import type { ID, OutboxMessage } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";

/** "Gửi" email = ghi vào hộp thư đi giả. Không gọi dịch vụ ngoài. Hàm nội bộ: nơi gọi đã kiểm quyền. */
export function sendOutbox(db: Db, msg: Omit<OutboxMessage, "id" | "createdAt">, now: Date): OutboxMessage {
  const full: OutboxMessage = { ...msg, id: nextId("ob"), createdAt: toIsoVn(now) };
  db.outbox.push(full);
  return full;
}

/** Mới nhất trước. relatedId: id lời mời khảo sát, hoặc "<siteId>:<weekStart>" với nhắc báo cáo tuần */
export function outboxFor(db: Db, relatedType: OutboxMessage["relatedType"], relatedId: ID): OutboxMessage[] {
  return db.outbox.filter((m) => m.relatedType === relatedType && m.relatedId === relatedId).reverse();
}
```

`src/lib/data/action-items.ts`:

```ts
import {
  ACTION_SOURCE_LABEL, ACTION_STATUS_LABEL, actionCode, allowedTransitions, carriedWeeks, isActive, isOverdue, pickDefaultAssignee,
} from "@/lib/domain/action-item";
import { actionItemSchema, actionStatusSchema, reassignSchema } from "@/lib/domain/action-schema";
import { formatDate } from "@/lib/domain/format";
import { can, inScope, ROLE_LABEL } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ActionItem, ActionSource, ActionStatus, ID, ISODate, ISODateTime } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { siteTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface ActionItemRow {
  id: ID; code: string; title: string; description: string; sourceType: ActionSource; sourceLabel: string; sourceHref: string | null;
  siteId: ID; siteName: string; assigneeUserId: ID; assigneeName: string; dueDate: ISODate; status: ActionStatus; overdue: boolean;
  createdAt: ISODateTime; closedAt: ISODateTime | null; resolution: string | null; carriedWeeks: number; canUpdate: boolean; canManage: boolean;
}
export interface ActionItemFilter { siteId?: ID; sourceType?: ActionSource; statuses?: ActionStatus[]; incidentId?: ID; weeklyReportId?: ID; surveyResponseId?: ID; mine?: boolean }
/** Nguồn của việc; mục tiêu luôn bắt buộc (ERD: action_item.site_id) */
export interface ActionItemLink { siteId: ID; sourceType: ActionSource; projectId?: ID | null; incidentId?: ID; weeklyReportId?: ID; surveyAnswerId?: ID }

function rights(ctx: Ctx, it: ActionItem): { canManage: boolean; canUpdate: boolean } {
  const canManage = can(ctx.user, "action.manage") && inScope(ctx.user.scope, siteTarget(ctx.db, it.siteId));
  return { canManage, canUpdate: canManage || (can(ctx.user, "action.update") && it.assigneeUserId === ctx.user.id) };
}

function responseIdOf(db: Db, answerId: ID): ID | null {
  return db.surveyResponses.find((r) => r.answers.some((a) => a.id === answerId))?.id ?? null;
}

function sourceHref(ctx: Ctx, it: ActionItem): string | null {
  if (it.incidentId) return can(ctx.user, "incident.read") ? `/su-co/${it.incidentId}` : null;
  if (it.weeklyReportId) return can(ctx.user, "weekly_report.read") ? `/bao-cao-tuan/${it.weeklyReportId}` : null;
  if (it.surveyAnswerId && can(ctx.user, "survey.read")) return `/khao-sat/phan-hoi/${responseIdOf(ctx.db, it.surveyAnswerId)}`;
  return null;
}

function toRow(ctx: Ctx, it: ActionItem): ActionItemRow {
  const { db } = ctx;
  return {
    id: it.id, code: it.code, title: it.title, description: it.description, sourceType: it.sourceType, sourceLabel: ACTION_SOURCE_LABEL[it.sourceType], sourceHref: sourceHref(ctx, it),
    siteId: it.siteId, siteName: db.sites.find((s) => s.id === it.siteId)?.name ?? "", assigneeUserId: it.assigneeUserId, assigneeName: db.users.find((u) => u.id === it.assigneeUserId)?.displayName ?? "",
    dueDate: it.dueDate, status: it.status, overdue: isOverdue(it, toVnDate(ctx.now)), createdAt: it.createdAt, closedAt: it.closedAt, resolution: it.resolution,
    carriedWeeks: carriedWeeks(it.id, db.weeklyReports), ...rights(ctx, it),
  };
}

const ORDER: Record<ActionStatus, number> = { open: 0, in_progress: 0, done: 1, cancelled: 2 };

/** Việc trong phạm vi đang xem. Quá hạn trước, rồi việc còn mở theo hạn gần nhất, việc đã đóng mới nhất trước. */
export function listActionItems(ctx: Ctx, f: ActionItemFilter = {}): ActionItemRow[] {
  requirePerm(ctx, "action.read");
  const answerIds = f.surveyResponseId ? new Set(ctx.db.surveyResponses.find((r) => r.id === f.surveyResponseId)?.answers.map((a) => a.id)) : null;
  return ctx.db.actionItems
    .filter((it) => inScope(ctx.scope, siteTarget(ctx.db, it.siteId))
      && (!f.siteId || it.siteId === f.siteId) && (!f.sourceType || it.sourceType === f.sourceType) && (!f.statuses || f.statuses.includes(it.status))
      && (!f.incidentId || it.incidentId === f.incidentId) && (!f.weeklyReportId || it.weeklyReportId === f.weeklyReportId)
      && (!answerIds || (it.surveyAnswerId !== null && answerIds.has(it.surveyAnswerId))) && (!f.mine || it.assigneeUserId === ctx.user.id))
    .map((it) => toRow(ctx, it))
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || ORDER[a.status] - ORDER[b.status]
      || (ORDER[a.status] === 0 ? a.dueDate.localeCompare(b.dueDate) : (b.closedAt ?? "").localeCompare(a.closedAt ?? "")) || a.code.localeCompare(b.code));
}

/** Tài khoản nhận việc được của một mục tiêu: chỉ huy mục tiêu, quản lý chi nhánh (của mục tiêu hoặc của KH), quản trị */
export function assigneeOptions(db: Db, siteId: ID): { value: ID; label: string }[] {
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) return [];
  const branches = [site.branchId, db.customers.find((c) => c.id === site.customerId)?.branchId];
  const rank = (role: string) => ["site_commander", "branch_manager", "admin"].indexOf(role);
  return db.users
    .filter((u) => u.role === "admin" || (u.role === "branch_manager" && branches.includes(u.scope.branchId)) || (u.role === "site_commander" && u.scope.siteId === siteId))
    .sort((a, b) => rank(a.role) - rank(b.role)).map((u) => ({ value: u.id, label: `${u.displayName} (${ROLE_LABEL[u.role]})` }));
}

export function defaultAssignee(db: Db, siteId: ID): ID {
  const site = db.sites.find((s) => s.id === siteId);
  if (!site) throw new NotFoundError("Không tìm thấy mục tiêu.");
  return pickDefaultAssignee({ users: db.users, siteId, siteBranchId: site.branchId, customerBranchId: db.customers.find((c) => c.id === site.customerId)?.branchId ?? site.branchId });
}

/**
 * Ghi một việc, KHÔNG kiểm quyền. Chỉ gọi từ hàm data đã kiểm quyền (nộp báo cáo tuần) hoặc từ trang KH đã kiểm token (khảo sát).
 * `userId` null = hệ thống/khách hàng.
 */
export function insertActionItem(db: Db, input: ActionItemLink & { title: string; description: string; assigneeUserId: ID; dueDate: ISODate; userId: ID | null }, now: Date): ActionItem {
  const max = db.actionItems.reduce((m, a) => Math.max(m, Number(a.code.slice(3))), 0);
  const it: ActionItem = {
    id: nextId("ai"), code: actionCode(max + 1), sourceType: input.sourceType, incidentId: input.incidentId ?? null, weeklyReportId: input.weeklyReportId ?? null, surveyAnswerId: input.surveyAnswerId ?? null,
    siteId: input.siteId, projectId: input.projectId !== undefined ? input.projectId : db.projectSites.find((p) => p.siteId === input.siteId && p.toDate === null)?.projectId ?? null,
    title: input.title, description: input.description, assigneeUserId: input.assigneeUserId, createdBy: input.userId, createdAt: toIsoVn(now), dueDate: input.dueDate,
    status: "open", startedAt: null, closedAt: null, closedBy: null, resolution: null, carriedFromId: null,
  };
  db.actionItems.push(it);
  const assignee = db.users.find((u) => u.id === it.assigneeUserId)?.displayName ?? "";
  recordAudit(db, { userId: input.userId, action: "action_item.create", entityType: "action_item", entityId: it.id, summary: `Giao việc ${it.code} cho ${assignee}: ${it.title}`, before: null, after: { ...it } });
  return it;
}

function checkAssignee(ctx: Ctx, siteId: ID, v: { assigneeUserId: ID; dueDate: ISODate }): Record<string, string> | null {
  const today = toVnDate(ctx.now);
  const errors: Record<string, string> = {};
  if (!assigneeOptions(ctx.db, siteId).some((o) => o.value === v.assigneeUserId)) errors.assigneeUserId = "Người này không phụ trách mục tiêu";
  if (v.dueDate < today) errors.dueDate = `Hạn không được trước hôm nay (${formatDate(today)})`;
  return Object.keys(errors).length ? errors : null;
}

export function createActionItem(ctx: Ctx, raw: unknown, link: ActionItemLink): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "action.manage");
  assertSiteInScope(ctx, link.siteId);
  const parsed = actionItemSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const fieldErrors = checkAssignee(ctx, link.siteId, parsed.data);
  if (fieldErrors) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const it = insertActionItem(ctx.db, { ...link, ...parsed.data, userId: ctx.user.id }, ctx.now);
  return { ok: true, data: { id: it.id, code: it.code } };
}

function findItem(ctx: Ctx, id: ID): ActionItem {
  const it = ctx.db.actionItems.find((x) => x.id === id);
  if (!it) throw new NotFoundError("Không tìm thấy việc cần xử lý.");
  assertSiteInScope(ctx, it.siteId);
  return it;
}

export function setActionItemStatus(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.read");
  const it = findItem(ctx, id);
  const r = rights(ctx, it);
  if (!r.canUpdate) throw new ForbiddenError();
  const parsed = actionStatusSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { status, resolution } = parsed.data;
  if (!allowedTransitions(it.status, r.canManage ? "manage" : "update").includes(status)) return { ok: false, error: `Không chuyển được từ "${ACTION_STATUS_LABEL[it.status]}" sang "${ACTION_STATUS_LABEL[status]}".` };
  const before = { status: it.status, resolution: it.resolution };
  const nowIso = toIsoVn(ctx.now);
  it.status = status;
  if (isActive(it)) Object.assign(it, { closedAt: null, closedBy: null, resolution: null, startedAt: status === "in_progress" ? it.startedAt ?? nowIso : null });
  else Object.assign(it, { closedAt: nowIso, closedBy: ctx.user.id, resolution, startedAt: it.startedAt ?? nowIso });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "action_item.status", entityType: "action_item", entityId: id, summary: `${it.code}: ${ACTION_STATUS_LABEL[before.status]} → ${ACTION_STATUS_LABEL[status]}`, before, after: { status: it.status, resolution: it.resolution } });
  return { ok: true, data: undefined };
}

export function reassignActionItem(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.manage");
  const it = findItem(ctx, id);
  if (!isActive(it)) return { ok: false, error: "Việc đã đóng. Mở lại trước khi giao người khác." };
  const parsed = reassignSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const fieldErrors = checkAssignee(ctx, it.siteId, parsed.data);
  if (fieldErrors) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const before = { assigneeUserId: it.assigneeUserId, dueDate: it.dueDate };
  Object.assign(it, parsed.data);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "action_item.reassign", entityType: "action_item", entityId: id, summary: `${it.code}: giao ${ctx.db.users.find((u) => u.id === it.assigneeUserId)?.displayName}, hạn ${formatDate(it.dueDate)}`, before, after: { ...parsed.data } });
  return { ok: true, data: undefined };
}
```

Chạy lại → PASS (7 test).

- [ ] **Step 8: Việc cần làm trên app (test trước)**

`tests/unit/todos.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { guardTodos } from "@/lib/data/todos";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

describe("guardTodos (Việc cần làm trên app)", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chỉ huy: báo cáo tuần trước quá hạn đứng đầu, link tới form của tuần đó", () => {
    const [first] = guardTodos(ctxFor(IDS.users.commanderS1));
    expect(first).toMatchObject({ kind: "weekly_report", tone: "overdue", href: "/m/bao-cao-tuan/2026-11-30", title: "Nộp báo cáo tuần 30/11 – 06/12/2026", detail: "Quá hạn từ 12:00 07/12/2026" });
  });
  it("từ thứ Sáu có thêm báo cáo tuần này; nộp rồi thì hết", () => {
    setNow("2026-12-11T08:00:00+07:00");
    const weekly = () => guardTodos(ctxFor(IDS.users.commanderS1)).filter((t) => t.kind === "weekly_report").map((t) => [t.href, t.tone]);
    expect(weekly()).toEqual([["/m/bao-cao-tuan/2026-11-30", "overdue"], ["/m/bao-cao-tuan/2026-12-07", "normal"]]);
    const r = getDb().weeklyReports.find((x) => x.siteId === IDS.sites.s2 && x.weekStart === "2026-11-30")!;
    getDb().weeklyReports.push({ ...r, id: "wr-x", siteId: IDS.sites.s1 });
    expect(weekly()).toEqual([["/m/bao-cao-tuan/2026-12-07", "normal"]]);
  });
  it("bảo vệ: khóa học chưa xong có hạn; không có báo cáo tuần; hạn gần nhất trước", () => {
    const todos = guardTodos(ctxFor(IDS.users.guardS1));
    expect(todos.every((t) => t.kind === "lesson")).toBe(true);
    expect(todos[0]).toMatchObject({ href: `/m/hoc-tap/${DOT2.enrollmentPc01}`, title: "Học: Phòng cháy chữa cháy cơ bản", detail: "Hạn 17/12/2026", tone: "normal" });
    setNow("2026-12-18T08:00:00+07:00");
    expect(guardTodos(ctxFor(IDS.users.guardS1))[0]).toMatchObject({ href: `/m/hoc-tap/${DOT2.enrollmentPc01}`, tone: "overdue", detail: "Quá hạn từ 17/12/2026" });
  });
});
```

Chạy → FAIL. Viết:

`src/lib/data/todos.ts`:

```ts
import { formatDate } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { addDays, diffDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { ID, ISODate } from "@/lib/domain/types";
import { WEEKLY_DUE_HOUR, weeklyState, weekLabel } from "@/lib/domain/weekly-report";
import { guardSiteId } from "./guard";
import type { Ctx } from "./types";

/** tone: overdue = quá hạn · due = hạn trong 2 ngày · normal. due chỉ để sắp xếp */
export interface Todo { id: ID; kind: "weekly_report" | "lesson"; title: string; detail: string; href: string; tone: "overdue" | "due" | "normal"; due: ISODate }

const RANK: Record<Todo["tone"], number> = { overdue: 0, due: 1, normal: 2 };

/** "Việc cần làm" của màn Hôm nay trên app */
export function guardTodos(ctx: Ctx): Todo[] {
  const siteId = guardSiteId(ctx);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const todos: Todo[] = [];
  if (can(ctx.user, "weekly_report.submit")) {
    const thisWeek = weekStartOf(today);
    for (const w of [addDays(thisWeek, -7), thisWeek]) {
      const state = weeklyState(db.weeklyReports.find((r) => r.siteId === siteId && r.weekStart === w) ?? null, w, ctx.now);
      if (state !== "overdue" && state !== "draft" && state !== "not_started") continue;
      const dueDate = addDays(w, 7);
      const due = `${WEEKLY_DUE_HOUR} ${formatDate(dueDate)}`;
      todos.push({
        id: `tuan-${w}`, kind: "weekly_report", title: `Nộp báo cáo tuần ${weekLabel(w)}`, detail: state === "overdue" ? `Quá hạn từ ${due}` : `Hạn ${due}`,
        href: `/m/bao-cao-tuan/${w}`, tone: state === "overdue" ? "overdue" : diffDays(today, dueDate) <= 2 ? "due" : "normal", due: dueDate,
      });
    }
  }
  if (can(ctx.user, "training.learn")) {
    for (const e of db.enrollments) {
      if (e.employeeId !== ctx.user.employeeId || (e.status !== "assigned" && e.status !== "in_progress")) continue;
      const course = db.trainingCourses.find((c) => c.id === e.courseId);
      if (!course || course.status !== "published") continue;
      const late = e.dueDate !== null && e.dueDate < today;
      todos.push({
        id: e.id, kind: "lesson", title: `Học: ${course.name}`, detail: !e.dueDate ? "Không có hạn" : late ? `Quá hạn từ ${formatDate(e.dueDate)}` : `Hạn ${formatDate(e.dueDate)}`,
        href: `/m/hoc-tap/${e.id}`, tone: late ? "overdue" : e.dueDate && diffDays(today, e.dueDate) <= 2 ? "due" : "normal", due: e.dueDate ?? "9999-12-31",
      });
    }
  }
  return todos.sort((a, b) => RANK[a.tone] - RANK[b.tone] || a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}
```

Chạy lại → PASS (3 test).

- [ ] **Step 9: Pattern UI dùng chung (test trước)**

`tests/component/action-item-list.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActionItemList } from "@/components/patterns/action-item-list";
import type { ActionItemRow } from "@/lib/data/action-items";

const setStatus = vi.fn<(id: string, values: unknown) => Promise<{ ok: true; data: undefined }>>(async () => ({ ok: true, data: undefined }));
vi.mock("@/app/actions/action-items", () => ({ setActionItemStatusAction: (id: string, v: unknown) => setStatus(id, v), reassignActionItemAction: vi.fn(), createManualActionItemAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const row = (over: Partial<ActionItemRow> = {}): ActionItemRow => ({
  id: "ai-1", code: "VX-0001", title: "Thay bóng đèn", description: "", sourceType: "incident", sourceLabel: "Sự cố", sourceHref: "/su-co/inc-1", siteId: "s-01", siteName: "An Phú Tower",
  assigneeUserId: "u", assigneeName: "Chỉ huy A", dueDate: "2026-12-09", status: "open", overdue: true, createdAt: "2026-12-01T08:00:00+07:00", closedAt: null, resolution: null, carriedWeeks: 2, canUpdate: true, canManage: false, ...over,
});

describe("ActionItemList", () => {
  beforeEach(() => setStatus.mockClear());
  it("hiện trạng thái, quá hạn, số tuần tồn và nguồn", () => {
    render(<ActionItemList items={[row()]} empty="Chưa có việc." showSource />);
    const r = screen.getByTestId("viec-VX-0001");
    expect(r).toHaveTextContent("Quá hạn");
    expect(r).toHaveTextContent("Tồn 2 tuần");
    expect(within(r).getByRole("link", { name: "Sự cố" })).toHaveAttribute("href", "/su-co/inc-1");
  });
  it("bấm Bắt đầu gửi trạng thái; Hoàn thành bắt ghi kết quả", async () => {
    render(<ActionItemList items={[row()]} empty="" />);
    await userEvent.click(screen.getByRole("button", { name: "Bắt đầu VX-0001" }));
    expect(setStatus).toHaveBeenCalledWith("ai-1", { status: "in_progress", resolution: "" });
    setStatus.mockClear();
    await userEvent.click(screen.getByRole("button", { name: "Hoàn thành VX-0001" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hoàn thành" }));
    expect(await screen.findByText("Ghi kết quả xử lý (ít nhất 5 ký tự)")).toBeVisible();
    expect(setStatus).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Kết quả xử lý/), "Đã thay 3 bóng");
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hoàn thành" }));
    expect(setStatus).toHaveBeenCalledWith("ai-1", { status: "done", resolution: "Đã thay 3 bóng" });
  });
  it("người chỉ xem không có nút; người được giao không có Hủy việc; quản lý có", () => {
    const { rerender } = render(<ActionItemList items={[row({ canUpdate: false })]} empty="" />);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<ActionItemList items={[row()]} empty="" />);
    expect(screen.queryByRole("button", { name: /Hủy việc/ })).toBeNull();
    rerender(<ActionItemList items={[row({ canManage: true })]} empty="" />);
    expect(screen.getByRole("button", { name: "Hủy việc VX-0001" })).toBeVisible();
    rerender(<ActionItemList items={[row({ canManage: true, status: "done", overdue: false, resolution: "Xong rồi" })]} empty="" />);
    expect(screen.getByRole("button", { name: "Mở lại VX-0001" })).toBeVisible();
    expect(screen.getByText("Xong rồi")).toBeVisible();
  });
  it("danh sách rỗng hiện câu trống", () => {
    render(<ActionItemList items={[]} empty="Chưa giao việc nào." />);
    expect(screen.getByText("Chưa giao việc nào.")).toBeVisible();
  });
});
```

`tests/component/link-tabs.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { LinkTabs } from "@/components/patterns/link-tabs";

it("LinkTabs là điều hướng, mục đang mở có aria-current", () => {
  render(<LinkTabs label="Đào tạo" tabs={[{ href: "/dao-tao", label: "Lộ trình", active: true }, { href: "/dao-tao/khoa-hoc", label: "Khóa học", active: false, count: 5 }]} />);
  expect(screen.getByRole("navigation", { name: "Đào tạo" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Lộ trình" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Khóa học (5)" })).not.toHaveAttribute("aria-current");
});
```

`tests/component/todo-list.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { TodoList } from "@/components/mobile/todo-list";

it("mỗi việc là một link cao ≥ 48px, quá hạn có nhãn chữ", () => {
  render(<TodoList todos={[{ id: "a", kind: "weekly_report", title: "Nộp báo cáo tuần", detail: "Quá hạn từ 12:00 07/12/2026", href: "/m/bao-cao-tuan/2026-11-30", tone: "overdue", due: "2026-12-07" }]} />);
  const link = screen.getByRole("link", { name: /Nộp báo cáo tuần/ });
  expect(link).toHaveAttribute("href", "/m/bao-cao-tuan/2026-11-30");
  expect(link.className).toContain("min-h-12");
  expect(link).toHaveTextContent("Quá hạn từ 12:00 07/12/2026");
});
it("không có việc", () => {
  render(<TodoList todos={[]} />);
  expect(screen.getByText("Không có việc nào đang chờ.")).toBeVisible();
});
```

Chạy `corepack pnpm test tests/component/action-item-list.test.tsx tests/component/link-tabs.test.tsx tests/component/todo-list.test.tsx` → FAIL. Viết:

`src/app/actions/action-items.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { createActionItem, reassignActionItem, setActionItemStatus } from "@/lib/data/action-items";

// Việc cần xử lý hiện ở nhiều màn (sự cố, báo cáo tuần, khảo sát, mục tiêu, app) nên làm mới toàn bộ layout
export async function setActionItemStatusAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => setActionItemStatus(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function reassignActionItemAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => reassignActionItem(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
/** "Thêm việc" không gắn nguồn: form có thêm ô mục tiêu */
export async function createManualActionItemAction(values: Record<string, unknown>) {
  const { siteId, ...rest } = values;
  if (typeof siteId !== "string" || !siteId) return { ok: false as const, error: "Chọn mục tiêu", fieldErrors: { siteId: "Chọn mục tiêu" } };
  const res = await withCtx((ctx) => createActionItem(ctx, rest, { siteId, sourceType: "manual" }));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
```

`src/components/patterns/business-status.ts`:

```ts
import { ACTION_STATUS_LABEL } from "@/lib/domain/action-item";
import type { ActionStatus, CourseStatus, Customer, EnrollmentStatus, Incident, Project } from "@/lib/domain/types";
import type { WeeklyState } from "@/lib/domain/weekly-report";
import type { Tone } from "./status-config";

/** Nhãn + tone cho StatusChip của các đối tượng Đợt 2. "unsafe" (nhãn đặc) chỉ dành cho mức nghiêm trọng. */
export interface ChipMeta { label: string; tone: Tone }

export const ACTION_STATUS_META: Record<ActionStatus, ChipMeta> = {
  open: { label: ACTION_STATUS_LABEL.open, tone: "upcoming" }, in_progress: { label: ACTION_STATUS_LABEL.in_progress, tone: "pending-sync" },
  done: { label: ACTION_STATUS_LABEL.done, tone: "on-time" }, cancelled: { label: ACTION_STATUS_LABEL.cancelled, tone: "upcoming" },
};
export const OVERDUE_META: ChipMeta = { label: "Quá hạn", tone: "missed" };
export const INCIDENT_STATUS_META: Record<Incident["status"], ChipMeta> = {
  open: { label: "Mới", tone: "late" }, in_progress: { label: "Đang xử lý", tone: "pending-sync" }, resolved: { label: "Đã xử lý", tone: "on-time" },
};
export const SEVERITY_META: Record<Incident["severity"], ChipMeta> = {
  low: { label: "Thấp", tone: "upcoming" }, medium: { label: "Trung bình", tone: "late" }, high: { label: "Cao", tone: "unsafe" },
};
export const WEEKLY_STATE_META: Record<WeeklyState, ChipMeta> = {
  not_open: { label: "Chưa mở", tone: "upcoming" }, not_started: { label: "Chưa nộp", tone: "late" }, draft: { label: "Nháp", tone: "late" },
  overdue: { label: "Quá hạn", tone: "missed" }, submitted: { label: "Chờ duyệt", tone: "pending-sync" }, reviewed: { label: "Đã duyệt", tone: "on-time" },
};
export const ENROLLMENT_STATUS_META: Record<EnrollmentStatus, ChipMeta> = {
  assigned: { label: "Chưa học", tone: "upcoming" }, in_progress: { label: "Đang học", tone: "pending-sync" },
  passed: { label: "Đạt", tone: "on-time" }, failed: { label: "Chưa đạt", tone: "missed" },
};
export const COURSE_STATUS_META: Record<CourseStatus, ChipMeta> = {
  draft: { label: "Đang soạn", tone: "upcoming" }, published: { label: "Đã phát hành", tone: "on-time" }, archived: { label: "Đã lưu trữ", tone: "upcoming" },
};
export type InvitationState = "sent" | "answered" | "expired" | "revoked";
export const INVITATION_STATE_META: Record<InvitationState, ChipMeta> = {
  sent: { label: "Chờ trả lời", tone: "pending-sync" }, answered: { label: "Đã trả lời", tone: "on-time" }, expired: { label: "Hết hạn", tone: "missed" }, revoked: { label: "Đã thu hồi", tone: "upcoming" },
};
export const PASS_META: Record<"pass" | "fail", ChipMeta> = { pass: { label: "Đạt", tone: "on-time" }, fail: { label: "Không đạt", tone: "missed" } };
export const PROJECT_STATUS_META: Record<Project["status"], ChipMeta> = {
  planned: { label: "Sắp triển khai", tone: "upcoming" }, active: { label: "Đang chạy", tone: "on-time" }, ended: { label: "Đã kết thúc", tone: "upcoming" },
};
export const CUSTOMER_STATUS_META: Record<Customer["status"], ChipMeta> = { active: { label: "Đang hợp tác", tone: "on-time" }, inactive: { label: "Ngừng hợp tác", tone: "upcoming" } };
```

`src/components/patterns/link-tabs.tsx`:

```tsx
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Tab chuyển trang cùng nhóm (mỗi tab một URL). Tab trong một bản ghi thì dùng RecordLayout. */
export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; label: string; active: boolean; count?: number }[] }) {
  return (
    <nav aria-label={label} className="no-print mb-4 overflow-x-auto border-b">
      <ul className="flex gap-4">
        {tabs.map((t) => (
          <li key={t.href}>
            <Link href={t.href} aria-current={t.active ? "page" : undefined}
              className={cn("-mb-px inline-flex h-10 items-center border-b-2 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                t.active ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t.count === undefined ? t.label : `${t.label} (${t.count})`}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
```

`src/components/patterns/action-item-controls.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setActionItemStatusAction } from "@/app/actions/action-items";
import { Button } from "@/components/ui/button";
import type { ActionItemRow } from "@/lib/data/action-items";
import { allowedTransitions } from "@/lib/domain/action-item";
import { FormDialog } from "./form-dialog";
import { SchemaForm } from "./schema-form";

/** Nút chuyển trạng thái một việc. Tên nút kèm mã việc để trình đọc màn hình phân biệt được các dòng. */
export function ActionItemControls({ item }: { item: Pick<ActionItemRow, "id" | "code" | "title" | "status" | "canUpdate" | "canManage"> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!item.canUpdate) return null;
  const next = allowedTransitions(item.status, item.canManage ? "manage" : "update");
  const move = (status: "open" | "in_progress", done: string) => start(async () => {
    const res = await setActionItemStatusAction(item.id, { status, resolution: "" });
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(done);
    router.refresh();
  });
  const closed = item.status === "done" || item.status === "cancelled";
  return (
    <div className="no-print flex flex-wrap gap-1.5">
      {next.includes("in_progress") && <Button size="sm" variant="outline" disabled={pending} aria-label={`Bắt đầu ${item.code}`} onClick={() => move("in_progress", "Đã chuyển sang Đang xử lý")}>Bắt đầu</Button>}
      {next.includes("done") && (
        <FormDialog title="Hoàn thành việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="outline" aria-label={`Hoàn thành ${item.code}`}>Hoàn thành</Button>}>
          <SchemaForm schemaKey="actionDone" fields={[{ name: "resolution", label: "Kết quả xử lý", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "done" })} submitLabel="Hoàn thành" successMessage="Đã hoàn thành việc" />
        </FormDialog>
      )}
      {next.includes("cancelled") && (
        <FormDialog title="Hủy việc" description={`${item.code} · ${item.title}`} trigger={<Button size="sm" variant="ghost" aria-label={`Hủy việc ${item.code}`}>Hủy việc</Button>}>
          <SchemaForm schemaKey="actionCancel" fields={[{ name: "resolution", label: "Lý do hủy", type: "textarea", required: true }]} defaults={{ resolution: "" }}
            action={(v) => setActionItemStatusAction(item.id, { ...v, status: "cancelled" })} submitLabel="Hủy việc" successMessage="Đã hủy việc" />
        </FormDialog>
      )}
      {closed && next.includes("open") && <Button size="sm" variant="ghost" disabled={pending} aria-label={`Mở lại ${item.code}`} onClick={() => move("open", "Đã mở lại việc")}>Mở lại</Button>}
    </div>
  );
}
```

`src/components/patterns/action-item-list.tsx`:

```tsx
import Link from "next/link";
import type { ActionItemRow } from "@/lib/data/action-items";
import { formatDate } from "@/lib/domain/format";
import { ActionItemControls } from "./action-item-controls";
import { ACTION_STATUS_META, OVERDUE_META } from "./business-status";
import { StatusChip } from "./status-chip";

/** Danh sách việc nhúng trong trang chi tiết (sự cố, báo cáo tuần, phản hồi khảo sát) */
export function ActionItemList({ items, empty, showSource, showSite }: { items: ActionItemRow[]; empty: string; showSource?: boolean; showSite?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="surface-frame divide-y">
      {items.map((it) => (
        <li key={it.id} data-testid={`viec-${it.code}`} className="flex flex-wrap items-start justify-between gap-3 p-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-medium"><span className="mr-2 font-mono text-xs text-muted-foreground">{it.code}</span>{it.title}</p>
            {it.description && <p className="text-[13px] text-muted-foreground">{it.description}</p>}
            <p className="text-[13px] text-muted-foreground">{showSite && `${it.siteName} · `}{it.assigneeName} · Hạn {formatDate(it.dueDate)}
              {showSource && <> · {it.sourceHref ? <Link className="text-accent-foreground underline" href={it.sourceHref}>{it.sourceLabel}</Link> : it.sourceLabel}</>}</p>
            {it.resolution && <p className="text-[13px]"><span className="text-muted-foreground">Kết quả: </span><span>{it.resolution}</span></p>}
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {it.carriedWeeks > 0 && <span className="text-[13px] text-warning-fg">Tồn {it.carriedWeeks} tuần</span>}
              {it.overdue && <StatusChip {...OVERDUE_META} />}
              <StatusChip {...ACTION_STATUS_META[it.status]} />
            </div>
            <ActionItemControls item={it} />
          </div>
        </li>
      ))}
    </ul>
  );
}
```

`src/components/patterns/outbox-preview.tsx`:

```tsx
import Link from "next/link";
import { formatDateTime } from "@/lib/domain/format";
import type { OutboxMessage } from "@/lib/domain/types";

/** Xem email trong hộp thư đi giả (Q18). Trang gọi phải kiểm quyền: linkPath mở được trang của khách hàng. */
export function OutboxPreview({ message, showLink = true }: { message: OutboxMessage; showLink?: boolean }) {
  return (
    <article aria-label={message.subject} data-testid="thu-di" className="surface-frame space-y-3 p-4">
      <header className="space-y-1 border-b pb-3">
        <p className="text-sm font-semibold">{message.subject}</p>
        <p className="text-[13px] text-muted-foreground">Gửi {message.toName} ({message.toAddress}) · {formatDateTime(message.createdAt)}</p>
      </header>
      <p className="text-sm whitespace-pre-line">{message.body}</p>
      {showLink && message.linkPath && <Link className="text-sm text-accent-foreground underline" href={message.linkPath} target="_blank" rel="noreferrer">Mở link trong thư</Link>}
      <p className="text-xs text-muted-foreground">Bản demo không gửi email thật. Thư chỉ lưu trong hệ thống.</p>
    </article>
  );
}
```

`src/components/mobile/todo-list.tsx`:

```tsx
import Link from "next/link";
import { ChevronRight, ClipboardList, GraduationCap } from "lucide-react";
import type { Todo } from "@/lib/data/todos";
import { cn } from "@/lib/utils";

const DETAIL: Record<Todo["tone"], string> = { overdue: "font-medium text-destructive", due: "text-warning-fg", normal: "text-muted-foreground" };

export function TodoList({ todos }: { todos: Todo[] }) {
  if (todos.length === 0) return <p className="surface-frame p-4 text-muted-foreground">Không có việc nào đang chờ.</p>;
  return (
    <ul className="space-y-2">
      {todos.map((t) => {
        const Icon = t.kind === "lesson" ? GraduationCap : ClipboardList;
        return (
          <li key={t.id} data-testid="viec-can-lam-item">
            <Link href={t.href} className="surface-frame flex min-h-12 items-center gap-3 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1"><span className="block font-medium">{t.title}</span><span className={cn("block text-sm", DETAIL[t.tone])}>{t.detail}</span></span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
```

Chạy lại → PASS (7 test).

- [ ] **Step 10: Màn Hôm nay và 5 trang tạm**

`src/app/m/(app)/page.tsx`:

```diff
@@ -3,2 +3,3 @@
 import { Countdown } from "@/components/mobile/countdown";
+import { TodoList } from "@/components/mobile/todo-list";
 import { StatusChip } from "@/components/patterns/status-chip";
@@ -7,2 +8,3 @@
 import { guardPage } from "@/lib/data/page-guard";
+import { guardTodos } from "@/lib/data/todos";
 import { formatTime } from "@/lib/domain/format";
@@ -17,2 +19,3 @@
   const t = guardPage(() => guardToday(ctx));
+  const todos = guardTodos(ctx);
   const serverNow = ctx.now.getTime();
@@ -67,3 +70,4 @@
         <h2 id="viec-can-lam" className="text-base font-semibold">Việc cần làm</h2>
-        <p className="surface-frame p-4 text-muted-foreground">Vào/ra ca có ở đợt 3; bài học bắt buộc và báo cáo tuần của chỉ huy có ở đợt 2.</p>
+        <TodoList todos={todos} />
+        <p className="text-sm text-muted-foreground">Vào/ra ca có ở đợt 3.</p>
       </section>
```

Trang tạm giúp menu không trỏ vào trang "đợt 2" cũ. Năm file giống nhau, khác tiêu đề và quyền. Bản của `/su-co`:

`src/app/(admin)/su-co/page.tsx`:

```tsx
import { EmptyState } from "@/components/patterns/empty-state";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";

export const metadata = { title: "Sự cố & việc cần xử lý" };

export default async function Page() {
  await getCtx("incident.read");
  return (<><PageHeader title="Sự cố & việc cần xử lý" /><EmptyState title="Màn đang được dựng" description="Màn này có trong đợt 2." /></>);
}
```

Bốn trang còn lại thay hai giá trị `title` và đối số của `getCtx`:

| File | `title` | `getCtx` |
|---|---|---|
| `src/app/(admin)/bao-cao-tuan/page.tsx` | `Báo cáo tuần` | `weekly_report.read` |
| `src/app/(admin)/dao-tao/page.tsx` | `Đào tạo` | `training.read` |
| `src/app/(admin)/khach-hang/page.tsx` | `Khách hàng` | `site.read` |
| `src/app/(admin)/khao-sat/page.tsx` | `Khảo sát` | `survey.read` |

- [ ] **Step 11: Gate và commit**

```bash
cd apps/web
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build \
  && E2E_PORT=3141 PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop --project=mobile
```

Kỳ vọng: tất cả PASS; test e2e cũ không phải sửa. `/m/hoc-tap` vẫn là "Học tập thuộc đợt 2" tới Task 4. Link `/m/bao-cao-tuan/<tuần>` và `/m/hoc-tap/<id>` trong "Việc cần làm" trả 404 tới khi gộp Task 3 và Task 4; ghi chú này vào báo cáo task.

```bash
git add -A && git commit -m "feat(dot-2): nền tảng — kiểu, seed, quyền, việc cần xử lý, hộp thư đi, pattern dùng chung

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Sự cố & việc cần xử lý

**Model gợi ý:** Opus. **Cổng e2e:** 3142. **Worktree:** `.superpowers/wt/d2-2`, nhánh `feat/dot-2-t2`. Chạy song song với Task 3–7.

**Files:**
- Create: `src/lib/domain/incident.ts`, `src/lib/data/incidents.ts`, `src/components/incidents/{action-board,action-table,incident-table}.tsx`
- Create: `src/app/(admin)/su-co/{actions.ts,moi/page.tsx,moi/incident-wizard.tsx,[id]/page.tsx}`
- Modify: `src/app/(admin)/su-co/page.tsx` (thay trang tạm)
- Test: `tests/unit/{incident-domain,incidents-data}.test.ts`, `tests/component/action-board.test.tsx`, `tests/e2e/incidents.spec.ts`

**Interfaces:**
- Consumes (Task 1): `listActionItems`, `createActionItem`, `assigneeOptions`, `defaultAssignee`, `setActionItemStatusAction`, `createManualActionItemAction`, `ActionItemRow`, `ActionItemList`, `ActionItemControls`, `LinkTabs`, `ACTION_STATUS_META`, `OVERDUE_META`, `INCIDENT_STATUS_META`, `SEVERITY_META`, `incidentReportSchema`, `resolveIncidentSchema`.
- Produces: `listIncidents(ctx): IncidentRow[]`, `getIncident(ctx, id): IncidentDetail`, route `/su-co`, `/su-co/[id]`, `/su-co/moi`. Không module khác import.

- [ ] **Step 1: Test trượt cho domain và data**

`tests/unit/incident-domain.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { INCIDENT_TYPES, incidentCode } from "@/lib/domain/incident";
import { incidentReportSchema } from "@/lib/domain/incident-schema";

const valid = {
  siteId: "s-01", patrolPointId: "", incidentType: INCIDENT_TYPES[0], severity: "high", occurredDate: "2026-12-10", occurredTime: "20:15",
  narrative: "Phát hiện xe máy bị mất tại bãi B1.", personsInvolved: "", witnesses: "", damage: "", actionsTaken: "", authoritiesNotified: "", attachments: [],
};

describe("sự cố", () => {
  it("mã hiển thị lấy phần số của id", () => {
    expect(incidentCode("inc-12")).toBe("SC-12");
  });
  it("loại sự cố có sẵn loại của luồng tuần tra", () => {
    expect(INCIDENT_TYPES).toContain("Không an toàn khi tuần tra");
  });
  it("bắt diễn biến, giờ đúng dạng, tối đa 5 tệp", () => {
    expect(incidentReportSchema.safeParse(valid).success).toBe(true);
    expect(incidentReportSchema.safeParse({ ...valid, narrative: "ngắn" }).success).toBe(false);
    expect(incidentReportSchema.safeParse({ ...valid, occurredTime: "25:00" }).success).toBe(false);
    expect(incidentReportSchema.safeParse({ ...valid, attachments: Array(6).fill("a.jpg") }).success).toBe(false);
  });
});
```

`tests/unit/incidents-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems, setActionItemStatus } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { assignIncidentAction, getIncident, incidentFormOptions, listIncidents, reportIncident, resolveIncident } from "@/lib/data/incidents";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const S = IDS.sites;
const input = {
  siteId: S.s1, patrolPointId: "pt-1-2", incidentType: "Mất trộm, mất tài sản", severity: "high", occurredDate: "2026-12-10", occurredTime: "20:15",
  narrative: "Khách báo mất xe máy tại bãi B1, camera thấy người lạ dắt xe.", personsInvolved: "", witnesses: "Anh An (bảo vệ)", damage: "01 xe máy", actionsTaken: "Phong tỏa lối ra", authoritiesNotified: "Công an phường", attachments: ["camera-b1.mp4"],
};
const report = (user: string, over: Record<string, unknown> = {}) => reportIncident(ctxFor(user), { ...input, ...over });

describe("data/incidents", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách theo phạm vi, mới nhất trước; nhân sự không có quyền", () => {
    const rows = listIncidents(ctxFor(U.managerHn));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => [S.s1, S.s2, S.s3].includes(r.siteId as never))).toBe(true);
    const times = rows.map((r) => Date.parse(r.occurredAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(() => listIncidents(ctxFor(U.hr))).toThrow(ForbiddenError);
  });
  it("chỉ huy báo sự cố của mục tiêu mình: lưu biên bản, người báo là hồ sơ nhân viên", () => {
    const res = report(U.commanderS1);
    if (!res.ok) throw new Error(res.error);
    const d = getIncident(ctxFor(U.commanderS1), res.data.id);
    expect(d.incident).toMatchObject({ status: "open", severity: "high", siteId: S.s1, projectId: IDS.projects.p1, occurredAt: "2026-12-10T20:15:00+07:00", submissionId: null });
    expect(d.incident.details).toMatchObject({ witnesses: "Anh An (bảo vệ)", attachments: ["camera-b1.mp4"] });
    expect(d.pointName).toBe("Bãi xe");
    expect(d.reporterName).toBe(ctxFor(U.commanderS1).user.displayName);
    expect(d.can).toEqual({ assign: false, resolve: false });
    expect(getDb().audit.some((a) => a.action === "incident.create" && a.entityId === res.data.id)).toBe(true);
    expect(() => report(U.commanderS1, { siteId: S.s2 })).toThrow(ForbiddenError);
  });
  it("quản trị không có hồ sơ: ghi tên tài khoản; giờ tương lai và điểm khác mục tiêu bị chặn", () => {
    const res = report(U.admin);
    if (!res.ok) throw new Error(res.error);
    expect(getIncident(ctxFor(U.admin), res.data.id).reporterName).toBe("Quản trị hệ thống");
    expect(report(U.admin, { occurredTime: "22:00" })).toMatchObject({ ok: false, fieldErrors: { occurredTime: "Thời điểm xảy ra không được sau hiện tại" } });
    expect(report(U.admin, { patrolPointId: "pt-2-1" })).toMatchObject({ ok: false, fieldErrors: { patrolPointId: "Điểm này không thuộc mục tiêu đã chọn" } });
    expect(report(U.admin, { incidentType: "Bịa ra" })).toMatchObject({ ok: false, fieldErrors: { incidentType: "Chọn loại sự cố" } });
  });
  it("báo → giao việc → đóng việc → đóng sự cố; còn việc mở thì không đóng được", () => {
    const res = report(U.commanderS1);
    const id = res.ok ? res.data.id : "";
    const mgr = ctxFor(U.managerHn);
    const assigned = assignIncidentAction(mgr, id, { title: "Trích xuất camera và báo công an", description: "", assigneeUserId: U.commanderS1, dueDate: "2026-12-12" });
    expect(assigned.ok).toBe(true);
    expect(getIncident(mgr, id).incident.status).toBe("in_progress");
    expect(resolveIncident(mgr, id, { resolution: "Đã xử lý xong" })).toEqual({ ok: false, error: "Còn 1 việc chưa xong. Hoàn thành hoặc hủy các việc trước khi đóng sự cố." });
    const item = listActionItems(mgr, { incidentId: id })[0]!;
    expect(setActionItemStatus(ctxFor(U.commanderS1), item.id, { status: "done", resolution: "Đã nộp dữ liệu camera" }).ok).toBe(true);
    expect(() => resolveIncident(ctxFor(U.commanderS1), id, { resolution: "Đã xử lý xong" })).toThrow(ForbiddenError);
    expect(resolveIncident(mgr, id, { resolution: "" })).toMatchObject({ ok: false, fieldErrors: { resolution: expect.any(String) } });
    expect(resolveIncident(mgr, id, { resolution: "Công an đã thu hồi xe" }).ok).toBe(true);
    expect(getIncident(mgr, id).incident).toMatchObject({ status: "resolved", resolution: "Công an đã thu hồi xe", resolvedAt: DEMO_NOW });
    expect(resolveIncident(mgr, id, { resolution: "Đóng lần nữa" })).toMatchObject({ ok: false });
    expect(assignIncidentAction(mgr, id, { title: "Việc thêm sau", description: "", assigneeUserId: U.managerHn, dueDate: "2026-12-12" })).toMatchObject({ ok: false, error: "Sự cố đã đóng, không giao thêm việc." });
  });
  it("sự cố từ tuần tra có ảnh; ngoài phạm vi và id lạ bị chặn", () => {
    const fromPatrol = getDb().incidents.find((i) => i.submissionId && i.siteId === S.s4)!;
    expect(getIncident(ctxFor(U.admin), fromPatrol.id).photoUrls).toHaveLength(1);
    expect(() => getIncident(ctxFor(U.managerHn), fromPatrol.id)).toThrow(ForbiddenError);
    expect(() => getIncident(ctxFor(U.admin), "inc-khong-co")).toThrow(NotFoundError);
  });
  it("lựa chọn của form chỉ gồm mục tiêu trong phạm vi", () => {
    expect(incidentFormOptions(ctxFor(U.commanderS1)).sites.map((s) => s.value)).toEqual([S.s1]);
    expect(incidentFormOptions(ctxFor(U.commanderS1)).points[S.s1]).toHaveLength(4);
  });
});
```

Chạy: `corepack pnpm test tests/unit/incident-domain.test.ts tests/unit/incidents-data.test.ts` → FAIL (chưa có module).

- [ ] **Step 2: Cài đặt domain và data**

`src/lib/domain/incident.ts`:

```ts
import type { ID } from "./types";

/** Loại sự cố để chọn khi báo. "Không an toàn khi tuần tra" là loại app tự ghi khi bảo vệ chọn Không an toàn. */
export const INCIDENT_TYPES = [
  "Mất trộm, mất tài sản", "Cháy nổ, chập điện", "Xâm nhập trái phép", "Gây rối, xô xát", "Tai nạn, thương tích", "Hư hỏng thiết bị", "Không an toàn khi tuần tra", "Khác",
] as const;

/** "inc-12" → "SC-12" */
export function incidentCode(id: ID): string {
  return `SC-${id.replace(/^inc-/, "")}`;
}
```

`src/lib/data/incidents.ts`:

```ts
import { isActive } from "@/lib/domain/action-item";
import { INCIDENT_TYPES, incidentCode } from "@/lib/domain/incident";
import { incidentReportSchema, resolveIncidentSchema } from "@/lib/domain/incident-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, vnDateTime } from "@/lib/domain/time";
import type { AuditEntry, ID, Incident, ISODateTime } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { assigneeOptions, createActionItem, defaultAssignee, listActionItems, type ActionItemRow } from "./action-items";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { siteTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface IncidentRow {
  id: ID; code: string; siteId: ID; siteName: string; occurredAt: ISODateTime; severity: Incident["severity"]; incidentType: string; description: string;
  status: Incident["status"]; openItems: number; reporterName: string;
}
export interface IncidentDetail {
  incident: Incident; code: string; siteName: string; siteAddress: string; customerName: string; projectName: string; pointName: string | null; reporterName: string; photoUrls: string[];
  items: ActionItemRow[]; assignees: { value: ID; label: string }[]; defaultAssigneeId: ID; activity: AuditEntry[]; userNames: Record<ID, string>; can: { assign: boolean; resolve: boolean };
}

function reporterName(db: Db, i: Incident): string {
  return db.employees.find((e) => e.id === i.reportedBy)?.fullName ?? db.users.find((u) => u.id === i.reportedByUserId)?.displayName ?? "—";
}

export function listIncidents(ctx: Ctx): IncidentRow[] {
  requirePerm(ctx, "incident.read");
  const { db } = ctx;
  return db.incidents.filter((i) => inScope(ctx.scope, siteTarget(db, i.siteId))).map((i) => ({
    id: i.id, code: incidentCode(i.id), siteId: i.siteId, siteName: db.sites.find((s) => s.id === i.siteId)?.name ?? "", occurredAt: i.occurredAt, severity: i.severity,
    incidentType: i.incidentType, description: i.description, status: i.status, openItems: db.actionItems.filter((a) => a.incidentId === i.id && isActive(a)).length, reporterName: reporterName(db, i),
  })).sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.id.localeCompare(a.id));
}

function findIncident(ctx: Ctx, id: ID): Incident {
  const i = ctx.db.incidents.find((x) => x.id === id);
  if (!i) throw new NotFoundError("Không tìm thấy sự cố.");
  assertSiteInScope(ctx, i.siteId);
  return i;
}

export function getIncident(ctx: Ctx, id: ID): IncidentDetail {
  requirePerm(ctx, "incident.read");
  const incident = findIncident(ctx, id);
  const { db } = ctx;
  const site = db.sites.find((s) => s.id === incident.siteId)!;
  const sub = incident.submissionId ? db.submissions.find((s) => s.id === incident.submissionId) : undefined;
  const pointId = incident.details?.patrolPointId ?? db.slots.find((s) => s.id === sub?.slotId)?.patrolPointId;
  const manage = can(ctx.user, "action.manage") && incident.status !== "resolved";
  return {
    incident, code: incidentCode(id), siteName: site.name, siteAddress: site.address, customerName: db.customers.find((c) => c.id === site.customerId)?.name ?? "",
    projectName: db.projects.find((p) => p.id === incident.projectId)?.name ?? "—", pointName: db.patrolPoints.find((p) => p.id === pointId)?.name ?? null,
    reporterName: reporterName(db, incident), photoUrls: sub?.photoUrls ?? [],
    items: can(ctx.user, "action.read") ? listActionItems(ctx, { incidentId: id }) : [],
    assignees: assigneeOptions(db, incident.siteId), defaultAssigneeId: defaultAssignee(db, incident.siteId),
    activity: auditFor(db, "incident", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { assign: manage, resolve: manage },
  };
}

export function incidentFormOptions(ctx: Ctx): { sites: { value: ID; label: string }[]; points: Record<ID, { value: ID; label: string }[]> } {
  requirePerm(ctx, "incident.write");
  const sites = sitesInScope(ctx.db, ctx.user.scope);
  return {
    sites: sites.map((s) => ({ value: s.id, label: s.name })),
    points: Object.fromEntries(sites.map((s) => [s.id, ctx.db.patrolPoints.filter((p) => p.siteId === s.id && p.active).map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))])),
  };
}

export function reportIncident(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "incident.write");
  const parsed = incidentReportSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  assertSiteInScope(ctx, v.siteId);
  const { db } = ctx;
  const fieldErrors: Record<string, string> = {};
  if (!(INCIDENT_TYPES as readonly string[]).includes(v.incidentType)) fieldErrors.incidentType = "Chọn loại sự cố";
  if (v.patrolPointId && db.patrolPoints.find((p) => p.id === v.patrolPointId)?.siteId !== v.siteId) fieldErrors.patrolPointId = "Điểm này không thuộc mục tiêu đã chọn";
  const occurred = vnDateTime(v.occurredDate, v.occurredTime);
  if (occurred.getTime() > ctx.now.getTime()) fieldErrors.occurredTime = "Thời điểm xảy ra không được sau hiện tại";
  if (Object.keys(fieldErrors).length) return { ok: false, error: INVALID_MESSAGE, fieldErrors };
  const links = db.projectSites.filter((p) => p.siteId === v.siteId);
  const projectId = (links.find((p) => p.toDate === null) ?? links.at(-1))?.projectId;
  if (!projectId) return { ok: false, error: "Mục tiêu chưa thuộc dự án nào nên chưa ghi được sự cố." };
  const incident: Incident = {
    id: nextId("inc"), siteId: v.siteId, projectId, submissionId: null, reportedBy: ctx.user.employeeId ?? "", reportedByUserId: ctx.user.id, occurredAt: toIsoVn(occurred),
    severity: v.severity, incidentType: v.incidentType, description: v.narrative.length > 160 ? `${v.narrative.slice(0, 159)}…` : v.narrative, status: "open",
    details: {
      patrolPointId: v.patrolPointId || null, narrative: v.narrative, personsInvolved: v.personsInvolved, witnesses: v.witnesses, damage: v.damage,
      actionsTaken: v.actionsTaken, authoritiesNotified: v.authoritiesNotified, attachments: v.attachments,
    },
  };
  db.incidents.push(incident);
  recordAudit(db, { userId: ctx.user.id, action: "incident.create", entityType: "incident", entityId: incident.id, summary: `Báo sự cố ${incidentCode(incident.id)}: ${incident.incidentType}`, before: null, after: { ...incident } });
  return { ok: true, data: { id: incident.id, code: incidentCode(incident.id) } };
}

/** Giao việc khắc phục. Việc đầu tiên đưa sự cố từ Mới sang Đang xử lý (Q5). */
export function assignIncidentAction(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "action.manage");
  const incident = findIncident(ctx, id);
  if (incident.status === "resolved") return { ok: false, error: "Sự cố đã đóng, không giao thêm việc." };
  const res = createActionItem(ctx, raw, { siteId: incident.siteId, projectId: incident.projectId, sourceType: "incident", incidentId: id });
  if (!res.ok) return res;
  const before = { status: incident.status };
  incident.status = "in_progress";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "incident.assign", entityType: "incident", entityId: id, summary: `Giao việc khắc phục ${res.data.code}`, before, after: { status: incident.status, actionItemId: res.data.id } });
  return res;
}

export function resolveIncident(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "action.manage");
  const incident = findIncident(ctx, id);
  if (incident.status === "resolved") return { ok: false, error: "Sự cố đã được đóng trước đó." };
  const open = ctx.db.actionItems.filter((a) => a.incidentId === id && isActive(a)).length;
  if (open > 0) return { ok: false, error: `Còn ${open} việc chưa xong. Hoàn thành hoặc hủy các việc trước khi đóng sự cố.` };
  const parsed = resolveIncidentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const before = { status: incident.status };
  Object.assign(incident, { status: "resolved", resolvedAt: toIsoVn(ctx.now), resolution: parsed.data.resolution });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "incident.resolve", entityType: "incident", entityId: id, summary: `Đóng sự cố ${incidentCode(id)}`, before, after: { status: "resolved", resolution: parsed.data.resolution } });
  return { ok: true, data: undefined };
}
```

Chạy lại → PASS (9 test).

- [ ] **Step 3: Board, bảng và trang danh sách (test component trước)**

`tests/component/action-board.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ActionBoard } from "@/components/incidents/action-board";
import type { ActionItemRow } from "@/lib/data/action-items";

vi.mock("@/app/actions/action-items", () => ({ setActionItemStatusAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const row = (n: number, over: Partial<ActionItemRow>): ActionItemRow => ({
  id: `ai-${n}`, code: `VX-000${n}`, title: `Việc ${n}`, description: "", sourceType: "manual", sourceLabel: "Giao trực tiếp", sourceHref: null, siteId: "s-01", siteName: "An Phú Tower",
  assigneeUserId: "u", assigneeName: "Chỉ huy A", dueDate: "2026-12-15", status: "open", overdue: false, createdAt: "2026-12-01T08:00:00+07:00", closedAt: null, resolution: null, carriedWeeks: 0, canUpdate: true, canManage: true, ...over,
});

it("3 cột theo trạng thái; cột Xong chỉ lấy 7 ngày gần nhất; việc hủy không lên board (Q6)", () => {
  render(<ActionBoard now="2026-12-10T21:30:00+07:00" items={[
    row(1, {}), row(2, { status: "in_progress", overdue: true }), row(3, { status: "done", closedAt: "2026-12-08T08:00:00+07:00" }),
    row(4, { status: "done", closedAt: "2026-12-01T08:00:00+07:00" }), row(5, { status: "cancelled", closedAt: "2026-12-09T08:00:00+07:00" }),
  ]} />);
  const col = (name: string) => screen.getByRole("region", { name });
  expect(within(col("Mở (1)")).getByText("Việc 1")).toBeVisible();
  expect(within(col("Đang xử lý (1)")).getByTestId("the-VX-0002")).toHaveTextContent("Quá hạn");
  expect(within(col("Xong (1)")).getByText("Việc 3")).toBeVisible();
  expect(screen.queryByText("Việc 4")).toBeNull();
  expect(screen.queryByText("Việc 5")).toBeNull();
  expect(within(col("Mở (1)")).getByRole("button", { name: "Bắt đầu VX-0001" })).toBeVisible();
});
it("cột trống có câu trống", () => {
  render(<ActionBoard now="2026-12-10T21:30:00+07:00" items={[]} />);
  expect(screen.getAllByText("Không có việc.")).toHaveLength(3);
});
```

Chạy `corepack pnpm test tests/component/action-board.test.tsx` → FAIL. Viết:

`src/components/incidents/action-board.tsx`:

```tsx
import Link from "next/link";
import { ActionItemControls } from "@/components/patterns/action-item-controls";
import { OVERDUE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ActionItemRow } from "@/lib/data/action-items";
import { ACTION_STATUS_LABEL } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";

const DONE_WINDOW_MS = 7 * 86_400_000;

/** Board 3 cột, không kéo thả: chuyển trạng thái bằng nút trên thẻ (Q6) */
export function ActionBoard({ items, now }: { items: ActionItemRow[]; now: string }) {
  const from = Date.parse(now) - DONE_WINDOW_MS;
  const columns = [
    { status: "open" as const, items: items.filter((i) => i.status === "open") },
    { status: "in_progress" as const, items: items.filter((i) => i.status === "in_progress") },
    { status: "done" as const, hint: "7 ngày gần nhất", items: items.filter((i) => i.status === "done" && i.closedAt !== null && Date.parse(i.closedAt) >= from) },
  ];
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {columns.map((c) => (
        <section key={c.status} aria-labelledby={`cot-${c.status}`} className="min-w-0 space-y-2 rounded-lg bg-muted/50 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id={`cot-${c.status}`} className="text-sm font-semibold">{`${ACTION_STATUS_LABEL[c.status]} (${c.items.length})`}</h2>
            {c.hint && <span className="text-xs text-muted-foreground">{c.hint}</span>}
          </div>
          {c.items.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Không có việc.</p> : (
            <ul className="space-y-2">
              {c.items.map((it) => (
                <li key={it.id} data-testid={`the-${it.code}`} className="surface-frame space-y-2 bg-card p-3">
                  <p className="text-sm font-medium">{it.title}</p>
                  <p className="text-[13px] text-muted-foreground"><span className="font-mono text-xs">{it.code}</span> · {it.siteName}</p>
                  <p className="text-[13px] text-muted-foreground">{it.assigneeName} · Hạn {formatDate(it.dueDate)}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                    {it.overdue && <StatusChip {...OVERDUE_META} />}
                    {it.carriedWeeks > 0 && <span className="text-warning-fg">Tồn {it.carriedWeeks} tuần</span>}
                    {it.sourceHref ? <Link className="text-accent-foreground underline" href={it.sourceHref}>{it.sourceLabel}</Link> : <span className="text-muted-foreground">{it.sourceLabel}</span>}
                  </div>
                  <ActionItemControls item={it} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
```

`src/components/incidents/action-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { ActionItemControls } from "@/components/patterns/action-item-controls";
import { ACTION_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ActionItemRow } from "@/lib/data/action-items";
import { ACTION_SOURCE_LABEL, ACTION_STATUS_LABEL } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";

const columns: ColumnDef<ActionItemRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "title", header: "Việc", meta: { label: "Việc", wrap: true }, enableHiding: false, cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "assigneeName", header: "Người xử lý", meta: { label: "Người xử lý" } },
  { accessorKey: "dueDate", header: "Hạn", meta: { label: "Hạn" }, cell: ({ row }) => <span className="inline-flex items-center gap-2">{formatDate(row.original.dueDate)}{row.original.overdue && <StatusChip {...OVERDUE_META} />}</span> },
  { accessorKey: "sourceType", header: "Nguồn", meta: { label: "Nguồn" }, cell: ({ row: { original: r } }) => (r.sourceHref ? <Link className="text-accent-foreground hover:underline" href={r.sourceHref}>{r.sourceLabel}</Link> : r.sourceLabel) },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...ACTION_STATUS_META[row.original.status]} /> },
  { id: "thao-tac", header: "Thao tác", meta: { label: "Thao tác" }, enableSorting: false, cell: ({ row }) => <ActionItemControls item={row.original} /> },
];
const options = (m: Record<string, string>) => Object.entries(m).map(([value, label]) => ({ value, label }));

export function ActionTable({ rows }: { rows: ActionItemRow[] }) {
  return <DataTable<ActionItemRow> tableId="viec-can-xu-ly" label="Danh sách việc cần xử lý" data={rows} columns={columns} getRowId={(r) => r.id}
    getSearchText={(r) => `${r.code} ${r.title} ${r.siteName} ${r.assigneeName}`} searchPlaceholder="Tìm việc, mục tiêu, người xử lý"
    facets={[{ columnId: "status", title: "Trạng thái", options: options(ACTION_STATUS_LABEL) }, { columnId: "sourceType", title: "Nguồn", options: options(ACTION_SOURCE_LABEL) }]} />;
}
```

`src/components/incidents/incident-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { INCIDENT_STATUS_META, SEVERITY_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { IncidentRow } from "@/lib/data/incidents";
import { formatDateTime } from "@/lib/domain/format";

const columns: ColumnDef<IncidentRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-mono text-xs font-medium text-accent-foreground hover:underline" href={`/su-co/${r.id}`}>{r.code}</Link> },
  { accessorKey: "occurredAt", header: "Xảy ra lúc", meta: { label: "Xảy ra lúc" }, cell: ({ row }) => formatDateTime(row.original.occurredAt) },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "incidentType", header: "Loại", meta: { label: "Loại" } },
  { accessorKey: "description", header: "Nội dung", meta: { label: "Nội dung", wrap: true } },
  { accessorKey: "severity", header: "Mức độ", meta: { label: "Mức độ" }, cell: ({ row }) => <StatusChip {...SEVERITY_META[row.original.severity]} /> },
  { accessorKey: "openItems", header: "Việc còn mở", meta: { label: "Việc còn mở", numeric: true } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...INCIDENT_STATUS_META[row.original.status]} /> },
];
const options = (m: Record<string, { label: string }>) => Object.entries(m).map(([value, { label }]) => ({ value, label }));

export function IncidentTable({ rows }: { rows: IncidentRow[] }) {
  return <DataTable<IncidentRow> tableId="su-co" label="Danh sách sự cố" data={rows} columns={columns} getRowId={(r) => r.id}
    getSearchText={(r) => `${r.code} ${r.siteName} ${r.incidentType} ${r.description}`} searchPlaceholder="Tìm mã, mục tiêu, nội dung"
    facets={[{ columnId: "status", title: "Trạng thái", options: options(INCIDENT_STATUS_META) }, { columnId: "severity", title: "Mức độ", options: options(SEVERITY_META) }]} />;
}
```

`src/app/(admin)/su-co/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { assignIncidentAction, reportIncident, resolveIncident } from "@/lib/data/incidents";

export async function reportIncidentAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => reportIncident(ctx, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function assignIncidentActionAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => assignIncidentAction(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function resolveIncidentAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => resolveIncident(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
```

Trang danh sách (thay trang tạm). Tham số `muc=viec` chọn tab, `kieu=bang` chọn bảng; không dùng `xem` vì `DataTable` đã giữ tên đó cho xem nhanh.

`src/app/(admin)/su-co/page.tsx`:

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { ActionBoard } from "@/components/incidents/action-board";
import { ActionTable } from "@/components/incidents/action-table";
import { IncidentTable } from "@/components/incidents/incident-table";
import { FormDialog } from "@/components/patterns/form-dialog";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { createManualActionItemAction } from "@/app/actions/action-items";
import { listActionItems } from "@/lib/data/action-items";
import { getCtx } from "@/lib/data/context";
import { listIncidents } from "@/lib/data/incidents";
import { sitesInScope } from "@/lib/data/scope";
import { isActive } from "@/lib/domain/action-item";
import { ROLE_LABEL, can } from "@/lib/domain/permissions";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";

export const metadata = { title: "Sự cố & việc cần xử lý" };

type Params = Promise<{ muc?: string; kieu?: string; ma?: string }>;

export default async function IncidentsPage({ searchParams }: { searchParams: Params }) {
  const { muc, kieu, ma } = await searchParams;
  const ctx = await getCtx("incident.read");
  if (ma) redirect(`/su-co/${encodeURIComponent(ma)}`); // link cũ từ chi tiết ô tuần tra
  const work = muc === "viec";
  const table = kieu === "bang";
  const incidents = listIncidents(ctx);
  const items = listActionItems(ctx);
  const active = items.filter(isActive);
  const manage = can(ctx.user, "action.manage");
  const assignees = ctx.db.users.filter((u) => ["admin", "branch_manager", "site_commander"].includes(u.role)).map((u) => ({ value: u.id, label: `${u.displayName} (${ROLE_LABEL[u.role]})` }));
  const addItem = manage && (
    <FormDialog title="Thêm việc cần xử lý" description="Việc không gắn với sự cố, báo cáo tuần hay khảo sát." trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm việc</Button>}>
      <SchemaForm schemaKey="manualActionItem" submitLabel="Giao việc" successMessage="Đã giao việc" action={createManualActionItemAction}
        defaults={{ siteId: "", title: "", description: "", assigneeUserId: "", dueDate: addDays(toVnDate(ctx.now), 3) }}
        fields={[
          { name: "siteId", label: "Mục tiêu", type: "select", required: true, span: 6, options: sitesInScope(ctx.db, ctx.user.scope).map((s) => ({ value: s.id, label: s.name })) },
          { name: "title", label: "Nội dung việc", type: "text", required: true, span: 6 },
          { name: "description", label: "Mô tả", type: "textarea" },
          { name: "assigneeUserId", label: "Người xử lý", type: "select", required: true, options: assignees, hint: "Chỉ huy mục tiêu, quản lý chi nhánh hoặc quản trị." },
          { name: "dueDate", label: "Hạn xử lý", type: "date", required: true },
        ]} />
    </FormDialog>
  );
  return (
    <>
      <PageHeader title="Sự cố & việc cần xử lý" description="Sự cố tại mục tiêu và các việc khắc phục trong phạm vi đang chọn."
        actions={<>{addItem}{can(ctx.user, "incident.write") && <Button asChild><Link href="/su-co/moi"><Plus aria-hidden className="size-4" />Báo sự cố</Link></Button>}</>} />
      <KpiStrip label="Tình hình xử lý" items={[
        { id: "su-co-mo", label: "Sự cố chưa đóng", value: String(incidents.filter((i) => i.status !== "resolved").length), primary: true },
        { id: "su-co-cao", label: "Mức cao chưa đóng", value: String(incidents.filter((i) => i.status !== "resolved" && i.severity === "high").length) },
        { id: "viec-mo", label: "Việc chưa xong", value: String(active.length), href: "/su-co?muc=viec" },
        { id: "viec-qua-han", label: "Việc quá hạn", value: String(active.filter((i) => i.overdue).length), tone: "missed", alert: active.some((i) => i.overdue), href: "/su-co?muc=viec" },
      ]} />
      <div className="mt-6">
        <LinkTabs label="Sự cố và việc" tabs={[{ href: "/su-co", label: "Sự cố", active: !work, count: incidents.length }, { href: "/su-co?muc=viec", label: "Việc cần xử lý", active: work, count: active.length }]} />
        {!work && <IncidentTable rows={incidents} />}
        {work && (
          <div className="space-y-3">
            <div className="flex gap-2" role="group" aria-label="Kiểu xem">
              <Button asChild size="sm" variant={table ? "ghost" : "outline"}><Link href="/su-co?muc=viec" aria-current={table ? undefined : "true"}>Board</Link></Button>
              <Button asChild size="sm" variant={table ? "outline" : "ghost"}><Link href="/su-co?muc=viec&kieu=bang" aria-current={table ? "true" : undefined}>Bảng</Link></Button>
            </div>
            {table ? <ActionTable rows={items} /> : <ActionBoard items={items} now={toIsoVn(ctx.now)} />}
          </div>
        )}
      </div>
    </>
  );
}
```

Chạy lại test component → PASS (2 test).

- [ ] **Step 4: Báo sự cố theo bước và trang chi tiết**

Luật nút chính: mỗi màn một nút `default`. Trên chi tiết, nút chính là "Giao việc khắc phục" khi chưa có việc nào, là "Đóng sự cố" khi mọi việc đã xong.

`src/app/(admin)/su-co/moi/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { incidentFormOptions } from "@/lib/data/incidents";
import { formatTime } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import { IncidentWizard } from "./incident-wizard";

export const metadata = { title: "Báo sự cố" };

export default async function NewIncidentPage() {
  const ctx = await getCtx("incident.write");
  const options = incidentFormOptions(ctx);
  return (
    <>
      <PageHeader title="Báo sự cố" description="Ghi theo 6 bước. Có thể quay lại sửa trước khi gửi." />
      <IncidentWizard options={options} today={toVnDate(ctx.now)} nowTime={formatTime(ctx.now)} />
    </>
  );
}
```

`src/app/(admin)/su-co/moi/incident-wizard.tsx`:

```tsx
"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { applyServerErrors, blockOnDateErrors, DateErrorContext, RenderFields, useDateErrorGate, type FieldSpec } from "@/components/patterns/schema-form";
import { SEVERITY_META } from "@/components/patterns/business-status";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { FORM_SCHEMAS } from "@/lib/domain/form-schemas";
import { formatDate } from "@/lib/domain/format";
import { INCIDENT_TYPES } from "@/lib/domain/incident";
import { MAX_ATTACHMENTS } from "@/lib/domain/incident-schema";
import { reportIncidentAction } from "../actions";

const STEPS = ["Thời gian & địa điểm", "Phân loại", "Diễn biến", "Thiệt hại", "Xử lý ban đầu", "Đính kèm & gửi"];
type Option = { value: string; label: string };

export function IncidentWizard({ options, today, nowTime }: { options: { sites: Option[]; points: Record<string, Option[]> }; today: string; nowTime: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useForm<FieldValues>({
    resolver: zodResolver(FORM_SCHEMAS.incidentReport as never) as unknown as Resolver<FieldValues>,
    defaultValues: {
      siteId: options.sites.length === 1 ? options.sites[0]!.value : "", patrolPointId: "", occurredDate: today, occurredTime: nowTime, incidentType: "", severity: "",
      narrative: "", personsInvolved: "", witnesses: "", damage: "", actionsTaken: "", authoritiesNotified: "", attachments: [],
    },
  });
  const v = useWatch({ control: form.control });
  useUnsavedWarning(form.formState.isDirty && !pending);
  const dates = useDateErrorGate();
  const files = (v.attachments ?? []) as string[];

  const fieldsByStep: FieldSpec[][] = [
    [
      { name: "siteId", label: "Mục tiêu", type: "select", required: true, options: options.sites },
      { name: "patrolPointId", label: "Điểm tuần tra", type: "select", options: options.points[v.siteId as string] ?? [], hint: "Bỏ trống nếu xảy ra ngoài các điểm tuần tra." },
      { name: "occurredDate", label: "Ngày xảy ra", type: "date", required: true },
      { name: "occurredTime", label: "Giờ xảy ra", type: "text", required: true, hint: "Dạng giờ:phút, ví dụ 21:15." },
    ],
    [
      { name: "incidentType", label: "Loại sự cố", type: "select", required: true, options: INCIDENT_TYPES.map((t) => ({ value: t, label: t })) },
      { name: "severity", label: "Mức độ", type: "select", required: true, options: Object.entries(SEVERITY_META).map(([value, m]) => ({ value, label: m.label })), hint: "Cao: có người bị thương, cháy, mất tài sản lớn." },
    ],
    [
      { name: "narrative", label: "Diễn biến", type: "textarea", required: true, hint: "Ghi theo thứ tự thời gian: ai, làm gì, lúc nào." },
      { name: "personsInvolved", label: "Người liên quan", type: "textarea" },
      { name: "witnesses", label: "Người chứng kiến", type: "textarea" },
    ],
    [{ name: "damage", label: "Thiệt hại về người, tài sản", type: "textarea" }],
    [
      { name: "actionsTaken", label: "Việc đã làm tại chỗ", type: "textarea" },
      { name: "authoritiesNotified", label: "Cơ quan đã báo", type: "text", span: 6, hint: "Ví dụ: Công an phường, PCCC 114." },
    ],
    [],
  ];
  const fields = fieldsByStep[step]!;
  const stepOf = (name: string) => Math.max(0, fieldsByStep.findIndex((fs) => fs.some((f) => f.name === name)));
  const last = step === STEPS.length - 1;

  const go = (n: number) => { setStep(n); requestAnimationFrame(() => heading.current?.focus()); };
  const next = async () => {
    if (blockOnDateErrors(form, dates.errors, fields.map((f) => f.name))) return;
    if (await form.trigger(fields.map((f) => f.name), { shouldFocus: true })) go(step + 1);
  };
  const submit = form.handleSubmit(() => start(async () => {
    const res = await reportIncidentAction(form.getValues());
    if (!res.ok) {
      const first = Object.keys(res.fieldErrors ?? {})[0];
      if (!first) { toast.error(res.error); return; }
      setStep(stepOf(first));
      // Chờ bước có ô lỗi hiện ra rồi mới gắn lỗi và focus
      requestAnimationFrame(() => applyServerErrors(form, res.fieldErrors!, fieldsByStep.flat().map((f) => f.name)));
      return;
    }
    form.reset(form.getValues());
    toast.success(`Đã ghi nhận sự cố ${res.data.code}`);
    router.push(`/su-co/${res.data.id}`);
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Các bước báo sự cố">
        <ol className="flex flex-wrap gap-x-4 gap-y-1 lg:flex-col">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button type="button" disabled={i >= step} onClick={() => go(i)} aria-current={i === step ? "step" : undefined}
                className="flex h-9 items-center gap-2 rounded-md px-2 text-[13px] text-muted-foreground outline-none enabled:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current=step]:font-semibold aria-[current=step]:text-foreground">
                {i < step ? <Check aria-hidden className="size-4 text-status-on-time-mark" /> : <span aria-hidden className="w-4 text-center tabular-nums">{i + 1}</span>}{s}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form noValidate className="max-w-3xl space-y-5" onSubmit={(e) => { e.preventDefault(); void (last ? submit() : next()); }}>
        <h2 ref={heading} tabIndex={-1} className="text-group focus-visible:outline-none">Bước {step + 1}/{STEPS.length}: {STEPS[step]}</h2>
        <DateErrorContext.Provider value={dates.report}><RenderFields fields={fields} form={form} /></DateErrorContext.Provider>
        {last && (
          <div className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="tep-dinh-kem" className="text-sm font-medium">Tệp đính kèm</label>
              <input id="tep-dinh-kem" type="file" multiple className="block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border file:border-input file:bg-card file:px-3 file:text-sm" aria-describedby="tep-goi-y"
                onChange={(e) => {
                  const names = [...files, ...Array.from(e.target.files ?? [], (f) => f.name)];
                  if (names.length > MAX_ATTACHMENTS) toast.error(`Đính kèm tối đa ${MAX_ATTACHMENTS} tệp`);
                  form.setValue("attachments", names.slice(0, MAX_ATTACHMENTS), { shouldDirty: true });
                  e.target.value = "";
                }} />
              <p id="tep-goi-y" className="text-[13px] text-muted-foreground">Bản demo chỉ lưu tên tệp, không tải tệp lên. Tối đa {MAX_ATTACHMENTS} tệp.</p>
              <ul className="space-y-1">
                {files.map((f, i) => (
                  <li key={`${f}-${i}`} className="flex items-center gap-2 text-sm"><Paperclip aria-hidden className="size-4 text-muted-foreground" />{f}
                    <Button type="button" size="icon" variant="ghost" className="size-8" aria-label={`Bỏ tệp ${f}`} onClick={() => form.setValue("attachments", files.filter((_, k) => k !== i), { shouldDirty: true })}><X aria-hidden className="size-4" /></Button></li>
                ))}
              </ul>
            </div>
            <section aria-label="Xem lại" data-testid="xem-lai" className="space-y-2 border-t pt-4">
              <h3 className="text-sm font-semibold">Xem lại trước khi gửi</h3>
              <DefinitionList items={[
                { label: "Mục tiêu", value: options.sites.find((s) => s.value === v.siteId)?.label },
                { label: "Xảy ra lúc", value: v.occurredDate ? `${v.occurredTime} ${formatDate(v.occurredDate as string)}` : null },
                { label: "Loại sự cố", value: v.incidentType as string },
                { label: "Mức độ", value: v.severity ? <StatusChip {...SEVERITY_META[v.severity as keyof typeof SEVERITY_META]} /> : null },
                { label: "Diễn biến", value: v.narrative as string },
                { label: "Thiệt hại", value: (v.damage as string) || "Không ghi nhận" },
              ]} />
            </section>
          </div>
        )}
        <div className="flex justify-between gap-2 border-t pt-4">
          <Button type="button" variant="outline" disabled={step === 0 || pending} onClick={() => go(step - 1)}>Quay lại</Button>
          <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{last ? "Gửi báo cáo sự cố" : "Tiếp tục"}</Button>
        </div>
      </form>
    </div>
  );
}
```

`src/app/(admin)/su-co/[id]/page.tsx`:

```tsx
import { CircleCheck, Plus } from "lucide-react";
import { ActionItemList } from "@/components/patterns/action-item-list";
import { INCIDENT_STATUS_META, SEVERITY_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { PrintButton } from "@/components/reports/print-button";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getIncident } from "@/lib/data/incidents";
import { guardPage } from "@/lib/data/page-guard";
import { isActive } from "@/lib/domain/action-item";
import { formatDateTime } from "@/lib/domain/format";
import { addDays, toVnDate } from "@/lib/domain/time";
import { assignIncidentActionAction, resolveIncidentAction } from "../actions";

export const metadata = { title: "Chi tiết sự cố" };

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("incident.read");
  const d = guardPage(() => getIncident(ctx, decodeURIComponent(id)));
  const i = d.incident;
  const x = i.details;
  const open = d.items.filter(isActive).length;
  const none = "Không ghi nhận";
  const assign = d.can.assign && (
    <FormDialog title="Giao việc khắc phục" description={`${d.code} · ${d.siteName}`} trigger={<Button variant={d.items.length === 0 ? "default" : "outline"}><Plus aria-hidden className="size-4" />Giao việc khắc phục</Button>}>
      <SchemaForm schemaKey="actionItem" submitLabel="Giao việc" successMessage="Đã giao việc khắc phục" action={assignIncidentActionAction.bind(null, i.id)}
        defaults={{ title: "", description: "", assigneeUserId: d.defaultAssigneeId, dueDate: addDays(toVnDate(ctx.now), 3) }}
        fields={[
          { name: "title", label: "Nội dung việc", type: "text", required: true, span: 6 }, { name: "description", label: "Mô tả", type: "textarea" },
          { name: "assigneeUserId", label: "Người xử lý", type: "select", required: true, options: d.assignees }, { name: "dueDate", label: "Hạn xử lý", type: "date", required: true },
        ]} />
    </FormDialog>
  );
  // Nút chính: giao việc khi chưa có việc nào, đóng sự cố khi mọi việc đã xong
  const resolve = d.can.resolve && (open > 0
    ? <p className="self-center text-[13px] text-muted-foreground">Còn {open} việc chưa xong nên chưa đóng được sự cố.</p>
    : (
      <FormDialog title="Đóng sự cố" description={`${d.code} · ${d.siteName}`} trigger={<Button variant={d.items.length > 0 ? "default" : "outline"}><CircleCheck aria-hidden className="size-4" />Đóng sự cố</Button>}>
        <SchemaForm schemaKey="resolveIncident" submitLabel="Đóng sự cố" successMessage="Đã đóng sự cố" action={resolveIncidentAction.bind(null, i.id)} defaults={{ resolution: "" }}
          fields={[{ name: "resolution", label: "Kết quả xử lý", type: "textarea", required: true }]} />
      </FormDialog>
    ));
  const header = (
    <RecordHeader title={`${d.code} – ${i.incidentType}`} subtitle={<>{d.siteName} · {d.customerName}</>}
      chips={<><StatusChip {...INCIDENT_STATUS_META[i.status]} /><StatusChip {...SEVERITY_META[i.severity]} /></>}
      stats={[
        { id: "xay-ra", label: "Xảy ra lúc", value: formatDateTime(i.occurredAt) }, { id: "nguoi-bao", label: "Người báo", value: d.reporterName },
        { id: "viec", label: "Việc khắc phục", value: `${d.items.length - open}/${d.items.length} xong`, href: "#theo-doi" },
      ]}
      actions={<span className="no-print contents">{resolve}{assign}<PrintButton label="In biên bản" /></span>} />
  );
  const record = (<>
    <SectionCard id="thoi-gian" title="Thời gian & địa điểm"><DefinitionList items={[
      { label: "Xảy ra lúc", value: formatDateTime(i.occurredAt) }, { label: "Mục tiêu", value: d.siteName }, { label: "Địa chỉ", value: d.siteAddress }, { label: "Điểm", value: d.pointName ?? "Ngoài điểm tuần tra" }, { label: "Dự án", value: d.projectName },
    ]} /></SectionCard>
    <SectionCard id="phan-loai" title="Phân loại"><DefinitionList items={[{ label: "Loại sự cố", value: i.incidentType }, { label: "Mức độ", value: SEVERITY_META[i.severity].label }, { label: "Nguồn", value: i.submissionId ? "Lượt tuần tra trên app" : "Báo trên web" }]} /></SectionCard>
    <SectionCard id="dien-bien" title="Diễn biến">
      <p className="text-sm whitespace-pre-line">{x?.narrative ?? i.description}</p>
      {x && <div className="mt-3"><DefinitionList items={[{ label: "Người liên quan", value: x.personsInvolved || none }, { label: "Người chứng kiến", value: x.witnesses || none }]} /></div>}
      {d.photoUrls.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {d.photoUrls.map((u, k) => (
            <li key={k}>
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh giả dạng data URL */}
              <img src={u} alt={`Ảnh hiện trường ${k + 1}`} className="w-full rounded-md border" />
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
    {x && <SectionCard id="thiet-hai" title="Thiệt hại"><p className="text-sm whitespace-pre-line">{x.damage || none}</p></SectionCard>}
    {x && <SectionCard id="xu-ly-ban-dau" title="Xử lý ban đầu"><DefinitionList items={[{ label: "Việc đã làm tại chỗ", value: x.actionsTaken || none }, { label: "Cơ quan đã báo", value: x.authoritiesNotified || none }]} /></SectionCard>}
    {x && x.attachments.length > 0 && <SectionCard id="dinh-kem" title="Đính kèm" description="Bản demo chỉ lưu tên tệp."><ul className="list-disc pl-5 text-sm">{x.attachments.map((f) => <li key={f}>{f}</li>)}</ul></SectionCard>}
    <SectionCard id="theo-doi" title="Theo dõi khắc phục"><ActionItemList items={d.items} empty="Chưa giao việc nào cho sự cố này." /></SectionCard>
    {i.status === "resolved" && <SectionCard id="ket-qua" title="Kết quả xử lý"><DefinitionList items={[{ label: "Kết quả", value: i.resolution ?? "Đã xử lý tại chỗ" }, { label: "Đóng lúc", value: i.resolvedAt ? formatDateTime(i.resolvedAt) : null }]} /></SectionCard>}
    <div aria-hidden className="mt-10 hidden grid-cols-2 gap-8 text-center text-sm print:grid"><p>Người lập biên bản<br />(ký, ghi rõ họ tên)</p><p>Đại diện mục tiêu<br />(ký, ghi rõ họ tên)</p></div>
  </>);
  return <RecordLayout header={header} tabs={[{ value: "bien-ban", label: "Biên bản", content: record }]} activity={d.activity} users={d.userNames} />;
}
```

- [ ] **Step 5: E2E theo nghiệp vụ**

Có hai phần tử `main` trong khung quản trị, nên test dùng `#noi-dung` để chỉ vùng nội dung.

`tests/e2e/incidents.spec.ts`:

```ts
import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

async function reportTheft(page: Page) {
  await page.goto("/su-co/moi");
  const next = page.getByRole("button", { name: "Tiếp tục" });
  await page.getByLabel("Mục tiêu").selectOption(IDS.sites.s1);
  await page.getByLabel("Điểm tuần tra").selectOption({ label: "S01-P2 – Bãi xe" });
  await page.getByLabel("Giờ xảy ra").fill("20:15");
  await next.click();
  // Bước 2: chưa chọn thì không đi tiếp
  await next.click();
  await expect(page.getByText("Chọn loại sự cố")).toBeVisible();
  await page.getByLabel("Loại sự cố").selectOption("Mất trộm, mất tài sản");
  await page.getByLabel("Mức độ").selectOption("high");
  await next.click();
  await page.getByLabel("Diễn biến").fill("Khách báo mất xe máy tại bãi B1, camera thấy người lạ dắt xe.");
  await next.click();
  await page.getByLabel("Thiệt hại").fill("01 xe máy");
  await next.click();
  await next.click();
  await page.getByLabel("Tệp đính kèm").setInputFiles({ name: "camera-b1.mp4", mimeType: "video/mp4", buffer: Buffer.from("x") });
  await expect(page.getByTestId("xem-lai")).toContainText("20:15 10/12/2026");
  await page.getByRole("button", { name: "Gửi báo cáo sự cố" }).click();
  await expect(page).toHaveURL(/\/su-co\/inc-\d+$/);
}

test("chỉ huy báo sự cố → quản lý giao việc → chỉ huy hoàn thành → quản lý đóng sự cố", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await reportTheft(page);
  const url = page.url();
  await expect(page.locator("#noi-dung")).toContainText("camera-b1.mp4");
  await expect(page.getByRole("button", { name: "Giao việc khắc phục" })).toHaveCount(0); // chỉ huy không giao việc
  await expect(page.getByRole("button", { name: "Đóng sự cố" })).toHaveCount(0);

  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await page.getByRole("button", { name: "Giao việc khắc phục" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Nội dung việc").fill("Trích xuất camera, báo công an");
  await dlg.getByRole("button", { name: "Giao việc" }).click();
  await expect(dlg).toHaveCount(0);
  const main = page.locator("#noi-dung");
  await expect(main.locator('[data-slot="status-chip"]', { hasText: "Đang xử lý" })).toBeVisible();
  await expect(page.getByText("Còn 1 việc chưa xong nên chưa đóng được sự cố.")).toBeVisible();

  // Chỉ huy thấy việc trên board và hoàn thành tại đó
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/su-co?muc=viec");
  const card = page.getByRole("region", { name: /^Mở/ }).locator("li", { hasText: "Trích xuất camera" });
  await card.getByRole("button", { name: /^Hoàn thành/ }).click();
  await page.getByRole("dialog").getByLabel("Kết quả xử lý").fill("Đã nộp dữ liệu camera cho công an");
  await page.getByRole("dialog").getByRole("button", { name: "Hoàn thành" }).click();
  await expect(page.getByRole("region", { name: /^Xong/ })).toContainText("Trích xuất camera");

  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await expect(page.getByText("Đã nộp dữ liệu camera cho công an")).toBeVisible();
  await page.getByRole("button", { name: "Đóng sự cố" }).click();
  await page.getByRole("dialog").getByLabel("Kết quả xử lý").fill("Công an đã thu hồi xe, trả khách");
  await page.getByRole("dialog").getByRole("button", { name: "Đóng sự cố" }).click();
  await expect(main.locator('[data-slot="status-chip"]', { hasText: "Đã xử lý" })).toBeVisible();
  await expect(page.locator("#ket-qua")).toContainText("Công an đã thu hồi xe, trả khách");
  await page.goto("/su-co");
  await expect(page.getByRole("row", { name: /Mất trộm, mất tài sản/ })).toContainText("Đã xử lý");
});

test("phạm vi: chỉ huy S01 không mở được sự cố của mục tiêu khác; nhân sự không vào được màn", async ({ page }) => {
  const other = seedNow().incidents.find((i) => i.siteId !== IDS.sites.s1)!;
  await loginAs(page, IDS.users.commanderS1);
  await page.goto(`/su-co/${other.id}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
  await loginAs(page, IDS.users.hr);
  await page.goto("/su-co");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});

test("link sự cố từ ô tuần tra mở đúng chi tiết; thêm việc trực tiếp hiện ở bảng", async ({ page }) => {
  const inc = seedNow().incidents.find((i) => i.siteId === IDS.sites.s1 || i.siteId === IDS.sites.s2 || i.siteId === IDS.sites.s3)!;
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/su-co?ma=${inc.id}`);
  await expect(page).toHaveURL(new RegExp(`/su-co/${inc.id}$`));
  await expect(page.getByRole("heading", { level: 1 })).toContainText(inc.id.replace("inc-", "SC-"));
  await page.goto("/su-co?muc=viec&kieu=bang");
  await page.getByRole("button", { name: "Thêm việc" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Mục tiêu").selectOption(IDS.sites.s2);
  await dlg.getByLabel("Nội dung việc").fill("Sơn lại vạch kẻ bãi xe");
  await dlg.getByLabel("Người xử lý").selectOption(IDS.users.managerHn);
  await dlg.getByRole("button", { name: "Giao việc" }).click();
  await expect(page.getByRole("row", { name: /Sơn lại vạch kẻ bãi xe/ })).toContainText("Giao trực tiếp");
});
```

Chạy: `E2E_PORT=3142 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/incidents.spec.ts`. Kỳ vọng: 3 PASS.

- [ ] **Step 6: Gate và commit**

Chạy gate ở mục "Môi trường và lệnh" với `E2E_PORT=3142`. Kỳ vọng: tất cả PASS.

```bash
git add -A && git commit -m "feat(su-co): sự cố và việc cần xử lý — bảng, board, báo theo bước, biên bản

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Báo cáo tuần (web + app chỉ huy)

**Model gợi ý:** Opus. **Cổng e2e:** 3143. **Worktree:** `.superpowers/wt/d2-3`, nhánh `feat/dot-2-t3`. Chạy song song với Task 2, 4–7.

**Files:**
- Create: `src/lib/data/weekly-reports.ts`
- Create: `src/app/(admin)/bao-cao-tuan/{actions.ts,weekly-table.tsx,[id]/page.tsx,[id]/review-form.tsx,mau/page.tsx,mau/template-form.tsx}`
- Create: `src/app/m/(app)/bao-cao-tuan/{actions.ts,page.tsx,[weekStart]/page.tsx,[weekStart]/weekly-form.tsx}`
- Modify: `src/app/(admin)/bao-cao-tuan/page.tsx` (thay trang tạm)
- Test: `tests/unit/weekly-data.test.ts`, `tests/unit/weekly-domain.test.ts`, `tests/component/weekly-form.test.tsx`, `tests/e2e/weekly-report.spec.ts`, `tests/e2e/m/weekly-report-app.spec.ts`

**Interfaces:**
- Consumes (Task 1): `weeklyState`, `weekLabel`, `lateDays`, `weeklySubmitSchema`, `weeklyDraftSchema`, `WeeklyFormInput`, `weeklyReviewSchema`, `weeklyTemplateSchema`, `listActionItems`, `insertActionItem`, `setActionItemStatus`, `defaultAssignee`, `sendOutbox`, `outboxFor`, `ActionItemList`, `WEEKLY_STATE_META`, `LinkTabs`, `OutboxPreview`.
- Produces: `listWeeklyReports(ctx, { weekStart }): WeeklyRow[]`, `getWeeklyForm(ctx, weekStart): WeeklyFormData`, route `/bao-cao-tuan`, `/bao-cao-tuan/[id]`, `/m/bao-cao-tuan/[weekStart]` (Task 1 `guardTodos` đã trỏ tới).

- [ ] **Step 1: Test trượt cho schema và data**

`tests/unit/weekly-domain.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { weeklyReviewSchema, weeklySubmitSchema } from "@/lib/domain/weekly-schema";
import type { WeeklyTemplateItem } from "@/lib/domain/types";

const items: WeeklyTemplateItem[] = [
  { id: "a", seq: 1, itemType: "checkbox", content: "Quân số", required: true }, { id: "b", seq: 2, itemType: "number", content: "Kiểm tra đêm", required: true },
  { id: "c", seq: 3, itemType: "rating", content: "Tự đánh giá", required: true }, { id: "d", seq: 4, itemType: "text", content: "Ý kiến KH", required: false },
];
const ok = { answers: { a: { value: "ok", note: "" }, b: { value: "2", note: "" }, c: { value: "4", note: "" } }, backlog: [{ actionItemId: "x", decision: "carry", note: "Chờ vật tư" }], newItems: [], recommendation: "" };
const paths = (raw: unknown, backlog = ["x"]) => weeklySubmitSchema(items, backlog).safeParse(raw).error?.issues.map((i) => i.path.join(".")) ?? [];

describe("schema nộp báo cáo tuần", () => {
  it("đủ câu bắt buộc thì qua, câu không bắt buộc được bỏ trống", () => expect(paths(ok)).toEqual([]));
  it("thiếu câu bắt buộc, sai kiểu số, sai thang điểm", () => {
    expect(paths({ ...ok, answers: {} })).toEqual(["answers.a.value", "answers.b.value", "answers.c.value"]);
    expect(paths({ ...ok, answers: { ...ok.answers, b: { value: "hai", note: "" }, c: { value: "6", note: "" } } })).toEqual(["answers.b.value", "answers.c.value"]);
  });
  it("mục không đạt phải ghi rõ", () => expect(paths({ ...ok, answers: { ...ok.answers, a: { value: "not_ok", note: "" } } })).toEqual(["answers.a.note"]));
  it("mọi tồn đọng phải có quyết định và ghi chú", () => {
    expect(paths({ ...ok, backlog: [] })).toEqual(["backlog.0.decision"]);
    expect(paths({ ...ok, backlog: [{ actionItemId: "x", decision: "done", note: "" }] })).toEqual(["backlog.0.note"]);
  });
  it("trả lại bắt buộc nhận xét, duyệt thì không", () => {
    expect(weeklyReviewSchema.safeParse({ decision: "return", note: "" }).success).toBe(false);
    expect(weeklyReviewSchema.safeParse({ decision: "approve", note: "" }).success).toBe(true);
  });
});
```

`tests/unit/weekly-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  commanderWeeks, getWeeklyForm, getWeeklyReport, getWeeklyTemplates, listWeeklyReports, reviewWeeklyReport, saveWeeklyDraft, submitWeeklyReport, updateWeeklyTemplate,
} from "@/lib/data/weekly-reports";
import type { WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const S = IDS.sites;
const W1 = "2026-11-30";
const cmd = () => ctxFor(U.commanderS1);
const mgr = () => ctxFor(U.managerHn);
const filled = (over: Partial<WeeklyFormInput> = {}): WeeklyFormInput => {
  const f = getWeeklyForm(cmd(), W1);
  return {
    answers: Object.fromEntries(f.items.map((i) => [i.id, { value: i.itemType === "checkbox" ? "ok" : i.itemType === "text" ? "Ổn định" : "3", note: "" }])),
    backlog: f.backlog.map((b) => ({ actionItemId: b.item.id, decision: "carry" as const, note: "Chờ cấp vật tư" })), newItems: [], recommendation: "", ...over,
  };
};
const reportId = () => getDb().weeklyReports.find((r) => r.siteId === S.s1 && r.weekStart === W1)!.id;

describe("data/weekly-reports", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("quản lý thấy mọi mục tiêu trong phạm vi kể cả chưa nộp; nhắc quá hạn ghi hộp thư một lần", () => {
    const rows = listWeeklyReports(mgr(), { weekStart: W1 });
    expect(rows.map((r) => [r.siteId, r.state])).toEqual([[S.s1, "overdue"], [S.s2, "submitted"], [S.s3, "reviewed"]]);
    expect(rows[0]!.remindedAt).not.toBeNull();
    listWeeklyReports(mgr(), { weekStart: W1 });
    const reminders = getDb().outbox.filter((m) => m.kind === "weekly_report_reminder");
    expect(reminders.map((m) => m.relatedId).sort()).toEqual([`${S.s1}:${W1}`, `${S.s4}:${W1}`]);
    const late = listWeeklyReports(ctxFor(U.admin), { weekStart: W1 }).find((r) => r.siteId === S.s5)!;
    expect(late.lateDays).toBe(1);
  });
  it("form của chỉ huy: mọi việc còn mở của mục tiêu là tồn đọng; chỉ đóng được việc của mình", () => {
    const f = getWeeklyForm(cmd(), W1);
    expect(f).toMatchObject({ state: "overdue", editable: true });
    expect(f.backlog.map((b) => [b.item.title, b.canClose])).toEqual([["Thay bóng đèn hỏng khu bãi xe B2", true]]);
    expect(() => getWeeklyForm(cmd(), "2026-12-01")).toThrow(NotFoundError);
    expect(() => getWeeklyForm(cmd(), "rac")).toThrow(NotFoundError);
    expect(getWeeklyForm(cmd(), "2026-12-07")).toMatchObject({ state: "not_open", editable: false });
    expect(() => getWeeklyForm(mgr(), W1)).toThrow(ForbiddenError);
  });
  it("lưu nháp rồi mở lại thấy nội dung; nháp quá hạn vẫn là quá hạn", () => {
    expect(saveWeeklyDraft(cmd(), W1, { ...filled(), answers: { "wi-7": { value: "Đang viết dở", note: "" } }, backlog: [] }).ok).toBe(true);
    const f = getWeeklyForm(cmd(), W1);
    expect(f.values.answers["wi-7"]).toEqual({ value: "Đang viết dở", note: "" });
    expect(f.state).toBe("overdue");
  });
  it("nộp: thiếu quyết định tồn đọng bị chặn; chuyển tuần giữ việc mở và tăng số tuần tồn; việc mới thành việc cần xử lý", () => {
    expect(submitWeeklyReport(cmd(), W1, filled({ backlog: [] }))).toMatchObject({ ok: false, fieldErrors: { "backlog.0.decision": expect.any(String) } });
    const res = submitWeeklyReport(cmd(), W1, filled({ newItems: [{ title: "Xin cấp 2 bộ đàm mới", dueDate: "2026-12-20" }], recommendation: "Cấp thêm bộ đàm" }));
    expect(res.ok).toBe(true);
    const d = getWeeklyReport(mgr(), reportId());
    expect(d).toMatchObject({ state: "submitted", lateDays: 4, can: { review: true } });
    expect(d.backlog[0]).toMatchObject({ decision: "carry", note: "Chờ cấp vật tư", carriedWeeks: 2 });
    expect(d.newItems.map((i) => i.title)).toEqual(["Xin cấp 2 bộ đàm mới"]);
    expect(getDb().actionItems.at(-1)).toMatchObject({ sourceType: "weekly_report", siteId: S.s1, assigneeUserId: U.commanderS1 });
    setNow("2026-12-11T08:00:00+07:00");
    expect(getWeeklyForm(cmd(), "2026-12-07").backlog.map((b) => b.item.title)).toEqual(["Thay bóng đèn hỏng khu bãi xe B2", "Xin cấp 2 bộ đàm mới"]);
    expect(submitWeeklyReport(cmd(), W1, filled())).toMatchObject({ ok: false, error: "Báo cáo tuần này đã nộp." });
  });
  it("xử lý xong trong báo cáo thì đóng việc; không đóng hộ việc giao cho người khác", () => {
    const item = getDb().actionItems.find((a) => a.title.startsWith("Thay bóng"))!;
    item.assigneeUserId = U.managerHn;
    const done = filled({ backlog: [{ actionItemId: item.id, decision: "done", note: "Đã thay 3 bóng" }] });
    expect(submitWeeklyReport(cmd(), W1, done)).toMatchObject({ ok: false, fieldErrors: { "backlog.0.decision": "Việc này giao cho người khác, chỉ chuyển tuần được" } });
    expect(item.status).toBe("open");
    item.assigneeUserId = U.commanderS1;
    expect(submitWeeklyReport(cmd(), W1, done).ok).toBe(true);
    expect(item).toMatchObject({ status: "done", resolution: "Đã thay 3 bóng", closedBy: U.commanderS1 });
  });
  it("duyệt; trả lại thì chỉ huy sửa và nộp lại, không tạo trùng việc mới", () => {
    submitWeeklyReport(cmd(), W1, filled({ newItems: [{ title: "Xin cấp 2 bộ đàm mới", dueDate: "2026-12-20" }] }));
    const id = reportId();
    expect(() => reviewWeeklyReport(cmd(), id, { decision: "approve", note: "" })).toThrow(ForbiddenError);
    expect(reviewWeeklyReport(mgr(), id, { decision: "return", note: "" })).toMatchObject({ ok: false });
    expect(reviewWeeklyReport(mgr(), id, { decision: "return", note: "Ghi rõ ca thiếu người" }).ok).toBe(true);
    const again = getWeeklyForm(cmd(), W1);
    expect(again).toMatchObject({ editable: true, returnedNote: "Ghi rõ ca thiếu người" });
    expect(again.backlog).toHaveLength(1);
    const n = getDb().actionItems.length;
    expect(submitWeeklyReport(cmd(), W1, filled()).ok).toBe(true);
    expect(getDb().actionItems).toHaveLength(n);
    expect(reviewWeeklyReport(mgr(), id, { decision: "approve", note: "Tốt" }).ok).toBe(true);
    expect(getWeeklyReport(mgr(), id)).toMatchObject({ state: "reviewed", reviewNote: "Tốt", reviewerName: "Quản lý CN Hà Nội", can: { review: false } });
    expect(listActionItems(mgr(), { weeklyReportId: id })).toHaveLength(1);
  });
  it("sửa mẫu đã dùng tạo phiên bản mới, báo cáo cũ giữ mẫu cũ (Q28)", () => {
    const items = [{ itemType: "checkbox", content: "Đủ quân số", required: true }];
    expect(() => updateWeeklyTemplate(mgr(), { name: "Mẫu mới", items })).toThrow(ForbiddenError);
    expect(updateWeeklyTemplate(ctxFor(U.admin), { name: "Mẫu mới", items }).ok).toBe(true);
    expect(getWeeklyTemplates(ctxFor(U.admin)).map((t) => [t.version, t.active])).toEqual([[2, true], [1, false]]);
    expect(getWeeklyForm(cmd(), W1).items).toHaveLength(1);
    expect(getWeeklyReport(mgr(), `wr-${S.s3}-${W1}`).answers).toHaveLength(8);
    updateWeeklyTemplate(ctxFor(U.admin), { name: "Mẫu sửa tiếp", items });
    expect(getWeeklyTemplates(ctxFor(U.admin))).toHaveLength(2); // bản 2 chưa dùng: sửa tại chỗ
  });
  it("danh sách tuần của chỉ huy: tuần này, tuần trước, và tuần cũ đã có báo cáo", () => {
    expect(commanderWeeks(cmd()).map((w) => [w.weekStart, w.state])).toEqual([
      ["2026-12-07", "not_open"], [W1, "overdue"], ["2026-11-23", "reviewed"],
    ]);
  });
});
```

Chạy: `corepack pnpm test tests/unit/weekly-domain.test.ts tests/unit/weekly-data.test.ts`. Kỳ vọng: `weekly-domain` PASS (schema do Task 1 viết), `weekly-data` FAIL (chưa có module).

- [ ] **Step 2: Cài đặt lớp data**

`src/lib/data/weekly-reports.ts`:

```ts
import { carriedWeeks, isActive } from "@/lib/domain/action-item";
import { formatDate } from "@/lib/domain/format";
import { computeSlotStatus, summarizeStatuses } from "@/lib/domain/patrol";
import { can, inScope } from "@/lib/domain/permissions";
import { addDays, isRealDate, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type {
  AuditEntry, ID, ISODate, ISODateTime, WeeklyBacklogEntry, WeeklyItemType, WeeklyReport, WeeklyReportTemplate, WeeklySummary, WeeklyTemplateItem,
} from "@/lib/domain/types";
import { lateDays, WEEKLY_DUE_HOUR, weekEnd, weekLabel, weeklyState, type WeeklyState } from "@/lib/domain/weekly-report";
import { weeklyDraftSchema, weeklyReviewSchema, weeklySubmitSchema, weeklyTemplateSchema, type WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { ensureSlotsFor, nextId, type Db } from "@/lib/mock/store";
import { defaultAssignee, insertActionItem, listActionItems, setActionItemStatus, type ActionItemRow } from "./action-items";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { guardSiteId } from "./guard";
import { assertSiteInScope, requirePerm } from "./guards";
import { outboxFor, sendOutbox } from "./outbox";
import { submissionIndex } from "./patrol";
import { sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface WeeklyRow { siteId: ID; siteName: string; commanderName: string; reportId: ID | null; state: WeeklyState; submittedAt: ISODateTime | null; lateDays: number; backlog: number; remindedAt: ISODateTime | null }
export interface WeeklyFormData {
  weekStart: ISODate; label: string; siteName: string; state: WeeklyState; editable: boolean; reportId: ID | null; items: WeeklyTemplateItem[]; values: WeeklyFormInput;
  backlog: { item: ActionItemRow; canClose: boolean }[]; summary: WeeklySummary; returnedNote: string | null; today: ISODate;
}
export interface WeeklyReportDetail {
  id: ID; weekStart: ISODate; label: string; siteId: ID; siteName: string; commanderName: string; state: WeeklyState; submittedAt: ISODateTime | null; lateDays: number;
  answers: { id: ID; content: string; itemType: WeeklyItemType; value: string; note: string }[]; templateVersion: number; summary: WeeklySummary | null;
  backlog: { id: ID; code: string; title: string; decision: WeeklyBacklogEntry["decision"]; note: string; carriedWeeks: number }[]; newItems: ActionItemRow[]; recommendation: string;
  reviewNote: string | null; reviewerName: string | null; reviewedAt: ISODateTime | null; returned: boolean; activity: AuditEntry[]; userNames: Record<ID, string>; can: { review: boolean };
}

const commanderOf = (db: Db, siteId: ID) => db.assignments.find((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === "commander")?.employeeId ?? null;
const employeeName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "Chưa có chỉ huy";
const reportOf = (db: Db, siteId: ID, weekStart: ISODate) => db.weeklyReports.find((r) => r.siteId === siteId && r.weekStart === weekStart) ?? null;
/** Mục tiêu có dự án chạy trong tuần */
const projectInWeek = (db: Db, siteId: ID, w: ISODate) => db.projectSites.find((p) => p.siteId === siteId && p.fromDate <= weekEnd(w) && (p.toDate === null || p.toDate >= w)) ?? null;

export function computeWeeklySummary(db: Db, siteId: ID, weekStart: ISODate, now: Date): WeeklySummary {
  const to = weekEnd(weekStart);
  const today = toVnDate(now);
  for (let d = weekStart; d <= to && d <= today; d = addDays(d, 1)) ensureSlotsFor(d, db);
  const subs = submissionIndex(db);
  const s = summarizeStatuses(db.slots.filter((x) => x.siteId === siteId && x.slotDate >= weekStart && x.slotDate <= to).map((x) => computeSlotStatus(x, subs.get(x.id), now)));
  const inWeek = (iso: ISODateTime | null) => { const d = iso ? toVnDate(new Date(iso)) : ""; return d >= weekStart && d <= to; };
  const items = db.actionItems.filter((a) => a.siteId === siteId);
  return {
    compliancePct: s.compliancePct, slotTotal: s.total, missed: s.missed, unsafe: s.unsafe, incidents: db.incidents.filter((i) => i.siteId === siteId && inWeek(i.occurredAt)).length,
    actionsOpened: items.filter((a) => inWeek(a.createdAt)).length, actionsClosed: items.filter((a) => a.status === "done" && inWeek(a.closedAt)).length,
  };
}

/** Nhắc nộp báo cáo của tuần vừa qua: một thư cho mỗi (mục tiêu, tuần), tạo ở lần đọc đầu tiên sau hạn (Q2) */
export function ensureWeeklyReminders(db: Db, now: Date): void {
  const w = addDays(weekStartOf(toVnDate(now)), -7);
  for (const site of db.sites) {
    if (!projectInWeek(db, site.id, w) || weeklyState(reportOf(db, site.id, w), w, now) !== "overdue") continue;
    const relatedId = `${site.id}:${w}`;
    const commander = db.employees.find((e) => e.id === commanderOf(db, site.id));
    if (!commander || outboxFor(db, "weekly_report", relatedId).length > 0) continue;
    sendOutbox(db, {
      kind: "weekly_report_reminder", toName: commander.fullName, toAddress: `${commander.code.toLowerCase()}@example.com`, subject: `Nhắc nộp báo cáo tuần ${weekLabel(w)} – ${site.name}`,
      body: `Chào ${commander.fullName},\n\nBáo cáo tuần ${weekLabel(w)} của ${site.name} đã quá hạn từ ${WEEKLY_DUE_HOUR} ${formatDate(addDays(w, 7))}. Mở app, vào Hôm nay, mục Việc cần làm để nộp.`,
      linkPath: `/m/bao-cao-tuan/${w}`, relatedType: "weekly_report", relatedId,
    }, now);
  }
}

export function listWeeklyReports(ctx: Ctx, filter: { weekStart: ISODate }): WeeklyRow[] {
  requirePerm(ctx, "weekly_report.read");
  const { db } = ctx;
  ensureWeeklyReminders(db, ctx.now);
  return sitesInScope(db, ctx.scope).filter((s) => projectInWeek(db, s.id, filter.weekStart)).map((s) => {
    const r = reportOf(db, s.id, filter.weekStart);
    return {
      siteId: s.id, siteName: s.name, commanderName: employeeName(db, r?.commanderId ?? commanderOf(db, s.id)), reportId: r?.id ?? null, state: weeklyState(r, filter.weekStart, ctx.now),
      submittedAt: r?.submittedAt ?? null, lateDays: r?.submittedAt ? lateDays(r.submittedAt, filter.weekStart) : 0,
      backlog: r && r.status !== "draft" ? r.backlog.filter((b) => b.decision === "carry").length : db.actionItems.filter((a) => a.siteId === s.id && isActive(a)).length,
      remindedAt: outboxFor(db, "weekly_report", `${s.id}:${filter.weekStart}`)[0]?.createdAt ?? null,
    };
  });
}

/** Thư nhắc của một tuần trong phạm vi xem (web) */
export function weeklyReminders(ctx: Ctx, weekStart: ISODate) {
  requirePerm(ctx, "weekly_report.review");
  return sitesInScope(ctx.db, ctx.scope).flatMap((s) => outboxFor(ctx.db, "weekly_report", `${s.id}:${weekStart}`));
}

// ===== App chỉ huy =====
export function commanderWeeks(ctx: Ctx): { weekStart: ISODate; label: string; state: WeeklyState; submittedAt: ISODateTime | null }[] {
  requirePerm(ctx, "weekly_report.submit");
  const siteId = guardSiteId(ctx);
  const current = weekStartOf(toVnDate(ctx.now));
  const weeks = [0, 1, 2, 3, 4].map((n) => addDays(current, -7 * n));
  // Tuần cũ hơn tuần trước mà không có báo cáo: hệ thống chưa dùng tới, không liệt kê thành "quá hạn"
  return weeks.flatMap((w, n) => {
    const r = reportOf(ctx.db, siteId, w);
    return n > 1 && !r ? [] : [{ weekStart: w, label: weekLabel(w), state: weeklyState(r, w, ctx.now), submittedAt: r?.submittedAt ?? null }];
  });
}

function activeTemplate(db: Db): WeeklyReportTemplate {
  const t = db.weeklyTemplates.find((x) => x.active);
  if (!t) throw new NotFoundError("Chưa có mẫu báo cáo tuần đang dùng.");
  return t;
}

/** Tuần hợp lệ của app: ngày thứ Hai, không sau tuần này */
function assertWeek(ctx: Ctx, weekStart: ISODate): void {
  if (!isRealDate(weekStart) || weekStartOf(weekStart) !== weekStart || weekStart > toVnDate(ctx.now)) throw new NotFoundError("Không tìm thấy tuần báo cáo.");
}

/** Tồn đọng = mọi việc còn mở của mục tiêu, trừ việc do chính báo cáo này sinh ra (khi sửa lại sau trả về) */
function backlogItems(ctx: Ctx, siteId: ID, reportId: ID | null): ActionItemRow[] {
  return listActionItems(ctx, { siteId, statuses: ["open", "in_progress"] }).filter((i) => reportId === null || ctx.db.actionItems.find((a) => a.id === i.id)!.weeklyReportId !== reportId);
}

export function getWeeklyForm(ctx: Ctx, weekStart: ISODate): WeeklyFormData {
  requirePerm(ctx, "weekly_report.submit");
  const siteId = guardSiteId(ctx);
  assertWeek(ctx, weekStart);
  const { db } = ctx;
  ensureWeeklyReminders(db, ctx.now);
  const r = reportOf(db, siteId, weekStart);
  const state = weeklyState(r, weekStart, ctx.now);
  const draft = !r || r.status === "draft";
  // Nháp chưa nộp luôn theo mẫu đang dùng; đã nộp giữ mẫu lúc nộp
  const template = draft ? activeTemplate(db) : db.weeklyTemplates.find((t) => t.id === r.templateId)!;
  const backlog = draft ? backlogItems(ctx, siteId, r?.id ?? null) : [];
  return {
    weekStart, label: weekLabel(weekStart), siteName: db.sites.find((s) => s.id === siteId)!.name, state, editable: draft && state !== "not_open", reportId: r?.id ?? null, items: template.items,
    values: {
      answers: Object.fromEntries(template.items.map((i) => { const a = r?.answers.find((x) => x.itemId === i.id); return [i.id, { value: a?.value ?? "", note: a?.note ?? "" }]; })),
      backlog: backlog.map((b) => { const e = r?.backlog.find((x) => x.actionItemId === b.id); return { actionItemId: b.id, decision: e?.decision ?? "", note: e?.note ?? "" }; }),
      newItems: r?.newItems.map((n) => ({ ...n })) ?? [], recommendation: r?.recommendation ?? "",
    },
    backlog: backlog.map((item) => ({ item, canClose: item.assigneeUserId === ctx.user.id })),
    summary: (draft ? null : r.summary) ?? computeWeeklySummary(db, siteId, weekStart, ctx.now), returnedNote: r?.status === "draft" && r.returnedAt ? r.reviewNote : null, today: toVnDate(ctx.now),
  };
}

function openReport(ctx: Ctx, weekStart: ISODate): { siteId: ID; report: WeeklyReport | null; error: ActionResult | null } {
  requirePerm(ctx, "weekly_report.submit");
  const siteId = guardSiteId(ctx);
  assertWeek(ctx, weekStart);
  const report = reportOf(ctx.db, siteId, weekStart);
  if (report && report.status !== "draft") return { siteId, report, error: { ok: false, error: "Báo cáo tuần này đã nộp." } };
  if (weeklyState(report, weekStart, ctx.now) === "not_open") return { siteId, report, error: { ok: false, error: "Chưa tới ngày mở báo cáo tuần này (từ thứ Sáu)." } };
  return { siteId, report, error: null };
}

function upsert(ctx: Ctx, siteId: ID, weekStart: ISODate, existing: WeeklyReport | null): WeeklyReport {
  if (existing) return existing;
  const r: WeeklyReport = {
    id: nextId("wr"), siteId, projectId: projectInWeek(ctx.db, siteId, weekStart)?.projectId ?? "", templateId: "", commanderId: ctx.user.employeeId!, weekStart, status: "draft", answers: [], backlog: [], newItems: [],
    recommendation: "", summary: null, submittedAt: null, submittedBy: null, reviewedAt: null, reviewedBy: null, reviewNote: null, returnedAt: null,
  };
  ctx.db.weeklyReports.push(r);
  return r;
}

function writeContent(r: WeeklyReport, template: WeeklyReportTemplate, v: WeeklyFormInput, stillOpen: Set<ID>): void {
  // Việc đã đóng ở lần nộp trước (báo cáo bị trả lại) vẫn giữ trong bản chụp tồn đọng
  const closedBefore = r.backlog.filter((b) => b.decision === "done" && !stillOpen.has(b.actionItemId));
  const entries = v.backlog.flatMap((b) => (b.decision !== "" && stillOpen.has(b.actionItemId) ? [{ actionItemId: b.actionItemId, decision: b.decision, note: b.note }] : []));
  Object.assign(r, {
    templateId: template.id, answers: template.items.map((i) => ({ itemId: i.id, value: v.answers[i.id]?.value ?? "", note: v.answers[i.id]?.note ?? "" })),
    backlog: [...closedBefore, ...entries], newItems: v.newItems, recommendation: v.recommendation,
  });
}

export function saveWeeklyDraft(ctx: Ctx, weekStart: ISODate, raw: unknown): ActionResult {
  const { siteId, report, error } = openReport(ctx, weekStart);
  if (error) return error;
  const parsed = weeklyDraftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const open = new Set(backlogItems(ctx, siteId, report?.id ?? null).map((b) => b.id));
  const r = upsert(ctx, siteId, weekStart, report);
  writeContent(r, activeTemplate(ctx.db), parsed.data, open);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "weekly_report.draft", entityType: "weekly_report", entityId: r.id, summary: `Lưu nháp báo cáo tuần ${weekLabel(weekStart)}`, before: null, after: null });
  return { ok: true, data: undefined };
}

export function submitWeeklyReport(ctx: Ctx, weekStart: ISODate, raw: unknown): ActionResult<{ id: ID }> {
  const { siteId, report, error } = openReport(ctx, weekStart);
  if (error) return error as ActionResult<{ id: ID }>;
  const { db } = ctx;
  const template = activeTemplate(db);
  const backlog = backlogItems(ctx, siteId, report?.id ?? null);
  const parsed = weeklySubmitSchema(template.items, backlog.map((b) => b.id)).safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data as WeeklyFormInput;
  const fieldErrors: Record<string, string> = {};
  const today = toVnDate(ctx.now);
  v.backlog.forEach((b, i) => { if (b.decision === "done" && backlog.find((x) => x.id === b.actionItemId && x.assigneeUserId !== ctx.user.id)) fieldErrors[`backlog.${i}.decision`] = "Việc này giao cho người khác, chỉ chuyển tuần được"; });
  v.newItems.forEach((n, i) => { if (n.dueDate < today) fieldErrors[`newItems.${i}.dueDate`] = `Hạn không được trước hôm nay (${formatDate(today)})`; });
  if (Object.keys(fieldErrors).length) return { ok: false, error: INVALID_MESSAGE, fieldErrors };

  const r = upsert(ctx, siteId, weekStart, report);
  writeContent(r, template, v, new Set(backlog.map((b) => b.id)));
  for (const b of v.backlog) if (b.decision === "done" && backlog.some((x) => x.id === b.actionItemId)) setActionItemStatus(ctx, b.actionItemId, { status: "done", resolution: b.note });
  for (const n of v.newItems) {
    insertActionItem(db, { siteId, projectId: r.projectId || null, sourceType: "weekly_report", weeklyReportId: r.id, title: n.title, description: `Ghi trong báo cáo tuần ${weekLabel(weekStart)}`, assigneeUserId: defaultAssignee(db, siteId), dueDate: n.dueDate, userId: ctx.user.id }, ctx.now);
  }
  const before = { status: "draft" };
  // newItems đã thành việc cần xử lý: xóa khỏi báo cáo để nộp lại (sau trả về) không tạo trùng
  Object.assign(r, { newItems: [], status: "submitted", submittedAt: toIsoVn(ctx.now), submittedBy: ctx.user.id, commanderId: ctx.user.employeeId!, summary: computeWeeklySummary(db, siteId, weekStart, ctx.now), returnedAt: null, reviewNote: null });
  recordAudit(db, { userId: ctx.user.id, action: "weekly_report.submit", entityType: "weekly_report", entityId: r.id, summary: `Nộp báo cáo tuần ${weekLabel(weekStart)}`, before, after: { status: "submitted", backlog: r.backlog } });
  return { ok: true, data: { id: r.id } };
}

// ===== Web =====
function findReport(ctx: Ctx, id: ID): WeeklyReport {
  const r = ctx.db.weeklyReports.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy báo cáo tuần.");
  assertSiteInScope(ctx, r.siteId);
  return r;
}

export function getWeeklyReport(ctx: Ctx, id: ID): WeeklyReportDetail {
  requirePerm(ctx, "weekly_report.read");
  const r = findReport(ctx, id);
  const { db } = ctx;
  const template = db.weeklyTemplates.find((t) => t.id === r.templateId)!;
  return {
    id, weekStart: r.weekStart, label: weekLabel(r.weekStart), siteId: r.siteId, siteName: db.sites.find((s) => s.id === r.siteId)!.name, commanderName: employeeName(db, r.commanderId),
    state: weeklyState(r, r.weekStart, ctx.now), submittedAt: r.submittedAt, lateDays: r.submittedAt ? lateDays(r.submittedAt, r.weekStart) : 0, templateVersion: template.version,
    answers: template.items.map((i) => { const a = r.answers.find((x) => x.itemId === i.id); return { id: i.id, content: i.content, itemType: i.itemType, value: a?.value ?? "", note: a?.note ?? "" }; }),
    summary: r.summary,
    backlog: r.backlog.map((b) => { const it = db.actionItems.find((a) => a.id === b.actionItemId); return { id: b.actionItemId, code: it?.code ?? "", title: it?.title ?? "", decision: b.decision, note: b.note, carriedWeeks: carriedWeeks(b.actionItemId, db.weeklyReports) }; }),
    newItems: can(ctx.user, "action.read") ? listActionItems(ctx, { weeklyReportId: id }) : [], recommendation: r.recommendation,
    reviewNote: r.reviewNote, reviewerName: db.users.find((u) => u.id === r.reviewedBy)?.displayName ?? null, reviewedAt: r.reviewedAt, returned: r.returnedAt !== null,
    activity: auditFor(db, "weekly_report", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])),
    can: { review: can(ctx.user, "weekly_report.review") && r.status === "submitted" && inScope(ctx.user.scope, { branchId: db.sites.find((s) => s.id === r.siteId)!.branchId, siteIds: [r.siteId] }) },
  };
}

export function reviewWeeklyReport(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "weekly_report.review");
  const r = findReport(ctx, id);
  if (r.status !== "submitted") return { ok: false, error: r.status === "reviewed" ? "Báo cáo đã được duyệt trước đó." : "Báo cáo chưa nộp nên chưa duyệt được." };
  const parsed = weeklyReviewSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { decision, note } = parsed.data;
  const nowIso = toIsoVn(ctx.now);
  if (decision === "approve") Object.assign(r, { status: "reviewed", reviewedAt: nowIso, reviewedBy: ctx.user.id, reviewNote: note || null });
  else Object.assign(r, { status: "draft", returnedAt: nowIso, reviewedBy: ctx.user.id, reviewNote: note });
  recordAudit(ctx.db, { userId: ctx.user.id, action: decision === "approve" ? "weekly_report.review" : "weekly_report.return", entityType: "weekly_report", entityId: id, summary: decision === "approve" ? "Duyệt báo cáo tuần" : "Trả lại báo cáo tuần để sửa", before: { status: "submitted" }, after: { status: r.status, note } });
  return { ok: true, data: undefined };
}

export function getWeeklyTemplates(ctx: Ctx): WeeklyReportTemplate[] {
  requirePerm(ctx, "weekly_report.configure");
  return [...ctx.db.weeklyTemplates].sort((a, b) => b.version - a.version);
}

/** Mẫu đã có báo cáo đã nộp → tạo phiên bản mới; chưa dùng → sửa tại chỗ (Q28) */
export function updateWeeklyTemplate(ctx: Ctx, raw: unknown): ActionResult<{ version: number }> {
  requirePerm(ctx, "weekly_report.configure");
  const parsed = weeklyTemplateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const current = activeTemplate(db);
  const items: WeeklyTemplateItem[] = parsed.data.items.map((i, k) => ({ id: nextId("wi"), seq: k + 1, ...i }));
  const before = { name: current.name, version: current.version, items: current.items };
  const used = db.weeklyReports.some((r) => r.templateId === current.id);
  let target = current;
  if (used) {
    current.active = false;
    target = { id: nextId("wt"), name: parsed.data.name, version: current.version + 1, active: true, items, createdAt: toIsoVn(ctx.now) };
    db.weeklyTemplates.push(target);
  } else Object.assign(current, { name: parsed.data.name, items });
  recordAudit(db, { userId: ctx.user.id, action: "weekly_template.update", entityType: "weekly_template", entityId: target.id, summary: `Lưu mẫu báo cáo tuần phiên bản ${target.version}`, before, after: { name: target.name, version: target.version, items } });
  return { ok: true, data: { version: target.version } };
}
```

Chạy lại → PASS (13 test).

- [ ] **Step 3: App của chỉ huy (test component trước)**

`tests/component/weekly-form.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { WeeklyForm } from "@/app/m/(app)/bao-cao-tuan/[weekStart]/weekly-form";
import type { WeeklyFormData } from "@/lib/data/weekly-reports";

const submit = vi.fn<(week: string, values: unknown) => Promise<unknown>>(async () => ({ ok: true, data: { id: "wr-1" } }));
const draft = vi.fn<(week: string, values: unknown) => Promise<unknown>>(async () => ({ ok: true, data: undefined }));
vi.mock("@/app/m/(app)/bao-cao-tuan/actions", () => ({ submitWeeklyReportAction: (w: string, v: unknown) => submit(w, v), saveWeeklyDraftAction: (w: string, v: unknown) => draft(w, v) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

const form: WeeklyFormData = {
  weekStart: "2026-11-30", label: "30/11 – 06/12/2026", siteName: "S01", state: "overdue", editable: true, reportId: null, returnedNote: null, today: "2026-12-10",
  items: [{ id: "wi-1", seq: 1, itemType: "checkbox", content: "Quân số đủ", required: true }, { id: "wi-5", seq: 2, itemType: "number", content: "Số lần kiểm tra đêm", required: true }],
  values: { answers: { "wi-1": { value: "", note: "" }, "wi-5": { value: "", note: "" } }, backlog: [{ actionItemId: "ai-1", decision: "", note: "" }], newItems: [], recommendation: "" },
  backlog: [{ canClose: false, item: { id: "ai-1", code: "VX-0001", title: "Thay bóng đèn", description: "", sourceType: "manual", sourceLabel: "Giao trực tiếp", sourceHref: null, siteId: "s-01", siteName: "S01", assigneeUserId: "x", assigneeName: "Quản lý", dueDate: "2026-12-02", status: "open", overdue: true, createdAt: "", closedAt: null, resolution: null, carriedWeeks: 1, canUpdate: false, canManage: false } }],
  summary: { compliancePct: null, slotTotal: 0, missed: 0, unsafe: 0, incidents: 0, actionsOpened: 0, actionsClosed: 0 },
};

beforeEach(() => { submit.mockClear(); draft.mockClear(); });

it("nộp thiếu: báo lỗi từng mục, không gọi server; chọn Không đạt mới hiện ô ghi rõ", async () => {
  render(<WeeklyForm form={form} />);
  expect(screen.queryByLabelText(/Ghi rõ chỗ chưa đạt/)).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Nộp báo cáo" }));
  expect(await screen.findByText("Chọn một mức")).toBeVisible();
  expect(screen.getByText("Chọn Đã xử lý xong hoặc Chuyển tuần sau")).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
  await userEvent.click(within(screen.getByRole("radiogroup", { name: /Quân số đủ/ })).getByRole("radio", { name: "Không đạt" }));
  expect(screen.getByLabelText(/Ghi rõ chỗ chưa đạt/)).toBeVisible();
});
it("việc giao cho người khác chỉ chuyển tuần được; đủ thông tin thì nộp", async () => {
  render(<WeeklyForm form={form} />);
  const item = screen.getByTestId("ton-dong-VX-0001");
  expect(item).toHaveTextContent("Tồn 1 tuần");
  expect(within(item).getByRole("radio", { name: "Đã xử lý xong" })).toBeDisabled();
  await userEvent.click(within(screen.getByRole("radiogroup", { name: /Quân số đủ/ })).getByRole("radio", { name: "Đạt" }));
  await userEvent.type(screen.getByLabelText(/Số lần kiểm tra đêm/), "3");
  await userEvent.click(within(item).getByRole("radio", { name: "Chuyển tuần sau" }));
  await userEvent.type(within(item).getByLabelText(/Lý do chuyển tuần/), "Chờ cấp vật tư");
  await userEvent.click(screen.getByRole("button", { name: "Nộp báo cáo" }));
  expect(submit).toHaveBeenCalledWith("2026-11-30", expect.objectContaining({ answers: { "wi-1": { value: "ok", note: "" }, "wi-5": { value: "3", note: "" } }, backlog: [{ actionItemId: "ai-1", decision: "carry", note: "Chờ cấp vật tư" }] }));
});
it("lưu nháp không bắt đủ thông tin", async () => {
  render(<WeeklyForm form={form} />);
  await userEvent.click(screen.getByRole("button", { name: "Lưu nháp" }));
  expect(draft).toHaveBeenCalledTimes(1);
});
```

Chạy `corepack pnpm test tests/component/weekly-form.test.tsx` → FAIL. Viết:

`src/app/m/(app)/bao-cao-tuan/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { saveWeeklyDraft, submitWeeklyReport } from "@/lib/data/weekly-reports";
import type { WeeklyFormInput } from "@/lib/domain/weekly-schema";

export async function saveWeeklyDraftAction(weekStart: string, values: WeeklyFormInput) {
  const res = await withCtx((ctx) => saveWeeklyDraft(ctx, weekStart, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function submitWeeklyReportAction(weekStart: string, values: WeeklyFormInput) {
  const res = await withCtx((ctx) => submitWeeklyReport(ctx, weekStart, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
```

`src/app/m/(app)/bao-cao-tuan/page.tsx`:

```tsx
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { commanderWeeks } from "@/lib/data/weekly-reports";
import { formatDateTime } from "@/lib/domain/format";

export const metadata = { title: "Báo cáo tuần" };

export default async function WeeksPage() {
  const ctx = await getCtx("weekly_report.submit");
  const weeks = guardPage(() => commanderWeeks(ctx));
  return (
    <>
      <h1 className="text-xl font-bold">Báo cáo tuần</h1>
      <ul className="space-y-2">
        {weeks.map((w) => (
          <li key={w.weekStart}>
            <Link href={`/m/bao-cao-tuan/${w.weekStart}`} className="surface-frame flex min-h-12 items-center justify-between gap-3 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span className="space-y-1"><span className="block font-medium">Tuần {w.label}</span><StatusChip size="lg" {...WEEKLY_STATE_META[w.state]} />
                {w.submittedAt && <span className="block text-sm text-muted-foreground">Nộp lúc {formatDateTime(w.submittedAt)}</span>}</span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
```

`src/app/m/(app)/bao-cao-tuan/[weekStart]/page.tsx`:

```tsx
import Link from "next/link";
import { WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getWeeklyForm } from "@/lib/data/weekly-reports";
import { formatNumber, formatPercent } from "@/lib/domain/format";
import { WeeklyForm } from "./weekly-form";

export const metadata = { title: "Nộp báo cáo tuần" };

export default async function WeeklyFormPage({ params }: { params: Promise<{ weekStart: string }> }) {
  const { weekStart } = await params;
  const ctx = await getCtx("weekly_report.submit");
  const f = guardPage(() => getWeeklyForm(ctx, weekStart));
  const s = f.summary;
  return (
    <>
      <div className="space-y-1">
        <Link href="/m/bao-cao-tuan" className="inline-flex min-h-12 items-center text-accent-foreground underline">Các tuần khác</Link>
        <h1 className="text-xl font-bold">Báo cáo tuần {f.label}</h1>
        <p className="text-sm text-muted-foreground">{f.siteName}</p>
        <StatusChip size="lg" {...WEEKLY_STATE_META[f.state]} />
      </div>
      {f.returnedNote && <p role="note" className="rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"><strong>Quản lý trả lại:</strong> {f.returnedNote}</p>}
      <section aria-labelledby="so-lieu" className="surface-frame space-y-1 p-4">
        <h2 id="so-lieu" className="text-base font-semibold">Số liệu trong tuần</h2>
        {s.slotTotal === 0 ? <p className="text-muted-foreground">Chưa có số liệu tuần tra.</p> : <p>Tuân thủ tuần tra {formatPercent(s.compliancePct)} · Bỏ sót {formatNumber(s.missed)} · Không an toàn {formatNumber(s.unsafe)}</p>}
        <p>Sự cố {s.incidents} · Việc mới {s.actionsOpened} · Việc xong {s.actionsClosed}</p>
      </section>
      {f.editable ? <WeeklyForm form={f} /> : (
        <p className="surface-frame p-4">{f.state === "not_open" ? "Báo cáo tuần này mở từ thứ Sáu." : f.state === "reviewed" ? "Báo cáo đã được duyệt." : "Báo cáo đã nộp, đang chờ quản lý duyệt."}</p>
      )}
    </>
  );
}
```

`src/app/m/(app)/bao-cao-tuan/[weekStart]/weekly-form.tsx`:

```tsx
"use client";
import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm, useWatch, type FieldError, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { OVERDUE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { WeeklyFormData } from "@/lib/data/weekly-reports";
import { formatDate } from "@/lib/domain/format";
import { addDays } from "@/lib/domain/time";
import type { WeeklyTemplateItem } from "@/lib/domain/types";
import { weeklySubmitSchema, type WeeklyFormInput } from "@/lib/domain/weekly-schema";
import { cn } from "@/lib/utils";
import { saveWeeklyDraftAction, submitWeeklyReportAction } from "../actions";

type Form = UseFormReturn<WeeklyFormInput>;

function ErrorText({ id, error }: { id: string; error?: FieldError }) {
  return error ? <p id={id} role="alert" className="text-base text-destructive">{error.message}</p> : null;
}

/** Nhóm radio dạng nút cao 48px. Radio thật nằm trong <label> nên bàn phím và trình đọc màn hình dùng được. */
function Choice({ name, label, options, value, onChange, disabled = [], error, columns }: {
  name: string; label: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; disabled?: string[]; error?: FieldError; columns: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} aria-describedby={error ? `${name}-loi` : undefined} aria-invalid={error ? true : undefined} className="space-y-1">
      <div className={cn("grid gap-2", columns)}>
        {options.map((o) => (
          <label key={o.value} className={cn("flex min-h-12 items-center justify-center rounded-md border border-input px-3 text-center has-checked:border-primary has-checked:bg-accent has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring", disabled.includes(o.value) && "opacity-50")}>
            <input type="radio" className="sr-only" name={name} value={o.value} checked={value === o.value} disabled={disabled.includes(o.value)} onChange={() => onChange(o.value)} />{o.label}
          </label>
        ))}
      </div>
      <ErrorText id={`${name}-loi`} error={error} />
    </div>
  );
}

function TemplateItem({ item, form }: { item: WeeklyTemplateItem; form: Form }) {
  const path = `answers.${item.id}.value` as const;
  const notePath = `answers.${item.id}.note` as const;
  const value = useWatch({ control: form.control, name: path });
  const errors = form.formState.errors.answers?.[item.id];
  const error = errors?.value as FieldError | undefined;
  const label = `${item.seq}. ${item.content}`;
  const optional = !item.required && <span className="font-normal text-muted-foreground"> (không bắt buộc)</span>;
  if (item.itemType === "checkbox" || item.itemType === "rating") {
    const options = item.itemType === "checkbox" ? [{ value: "ok", label: "Đạt" }, { value: "not_ok", label: "Không đạt" }] : ["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }));
    return (
      <div className="space-y-2">
        <p className="font-medium">{label}{optional}</p>
        {item.itemType === "rating" && <p className="text-sm text-muted-foreground">1 là kém, 5 là rất tốt.</p>}
        <Choice name={path} label={label} options={options} value={value ?? ""} columns={item.itemType === "checkbox" ? "grid-cols-2" : "grid-cols-5"} error={error}
          onChange={(v) => form.setValue(path, v, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })} />
        {value === "not_ok" && (
          <div className="space-y-1"><label htmlFor={notePath} className="text-sm font-medium">Ghi rõ chỗ chưa đạt</label>
            <Textarea id={notePath} rows={2} aria-invalid={errors?.note ? true : undefined} aria-describedby={errors?.note ? `${notePath}-loi` : undefined} {...form.register(notePath)} />
            <ErrorText id={`${notePath}-loi`} error={errors?.note as FieldError | undefined} /></div>
        )}
      </div>
    );
  }
  const common = { id: path, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${path}-loi` : undefined, ...form.register(path) } as const;
  return (
    <div className="space-y-2">
      <label htmlFor={path} className="font-medium">{label}{optional}</label>
      {item.itemType === "number" ? <Input inputMode="numeric" className="h-12 text-base" {...common} /> : <Textarea rows={3} {...common} />}
      <ErrorText id={`${path}-loi`} error={error} />
    </div>
  );
}

export function WeeklyForm({ form: data }: { form: WeeklyFormData }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const resolver = useMemo(() => zodResolver(weeklySubmitSchema(data.items, data.backlog.map((b) => b.item.id)) as never) as unknown as Resolver<WeeklyFormInput>, [data.items, data.backlog]);
  const form = useForm<WeeklyFormInput>({ resolver, defaultValues: data.values });
  const added = useFieldArray({ control: form.control, name: "newItems" });
  const backlog = useWatch({ control: form.control, name: "backlog" });

  const run = (action: typeof saveWeeklyDraftAction | typeof submitWeeklyReportAction, message: string, leave: boolean) => start(async () => {
    const res = await action(data.weekStart, form.getValues());
    if (!res.ok) {
      const entries = Object.entries(res.fieldErrors ?? {});
      entries.forEach(([k, m], i) => form.setError(k as never, { message: m }, { shouldFocus: i === 0 }));
      if (entries.length === 0) toast.error(res.error);
      return;
    }
    toast.success(message);
    if (leave) router.push("/m/bao-cao-tuan"); else router.refresh();
  });
  const count = Object.keys(form.formState.errors).length;

  return (
    <form noValidate className="space-y-6" onSubmit={form.handleSubmit(() => run(submitWeeklyReportAction, "Đã nộp báo cáo tuần", true))}>
      <section aria-labelledby="muc-kiem-tra" className="space-y-5">
        <h2 id="muc-kiem-tra" className="text-base font-semibold">Tình hình trong tuần</h2>
        {data.items.map((it) => <TemplateItem key={it.id} item={it} form={form} />)}
      </section>
      <section aria-labelledby="ton-dong" className="space-y-3">
        <h2 id="ton-dong" className="text-base font-semibold">Việc tồn đọng ({data.backlog.length})</h2>
        {data.backlog.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Không còn việc nào tồn đọng.</p> : data.backlog.map(({ item, canClose }, i) => {
          const errors = form.formState.errors.backlog?.[i];
          const decision = backlog[i]?.decision ?? "";
          const noteId = `backlog.${i}.note` as const;
          return (
            <div key={item.id} data-testid={`ton-dong-${item.code}`} className="surface-frame space-y-3 p-4">
              <div className="space-y-1">
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.code} · {item.assigneeName} · Hạn {formatDate(item.dueDate)}</p>
                <p className="flex flex-wrap gap-x-3 text-sm">{item.overdue && <StatusChip size="lg" {...OVERDUE_META} />}{item.carriedWeeks > 0 && <span className="text-warning-fg">Tồn {item.carriedWeeks} tuần</span>}</p>
              </div>
              <Choice name={`backlog.${i}.decision`} label={`Cách xử lý ${item.title}`} value={decision} columns="grid-cols-2" disabled={canClose ? [] : ["done"]} error={errors?.decision as FieldError | undefined}
                options={[{ value: "done", label: "Đã xử lý xong" }, { value: "carry", label: "Chuyển tuần sau" }]}
                onChange={(v) => form.setValue(`backlog.${i}.decision`, v as "done" | "carry", { shouldDirty: true, shouldValidate: form.formState.isSubmitted })} />
              {!canClose && <p className="text-sm text-muted-foreground">Việc giao cho người khác nên chỉ chuyển tuần được.</p>}
              {decision !== "" && (
                <div className="space-y-1"><label htmlFor={noteId} className="text-sm font-medium">{decision === "done" ? "Kết quả xử lý" : "Lý do chuyển tuần"}</label>
                  <Textarea id={noteId} rows={2} aria-invalid={errors?.note ? true : undefined} aria-describedby={errors?.note ? `${noteId}-loi` : undefined} {...form.register(noteId)} />
                  <ErrorText id={`${noteId}-loi`} error={errors?.note as FieldError | undefined} /></div>
              )}
            </div>
          );
        })}
      </section>
      <section aria-labelledby="viec-moi" className="space-y-3">
        <h2 id="viec-moi" className="text-base font-semibold">Việc cần xử lý tuần sau</h2>
        {added.fields.map((f, i) => {
          const errors = form.formState.errors.newItems?.[i];
          return (
            <fieldset key={f.id} className="surface-frame space-y-3 p-4">
              <legend className="sr-only">Việc mới {i + 1}</legend>
              <div className="space-y-1"><label htmlFor={`newItems.${i}.title`} className="text-sm font-medium">Nội dung việc {i + 1}</label>
                <Input id={`newItems.${i}.title`} className="h-12 text-base" aria-invalid={errors?.title ? true : undefined} aria-describedby={errors?.title ? `viec-${i}-loi` : undefined} {...form.register(`newItems.${i}.title`)} />
                <ErrorText id={`viec-${i}-loi`} error={errors?.title} /></div>
              <div className="space-y-1"><label htmlFor={`newItems.${i}.dueDate`} className="text-sm font-medium">Hạn xử lý việc {i + 1}</label>
                <Controller control={form.control} name={`newItems.${i}.dueDate`} render={({ field }) => (
                  <DateInput id={`newItems.${i}.dueDate`} className="[&_button]:size-12 [&_input]:h-12 [&_input]:pr-12 [&_input]:text-base" value={field.value} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref} aria-invalid={errors?.dueDate ? true : undefined} aria-describedby={errors?.dueDate ? `han-${i}-loi` : undefined} />
                )} />
                <ErrorText id={`han-${i}-loi`} error={errors?.dueDate} /></div>
              <Button type="button" variant="ghost" className="h-12" onClick={() => added.remove(i)}><Trash2 aria-hidden className="size-4" />Bỏ việc {i + 1}</Button>
            </fieldset>
          );
        })}
        <Button type="button" variant="outline" className="h-12 w-full text-base" disabled={added.fields.length >= 10} onClick={() => added.append({ title: "", dueDate: addDays(data.today, 7) })}><Plus aria-hidden className="size-4" />Thêm việc mới</Button>
      </section>
      <div className="space-y-2">
        <label htmlFor="recommendation" className="font-medium">Đề xuất, kiến nghị<span className="font-normal text-muted-foreground"> (không bắt buộc)</span></label>
        <Textarea id="recommendation" rows={3} {...form.register("recommendation")} />
      </div>
      <div className="space-y-2">
        {form.formState.isSubmitted && count > 0 && <p role="status" className="text-base text-destructive">Còn mục chưa đúng. Xem các mục báo lỗi ở trên.</p>}
        <Button type="submit" disabled={pending} className="h-14 w-full text-base">{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Nộp báo cáo</Button>
        <Button type="button" variant="outline" disabled={pending} className="h-12 w-full text-base" onClick={() => run(saveWeeklyDraftAction, "Đã lưu nháp", false)}>Lưu nháp</Button>
      </div>
    </form>
  );
}
```

Chạy lại → PASS (3 test).

- [ ] **Step 4: Web: danh sách, chi tiết, duyệt, mẫu**

`src/app/(admin)/bao-cao-tuan/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { reviewWeeklyReport, updateWeeklyTemplate } from "@/lib/data/weekly-reports";

export async function reviewWeeklyReportAction(id: string, values: Record<string, unknown>) {
  const res = await withCtx((ctx) => reviewWeeklyReport(ctx, id, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function updateWeeklyTemplateAction(values: Record<string, unknown>) {
  const res = await withCtx((ctx) => updateWeeklyTemplate(ctx, values));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
```

`src/app/(admin)/bao-cao-tuan/weekly-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { WeeklyRow } from "@/lib/data/weekly-reports";
import { formatDateTime } from "@/lib/domain/format";

const columns: ColumnDef<WeeklyRow, unknown>[] = [
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row: { original: r } }) => (r.reportId ? <Link className="font-medium text-accent-foreground hover:underline" href={`/bao-cao-tuan/${r.reportId}`}>{r.siteName}</Link> : <span className="font-medium">{r.siteName}</span>) },
  { accessorKey: "commanderName", header: "Chỉ huy", meta: { label: "Chỉ huy" } },
  { accessorKey: "state", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...WEEKLY_STATE_META[r.state]} detail={r.lateDays > 0 ? `nộp trễ ${r.lateDays} ngày` : undefined} /> },
  { accessorKey: "submittedAt", header: "Nộp lúc", meta: { label: "Nộp lúc" }, cell: ({ row: { original: r } }) => (r.submittedAt ? formatDateTime(r.submittedAt) : "—") },
  { accessorKey: "backlog", header: "Việc tồn đọng", meta: { label: "Việc tồn đọng", numeric: true } },
  { accessorKey: "remindedAt", header: "Đã nhắc lúc", meta: { label: "Đã nhắc lúc" }, cell: ({ row: { original: r } }) => (r.remindedAt ? formatDateTime(r.remindedAt) : "—") },
];

export function WeeklyTable({ rows }: { rows: WeeklyRow[] }) {
  return <DataTable<WeeklyRow> tableId="bao-cao-tuan" label="Báo cáo tuần theo mục tiêu" data={rows} columns={columns} getRowId={(r) => r.siteId} getSearchText={(r) => `${r.siteName} ${r.commanderName}`} searchPlaceholder="Tìm mục tiêu, chỉ huy"
    facets={[{ columnId: "state", title: "Trạng thái", options: Object.entries(WEEKLY_STATE_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
```

`src/app/(admin)/bao-cao-tuan/page.tsx`:

```tsx
import Link from "next/link";
import { ClipboardList, Settings2 } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { OutboxPreview } from "@/components/patterns/outbox-preview";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { UrlSelect } from "@/components/patterns/url-filters";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listWeeklyReports, weeklyReminders } from "@/lib/data/weekly-reports";
import { can } from "@/lib/domain/permissions";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { weekLabel } from "@/lib/domain/weekly-report";
import { WeeklyTable } from "./weekly-table";

export const metadata = { title: "Báo cáo tuần" };

export default async function WeeklyReportsPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const { tuan } = await searchParams;
  const ctx = await getCtx("weekly_report.read");
  const current = weekStartOf(toVnDate(ctx.now));
  const weeks = Array.from({ length: 8 }, (_, n) => addDays(current, -7 * n));
  // Mặc định tuần vừa kết thúc: đó là tuần đang chờ nộp và duyệt
  const week = tuan && weeks.includes(tuan) ? tuan : weeks[1]!;
  const rows = listWeeklyReports(ctx, { weekStart: week });
  const count = (...s: string[]) => rows.filter((r) => s.includes(r.state)).length;
  const reminders = can(ctx.user, "weekly_report.review") ? weeklyReminders(ctx, week) : [];
  return (
    <>
      <PageHeader title="Báo cáo tuần" description={`Tuần ${weekLabel(week)}. Hạn nộp 12:00 thứ Hai tuần sau.`}
        actions={can(ctx.user, "weekly_report.configure") ? <Button asChild variant="outline"><Link href="/bao-cao-tuan/mau"><Settings2 aria-hidden className="size-4" />Mẫu báo cáo</Link></Button> : undefined} />
      <UrlSelect param="tuan" label="Tuần" value={week} options={weeks.map((w) => ({ value: w, label: weekLabel(w) }))} />
      {rows.length === 0 ? <EmptyState icon={ClipboardList} title="Không có mục tiêu nào" description="Không có mục tiêu nào chạy dự án trong tuần này." /> : (<>
        <KpiStrip label="Tình hình nộp báo cáo" items={[
          { id: "da-nop", label: "Đã nộp", value: `${count("submitted", "reviewed")}/${rows.length}`, primary: true }, { id: "cho-duyet", label: "Chờ duyệt", value: String(count("submitted")) },
          { id: "qua-han", label: "Quá hạn", value: String(count("overdue")), tone: "missed", alert: count("overdue") > 0 }, { id: "ton-dong", label: "Việc tồn đọng", value: String(rows.reduce((n, r) => n + r.backlog, 0)) },
        ]} />
        <WeeklyTable rows={rows} />
      </>)}
      {reminders.length > 0 && <SectionCard id="thu-nhac" title={`Thư nhắc đã gửi (${reminders.length})`}><div className="grid gap-3 lg:grid-cols-2">{reminders.map((m) => <OutboxPreview key={m.id} message={m} showLink={false} />)}</div></SectionCard>}
    </>
  );
}
```

`src/app/(admin)/bao-cao-tuan/[id]/review-form.tsx`:

```tsx
"use client";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { reviewWeeklyReportAction } from "../actions";

export function ReviewActions({ id }: { id: string }) {
  return (
    <>
      <FormDialog title="Trả lại báo cáo" description="Chỉ huy sửa rồi nộp lại trên app." trigger={<Button variant="outline">Trả lại</Button>}>
        <SchemaForm schemaKey="weeklyReview" submitLabel="Trả lại" successMessage="Đã trả lại báo cáo" defaults={{ decision: "return", note: "" }} action={(v) => reviewWeeklyReportAction(id, v)}
          fields={[{ name: "note", label: "Chỗ cần sửa", type: "textarea", required: true }]} />
      </FormDialog>
      <FormDialog title="Duyệt báo cáo tuần" trigger={<Button>Duyệt</Button>}>
        <SchemaForm schemaKey="weeklyReview" submitLabel="Duyệt" successMessage="Đã duyệt báo cáo tuần" defaults={{ decision: "approve", note: "" }} action={(v) => reviewWeeklyReportAction(id, v)}
          fields={[{ name: "note", label: "Nhận xét", type: "textarea" }]} />
      </FormDialog>
    </>
  );
}
```

`src/app/(admin)/bao-cao-tuan/[id]/page.tsx`:

```tsx
import { ActionItemList } from "@/components/patterns/action-item-list";
import { PASS_META, WEEKLY_STATE_META } from "@/components/patterns/business-status";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getWeeklyReport, type WeeklyReportDetail } from "@/lib/data/weekly-reports";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/domain/format";
import { ReviewActions } from "./review-form";

export const metadata = { title: "Chi tiết báo cáo tuần" };

const wrap = (text: string) => <span className="block min-w-[16rem] whitespace-normal">{text}</span>;
function answer(a: WeeklyReportDetail["answers"][number]) {
  if (a.value === "") return "—";
  if (a.itemType === "checkbox") return <StatusChip {...PASS_META[a.value === "ok" ? "pass" : "fail"]} />;
  return a.itemType === "rating" ? `${a.value}/5` : wrap(a.value);
}

export default async function WeeklyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("weekly_report.read");
  const d = guardPage(() => getWeeklyReport(ctx, decodeURIComponent(id)));
  const s = d.summary;
  const header = (
    <RecordHeader title={`Báo cáo tuần ${d.label}`} subtitle={<>{d.siteName} · {d.commanderName}</>}
      chips={<StatusChip {...WEEKLY_STATE_META[d.state]} detail={d.lateDays > 0 ? `nộp trễ ${d.lateDays} ngày` : undefined} />}
      stats={[
        { id: "nop-luc", label: "Nộp lúc", value: d.submittedAt ? formatDateTime(d.submittedAt) : "Chưa nộp" },
        { id: "tuan-thu", label: "Tuân thủ tuần tra", value: s && s.slotTotal > 0 ? formatPercent(s.compliancePct) : "Chưa có số liệu" },
        { id: "su-co", label: "Sự cố trong tuần", value: s ? String(s.incidents) : "—" },
        { id: "chuyen-tuan", label: "Việc chuyển tuần", value: String(d.backlog.filter((b) => b.decision === "carry").length), href: "#ton-dong" },
      ]}
      actions={d.can.review ? <ReviewActions id={d.id} /> : undefined} />
  );
  const content = (<>
    {d.returned && <p role="note" className="rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">Đã trả lại để sửa: {d.reviewNote}</p>}
    <SectionCard id="tong-hop" title="Tổng hợp tuần" description="Số liệu chốt lúc nộp.">
      {!s ? <p className="text-sm text-muted-foreground">Có sau khi chỉ huy nộp báo cáo.</p> : <DefinitionList items={[
        { label: "Lượt tuần tra", value: s.slotTotal === 0 ? "Chưa có số liệu tuần tra" : formatNumber(s.slotTotal) }, { label: "Bỏ sót", value: formatNumber(s.missed) }, { label: "Không an toàn", value: formatNumber(s.unsafe) },
        { label: "Sự cố", value: formatNumber(s.incidents) }, { label: "Việc mới", value: formatNumber(s.actionsOpened) }, { label: "Việc đã xong", value: formatNumber(s.actionsClosed) },
      ]} />}
    </SectionCard>
    <SectionCard id="noi-dung-bao-cao" title="Nội dung báo cáo" description={`Theo mẫu phiên bản ${d.templateVersion}.`}>
      <SimpleTable caption="Các mục báo cáo" columns={["Mục", "Trả lời", "Ghi chú"]} empty="Mẫu không có mục nào." rows={d.answers.map((a) => ({ key: a.id, cells: [wrap(a.content), answer(a), a.note ? wrap(a.note) : "—"] }))} />
    </SectionCard>
    <SectionCard id="ton-dong" title="Việc tồn đọng">
      <SimpleTable caption="Việc tồn đọng" columns={["Mã", "Việc", "Cách xử lý", "Ghi chú", "Số tuần tồn"]} empty="Không có việc tồn đọng." rows={d.backlog.map((b) => ({ key: b.id, cells: [<span key="m" className="font-mono text-xs">{b.code}</span>, wrap(b.title), b.decision === "done" ? "Đã xử lý xong" : "Chuyển tuần sau", wrap(b.note), <span key="n" className="tabular">{b.carriedWeeks}</span>] }))} />
    </SectionCard>
    <SectionCard id="viec-moi" title="Việc mới ghi trong báo cáo"><ActionItemList items={d.newItems} empty="Không có việc mới." /></SectionCard>
    <SectionCard id="de-xuat" title="Đề xuất, kiến nghị"><p className="text-sm whitespace-pre-line">{d.recommendation || "Không có đề xuất."}</p></SectionCard>
    {d.state === "reviewed" && <SectionCard id="phe-duyet" title="Phê duyệt"><DefinitionList items={[{ label: "Người duyệt", value: d.reviewerName }, { label: "Duyệt lúc", value: d.reviewedAt ? formatDateTime(d.reviewedAt) : null }, { label: "Nhận xét", value: d.reviewNote ?? "Không có" }]} /></SectionCard>}
  </>);
  return <RecordLayout header={header} tabs={[{ value: "bao-cao", label: "Báo cáo", content }]} activity={d.activity} users={d.userNames} />;
}
```

`src/app/(admin)/bao-cao-tuan/mau/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { getWeeklyTemplates } from "@/lib/data/weekly-reports";
import { formatDate } from "@/lib/domain/format";
import { TemplateForm } from "./template-form";

export const metadata = { title: "Mẫu báo cáo tuần" };

export default async function WeeklyTemplatePage() {
  const ctx = await getCtx("weekly_report.configure");
  const templates = getWeeklyTemplates(ctx);
  const active = templates.find((t) => t.active)!;
  return (
    <>
      <PageHeader title="Mẫu báo cáo tuần" description={`Đang dùng phiên bản ${active.version}. Lưu mẫu đã có báo cáo sẽ tạo phiên bản mới, báo cáo cũ giữ mẫu cũ.`} />
      <TemplateForm key={`${active.id}-${active.items.map((i) => i.id).join()}`} name={active.name} items={active.items.map(({ itemType, content, required }) => ({ itemType, content, required }))} />
      <SectionCard id="phien-ban" title="Các phiên bản">
        <SimpleTable caption="Các phiên bản mẫu" columns={["Phiên bản", "Tên", "Số mục", "Ngày tạo", "Trạng thái"]} empty="" rows={templates.map((t) => ({ key: t.id, cells: [String(t.version), t.name, String(t.items.length), formatDate(t.createdAt), t.active ? "Đang dùng" : "Ngưng dùng"] }))} />
      </SectionCard>
    </>
  );
}
```

`src/app/(admin)/bao-cao-tuan/mau/template-form.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WeeklyItemType } from "@/lib/domain/types";
import { weeklyTemplateSchema } from "@/lib/domain/weekly-schema";
import { updateWeeklyTemplateAction } from "../actions";

const TYPES: Record<WeeklyItemType, string> = { checkbox: "Đạt / Không đạt", number: "Số", rating: "Mức 1–5", text: "Đoạn chữ" };
interface Values { name: string; items: { itemType: WeeklyItemType; content: string; required: boolean }[] }

export function TemplateForm(defaults: Values) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(weeklyTemplateSchema as never) as unknown as Resolver<Values>, defaultValues: defaults });
  const items = useFieldArray({ control: form.control, name: "items" });
  const { errors, isDirty } = form.formState;
  useUnsavedWarning(isDirty && !pending);
  const submit = form.handleSubmit(() => start(async () => {
    const res = await updateWeeklyTemplateAction(form.getValues() as unknown as Record<string, unknown>);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(`Đã lưu mẫu phiên bản ${res.data.version}`);
    form.reset(form.getValues());
    router.refresh();
  }));
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <Field label="Tên mẫu" htmlFor="name" required error={errors.name?.message} className="max-w-xl"><Input id="name" aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "name-loi" : undefined} {...form.register("name")} /></Field>
      <ol className="surface-frame divide-y">
        {items.fields.map((f, i) => {
          const error = errors.items?.[i]?.content?.message;
          return (
            <li key={f.id} data-testid="muc-mau" className="grid gap-3 p-3 md:grid-cols-[minmax(0,1fr)_180px_auto_auto] md:items-end">
              <Field label={`Mục ${i + 1}`} htmlFor={`muc-${i}`} required error={error}><Input id={`muc-${i}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `muc-${i}-loi` : undefined} {...form.register(`items.${i}.content`)} /></Field>
              <Field label={`Kiểu trả lời mục ${i + 1}`} htmlFor={`kieu-${i}`} required><select id={`kieu-${i}`} className={selectClass} {...form.register(`items.${i}.itemType`)}>{Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" {...form.register(`items.${i}.required`)} />Bắt buộc</label>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa mục ${i + 1} lên`} disabled={i === 0} onClick={() => items.move(i, i - 1)}><ArrowUp aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa mục ${i + 1} xuống`} disabled={i === items.fields.length - 1} onClick={() => items.move(i, i + 1)}><ArrowDown aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Xóa mục ${i + 1}`} disabled={items.fields.length === 1} onClick={() => items.remove(i)}><Trash2 aria-hidden className="size-4" /></Button>
              </div>
            </li>
          );
        })}
      </ol>
      <Button type="button" variant="outline" disabled={items.fields.length >= 30} onClick={() => items.append({ itemType: "checkbox", content: "", required: true })}><Plus aria-hidden className="size-4" />Thêm mục</Button>
      <StickySaveBar visible={isDirty} saving={pending} submitLabel="Lưu mẫu" onCancel={() => form.reset(defaults)} />
    </form>
  );
}
```

- [ ] **Step 5: E2E theo nghiệp vụ**

`tests/e2e/weekly-report.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("quản lý thấy mục tiêu chưa nộp và thư nhắc; duyệt báo cáo chờ duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan");
  await expect(page.getByTestId("kpi-da-nop")).toContainText("2/3");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Quá hạn");
  await expect(page.locator("#thu-nhac").getByTestId("thu-di")).toHaveCount(1);
  await page.getByRole("link", { name: "An Phú Riverside (demo)" }).click();
  await expect(page.locator("#noi-dung-bao-cao")).toContainText("Thiếu 1 người ca đêm thứ Năm.");
  await page.getByRole("button", { name: "Duyệt", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Nhận xét").fill("Đã ghi nhận, bổ sung người tuần tới");
  await page.getByRole("dialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.locator("#phe-duyet")).toContainText("Đã ghi nhận, bổ sung người tuần tới");
  await expect(page.getByRole("button", { name: "Duyệt", exact: true })).toHaveCount(0);
  await page.goto("/bao-cao-tuan");
  await expect(page.getByTestId("kpi-cho-duyet")).toContainText("0");
});

test("quản trị sửa mẫu tạo phiên bản mới; quản lý không vào được màn mẫu", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/bao-cao-tuan/mau");
  await page.getByRole("button", { name: "Thêm mục" }).click();
  await page.getByLabel(/^Mục 9/).fill("Vệ sinh chốt trực sạch sẽ");
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  await expect(page.getByText("Đang dùng phiên bản 2.")).toBeVisible();
  await expect(page.getByTestId("muc-mau")).toHaveCount(9);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan/mau");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```

`tests/e2e/m/weekly-report-app.spec.ts`:

```ts
import { expect, test, type Page } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

async function fillItems(page: Page) {
  // Radio thật ẩn sau nhãn nên bấm vào nhãn như người dùng
  for (const g of await page.getByRole("radiogroup", { name: /^[1-4]\. / }).all()) await g.getByText("Đạt", { exact: true }).click();
  await page.getByRole("radiogroup", { name: /^6\. / }).getByText("4", { exact: true }).click();
  await page.getByLabel(/^5\. /).fill("2");
  await page.getByLabel(/^7\. /).fill("Ca trực ổn định");
}

test("chỉ huy: nhắc quá hạn → nộp kèm chuyển tồn đọng → quản lý duyệt → tuần sau việc vẫn còn, tồn 2 tuần", async ({ page, request }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m");
  const todo = page.getByTestId("viec-can-lam-item").first();
  await expect(todo).toContainText("Quá hạn từ 12:00 07/12/2026");
  await todo.getByRole("link").click();
  await expect(page).toHaveURL(/\/m\/bao-cao-tuan\/2026-11-30$/);

  await page.getByRole("button", { name: "Nộp báo cáo" }).click();
  await expect(page.getByText("Còn mục chưa đúng. Xem các mục báo lỗi ở trên.")).toBeVisible();
  await fillItems(page);
  const backlog = page.locator('[data-testid^="ton-dong-"]');
  await expect(backlog).toHaveCount(1);
  await backlog.getByText("Chuyển tuần sau", { exact: true }).click();
  await backlog.getByLabel("Lý do chuyển tuần").fill("Ban quản lý hẹn cấp bóng tuần tới");
  await page.getByRole("button", { name: "Nộp báo cáo" }).click();
  await expect(page).toHaveURL(/\/m\/bao-cao-tuan$/);
  await expect(page.getByRole("link", { name: /30\/11 – 06\/12\/2026/ })).toContainText("Chờ duyệt");
  await page.goto("/m");
  await expect(page.getByText("Nộp báo cáo tuần 30/11 – 06/12/2026")).toHaveCount(0);

  await loginAs(page, IDS.users.managerHn);
  await page.goto("/bao-cao-tuan");
  await page.getByRole("link", { name: "An Phú Tower (demo)" }).click();
  await expect(page.locator("#ton-dong")).toContainText("Ban quản lý hẹn cấp bóng tuần tới");
  await page.getByRole("button", { name: "Duyệt", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.locator("#phe-duyet")).toBeVisible();

  await setClock(request, "2026-12-11T08:00:00+07:00");
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m/bao-cao-tuan/2026-12-07");
  await expect(page.locator('[data-testid^="ton-dong-"]')).toContainText("Tồn 2 tuần");
});

test("lưu nháp giữ nội dung; bảo vệ không vào được báo cáo tuần", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m/bao-cao-tuan/2026-11-30");
  await page.getByLabel(/^7\. /).fill("Đang viết dở");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page.getByText("Đã lưu nháp")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(/^7\. /)).toHaveValue("Đang viết dở");
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/bao-cao-tuan");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```

Chạy: `E2E_PORT=3143 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=desktop --project=mobile tests/e2e/weekly-report.spec.ts tests/e2e/m/weekly-report-app.spec.ts`. Kỳ vọng: 4 PASS.

- [ ] **Step 6: Gate và commit**

Chạy gate với `E2E_PORT=3143`. Kỳ vọng: tất cả PASS.

```bash
git add -A && git commit -m "feat(bao-cao-tuan): nộp trên app kèm tồn đọng, duyệt và mẫu trên web

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Đào tạo – app Học tập

**Model gợi ý:** Sonnet (toàn bộ code có sẵn). **Cổng e2e:** 3144. **Worktree:** `.superpowers/wt/d2-4`, nhánh `feat/dot-2-t4`. Chạy song song với Task 2, 3, 5–7.

**Files:**
- Create: `src/lib/domain/quiz.ts`, `src/lib/data/training-learn.ts`
- Create: `src/app/m/(app)/hoc-tap/{actions.ts,[enrollmentId]/page.tsx,[enrollmentId]/bai/[lessonId]/page.tsx,[enrollmentId]/bai/[lessonId]/complete-lesson.tsx,[enrollmentId]/kiem-tra/page.tsx,[enrollmentId]/kiem-tra/quiz-form.tsx,[enrollmentId]/start-quiz.tsx}`
- Modify: `src/app/m/(app)/hoc-tap/page.tsx`, `tests/e2e/m/guard-today.spec.ts` (1 dòng)
- Test: `tests/unit/{quiz,training-learn}.test.ts`, `tests/component/quiz-form.test.tsx`, `tests/e2e/m/training-app.spec.ts`

**Interfaces:**
- Consumes (Task 1): kiểu `Quiz*`, `Lesson`, `CourseEnrollment`, `submitAttemptSchema`, `AttemptAnswers`, `ENROLLMENT_STATUS_META`, `DOT2`, `guardSiteId`.
- Produces: `gradeAttempt`. Route `/m/hoc-tap/[enrollmentId]` (Task 1 `guardTodos` đã trỏ tới).

- [ ] **Step 1: Chấm điểm và lượt làm (test trước)**

`tests/unit/quiz.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { attemptDeadline, canStartAttempt, gradeAttempt, gradeQuestion, isLate, questionOrder } from "@/lib/domain/quiz";
import type { QuestionType, Quiz, QuizQuestion } from "@/lib/domain/types";

const q = (id: string, questionType: QuestionType, correct: string[], options = ["a", "b", "c"], points = 1): QuizQuestion =>
  ({ id, seq: 1, questionType, content: id, points, options: options.map((o, i) => ({ id: o, seq: i + 1, content: o, isCorrect: correct.includes(o) })) });
const quiz = (questions: QuizQuestion[], over: Partial<Quiz> = {}): Quiz => ({ id: "qz", courseId: "c", title: "t", quizType: "test", passScore: 75, maxAttempts: 3, timeLimitMin: 10, shuffleQuestions: true, questions, ...over });

describe("chấm điểm (Q8)", () => {
  it("một đáp án: đúng khi chọn đúng một phương án đúng", () => {
    expect(gradeQuestion(q("1", "single", ["a"]), ["a"]).isCorrect).toBe(true);
    expect(gradeQuestion(q("1", "single", ["a"]), ["a", "b"]).isCorrect).toBe(false);
    expect(gradeQuestion(q("1", "true_false", ["b"]), []).isCorrect).toBe(false);
  });
  it("nhiều đáp án: tập chọn phải bằng đúng tập đáp án, không có điểm từng phần", () => {
    expect(gradeQuestion(q("1", "multi", ["a", "c"]), ["c", "a"]).pointsAwarded).toBe(1);
    expect(gradeQuestion(q("1", "multi", ["a", "c"]), ["a"]).pointsAwarded).toBe(0);
    expect(gradeQuestion(q("1", "multi", ["a", "c"]), ["a", "b", "c"]).pointsAwarded).toBe(0);
  });
  it("checklist: đủ mục bắt buộc là đúng, tích thêm không trừ", () => {
    expect(gradeQuestion(q("1", "checklist", ["a", "b"]), ["a", "b", "c"]).isCorrect).toBe(true);
    expect(gradeQuestion(q("1", "checklist", ["a", "b"]), ["a"]).isCorrect).toBe(false);
  });
  it("phương án lạ bị bỏ qua, chọn trùng chỉ tính một", () => {
    expect(gradeQuestion(q("1", "single", ["a"]), ["a", "a", "zzz"])).toMatchObject({ isCorrect: true, selectedOptionIds: ["a"] });
  });
  it("điểm có trọng số, làm tròn, đạt khi ≥ điểm chuẩn", () => {
    const z = quiz([q("1", "single", ["a"], undefined, 2), q("2", "single", ["a"])], { passScore: 67 });
    expect(gradeAttempt(z, { "1": ["a"] })).toMatchObject({ score: 67, passed: true });
    expect(gradeAttempt(z, {})).toMatchObject({ score: 0, passed: false });
    expect(gradeAttempt(quiz([]), {})).toMatchObject({ score: 0, passed: false });
  });
});

describe("lượt làm", () => {
  const z = quiz(["1", "2", "3", "4", "5", "6"].map((id) => q(id, "single", ["a"])));
  it("thứ tự câu xáo cố định theo id lượt (Q13)", () => {
    expect(questionOrder(z, "qa-1")).toEqual(questionOrder(z, "qa-1"));
    expect([...questionOrder(z, "qa-1")].sort()).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(new Set(["qa-1", "qa-2", "qa-3", "qa-4"].map((k) => questionOrder(z, k).join())).size).toBeGreaterThan(1);
    expect(questionOrder({ ...z, shuffleQuestions: false }, "qa-1")).toEqual(["1", "2", "3", "4", "5", "6"]);
  });
  it("hạn giờ và ân hạn 60 giây (Q12)", () => {
    const startedAt = "2026-12-10T21:00:00+07:00";
    expect(attemptDeadline(z, startedAt)!.toISOString()).toBe("2026-12-10T14:10:00.000Z");
    expect(isLate(z, startedAt, new Date("2026-12-10T21:11:00+07:00"))).toBe(false);
    expect(isLate(z, startedAt, new Date("2026-12-10T21:11:01+07:00"))).toBe(true);
    expect(isLate({ ...z, timeLimitMin: null }, startedAt, new Date("2027-01-01T00:00:00+07:00"))).toBe(false);
  });
  it("được làm khi chưa đạt và còn lượt (Q9)", () => {
    expect(canStartAttempt(z, { passed: false }, 2)).toBe(true);
    expect(canStartAttempt(z, { passed: false }, 3)).toBe(false);
    expect(canStartAttempt(z, { passed: true }, 1)).toBe(false);
  });
});
```

Chạy `corepack pnpm test tests/unit/quiz.test.ts` → FAIL. Viết:

`src/lib/domain/quiz.ts`:

```ts
import type { AttemptAnswers } from "./training-learn-schema";
import type { CourseEnrollment, ID, ISODateTime, QuestionType, Quiz, QuizAnswer, QuizQuestion } from "./types";

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = { single: "Một đáp án", multi: "Nhiều đáp án", true_false: "Đúng / Sai", checklist: "Checklist" };
/** Server nhận bài trễ tối đa chừng này sau hạn (mạng chậm) */
export const SUBMIT_GRACE_MS = 60_000;

/** Đúng/sai cả câu, không có điểm từng phần (Q8) */
export function gradeQuestion(q: QuizQuestion, selected: ID[]): QuizAnswer {
  const chosen = q.options.filter((o) => selected.includes(o.id));
  const missing = q.options.some((o) => o.isCorrect && !chosen.includes(o));
  const extra = chosen.some((o) => !o.isCorrect);
  const isCorrect = chosen.length > 0 && !missing && (q.questionType === "checklist" || !extra);
  return { questionId: q.id, selectedOptionIds: chosen.map((o) => o.id), isCorrect, pointsAwarded: isCorrect ? q.points : 0 };
}

export function gradeAttempt(quiz: Quiz, answers: AttemptAnswers): { answers: QuizAnswer[]; score: number; passed: boolean } {
  const graded = quiz.questions.map((q) => gradeQuestion(q, answers[q.id] ?? []));
  const total = quiz.questions.reduce((n, q) => n + q.points, 0);
  const score = total === 0 ? 0 : Math.round((100 * graded.reduce((n, a) => n + a.pointsAwarded, 0)) / total);
  return { answers: graded, score, passed: total > 0 && score >= quiz.passScore };
}

/** Hoán vị Fisher–Yates với bộ sinh số mulberry32 gieo từ `key`: cùng lượt làm luôn ra cùng thứ tự */
export function questionOrder(quiz: Pick<Quiz, "questions" | "shuffleQuestions">, key: string): ID[] {
  const ids = [...quiz.questions].sort((a, b) => a.seq - b.seq).map((q) => q.id);
  if (!quiz.shuffleQuestions) return ids;
  let s = 2166136261;
  for (const c of key) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  const next = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [ids[i], ids[j]] = [ids[j]!, ids[i]!]; }
  return ids;
}

export function attemptDeadline(quiz: Pick<Quiz, "timeLimitMin">, startedAt: ISODateTime): Date | null {
  return quiz.timeLimitMin === null ? null : new Date(Date.parse(startedAt) + quiz.timeLimitMin * 60_000);
}

export function isLate(quiz: Pick<Quiz, "timeLimitMin">, startedAt: ISODateTime, now: Date): boolean {
  const deadline = attemptDeadline(quiz, startedAt);
  return deadline !== null && now.getTime() > deadline.getTime() + SUBMIT_GRACE_MS;
}

export function canStartAttempt(quiz: Pick<Quiz, "maxAttempts">, enrollment: Pick<CourseEnrollment, "passed">, submittedAttempts: number): boolean {
  return !enrollment.passed && submittedAttempts < quiz.maxAttempts;
}
```

Chạy lại → PASS (8 test).

- [ ] **Step 2: Lớp data học tập (test trước)**

`tests/unit/training-learn.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { completeLesson, getAttempt, myCourse, myCourses, openLesson, startAttempt, submitAttempt } from "@/lib/data/training-learn";
import { courseResultsOf } from "@/lib/data/training-results";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const EN = DOT2.enrollmentPc01;
const me = () => ctxFor(IDS.users.guardS1);
const quiz = () => getDb().quizzes.find((q) => q.courseId === DOT2.courses.pc01)!;
const right = () => Object.fromEntries(quiz().questions.map((q) => [q.id, q.options.filter((o) => o.isCorrect).map((o) => o.id)]));
const tick = (seconds: number) => setNow(new Date(ctxFor(IDS.users.guardS1).now.getTime() + seconds * 1000).toISOString());
function learnAll() {
  for (const id of ["ls-pc01-1", "ls-pc01-2"]) { openLesson(me(), EN, id); tick(11); expect(completeLesson(me(), EN, id).ok).toBe(true); }
}
function attempt() { const r = startAttempt(me(), EN); if (!r.ok) throw new Error(r.error); return r.data.id; }

describe("data/training-learn", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chỉ thấy khóa của mình, khóa phải học trước", () => {
    const list = myCourses(me());
    expect(list[0]).toMatchObject({ enrollmentId: EN, courseName: "Phòng cháy chữa cháy cơ bản", lessonsDone: 0, lessonsTotal: 2, dueDate: "2026-12-17" });
    expect(() => myCourse(ctxFor(IDS.users.guardS4), EN)).toThrow(ForbiddenError);
    expect(() => myCourse(me(), "en-la")).toThrow(NotFoundError);
    expect(() => myCourses(ctxFor(IDS.users.hr))).toThrow(ForbiddenError);
  });
  it("hoàn thành bài: phải mở bài và đủ thời gian đọc; bài sau khóa tới khi xong bài trước", () => {
    expect(() => openLesson(me(), EN, "ls-pc01-2")).toThrow(NotFoundError);
    expect(completeLesson(me(), EN, "ls-pc01-1")).toEqual({ ok: false, error: "Mở bài trước khi hoàn thành." });
    openLesson(me(), EN, "ls-pc01-1");
    tick(4);
    expect(completeLesson(me(), EN, "ls-pc01-1")).toEqual({ ok: false, error: "Đọc thêm 6 giây nữa rồi hoàn thành." });
    tick(6);
    expect(completeLesson(me(), EN, "ls-pc01-1").ok).toBe(true);
    expect(getDb().enrollments.find((e) => e.id === EN)!.status).toBe("in_progress");
    expect(openLesson(me(), EN, "ls-pc01-2").lesson.title).toBe("Sử dụng bình chữa cháy");
  });
  it("bài kiểm tra khóa tới khi xong mọi bài; đề không lộ đáp án; tải lại làm tiếp lượt cũ", () => {
    expect(startAttempt(me(), EN)).toEqual({ ok: false, error: "Học xong các bài trước khi làm bài kiểm tra." });
    learnAll();
    const id = attempt();
    expect(attempt()).toBe(id);
    const paper = getAttempt(me(), EN)!;
    expect(paper.questions).toHaveLength(4);
    expect(JSON.stringify(paper)).not.toContain("isCorrect");
  });
  it("trượt → làm lại → đạt: điểm cao nhất vào hồ sơ", () => {
    learnAll();
    const first = submitAttempt(me(), attempt(), { answers: { "qz-pc01-q1": ["qz-pc01-q1-a"] } });
    expect(first).toEqual({ ok: true, data: { score: 25, passed: false, late: false, attemptsLeft: 2, correct: 1, total: 4 } });
    expect(courseResultsOf(getDb(), me().user.employeeId!).find((r) => r.id === EN)).toMatchObject({ completedAt: null, bestScore: 25 });
    const second = submitAttempt(me(), attempt(), { answers: right() });
    expect(second).toMatchObject({ ok: true, data: { score: 100, passed: true } });
    expect(courseResultsOf(getDb(), me().user.employeeId!).find((r) => r.id === EN)).toMatchObject({ completedAt: "2026-12-10", bestScore: 100, passed: true });
    expect(startAttempt(me(), EN)).toMatchObject({ ok: false, error: "Bạn đã đạt bài kiểm tra này." });
    expect(getDb().audit.some((a) => a.action === "course.complete" && a.entityId === EN)).toBe(true);
  });
  it("hết lượt chưa đạt → chưa đạt khóa; nộp lại lượt đã nộp bị chặn", () => {
    learnAll();
    let id = "";
    for (let i = 0; i < 3; i++) { id = attempt(); expect(submitAttempt(me(), id, { answers: {} }).ok).toBe(true); }
    expect(getDb().enrollments.find((e) => e.id === EN)).toMatchObject({ status: "failed", passed: false, completedAt: "2026-12-10", bestScore: 0 });
    expect(startAttempt(me(), EN)).toMatchObject({ ok: false, error: "Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa." });
    expect(submitAttempt(me(), id, { answers: right() })).toMatchObject({ ok: false, error: "Bài này đã nộp." });
  });
  it("nộp quá giờ và quá ân hạn: 0 điểm dù đúng hết (Q12)", () => {
    learnAll();
    const id = attempt();
    tick(10 * 60 + 61);
    expect(submitAttempt(me(), id, { answers: right() })).toMatchObject({ ok: true, data: { score: 0, passed: false, late: true } });
  });
  it("không nộp được lượt của người khác", () => {
    learnAll();
    const id = attempt();
    expect(() => submitAttempt(ctxFor(IDS.users.guardS4), id, { answers: right() })).toThrow(ForbiddenError);
  });
});
```

Chạy → FAIL. Viết:

`src/lib/data/training-learn.ts`:

```ts
import { attemptDeadline, canStartAttempt, gradeAttempt, isLate, questionOrder } from "@/lib/domain/quiz";
import { submitAttemptSchema } from "@/lib/domain/training-learn-schema";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { CourseEnrollment, EnrollmentStatus, ID, ISODate, ISODateTime, Lesson, LessonType, Quiz, QuizAttempt, QuestionType } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { guardSiteId } from "./guard";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { INVALID_MESSAGE } from "./validation";

export interface MyCourseRow { enrollmentId: ID; courseName: string; status: EnrollmentStatus; dueDate: ISODate | null; overdue: boolean; lessonsDone: number; lessonsTotal: number; bestScore: number | null; completedAt: ISODate | null }
export interface MyCourse extends MyCourseRow {
  description: string; lessons: { id: ID; seq: number; title: string; contentType: LessonType; state: "done" | "open" | "locked" }[];
  quiz: { title: string; questions: number; passScore: number; maxAttempts: number; timeLimitMin: number | null; used: number; state: "locked" | "ready" | "in_progress" | "passed" | "exhausted"; lastAttempt: { score: number; passed: boolean; late: boolean } | null } | null;
}
export interface QuizPaper {
  attemptId: ID; attemptNo: number; maxAttempts: number; title: string; passScore: number; deadline: ISODateTime | null;
  questions: { id: ID; content: string; questionType: QuestionType; options: { id: ID; content: string }[] }[];
}
export interface AttemptResult { score: number; passed: boolean; late: boolean; attemptsLeft: number; correct: number; total: number }

const lessonsOf = (db: Db, courseId: ID) => db.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.seq - b.seq);
const quizOf = (db: Db, courseId: ID): Quiz | null => db.quizzes.find((q) => q.courseId === courseId && q.questions.length > 0) ?? null;
const isOpen = (e: CourseEnrollment) => e.status === "assigned" || e.status === "in_progress";
const submittedOf = (db: Db, e: CourseEnrollment) => db.quizAttempts.filter((a) => a.enrollmentId === e.id && a.submittedAt !== null);
const currentOf = (db: Db, e: CourseEnrollment) => db.quizAttempts.find((a) => a.enrollmentId === e.id && a.submittedAt === null) ?? null;
function doneLessons(db: Db, e: CourseEnrollment): Set<ID> {
  // Khóa đã kết thúc (kể cả kết quả học tại lớp) coi như đã học hết bài
  if (!isOpen(e)) return new Set(lessonsOf(db, e.courseId).map((l) => l.id));
  return new Set(db.lessonProgress.filter((p) => p.enrollmentId === e.id && p.completedAt !== null).map((p) => p.lessonId));
}

/** Ghi danh của chính người đang đăng nhập trên app */
function myEnrollment(ctx: Ctx, id: ID): CourseEnrollment {
  requirePerm(ctx, "training.learn");
  guardSiteId(ctx);
  const e = ctx.db.enrollments.find((x) => x.id === id);
  if (!e) throw new NotFoundError("Không tìm thấy khóa học.");
  if (e.employeeId !== ctx.user.employeeId) throw new ForbiddenError();
  return e;
}

function toRow(ctx: Ctx, e: CourseEnrollment): MyCourseRow {
  const { db } = ctx;
  const lessons = lessonsOf(db, e.courseId);
  const done = doneLessons(db, e);
  return {
    enrollmentId: e.id, courseName: db.trainingCourses.find((c) => c.id === e.courseId)!.name, status: e.status, dueDate: e.dueDate, overdue: isOpen(e) && e.dueDate !== null && e.dueDate < toVnDate(ctx.now),
    lessonsDone: lessons.filter((l) => done.has(l.id)).length, lessonsTotal: lessons.length, bestScore: e.bestScore, completedAt: e.completedAt,
  };
}

/** Khóa còn phải học trước (hạn gần nhất đầu), rồi khóa đã xong (mới nhất đầu) */
export function myCourses(ctx: Ctx): MyCourseRow[] {
  requirePerm(ctx, "training.learn");
  guardSiteId(ctx);
  const mine = ctx.db.enrollments.filter((e) => e.employeeId === ctx.user.employeeId && (!isOpen(e) || ctx.db.trainingCourses.find((c) => c.id === e.courseId)?.status === "published"));
  return [
    ...mine.filter(isOpen).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.id.localeCompare(b.id)),
    ...mine.filter((e) => !isOpen(e)).sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || a.id.localeCompare(b.id)),
  ].map((e) => toRow(ctx, e));
}

export function myCourse(ctx: Ctx, enrollmentId: ID): MyCourse {
  const e = myEnrollment(ctx, enrollmentId);
  const { db } = ctx;
  const row = toRow(ctx, e);
  const done = doneLessons(db, e);
  const lessons = lessonsOf(db, e.courseId);
  const firstOpen = lessons.find((l) => !done.has(l.id))?.id;
  const quiz = quizOf(db, e.courseId);
  const submitted = submittedOf(db, e);
  const last = submitted.at(-1);
  return {
    ...row, description: db.trainingCourses.find((c) => c.id === e.courseId)!.description,
    lessons: lessons.map((l) => ({ id: l.id, seq: l.seq, title: l.title, contentType: l.contentType, state: done.has(l.id) ? "done" as const : l.id === firstOpen ? "open" as const : "locked" as const })),
    quiz: quiz && {
      title: quiz.title, questions: quiz.questions.length, passScore: quiz.passScore, maxAttempts: quiz.maxAttempts, timeLimitMin: quiz.timeLimitMin, used: submitted.length,
      state: e.status === "passed" ? "passed" : e.status === "failed" || !canStartAttempt(quiz, e, submitted.length) ? "exhausted" : row.lessonsDone < row.lessonsTotal ? "locked" : currentOf(db, e) ? "in_progress" : "ready",
      lastAttempt: last ? { score: last.score!, passed: last.passed!, late: last.late } : null,
    },
  };
}

/** Mở bài: ghi thời điểm mở lần đầu (mốc tính thời gian đọc). Bài còn khóa coi như không tồn tại. */
export function openLesson(ctx: Ctx, enrollmentId: ID, lessonId: ID): { lesson: Lesson; done: boolean; readyAt: ISODateTime; courseName: string } {
  const e = myEnrollment(ctx, enrollmentId);
  const state = myCourse(ctx, enrollmentId).lessons.find((l) => l.id === lessonId)?.state;
  if (!state || state === "locked") throw new NotFoundError("Không tìm thấy bài học.");
  const lesson = ctx.db.lessons.find((l) => l.id === lessonId)!;
  let p = ctx.db.lessonProgress.find((x) => x.enrollmentId === e.id && x.lessonId === lessonId);
  if (!p && isOpen(e)) { p = { enrollmentId: e.id, lessonId, openedAt: toIsoVn(ctx.now), completedAt: null }; ctx.db.lessonProgress.push(p); }
  const openedMs = p ? Date.parse(p.openedAt) : ctx.now.getTime();
  return { lesson, done: state === "done", readyAt: toIsoVn(new Date(openedMs + lesson.minReadSeconds * 1000)), courseName: ctx.db.trainingCourses.find((c) => c.id === e.courseId)!.name };
}

function finish(ctx: Ctx, e: CourseEnrollment, passed: boolean): void {
  const before = { status: e.status };
  Object.assign(e, { status: passed ? "passed" : "failed", passed, completedAt: toVnDate(ctx.now) });
  const course = ctx.db.trainingCourses.find((c) => c.id === e.courseId)!;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "course.complete", entityType: "enrollment", entityId: e.id, summary: `${passed ? "Đạt" : "Chưa đạt"} khóa ${course.name}${e.bestScore === null ? "" : ` (${e.bestScore} điểm)`}`, before, after: { status: e.status, bestScore: e.bestScore } });
}

export function completeLesson(ctx: Ctx, enrollmentId: ID, lessonId: ID): ActionResult<{ nextLessonId: ID | null }> {
  const e = myEnrollment(ctx, enrollmentId);
  const { db } = ctx;
  const lessons = lessonsOf(db, e.courseId);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) throw new NotFoundError("Không tìm thấy bài học.");
  const next = lessons[index + 1]?.id ?? null;
  if (doneLessons(db, e).has(lessonId)) return { ok: true, data: { nextLessonId: next } };
  const p = db.lessonProgress.find((x) => x.enrollmentId === e.id && x.lessonId === lessonId);
  if (!p) return { ok: false, error: "Mở bài trước khi hoàn thành." };
  const waitMs = Date.parse(p.openedAt) + lessons[index]!.minReadSeconds * 1000 - ctx.now.getTime();
  if (waitMs > 0) return { ok: false, error: `Đọc thêm ${Math.ceil(waitMs / 1000)} giây nữa rồi hoàn thành.` };
  p.completedAt = toIsoVn(ctx.now);
  e.status = "in_progress";
  recordAudit(db, { userId: ctx.user.id, action: "lesson.complete", entityType: "enrollment", entityId: e.id, summary: `Hoàn thành bài ${lessons[index]!.title}`, before: null, after: { lessonId } });
  if (!quizOf(db, e.courseId) && lessons.every((l) => doneLessons(db, e).has(l.id))) finish(ctx, e, true);
  return { ok: true, data: { nextLessonId: next } };
}

export function startAttempt(ctx: Ctx, enrollmentId: ID): ActionResult<{ id: ID }> {
  const e = myEnrollment(ctx, enrollmentId);
  const { db } = ctx;
  const quiz = quizOf(db, e.courseId);
  if (!quiz) throw new NotFoundError("Khóa này không có bài kiểm tra.");
  if (e.passed) return { ok: false, error: "Bạn đã đạt bài kiểm tra này." };
  const used = submittedOf(db, e).length;
  if (!isOpen(e) || !canStartAttempt(quiz, e, used)) return { ok: false, error: "Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa." };
  const done = doneLessons(db, e);
  if (lessonsOf(db, e.courseId).some((l) => !done.has(l.id))) return { ok: false, error: "Học xong các bài trước khi làm bài kiểm tra." };
  const current = currentOf(db, e);
  if (current) return { ok: true, data: { id: current.id } };
  const id = nextId("qa");
  db.quizAttempts.push({ id, enrollmentId: e.id, quizId: quiz.id, attemptNo: used + 1, questionOrder: questionOrder(quiz, id), startedAt: toIsoVn(ctx.now), submittedAt: null, score: null, passed: null, late: false, answers: [] });
  e.status = "in_progress";
  recordAudit(db, { userId: ctx.user.id, action: "quiz.start", entityType: "enrollment", entityId: e.id, summary: `Bắt đầu bài kiểm tra lượt ${used + 1}`, before: null, after: { attemptId: id } });
  return { ok: true, data: { id } };
}

/** Đề của lượt đang làm, không kèm đáp án. null = chưa bắt đầu. */
export function getAttempt(ctx: Ctx, enrollmentId: ID): QuizPaper | null {
  const e = myEnrollment(ctx, enrollmentId);
  const a = currentOf(ctx.db, e);
  const quiz = a && ctx.db.quizzes.find((q) => q.id === a.quizId);
  if (!a || !quiz) return null;
  const deadline = attemptDeadline(quiz, a.startedAt);
  return {
    attemptId: a.id, attemptNo: a.attemptNo, maxAttempts: quiz.maxAttempts, title: quiz.title, passScore: quiz.passScore, deadline: deadline && toIsoVn(deadline),
    questions: a.questionOrder.flatMap((id) => { const q = quiz.questions.find((x) => x.id === id); return q ? [{ id: q.id, content: q.content, questionType: q.questionType, options: q.options.map((o) => ({ id: o.id, content: o.content })) }] : []; }),
  };
}

export function submitAttempt(ctx: Ctx, attemptId: ID, raw: unknown): ActionResult<AttemptResult> {
  requirePerm(ctx, "training.learn");
  const { db } = ctx;
  const a: QuizAttempt | undefined = db.quizAttempts.find((x) => x.id === attemptId);
  if (!a) throw new NotFoundError("Không tìm thấy lượt làm bài.");
  const e = myEnrollment(ctx, a.enrollmentId);
  if (a.submittedAt) return { ok: false, error: "Bài này đã nộp." };
  const parsed = submitAttemptSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE };
  const quiz = db.quizzes.find((q) => q.id === a.quizId)!;
  const late = isLate(quiz, a.startedAt, ctx.now);
  const g = gradeAttempt(quiz, parsed.data.answers);
  const score = late ? 0 : g.score;
  const passed = !late && g.passed;
  Object.assign(a, { submittedAt: toIsoVn(ctx.now), score, passed, late, answers: g.answers });
  e.bestScore = Math.max(e.bestScore ?? 0, score);
  const used = submittedOf(db, e).length;
  recordAudit(db, { userId: ctx.user.id, action: "quiz.submit", entityType: "enrollment", entityId: e.id, summary: `Nộp bài kiểm tra lượt ${a.attemptNo}: ${score} điểm${late ? " (quá giờ)" : ""}`, before: null, after: { attemptId, score, passed, late } });
  if (passed || used >= quiz.maxAttempts) finish(ctx, e, passed);
  return { ok: true, data: { score, passed, late, attemptsLeft: Math.max(0, quiz.maxAttempts - used), correct: g.answers.filter((x) => x.isCorrect).length, total: quiz.questions.length } };
}
```

Chạy `corepack pnpm test tests/unit/quiz.test.ts tests/unit/training-learn.test.ts` → PASS (15 test).

- [ ] **Step 3: Màn danh sách, khóa học, bài học**

`src/app/m/(app)/hoc-tap/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { completeLesson, startAttempt, submitAttempt } from "@/lib/data/training-learn";
import type { AttemptAnswers } from "@/lib/domain/training-learn-schema";

export async function completeLessonAction(enrollmentId: string, lessonId: string) {
  const res = await withCtx((ctx) => completeLesson(ctx, enrollmentId, lessonId));
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function startAttemptAction(enrollmentId: string) {
  const res = await withCtx((ctx) => startAttempt(ctx, enrollmentId));
  if (res.ok) revalidatePath("/m/hoc-tap", "layout");
  return res;
}
/** Không revalidate ở đây: màn kết quả nằm trong QuizForm, làm mới sẽ thay nó bằng trang "chưa bắt đầu" */
export async function submitAttemptAction(attemptId: string, answers: AttemptAnswers) {
  return withCtx((ctx) => submitAttempt(ctx, attemptId, { answers }));
}
```

`src/app/m/(app)/hoc-tap/page.tsx`:

```tsx
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ENROLLMENT_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { myCourses, type MyCourseRow } from "@/lib/data/training-learn";
import { formatDate } from "@/lib/domain/format";

export const metadata = { title: "Học tập" };

function CourseList({ rows }: { rows: MyCourseRow[] }) {
  return (
    <ul className="space-y-2">
      {rows.map((c) => (
        <li key={c.enrollmentId} data-testid="khoa-hoc">
          <Link href={`/m/hoc-tap/${c.enrollmentId}`} className="surface-frame flex min-h-12 items-center justify-between gap-3 p-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <span className="min-w-0 space-y-1">
              <span className="block font-medium">{c.courseName}</span>
              <span className="flex flex-wrap gap-x-3">{c.overdue && <StatusChip size="lg" {...OVERDUE_META} />}<StatusChip size="lg" {...ENROLLMENT_STATUS_META[c.status]} detail={c.bestScore === null ? undefined : `${c.bestScore} điểm`} /></span>
              <span className="block text-sm text-muted-foreground">{c.completedAt ? `Xong ngày ${formatDate(c.completedAt)}` : `Đã học ${c.lessonsDone}/${c.lessonsTotal} bài${c.dueDate ? ` · Hạn ${formatDate(c.dueDate)}` : ""}`}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function LearningPage() {
  const ctx = await getCtx("training.learn");
  const rows = guardPage(() => myCourses(ctx));
  const todo = rows.filter((r) => r.status === "assigned" || r.status === "in_progress");
  const done = rows.filter((r) => !todo.includes(r));
  return (
    <>
      <h1 className="text-xl font-bold">Học tập</h1>
      <section aria-labelledby="can-hoc" className="space-y-2">
        <h2 id="can-hoc" className="text-base font-semibold">Cần học ({todo.length})</h2>
        {todo.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Bạn đã học xong các khóa được giao.</p> : <CourseList rows={todo} />}
      </section>
      {done.length > 0 && <section aria-labelledby="da-xong" className="space-y-2"><h2 id="da-xong" className="text-base font-semibold">Đã xong ({done.length})</h2><CourseList rows={done} /></section>}
    </>
  );
}
```

`src/app/m/(app)/hoc-tap/[enrollmentId]/page.tsx`:

```tsx
import Link from "next/link";
import { ChevronRight, CircleCheck, Lock } from "lucide-react";
import { ENROLLMENT_STATUS_META } from "@/components/patterns/business-status";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { myCourse } from "@/lib/data/training-learn";
import { formatDate } from "@/lib/domain/format";
import type { LessonType } from "@/lib/domain/types";
import { StartQuiz } from "./start-quiz";

export const metadata = { title: "Khóa học" };

const TYPE: Record<LessonType, string> = { text: "Bài đọc", pdf: "Tài liệu PDF", video: "Video", image: "Hình ảnh" };

export default async function CoursePage({ params }: { params: Promise<{ enrollmentId: string }> }) {
  const { enrollmentId } = await params;
  const ctx = await getCtx("training.learn");
  const c = guardPage(() => myCourse(ctx, decodeURIComponent(enrollmentId)));
  const q = c.quiz;
  return (
    <>
      <div className="space-y-1">
        <Link href="/m/hoc-tap" className="inline-flex min-h-12 items-center text-accent-foreground underline">Học tập</Link>
        <h1 className="text-xl font-bold">{c.courseName}</h1>
        <p className="text-muted-foreground">{c.description}</p>
        <StatusChip size="lg" {...ENROLLMENT_STATUS_META[c.status]} detail={c.bestScore === null ? undefined : `${c.bestScore} điểm`} />
        {c.dueDate && !c.completedAt && <p className="text-sm">Hạn {formatDate(c.dueDate)}</p>}
      </div>
      <section aria-labelledby="bai-hoc" className="space-y-2">
        <h2 id="bai-hoc" className="text-base font-semibold">Bài học ({c.lessonsDone}/{c.lessonsTotal})</h2>
        <ol className="space-y-2">
          {c.lessons.map((l) => {
            const body = <><span className="min-w-0"><span className="block font-medium">{l.seq}. {l.title}</span><span className="block text-sm text-muted-foreground">{TYPE[l.contentType]}{l.state === "done" ? " · Đã học" : l.state === "locked" ? " · Học xong bài trước để mở" : ""}</span></span>
              {l.state === "done" ? <CircleCheck aria-hidden className="size-5 shrink-0 text-status-on-time-mark" /> : l.state === "locked" ? <Lock aria-hidden className="size-5 shrink-0 text-muted-foreground" /> : <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />}</>;
            const cls = "surface-frame flex min-h-12 items-center justify-between gap-3 p-3";
            return (
              <li key={l.id}>
                {/* prefetch tắt: mở trang bài là mốc tính thời gian đọc */}
                {l.state === "locked" ? <div className={cls}>{body}</div> : <Link prefetch={false} href={`/m/hoc-tap/${c.enrollmentId}/bai/${l.id}`} className={`${cls} hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none`}>{body}</Link>}
              </li>
            );
          })}
        </ol>
      </section>
      {q && (
        <section aria-labelledby="bai-kiem-tra" className="surface-frame space-y-3 p-4">
          <h2 id="bai-kiem-tra" className="text-base font-semibold">{q.title}</h2>
          <p>{q.questions} câu · Đạt từ {q.passScore} điểm{q.timeLimitMin ? ` · ${q.timeLimitMin} phút` : ""}</p>
          {c.status !== "passed" && <p className="text-sm text-muted-foreground">Đã làm {q.used}/{q.maxAttempts} lượt</p>}
          {q.lastAttempt && <p>Lần gần nhất: {q.lastAttempt.score} điểm, {q.lastAttempt.passed ? "đạt" : q.lastAttempt.late ? "nộp quá giờ" : "chưa đạt"}</p>}
          {q.state === "locked" && <p className="text-muted-foreground">Học xong các bài để mở bài kiểm tra.</p>}
          {(q.state === "ready" || q.state === "in_progress") && <StartQuiz enrollmentId={c.enrollmentId} label={q.state === "in_progress" ? "Làm tiếp" : q.used > 0 ? "Làm lại" : "Bắt đầu làm bài"} />}
          {q.state === "exhausted" && <p>Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa.</p>}
        </section>
      )}
    </>
  );
}
```

`src/app/m/(app)/hoc-tap/[enrollmentId]/start-quiz.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startAttemptAction } from "../actions";

export function StartQuiz({ enrollmentId, label }: { enrollmentId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button className="h-14 w-full text-base" disabled={pending} onClick={() => start(async () => {
      const res = await startAttemptAction(enrollmentId);
      if (!res.ok) { toast.error(res.error); return; }
      router.push(`/m/hoc-tap/${enrollmentId}/kiem-tra`);
    })}>{label}</Button>
  );
}
```

`src/app/m/(app)/hoc-tap/[enrollmentId]/bai/[lessonId]/page.tsx`:

```tsx
import Link from "next/link";
import { FileText, Play } from "lucide-react";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { openLesson } from "@/lib/data/training-learn";
import { formatNumber } from "@/lib/domain/format";
import { CompleteLesson } from "./complete-lesson";

export const metadata = { title: "Bài học" };

const duration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default async function LessonPage({ params }: { params: Promise<{ enrollmentId: string; lessonId: string }> }) {
  const p = await params;
  const enrollmentId = decodeURIComponent(p.enrollmentId);
  const ctx = await getCtx("training.learn");
  const { lesson, done, readyAt, courseName } = guardPage(() => openLesson(ctx, enrollmentId, decodeURIComponent(p.lessonId)));
  return (
    <>
      <div className="space-y-1">
        <Link href={`/m/hoc-tap/${enrollmentId}`} className="inline-flex min-h-12 items-center text-accent-foreground underline">{courseName}</Link>
        <h1 className="text-xl font-bold">{lesson.title}</h1>
      </div>
      <article className="space-y-4">
        {/* Khung giữ chỗ: bản demo không lưu tệp (NFR-10 hoãn) */}
        {lesson.contentType === "video" && lesson.file && (
          <div className="grid aspect-video place-items-center rounded-md bg-muted text-center"><div className="space-y-1 p-4"><Play aria-hidden className="mx-auto size-10 text-muted-foreground" /><p className="font-medium">{lesson.file.name}</p><p className="text-sm text-muted-foreground">{lesson.file.durationSec ? `${duration(lesson.file.durationSec)} · ` : ""}Bản demo không phát video.</p></div></div>
        )}
        {lesson.contentType === "pdf" && lesson.file && (
          <div className="surface-frame flex items-center gap-3 p-4"><FileText aria-hidden className="size-8 shrink-0 text-muted-foreground" /><div><p className="font-medium break-all">{lesson.file.name}</p><p className="text-sm text-muted-foreground">{formatNumber(lesson.file.sizeKb)} KB · Bản demo không lưu tệp.</p></div></div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh giả dạng data URL */}
        {lesson.imageUrl && <img src={lesson.imageUrl} alt={lesson.title} className="w-full rounded-md border" />}
        {lesson.body && <p className="leading-relaxed whitespace-pre-line">{lesson.body}</p>}
      </article>
      {done ? <p className="surface-frame p-4">Bạn đã học xong bài này.</p>
        : <CompleteLesson enrollmentId={enrollmentId} lessonId={lesson.id} waitSeconds={Math.max(0, Math.ceil((Date.parse(readyAt) - ctx.now.getTime()) / 1000))} />}
    </>
  );
}
```

`src/app/m/(app)/hoc-tap/[enrollmentId]/bai/[lessonId]/complete-lesson.tsx`:

```tsx
"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { completeLessonAction } from "../../../actions";

/** Đếm ngược chỉ để báo người học; server vẫn kiểm thời gian đọc (Q11) */
export function CompleteLesson({ enrollmentId, lessonId, waitSeconds }: { enrollmentId: string; lessonId: string; waitSeconds: number }) {
  const router = useRouter();
  const [left, setLeft] = useState(waitSeconds);
  const [pending, start] = useTransition();
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  return (
    <Button className="h-14 w-full text-base" disabled={waiting || pending} onClick={() => start(async () => {
      const res = await completeLessonAction(enrollmentId, lessonId);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success("Đã học xong bài");
      router.push(res.data.nextLessonId ? `/m/hoc-tap/${enrollmentId}/bai/${res.data.nextLessonId}` : `/m/hoc-tap/${enrollmentId}`);
    })}>{waiting ? `Hoàn thành bài (còn ${left} giây)` : "Hoàn thành bài"}</Button>
  );
}
```

- [ ] **Step 4: Làm bài kiểm tra (test component trước)**

`tests/component/quiz-form.test.tsx`:

```tsx
// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { QuizForm } from "@/app/m/(app)/hoc-tap/[enrollmentId]/kiem-tra/quiz-form";
import type { QuizPaper } from "@/lib/data/training-learn";

const submit = vi.fn<(id: string, answers: unknown) => Promise<unknown>>(async () => ({ ok: true, data: { score: 50, passed: false, late: false, attemptsLeft: 2, correct: 1, total: 2 } }));
vi.mock("@/app/m/(app)/hoc-tap/actions", () => ({ submitAttemptAction: (id: string, a: unknown) => submit(id, a) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

const paper: QuizPaper = {
  attemptId: "qa-1", attemptNo: 1, maxAttempts: 3, title: "Kiểm tra PCCC", passScore: 75, deadline: null,
  questions: [
    { id: "q1", content: "Số báo cháy?", questionType: "single", options: [{ id: "a", content: "113" }, { id: "b", content: "114" }] },
    { id: "q2", content: "Việc phải làm?", questionType: "multi", options: [{ id: "c", content: "Báo động" }, { id: "d", content: "Gọi 114" }] },
  ],
};
beforeEach(() => { submit.mockClear(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());

it("một đáp án dùng radio, nhiều đáp án dùng checkbox; nộp gửi đúng lựa chọn và hiện kết quả", async () => {
  render(<QuizForm enrollmentId="en-1" paper={paper} secondsLeft={null} />);
  fireEvent.click(within(screen.getByRole("group", { name: /Số báo cháy/ })).getByRole("radio", { name: "114" }));
  const multi = within(screen.getByRole("group", { name: /Việc phải làm/ }));
  fireEvent.click(multi.getByRole("checkbox", { name: "Báo động" }));
  fireEvent.click(multi.getByRole("checkbox", { name: "Gọi 114" }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nộp bài" })); });
  expect(submit).toHaveBeenCalledWith("qa-1", { q1: ["b"], q2: ["c", "d"] });
  expect(screen.getByRole("heading", { name: "Chưa đạt" })).toBeVisible();
  expect(screen.getByText("50 điểm · đúng 1/2 câu")).toBeVisible();
  expect(screen.getByText("Còn 2 lượt làm bài.")).toBeVisible();
});
it("còn câu trống thì hỏi lại, chưa nộp", async () => {
  render(<QuizForm enrollmentId="en-1" paper={paper} secondsLeft={null} />);
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nộp bài" })); });
  expect(submit).not.toHaveBeenCalled();
  expect(screen.getByText("Còn 2 câu chưa trả lời. Bấm Nộp bài lần nữa để nộp.")).toBeVisible();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Nộp bài" })); });
  expect(submit).toHaveBeenCalledTimes(1);
});
it("hết giờ thì tự nộp một lần với các câu đã chọn", async () => {
  render(<QuizForm enrollmentId="en-1" paper={paper} secondsLeft={3} />);
  fireEvent.click(screen.getByRole("radio", { name: "114" }));
  expect(screen.getByRole("timer")).toHaveTextContent("0:03");
  await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith("qa-1", { q1: ["b"], q2: [] });
});
```

Chạy `corepack pnpm test tests/component/quiz-form.test.tsx` → FAIL. Viết:

`src/app/m/(app)/hoc-tap/[enrollmentId]/kiem-tra/page.tsx`:

```tsx
import { redirect } from "next/navigation";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getAttempt } from "@/lib/data/training-learn";
import { QuizForm } from "./quiz-form";

export const metadata = { title: "Bài kiểm tra" };

export default async function QuizPage({ params }: { params: Promise<{ enrollmentId: string }> }) {
  const enrollmentId = decodeURIComponent((await params).enrollmentId);
  const ctx = await getCtx("training.learn");
  const paper = guardPage(() => getAttempt(ctx, enrollmentId));
  if (!paper) redirect(`/m/hoc-tap/${enrollmentId}`);
  return <QuizForm enrollmentId={enrollmentId} paper={paper} secondsLeft={paper.deadline === null ? null : Math.max(0, Math.floor((Date.parse(paper.deadline) - ctx.now.getTime()) / 1000))} />;
}
```

`src/app/m/(app)/hoc-tap/[enrollmentId]/kiem-tra/quiz-form.tsx`:

```tsx
"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, CircleX, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { AttemptResult, QuizPaper } from "@/lib/data/training-learn";
import type { AttemptAnswers } from "@/lib/domain/training-learn-schema";
import { cn } from "@/lib/utils";
import { submitAttemptAction } from "../../actions";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function QuizForm({ enrollmentId, paper, secondsLeft }: { enrollmentId: string; paper: QuizPaper; secondsLeft: number | null }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<AttemptAnswers>(() => Object.fromEntries(paper.questions.map((q) => [q.id, []])));
  const [left, setLeft] = useState(secondsLeft);
  const [warned, setWarned] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [pending, start] = useTransition();
  const sent = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const empty = paper.questions.filter((q) => answers[q.id]!.length === 0).length;

  const send = useCallback((a: AttemptAnswers) => {
    if (sent.current) return;
    sent.current = true;
    start(async () => {
      const res = await submitAttemptAction(paper.attemptId, a);
      if (!res.ok) { sent.current = false; toast.error(res.error); return; }
      setResult(res.data);
      window.scrollTo({ top: 0 });
    });
  }, [paper.attemptId]);

  const running = left !== null && left > 0 && !result;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => (s === null ? null : Math.max(0, s - 1))), 1000);
    return () => clearInterval(t);
  }, [running]);
  // Hết giờ: tự nộp các câu đã chọn
  useEffect(() => { if (left === 0 && !result) send(answers); }, [left, result, answers, send]);
  useEffect(() => { if (result) heading.current?.focus(); }, [result]);

  if (result) {
    const Icon = result.passed ? CircleCheck : CircleX;
    return (
      <section aria-labelledby="ket-qua" data-testid="ket-qua" className="space-y-4 py-6 text-center">
        <Icon aria-hidden className={cn("mx-auto size-12", result.passed ? "text-status-on-time-mark" : "text-status-missed-mark")} />
        <h1 id="ket-qua" ref={heading} tabIndex={-1} className="text-xl font-bold focus-visible:outline-none">{result.passed ? "Đạt" : "Chưa đạt"}</h1>
        <p>{result.score} điểm · đúng {result.correct}/{result.total} câu</p>
        {result.late && <p>Nộp sau khi hết giờ nên bài tính 0 điểm.</p>}
        {result.passed ? <p className="text-muted-foreground">Kết quả đã ghi vào hồ sơ của bạn.</p> : <p>{result.attemptsLeft > 0 ? `Còn ${result.attemptsLeft} lượt làm bài.` : "Đã hết lượt làm bài. Liên hệ phòng Nhân sự để được giao lại khóa."}</p>}
        <Button asChild className="h-14 w-full text-base"><Link href={`/m/hoc-tap/${enrollmentId}`} onClick={() => router.refresh()}>Về khóa học</Link></Button>
      </section>
    );
  }

  const pick = (id: string, option: string, multiple: boolean) => {
    setWarned(false);
    setAnswers((p) => ({ ...p, [id]: !multiple ? [option] : p[id]!.includes(option) ? p[id]!.filter((x) => x !== option) : [...p[id]!, option] }));
  };
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (empty > 0 && !warned) { setWarned(true); return; } send(answers); }}>
      <div className="surface-frame sticky top-0 z-10 flex items-center justify-between gap-3 p-4">
        <div><h1 className="text-xl font-bold">{paper.title}</h1><p className="text-sm text-muted-foreground">Lượt {paper.attemptNo}/{paper.maxAttempts} · Đạt từ {paper.passScore} điểm</p></div>
        {left !== null && <p role="timer" aria-label="Thời gian còn lại" className={cn("text-lg font-bold tabular-nums", left <= 60 && "text-destructive")}>{mmss(left)}</p>}
      </div>
      {paper.questions.map((q, i) => {
        const multiple = q.questionType === "multi" || q.questionType === "checklist";
        return (
          <fieldset key={q.id} data-testid="cau-hoi" className="space-y-2">
            <legend className="mb-2 font-medium">Câu {i + 1}. {q.content}{multiple && <span className="block text-sm font-normal text-muted-foreground">{q.questionType === "checklist" ? "Tích mọi việc phải làm." : "Chọn mọi đáp án đúng."}</span>}</legend>
            {q.options.map((o) => (
              <label key={o.id} className="flex min-h-12 items-center gap-3 rounded-md border border-input px-3 py-2 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring">
                <input type={multiple ? "checkbox" : "radio"} name={q.id} className="size-5 shrink-0 accent-primary" checked={answers[q.id]!.includes(o.id)} onChange={() => pick(q.id, o.id, multiple)} />{o.content}
              </label>
            ))}
          </fieldset>
        );
      })}
      <div className="space-y-2">
        <p role="status" className="text-base text-warning-fg">{warned && empty > 0 ? `Còn ${empty} câu chưa trả lời. Bấm Nộp bài lần nữa để nộp.` : ""}</p>
        <Button type="submit" disabled={pending} className="h-14 w-full text-base">{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Nộp bài</Button>
      </div>
    </form>
  );
}
```

Chạy lại → PASS (3 test).

- [ ] **Step 5: E2E theo nghiệp vụ**

Tab Học tập không còn là trang tạm, nên sửa test cũ:

`tests/e2e/m/guard-today.spec.ts`:

```diff
@@ -30,3 +30,3 @@
 
-test("tab Lịch ca và Học tập báo đợt triển khai; Tài khoản có đăng xuất", async ({ page }) => {
+test("tab Lịch ca báo đợt triển khai, Học tập mở danh sách khóa; Tài khoản có đăng xuất", async ({ page }) => {
   await loginAs(page, IDS.users.guardS1);
@@ -35,3 +35,3 @@
   await page.goto("/m/hoc-tap");
-  await expect(page.getByText("Học tập thuộc đợt 2")).toBeVisible();
+  await expect(page.getByRole("heading", { level: 1, name: "Học tập" })).toBeVisible();
   await page.goto("/m/tai-khoan");
```

`tests/e2e/m/training-app.spec.ts`:

```ts
import { expect, test, type Page } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";
import { seedNow } from "../seed-expect";

const guard = seedNow().users.find((u) => u.id === IDS.users.guardS1)!;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, IDS.users.guardS1);
});

async function answer(page: Page, picks: string[]) {
  const groups = page.getByTestId("cau-hoi");
  for (const [i, text] of picks.entries()) await groups.nth(i).getByText(text, { exact: true }).click();
}

test("bảo vệ học bài → trượt → làm lại → đạt; điểm hiện ở hồ sơ nhân viên và lý lịch", async ({ page, request }) => {
  await page.goto("/m");
  await page.getByRole("link", { name: /Học: Phòng cháy chữa cháy cơ bản/ }).click();
  await expect(page.getByText("Học xong các bài để mở bài kiểm tra.")).toBeVisible();
  await page.getByRole("link", { name: /Nguyên nhân gây cháy thường gặp/ }).click();
  await expect(page.getByRole("button", { name: /Hoàn thành bài \(còn/ })).toBeDisabled();
  // Tua đồng hồ server qua thời gian đọc tối thiểu
  await setClock(request, "2026-12-10T21:30:15+07:00");
  await page.reload();
  await page.getByRole("button", { name: "Hoàn thành bài" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sử dụng bình chữa cháy" })).toBeVisible();
  await expect(page.getByText("Bản demo không phát video.")).toBeVisible();
  await setClock(request, "2026-12-10T21:30:30+07:00");
  await page.reload();
  await page.getByRole("button", { name: "Hoàn thành bài" }).click();

  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await expect(page.getByTestId("cau-hoi")).toHaveCount(4);
  await answer(page, ["Báo động cho mọi người", "113", "Chỉ chất rắn", "Khói"]);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByTestId("ket-qua")).toContainText("25 điểm · đúng 1/4 câu");
  await expect(page.getByTestId("ket-qua")).toContainText("Còn 2 lượt làm bài.");
  await page.getByRole("link", { name: "Về khóa học" }).click();

  await page.getByRole("button", { name: "Làm lại" }).click();
  await answer(page, ["Báo động cho mọi người", "114", "Chất rắn, lỏng, khí và thiết bị điện", "Gốc lửa"]);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Đạt" })).toBeVisible();
  await page.goto("/m");
  await expect(page.getByRole("link", { name: /Phòng cháy chữa cháy cơ bản/ })).toHaveCount(0);

  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${guard.employeeId}?tab=dao-tao`);
  const row = page.locator("#khoa-dao-tao").getByRole("row", { name: /Phòng cháy chữa cháy cơ bản/ });
  await expect(row).toContainText("100");
  await expect(row).toContainText("10/12/2026");
  await page.goto(`/nhan-su/ly-lich?ids=${guard.employeeId}`);
  await expect(page.getByText(/Phòng cháy chữa cháy cơ bản/).first()).toBeVisible();
});

test("không mở được khóa của người khác và bài còn khóa", async ({ page }) => {
  await page.goto(`/m/hoc-tap/${DOT2.enrollmentPc01}/bai/ls-pc01-2`);
  await expect(page.getByRole("heading", { name: "Sử dụng bình chữa cháy" })).toHaveCount(0);
  await loginAs(page, IDS.users.guardS4);
  await page.goto(`/m/hoc-tap/${DOT2.enrollmentPc01}`);
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```

Chạy: `E2E_PORT=3144 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=mobile tests/e2e/m/training-app.spec.ts tests/e2e/m/guard-today.spec.ts`. Kỳ vọng: 7 PASS.

- [ ] **Step 6: Gate và commit**

Chạy gate với `E2E_PORT=3144`. Kỳ vọng: tất cả PASS.

```bash
git add -A && git commit -m "feat(hoc-tap): học bài, làm bài kiểm tra và ghi kết quả vào hồ sơ trên app

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 5: Đào tạo – web quản trị

**Model gợi ý:** Opus. **Cổng e2e:** 3145. **Worktree:** `.superpowers/wt/d2-5`, nhánh `feat/dot-2-t5`. Chạy song song với Task 2–4, 6, 7.

**Files:**
- Create: `src/lib/data/training-admin.ts`
- Create: `src/app/(admin)/dao-tao/{actions.ts,training-tabs.tsx,tables.tsx,assign-dialog.tsx,lo-trinh/[id]/page.tsx,khoa-hoc/page.tsx,khoa-hoc/[id]/page.tsx,khoa-hoc/[id]/question-form.tsx,khoa-hoc/[id]/question-label.ts,khoa-hoc/[id]/course-edit.tsx,hoc-vien/page.tsx}`
- Modify: `src/app/(admin)/dao-tao/page.tsx` (thay trang tạm)
- Test: `tests/unit/training-admin.test.ts`, `tests/e2e/training-admin.spec.ts`

**Interfaces:**
- Consumes (Task 1): các schema trong `training-schema.ts`, `LinkTabs`, `COURSE_STATUS_META`, `ENROLLMENT_STATUS_META`, `OVERDUE_META`, kiểu `TrainingPath` (khóa trong lộ trình là `TrainingPath["courses"]`), `Quiz`. Nhãn loại câu hỏi khai lại tại `question-label.ts` để không phụ thuộc Task 4.
- Produces: `assignCourse(ctx, courseId, raw): ActionResult<{ assigned: number; skipped: number }>` và màn giao khóa (Task 8 dùng qua giao diện).

- [ ] **Step 1: Lớp data (test trước)**

`tests/unit/training-admin.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  addLesson, addPathCourse, addQuestion, assignCourse, assignPath, createCourse, createPath, getCourse, getPath, learnerOptions, listCourses, listLearners, listPaths, publishCourse, removeLesson, removeQuestion, updateQuizSettings,
} from "@/lib/data/training-admin";
import { DEMO_NOW, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const C = DOT2.courses;
const hr = () => ctxFor(IDS.users.hr);
const mgr = () => ctxFor(IDS.users.managerHn);
const empOf = (uid: string) => getDb().users.find((u) => u.id === uid)!.employeeId!;
const draftLesson = { title: "Bài mở đầu", contentType: "text", body: "Nội dung đủ dài cho một bài học.", fileName: "", minReadSeconds: "5" };
const question = { questionType: "single", content: "Câu hỏi mẫu?", points: "1", options: [{ content: "Đúng", isCorrect: true }, { content: "Sai", isCorrect: false }] };

describe("data/training-admin", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("xem được thì không mặc nhiên sửa được", () => {
    expect(listPaths(mgr()).map((p) => p.courses)).toEqual([3, 1]);
    expect(listCourses(mgr()).find((c) => c.id === C.pc01)).toMatchObject({ lessons: 2, questions: 4, status: "published" });
    expect(() => createCourse(mgr(), {})).toThrow(ForbiddenError);
    expect(() => assignCourse(mgr(), C.pc01, {})).toThrow(ForbiddenError);
    expect(() => listPaths(ctxFor(IDS.users.guardS1))).toThrow(ForbiddenError);
    expect(() => getCourse(mgr(), "khong-co")).toThrow(NotFoundError);
  });
  it("soạn khóa: mã không trùng, chưa có bài thì chưa phát hành được, phát hành rồi mới giao được", () => {
    expect(createCourse(hr(), { code: "PC01", name: "Khóa trùng mã", category: "professional", description: "" })).toMatchObject({ ok: false, fieldErrors: { code: "Mã khóa đã có" } });
    const r = createCourse(hr(), { code: "gt01", name: "Giao tiếp với khách", category: "culture", description: "" });
    if (!r.ok) throw new Error(r.error);
    const id = r.data.id;
    expect(publishCourse(hr(), id)).toEqual({ ok: false, error: "Thêm ít nhất 1 bài học trước khi phát hành." });
    expect(addLesson(hr(), id, draftLesson).ok).toBe(true);
    expect(addLesson(hr(), id, { ...draftLesson, title: "Phim mẫu", contentType: "video", body: "", fileName: "phim.mp4" }).ok).toBe(true);
    expect(getCourse(hr(), id).lessons.map((l) => [l.seq, l.title, l.file?.name ?? null])).toEqual([[1, "Bài mở đầu", null], [2, "Phim mẫu", "phim.mp4"]]);
    expect(updateQuizSettings(hr(), id, { title: "Kiểm tra giao tiếp", passScore: "70", maxAttempts: "3", timeLimitMin: "", shuffleQuestions: "khong" }).ok).toBe(true);
    expect(publishCourse(hr(), id)).toEqual({ ok: false, error: "Bài kiểm tra chưa có câu hỏi nào." });
    expect(addQuestion(hr(), id, question).ok).toBe(true);
    const due = { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" };
    expect(assignCourse(hr(), id, due)).toEqual({ ok: false, error: "Chỉ giao được khóa đã phát hành." });
    expect(publishCourse(hr(), id).ok).toBe(true);
    expect(assignCourse(hr(), id, due)).toEqual({ ok: true, data: { assigned: 1, skipped: 0 } });
    expect(getCourse(hr(), id)).toMatchObject({ status: "published", course: { version: 1 }, quiz: { timeLimitMin: null, questions: [{ content: "Câu hỏi mẫu?" }] } });
  });
  it("giao khóa: bỏ qua người đang học, chặn hạn quá khứ và nhân viên lạ", () => {
    const ids = [empOf(IDS.users.guardS1), empOf(IDS.users.guardS4)];
    expect(assignCourse(hr(), C.pc01, { employeeIds: ids, dueDate: "2026-12-09" })).toMatchObject({ ok: false, fieldErrors: { dueDate: expect.stringContaining("trước hôm nay") } });
    expect(assignCourse(hr(), C.pc01, { employeeIds: ["nv-la"], dueDate: "2026-12-31" })).toMatchObject({ ok: false });
    expect(assignCourse(hr(), C.pc01, { employeeIds: ids, dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 1, skipped: 1 } });
    expect(getDb().enrollments.at(-1)).toMatchObject({ employeeId: ids[1], courseId: C.pc01, source: "app", status: "assigned", dueDate: "2026-12-31", assignedBy: IDS.users.hr });
    expect(getDb().audit.at(-1)).toMatchObject({ action: "course.assign", entityType: "training_course", entityId: C.pc01 });
  });
  it("lộ trình: thêm khóa một lần, giao cả lộ trình bỏ qua khóa đã đạt", () => {
    const r = createPath(hr(), { name: "Lộ trình chỉ huy", description: "", target: "commander" });
    if (!r.ok) throw new Error(r.error);
    expect(assignPath(hr(), r.data.id, { employeeIds: [empOf(IDS.users.guardS4)], dueDate: "2026-12-31" })).toEqual({ ok: false, error: "Lộ trình chưa có khóa nào đã phát hành." });
    expect(addPathCourse(hr(), r.data.id, { courseId: C.pc01, required: "co" }).ok).toBe(true);
    expect(addPathCourse(hr(), r.data.id, { courseId: C.pc01, required: "co" })).toMatchObject({ ok: false, fieldErrors: { courseId: "Khóa này đã có trong lộ trình" } });
    expect(addPathCourse(hr(), r.data.id, { courseId: C.ch01, required: "co" })).toMatchObject({ ok: false, fieldErrors: { courseId: "Khóa này chưa phát hành" } });
    expect(getPath(hr(), r.data.id).courses.map((c) => c.code)).toEqual(["PC01"]);
    const employeeId = getDb().employees.find((e) => ["VH01", "KL01", "NV01"].every((code) => getDb().enrollments.some((x) => x.employeeId === e.id && x.passed && x.courseId === getDb().trainingCourses.find((c) => c.code === code)!.id)))!.id;
    expect(assignPath(hr(), DOT2.paths.newHire, { employeeIds: [employeeId], dueDate: "2026-12-31" })).toEqual({ ok: true, data: { assigned: 0, skipped: 3 } });
  });
  it("đang có người làm bài thì không sửa câu hỏi; khóa đã phát hành phải còn ít nhất 1 bài và 1 câu", () => {
    getDb().quizAttempts.push({ id: "qa-x", enrollmentId: DOT2.enrollmentPc01, quizId: "qz-pc01", attemptNo: 1, questionOrder: [], startedAt: "2026-12-10T21:25:00+07:00", submittedAt: null, score: null, passed: null, late: false, answers: [] });
    expect(removeQuestion(hr(), C.pc01, "qz-pc01-q1")).toEqual({ ok: false, error: "Có người đang làm bài này. Thử lại sau khi họ nộp." });
    getDb().quizAttempts.pop();
    for (const n of [1, 2, 3]) expect(removeQuestion(hr(), C.pc01, `qz-pc01-q${n}`).ok).toBe(true);
    expect(removeQuestion(hr(), C.pc01, "qz-pc01-q4")).toEqual({ ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 câu hỏi." });
    expect(removeLesson(hr(), C.pc01, "ls-pc01-1").ok).toBe(true);
    expect(getCourse(hr(), C.pc01)).toMatchObject({ course: { version: 5 }, lessons: [{ seq: 1 }] }); // 1 + 3 câu + 1 bài (Q15)
    expect(removeLesson(hr(), C.pc01, "ls-pc01-2")).toEqual({ ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 bài học." });
  });
  it("học viên theo phạm vi: quản lý HN không thấy người chi nhánh HCM", () => {
    const branch = (id: string) => getDb().employees.find((e) => e.id === id)!.branchId;
    const rows = listLearners(mgr(), {});
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => branch(r.employeeId))).size).toBe(1);
    expect(listLearners(hr(), {}).length).toBeGreaterThan(rows.length);
    expect(listLearners(hr(), { courseId: C.pc01 })).toHaveLength(1);
    expect(learnerOptions(hr()).every((o) => getDb().employees.find((e) => e.id === o.value)!.status !== "terminated")).toBe(true);
  });
});
```

Chạy `corepack pnpm test tests/unit/training-admin.test.ts` → FAIL. Viết:

`src/lib/data/training-admin.ts`:

```ts
import { formatDate } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import { assignTrainingSchema, lessonSchema, pathCourseSchema, quizQuestionSchema, quizSettingsSchema, trainingCourseSchema, trainingPathSchema } from "@/lib/domain/training-schema";
import type { AuditEntry, CourseCategory, CourseStatus, EnrollmentStatus, ID, ISODate, Lesson, Quiz, TrainingCourse, TrainingPath, TrainingTarget } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { employeesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface PathRow { id: ID; name: string; target: TrainingTarget; courses: number; learners: number; active: boolean }
export interface PathDetail { id: ID; name: string; description: string; target: TrainingTarget; courses: { courseId: ID; seq: number; code: string; name: string; status: CourseStatus; required: boolean }[]; courseOptions: Option[]; activity: AuditEntry[]; userNames: Record<ID, string>; canManage: boolean }
export interface CourseRow { id: ID; code: string; name: string; category: CourseCategory; status: CourseStatus; lessons: number; questions: number; learners: number; passed: number }
export interface LearnerRow { id: ID; employeeId: ID; employeeCode: string; employeeName: string; siteName: string; courseId: ID; courseName: string; status: EnrollmentStatus; overdue: boolean; dueDate: ISODate | null; completedAt: ISODate | null; bestScore: number | null; attempts: number; source: "app" | "offline" }
export interface CourseDetail { course: TrainingCourse; status: CourseStatus; lessons: Lesson[]; quiz: Quiz | null; learners: LearnerRow[]; paths: { id: ID; name: string }[]; activity: AuditEntry[]; userNames: Record<ID, string>; canManage: boolean }
export interface Option { value: string; label: string }

const invalid = (error: Parameters<typeof fieldErrorsOf>[0]) => ({ ok: false as const, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(error) });
const userNames = (db: Db) => Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));
const isOpen = (s: EnrollmentStatus) => s === "assigned" || s === "in_progress";
const lessonsOf = (db: Db, courseId: ID) => db.lessons.filter((l) => l.courseId === courseId).sort((a, b) => a.seq - b.seq);
const quizOf = (db: Db, courseId: ID) => db.quizzes.find((q) => q.courseId === courseId) ?? null;

function findCourse(ctx: Ctx, id: ID): TrainingCourse {
  const c = ctx.db.trainingCourses.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy khóa học.");
  return c;
}
function findPath(ctx: Ctx, id: ID): TrainingPath {
  const p = ctx.db.trainingPaths.find((x) => x.id === id);
  if (!p) throw new NotFoundError("Không tìm thấy lộ trình.");
  return p;
}
function log(ctx: Ctx, entityType: "training_course" | "training_path", entityId: ID, action: string, summary: string, after: unknown, before: unknown = null): void {
  recordAudit(ctx.db, { userId: ctx.user.id, action, entityType, entityId, summary, before, after });
}

/** Sửa nội dung khóa đã phát hành: tăng phiên bản tại chỗ (Q15) */
function bump(c: TrainingCourse): void {
  if (c.status === "published") c.version += 1;
}

// ===== Lộ trình =====
export function listPaths(ctx: Ctx): PathRow[] {
  requirePerm(ctx, "training.read");
  const inScope = new Set(employeesInScope(ctx.db, ctx.scope).map((e) => e.id));
  return ctx.db.trainingPaths.map((p) => ({
    id: p.id, name: p.name, target: p.target, active: p.active, courses: p.courses.length,
    learners: new Set(ctx.db.enrollments.filter((e) => e.pathId === p.id && inScope.has(e.employeeId)).map((e) => e.employeeId)).size,
  }));
}

export function getPath(ctx: Ctx, id: ID): PathDetail {
  requirePerm(ctx, "training.read");
  const p = findPath(ctx, id);
  const { db } = ctx;
  return {
    id, name: p.name, description: p.description, target: p.target,
    courses: [...p.courses].sort((a, b) => a.seq - b.seq).map((x) => { const c = findCourse(ctx, x.courseId); return { ...x, code: c.code, name: c.name, status: c.status }; }),
    courseOptions: db.trainingCourses.filter((c) => c.status === "published" && !p.courses.some((x) => x.courseId === c.id)).map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` })),
    activity: auditFor(db, "training_path", id), userNames: userNames(db), canManage: can(ctx.user, "training.manage"),
  };
}

export function createPath(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "training.manage");
  const parsed = trainingPathSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const id = nextId("lt");
  ctx.db.trainingPaths.push({ id, ...parsed.data, active: true, courses: [] });
  log(ctx, "training_path", id, "training_path.create", `Tạo lộ trình ${parsed.data.name}`, parsed.data);
  return { ok: true, data: { id } };
}

export function addPathCourse(ctx: Ctx, pathId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const p = findPath(ctx, pathId);
  const parsed = pathCourseSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const course = ctx.db.trainingCourses.find((c) => c.id === parsed.data.courseId);
  const message = !course ? "Chọn khóa học" : p.courses.some((c) => c.courseId === course.id) ? "Khóa này đã có trong lộ trình" : course.status !== "published" ? "Khóa này chưa phát hành" : null;
  if (message) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { courseId: message } };
  p.courses.push({ courseId: course!.id, seq: p.courses.length + 1, required: parsed.data.required });
  log(ctx, "training_path", pathId, "training_path.add_course", `Thêm khóa ${course!.name}`, parsed.data);
  return { ok: true, data: undefined };
}

// ===== Giao khóa =====
export function learnerOptions(ctx: Ctx): Option[] {
  requirePerm(ctx, "training.manage");
  return employeesInScope(ctx.db, ctx.scope).filter((e) => e.status !== "terminated").map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` })).sort((a, b) => a.label.localeCompare(b.label, "vi"));
}

function assign(ctx: Ctx, courses: ID[], pathId: ID | null, skipPassed: boolean, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  const parsed = assignTrainingSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const today = toVnDate(ctx.now);
  if (parsed.data.dueDate < today) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { dueDate: `Hạn không được trước hôm nay (${formatDate(today)})` } };
  const allowed = new Set(learnerOptions(ctx).map((o) => o.value));
  const ids = [...new Set(parsed.data.employeeIds)];
  if (ids.some((id) => !allowed.has(id))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeIds: "Có nhân viên không thuộc phạm vi của bạn hoặc đã nghỉ việc" } };
  let assigned = 0;
  for (const employeeId of ids) for (const courseId of courses) {
    const mine = ctx.db.enrollments.filter((e) => e.employeeId === employeeId && e.courseId === courseId);
    if (mine.some((e) => isOpen(e.status) || (skipPassed && e.passed))) continue;
    ctx.db.enrollments.push({ id: nextId("en"), employeeId, courseId, pathId, source: "app", assignedAt: toIsoVn(ctx.now), assignedBy: ctx.user.id, dueDate: parsed.data.dueDate, completedAt: null, bestScore: null, passed: false, status: "assigned" });
    assigned++;
  }
  return { ok: true, data: { assigned, skipped: ids.length * courses.length - assigned } };
}

/** Giao một khóa. Người đang học khóa này được bỏ qua; người đã đạt vẫn giao lại được (huấn luyện định kỳ). */
export function assignCourse(ctx: Ctx, courseId: ID, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  if (course.status !== "published") return { ok: false, error: "Chỉ giao được khóa đã phát hành." };
  const res = assign(ctx, [courseId], null, false, raw);
  if (res.ok) log(ctx, "training_course", courseId, "course.assign", `Giao khóa cho ${res.data.assigned} người`, raw);
  return res;
}

/** Giao cả lộ trình. Lộ trình nhân viên mới bỏ qua khóa đã đạt; lộ trình khác giao lại. */
export function assignPath(ctx: Ctx, pathId: ID, raw: unknown): ActionResult<{ assigned: number; skipped: number }> {
  requirePerm(ctx, "training.manage");
  const p = findPath(ctx, pathId);
  const courses = p.courses.map((c) => c.courseId).filter((id) => findCourse(ctx, id).status === "published");
  if (courses.length === 0) return { ok: false, error: "Lộ trình chưa có khóa nào đã phát hành." };
  const res = assign(ctx, courses, pathId, p.target === "new_hire", raw);
  if (res.ok) log(ctx, "training_path", pathId, "training_path.assign", `Giao lộ trình: ${res.data.assigned} lượt học`, raw);
  return res;
}

// ===== Khóa học =====
export function listLearners(ctx: Ctx, filter: { courseId?: ID }): LearnerRow[] {
  requirePerm(ctx, "training.read");
  const { db } = ctx;
  const employees = new Map(employeesInScope(db, ctx.scope).map((e) => [e.id, e]));
  const courses = new Map(db.trainingCourses.map((c) => [c.id, c]));
  const siteOf = new Map(db.assignments.filter((a) => a.endDate === null).map((a) => [a.employeeId, db.sites.find((s) => s.id === a.siteId)?.name ?? ""]));
  const today = toVnDate(ctx.now);
  return db.enrollments.filter((e) => employees.has(e.employeeId) && (!filter.courseId || e.courseId === filter.courseId)).map((e) => {
    const emp = employees.get(e.employeeId)!;
    return {
      id: e.id, employeeId: emp.id, employeeCode: emp.code, employeeName: emp.fullName, siteName: siteOf.get(emp.id) ?? "Chưa phân công", courseId: e.courseId, courseName: courses.get(e.courseId)!.name,
      status: e.status, overdue: isOpen(e.status) && e.dueDate !== null && e.dueDate < today, dueDate: e.dueDate, completedAt: e.completedAt, bestScore: e.bestScore,
      attempts: db.quizAttempts.filter((a) => a.enrollmentId === e.id && a.submittedAt !== null).length, source: e.source,
    };
  }).sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || a.employeeCode.localeCompare(b.employeeCode));
}

export function listCourses(ctx: Ctx): CourseRow[] {
  requirePerm(ctx, "training.read");
  const learners = listLearners(ctx, {});
  return ctx.db.trainingCourses.map((c) => {
    const mine = learners.filter((l) => l.courseId === c.id);
    return { id: c.id, code: c.code, name: c.name, category: c.category, status: c.status, lessons: lessonsOf(ctx.db, c.id).length, questions: quizOf(ctx.db, c.id)?.questions.length ?? 0, learners: mine.length, passed: mine.filter((l) => l.status === "passed").length };
  });
}

export function getCourse(ctx: Ctx, id: ID): CourseDetail {
  requirePerm(ctx, "training.read");
  const course = findCourse(ctx, id);
  const { db } = ctx;
  return {
    course, status: course.status, lessons: lessonsOf(db, id), quiz: quizOf(db, id), learners: listLearners(ctx, { courseId: id }), paths: db.trainingPaths.filter((p) => p.courses.some((c) => c.courseId === id)).map((p) => ({ id: p.id, name: p.name })),
    activity: auditFor(db, "training_course", id), userNames: userNames(db), canManage: can(ctx.user, "training.manage"),
  };
}

export function createCourse(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "training.manage");
  const parsed = trainingCourseSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (ctx.db.trainingCourses.some((c) => c.code === parsed.data.code)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã khóa đã có" } };
  const id = nextId("kh");
  ctx.db.trainingCourses.push({ id, ...parsed.data, version: 1, status: "draft" });
  log(ctx, "training_course", id, "course.create", `Tạo khóa ${parsed.data.name}`, parsed.data);
  return { ok: true, data: { id } };
}

export function publishCourse(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, id);
  if (c.status !== "draft") return { ok: false, error: "Khóa đã phát hành trước đó." };
  if (lessonsOf(ctx.db, id).length === 0) return { ok: false, error: "Thêm ít nhất 1 bài học trước khi phát hành." };
  if (quizOf(ctx.db, id)?.questions.length === 0) return { ok: false, error: "Bài kiểm tra chưa có câu hỏi nào." };
  c.status = "published";
  log(ctx, "training_course", id, "course.publish", "Phát hành khóa học", { status: "published" }, { status: "draft" });
  return { ok: true, data: undefined };
}

export function addLesson(ctx: Ctx, courseId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { fileName, body, ...rest } = parsed.data;
  const hasFile = rest.contentType === "pdf" || rest.contentType === "video";
  ctx.db.lessons.push({ id: nextId("ls"), courseId, seq: lessonsOf(ctx.db, courseId).length + 1, ...rest, body: body || null, file: hasFile ? { name: fileName, sizeKb: 1024 } : null, imageUrl: null });
  bump(course);
  log(ctx, "training_course", courseId, "course.add_lesson", `Thêm bài ${rest.title}`, rest);
  return { ok: true, data: undefined };
}

export function removeLesson(ctx: Ctx, courseId: ID, lessonId: ID): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const lessons = lessonsOf(ctx.db, courseId);
  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) throw new NotFoundError("Không tìm thấy bài học.");
  if (c.status === "published" && lessons.length === 1) return { ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 bài học." };
  ctx.db.lessons.splice(ctx.db.lessons.indexOf(lesson), 1);
  ctx.db.lessonProgress = ctx.db.lessonProgress.filter((p) => p.lessonId !== lessonId);
  lessonsOf(ctx.db, courseId).forEach((l, i) => { l.seq = i + 1; });
  bump(c);
  log(ctx, "training_course", courseId, "course.remove_lesson", `Xóa bài ${lesson.title}`, null, { lessonId });
  return { ok: true, data: undefined };
}

/** Có lượt đang làm còn trong giờ thì không đổi đề (lượt quá giờ từ lâu không chặn) */
function attemptRunning(ctx: Ctx, quiz: Quiz): boolean {
  const limitMs = (quiz.timeLimitMin ?? 180) * 60_000;
  return ctx.db.quizAttempts.some((a) => a.quizId === quiz.id && a.submittedAt === null && Date.parse(a.startedAt) + limitMs > ctx.now.getTime());
}
const BUSY = { ok: false as const, error: "Có người đang làm bài này. Thử lại sau khi họ nộp." };

export function updateQuizSettings(ctx: Ctx, courseId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const parsed = quizSettingsSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const quiz = quizOf(ctx.db, courseId);
  if (quiz && attemptRunning(ctx, quiz)) return BUSY;
  const before = quiz && { passScore: quiz.passScore, maxAttempts: quiz.maxAttempts, timeLimitMin: quiz.timeLimitMin, shuffleQuestions: quiz.shuffleQuestions };
  if (quiz) Object.assign(quiz, parsed.data);
  else ctx.db.quizzes.push({ id: nextId("qz"), courseId, quizType: "test", questions: [], ...parsed.data });
  bump(c);
  log(ctx, "training_course", courseId, "course.quiz_settings", `${quiz ? "Sửa" : "Tạo"} bài kiểm tra khóa ${c.name}`, parsed.data, before);
  return { ok: true, data: undefined };
}

export function addQuestion(ctx: Ctx, courseId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "training.manage");
  const course = findCourse(ctx, courseId);
  const quiz = quizOf(ctx.db, courseId);
  if (!quiz) return { ok: false, error: "Tạo bài kiểm tra trước khi thêm câu hỏi." };
  const parsed = quizQuestionSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  if (attemptRunning(ctx, quiz)) return BUSY;
  const { options, ...rest } = parsed.data;
  quiz.questions.push({ id: nextId("qq"), seq: quiz.questions.length + 1, ...rest, options: options.map((o, i) => ({ id: nextId("qo"), seq: i + 1, ...o })) });
  bump(course);
  log(ctx, "training_course", courseId, "course.add_question", "Thêm câu hỏi", { content: rest.content });
  return { ok: true, data: undefined };
}

export function removeQuestion(ctx: Ctx, courseId: ID, questionId: ID): ActionResult {
  requirePerm(ctx, "training.manage");
  const c = findCourse(ctx, courseId);
  const quiz = quizOf(ctx.db, courseId);
  const q = quiz?.questions.find((x) => x.id === questionId);
  if (!quiz || !q) throw new NotFoundError("Không tìm thấy câu hỏi.");
  if (attemptRunning(ctx, quiz)) return BUSY;
  if (c.status === "published" && quiz.questions.length === 1) return { ok: false, error: "Khóa đã phát hành phải còn ít nhất 1 câu hỏi." };
  quiz.questions = quiz.questions.filter((x) => x.id !== questionId).map((x, i) => ({ ...x, seq: i + 1 }));
  bump(c);
  log(ctx, "training_course", courseId, "course.remove_question", "Xóa câu hỏi", null, { content: q.content });
  return { ok: true, data: undefined };
}
```

Chạy lại → PASS (6 test).

- [ ] **Step 2: Action, tab, bảng, khung giao khóa**

`src/app/(admin)/dao-tao/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import * as t from "@/lib/data/training-admin";
import type { Ctx } from "@/lib/data/types";

type Values = Record<string, unknown>;
async function run<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const res = await withCtx(fn);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createPathAction(v: Values) { return run((ctx) => t.createPath(ctx, v)); }
export async function addPathCourseAction(id: string, v: Values) { return run((ctx) => t.addPathCourse(ctx, id, v)); }
export async function assignPathAction(id: string, v: Values) { return run((ctx) => t.assignPath(ctx, id, v)); }
export async function createCourseAction(v: Values) { return run((ctx) => t.createCourse(ctx, v)); }
export async function publishCourseAction(id: string) { return run((ctx) => t.publishCourse(ctx, id)); }
export async function assignCourseAction(id: string, v: Values) { return run((ctx) => t.assignCourse(ctx, id, v)); }
export async function addLessonAction(id: string, v: Values) { return run((ctx) => t.addLesson(ctx, id, v)); }
export async function removeLessonAction(id: string, lessonId: string) { return run((ctx) => t.removeLesson(ctx, id, lessonId)); }
export async function quizSettingsAction(id: string, v: Values) { return run((ctx) => t.updateQuizSettings(ctx, id, v)); }
export async function addQuestionAction(id: string, v: Values) { return run((ctx) => t.addQuestion(ctx, id, v)); }
export async function removeQuestionAction(id: string, questionId: string) { return run((ctx) => t.removeQuestion(ctx, id, questionId)); }
```

`src/app/(admin)/dao-tao/training-tabs.tsx`:

```tsx
import { LinkTabs } from "@/components/patterns/link-tabs";
import type { CourseCategory, LessonType, TrainingTarget } from "@/lib/domain/types";

export function TrainingTabs({ active }: { active: "lo-trinh" | "khoa-hoc" | "hoc-vien" }) {
  return <LinkTabs label="Đào tạo" tabs={[
    { href: "/dao-tao", label: "Lộ trình", active: active === "lo-trinh" }, { href: "/dao-tao/khoa-hoc", label: "Khóa học", active: active === "khoa-hoc" }, { href: "/dao-tao/hoc-vien", label: "Học viên", active: active === "hoc-vien" },
  ]} />;
}
export const CATEGORY_LABEL: Record<CourseCategory, string> = { company: "Giới thiệu công ty", culture: "Văn hóa", discipline: "Kỷ luật", professional: "Nghiệp vụ" };
export const TARGET_LABEL: Record<TrainingTarget, string> = { new_hire: "Nhân viên mới", periodic: "Huấn luyện định kỳ", commander: "Chỉ huy" };
export const LESSON_LABEL: Record<LessonType, string> = { text: "Bài đọc", pdf: "Tài liệu PDF", video: "Video", image: "Hình ảnh" };
export const asOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
export const YES_NO = [{ value: "co", label: "Có" }, { value: "khong", label: "Không" }];
```

`src/app/(admin)/dao-tao/tables.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { COURSE_STATUS_META, ENROLLMENT_STATUS_META, OVERDUE_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { CourseRow, LearnerRow } from "@/lib/data/training-admin";
import { formatDate } from "@/lib/domain/format";
import { CATEGORY_LABEL } from "./training-tabs";

const link = "font-medium text-accent-foreground hover:underline";
const courseColumns: ColumnDef<CourseRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "name", header: "Khóa học", meta: { label: "Khóa học" }, enableHiding: false, cell: ({ row: { original: c } }) => <Link className={link} href={`/dao-tao/khoa-hoc/${c.id}`}>{c.name}</Link> },
  { accessorKey: "category", header: "Nhóm", meta: { label: "Nhóm" }, cell: ({ row }) => CATEGORY_LABEL[row.original.category] },
  { accessorKey: "lessons", header: "Số bài", meta: { label: "Số bài", numeric: true } },
  { accessorKey: "questions", header: "Số câu hỏi", meta: { label: "Số câu hỏi", numeric: true } },
  { accessorKey: "learners", header: "Lượt học", meta: { label: "Lượt học", numeric: true } },
  { accessorKey: "passed", header: "Đạt", meta: { label: "Đạt", numeric: true } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...COURSE_STATUS_META[row.original.status]} /> },
];
export function CourseTable({ rows }: { rows: CourseRow[] }) {
  return <DataTable<CourseRow> tableId="khoa-hoc" label="Danh sách khóa học" data={rows} columns={courseColumns} getRowId={(r) => r.id} getSearchText={(r) => `${r.code} ${r.name}`} searchPlaceholder="Tìm khóa học"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(COURSE_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}

const learnerColumns: ColumnDef<LearnerRow, unknown>[] = [
  { accessorKey: "employeeCode", header: "Mã NV", meta: { label: "Mã NV" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.employeeCode}</span> },
  { accessorKey: "employeeName", header: "Họ tên", meta: { label: "Họ tên" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className={link} href={`/nhan-su/${r.employeeId}?tab=dao-tao`}>{r.employeeName}</Link> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "courseName", header: "Khóa học", meta: { label: "Khóa học" } },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <span className="inline-flex gap-3"><StatusChip {...ENROLLMENT_STATUS_META[r.status]} />{r.overdue && <StatusChip {...OVERDUE_META} />}</span> },
  { accessorKey: "bestScore", header: "Điểm", meta: { label: "Điểm", numeric: true }, cell: ({ row }) => row.original.bestScore ?? "—" },
  { accessorKey: "attempts", header: "Lượt làm", meta: { label: "Lượt làm", numeric: true }, cell: ({ row: { original: r } }) => (r.source === "offline" ? "Học tại lớp" : r.attempts) },
  { accessorKey: "dueDate", header: "Hạn", meta: { label: "Hạn" }, cell: ({ row }) => (row.original.dueDate ? formatDate(row.original.dueDate) : "—") },
  { accessorKey: "completedAt", header: "Hoàn thành", meta: { label: "Hoàn thành" }, cell: ({ row }) => (row.original.completedAt ? formatDate(row.original.completedAt) : "—") },
];
export function LearnerTable({ rows, courses }: { rows: LearnerRow[]; courses?: string[] }) {
  const facets = [{ columnId: "status", title: "Trạng thái", options: Object.entries(ENROLLMENT_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }];
  return <DataTable<LearnerRow> tableId={courses ? "hoc-vien" : "hoc-vien-khoa"} label="Danh sách học viên" data={rows} columns={courses ? learnerColumns : learnerColumns.filter((c) => !("accessorKey" in c) || c.accessorKey !== "courseName")}
    getRowId={(r) => r.id} getSearchText={(r) => `${r.employeeCode} ${r.employeeName} ${r.courseName} ${r.siteName}`} searchPlaceholder="Tìm học viên"
    facets={courses ? [{ columnId: "courseName", title: "Khóa học", options: courses.map((c) => ({ value: c, label: c })) }, ...facets] : facets} />;
}
```

`src/app/(admin)/dao-tao/assign-dialog.tsx`:

```tsx
"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/data/errors";
import type { Option } from "@/lib/data/training-admin";

type Assign = (values: Record<string, unknown>) => Promise<ActionResult<{ assigned: number; skipped: number }>>;
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

function AssignForm({ options, defaultDue, action }: { options: Option[]; defaultDue: string; action: Assign }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [chosen, setChosen] = useState<string[]>([]);
  const [due, setDue] = useState(defaultDue);
  const [search, setSearch] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const shown = options.filter((o) => fold(o.label).includes(fold(search)));
  const toggle = (id: string) => setChosen((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const res = await action({ employeeIds: chosen, dueDate: due });
      if (!res.ok) { setErrors(res.fieldErrors ?? {}); if (!res.fieldErrors) toast.error(res.error); return; }
      toast.success(res.data.skipped > 0 ? `Đã giao ${res.data.assigned} lượt, bỏ qua ${res.data.skipped} lượt đang học hoặc đã đạt` : `Đã giao ${res.data.assigned} lượt`);
      close();
      router.refresh();
    }); }}>
      <Field label="Hạn hoàn thành" htmlFor="dueDate" required error={errors.dueDate}><DateInput id="dueDate" value={due} onChange={setDue} aria-invalid={errors.dueDate ? true : undefined} aria-describedby={errors.dueDate ? "dueDate-loi" : undefined} /></Field>
      <Field label="Tìm nhân viên" htmlFor="tim-nv"><Input id="tim-nv" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Mã hoặc họ tên" autoComplete="off" /></Field>
      <fieldset className="space-y-2" aria-describedby={errors.employeeIds ? "nv-loi" : undefined}>
        <legend className="text-sm font-medium">Nhân viên (đã chọn {chosen.length})</legend>
        <div className="max-h-72 overflow-y-auto rounded-md border" tabIndex={0} role="group" aria-label="Danh sách nhân viên">
          {shown.length === 0 ? <p className="p-3 text-sm text-muted-foreground">Không tìm thấy nhân viên.</p> : shown.map((o) => (
            <label key={o.value} className="flex min-h-10 items-center gap-3 border-b px-3 text-sm last:border-b-0 hover:bg-accent"><input type="checkbox" className="size-4 accent-primary" checked={chosen.includes(o.value)} onChange={() => toggle(o.value)} />{o.label}</label>
          ))}
        </div>
        {errors.employeeIds && <p id="nv-loi" role="alert" className="text-[13px] text-destructive">{errors.employeeIds}</p>}
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Giao</Button></div>
    </form>
  );
}

export function AssignDialog({ title, label, ...props }: { title: string; label: string; options: Option[]; defaultDue: string; action: Assign }) {
  return <FormDialog size="sheet" title={title} trigger={<Button>{label}</Button>}><AssignForm {...props} /></FormDialog>;
}
```

- [ ] **Step 3: Trang lộ trình, khóa học, học viên**

`src/app/(admin)/dao-tao/page.tsx`:

```tsx
import Link from "next/link";
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { SimpleTable } from "@/components/patterns/simple-table";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listPaths } from "@/lib/data/training-admin";
import { can } from "@/lib/domain/permissions";
import { createPathAction } from "./actions";
import { asOptions, TARGET_LABEL, TrainingTabs } from "./training-tabs";

export const metadata = { title: "Lộ trình đào tạo" };

export default async function PathsPage() {
  const ctx = await getCtx("training.read");
  const rows = listPaths(ctx);
  return (
    <>
      <PageHeader title="Đào tạo" description="Lộ trình gồm các khóa học theo thứ tự cho từng nhóm nhân viên." actions={can(ctx.user, "training.manage") ? (
        <FormDialog title="Tạo lộ trình" trigger={<Button>Tạo lộ trình</Button>}>
          <SchemaForm schemaKey="trainingPath" submitLabel="Tạo lộ trình" successMessage="Đã tạo lộ trình" defaults={{ name: "", target: "", description: "" }} action={createPathAction}
            fields={[{ name: "name", label: "Tên lộ trình", type: "text", required: true, span: 6 }, { name: "target", label: "Đối tượng", type: "select", required: true, options: asOptions(TARGET_LABEL) }, { name: "description", label: "Mô tả", type: "textarea" }]} />
        </FormDialog>
      ) : undefined} />
      <TrainingTabs active="lo-trinh" />
      <SimpleTable caption="Danh sách lộ trình" columns={["Lộ trình", "Đối tượng", "Số khóa", "Học viên"]} empty="Chưa có lộ trình nào." rows={rows.map((p) => ({ key: p.id, cells: [
        <Link key="t" className="font-medium text-accent-foreground hover:underline" href={`/dao-tao/lo-trinh/${p.id}`}>{p.name}</Link>, TARGET_LABEL[p.target], <span key="c" className="tabular">{p.courses}</span>, <span key="l" className="tabular">{p.learners}</span>,
      ] }))} />
    </>
  );
}
```

`src/app/(admin)/dao-tao/lo-trinh/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { COURSE_STATUS_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPath, learnerOptions } from "@/lib/data/training-admin";
import { addDays, toVnDate } from "@/lib/domain/time";
import { addPathCourseAction, assignPathAction } from "../../actions";
import { AssignDialog } from "../../assign-dialog";
import { TARGET_LABEL, YES_NO } from "../../training-tabs";

export const metadata = { title: "Chi tiết lộ trình" };

export default async function PathPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("training.read");
  const p = guardPage(() => getPath(ctx, decodeURIComponent(id)));
  const header = <RecordHeader title={p.name} subtitle={<>{TARGET_LABEL[p.target]}{p.description && <> · {p.description}</>}</>}
    actions={p.canManage ? <AssignDialog title={`Giao lộ trình ${p.name}`} label="Giao lộ trình" options={learnerOptions(ctx)} defaultDue={addDays(toVnDate(ctx.now), 30)} action={assignPathAction.bind(null, p.id)} /> : undefined} />;
  const content = (
    <SectionCard id="khoa-trong-lo-trinh" title="Khóa học trong lộ trình" action={p.canManage && p.courseOptions.length > 0 ? (
      <FormDialog title="Thêm khóa học" trigger={<Button size="sm" variant="outline">Thêm khóa học</Button>}>
        <SchemaForm schemaKey="pathCourse" submitLabel="Thêm" successMessage="Đã thêm khóa học" defaults={{ courseId: "", required: "co" }} action={addPathCourseAction.bind(null, p.id)}
          fields={[{ name: "courseId", label: "Khóa học", type: "select", required: true, options: p.courseOptions }, { name: "required", label: "Bắt buộc học", type: "select", required: true, options: YES_NO }]} />
      </FormDialog>
    ) : undefined}>
      <SimpleTable caption="Khóa học trong lộ trình" columns={["Thứ tự", "Mã", "Khóa học", "Bắt buộc", "Trạng thái"]} empty="Lộ trình chưa có khóa học." rows={p.courses.map((c) => ({ key: c.courseId, cells: [
        <span key="s" className="tabular">{c.seq}</span>, <span key="m" className="font-mono text-xs">{c.code}</span>, <Link key="t" className="font-medium text-accent-foreground hover:underline" href={`/dao-tao/khoa-hoc/${c.courseId}`}>{c.name}</Link>, c.required ? "Có" : "Không", <StatusChip key="x" {...COURSE_STATUS_META[c.status]} />,
      ] }))} />
    </SectionCard>
  );
  return <RecordLayout header={header} tabs={[{ value: "khoa-hoc", label: "Khóa học", content }]} activity={p.activity} users={p.userNames} />;
}
```

`src/app/(admin)/dao-tao/khoa-hoc/page.tsx`:

```tsx
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listCourses } from "@/lib/data/training-admin";
import { can } from "@/lib/domain/permissions";
import { createCourseAction } from "../actions";
import { CourseTable } from "../tables";
import { asOptions, CATEGORY_LABEL, TrainingTabs } from "../training-tabs";

export const metadata = { title: "Khóa học" };

export default async function CoursesPage() {
  const ctx = await getCtx("training.read");
  return (
    <>
      <PageHeader title="Đào tạo" description="Khóa học gồm bài học và một bài kiểm tra cuối khóa." actions={can(ctx.user, "training.manage") ? (
        <FormDialog title="Tạo khóa học" description="Khóa mới ở trạng thái Đang soạn cho tới khi phát hành." trigger={<Button>Tạo khóa học</Button>}>
          <SchemaForm schemaKey="trainingCourse" submitLabel="Tạo khóa học" successMessage="Đã tạo khóa học" defaults={{ code: "", name: "", category: "", description: "" }} action={createCourseAction}
            fields={[{ name: "code", label: "Mã khóa", type: "text", required: true, hint: "2 chữ cái và 2 chữ số, ví dụ PC02" }, { name: "category", label: "Nhóm nội dung", type: "select", required: true, options: asOptions(CATEGORY_LABEL) }, { name: "name", label: "Tên khóa học", type: "text", required: true, span: 6 }, { name: "description", label: "Mô tả", type: "textarea" }]} />
        </FormDialog>
      ) : undefined} />
      <TrainingTabs active="khoa-hoc" />
      <CourseTable rows={listCourses(ctx)} />
    </>
  );
}
```

`src/app/(admin)/dao-tao/hoc-vien/page.tsx`:

```tsx
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listLearners } from "@/lib/data/training-admin";
import { LearnerTable } from "../tables";
import { TrainingTabs } from "../training-tabs";

export const metadata = { title: "Học viên" };

export default async function LearnersPage() {
  const ctx = await getCtx("training.read");
  const rows = listLearners(ctx, {});
  const n = (f: (r: (typeof rows)[number]) => boolean) => String(rows.filter(f).length);
  const overdue = rows.filter((r) => r.overdue).length;
  return (
    <>
      <PageHeader title="Đào tạo" description="Tiến độ và kết quả học của nhân viên trong phạm vi đang xem." />
      <TrainingTabs active="hoc-vien" />
      <KpiStrip label="Tình hình học" items={[
        { id: "dang-hoc", label: "Đang học", value: n((r) => r.status === "assigned" || r.status === "in_progress"), primary: true }, { id: "qua-han", label: "Quá hạn", value: String(overdue), tone: "missed", alert: overdue > 0 },
        { id: "dat", label: "Đạt", value: n((r) => r.status === "passed") }, { id: "chua-dat", label: "Chưa đạt", value: n((r) => r.status === "failed") },
      ]} />
      <LearnerTable rows={rows} courses={[...new Set(rows.map((r) => r.courseName))]} />
    </>
  );
}
```

- [ ] **Step 4: Chi tiết khóa học và form câu hỏi**

`src/app/(admin)/dao-tao/khoa-hoc/[id]/question-label.ts`:

```ts
import type { QuestionType } from "@/lib/domain/types";

/** Dùng ở cả server component và form client nên không đặt trong file "use client" */
export const QUESTION_LABEL: Record<QuestionType, string> = { single: "Một đáp án", multi: "Nhiều đáp án", true_false: "Đúng / Sai", checklist: "Checklist" };
```

`src/app/(admin)/dao-tao/khoa-hoc/[id]/question-form.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { selectClass } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { quizQuestionSchema } from "@/lib/domain/training-schema";
import type { QuestionType } from "@/lib/domain/types";
import { addQuestionAction, publishCourseAction, removeLessonAction, removeQuestionAction } from "../../actions";
import { QUESTION_LABEL } from "./question-label";

interface Values { questionType: QuestionType; content: string; points: string; options: { content: string; isCorrect: boolean }[] }
const blank = () => ({ content: "", isCorrect: false });

function QuestionForm({ courseId }: { courseId: string }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(quizQuestionSchema as never) as unknown as Resolver<Values>, defaultValues: { questionType: "single", content: "", points: "1", options: [blank(), blank()] } });
  const options = useFieldArray({ control: form.control, name: "options" });
  const type = useWatch({ control: form.control, name: "questionType" });
  const { errors } = form.formState;
  const one = type === "single" || type === "true_false";
  const typeField = form.register("questionType");
  const groupError = errors.options?.root?.message ?? errors.options?.message;
  const submit = form.handleSubmit(() => start(async () => {
    const res = await addQuestionAction(courseId, form.getValues() as unknown as Record<string, unknown>);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success("Đã thêm câu hỏi");
    close();
    router.refresh();
  }));
  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Dạng câu hỏi" htmlFor="questionType" required>
          <select id="questionType" className={selectClass} {...typeField} onChange={(e) => {
            void typeField.onChange(e);
            options.replace(e.target.value === "true_false" ? [{ content: "Đúng", isCorrect: true }, { content: "Sai", isCorrect: false }] : form.getValues("options").map((o) => ({ ...o, isCorrect: false })));
          }}>{Object.entries(QUESTION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
        <Field label="Điểm" htmlFor="points" required error={errors.points?.message}><Input id="points" inputMode="numeric" aria-invalid={errors.points ? true : undefined} aria-describedby={errors.points ? "points-loi" : undefined} {...form.register("points")} /></Field>
      </div>
      <Field label="Câu hỏi" htmlFor="content" required error={errors.content?.message}><Textarea id="content" rows={2} aria-invalid={errors.content ? true : undefined} aria-describedby={errors.content ? "content-loi" : undefined} {...form.register("content")} /></Field>
      <fieldset className="space-y-2" aria-describedby={groupError ? "options-loi" : undefined}>
        <legend className="text-sm font-medium">{type === "checklist" ? "Các mục (đánh dấu mục bắt buộc)" : one ? "Phương án (đánh dấu 1 đáp án đúng)" : "Phương án (đánh dấu mọi đáp án đúng)"}</legend>
        {options.fields.map((f, i) => {
          const error = errors.options?.[i]?.content?.message;
          const { onChange, ...box } = form.register(`options.${i}.isCorrect`);
          return (
            <div key={f.id} className="space-y-1">
              <div className="flex items-center gap-2">
                <input type="checkbox" aria-label={`Phương án ${i + 1} là đáp án đúng`} className="size-5 shrink-0 accent-primary" {...box} onChange={(e) => {
                  // Dạng một đáp án: đánh dấu ô này thì bỏ các ô khác
                  if (one && e.target.checked) options.fields.forEach((_, k) => { if (k !== i) form.setValue(`options.${k}.isCorrect`, false); });
                  void onChange(e);
                }} />
                <Input aria-label={`Phương án ${i + 1}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `pa-${i}-loi` : undefined} {...form.register(`options.${i}.content`)} />
                {type !== "true_false" && <Button type="button" variant="ghost" size="icon" aria-label={`Bỏ phương án ${i + 1}`} disabled={options.fields.length <= 1} onClick={() => options.remove(i)}><Trash2 aria-hidden className="size-4" /></Button>}
              </div>
              {error && <p id={`pa-${i}-loi`} role="alert" className="text-[13px] text-destructive">{error}</p>}
            </div>
          );
        })}
        {groupError && <p id="options-loi" role="alert" className="text-[13px] text-destructive">{groupError}</p>}
        {type !== "true_false" && options.fields.length < 8 && <Button type="button" variant="outline" size="sm" onClick={() => options.append(blank())}><Plus aria-hidden className="size-4" />Thêm phương án</Button>}
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Thêm câu hỏi</Button></div>
    </form>
  );
}

export function QuestionDialog({ courseId }: { courseId: string }) {
  return <FormDialog size="sheet" title="Thêm câu hỏi" trigger={<Button size="sm" variant="outline">Thêm câu hỏi</Button>}><QuestionForm courseId={courseId} /></FormDialog>;
}

export function RemoveButton({ kind, courseId, itemId, name }: { kind: "lesson" | "question"; courseId: string; itemId: string; name: string }) {
  const router = useRouter();
  return <ConfirmDialog destructive title={kind === "lesson" ? "Xóa bài học?" : "Xóa câu hỏi?"} description={`Xóa ${name} khỏi khóa học. Kết quả đã có của học viên không đổi.`} confirmLabel="Xóa"
    trigger={<Button variant="ghost" size="icon" aria-label={`Xóa ${name}`}><Trash2 aria-hidden className="size-4" /></Button>}
    onConfirm={async () => {
      const res = await (kind === "lesson" ? removeLessonAction : removeQuestionAction)(courseId, itemId);
      if (res.ok) { toast.success("Đã xóa"); router.refresh(); } else toast.error(res.error);
    }} />;
}

export function PublishButton({ courseId }: { courseId: string }) {
  const router = useRouter();
  return <ConfirmDialog title="Phát hành khóa học?" description="Sau khi phát hành, khóa giao được cho nhân viên." confirmLabel="Phát hành" trigger={<Button>Phát hành</Button>}
    onConfirm={async () => { const res = await publishCourseAction(courseId); if (res.ok) { toast.success("Đã phát hành khóa học"); router.refresh(); } else toast.error(res.error); }} />;
}
```

`src/app/(admin)/dao-tao/khoa-hoc/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { COURSE_STATUS_META } from "@/components/patterns/business-status";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getCourse, learnerOptions } from "@/lib/data/training-admin";
import { addDays, toVnDate } from "@/lib/domain/time";
import { addLessonAction, assignCourseAction, quizSettingsAction } from "../../actions";
import { AssignDialog } from "../../assign-dialog";
import { LearnerTable } from "../../tables";
import { asOptions, CATEGORY_LABEL, LESSON_LABEL, YES_NO } from "../../training-tabs";
import { PublishButton, QuestionDialog, RemoveButton } from "./question-form";
import { QUESTION_LABEL } from "./question-label";

export const metadata = { title: "Chi tiết khóa học" };

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("training.read");
  const d = guardPage(() => getCourse(ctx, decodeURIComponent(id)));
  const { course: c, quiz: q, canManage } = d;
  const header = <RecordHeader title={c.name} subtitle={<><span className="font-mono">{c.code}</span> · {CATEGORY_LABEL[c.category]}</>} chips={<StatusChip {...COURSE_STATUS_META[d.status]} />}
    actions={!canManage ? undefined : d.status === "published" ? <AssignDialog title={`Giao khóa ${c.name}`} label="Giao khóa" options={learnerOptions(ctx)} defaultDue={addDays(toVnDate(ctx.now), 14)} action={assignCourseAction.bind(null, c.id)} /> : <PublishButton courseId={c.id} />} />;
  const info = (
    <SectionCard id="thong-tin" title="Thông tin chung"><DefinitionList items={[
      { label: "Mã khóa", value: c.code }, { label: "Phiên bản", value: String(c.version) }, { label: "Nhóm nội dung", value: CATEGORY_LABEL[c.category] }, { label: "Mô tả", value: c.description || null },
      { label: "Thuộc lộ trình", value: d.paths.length ? <ul>{d.paths.map((p) => <li key={p.id}><Link className="text-accent-foreground underline" href={`/dao-tao/lo-trinh/${p.id}`}>{p.name}</Link></li>)}</ul> : "Chưa thuộc lộ trình nào" },
    ]} /></SectionCard>
  );
  const lessons = (
    <SectionCard id="bai-hoc" title={`Bài học (${d.lessons.length})`} action={canManage ? (
      <FormDialog size="sheet" title="Thêm bài học" trigger={<Button size="sm" variant="outline">Thêm bài học</Button>}>
        <SchemaForm schemaKey="lesson" submitLabel="Thêm bài" successMessage="Đã thêm bài học" defaults={{ title: "", contentType: "text", body: "", fileName: "", minReadSeconds: "30" }} action={addLessonAction.bind(null, c.id)}
          fields={[{ name: "title", label: "Tên bài", type: "text", required: true, span: 6 }, { name: "contentType", label: "Loại nội dung", type: "select", required: true, options: asOptions(LESSON_LABEL).filter((o) => o.value !== "image") }, { name: "minReadSeconds", label: "Đọc tối thiểu (giây)", type: "number", required: true },
            { name: "body", label: "Nội dung", type: "textarea", hint: "Bắt buộc với bài đọc" }, { name: "fileName", label: "Tên tệp", type: "text", hint: "Bắt buộc với PDF và video. Bản demo không lưu tệp.", span: 6 }]} />
      </FormDialog>
    ) : undefined}>
      {d.lessons.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có bài học.</p> : <ol className="divide-y">{d.lessons.map((l) => (
        <li key={l.id} data-testid="bai-hoc-item" className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0"><p className="font-medium">{l.seq}. {l.title}</p><p className="text-sm text-muted-foreground">{LESSON_LABEL[l.contentType]} · đọc tối thiểu {l.minReadSeconds} giây{l.file && ` · ${l.file.name}`}</p>{l.body && <p className="mt-1 line-clamp-2 max-w-prose text-sm">{l.body}</p>}</div>
          {canManage && <RemoveButton kind="lesson" courseId={c.id} itemId={l.id} name={l.title} />}
        </li>
      ))}</ol>}
    </SectionCard>
  );
  const settings = canManage && (
    <FormDialog title={q ? "Cài đặt bài kiểm tra" : "Tạo bài kiểm tra"} trigger={<Button size="sm" variant="outline">{q ? "Cài đặt" : "Tạo bài kiểm tra"}</Button>}>
      <SchemaForm schemaKey="quizSettings" submitLabel="Lưu" successMessage="Đã lưu bài kiểm tra" action={quizSettingsAction.bind(null, c.id)}
        defaults={{ title: q?.title ?? `Kiểm tra: ${c.name}`, passScore: String(q?.passScore ?? 70), maxAttempts: String(q?.maxAttempts ?? 3), timeLimitMin: q?.timeLimitMin ? String(q.timeLimitMin) : "", shuffleQuestions: q && !q.shuffleQuestions ? "khong" : "co" }}
        fields={[{ name: "title", label: "Tên bài kiểm tra", type: "text", required: true, span: 6 }, { name: "passScore", label: "Điểm đạt (trên 100)", type: "number", required: true }, { name: "maxAttempts", label: "Số lượt làm", type: "number", required: true },
          { name: "timeLimitMin", label: "Thời gian (phút)", type: "number", hint: "Bỏ trống nếu không giới hạn" }, { name: "shuffleQuestions", label: "Xáo trộn câu hỏi", type: "select", required: true, options: YES_NO }]} />
    </FormDialog>
  );
  const quiz = (
    <SectionCard id="kiem-tra" title={q?.title ?? "Bài kiểm tra"} description={q ? `${q.questions.length} câu · đạt từ ${q.passScore} điểm · ${q.maxAttempts} lượt · ${q.timeLimitMin ? `${q.timeLimitMin} phút` : "không giới hạn giờ"}` : undefined}
      action={canManage ? <div className="flex gap-2">{settings}{q && <QuestionDialog courseId={c.id} />}</div> : undefined}>
      {!q ? <p className="text-sm text-muted-foreground">Khóa chưa có bài kiểm tra. Học xong mọi bài là hoàn thành khóa.</p> : q.questions.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có câu hỏi.</p> : <ol className="divide-y">{q.questions.map((x) => (
        <li key={x.id} data-testid="cau-hoi-item" className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0 space-y-1"><p className="font-medium">{x.seq}. {x.content}</p><p className="text-sm text-muted-foreground">{QUESTION_LABEL[x.questionType]} · {x.points} điểm</p>
            <ul className="text-sm">{x.options.map((o) => <li key={o.id} className={o.isCorrect ? "font-medium" : "text-muted-foreground"}>{o.content}{o.isCorrect && " (đúng)"}</li>)}</ul></div>
          {canManage && <RemoveButton kind="question" courseId={c.id} itemId={x.id} name={`câu ${x.seq}`} />}
        </li>
      ))}</ol>}
    </SectionCard>
  );
  return <RecordLayout header={header} activity={d.activity} users={d.userNames} tabs={[
    { value: "thong-tin", label: "Thông tin chung", content: info }, { value: "noi-dung", label: "Nội dung", content: lessons }, { value: "kiem-tra", label: "Bài kiểm tra", content: quiz },
    { value: "hoc-vien", label: "Học viên & kết quả", content: <LearnerTable rows={d.learners} /> },
  ]} />;
}
```

Chạy `corepack pnpm typecheck && corepack pnpm lint` → không lỗi.

- [ ] **Step 5: E2E theo nghiệp vụ**

`tests/e2e/training-admin.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";
import { seedNow } from "./seed-expect";

const seed = seedNow();
const guardS4 = seed.employees.find((e) => e.id === seed.users.find((u) => u.id === IDS.users.guardS4)!.employeeId)!;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("nhân sự soạn khóa → bài học → câu hỏi → phát hành → giao; học viên thấy khóa trên app", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto("/dao-tao/khoa-hoc");
  await page.getByRole("button", { name: "Tạo khóa học" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mã khóa").fill("GT01");
  await dialog.getByLabel("Nhóm nội dung").selectOption("culture");
  await dialog.getByLabel("Tên khóa học").fill("Giao tiếp với khách hàng");
  await dialog.getByRole("button", { name: "Tạo khóa học" }).click();
  await page.getByRole("link", { name: "Giao tiếp với khách hàng" }).click();

  await page.getByRole("button", { name: "Phát hành" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Phát hành" }).click();
  await expect(page.getByText("Thêm ít nhất 1 bài học trước khi phát hành.")).toBeVisible();

  await page.getByRole("tab", { name: "Nội dung" }).click();
  await page.getByRole("button", { name: "Thêm bài học" }).click();
  await dialog.getByLabel("Tên bài").fill("Chào hỏi đúng cách");
  await dialog.getByLabel("Nội dung", { exact: false }).last().fill("Đứng thẳng, mỉm cười, chào trước khi hỏi khách.");
  await dialog.getByRole("button", { name: "Thêm bài" }).click();
  await expect(page.getByTestId("bai-hoc-item")).toHaveCount(1);

  await page.getByRole("tab", { name: "Bài kiểm tra" }).click();
  await page.getByRole("button", { name: "Tạo bài kiểm tra" }).click();
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await page.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await dialog.getByLabel("Câu hỏi", { exact: false }).last().fill("Gặp khách thì làm gì trước?");
  await dialog.getByLabel("Phương án 1", { exact: true }).fill("Chào khách");
  await dialog.getByLabel("Phương án 2", { exact: true }).fill("Hỏi giấy tờ");
  await dialog.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await expect(dialog.getByText("Đánh dấu đúng 1 phương án đúng")).toBeVisible();
  await dialog.getByLabel("Phương án 1 là đáp án đúng").check();
  await dialog.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await expect(page.getByTestId("cau-hoi-item")).toContainText("Chào khách (đúng)");

  await page.getByRole("button", { name: "Phát hành" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Phát hành" }).click();
  await page.getByRole("button", { name: "Giao khóa" }).click();
  await dialog.getByLabel("Tìm nhân viên").fill(guardS4.code);
  await dialog.getByRole("checkbox", { name: new RegExp(guardS4.code) }).check();
  await dialog.getByRole("button", { name: "Giao", exact: true }).click();
  await expect(page.getByText("Đã giao 1 lượt")).toBeVisible();
  await page.getByRole("tab", { name: "Học viên & kết quả" }).click();
  await expect(page.getByRole("row", { name: new RegExp(guardS4.fullName) })).toContainText("Chưa học");

  await loginAs(page, IDS.users.guardS4);
  await page.goto("/m/hoc-tap");
  await expect(page.getByRole("link", { name: /Giao tiếp với khách hàng/ })).toBeVisible();
});

test("thêm khóa vào lộ trình; quản lý chỉ xem", async ({ page }) => {
  await loginAs(page, IDS.users.hr);
  await page.goto(`/dao-tao/lo-trinh/${DOT2.paths.newHire}`);
  await page.getByRole("button", { name: "Thêm khóa học" }).click();
  await page.getByRole("dialog").getByLabel("Khóa học", { exact: false }).first().selectOption(DOT2.courses.pc01);
  await page.getByRole("dialog").getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(page.locator("#khoa-trong-lo-trinh").getByRole("row", { name: /PC01/ })).toContainText("Có");
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}`);
  await expect(page.getByRole("heading", { level: 1, name: "Phòng cháy chữa cháy cơ bản" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Giao khóa" })).toHaveCount(0);
  await page.goto("/dao-tao/hoc-vien");
  await expect(page.getByTestId("kpi-dang-hoc")).not.toContainText(/^0$/);
});
```

Test đầu kết thúc ở màn Học tập trên app. Nếu nhánh chưa có Task 4, màn đó còn là trang tạm: thay 3 dòng cuối của test đầu bằng kiểm tra hàng "Chưa học" (đã có ngay trên), và để Task 8 kiểm màn app sau khi gộp.

Chạy: `E2E_PORT=3145 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/training-admin.spec.ts`. Kỳ vọng: 2 PASS.

- [ ] **Step 6: Gate và commit**

Chạy gate với `E2E_PORT=3145`. Kỳ vọng: tất cả PASS.

```bash
git add -A && git commit -m "feat(dao-tao): lộ trình, khóa học, câu hỏi, giao khóa và theo dõi học viên

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Khách hàng, dự án và mục tiêu

**Model gợi ý:** Sonnet (toàn bộ code có sẵn). **Cổng e2e:** 3146. **Worktree:** `.superpowers/wt/d2-6`, nhánh `feat/dot-2-t6`. Chạy song song với Task 2–5, 7.

**Files:**
- Create: `src/lib/data/{customers,projects}.ts`
- Create: `src/app/(admin)/khach-hang/{actions.ts,customer-table.tsx,contact-flag.tsx,project-form.tsx,[id]/page.tsx}`
- Create: `src/app/(admin)/muc-tieu/{site-tabs.tsx,du-an/page.tsx,du-an/project-table.tsx,du-an/[id]/page.tsx}`
- Modify: `src/app/(admin)/khach-hang/page.tsx` (thay trang tạm), `src/app/(admin)/muc-tieu/page.tsx`, `src/app/(admin)/muc-tieu/[id]/page.tsx`, `src/lib/data/sites.ts`
- Test: `tests/unit/{customers-data,projects-data}.test.ts`, `tests/e2e/customers.spec.ts`

**Interfaces:**
- Consumes (Task 1): các schema trong `customer-schema.ts`, `customerTarget`, `projectTarget`, `LinkTabs`, `CUSTOMER_STATUS_META`, `PROJECT_STATUS_META`, `PASS_META`, `WEEKLY_STATE_META`, `INCIDENT_STATUS_META`, `SEVERITY_META`, dữ liệu seed `surveyInvitations`/`surveyResponses`.
- Produces: `endProject(ctx, id): ActionResult` đặt `status: "ended"` và `endDate` = hôm nay; Task 7 đọc hai trường này để gửi khảo sát kết thúc dự án (qua dữ liệu, không import). Link tới `/khao-sat/phan-hoi/[id]` và `/bao-cao-tuan/[id]`, `/su-co/[id]` do Task 7, 3, 2 dựng.

- [ ] **Step 1: Data khách hàng (test trước)**

`tests/unit/customers-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { addContact, createCustomer, createSite, getCustomer, listCustomers, toggleContactFlag, updateCustomerLegal } from "@/lib/data/customers";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const mgr = () => ctxFor(IDS.users.managerHn);
const legal = { name: "Công ty Sao Mai (demo)", taxCode: "0107654321", address: "Ba Đình, Hà Nội" };
const contact = { fullName: "Đỗ Thị Mai", jobTitle: "Trưởng phòng hành chính", email: "mai.do@example.com", phone: "0910000009", receiveDailyReport: "co", receiveSurvey: "co" };

describe("data/customers", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách theo phạm vi, kèm kết quả khảo sát gần nhất", () => {
    const rows = listCustomers(mgr());
    expect(rows.map((r) => r.code)).toEqual(["KH01", "KH02"]);
    expect(rows[0]).toMatchObject({ activeProjects: 1, sites: 2, lastSurvey: { pass: false } });
    expect(rows[1]).toMatchObject({ sites: 1, lastSurvey: { pass: true } }); // S04 ở HCM, ngoài phạm vi
    expect(listCustomers(ctxFor(IDS.users.admin))).toHaveLength(3);
    expect(() => getCustomer(mgr(), "c-03")).toThrow(ForbiddenError);
    expect(() => getCustomer(mgr(), "c-la")).toThrow(NotFoundError);
    expect(listCustomers(ctxFor(IDS.users.commanderS1)).map((r) => r.code)).toEqual(["KH01"]);
  });
  it("không có quyền khảo sát thì không thấy kết quả khảo sát", () => {
    expect(listCustomers(ctxFor(IDS.users.hr))[0]!.lastSurvey).toBeNull();
    expect(getCustomer(ctxFor(IDS.users.hr), "c-01").surveys).toBeNull();
    expect(getCustomer(mgr(), "c-01").surveys!.map((s) => [s.periodLabel, s.pass])).toEqual([["2026-12", null], ["2026-11", false]]);
  });
  it("thêm khách hàng: mã tự sinh, mã số thuế không trùng, không tạo ở chi nhánh khác", () => {
    const r = createCustomer(mgr(), { ...legal, branchId: IDS.branches.hn });
    expect(r).toMatchObject({ ok: true, data: { code: "KH04" } });
    expect(createCustomer(mgr(), { ...legal, name: "Khác", branchId: IDS.branches.hn })).toMatchObject({ ok: false, fieldErrors: { taxCode: "Mã số thuế đã có ở KH04" } });
    expect(createCustomer(mgr(), { ...legal, taxCode: "0107654322", branchId: IDS.branches.hcm })).toMatchObject({ ok: false, fieldErrors: { branchId: expect.any(String) } });
    expect(() => createCustomer(ctxFor(IDS.users.hr), legal)).toThrow(ForbiddenError);
  });
  it("sửa thông tin pháp lý ghi audit; không ngừng hợp tác khi còn dự án chạy", () => {
    const c = getDb().customers[0]!;
    const base = { name: c.name, taxCode: c.taxCode, address: "Số 1 Cầu Giấy, Hà Nội" };
    expect(updateCustomerLegal(mgr(), c.id, { ...base, status: "active" }).ok).toBe(true);
    expect(getCustomer(mgr(), c.id).activity[0]).toMatchObject({ action: "customer.update", after: { address: "Số 1 Cầu Giấy, Hà Nội" } });
    expect(updateCustomerLegal(mgr(), c.id, { ...base, status: "inactive" })).toMatchObject({ ok: false, fieldErrors: { status: "Còn dự án đang chạy, kết thúc dự án trước" } });
  });
  it("người liên hệ: thêm và bật/tắt từng cờ nhận", () => {
    const r = addContact(mgr(), "c-01", contact);
    if (!r.ok) throw new Error(r.error);
    expect(getDb().contacts.at(-1)).toMatchObject({ customerId: "c-01", receiveDailyReport: true, receiveSurvey: true });
    expect(addContact(mgr(), "c-01", contact)).toMatchObject({ ok: false, fieldErrors: { email: "Email này đã có trong danh sách" } });
    expect(toggleContactFlag(mgr(), "c-01", r.data.id, "receiveSurvey")).toEqual({ ok: true, data: { value: false } });
    expect(() => toggleContactFlag(mgr(), "c-02", r.data.id, "receiveSurvey")).toThrow(NotFoundError);
  });
  it("thêm mục tiêu cho khách hàng", () => {
    expect(createSite(mgr(), "c-01", { name: "An Phú Plaza (demo)", address: "Tây Hồ, Hà Nội", branchId: IDS.branches.hn, lat: "21.06", lng: "105.82" })).toMatchObject({ ok: true, data: { code: "S06" } });
    expect(createSite(mgr(), "c-01", { name: "Sai tọa độ", address: "Tây Hồ", branchId: IDS.branches.hn, lat: "90", lng: "x" })).toMatchObject({ ok: false, fieldErrors: { lat: expect.any(String), lng: expect.any(String) } });
  });
});
```

Chạy `corepack pnpm test tests/unit/customers-data.test.ts` → FAIL. Viết:

`src/lib/data/customers.ts`:

```ts
import { customerContactSchema, customerCreateSchema, customerLegalSchema, siteCreateSchema } from "@/lib/domain/customer-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import type { AuditEntry, Customer, CustomerContact, ID, ISODateTime, Project, Site } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { customerTarget, projectTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface CustomerRow { id: ID; code: string; name: string; taxCode: string; branchId: ID; branchName: string; activeProjects: number; sites: number; status: Customer["status"]; lastSurvey: { pass: boolean; submittedAt: ISODateTime } | null }
export interface CustomerSurveyRow { invitationId: ID; responseId: ID | null; periodLabel: string; projectName: string; contactName: string; sentAt: ISODateTime; submittedAt: ISODateTime | null; pass: boolean | null; comment: string }
export interface CustomerDetail {
  customer: Customer; branchName: string; contacts: CustomerContact[]; projects: Project[]; sites: Site[]; surveys: CustomerSurveyRow[] | null;
  activity: AuditEntry[]; userNames: Record<ID, string>; can: { write: boolean };
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const branchName = (db: Db, id: ID) => db.branches.find((b) => b.id === id)?.name ?? "";
const writable = (ctx: Ctx, c: Customer) => can(ctx.user, "customer.write") && inScope(ctx.user.scope, customerTarget(ctx.db, c.id));

/** Dự án "sắp triển khai" tự thành "đang chạy" từ ngày bắt đầu; không cần ai bấm */
export const projectStatus = (p: Project, now: Date): Project["status"] => (p.status === "planned" && p.startDate <= toVnDate(now) ? "active" : p.status);

export function findCustomer(ctx: Ctx, id: ID): Customer {
  const c = ctx.db.customers.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy khách hàng.");
  if (!inScope(ctx.user.scope, customerTarget(ctx.db, id))) throw new ForbiddenError();
  return c;
}

/** Chi nhánh người dùng được tạo dữ liệu */
export function branchOptions(ctx: Ctx): { value: ID; label: string }[] {
  return ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
}

function surveysOf(db: Db, customerId: ID): CustomerSurveyRow[] {
  const projects = new Map(db.projects.filter((p) => p.customerId === customerId).map((p) => [p.id, p.name]));
  return db.surveyInvitations.filter((i) => projects.has(i.projectId)).map((i) => {
    const r = db.surveyResponses.find((x) => x.invitationId === i.id);
    return {
      invitationId: i.id, responseId: r?.id ?? null, periodLabel: i.periodLabel, projectName: projects.get(i.projectId)!, contactName: db.contacts.find((c) => c.id === i.customerContactId)?.fullName ?? "",
      sentAt: i.sentAt, submittedAt: r?.submittedAt ?? null, pass: r?.overallPass ?? null, comment: r?.generalComment ?? "",
    };
  }).sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

export function listCustomers(ctx: Ctx): CustomerRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  const sites = sitesInScope(db, ctx.scope);
  return db.customers.filter((c) => inScope(ctx.scope, customerTarget(db, c.id))).map((c) => {
    const last = can(ctx.user, "survey.read") ? surveysOf(db, c.id).filter((s) => s.submittedAt !== null).sort((a, b) => b.submittedAt!.localeCompare(a.submittedAt!))[0] : undefined;
    return {
      id: c.id, code: c.code, name: c.name, taxCode: c.taxCode, branchId: c.branchId, branchName: branchName(db, c.branchId), status: c.status, sites: sites.filter((s) => s.customerId === c.id).length,
      activeProjects: db.projects.filter((p) => p.customerId === c.id && projectStatus(p, ctx.now) === "active").length, lastSurvey: last ? { pass: last.pass!, submittedAt: last.submittedAt! } : null,
    };
  });
}

export function getCustomer(ctx: Ctx, id: ID): CustomerDetail {
  requirePerm(ctx, "site.read");
  const customer = findCustomer(ctx, id);
  const { db } = ctx;
  return {
    customer, branchName: branchName(db, customer.branchId), contacts: db.contacts.filter((c) => c.customerId === id),
    projects: db.projects.filter((p) => p.customerId === id && inScope(ctx.user.scope, projectTarget(db, p.id))).map((p) => ({ ...p, status: projectStatus(p, ctx.now) })).sort((a, b) => b.startDate.localeCompare(a.startDate)),
    sites: sitesInScope(db, ctx.user.scope).filter((s) => s.customerId === id), surveys: can(ctx.user, "survey.read") ? surveysOf(db, id) : null,
    activity: auditFor(db, "customer", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { write: writable(ctx, customer) },
  };
}

function duplicateTaxCode(db: Db, taxCode: string, exceptId?: ID): string | null {
  const other = db.customers.find((c) => c.taxCode === taxCode && c.id !== exceptId);
  return other ? `Mã số thuế đã có ở ${other.code}` : null;
}

export function createCustomer(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "customer.write");
  const parsed = customerCreateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  if (!branchOptions(ctx).some((b) => b.value === parsed.data.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh trong phạm vi của bạn" } };
  const duplicate = duplicateTaxCode(db, parsed.data.taxCode);
  if (duplicate) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { taxCode: duplicate } };
  const c: Customer = { id: nextId("c"), code: `KH${pad2(db.customers.length + 1)}`, ...parsed.data, status: "active" };
  db.customers.push(c);
  recordAudit(db, { userId: ctx.user.id, action: "customer.create", entityType: "customer", entityId: c.id, summary: `Tạo khách hàng ${c.code} – ${c.name}`, before: null, after: c });
  return { ok: true, data: { id: c.id, code: c.code } };
}

export function updateCustomerLegal(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "customer.write");
  const c = findCustomer(ctx, id);
  const parsed = customerLegalSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const duplicate = duplicateTaxCode(ctx.db, parsed.data.taxCode, id);
  if (duplicate) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { taxCode: duplicate } };
  if (parsed.data.status === "inactive" && ctx.db.projects.some((p) => p.customerId === id && p.status !== "ended")) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { status: "Còn dự án đang chạy, kết thúc dự án trước" } };
  const before = { name: c.name, taxCode: c.taxCode, address: c.address, status: c.status };
  Object.assign(c, parsed.data);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "customer.update", entityType: "customer", entityId: id, summary: "Sửa thông tin pháp lý", before, after: parsed.data });
  return { ok: true, data: undefined };
}

export function addContact(ctx: Ctx, customerId: ID, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  const parsed = customerContactSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  if (ctx.db.contacts.some((c) => c.customerId === customerId && c.email.toLowerCase() === parsed.data.email.toLowerCase())) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { email: "Email này đã có trong danh sách" } };
  const contact: CustomerContact = { id: nextId("cc"), customerId, ...parsed.data };
  ctx.db.contacts.push(contact);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contact.create", entityType: "customer", entityId: customerId, summary: `Thêm người liên hệ ${contact.fullName}`, before: null, after: contact });
  return { ok: true, data: { id: contact.id } };
}

export function toggleContactFlag(ctx: Ctx, customerId: ID, contactId: ID, flag: "receiveDailyReport" | "receiveSurvey"): ActionResult<{ value: boolean }> {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  const c = ctx.db.contacts.find((x) => x.id === contactId && x.customerId === customerId);
  if (!c) throw new NotFoundError("Không tìm thấy người liên hệ.");
  const before = { [flag]: c[flag] };
  c[flag] = !c[flag];
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contact.update", entityType: "customer", entityId: customerId, summary: `${c[flag] ? "Bật" : "Tắt"} ${flag === "receiveSurvey" ? "nhận khảo sát" : "nhận báo cáo ngày"} cho ${c.fullName}`, before, after: { [flag]: c[flag] } });
  return { ok: true, data: { value: c[flag] } };
}

export function createSite(ctx: Ctx, customerId: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  const parsed = siteCreateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!branchOptions(ctx).some((b) => b.value === parsed.data.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { branchId: "Chọn chi nhánh trong phạm vi của bạn" } };
  const site: Site = { id: nextId("s"), code: `S${pad2(ctx.db.sites.length + 1)}`, customerId, ...parsed.data, status: "active" };
  ctx.db.sites.push(site);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "site.create", entityType: "customer", entityId: customerId, summary: `Thêm mục tiêu ${site.code} – ${site.name}`, before: null, after: site });
  return { ok: true, data: { id: site.id, code: site.code } };
}
```

Chạy lại → PASS (6 test).

- [ ] **Step 2: Data dự án (test trước) và dữ liệu thêm cho trang mục tiêu**

`tests/unit/projects-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { createSite } from "@/lib/data/customers";
import { ForbiddenError } from "@/lib/data/errors";
import { createProject, endProject, freeSiteOptions, getProject, listProjects } from "@/lib/data/projects";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { ensureSlotsFor, getDb, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const mgr = () => ctxFor(IDS.users.managerHn);
const P1 = IDS.projects.p1;
const newSite = () => { const r = createSite(mgr(), "c-01", { name: "An Phú Plaza (demo)", address: "Tây Hồ, Hà Nội", branchId: IDS.branches.hn, lat: "21.06", lng: "105.82" }); if (!r.ok) throw new Error(r.error); return r.data.id; };
const values = (siteIds: string[], over = {}) => ({ name: "Bảo vệ An Phú 2027", serviceType: "Tòa nhà", startDate: "2027-01-01", endDate: "", siteIds, ...over });

describe("data/projects", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("danh sách và chi tiết theo phạm vi", () => {
    expect(listProjects(mgr()).map((p) => [p.code, p.sites, p.status])).toEqual([["DA01", 2, "active"], ["DA02", 1, "active"]]);
    expect(getProject(mgr(), P1)).toMatchObject({ customer: { code: "KH01" }, can: { write: true }, sites: [{ code: "S01", toDate: null }, { code: "S02" }] });
    expect(() => getProject(mgr(), IDS.projects.p3)).toThrow(ForbiddenError);
    expect(getProject(ctxFor(IDS.users.commanderS1), P1).sites.map((s) => s.code)).toEqual(["S01"]);
  });
  it("tạo dự án: chỉ nhận mục tiêu của khách hàng và chưa thuộc dự án nào; ngày bắt đầu sau hôm nay là sắp triển khai", () => {
    expect(freeSiteOptions(mgr(), "c-01")).toEqual([]);
    expect(createProject(mgr(), "c-01", values([IDS.sites.s1]))).toMatchObject({ ok: false, fieldErrors: { siteIds: "An Phú Tower (demo) đang thuộc dự án khác" } });
    const siteId = newSite();
    expect(freeSiteOptions(mgr(), "c-01").map((o) => o.value)).toEqual([siteId]);
    expect(createProject(mgr(), "c-02", values([siteId]))).toMatchObject({ ok: false, fieldErrors: { siteIds: "Có mục tiêu không thuộc khách hàng này" } });
    const r = createProject(mgr(), "c-01", values([siteId]));
    expect(r).toMatchObject({ ok: true, data: { code: "DA04" } });
    expect(getDb().projects.at(-1)).toMatchObject({ status: "planned", endDate: null, branchId: IDS.branches.hn });
    expect(freeSiteOptions(mgr(), "c-01")).toEqual([]);
    setNow("2027-01-01T08:00:00+07:00");
    expect(listProjects(mgr()).find((p) => p.code === "DA04")!.status).toBe("active");
  });
  it("kết thúc dự án: đóng mục tiêu, dừng lịch tuần tra từ mai, ô hôm nay giữ nguyên; không kết thúc hai lần", () => {
    ensureSlotsFor("2026-12-10"); ensureSlotsFor("2026-12-11");
    const today = getDb().slots.filter((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-10").length;
    expect(() => endProject(ctxFor(IDS.users.commanderS1), P1)).toThrow(ForbiddenError);
    expect(endProject(mgr(), P1).ok).toBe(true);
    const db = getDb();
    expect(db.projects.find((p) => p.id === P1)).toMatchObject({ status: "ended", endDate: "2026-12-10" });
    expect(db.projectSites.filter((p) => p.projectId === P1).every((p) => p.toDate === "2026-12-10")).toBe(true);
    expect(db.slots.filter((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-11")).toHaveLength(0);
    expect(db.slots.filter((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-10")).toHaveLength(today);
    ensureSlotsFor("2026-12-12");
    expect(db.slots.some((s) => s.siteId === IDS.sites.s1 && s.slotDate === "2026-12-12")).toBe(false);
    expect(endProject(mgr(), P1)).toEqual({ ok: false, error: "Dự án đã kết thúc trước đó." });
    expect(freeSiteOptions(mgr(), "c-01")).toHaveLength(2);
  });
});
```

Chạy → FAIL. Viết:

`src/lib/data/projects.ts`:

```ts
import { projectCreateSchema } from "@/lib/domain/customer-schema";
import { can, inScope } from "@/lib/domain/permissions";
import { toVnDate } from "@/lib/domain/time";
import type { AuditEntry, Customer, ID, ISODate, Project } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { findCustomer, projectStatus } from "./customers";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { projectTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface ProjectRow { id: ID; code: string; name: string; customerId: ID; customerName: string; serviceType: string; startDate: ISODate; endDate: ISODate | null; status: Project["status"]; sites: number }
export interface ProjectDetail {
  project: Project; customer: Customer; branchName: string; sites: { id: ID; code: string; name: string; address: string; commanderName: string | null; fromDate: ISODate; toDate: ISODate | null }[];
  activity: AuditEntry[]; userNames: Record<ID, string>; can: { write: boolean };
}

const busy = (db: Db, siteId: ID) => db.projectSites.some((p) => p.siteId === siteId && p.toDate === null);

function findProject(ctx: Ctx, id: ID): Project {
  const p = ctx.db.projects.find((x) => x.id === id);
  if (!p) throw new NotFoundError("Không tìm thấy dự án.");
  if (!inScope(ctx.user.scope, projectTarget(ctx.db, id))) throw new ForbiddenError();
  return p;
}

export function listProjects(ctx: Ctx): ProjectRow[] {
  requirePerm(ctx, "site.read");
  const { db } = ctx;
  const visible = new Set(sitesInScope(db, ctx.scope).map((s) => s.id));
  return db.projects.filter((p) => inScope(ctx.scope, projectTarget(db, p.id))).map((p) => ({
    id: p.id, code: p.code, name: p.name, customerId: p.customerId, customerName: db.customers.find((c) => c.id === p.customerId)?.name ?? "", serviceType: p.serviceType, startDate: p.startDate, endDate: p.endDate, status: projectStatus(p, ctx.now),
    sites: db.projectSites.filter((x) => x.projectId === p.id && visible.has(x.siteId)).length,
  }));
}

export function getProject(ctx: Ctx, id: ID): ProjectDetail {
  requirePerm(ctx, "site.read");
  const project = findProject(ctx, id);
  const { db } = ctx;
  const visible = new Map(sitesInScope(db, ctx.user.scope).map((s) => [s.id, s]));
  return {
    project: { ...project, status: projectStatus(project, ctx.now) }, customer: db.customers.find((c) => c.id === project.customerId)!, branchName: db.branches.find((b) => b.id === project.branchId)?.name ?? "",
    sites: db.projectSites.filter((x) => x.projectId === id && visible.has(x.siteId)).map((x) => {
      const s = visible.get(x.siteId)!;
      const commander = db.assignments.find((a) => a.siteId === s.id && a.endDate === null && a.assignmentRole === "commander");
      return { id: s.id, code: s.code, name: s.name, address: s.address, commanderName: db.employees.find((e) => e.id === commander?.employeeId)?.fullName ?? null, fromDate: x.fromDate, toDate: x.toDate };
    }),
    activity: auditFor(db, "project", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])), can: { write: can(ctx.user, "customer.write") },
  };
}

/** Mục tiêu của khách hàng chưa thuộc dự án nào đang hiệu lực */
export function freeSiteOptions(ctx: Ctx, customerId: ID): { value: ID; label: string }[] {
  requirePerm(ctx, "customer.write");
  findCustomer(ctx, customerId);
  return sitesInScope(ctx.db, ctx.user.scope).filter((s) => s.customerId === customerId && !busy(ctx.db, s.id)).map((s) => ({ value: s.id, label: `${s.code} · ${s.name}` }));
}

export function createProject(ctx: Ctx, customerId: ID, raw: unknown): ActionResult<{ id: ID; code: string }> {
  requirePerm(ctx, "customer.write");
  const customer = findCustomer(ctx, customerId);
  const parsed = projectCreateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const { siteIds, ...v } = parsed.data;
  const sites = [...new Set(siteIds)].map((id) => sitesInScope(db, ctx.user.scope).find((s) => s.id === id && s.customerId === customerId));
  if (sites.some((s) => !s)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { siteIds: "Có mục tiêu không thuộc khách hàng này" } };
  const taken = sites.find((s) => busy(db, s!.id));
  if (taken) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { siteIds: `${taken.name} đang thuộc dự án khác` } };
  if (customer.status === "inactive") return { ok: false, error: "Khách hàng đã ngừng hợp tác." };
  const p: Project = { id: nextId("p"), code: `DA${String(db.projects.length + 1).padStart(2, "0")}`, customerId, branchId: customer.branchId, ...v, status: v.startDate > toVnDate(ctx.now) ? "planned" : "active" };
  db.projects.push(p);
  for (const s of sites) db.projectSites.push({ projectId: p.id, siteId: s!.id, fromDate: v.startDate, toDate: null });
  recordAudit(db, { userId: ctx.user.id, action: "project.create", entityType: "project", entityId: p.id, summary: `Tạo dự án ${p.code} – ${p.name}`, before: null, after: { ...p, siteIds } });
  return { ok: true, data: { id: p.id, code: p.code } };
}

/** Kết thúc hôm nay: đóng mục tiêu của dự án và dừng lịch tuần tra từ ngày mai. Ô đã sinh tới hết hôm nay giữ làm bằng chứng. */
export function endProject(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "customer.write");
  const p = findProject(ctx, id);
  if (p.status === "ended") return { ok: false, error: "Dự án đã kết thúc trước đó." };
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const before = { status: p.status, endDate: p.endDate };
  Object.assign(p, { status: "ended", endDate: today });
  for (const s of db.projectSites) if (s.projectId === id && s.toDate === null) s.toDate = today;
  for (const s of db.schedules) if (s.projectId === id && (s.effectiveTo === null || s.effectiveTo > today)) s.effectiveTo = today;
  db.slots = db.slots.filter((s) => s.projectId !== id || s.slotDate <= today);
  recordAudit(db, { userId: ctx.user.id, action: "project.end", entityType: "project", entityId: id, summary: `Kết thúc dự án ${p.code}`, before, after: { status: "ended", endDate: today } });
  return { ok: true, data: undefined };
}
```

`src/lib/data/sites.ts`:

```diff
@@ -6,3 +6,3 @@
 import type {
-  AuditEntry, Branch, ChecklistTemplate, Customer, CustomerContact, DailyReport, ID, ISODate, PatrolPoint, PatrolSchedule, Project, Site,
+  AuditEntry, Branch, ChecklistTemplate, Customer, CustomerContact, DailyReport, ID, Incident, ISODate, PatrolPoint, PatrolSchedule, Project, Site, WeeklyReport,
 } from "@/lib/domain/types";
@@ -22,3 +22,3 @@
   staff: { employeeId: ID; name: string; code: string; role: "Bảo vệ" | "Chỉ huy"; since: ISODate }[];
-  reports: DailyReport[]; compliance7d: number | null; coverage7d: Coverage; activity: AuditEntry[]; userNames: Record<ID, string>; can: { configure: boolean };
+  reports: DailyReport[]; weeklyReports: WeeklyReport[] | null; incidents: Incident[] | null; compliance7d: number | null; coverage7d: Coverage; activity: AuditEntry[]; userNames: Record<ID, string>; can: { configure: boolean };
 }
@@ -71,2 +71,4 @@
     reports: db.dailyReports.filter((r) => r.siteId === id).sort((a, b) => b.reportDate.localeCompare(a.reportDate)),
+    weeklyReports: can(ctx.user, "weekly_report.read") ? db.weeklyReports.filter((r) => r.siteId === id && r.status !== "draft").sort((a, b) => b.weekStart.localeCompare(a.weekStart)) : null,
+    incidents: can(ctx.user, "incident.read") ? db.incidents.filter((i) => i.siteId === id).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)) : null,
     compliance7d: c7.pct, coverage7d: c7.coverage, activity: auditFor(db, "site", id),
```

Chạy `corepack pnpm test tests/unit/projects-data.test.ts tests/unit/sites-data.test.ts` → PASS.

- [ ] **Step 3: Màn khách hàng**

`src/app/(admin)/khach-hang/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { addContact, createCustomer, createSite, toggleContactFlag, updateCustomerLegal } from "@/lib/data/customers";
import type { ActionResult } from "@/lib/data/errors";
import { createProject, endProject } from "@/lib/data/projects";
import type { Ctx } from "@/lib/data/types";

type Values = Record<string, unknown>;
async function run<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const res = await withCtx(fn);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createCustomerAction(v: Values) { return run((ctx) => createCustomer(ctx, v)); }
export async function updateCustomerLegalAction(id: string, v: Values) { return run((ctx) => updateCustomerLegal(ctx, id, v)); }
export async function addContactAction(id: string, v: Values) { return run((ctx) => addContact(ctx, id, v)); }
export async function toggleContactFlagAction(id: string, contactId: string, flag: "receiveDailyReport" | "receiveSurvey") { return run((ctx) => toggleContactFlag(ctx, id, contactId, flag)); }
export async function createSiteAction(id: string, v: Values) { return run((ctx) => createSite(ctx, id, v)); }
export async function createProjectAction(id: string, v: Values) { return run((ctx) => createProject(ctx, id, v)); }
export async function endProjectAction(id: string) { return run((ctx) => endProject(ctx, id)); }
```

`src/app/(admin)/khach-hang/customer-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { CUSTOMER_STATUS_META, PASS_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { CustomerRow } from "@/lib/data/customers";

const columns: ColumnDef<CustomerRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "name", header: "Khách hàng", meta: { label: "Khách hàng" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/khach-hang/${r.id}`}>{r.name}</Link> },
  { accessorKey: "taxCode", header: "Mã số thuế", meta: { label: "Mã số thuế" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.taxCode}</span> },
  { accessorKey: "branchId", header: "Chi nhánh phụ trách", meta: { label: "Chi nhánh phụ trách" }, cell: ({ row }) => row.original.branchName },
  { accessorKey: "activeProjects", header: "Dự án đang chạy", meta: { label: "Dự án đang chạy", numeric: true } },
  { accessorKey: "sites", header: "Mục tiêu", meta: { label: "Mục tiêu", numeric: true } },
  { id: "lastSurvey", accessorFn: (r) => (r.lastSurvey ? (r.lastSurvey.pass ? "pass" : "fail") : ""), header: "Khảo sát gần nhất", meta: { label: "Khảo sát gần nhất" }, cell: ({ row: { original: r } }) => (r.lastSurvey ? <StatusChip {...PASS_META[r.lastSurvey.pass ? "pass" : "fail"]} /> : "—") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...CUSTOMER_STATUS_META[row.original.status]} /> },
];

export function CustomerTable({ rows }: { rows: CustomerRow[] }) {
  const branches = [...new Map(rows.map((r) => [r.branchId, { value: r.branchId, label: r.branchName }])).values()];
  return <DataTable<CustomerRow> tableId="khach-hang" label="Danh sách khách hàng" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.code} ${r.name} ${r.taxCode}`} searchPlaceholder="Tìm khách hàng, mã số thuế"
    facets={[{ columnId: "branchId", title: "Chi nhánh", options: branches }, { columnId: "status", title: "Trạng thái", options: Object.entries(CUSTOMER_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
```

`src/app/(admin)/khach-hang/page.tsx`:

```tsx
import { FormDialog } from "@/components/patterns/form-dialog";
import { PageHeader } from "@/components/patterns/page-header";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { branchOptions, listCustomers } from "@/lib/data/customers";
import { can } from "@/lib/domain/permissions";
import { createCustomerAction } from "./actions";
import { CustomerTable } from "./customer-table";

export const metadata = { title: "Khách hàng" };

export default async function CustomersPage() {
  const ctx = await getCtx("site.read");
  const branches = branchOptions(ctx);
  return (
    <>
      <PageHeader title="Khách hàng" description="Khách hàng có chi nhánh phụ trách hoặc mục tiêu trong phạm vi đang xem." actions={can(ctx.user, "customer.write") ? (
        <FormDialog title="Thêm khách hàng" trigger={<Button>Thêm khách hàng</Button>}>
          <SchemaForm schemaKey="customerCreate" submitLabel="Thêm khách hàng" successMessage="Đã thêm khách hàng" defaults={{ name: "", taxCode: "", address: "", branchId: branches.length === 1 ? branches[0]!.value : "" }} action={createCustomerAction}
            fields={[{ name: "name", label: "Tên khách hàng", type: "text", required: true, span: 6 }, { name: "taxCode", label: "Mã số thuế", type: "text", required: true }, { name: "branchId", label: "Chi nhánh phụ trách", type: "select", required: true, options: branches }, { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 }]} />
        </FormDialog>
      ) : undefined} />
      <CustomerTable rows={listCustomers(ctx)} />
    </>
  );
}
```

`src/app/(admin)/khach-hang/contact-flag.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleContactFlagAction } from "./actions";

/** Cờ nhận của người liên hệ: bấm là lưu ngay */
export function ContactFlag({ customerId, contactId, flag, checked, label, disabled }: { customerId: string; contactId: string; flag: "receiveDailyReport" | "receiveSurvey"; checked: boolean; label: string; disabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (disabled) return <>{checked ? "Có" : "Không"}</>;
  return <input type="checkbox" className="size-5 accent-primary" aria-label={label} checked={checked} disabled={pending} onChange={() => start(async () => {
    const res = await toggleContactFlagAction(customerId, contactId, flag);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(`${res.data.value ? "Đã bật" : "Đã tắt"}: ${label}`);
    router.refresh();
  })} />;
}
```

`src/app/(admin)/khach-hang/project-form.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, blockOnDateErrors, DateErrorContext, RenderFields, useDateErrorGate, type FieldSpec } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { projectCreateSchema } from "@/lib/domain/customer-schema";
import { createProjectAction, endProjectAction } from "./actions";

const FIELDS: FieldSpec[] = [
  { name: "name", label: "Tên dự án", type: "text", required: true, span: 6 }, { name: "serviceType", label: "Loại dịch vụ", type: "text", required: true, hint: "Ví dụ: Tòa nhà, Siêu thị", span: 6 },
  { name: "startDate", label: "Ngày bắt đầu", type: "date", required: true }, { name: "endDate", label: "Ngày kết thúc dự kiến", type: "date", hint: "Bỏ trống nếu không thời hạn" },
];

function ProjectForm({ customerId, sites, today }: { customerId: string; sites: { value: string; label: string }[]; today: string }) {
  const router = useRouter();
  const { close } = useFormHost();
  const dates = useDateErrorGate();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({ resolver: zodResolver(projectCreateSchema as never) as unknown as Resolver<FieldValues>, defaultValues: { name: "", serviceType: "", startDate: today, endDate: "", siteIds: [] } });
  const error = form.formState.errors.siteIds?.message as string | undefined;
  const save = form.handleSubmit(() => start(async () => {
    const res = await createProjectAction(customerId, form.getValues());
    if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors); else toast.error(res.error); return; }
    toast.success(`Đã tạo dự án ${res.data.code}`);
    close();
    router.push(`/muc-tieu/du-an/${res.data.id}`);
  }));
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => { if (blockOnDateErrors(form, dates.errors, ["startDate", "endDate"])) { e.preventDefault(); return; } void save(e); }}>
      <DateErrorContext.Provider value={dates.report}><RenderFields fields={FIELDS} form={form} /></DateErrorContext.Provider>
      <fieldset className="space-y-2" aria-describedby={error ? "siteIds-loi" : undefined}>
        <legend className="text-sm font-medium">Mục tiêu thuộc dự án</legend>
        {sites.map((s) => <label key={s.value} className="flex min-h-10 items-center gap-3 rounded-md border px-3 text-sm"><input type="checkbox" value={s.value} className="size-4 accent-primary" {...form.register("siteIds")} />{s.label}</label>)}
        {error && <p id="siteIds-loi" role="alert" className="text-[13px] text-destructive">{error}</p>}
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Tạo dự án</Button></div>
    </form>
  );
}

export function ProjectDialog(props: { customerId: string; sites: { value: string; label: string }[]; today: string }) {
  return <FormDialog size="sheet" title="Tạo dự án" trigger={<Button size="sm" variant="outline">Tạo dự án</Button>}>
    {props.sites.length === 0 ? <p className="text-sm">Mọi mục tiêu của khách hàng đang thuộc dự án khác. Thêm mục tiêu mới ở tab Mục tiêu trước.</p> : <ProjectForm {...props} />}
  </FormDialog>;
}

export function EndProjectButton({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  return <ConfirmDialog destructive title="Kết thúc dự án?" description={`${name} kết thúc hôm nay. Lịch tuần tra của các mục tiêu dừng từ ngày mai. Không mở lại được.`} confirmLabel="Kết thúc dự án" trigger={<Button variant="outline">Kết thúc dự án</Button>}
    onConfirm={async () => { const res = await endProjectAction(id); if (res.ok) { toast.success("Đã kết thúc dự án"); router.refresh(); } else toast.error(res.error); }} />;
}
```

`src/app/(admin)/khach-hang/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { CUSTOMER_STATUS_META, PASS_META, PROJECT_STATUS_META } from "@/components/patterns/business-status";
import { EmptyState } from "@/components/patterns/empty-state";
import { FormDialog } from "@/components/patterns/form-dialog";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { branchOptions, getCustomer } from "@/lib/data/customers";
import { guardPage } from "@/lib/data/page-guard";
import { freeSiteOptions } from "@/lib/data/projects";
import { formatDate } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import { addContactAction, createSiteAction, updateCustomerLegalAction } from "../actions";
import { ContactFlag } from "../contact-flag";
import { ProjectDialog } from "../project-form";

export const metadata = { title: "Chi tiết khách hàng" };

const YES_NO = [{ value: "co", label: "Có" }, { value: "khong", label: "Không" }];
const link = "font-medium text-accent-foreground hover:underline";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("site.read");
  const d = guardPage(() => getCustomer(ctx, decodeURIComponent(id)));
  const { customer: c } = d;
  const last = d.surveys?.find((s) => s.pass !== null);
  const branches = branchOptions(ctx);
  const header = <RecordHeader title={c.name} subtitle={<><span className="font-mono">{c.code}</span> · {d.branchName}</>} chips={<StatusChip {...CUSTOMER_STATUS_META[c.status]} />}
    stats={[
      { id: "du-an", label: "Dự án đang chạy", value: String(d.projects.filter((p) => p.status === "active").length) }, { id: "muc-tieu", label: "Mục tiêu", value: String(d.sites.length) }, { id: "lien-he", label: "Người liên hệ", value: String(d.contacts.length) },
      ...(d.surveys ? [{ id: "khao-sat", label: "Khảo sát gần nhất", value: last ? `${last.pass ? "Đạt" : "Không đạt"} (${last.periodLabel})` : "Chưa có phản hồi" }] : []),
    ]} />;
  const overview = (<>
    <SectionCard id="phap-ly" title="Thông tin pháp lý" action={d.can.write ? (
      <FormDialog title="Sửa thông tin pháp lý" trigger={<Button size="sm" variant="outline">Sửa</Button>}>
        <SchemaForm schemaKey="customerLegal" submitLabel="Lưu" successMessage="Đã lưu thông tin khách hàng" defaults={{ name: c.name, taxCode: c.taxCode, address: c.address, status: c.status }} action={updateCustomerLegalAction.bind(null, c.id)}
          fields={[{ name: "name", label: "Tên khách hàng", type: "text", required: true, span: 6 }, { name: "taxCode", label: "Mã số thuế", type: "text", required: true }, { name: "status", label: "Trạng thái", type: "select", required: true, options: Object.entries(CUSTOMER_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }, { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 }]} />
      </FormDialog>
    ) : undefined}><DefinitionList items={[{ label: "Tên", value: c.name }, { label: "Mã số thuế", value: c.taxCode, mono: true }, { label: "Địa chỉ", value: c.address }]} /></SectionCard>
    <SectionCard id="phu-trach" title="Phụ trách"><DefinitionList items={[{ label: "Chi nhánh", value: d.branchName }]} /></SectionCard>
  </>);
  const contacts = (
    <SectionCard id="nguoi-lien-he" title="Người liên hệ" action={d.can.write ? (
      <FormDialog title="Thêm người liên hệ" trigger={<Button size="sm" variant="outline">Thêm người liên hệ</Button>}>
        <SchemaForm schemaKey="customerContact" submitLabel="Thêm" successMessage="Đã thêm người liên hệ" defaults={{ fullName: "", jobTitle: "", email: "", phone: "", receiveDailyReport: "khong", receiveSurvey: "khong" }} action={addContactAction.bind(null, c.id)}
          fields={[{ name: "fullName", label: "Họ tên", type: "text", required: true }, { name: "jobTitle", label: "Chức vụ", type: "text", required: true }, { name: "email", label: "Email", type: "email", required: true }, { name: "phone", label: "Điện thoại", type: "tel", required: true },
            { name: "receiveDailyReport", label: "Nhận báo cáo ngày", type: "select", required: true, options: YES_NO }, { name: "receiveSurvey", label: "Nhận khảo sát", type: "select", required: true, options: YES_NO }]} />
      </FormDialog>
    ) : undefined}>
      <SimpleTable caption="Người liên hệ" columns={["Họ tên", "Chức vụ", "Điện thoại", "Email", "Nhận báo cáo ngày", "Nhận khảo sát"]} empty="Chưa có người liên hệ." rows={d.contacts.map((x) => ({ key: x.id, cells: [
        x.fullName, x.jobTitle, x.phone, x.email,
        <ContactFlag key="r" customerId={c.id} contactId={x.id} flag="receiveDailyReport" checked={x.receiveDailyReport} label={`${x.fullName} nhận báo cáo ngày`} disabled={!d.can.write} />,
        <ContactFlag key="s" customerId={c.id} contactId={x.id} flag="receiveSurvey" checked={x.receiveSurvey} label={`${x.fullName} nhận khảo sát`} disabled={!d.can.write} />,
      ] }))} />
    </SectionCard>
  );
  const projects = (
    <SectionCard id="du-an" title="Dự án" action={d.can.write ? <ProjectDialog customerId={c.id} sites={freeSiteOptions(ctx, c.id)} today={toVnDate(ctx.now)} /> : undefined}>
      <SimpleTable caption="Dự án của khách hàng" columns={["Mã", "Dự án", "Loại dịch vụ", "Thời gian", "Trạng thái"]} empty="Chưa có dự án." rows={d.projects.map((p) => ({ key: p.id, cells: [
        <span key="m" className="font-mono text-xs">{p.code}</span>, <Link key="t" className={link} href={`/muc-tieu/du-an/${p.id}`}>{p.name}</Link>, p.serviceType, `${formatDate(p.startDate)} – ${p.endDate ? formatDate(p.endDate) : "không thời hạn"}`, <StatusChip key="s" {...PROJECT_STATUS_META[p.status]} />,
      ] }))} />
    </SectionCard>
  );
  const sites = (
    <SectionCard id="muc-tieu" title="Mục tiêu" action={d.can.write ? (
      <FormDialog title="Thêm mục tiêu" trigger={<Button size="sm" variant="outline">Thêm mục tiêu</Button>}>
        <SchemaForm schemaKey="siteCreate" submitLabel="Thêm mục tiêu" successMessage="Đã thêm mục tiêu" defaults={{ name: "", address: "", branchId: branches.length === 1 ? branches[0]!.value : "", lat: "", lng: "" }} action={createSiteAction.bind(null, c.id)}
          fields={[{ name: "name", label: "Tên mục tiêu", type: "text", required: true, span: 6 }, { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 }, { name: "branchId", label: "Chi nhánh quản lý", type: "select", required: true, options: branches, span: 6 },
            { name: "lat", label: "Vĩ độ", type: "text", required: true, hint: "Ví dụ 21.03" }, { name: "lng", label: "Kinh độ", type: "text", required: true, hint: "Ví dụ 105.79" }]} />
      </FormDialog>
    ) : undefined}>
      <SimpleTable caption="Mục tiêu của khách hàng" columns={["Mã", "Mục tiêu", "Địa chỉ"]} empty="Chưa có mục tiêu." rows={d.sites.map((s) => ({ key: s.id, cells: [<span key="m" className="font-mono text-xs">{s.code}</span>, <Link key="t" className={link} href={`/muc-tieu/${s.id}`}>{s.name}</Link>, s.address] }))} />
    </SectionCard>
  );
  const contracts = <EmptyState title="Hợp đồng dịch vụ sắp triển khai" description="Thời hạn từng dịch vụ hiện xem ở tab Dự án." />;
  const surveys = (
    <SectionCard id="khao-sat" title="Khảo sát và phản hồi">
      <SimpleTable caption="Khảo sát của khách hàng" columns={["Kỳ", "Dự án", "Người nhận", "Gửi ngày", "Kết quả", "Ý kiến chung"]} empty="Chưa gửi khảo sát nào." rows={(d.surveys ?? []).map((s) => ({ key: s.invitationId, cells: [
        s.responseId ? <Link key="k" className={link} href={`/khao-sat/phan-hoi/${s.responseId}`}>{s.periodLabel}</Link> : s.periodLabel, s.projectName, s.contactName, formatDate(s.sentAt), s.pass === null ? "Chưa trả lời" : <StatusChip key="p" {...PASS_META[s.pass ? "pass" : "fail"]} />, <span key="y" className="block min-w-[16rem] whitespace-normal">{s.comment || "—"}</span>,
      ] }))} />
    </SectionCard>
  );
  return <RecordLayout header={header} activity={d.activity} users={d.userNames} tabs={[
    { value: "tong-quan", label: "Tổng quan", content: overview }, { value: "lien-he", label: "Người liên hệ", content: contacts }, { value: "du-an", label: "Dự án", content: projects }, { value: "muc-tieu", label: "Mục tiêu", content: sites }, { value: "hop-dong", label: "Hợp đồng dịch vụ", content: contracts },
    ...(d.surveys ? [{ value: "khao-sat", label: "Khảo sát & phản hồi", content: surveys }] : []),
  ]} />;
}
```

- [ ] **Step 4: Màn dự án và trang mục tiêu**

`src/app/(admin)/muc-tieu/site-tabs.tsx`:

```tsx
import { LinkTabs } from "@/components/patterns/link-tabs";

export function SiteTabs({ active }: { active: "muc-tieu" | "du-an" }) {
  return <LinkTabs label="Dự án và mục tiêu" tabs={[{ href: "/muc-tieu", label: "Mục tiêu", active: active === "muc-tieu" }, { href: "/muc-tieu/du-an", label: "Dự án", active: active === "du-an" }]} />;
}
```

`src/app/(admin)/muc-tieu/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listSiteRows } from "@/lib/data/sites";
import { SiteTable } from "./site-table";
import { SiteTabs } from "./site-tabs";

export const metadata = { title: "Dự án & mục tiêu" };

export default async function SitesPage() {
  const ctx = await getCtx("site.read");
  return (<><PageHeader title="Dự án & mục tiêu" description="Mục tiêu bảo vệ trong phạm vi đang chọn." /><SiteTabs active="muc-tieu" /><SiteTable rows={listSiteRows(ctx)} /></>);
}
```

`src/app/(admin)/muc-tieu/du-an/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listProjects } from "@/lib/data/projects";
import { SiteTabs } from "../site-tabs";
import { ProjectTable } from "./project-table";

export const metadata = { title: "Dự án" };

export default async function ProjectsPage() {
  const ctx = await getCtx("site.read");
  return (<><PageHeader title="Dự án & mục tiêu" description="Tạo dự án mới từ hồ sơ khách hàng." /><SiteTabs active="du-an" /><ProjectTable rows={listProjects(ctx)} /></>);
}
```

`src/app/(admin)/muc-tieu/du-an/project-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { PROJECT_STATUS_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ProjectRow } from "@/lib/data/projects";
import { formatDate } from "@/lib/domain/format";

const columns: ColumnDef<ProjectRow, unknown>[] = [
  { accessorKey: "code", header: "Mã", meta: { label: "Mã" }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
  { accessorKey: "name", header: "Dự án", meta: { label: "Dự án" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/muc-tieu/du-an/${r.id}`}>{r.name}</Link> },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" }, cell: ({ row: { original: r } }) => <Link className="hover:underline" href={`/khach-hang/${r.customerId}`}>{r.customerName}</Link> },
  { accessorKey: "serviceType", header: "Loại dịch vụ", meta: { label: "Loại dịch vụ" } },
  { accessorKey: "sites", header: "Mục tiêu", meta: { label: "Mục tiêu", numeric: true } },
  { accessorKey: "startDate", header: "Bắt đầu", meta: { label: "Bắt đầu" }, cell: ({ row }) => formatDate(row.original.startDate) },
  { accessorKey: "endDate", header: "Kết thúc", meta: { label: "Kết thúc" }, cell: ({ row }) => (row.original.endDate ? formatDate(row.original.endDate) : "Không thời hạn") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...PROJECT_STATUS_META[row.original.status]} /> },
];

export function ProjectTable({ rows }: { rows: ProjectRow[] }) {
  return <DataTable<ProjectRow> tableId="du-an" label="Danh sách dự án" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.code} ${r.name} ${r.customerName}`} searchPlaceholder="Tìm dự án, khách hàng"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(PROJECT_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
```

`src/app/(admin)/muc-tieu/du-an/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { PROJECT_STATUS_META } from "@/components/patterns/business-status";
import { EmptyState } from "@/components/patterns/empty-state";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getProject } from "@/lib/data/projects";
import { formatDate } from "@/lib/domain/format";
import { EndProjectButton } from "../../../khach-hang/project-form";

export const metadata = { title: "Chi tiết dự án" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("site.read");
  const d = guardPage(() => getProject(ctx, decodeURIComponent(id)));
  const p = d.project;
  const customer = <Link className="text-accent-foreground underline" href={`/khach-hang/${d.customer.id}`}>{d.customer.name}</Link>;
  const header = <RecordHeader title={p.name} subtitle={<><span className="font-mono">{p.code}</span> · {customer}</>} chips={<StatusChip {...PROJECT_STATUS_META[p.status]} />} actions={d.can.write && p.status !== "ended" ? <EndProjectButton id={p.id} name={p.name} /> : undefined} />;
  const content = (<>
    <SectionCard id="thong-tin" title="Thông tin dự án"><DefinitionList items={[{ label: "Khách hàng", value: customer }, { label: "Loại dịch vụ", value: p.serviceType }, { label: "Chi nhánh quản lý", value: d.branchName }, { label: "Bắt đầu", value: formatDate(p.startDate) }, { label: "Kết thúc", value: p.endDate ? formatDate(p.endDate) : "Không thời hạn" }]} /></SectionCard>
    <SectionCard id="muc-tieu" title="Mục tiêu thuộc dự án"><SimpleTable caption="Mục tiêu thuộc dự án" columns={["Mã", "Mục tiêu", "Địa chỉ", "Chỉ huy", "Từ ngày", "Đến ngày"]} empty="Dự án chưa có mục tiêu." rows={d.sites.map((s) => ({ key: s.id, cells: [
      <span key="m" className="font-mono text-xs">{s.code}</span>, <Link key="t" className="font-medium text-accent-foreground hover:underline" href={`/muc-tieu/${s.id}`}>{s.name}</Link>, s.address, s.commanderName ?? "Chưa có", formatDate(s.fromDate), s.toDate ? formatDate(s.toDate) : "Đang áp dụng",
    ] }))} /></SectionCard>
  </>);
  return <RecordLayout header={header} tabs={[
    { value: "tong-quan", label: "Tổng quan", content },
    { value: "dinh-bien", label: "Định biên", content: <EmptyState title="Định biên sắp triển khai" description="Định biên thuộc module Ca và công." /> },
  ]} activity={d.activity} users={d.userNames} />;
}
```

`src/app/(admin)/muc-tieu/[id]/page.tsx`:

```diff
@@ -3,2 +3,3 @@
 import { Button } from "@/components/ui/button";
+import { INCIDENT_STATUS_META, SEVERITY_META, WEEKLY_STATE_META } from "@/components/patterns/business-status";
 import { FormDialog } from "@/components/patterns/form-dialog";
@@ -8,2 +9,3 @@
 import { SimpleTable } from "@/components/patterns/simple-table";
+import { StatusChip } from "@/components/patterns/status-chip";
 import { getCtx } from "@/lib/data/context";
@@ -11,5 +13,6 @@
 import { getSiteDetail } from "@/lib/data/sites";
-import { formatDate } from "@/lib/domain/format";
+import { formatDate, formatDateTime } from "@/lib/domain/format";
 import { coverageNote } from "@/lib/domain/patrol";
 import { addDays, toVnDate } from "@/lib/domain/time";
+import { weekLabel } from "@/lib/domain/weekly-report";
 import { addPatrolPointAction } from "../actions";
@@ -75,3 +78,3 @@
     ) },
-    { value: "bao-cao", label: "Báo cáo", content: (
+    { value: "bao-cao", label: "Báo cáo", content: (<>
       <SectionCard id="bao-cao-ngay" title="Báo cáo ngày">
@@ -80,3 +83,11 @@
       </SectionCard>
-    ) },
+      {d.weeklyReports && <SectionCard id="bao-cao-tuan" title="Báo cáo tuần">
+        <SimpleTable caption="Báo cáo tuần" columns={["Tuần", "Trạng thái", ""]} empty="Chưa có báo cáo tuần."
+          rows={d.weeklyReports.map((r) => ({ key: r.id, cells: [weekLabel(r.weekStart), <StatusChip key="s" {...WEEKLY_STATE_META[r.status]} />, <Link key="l" className="underline" href={`/bao-cao-tuan/${r.id}`}>Mở báo cáo</Link>] }))} />
+      </SectionCard>}
+      {d.incidents && <SectionCard id="su-co" title="Sự cố">
+        <SimpleTable caption="Sự cố" columns={["Xảy ra lúc", "Mức độ", "Trạng thái", ""]} empty="Chưa ghi nhận sự cố."
+          rows={d.incidents.map((i) => ({ key: i.id, cells: [formatDateTime(i.occurredAt), <StatusChip key="m" {...SEVERITY_META[i.severity]} />, <StatusChip key="s" {...INCIDENT_STATUS_META[i.status]} />, <Link key="l" className="underline" href={`/su-co/${i.id}`}>Mở sự cố</Link>] }))} />
+      </SectionCard>}
+    </>) },
   ];
```

- [ ] **Step 5: E2E theo nghiệp vụ**

`tests/e2e/customers.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("quản lý thêm khách hàng → mục tiêu → người liên hệ → dự án; dữ liệu còn sau khi tải lại", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khach-hang");
  await page.getByRole("button", { name: "Thêm khách hàng" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên khách hàng").fill("Công ty Sao Mai (demo)");
  await dialog.getByLabel("Mã số thuế").fill("0100000001");
  await dialog.getByLabel("Địa chỉ").fill("Ba Đình, Hà Nội");
  await dialog.getByRole("button", { name: "Thêm khách hàng" }).click();
  await expect(dialog.getByText("Mã số thuế đã có ở KH01")).toBeVisible();
  await dialog.getByLabel("Mã số thuế").fill("0107654321");
  await dialog.getByRole("button", { name: "Thêm khách hàng" }).click();
  await page.getByRole("link", { name: "Công ty Sao Mai (demo)" }).click();

  await page.getByRole("tab", { name: "Dự án", exact: true }).click();
  await page.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(dialog).toContainText("Thêm mục tiêu mới ở tab Mục tiêu trước.");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Mục tiêu", exact: true }).click();
  await page.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await dialog.getByLabel("Tên mục tiêu").fill("Sao Mai Building (demo)");
  await dialog.getByLabel("Địa chỉ").fill("Ba Đình, Hà Nội");
  await dialog.getByLabel("Vĩ độ").fill("21.03");
  await dialog.getByLabel("Kinh độ").fill("105.83");
  await dialog.getByRole("button", { name: "Thêm mục tiêu" }).click();
  await expect(page.getByRole("row", { name: /Sao Mai Building/ })).toContainText("S06");

  await page.getByRole("tab", { name: "Người liên hệ" }).click();
  await page.getByRole("button", { name: "Thêm người liên hệ" }).click();
  await dialog.getByLabel("Họ tên").fill("Đỗ Thị Mai");
  await dialog.getByLabel("Chức vụ").fill("Trưởng phòng hành chính");
  await dialog.getByLabel("Email").fill("mai.do@example.com");
  await dialog.getByLabel("Điện thoại").fill("0910000009");
  await dialog.getByRole("button", { name: "Thêm", exact: true }).click();
  const flag = page.getByRole("checkbox", { name: "Đỗ Thị Mai nhận khảo sát" });
  await expect(flag).not.toBeChecked();
  await flag.click();
  await expect(page.getByText("Đã bật: Đỗ Thị Mai nhận khảo sát")).toBeVisible();
  await page.reload();
  await expect(flag).toBeChecked();

  await page.getByRole("tab", { name: "Dự án", exact: true }).click();
  await page.getByRole("button", { name: "Tạo dự án" }).click();
  await dialog.getByLabel("Tên dự án").fill("Bảo vệ tòa nhà Sao Mai");
  await dialog.getByLabel("Loại dịch vụ").fill("Tòa nhà");
  await dialog.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(dialog.getByText("Chọn ít nhất 1 mục tiêu")).toBeVisible();
  await dialog.getByRole("checkbox", { name: /Sao Mai Building/ }).check();
  await dialog.getByRole("button", { name: "Tạo dự án" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bảo vệ tòa nhà Sao Mai" })).toBeVisible();
  await page.goto("/muc-tieu/du-an");
  await expect(page.getByRole("row", { name: /DA04/ })).toContainText("Đang chạy");
});

test("kết thúc dự án: trạng thái đổi ở hồ sơ khách hàng; chỉ huy và nhân sự chỉ xem", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/du-an/${IDS.projects.p1}`);
  await page.getByRole("button", { name: "Kết thúc dự án" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Kết thúc dự án" }).click();
  await expect(page.locator("#noi-dung").locator('[data-slot="status-chip"]').first()).toContainText("Đã kết thúc");
  await page.locator("#thong-tin").getByRole("link", { name: "An Phú Land (demo)" }).click();
  await page.getByRole("tab", { name: "Dự án", exact: true }).click();
  await expect(page.getByRole("row", { name: /DA01/ })).toContainText("01/01/2026 – 10/12/2026");
  await page.getByRole("tab", { name: "Khảo sát & phản hồi" }).click();
  await expect(page.getByRole("row", { name: /2026-11/ })).toContainText("Không đạt");

  await loginAs(page, IDS.users.hr);
  await page.goto("/khach-hang/c-01");
  await expect(page.getByRole("heading", { level: 1, name: "An Phú Land (demo)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sửa" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Khảo sát & phản hồi" })).toHaveCount(0);
});

test("tab Báo cáo của mục tiêu có báo cáo tuần và sự cố", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto(`/muc-tieu/${IDS.sites.s2}?tab=bao-cao`);
  await expect(page.locator("#bao-cao-tuan").getByRole("link", { name: "Mở báo cáo" })).toHaveCount(2);
  await expect(page.locator("#su-co")).toBeVisible();
});
```

Chạy: `E2E_PORT=3146 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/customers.spec.ts tests/e2e/site-config.spec.ts`. Kỳ vọng: 7 PASS.

- [ ] **Step 6: Gate và commit**

Chạy gate với `E2E_PORT=3146`. Kỳ vọng: tất cả PASS.

```bash
git add -A && git commit -m "feat(khach-hang): hồ sơ khách hàng, dự án, mục tiêu và kết thúc dự án

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

---

### Task 7: Khảo sát (web quản trị + trang khách hàng)

**Model gợi ý:** Opus. **Cổng e2e:** 3147. **Worktree:** `.superpowers/wt/d2-7`, nhánh `feat/dot-2-t7`. Chạy song song với Task 2–6.

**Files:**
- Create: `src/lib/domain/survey.ts`, `src/lib/data/surveys.ts`
- Create: `src/app/(admin)/khao-sat/{actions.ts,survey-tabs.tsx,invitation-table.tsx,invitation-actions.tsx,lan-gui/page.tsx,lich/page.tsx,lich/schedule-form.tsx,mau/page.tsx,mau/[id]/page.tsx,mau/[id]/template-form.tsx,phan-hoi/[id]/page.tsx}`
- Create: `src/app/s/{layout.tsx,[token]/page.tsx,[token]/not-found.tsx,[token]/actions.ts,[token]/survey-form.tsx}`
- Modify: `src/app/(admin)/khao-sat/page.tsx` (thay trang tạm)
- Test: `tests/unit/{survey-domain,surveys-data}.test.ts`, `tests/component/survey-form.test.tsx`, `tests/e2e/survey.spec.ts`

**Interfaces:**
- Consumes (Task 1): `survey-schema.ts`, `insertActionItem`, `defaultAssignee`, `listActionItems`, `sendOutbox`, `outboxFor`, `projectTarget`, `INVITATION_STATE_META`, `PASS_META`, `OutboxPreview`, `ActionItemList`, `LinkTabs`, `DEMO_TOKENS.surveyOpen/surveyAnswered`.
- Produces: route `/khao-sat/phan-hoi/[id]` (Task 1 `sourceHref` và Task 6 đã trỏ tới), `/s/[token]`. Lời mời kỳ `END` khi dự án có `status: "ended"` (Task 6 `endProject`).

- [ ] **Step 1: Kỳ gửi và kết quả (test trước)**

`tests/unit/survey-domain.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { dueSurveyPeriod, invitationState, overallPass, periodLabel, scheduleMatches, SURVEY_END_PERIOD } from "@/lib/domain/survey";
import { publicSurveySchema } from "@/lib/domain/survey-schema";
import type { Project, SurveyQuestion, SurveySchedule } from "@/lib/domain/types";

const schedule = (over: Partial<SurveySchedule> = {}): SurveySchedule => ({ id: "s", name: "L", templateId: "t", triggerType: "periodic", dayOfMonth: 5, scope: "all", customerId: null, projectId: null, responseDays: 14, active: true, createdAt: "2026-11-20T09:00:00+07:00", createdBy: null, ...over });
const project = (over: Partial<Project> = {}): Project => ({ id: "p1", code: "DA01", customerId: "c1", branchId: "b", name: "P", serviceType: "", startDate: "2026-01-01", endDate: null, status: "active", ...over });
const at = (iso: string) => new Date(iso);

describe("kỳ gửi khảo sát (Q16)", () => {
  it("định kỳ: từ 08:00 ngày gửi của tháng hiện tại", () => {
    expect(dueSurveyPeriod(schedule(), project(), at("2026-12-05T07:59:00+07:00"))).toBeNull();
    expect(dueSurveyPeriod(schedule(), project(), at("2026-12-05T08:00:00+07:00"))).toBe("2026-12");
    expect(dueSurveyPeriod(schedule(), project(), at("2026-12-31T23:00:00+07:00"))).toBe("2026-12");
  });
  it("lịch tạo sau ngày gửi thì chờ tháng sau; tạo đúng ngày gửi thì gửi luôn", () => {
    const now = at("2026-12-10T21:30:00+07:00");
    const createdAt = "2026-12-10T21:00:00+07:00";
    expect(dueSurveyPeriod(schedule({ createdAt }), project(), now)).toBeNull();
    expect(dueSurveyPeriod(schedule({ createdAt, dayOfMonth: 10 }), project(), now)).toBe("2026-12");
  });
  it("định kỳ chỉ gửi dự án đang chạy; lịch tắt thì không gửi", () => {
    const now = at("2026-12-06T09:00:00+07:00");
    expect(dueSurveyPeriod(schedule(), project({ status: "ended", endDate: "2026-12-05" }), now)).toBeNull();
    expect(dueSurveyPeriod(schedule(), project({ status: "planned", startDate: "2027-01-01" }), now)).toBeNull();
    expect(dueSurveyPeriod(schedule({ active: false }), project(), now)).toBeNull();
  });
  it("kết thúc dự án: chỉ dự án đã kết thúc sau khi có lịch", () => {
    const s = schedule({ triggerType: "project_end", dayOfMonth: null });
    const now = at("2026-12-10T21:30:00+07:00");
    expect(dueSurveyPeriod(s, project(), now)).toBeNull();
    expect(dueSurveyPeriod(s, project({ status: "ended", endDate: "2026-12-10" }), now)).toBe(SURVEY_END_PERIOD);
    expect(dueSurveyPeriod(s, project({ status: "ended", endDate: "2026-11-01" }), now)).toBeNull();
  });
  it("phạm vi lịch và nhãn kỳ", () => {
    expect(scheduleMatches(schedule(), project())).toBe(true);
    expect(scheduleMatches(schedule({ scope: "customer", customerId: "c2" }), project())).toBe(false);
    expect(scheduleMatches(schedule({ scope: "project", projectId: "p1" }), project())).toBe(true);
    expect([periodLabel("2026-12"), periodLabel(SURVEY_END_PERIOD)]).toEqual(["Tháng 12/2026", "Kết thúc dự án"]);
  });
});

describe("kết quả và trạng thái", () => {
  it("không đạt khi có bất kỳ câu nào không đạt; câu điểm không ảnh hưởng", () => {
    expect(overallPass([{ pass: true }, { pass: null }])).toBe(true);
    expect(overallPass([{ pass: true }, { pass: false }])).toBe(false);
  });
  it("trạng thái lời mời: hết hạn tính theo giờ, đã trả lời thì không thành hết hạn", () => {
    const inv = { status: "sent" as const, expiresAt: "2026-12-10T21:30:00+07:00" };
    expect(invitationState(inv, at("2026-12-10T21:29:59+07:00"))).toBe("sent");
    expect(invitationState(inv, at("2026-12-10T21:30:00+07:00"))).toBe("expired");
    expect(invitationState({ ...inv, status: "answered" }, at("2027-01-01T00:00:00+07:00"))).toBe("answered");
  });
});

it("schema KH trả lời: câu theo mục tiêu hỏi từng mục tiêu, Không đạt phải nêu vấn đề", () => {
  const qs: SurveyQuestion[] = [{ id: "a", seq: 1, questionType: "pass_fail", content: "", perSite: true, required: true }, { id: "b", seq: 2, questionType: "rating", content: "", perSite: false, required: false }];
  const schema = publicSurveySchema(qs, ["s1", "s2"]);
  const paths = (answers: Record<string, { value: string; comment: string }>) => schema.safeParse({ answers, generalComment: "" }).error?.issues.map((i) => i.path.join(".")) ?? [];
  expect(paths({})).toEqual(["answers.a__s1.value", "answers.a__s2.value"]);
  expect(paths({ a__s1: { value: "pass", comment: "" }, a__s2: { value: "fail", comment: "" } })).toEqual(["answers.a__s2.comment"]);
  expect(paths({ a__s1: { value: "pass", comment: "" }, a__s2: { value: "pass", comment: "" }, b: { value: "9", comment: "" } })).toEqual(["answers.b.value"]);
});
```

Chạy `corepack pnpm test tests/unit/survey-domain.test.ts` → FAIL. Viết:

`src/lib/domain/survey.ts`:

```ts
import { monthKey, toVnDate } from "./time";
import type { Project, SurveyAnswer, SurveyInvitation, SurveyQuestionType, SurveySchedule, SurveyTrigger } from "./types";

export const SURVEY_END_PERIOD = "END";
export const SURVEY_SEND_HOUR = "08:00";
export const TRIGGER_LABEL: Record<SurveyTrigger, string> = { periodic: "Hằng tháng", project_end: "Khi kết thúc dự án" };
export const SURVEY_QUESTION_LABEL: Record<SurveyQuestionType, string> = { pass_fail: "Đạt / Không đạt", rating: "Mức 1–5", text: "Đoạn chữ" };

export function periodLabel(period: string): string {
  return period === SURVEY_END_PERIOD ? "Kết thúc dự án" : `Tháng ${period.slice(5)}/${period.slice(0, 4)}`;
}

export function scheduleMatches(s: Pick<SurveySchedule, "scope" | "customerId" | "projectId">, p: Pick<Project, "id" | "customerId">): boolean {
  return s.scope === "all" || (s.scope === "customer" ? s.customerId === p.customerId : s.projectId === p.id);
}

/** Kỳ tới hạn gửi của một dự án tại `now`, null = chưa tới. Không gửi bù kỳ trước (Q16). */
export function dueSurveyPeriod(s: SurveySchedule, p: Project, now: Date): string | null {
  if (!s.active || !scheduleMatches(s, p)) return null;
  const today = toVnDate(now);
  const createdOn = toVnDate(new Date(s.createdAt));
  if (s.triggerType === "project_end") return p.status === "ended" && p.endDate !== null && p.endDate >= createdOn ? SURVEY_END_PERIOD : null;
  if (p.status === "ended" || p.startDate > today || s.dayOfMonth === null) return null;
  const period = monthKey(today);
  const sendOn = `${period}-${String(s.dayOfMonth).padStart(2, "0")}`;
  return sendOn >= createdOn && now.getTime() >= Date.parse(`${sendOn}T${SURVEY_SEND_HOUR}:00+07:00`) ? period : null;
}

export function overallPass(answers: Pick<SurveyAnswer, "pass">[]): boolean {
  return answers.every((a) => a.pass !== false);
}

export function invitationState(i: Pick<SurveyInvitation, "status" | "expiresAt">, now: Date): SurveyInvitation["status"] | "expired" {
  return i.status === "sent" && Date.parse(i.expiresAt) <= now.getTime() ? "expired" : i.status;
}
```

Chạy lại → PASS (8 test).

- [ ] **Step 2: Lớp data (test trước)**

`tests/unit/surveys-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { listActionItems } from "@/lib/data/action-items";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import {
  createSchedule, getPublicSurvey, getResponse, listInvitations, listSchedules, listTemplates, resendInvitation, revokeInvitation, runSurveySchedules, saveTemplate, setScheduleActive, submitPublicSurvey, surveySummary,
} from "@/lib/data/surveys";
import type { PublicSurveyInput } from "@/lib/domain/survey-schema";
import { DEMO_NOW, DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
import { getDb, getNow, resetDb, setNow } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const admin = () => ctxFor(IDS.users.admin);
const mgr = () => ctxFor(IDS.users.managerHn);
const OPEN = DEMO_TOKENS.surveyOpen;
const A = { value: "pass", comment: "" };
const good = (over: PublicSurveyInput["answers"] = {}): PublicSurveyInput => ({
  answers: { "sq-1": A, "sq-2__s-01": A, "sq-2__s-02": A, "sq-3__s-01": A, "sq-3__s-02": A, "sq-4": { value: "5", comment: "" }, "sq-5": { value: "", comment: "" }, ...over }, generalComment: "Tốt",
});
const submit = (token: string, v: unknown) => submitPublicSurvey(getDb(), token, v, getNow());
const sched = { name: "Khảo sát Hòa Bình", templateId: DOT2.surveyTemplate, triggerType: "periodic", dayOfMonth: "10", scope: "customer", customerId: "c-02", projectId: "", responseDays: "14" };
const tokenOf = (id: string) => getDb().outbox.filter((m) => m.relatedId === id).at(-1)!.linkPath!.slice(3);

describe("data/surveys", () => {
  beforeEach(() => resetDb({ now: DEMO_NOW }));

  it("chạy lịch nhiều lần không gửi trùng; tháng mới gửi kỳ mới cho mọi liên hệ nhận khảo sát", () => {
    expect(runSurveySchedules(getDb(), getNow())).toBe(0);
    setNow("2027-01-01T08:00:00+07:00");
    expect(runSurveySchedules(getDb(), getNow())).toBe(2); // cc-03 không nhận khảo sát
    expect(runSurveySchedules(getDb(), getNow())).toBe(0);
    expect(getDb().surveyInvitations.slice(-2).map((i) => [i.customerContactId, i.periodLabel, i.expiresAt])).toEqual([["cc-01", "2027-01", "2027-01-31T08:00:00+07:00"], ["cc-02", "2027-01", "2027-01-31T08:00:00+07:00"]]);
  });
  it("tạo lịch đúng ngày gửi → có lời mời, thư đi và link chỉ lưu hash", () => {
    expect(() => createSchedule(mgr(), sched)).toThrow(ForbiddenError);
    expect(createSchedule(admin(), { ...sched, customerId: "" })).toMatchObject({ ok: false, fieldErrors: { customerId: "Chọn khách hàng" } });
    expect(createSchedule(admin(), sched)).toMatchObject({ ok: true, data: { sent: 1 } });
    const inv = getDb().surveyInvitations.at(-1)!;
    const token = tokenOf(inv.id);
    expect(JSON.stringify(getDb().accessLinks)).not.toContain(token);
    expect(getPublicSurvey(getDb(), token, getNow())).toMatchObject({ state: "open", sites: [{ id: "s-03" }, { id: "s-04" }] });
    expect(listSchedules(admin()).find((s) => s.name === sched.name)).toMatchObject({ scopeLabel: "Hòa Bình Mart (demo)", recipients: 1 });
    const id = listSchedules(admin()).find((s) => s.name === sched.name)!.id;
    expect(setScheduleActive(admin(), id, false).ok).toBe(true);
    setNow("2027-01-10T09:00:00+07:00");
    runSurveySchedules(getDb(), getNow());
    expect(getDb().surveyInvitations.some((i) => i.scheduleId === id && i.periodLabel === "2027-01")).toBe(false);
  });
  it("dự án kết thúc → gửi một lần kỳ END cho các mục tiêu vừa đóng", () => {
    const db = getDb();
    Object.assign(db.projects[0]!, { status: "ended", endDate: "2026-12-10" });
    for (const s of db.projectSites) if (s.projectId === IDS.projects.p1) s.toDate = "2026-12-10";
    setNow("2026-12-12T09:00:00+07:00");
    expect(runSurveySchedules(db, getNow())).toBe(1);
    expect(getPublicSurvey(db, tokenOf(db.surveyInvitations.at(-1)!.id), getNow())).toMatchObject({ state: "open", period: "Kết thúc dự án", sites: [{ id: "s-01" }, { id: "s-02" }] });
  });
  it("KH trả lời đạt hết: không sinh việc, kết quả Đạt; không trả lời lần hai, không lộ câu trả lời", () => {
    const n = getDb().actionItems.length;
    expect(submit(OPEN, { answers: {}, generalComment: "" })).toMatchObject({ ok: false, fieldErrors: { "answers.sq-1.value": "Chọn câu trả lời" } });
    expect(submit(OPEN, good())).toEqual({ ok: true, data: { pass: true } });
    expect(getDb().actionItems).toHaveLength(n);
    expect(submit(OPEN, good())).toEqual({ ok: false, error: "Khảo sát này đã được trả lời." });
    const again = getPublicSurvey(getDb(), OPEN, getNow());
    expect(again).toMatchObject({ state: "answered" });
    expect(JSON.stringify(again)).not.toContain("Tốt");
  });
  it("mỗi câu không đạt sinh một việc đúng mục tiêu, đúng người phụ trách, hạn 7 ngày", () => {
    expect(submit(OPEN, good({ "sq-1": { value: "fail", comment: "Chưa đạt yêu cầu chung" }, "sq-3__s-02": { value: "fail", comment: "Bảo vệ không chào khách" } }))).toEqual({ ok: true, data: { pass: false } });
    const r = getDb().surveyResponses.at(-1)!;
    const items = listActionItems(admin(), { surveyResponseId: r.id });
    expect(items.map((i) => [i.siteId, i.title, i.assigneeUserId, i.dueDate]).sort()).toEqual([
      ["s-01", "Khắc phục (toàn dự án): Dịch vụ bảo vệ trong kỳ đạt yêu cầu", IDS.users.commanderS1, "2026-12-17"],
      ["s-02", "Khắc phục: Thái độ, tác phong của nhân viên bảo vệ", IDS.users.managerHn, "2026-12-17"],
    ]);
    const d = getResponse(mgr(), r.id);
    expect(d).toMatchObject({ pass: false, contactName: "Trần Minh Khôi", generalComment: "Tốt", items: [{}, {}] });
    expect(d.answers.filter((a) => a.pass === false).map((a) => a.siteName)).toEqual([null, "An Phú Riverside (demo)"]);
  });
  it("link sai, hết hạn, thu hồi đều trả null như nhau", () => {
    expect(getPublicSurvey(getDb(), "khong-dung", getNow())).toBeNull();
    expect(getPublicSurvey(getDb(), DEMO_TOKENS.s1Yesterday, getNow())).toBeNull(); // token báo cáo ngày
    expect(revokeInvitation(admin(), "si-3").ok).toBe(true);
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toBeNull();
    expect(submit(OPEN, good())).toMatchObject({ ok: false });
    resetDb({ now: DEMO_NOW });
    setNow("2026-12-31T08:00:00+07:00");
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toBeNull();
  });
  it("gửi lại: link cũ hết tác dụng, link mới dùng được; đã trả lời thì không gửi lại", () => {
    expect(resendInvitation(admin(), "si-3").ok).toBe(true);
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toBeNull();
    expect(getPublicSurvey(getDb(), tokenOf("si-3"), getNow())).toMatchObject({ state: "open" });
    expect(resendInvitation(admin(), "si-1")).toEqual({ ok: false, error: "Khách hàng đã trả lời, không gửi lại." });
    expect(() => resendInvitation(mgr(), "si-3")).toThrow(ForbiddenError);
  });
  it("tổng hợp theo kỳ; quản lý chỉ thấy dự án mình và không thấy thư đi", () => {
    expect(surveySummary(admin(), { period: "2026-11" })).toMatchObject({ sent: 2, answered: 2, passed: 1, failed: 1, periods: ["2026-12", "2026-11"] });
    expect(surveySummary(mgr(), { period: "2026-12" }).rows).toHaveLength(2);
    // R6: kết quả theo từng mục tiêu; quản lý HN không thấy mục tiêu ở TP.HCM của cùng dự án
    const s2 = surveySummary(admin(), { period: "2026-11" }).sites.find((s) => s.siteId === IDS.sites.s2);
    expect(s2).toMatchObject({ passed: 1, failed: 1, openItems: 1 });
    expect(surveySummary(mgr(), { period: "2026-12" }).sites.map((s) => s.siteId)).toEqual([IDS.sites.s3]);
    expect(listInvitations(admin(), {}).find((i) => i.id === "si-3")!.message?.linkPath).toBe(`/s/${OPEN}`);
    expect(listInvitations(mgr(), {}).every((i) => i.message === null)).toBe(true);
    expect(() => getResponse(ctxFor(IDS.users.hr), "sr-1")).toThrow(ForbiddenError);
    expect(() => getResponse(admin(), "sr-la")).toThrow(NotFoundError);
  });
  it("sửa mẫu đã gửi tạo phiên bản mới và lịch chuyển sang bản mới (Q28)", () => {
    const questions = [{ questionType: "pass_fail", content: "Dịch vụ đạt yêu cầu", perSite: false, required: true }];
    const r = saveTemplate(admin(), DOT2.surveyTemplate, { name: "Mẫu gọn", questions });
    if (!r.ok) throw new Error(r.error);
    expect(r.data.version).toBe(2);
    expect(getDb().surveySchedules.every((s) => s.templateId === r.data.id)).toBe(true);
    expect(getPublicSurvey(getDb(), OPEN, getNow())).toMatchObject({ questions: { length: 5 } }); // lời mời cũ giữ mẫu cũ
    expect(saveTemplate(admin(), r.data.id, { name: "Mẫu gọn 2", questions })).toMatchObject({ ok: true, data: { id: r.data.id, version: 2 } });
    expect(saveTemplate(admin(), null, { name: "Mẫu riêng", questions })).toMatchObject({ ok: true, data: { version: 1 } });
    expect(listTemplates(admin()).filter((t) => t.active)).toHaveLength(2);
    expect(saveTemplate(admin(), null, { name: "Mẫu lỗi", questions: [{ ...questions[0], questionType: "text" }] })).toMatchObject({ ok: false });
  });
});
```

Chạy → FAIL. Viết:

`src/lib/data/surveys.ts`:

```ts
import { randomBytes } from "node:crypto";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { can, inScope } from "@/lib/domain/permissions";
import { dueSurveyPeriod, invitationState, overallPass, periodLabel, scheduleMatches } from "@/lib/domain/survey";
import { answerKey, publicSurveySchema, surveyScheduleSchema, surveyTemplateSchema, type PublicSurveyInput } from "@/lib/domain/survey-schema";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type {
  AccessLink, AuditEntry, ID, ISODateTime, OutboxMessage, Project, Site, SurveyAnswer, SurveyInvitation, SurveyQuestion, SurveyQuestionType, SurveySchedule, SurveyTemplate, SurveyTrigger,
} from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId, type Db } from "@/lib/mock/store";
import { defaultAssignee, insertActionItem, listActionItems, type ActionItemRow } from "./action-items";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { outboxFor, sendOutbox } from "./outbox";
import { projectTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type SurveyState = SurveyInvitation["status"] | "expired";
export interface InvitationRow { id: ID; customerName: string; projectName: string; contactName: string; contactEmail: string; scheduleName: string; periodLabel: string; sentAt: ISODateTime; expiresAt: ISODateTime; state: SurveyState; responseId: ID | null; pass: boolean | null; failed: number; openItems: number; message: OutboxMessage | null }
export interface SurveySummary { period: string; periods: string[]; sent: number; answered: number; passed: number; failed: number; rows: InvitationRow[]; sites: SiteResult[] }
/** Kết quả các câu hỏi riêng từng mục tiêu trong kỳ */
export interface SiteResult { siteId: ID; siteName: string; branchName: string; passed: number; failed: number; openItems: number }
export interface ScheduleRow { id: ID; name: string; templateName: string; triggerType: SurveyTrigger; dayOfMonth: number | null; scopeLabel: string; responseDays: number; active: boolean; recipients: number; lastSentAt: ISODateTime | null }
export interface ResponseDetail {
  id: ID; invitationId: ID; pass: boolean; submittedAt: ISODateTime; periodLabel: string; projectId: ID; projectName: string; customerId: ID; customerName: string; contactName: string; generalComment: string;
  answers: { id: ID; question: string; questionType: SurveyQuestionType; siteName: string | null; pass: boolean | null; rating: number | null; comment: string }[]; items: ActionItemRow[]; activity: AuditEntry[]; userNames: Record<ID, string>;
}
export type PublicSurvey =
  | { state: "open"; projectName: string; contactName: string; period: string; expiresAt: ISODateTime; questions: SurveyQuestion[]; sites: { id: ID; name: string }[] }
  | { state: "answered"; projectName: string; submittedAt: ISODateTime };

const invalid = (error: Parameters<typeof fieldErrorsOf>[0]) => ({ ok: false as const, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(error) });
const projectOf = (db: Db, id: ID): Project => db.projects.find((p) => p.id === id)!;

/** Mục tiêu được hỏi: đang thuộc dự án; dự án đã kết thúc thì lấy các mục tiêu đóng ở ngày cuối */
function surveySites(db: Db, projectId: ID): Site[] {
  const links = db.projectSites.filter((p) => p.projectId === projectId);
  const open = links.filter((p) => p.toDate === null);
  const last = links.reduce((m, p) => ((p.toDate ?? "") > m ? p.toDate! : m), "");
  const ids = new Set((open.length ? open : links.filter((p) => p.toDate === last)).map((p) => p.siteId));
  return db.sites.filter((s) => ids.has(s.id)).sort((a, b) => a.code.localeCompare(b.code));
}

// ===== Gửi =====
function issueLink(db: Db, inv: Pick<SurveyInvitation, "id" | "projectId" | "customerContactId" | "periodLabel" | "expiresAt">, now: Date): AccessLink {
  const token = randomBytes(24).toString("base64url");
  const contact = db.contacts.find((c) => c.id === inv.customerContactId)!;
  const link: AccessLink = { id: nextId("al"), tokenHash: sha256Hex(token), purpose: "survey", customerContactId: contact.id, projectId: inv.projectId, siteId: null, reportDate: null, expiresAt: inv.expiresAt, revokedAt: null };
  db.accessLinks.push(link);
  sendOutbox(db, {
    kind: "survey_invitation", toName: contact.fullName, toAddress: contact.email, subject: `Mời đánh giá dịch vụ bảo vệ – ${projectOf(db, inv.projectId).name}`,
    body: `Kính gửi ${contact.fullName},\n\nMời Quý khách dành 2 phút đánh giá dịch vụ bảo vệ (${periodLabel(inv.periodLabel)}). Link có hiệu lực đến ${formatDate(inv.expiresAt)}.`,
    linkPath: `/s/${token}`, relatedType: "survey_invitation", relatedId: inv.id,
  }, now);
  return link;
}

/** Gửi các lời mời đã tới hạn, mỗi (lịch, dự án, người nhận, kỳ) một lần. Trả số lời mời vừa tạo. Hàm hệ thống, không kiểm quyền. */
export function runSurveySchedules(db: Db, now: Date): number {
  let sent = 0;
  for (const s of db.surveySchedules) for (const p of db.projects) {
    const period = dueSurveyPeriod(s, p, now);
    if (!period) continue;
    for (const c of db.contacts.filter((x) => x.customerId === p.customerId && x.receiveSurvey)) {
      if (db.surveyInvitations.some((i) => i.scheduleId === s.id && i.projectId === p.id && i.customerContactId === c.id && i.periodLabel === period)) continue;
      const base = { id: nextId("si"), projectId: p.id, customerContactId: c.id, periodLabel: period, expiresAt: toIsoVn(new Date(now.getTime() + s.responseDays * 86_400_000)) };
      const link = issueLink(db, base, now);
      db.surveyInvitations.push({ ...base, scheduleId: s.id, templateId: s.templateId, accessLinkId: link.id, sentAt: toIsoVn(now), status: "sent" });
      recordAudit(db, { userId: null, action: "survey.send", entityType: "survey_invitation", entityId: base.id, summary: `Gửi khảo sát ${periodLabel(period)} cho ${c.fullName}`, before: null, after: { scheduleId: s.id, projectId: p.id, period } });
      sent++;
    }
  }
  return sent;
}

/** Quản trị bấm "Chạy lịch gửi ngay" */
export function runSchedulesNow(ctx: Ctx): ActionResult<{ sent: number }> {
  requirePerm(ctx, "survey.manage");
  return { ok: true, data: { sent: runSurveySchedules(ctx.db, ctx.now) } };
}

// ===== Lời mời, tổng hợp =====
function findInvitation(ctx: Ctx, id: ID): SurveyInvitation {
  const i = ctx.db.surveyInvitations.find((x) => x.id === id);
  if (!i) throw new NotFoundError("Không tìm thấy lần gửi khảo sát.");
  if (!inScope(ctx.user.scope, projectTarget(ctx.db, i.projectId))) throw new ForbiddenError();
  return i;
}

export function listInvitations(ctx: Ctx, filter: { period?: string }): InvitationRow[] {
  requirePerm(ctx, "survey.read");
  const { db } = ctx;
  runSurveySchedules(db, ctx.now);
  return db.surveyInvitations.filter((i) => inScope(ctx.scope, projectTarget(db, i.projectId)) && (!filter.period || i.periodLabel === filter.period)).map((i) => {
    const p = projectOf(db, i.projectId);
    const c = db.contacts.find((x) => x.id === i.customerContactId)!;
    const r = db.surveyResponses.find((x) => x.invitationId === i.id);
    const answerIds = new Set(r?.answers.map((a) => a.id));
    return {
      id: i.id, customerName: db.customers.find((x) => x.id === p.customerId)!.name, projectName: p.name, contactName: c.fullName, contactEmail: c.email, scheduleName: db.surveySchedules.find((s) => s.id === i.scheduleId)?.name ?? "",
      periodLabel: periodLabel(i.periodLabel), sentAt: i.sentAt, expiresAt: i.expiresAt, state: invitationState(i, ctx.now), responseId: r?.id ?? null, pass: r?.overallPass ?? null, failed: r?.answers.filter((a) => a.pass === false).length ?? 0,
      openItems: db.actionItems.filter((a) => a.surveyAnswerId !== null && answerIds.has(a.surveyAnswerId) && (a.status === "open" || a.status === "in_progress")).length,
      message: can(ctx.user, "survey.manage") ? outboxFor(db, "survey_invitation", i.id)[0] ?? null : null,
    };
  }).sort((a, b) => b.sentAt.localeCompare(a.sentAt) || a.projectName.localeCompare(b.projectName, "vi"));
}

/** Tổng hợp một kỳ; kỳ không có dữ liệu thì lấy kỳ mới nhất */
export function surveySummary(ctx: Ctx, filter: { period?: string }): SurveySummary {
  requirePerm(ctx, "survey.read");
  runSurveySchedules(ctx.db, ctx.now);
  const periods = [...new Set(ctx.db.surveyInvitations.filter((i) => inScope(ctx.scope, projectTarget(ctx.db, i.projectId))).map((i) => i.periodLabel))].sort().reverse();
  // "END" xếp sau các tháng
  periods.sort((a, b) => Number(a === "END") - Number(b === "END"));
  const period = filter.period && periods.includes(filter.period) ? filter.period : periods[0] ?? "";
  const rows = period ? listInvitations(ctx, { period }).filter((r) => r.state !== "revoked") : [];
  return { period, periods, sent: rows.length, answered: rows.filter((r) => r.responseId).length, passed: rows.filter((r) => r.pass === true).length, failed: rows.filter((r) => r.pass === false).length, rows, sites: siteResults(ctx, new Set(rows.map((r) => r.responseId))) };
}

function siteResults({ db, scope }: Ctx, responseIds: Set<ID | null>): SiteResult[] {
  const answers = db.surveyResponses.filter((r) => responseIds.has(r.id)).flatMap((r) => r.answers);
  return sitesInScope(db, scope).flatMap((s) => {
    const own = answers.filter((a) => a.siteId === s.id && a.pass !== null);
    if (own.length === 0) return [];
    const ids = new Set(own.map((a) => a.id));
    return [{
      siteId: s.id, siteName: s.name, branchName: db.branches.find((b) => b.id === s.branchId)!.name, passed: own.filter((a) => a.pass).length, failed: own.filter((a) => a.pass === false).length,
      openItems: db.actionItems.filter((a) => a.surveyAnswerId !== null && ids.has(a.surveyAnswerId) && (a.status === "open" || a.status === "in_progress")).length,
    }];
  }).sort((a, b) => b.failed - a.failed || a.siteName.localeCompare(b.siteName, "vi"));
}

export function revokeInvitation(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "survey.manage");
  const i = findInvitation(ctx, id);
  if (i.status === "answered") return { ok: false, error: "Khách hàng đã trả lời, không thu hồi được." };
  const link = ctx.db.accessLinks.find((l) => l.id === i.accessLinkId)!;
  link.revokedAt ??= toIsoVn(ctx.now);
  const before = { status: i.status };
  i.status = "revoked";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "survey.revoke", entityType: "survey_invitation", entityId: id, summary: "Thu hồi link khảo sát", before, after: { status: "revoked" } });
  return { ok: true, data: undefined };
}

/** Gửi lại: hủy link cũ, cấp link mới với hạn trả lời tính lại từ bây giờ */
export function resendInvitation(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "survey.manage");
  const i = findInvitation(ctx, id);
  if (i.status === "answered") return { ok: false, error: "Khách hàng đã trả lời, không gửi lại." };
  const { db } = ctx;
  const days = db.surveySchedules.find((s) => s.id === i.scheduleId)?.responseDays ?? 14;
  const old = db.accessLinks.find((l) => l.id === i.accessLinkId)!;
  old.revokedAt ??= toIsoVn(ctx.now);
  const before = { expiresAt: i.expiresAt, status: i.status };
  Object.assign(i, { status: "sent", sentAt: toIsoVn(ctx.now), expiresAt: toIsoVn(new Date(ctx.now.getTime() + days * 86_400_000)) });
  i.accessLinkId = issueLink(db, i, ctx.now).id;
  recordAudit(db, { userId: ctx.user.id, action: "survey.resend", entityType: "survey_invitation", entityId: id, summary: "Gửi lại khảo sát với link mới", before, after: { expiresAt: i.expiresAt } });
  return { ok: true, data: undefined };
}

export function getResponse(ctx: Ctx, id: ID): ResponseDetail {
  requirePerm(ctx, "survey.read");
  const { db } = ctx;
  const r = db.surveyResponses.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy phản hồi khảo sát.");
  const i = findInvitation(ctx, r.invitationId);
  const p = projectOf(db, i.projectId);
  const questions = new Map(db.surveyTemplates.find((t) => t.id === i.templateId)!.questions.map((q) => [q.id, q]));
  return {
    id, invitationId: i.id, pass: r.overallPass, submittedAt: r.submittedAt, periodLabel: periodLabel(i.periodLabel), projectId: p.id, projectName: p.name, customerId: p.customerId, customerName: db.customers.find((c) => c.id === p.customerId)!.name,
    contactName: db.contacts.find((c) => c.id === i.customerContactId)!.fullName, generalComment: r.generalComment,
    answers: r.answers.map((a) => ({ id: a.id, question: questions.get(a.questionId)!.content, questionType: questions.get(a.questionId)!.questionType, siteName: a.siteId ? db.sites.find((s) => s.id === a.siteId)!.name : null, pass: a.pass, rating: a.rating, comment: a.comment })),
    // Phạm vi xem đã kiểm ở lời mời; việc vẫn lọc theo quyền của người xem
    items: can(ctx.user, "action.read") ? listActionItems(ctx, { surveyResponseId: id }) : [], activity: auditFor(db, "survey_invitation", i.id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])),
  };
}

// ===== Lịch gửi =====
export function listSchedules(ctx: Ctx): ScheduleRow[] {
  requirePerm(ctx, "survey.manage");
  const { db } = ctx;
  runSurveySchedules(db, ctx.now);
  return db.surveySchedules.map((s) => {
    const customers = new Set(db.projects.filter((p) => p.status !== "ended" && scheduleMatches(s, p)).map((p) => p.customerId));
    return {
      id: s.id, name: s.name, templateName: db.surveyTemplates.find((t) => t.id === s.templateId)?.name ?? "", triggerType: s.triggerType, dayOfMonth: s.dayOfMonth, responseDays: s.responseDays, active: s.active,
      scopeLabel: s.scope === "all" ? "Mọi dự án" : s.scope === "customer" ? db.customers.find((c) => c.id === s.customerId)?.name ?? "" : db.projects.find((p) => p.id === s.projectId)?.name ?? "",
      recipients: db.contacts.filter((c) => c.receiveSurvey && customers.has(c.customerId)).length, lastSentAt: db.surveyInvitations.filter((i) => i.scheduleId === s.id).map((i) => i.sentAt).sort().at(-1) ?? null,
    };
  });
}

export function scheduleOptions(ctx: Ctx): { templates: { value: ID; label: string }[]; customers: { value: ID; label: string }[]; projects: { value: ID; label: string }[] } {
  requirePerm(ctx, "survey.manage");
  const { db } = ctx;
  return {
    templates: db.surveyTemplates.filter((t) => t.active).map((t) => ({ value: t.id, label: t.name })), customers: db.customers.filter((c) => c.status === "active").map((c) => ({ value: c.id, label: c.name })),
    projects: db.projects.filter((p) => p.status !== "ended").map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` })),
  };
}

export function createSchedule(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; sent: number }> {
  requirePerm(ctx, "survey.manage");
  const parsed = surveyScheduleSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  const { db } = ctx;
  if (!db.surveyTemplates.some((t) => t.id === v.templateId && t.active)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { templateId: "Chọn mẫu đang dùng" } };
  // Bỏ giá trị của nhánh không chọn để dữ liệu không mâu thuẫn
  const s: SurveySchedule = { ...v, id: nextId("ss"), dayOfMonth: v.triggerType === "periodic" ? v.dayOfMonth : null, customerId: v.scope === "customer" ? v.customerId : null, projectId: v.scope === "project" ? v.projectId : null, active: true, createdAt: toIsoVn(ctx.now), createdBy: ctx.user.id };
  db.surveySchedules.push(s);
  recordAudit(db, { userId: ctx.user.id, action: "survey_schedule.create", entityType: "survey_schedule", entityId: s.id, summary: `Tạo lịch gửi ${s.name}`, before: null, after: s });
  return { ok: true, data: { id: s.id, sent: runSurveySchedules(db, ctx.now) } };
}

export function setScheduleActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
  requirePerm(ctx, "survey.manage");
  const s = ctx.db.surveySchedules.find((x) => x.id === id);
  if (!s) throw new NotFoundError("Không tìm thấy lịch gửi.");
  const before = { active: s.active };
  s.active = active;
  recordAudit(ctx.db, { userId: ctx.user.id, action: "survey_schedule.toggle", entityType: "survey_schedule", entityId: id, summary: `${active ? "Bật" : "Tắt"} lịch gửi ${s.name}`, before, after: { active } });
  return { ok: true, data: undefined };
}

// ===== Mẫu =====
export function listTemplates(ctx: Ctx): SurveyTemplate[] {
  requirePerm(ctx, "survey.manage");
  return [...ctx.db.surveyTemplates].sort((a, b) => Number(b.active) - Number(a.active) || b.createdAt.localeCompare(a.createdAt));
}

export function getTemplate(ctx: Ctx, id: ID): SurveyTemplate {
  requirePerm(ctx, "survey.manage");
  const t = ctx.db.surveyTemplates.find((x) => x.id === id);
  if (!t) throw new NotFoundError("Không tìm thấy mẫu khảo sát.");
  return t;
}

/** id null = mẫu mới. Mẫu đã có lời mời → phiên bản mới, lịch đang dùng bản cũ chuyển sang bản mới (Q28) */
export function saveTemplate(ctx: Ctx, id: ID | null, raw: unknown): ActionResult<{ id: ID; version: number }> {
  requirePerm(ctx, "survey.manage");
  const current = id === null ? null : getTemplate(ctx, id);
  if (current && !current.active) return { ok: false, error: "Phiên bản cũ chỉ để xem." };
  const parsed = surveyTemplateSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const { db } = ctx;
  const questions: SurveyQuestion[] = parsed.data.questions.map((q, k) => ({ id: nextId("sq"), seq: k + 1, ...q }));
  const before = current && { name: current.name, version: current.version, questions: current.questions };
  let target = current;
  if (!current || db.surveyInvitations.some((i) => i.templateId === current.id)) {
    target = { id: nextId("st"), name: parsed.data.name, version: (current?.version ?? 0) + 1, active: true, questions, createdAt: toIsoVn(ctx.now) };
    db.surveyTemplates.push(target);
    if (current) { current.active = false; for (const s of db.surveySchedules) if (s.templateId === current.id) s.templateId = target.id; }
  } else Object.assign(current, { name: parsed.data.name, questions });
  recordAudit(db, { userId: ctx.user.id, action: current ? "survey_template.update" : "survey_template.create", entityType: "survey_template", entityId: target!.id, summary: `Lưu mẫu ${target!.name} phiên bản ${target!.version}`, before, after: { name: target!.name, version: target!.version, questions } });
  return { ok: true, data: { id: target!.id, version: target!.version } };
}

// ===== Trang của khách hàng (không đăng nhập, quyền nằm ở token) =====
function resolveSurveyToken(db: Db, token: string, now: Date): SurveyInvitation | null {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null;
  const hash = sha256Hex(token);
  const link = db.accessLinks.find((l) => l.tokenHash === hash);
  if (!link || link.purpose !== "survey" || link.revokedAt || Date.parse(link.expiresAt) <= now.getTime()) return null;
  return db.surveyInvitations.find((i) => i.accessLinkId === link.id && i.status !== "revoked") ?? null;
}

export function getPublicSurvey(db: Db, token: string, now: Date): PublicSurvey | null {
  const i = resolveSurveyToken(db, token, now);
  if (!i) return null;
  const projectName = projectOf(db, i.projectId).name;
  if (i.status === "answered") return { state: "answered", projectName, submittedAt: db.surveyResponses.find((r) => r.invitationId === i.id)!.submittedAt };
  return {
    state: "open", projectName, contactName: db.contacts.find((c) => c.id === i.customerContactId)!.fullName, period: periodLabel(i.periodLabel), expiresAt: i.expiresAt,
    questions: db.surveyTemplates.find((t) => t.id === i.templateId)!.questions, sites: surveySites(db, i.projectId).map((s) => ({ id: s.id, name: s.name })),
  };
}

export function submitPublicSurvey(db: Db, token: string, raw: unknown, now: Date): ActionResult<{ pass: boolean }> {
  const i = resolveSurveyToken(db, token, now);
  if (!i) return { ok: false, error: "Link không còn hiệu lực." };
  if (i.status === "answered") return { ok: false, error: "Khảo sát này đã được trả lời." };
  const { questions } = db.surveyTemplates.find((t) => t.id === i.templateId)!;
  const sites = surveySites(db, i.projectId);
  const parsed = publicSurveySchema(questions, sites.map((s) => s.id)).safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const v: PublicSurveyInput = parsed.data;
  const responseId = nextId("sr");
  const answers: SurveyAnswer[] = questions.flatMap((q) => (q.perSite ? sites.map((s) => s.id) : [null]).flatMap((siteId) => {
    const a = v.answers[answerKey(q.id, siteId)];
    if (!a || a.value === "") return [];
    return [{ id: nextId("sa"), responseId, questionId: q.id, siteId, pass: q.questionType === "pass_fail" ? a.value === "pass" : null, rating: q.questionType === "rating" ? Number(a.value) : null, comment: q.questionType === "text" ? a.value : a.comment }];
  }));
  const pass = overallPass(answers);
  db.surveyResponses.push({ id: responseId, invitationId: i.id, submittedAt: toIsoVn(now), overallPass: pass, generalComment: v.generalComment, answers });
  i.status = "answered";
  recordAudit(db, { userId: null, action: "survey.answer", entityType: "survey_invitation", entityId: i.id, summary: `Khách hàng trả lời khảo sát: ${pass ? "Đạt" : "Không đạt"}`, before: { status: "sent" }, after: { responseId, pass } });
  for (const a of answers.filter((x) => x.pass === false)) {
    const siteId = a.siteId ?? sites[0]!.id;
    insertActionItem(db, {
      siteId, projectId: i.projectId, sourceType: "survey", surveyAnswerId: a.id, title: `Khắc phục${a.siteId ? "" : " (toàn dự án)"}: ${questions.find((q) => q.id === a.questionId)!.content}`.slice(0, 200),
      description: a.comment, assigneeUserId: defaultAssignee(db, siteId), dueDate: addDays(toVnDate(now), 7), userId: null,
    }, now);
  }
  return { ok: true, data: { pass } };
}

/** Câu hiện trên trang KH sau khi trả lời */
export const answeredMessage = (submittedAt: ISODateTime) => `Khảo sát đã được trả lời lúc ${formatDateTime(submittedAt)}.`;
```

Chạy `corepack pnpm test tests/unit/survey-domain.test.ts tests/unit/surveys-data.test.ts` → PASS (17 test).

- [ ] **Step 3: Web: action, tab, bảng lần gửi, trang tổng hợp và lần gửi**

`src/app/(admin)/khao-sat/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { createSchedule, resendInvitation, revokeInvitation, runSchedulesNow, saveTemplate, setScheduleActive } from "@/lib/data/surveys";
import type { Ctx } from "@/lib/data/types";

type Values = Record<string, unknown>;
async function run<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
  const res = await withCtx(fn);
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function runSchedulesAction() { return run((ctx) => runSchedulesNow(ctx)); }
export async function createScheduleAction(v: Values) { return run((ctx) => createSchedule(ctx, v)); }
export async function setScheduleActiveAction(id: string, active: boolean) { return run((ctx) => setScheduleActive(ctx, id, active)); }
export async function saveTemplateAction(id: string | null, v: Values) { return run((ctx) => saveTemplate(ctx, id, v)); }
export async function revokeInvitationAction(id: string) { return run((ctx) => revokeInvitation(ctx, id)); }
export async function resendInvitationAction(id: string) { return run((ctx) => resendInvitation(ctx, id)); }
```

`src/app/(admin)/khao-sat/survey-tabs.tsx`:

```tsx
import { LinkTabs } from "@/components/patterns/link-tabs";

/** Lịch gửi và Mẫu chỉ người cấu hình khảo sát thấy */
export function SurveyTabs({ active, manage }: { active: "tong-hop" | "lan-gui" | "lich" | "mau"; manage: boolean }) {
  const tabs = [{ href: "/khao-sat", label: "Tổng hợp", key: "tong-hop" }, { href: "/khao-sat/lan-gui", label: "Lần gửi", key: "lan-gui" }, ...(manage ? [{ href: "/khao-sat/lich", label: "Lịch gửi", key: "lich" }, { href: "/khao-sat/mau", label: "Mẫu khảo sát", key: "mau" }] : [])];
  return <LinkTabs label="Khảo sát" tabs={tabs.map(({ key, ...t }) => ({ ...t, active: key === active }))} />;
}
```

`src/app/(admin)/khao-sat/invitation-actions.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { OutboxPreview } from "@/components/patterns/outbox-preview";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import type { InvitationRow } from "@/lib/data/surveys";
import { resendInvitationAction, revokeInvitationAction, runSchedulesAction } from "./actions";

export function InvitationActions({ row }: { row: InvitationRow }) {
  const router = useRouter();
  const done = (res: ActionResult<unknown>, message: string) => { if (res.ok) { toast.success(message); router.refresh(); } else toast.error(res.error); };
  const name = `${row.contactName}, ${row.projectName}`;
  return (
    <div className="flex justify-end gap-1">
      {row.message && <FormDialog title="Thư đã gửi" trigger={<Button size="sm" variant="ghost" aria-label={`Xem thư gửi ${name}`}>Xem thư</Button>}><OutboxPreview message={row.message} showLink={row.state === "sent" || row.state === "answered"} /></FormDialog>}
      {row.state !== "answered" && <ConfirmDialog title="Gửi lại khảo sát?" description={`Gửi link mới cho ${row.contactName}. Link cũ không dùng được nữa.`} confirmLabel="Gửi lại" trigger={<Button size="sm" variant="ghost" aria-label={`Gửi lại cho ${name}`}>Gửi lại</Button>}
        onConfirm={async () => done(await resendInvitationAction(row.id), "Đã gửi lại khảo sát")} />}
      {row.state === "sent" && <ConfirmDialog destructive title="Thu hồi link khảo sát?" description={`${row.contactName} không mở được link nữa.`} confirmLabel="Thu hồi" trigger={<Button size="sm" variant="ghost" aria-label={`Thu hồi link của ${name}`}>Thu hồi</Button>}
        onConfirm={async () => done(await revokeInvitationAction(row.id), "Đã thu hồi link khảo sát")} />}
    </div>
  );
}

export function RunSchedulesButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="outline" disabled={pending} onClick={() => start(async () => {
    const res = await runSchedulesAction();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(res.data.sent > 0 ? `Đã gửi ${res.data.sent} khảo sát` : "Không có khảo sát nào tới hạn gửi");
    router.refresh();
  })}>Chạy lịch gửi ngay</Button>;
}
```

`src/app/(admin)/khao-sat/invitation-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { INVITATION_STATE_META, PASS_META } from "@/components/patterns/business-status";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { InvitationRow } from "@/lib/data/surveys";
import { formatDateTime } from "@/lib/domain/format";
import { InvitationActions } from "./invitation-actions";

const base: ColumnDef<InvitationRow, unknown>[] = [
  { accessorKey: "projectName", header: "Dự án", meta: { label: "Dự án" }, enableHiding: false, cell: ({ row: { original: r } }) => (r.responseId ? <Link className="font-medium text-accent-foreground hover:underline" href={`/khao-sat/phan-hoi/${r.responseId}`}>{r.projectName}</Link> : <span className="font-medium">{r.projectName}</span>) },
  { accessorKey: "customerName", header: "Khách hàng", meta: { label: "Khách hàng" } },
  { accessorKey: "contactName", header: "Người nhận", meta: { label: "Người nhận" } },
  { accessorKey: "periodLabel", header: "Kỳ", meta: { label: "Kỳ" } },
  { accessorKey: "sentAt", header: "Gửi lúc", meta: { label: "Gửi lúc" }, cell: ({ row }) => formatDateTime(row.original.sentAt) },
  { accessorKey: "state", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row }) => <StatusChip {...INVITATION_STATE_META[row.original.state]} /> },
];
const result: ColumnDef<InvitationRow, unknown>[] = [
  { id: "pass", accessorFn: (r) => (r.pass === null ? "" : r.pass ? "pass" : "fail"), header: "Kết quả", meta: { label: "Kết quả" }, cell: ({ row: { original: r } }) => (r.pass === null ? "—" : <StatusChip {...PASS_META[r.pass ? "pass" : "fail"]} detail={r.failed > 0 ? `${r.failed} câu` : undefined} />) },
  { accessorKey: "openItems", header: "Việc đang mở", meta: { label: "Việc đang mở", numeric: true } },
];
const manage: ColumnDef<InvitationRow, unknown>[] = [
  { accessorKey: "expiresAt", header: "Hạn trả lời", meta: { label: "Hạn trả lời" }, cell: ({ row }) => formatDateTime(row.original.expiresAt) },
  { id: "thao-tac", header: () => <span className="sr-only">Thao tác</span>, enableSorting: false, enableHiding: false, cell: ({ row }) => <InvitationActions row={row.original} /> },
];

export function InvitationTable({ rows, mode }: { rows: InvitationRow[]; mode: "summary" | "manage" | "read" }) {
  const columns = [...base, ...(mode === "summary" ? result : []), ...(mode === "manage" ? manage : [])];
  return <DataTable<InvitationRow> tableId={`khao-sat-${mode}`} label="Danh sách khảo sát" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.projectName} ${r.customerName} ${r.contactName}`} searchPlaceholder="Tìm dự án, khách hàng"
    facets={[{ columnId: "state", title: "Trạng thái", options: Object.entries(INVITATION_STATE_META).map(([value, m]) => ({ value, label: m.label })) }, ...(mode === "summary" ? [{ columnId: "pass", title: "Kết quả", options: Object.entries(PASS_META).map(([value, m]) => ({ value, label: m.label })) }] : [])]} />;
}
```

`src/app/(admin)/khao-sat/page.tsx`:

```tsx
import { MessageSquareHeart } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { surveySummary } from "@/lib/data/surveys";
import { can } from "@/lib/domain/permissions";
import { periodLabel } from "@/lib/domain/survey";
import { InvitationTable } from "./invitation-table";
import { SurveyTabs } from "./survey-tabs";

export const metadata = { title: "Khảo sát khách hàng" };

export default async function SurveyPage({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const { ky } = await searchParams;
  const ctx = await getCtx("survey.read");
  const s = surveySummary(ctx, { period: ky });
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description="Kết quả đánh giá dịch vụ của khách hàng. Câu Không đạt tự thành việc cần xử lý." />
      <SurveyTabs active="tong-hop" manage={can(ctx.user, "survey.manage")} />
      {!s.period ? <EmptyState icon={MessageSquareHeart} title="Chưa gửi khảo sát nào" description="Khảo sát gửi theo lịch sẽ hiện ở đây." /> : (<>
        <UrlSelect param="ky" label="Kỳ khảo sát" value={s.period} options={s.periods.map((p) => ({ value: p, label: periodLabel(p) }))} />
        <KpiStrip label="Kết quả kỳ này" items={[
          { id: "tra-loi", label: "Đã trả lời", value: `${s.answered}/${s.sent}`, primary: true }, { id: "dat", label: "Đạt", value: String(s.passed) },
          { id: "khong-dat", label: "Không đạt", value: String(s.failed), tone: "missed", alert: s.failed > 0 }, { id: "viec-mo", label: "Việc đang mở", value: String(s.rows.reduce((n, r) => n + r.openItems, 0)) },
        ]} />
        <InvitationTable rows={s.rows} mode="summary" />
        <SectionCard id="theo-muc-tieu" title="Kết quả theo mục tiêu" description="Chỉ tính các câu hỏi riêng từng mục tiêu.">
          <SimpleTable caption="Kết quả theo mục tiêu" columns={["Mục tiêu", "Chi nhánh", "Câu đạt", "Câu không đạt", "Việc đang mở"]} empty="Chưa có khách hàng nào trả lời trong kỳ này." rows={s.sites.map((x) => ({ key: x.siteId, cells: [x.siteName, x.branchName, x.passed, x.failed, x.openItems] }))} />
        </SectionCard>
      </>)}
    </>
  );
}
```

`src/app/(admin)/khao-sat/lan-gui/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { getCtx } from "@/lib/data/context";
import { listInvitations } from "@/lib/data/surveys";
import { can } from "@/lib/domain/permissions";
import { RunSchedulesButton } from "../invitation-actions";
import { InvitationTable } from "../invitation-table";
import { SurveyTabs } from "../survey-tabs";

export const metadata = { title: "Lần gửi khảo sát" };

export default async function InvitationsPage() {
  const ctx = await getCtx("survey.read");
  const manage = can(ctx.user, "survey.manage");
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description="Mọi lời mời đã gửi. Bản demo không gửi email thật." actions={manage ? <RunSchedulesButton /> : undefined} />
      <SurveyTabs active="lan-gui" manage={manage} />
      <InvitationTable rows={listInvitations(ctx, {})} mode={manage ? "manage" : "read"} />
    </>
  );
}
```

- [ ] **Step 4: Lịch gửi, mẫu, chi tiết phản hồi**

`src/app/(admin)/khao-sat/lich/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { listSchedules, scheduleOptions } from "@/lib/data/surveys";
import { formatDateTime } from "@/lib/domain/format";
import { SURVEY_SEND_HOUR, TRIGGER_LABEL } from "@/lib/domain/survey";
import { SurveyTabs } from "../survey-tabs";
import { ScheduleDialog, ScheduleToggle } from "./schedule-form";

export const metadata = { title: "Lịch gửi khảo sát" };

export default async function SchedulesPage() {
  const ctx = await getCtx("survey.manage");
  const rows = listSchedules(ctx);
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description={`Lịch hằng tháng gửi lúc ${SURVEY_SEND_HOUR}. Người nhận là liên hệ bật Nhận khảo sát trong hồ sơ khách hàng.`} actions={<ScheduleDialog options={scheduleOptions(ctx)} />} />
      <SurveyTabs active="lich" manage />
      <SimpleTable caption="Lịch gửi khảo sát" columns={["Lịch", "Thời điểm gửi", "Phạm vi", "Mẫu", "Hạn trả lời", "Người nhận", "Gửi gần nhất", "Đang bật"]} empty="Chưa có lịch gửi nào." rows={rows.map((s) => ({ key: s.id, cells: [
        <span key="n" className="font-medium">{s.name}</span>, s.triggerType === "periodic" ? `Ngày ${s.dayOfMonth} hằng tháng` : TRIGGER_LABEL.project_end, s.scopeLabel, s.templateName, `${s.responseDays} ngày`,
        s.recipients === 0 ? <span key="r" className="text-warning-fg">Chưa có người nhận</span> : <span key="r" className="tabular">{s.recipients}</span>, s.lastSentAt ? formatDateTime(s.lastSentAt) : "Chưa gửi", <ScheduleToggle key="t" id={s.id} name={s.name} active={s.active} />,
      ] }))} />
    </>
  );
}
```

`src/app/(admin)/khao-sat/lich/schedule-form.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, RenderFields, type FieldSpec } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { TRIGGER_LABEL } from "@/lib/domain/survey";
import { surveyScheduleSchema } from "@/lib/domain/survey-schema";
import { createScheduleAction, setScheduleActiveAction } from "../actions";

type Options = Record<"templates" | "customers" | "projects", { value: string; label: string }[]>;

function ScheduleForm({ options }: { options: Options }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({
    resolver: zodResolver(surveyScheduleSchema as never) as unknown as Resolver<FieldValues>,
    defaultValues: { name: "", templateId: options.templates.length === 1 ? options.templates[0]!.value : "", triggerType: "periodic", dayOfMonth: "1", scope: "all", customerId: "", projectId: "", responseDays: "14" },
  });
  const [trigger, scope] = useWatch({ control: form.control, name: ["triggerType", "scope"] }) as [string, string];
  const fields: FieldSpec[] = [
    { name: "name", label: "Tên lịch gửi", type: "text", required: true, span: 6 }, { name: "templateId", label: "Mẫu khảo sát", type: "select", required: true, options: options.templates, span: 6 },
    { name: "triggerType", label: "Thời điểm gửi", type: "select", required: true, options: Object.entries(TRIGGER_LABEL).map(([value, label]) => ({ value, label })) },
    ...(trigger === "periodic" ? [{ name: "dayOfMonth", label: "Ngày gửi trong tháng", type: "number", required: true, hint: "Từ 1 đến 28" } satisfies FieldSpec] : []),
    { name: "scope", label: "Phạm vi", type: "select", required: true, options: [{ value: "all", label: "Mọi dự án" }, { value: "customer", label: "Một khách hàng" }, { value: "project", label: "Một dự án" }] },
    ...(scope === "customer" ? [{ name: "customerId", label: "Khách hàng", type: "select", required: true, options: options.customers } satisfies FieldSpec] : []),
    ...(scope === "project" ? [{ name: "projectId", label: "Dự án", type: "select", required: true, options: options.projects } satisfies FieldSpec] : []),
    { name: "responseDays", label: "Hạn trả lời (ngày)", type: "number", required: true, hint: "Từ 3 đến 30 ngày" },
  ];
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit(() => start(async () => {
      const v = form.getValues();
      // Trường đang ẩn không gửi giá trị cũ lên
      const res = await createScheduleAction({ ...v, dayOfMonth: trigger === "periodic" ? v.dayOfMonth : "", customerId: scope === "customer" ? v.customerId : "", projectId: scope === "project" ? v.projectId : "" });
      if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors, fields.map((f) => f.name)); else toast.error(res.error); return; }
      toast.success(res.data.sent > 0 ? `Đã tạo lịch và gửi ${res.data.sent} khảo sát` : "Đã tạo lịch gửi");
      close();
      router.refresh();
    }))}>
      <RenderFields fields={fields} form={form} />
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={pending} onClick={close}>Hủy</Button><Button type="submit" disabled={pending}>Lưu lịch gửi</Button></div>
    </form>
  );
}

export function ScheduleDialog({ options }: { options: Options }) {
  return <FormDialog title="Tạo lịch gửi" description="Nếu ngày gửi là hôm nay và đã qua 08:00, khảo sát gửi ngay." trigger={<Button>Tạo lịch gửi</Button>}><ScheduleForm options={options} /></FormDialog>;
}

export function ScheduleToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return <input type="checkbox" className="size-5 accent-primary" aria-label={`Bật lịch ${name}`} checked={active} disabled={pending} onChange={() => start(async () => {
    const res = await setScheduleActiveAction(id, !active);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(active ? "Đã tắt lịch gửi" : "Đã bật lịch gửi");
    router.refresh();
  })} />;
}
```

`src/app/(admin)/khao-sat/mau/page.tsx`:

```tsx
import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listTemplates } from "@/lib/data/surveys";
import { formatDate } from "@/lib/domain/format";
import { SurveyTabs } from "../survey-tabs";

export const metadata = { title: "Mẫu khảo sát" };

export default async function TemplatesPage() {
  const ctx = await getCtx("survey.manage");
  return (
    <>
      <PageHeader title="Khảo sát khách hàng" description="Sửa mẫu đã gửi sẽ tạo phiên bản mới. Phản hồi cũ giữ câu hỏi cũ." actions={<Button asChild><Link href="/khao-sat/mau/moi">Tạo mẫu</Link></Button>} />
      <SurveyTabs active="mau" manage />
      <SimpleTable caption="Mẫu khảo sát" columns={["Mẫu", "Phiên bản", "Số câu hỏi", "Ngày tạo", "Trạng thái"]} empty="Chưa có mẫu nào." rows={listTemplates(ctx).map((t) => ({ key: t.id, cells: [
        <Link key="n" className="font-medium text-accent-foreground hover:underline" href={`/khao-sat/mau/${t.id}`}>{t.name}</Link>, <span key="v" className="tabular">{t.version}</span>, <span key="q" className="tabular">{t.questions.length}</span>, formatDate(t.createdAt), t.active ? "Đang dùng" : "Phiên bản cũ",
      ] }))} />
    </>
  );
}
```

`src/app/(admin)/khao-sat/mau/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getTemplate } from "@/lib/data/surveys";
import { SURVEY_QUESTION_LABEL } from "@/lib/domain/survey";
import { TemplateForm } from "./template-form";

export const metadata = { title: "Soạn mẫu khảo sát" };

/** id = "moi" → tạo mẫu mới */
export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const ctx = await getCtx("survey.manage");
  const t = id === "moi" ? null : guardPage(() => getTemplate(ctx, id));
  const back = <Link className="text-sm text-accent-foreground underline" href="/khao-sat/mau">Mẫu khảo sát</Link>;
  if (t && !t.active) {
    return (<>{back}<PageHeader title={t.name} description={`Phiên bản ${t.version}, chỉ để xem.`} />
      <SimpleTable caption="Câu hỏi" columns={["Câu hỏi", "Kiểu trả lời", "Hỏi từng mục tiêu", "Bắt buộc"]} empty="" rows={t.questions.map((q) => ({ key: q.id, cells: [q.content, SURVEY_QUESTION_LABEL[q.questionType], q.perSite ? "Có" : "Không", q.required ? "Có" : "Không"] }))} /></>);
  }
  return (
    <>
      {back}
      <PageHeader title={t ? t.name : "Tạo mẫu khảo sát"} description={t ? `Phiên bản ${t.version}. Cần ít nhất 1 câu Đạt / Không đạt bắt buộc để tính kết quả.` : "Cần ít nhất 1 câu Đạt / Không đạt bắt buộc để tính kết quả."} />
      <TemplateForm key={t ? `${t.id}-${t.questions.map((q) => q.id).join()}` : "moi"} id={t?.id ?? null} name={t?.name ?? ""}
        questions={t?.questions.map(({ questionType, content, perSite, required }) => ({ questionType, content, perSite, required })) ?? [{ questionType: "pass_fail", content: "", perSite: false, required: true }]} />
    </>
  );
}
```

`src/app/(admin)/khao-sat/mau/[id]/template-form.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { StickySaveBar } from "@/components/patterns/sticky-save-bar";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SURVEY_QUESTION_LABEL } from "@/lib/domain/survey";
import { surveyTemplateSchema } from "@/lib/domain/survey-schema";
import type { SurveyQuestionType } from "@/lib/domain/types";
import { saveTemplateAction } from "../../actions";

interface Values { name: string; questions: { questionType: SurveyQuestionType; content: string; perSite: boolean; required: boolean }[] }

export function TemplateForm({ id, ...defaults }: Values & { id: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(surveyTemplateSchema as never) as unknown as Resolver<Values>, defaultValues: defaults });
  const list = useFieldArray({ control: form.control, name: "questions" });
  const { errors, isDirty } = form.formState;
  useUnsavedWarning(isDirty && !pending);
  const groupError = errors.questions?.root?.message ?? errors.questions?.message;
  const submit = form.handleSubmit(() => start(async () => {
    const res = await saveTemplateAction(id, form.getValues() as unknown as Record<string, unknown>);
    if (!res.ok) { toast.error(res.fieldErrors?.questions ?? res.error); return; }
    toast.success(`Đã lưu mẫu phiên bản ${res.data.version}`);
    form.reset(form.getValues());
    if (res.data.id === id) router.refresh(); else router.replace(`/khao-sat/mau/${res.data.id}`);
  }));
  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <Field label="Tên mẫu" htmlFor="name" required error={errors.name?.message} className="max-w-xl"><Input id="name" aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "name-loi" : undefined} {...form.register("name")} /></Field>
      <ol className="surface-frame divide-y">
        {list.fields.map((f, i) => {
          const error = errors.questions?.[i]?.content?.message;
          return (
            <li key={f.id} data-testid="cau-hoi-mau" className="grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_180px_auto_auto] lg:items-end">
              <Field label={`Câu ${i + 1}`} htmlFor={`cau-${i}`} required error={error}><Input id={`cau-${i}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `cau-${i}-loi` : undefined} {...form.register(`questions.${i}.content`)} /></Field>
              <Field label={`Kiểu trả lời câu ${i + 1}`} htmlFor={`kieu-${i}`} required><select id={`kieu-${i}`} className={selectClass} {...form.register(`questions.${i}.questionType`)}>{Object.entries(SURVEY_QUESTION_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <div className="flex h-10 items-center gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" {...form.register(`questions.${i}.perSite`)} />Hỏi từng mục tiêu</label>
                <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" {...form.register(`questions.${i}.required`)} />Bắt buộc</label>
              </div>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa câu ${i + 1} lên`} disabled={i === 0} onClick={() => list.move(i, i - 1)}><ArrowUp aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Đưa câu ${i + 1} xuống`} disabled={i === list.fields.length - 1} onClick={() => list.move(i, i + 1)}><ArrowDown aria-hidden className="size-4" /></Button>
                <Button type="button" variant="ghost" size="icon" aria-label={`Xóa câu ${i + 1}`} disabled={list.fields.length === 1} onClick={() => list.remove(i)}><Trash2 aria-hidden className="size-4" /></Button>
              </div>
            </li>
          );
        })}
      </ol>
      {groupError && <p role="alert" className="text-sm text-destructive">{groupError}</p>}
      <Button type="button" variant="outline" disabled={list.fields.length >= 20} onClick={() => list.append({ questionType: "pass_fail", content: "", perSite: false, required: true })}><Plus aria-hidden className="size-4" />Thêm câu hỏi</Button>
      <StickySaveBar visible={isDirty} saving={pending} submitLabel="Lưu mẫu" onCancel={() => form.reset(defaults)} />
    </form>
  );
}
```

`src/app/(admin)/khao-sat/phan-hoi/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { ActionItemList } from "@/components/patterns/action-item-list";
import { PASS_META } from "@/components/patterns/business-status";
import { RecordHeader, RecordLayout } from "@/components/patterns/record-layout";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getResponse } from "@/lib/data/surveys";
import { formatDateTime } from "@/lib/domain/format";

export const metadata = { title: "Phản hồi khảo sát" };

const wrap = (t: string) => <span className="block min-w-[16rem] whitespace-normal">{t}</span>;

export default async function ResponsePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("survey.read");
  const d = guardPage(() => getResponse(ctx, decodeURIComponent(id)));
  const failed = d.answers.filter((a) => a.pass === false);
  const header = <RecordHeader title={`Phản hồi khảo sát: ${d.projectName}`} subtitle={<><Link className="text-accent-foreground underline" href={`/khach-hang/${d.customerId}`}>{d.customerName}</Link> · {d.periodLabel}</>} chips={<StatusChip {...PASS_META[d.pass ? "pass" : "fail"]} />}
    stats={[{ id: "nguoi", label: "Người trả lời", value: d.contactName }, { id: "luc", label: "Trả lời lúc", value: formatDateTime(d.submittedAt) }, { id: "khong-dat", label: "Câu không đạt", value: String(failed.length), tone: failed.length > 0 ? "danger" : "default", href: failed.length > 0 ? "#viec" : undefined }]} />;
  const content = (<>
    <SectionCard id="tra-loi" title="Câu trả lời"><SimpleTable caption="Câu trả lời" columns={["Câu hỏi", "Mục tiêu", "Trả lời", "Vấn đề"]} empty="Không có câu trả lời." rows={d.answers.map((a) => ({ key: a.id, cells: [
      wrap(a.question), a.siteName ?? "Toàn dự án", a.pass !== null ? <StatusChip key="p" {...PASS_META[a.pass ? "pass" : "fail"]} /> : a.rating !== null ? `${a.rating}/5` : a.comment ? wrap(a.comment) : "—", a.questionType !== "text" && a.comment ? wrap(a.comment) : "—",
    ] }))} /></SectionCard>
    <SectionCard id="y-kien" title="Ý kiến chung"><p className="text-sm whitespace-pre-line">{d.generalComment || "Không có ý kiến."}</p></SectionCard>
    <SectionCard id="viec" title="Việc khắc phục" description="Tạo tự động từ các câu Không đạt."><ActionItemList items={d.items} empty="Không có việc khắc phục." showSite /></SectionCard>
  </>);
  return <RecordLayout header={header} tabs={[{ value: "phan-hoi", label: "Phản hồi", content }]} activity={d.activity} users={d.userNames} />;
}
```

- [ ] **Step 5: Trang khách hàng (test component trước)**

`tests/component/survey-form.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { SurveyForm } from "@/app/s/[token]/survey-form";
import type { SurveyQuestion } from "@/lib/domain/types";

const submit = vi.fn<(token: string, values: unknown) => Promise<unknown>>(async () => ({ ok: true, data: { pass: false } }));
vi.mock("@/app/s/[token]/actions", () => ({ submitSurveyAction: (t: string, v: unknown) => submit(t, v) }));
beforeEach(() => submit.mockClear());

const questions: SurveyQuestion[] = [
  { id: "sq-1", seq: 1, questionType: "pass_fail", content: "Giờ trực đúng", perSite: true, required: true },
  { id: "sq-2", seq: 2, questionType: "text", content: "Đề nghị", perSite: false, required: false },
];
const sites = [{ id: "s-1", name: "Tòa A" }, { id: "s-2", name: "Tòa B" }];
const group = (name: string) => within(screen.getByRole("radiogroup", { name }));

it("hỏi từng mục tiêu; Không đạt mở ô nêu vấn đề và bắt buộc nhập", async () => {
  render(<SurveyForm token="tok" questions={questions} sites={sites} />);
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findAllByText("Chọn câu trả lời")).toHaveLength(2);
  await userEvent.click(group("Giờ trực đúng, Tòa A").getByRole("radio", { name: "Đạt" }));
  await userEvent.click(group("Giờ trực đúng, Tòa B").getByRole("radio", { name: "Không đạt" }));
  expect(screen.queryByLabelText("Vấn đề chưa đạt tại Tòa A")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findByText("Nêu vấn đề chưa đạt (ít nhất 5 ký tự)")).toBeVisible();
  expect(submit).not.toHaveBeenCalled();
  await userEvent.type(screen.getByLabelText("Vấn đề chưa đạt tại Tòa B"), "Đổi ca trễ 20 phút");
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(submit).toHaveBeenCalledWith("tok", { answers: { "sq-1__s-1": { value: "pass", comment: "" }, "sq-1__s-2": { value: "fail", comment: "Đổi ca trễ 20 phút" }, "sq-2": { value: "", comment: "" } }, generalComment: "" });
  expect(await screen.findByText(/Đã nhận đánh giá của Quý khách/)).toBeVisible();
});

it("link hết hiệu lực lúc gửi thì báo lỗi, giữ nội dung đã nhập", async () => {
  submit.mockResolvedValueOnce({ ok: false, error: "Link không còn hiệu lực." });
  render(<SurveyForm token="tok" questions={[questions[1]!]} sites={sites} />);
  await userEvent.type(screen.getByLabelText("Đề nghị"), "Thêm đèn");
  await userEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  expect(await screen.findByText("Link không còn hiệu lực.")).toBeVisible();
  expect(screen.getByLabelText("Đề nghị")).toHaveValue("Thêm đèn");
});
```

Chạy `corepack pnpm test tests/component/survey-form.test.tsx` → FAIL. Viết:

`src/app/s/layout.tsx`:

```tsx
import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function SurveyLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <main id="noi-dung" className="mx-auto max-w-2xl px-4 py-6">{children}</main>
    </div>
  );
}
```

`src/app/s/[token]/not-found.tsx`:

```tsx
import { COMPANY } from "@/lib/domain/company";

export default function LinkInvalid() {
  return (
    <header className="space-y-1">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
      <h1 className="text-title">Link không còn hiệu lực</h1>
      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {COMPANY.name} qua số {COMPANY.hotline} để nhận link mới.</p>
    </header>
  );
}
```

`src/app/s/[token]/actions.ts`:

```ts
"use server";
import type { ActionResult } from "@/lib/data/errors";
import { submitPublicSurvey } from "@/lib/data/surveys";
import type { PublicSurveyInput } from "@/lib/domain/survey-schema";
import { getDb, getNow } from "@/lib/mock/store";

/**
 * Khách hàng không đăng nhập: quyền nằm ở token, hàm data kiểm token và dữ liệu.
 * Không revalidate: trang này và các trang quản trị đều render động, còn làm mới ngay sẽ thay lời cảm ơn trong SurveyForm.
 */
export async function submitSurveyAction(token: string, values: PublicSurveyInput): Promise<ActionResult<{ pass: boolean }>> {
  return submitPublicSurvey(getDb(), token, values, getNow());
}
```

`src/app/s/[token]/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { answeredMessage, getPublicSurvey } from "@/lib/data/surveys";
import { COMPANY } from "@/lib/domain/company";
import { formatDateTime } from "@/lib/domain/format";
import { getDb, getNow } from "@/lib/mock/store";
import { SurveyForm } from "./survey-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Đánh giá dịch vụ bảo vệ" };

export default async function PublicSurveyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = getPublicSurvey(getDb(), token, getNow());
  if (!s) notFound();
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">{COMPANY.name}</p>
        <h1 className="text-title">{s.state === "open" ? "Đánh giá dịch vụ bảo vệ" : "Cảm ơn Quý khách"}</h1>
        <p className="text-sm text-muted-foreground">{s.projectName}{s.state === "open" && ` · ${s.period}`}</p>
      </header>
      {s.state === "answered" ? <p>{answeredMessage(s.submittedAt)} Cần bổ sung ý kiến, gọi {COMPANY.hotline}.</p> : (<>
        <p>Kính gửi {s.contactName}. Khảo sát mất khoảng 2 phút, trả lời trước {formatDateTime(s.expiresAt)}.</p>
        <SurveyForm token={token} questions={s.questions} sites={s.sites} />
      </>)}
    </div>
  );
}
```

`src/app/s/[token]/survey-form.tsx`:

```tsx
"use client";
import { useMemo, useState, useTransition } from "react";
import { useForm, useWatch, type Control, type FieldError, type Resolver, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { answerKey, publicSurveySchema, type PublicSurveyInput } from "@/lib/domain/survey-schema";
import type { SurveyQuestion } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { submitSurveyAction } from "./actions";

type Form = UseFormReturn<PublicSurveyInput>;
interface Props { token: string; questions: SurveyQuestion[]; sites: { id: string; name: string }[] }

function ErrorText({ id, error }: { id: string; error?: FieldError }) {
  return error ? <p id={id} role="alert" className="text-sm text-destructive">{error.message}</p> : null;
}

/** Một ô trả lời: câu toàn dự án có 1 ô, câu theo mục tiêu có 1 ô cho mỗi mục tiêu */
function Answer({ form, control, q, fieldKey, label, siteName }: { form: Form; control: Control<PublicSurveyInput>; q: SurveyQuestion; fieldKey: string; label: string; siteName?: string }) {
  const value = useWatch({ control, name: `answers.${fieldKey}.value` });
  const errors = form.formState.errors.answers?.[fieldKey];
  const valueId = `${fieldKey}-gia-tri`;
  const commentId = `${fieldKey}-van-de`;
  if (q.questionType === "text") {
    return (
      <div className="space-y-1"><Textarea id={valueId} rows={3} aria-label={label} aria-invalid={errors?.value ? true : undefined} aria-describedby={errors?.value ? `${valueId}-loi` : undefined} {...form.register(`answers.${fieldKey}.value`)} />
        <ErrorText id={`${valueId}-loi`} error={errors?.value as FieldError | undefined} /></div>
    );
  }
  const options = q.questionType === "pass_fail" ? [{ value: "pass", label: "Đạt" }, { value: "fail", label: "Không đạt" }] : ["1", "2", "3", "4", "5"].map((v) => ({ value: v, label: v }));
  return (
    <div className="space-y-2">
      {siteName && <p aria-hidden className="text-sm">{siteName}</p>}
      <div role="radiogroup" aria-label={label} aria-invalid={errors?.value ? true : undefined} aria-describedby={errors?.value ? `${valueId}-loi` : undefined} className={cn("grid gap-2", q.questionType === "pass_fail" ? "grid-cols-2" : "grid-cols-5")}>
        {options.map((o) => (
          <label key={o.value} className="flex min-h-12 items-center justify-center rounded-md border border-input px-3 has-checked:border-primary has-checked:bg-accent has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" className="sr-only" value={o.value} {...form.register(`answers.${fieldKey}.value`)} />{o.label}
          </label>
        ))}
      </div>
      <ErrorText id={`${valueId}-loi`} error={errors?.value as FieldError | undefined} />
      {value === "fail" && (
        <div className="space-y-1"><label htmlFor={commentId} className="text-sm font-medium">Vấn đề chưa đạt{siteName && ` tại ${siteName}`}</label>
          <Textarea id={commentId} rows={2} aria-invalid={errors?.comment ? true : undefined} aria-describedby={errors?.comment ? `${commentId}-loi` : undefined} {...form.register(`answers.${fieldKey}.comment`)} />
          <ErrorText id={`${commentId}-loi`} error={errors?.comment as FieldError | undefined} /></div>
      )}
    </div>
  );
}

export function SurveyForm({ token, questions, sites }: Props) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const resolver = useMemo(() => zodResolver(publicSurveySchema(questions, sites.map((s) => s.id)) as never) as unknown as Resolver<PublicSurveyInput>, [questions, sites]);
  const form = useForm<PublicSurveyInput>({
    resolver, defaultValues: { answers: Object.fromEntries(questions.flatMap((q) => (q.perSite ? sites.map((s) => s.id) : [null]).map((id) => [answerKey(q.id, id), { value: "", comment: "" }]))), generalComment: "" },
  });
  if (done) return <p role="status" className="surface-frame p-4">Đã nhận đánh giá của Quý khách. Các vấn đề chưa đạt đã chuyển tới người phụ trách để xử lý.</p>;
  return (
    <form noValidate className="space-y-8" onSubmit={form.handleSubmit(() => start(async () => {
      setFailure(null);
      const res = await submitSurveyAction(token, form.getValues());
      if (res.ok) setDone(true);
      else if (res.fieldErrors) Object.entries(res.fieldErrors).forEach(([k, m]) => form.setError(k as never, { message: m }));
      else setFailure(res.error);
    }))}>
      {questions.map((q) => (
        <fieldset key={q.id} data-testid="cau-khao-sat" className="space-y-3">
          <legend className="mb-2 font-medium">{q.seq}. {q.content}{!q.required && <span className="font-normal text-muted-foreground"> (không bắt buộc)</span>}{q.questionType === "rating" && <span className="block text-sm font-normal text-muted-foreground">1 là rất không hài lòng, 5 là rất hài lòng.</span>}</legend>
          {q.perSite ? sites.map((s) => <Answer key={s.id} form={form} control={form.control} q={q} fieldKey={answerKey(q.id, s.id)} label={`${q.content}, ${s.name}`} siteName={s.name} />)
            : <Answer form={form} control={form.control} q={q} fieldKey={answerKey(q.id, null)} label={q.content} />}
        </fieldset>
      ))}
      <div className="space-y-2"><label htmlFor="generalComment" className="font-medium">Ý kiến khác<span className="font-normal text-muted-foreground"> (không bắt buộc)</span></label><Textarea id="generalComment" rows={3} {...form.register("generalComment")} /></div>
      {failure && <p role="alert" className="text-destructive">{failure}</p>}
      {form.formState.isSubmitted && !form.formState.isValid && <p role="status" className="text-destructive">Còn câu chưa trả lời đúng. Xem các câu báo lỗi ở trên.</p>}
      <Button type="submit" disabled={pending} className="h-12 w-full text-base">{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}Gửi đánh giá</Button>
    </form>
  );
}
```

Chạy lại → PASS (2 test).

- [ ] **Step 6: E2E theo nghiệp vụ**

`tests/e2e/survey.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("tạo lịch → lời mời trong hộp thư → khách trả lời Không đạt → việc tới quản lý", async ({ page, browser }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/khao-sat/lich");
  await page.getByRole("button", { name: "Tạo lịch gửi" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên lịch gửi").fill("Khảo sát Hòa Bình");
  await dialog.getByLabel("Ngày gửi trong tháng").fill("10");
  await dialog.getByLabel("Phạm vi").selectOption("customer");
  await dialog.getByRole("button", { name: "Lưu lịch gửi" }).click();
  await expect(dialog.locator("#customerId-loi")).toHaveText("Chọn khách hàng");
  await dialog.getByLabel("Khách hàng").selectOption({ label: "Hòa Bình Mart (demo)" });
  await dialog.getByRole("button", { name: "Lưu lịch gửi" }).click();
  await expect(page.getByText("Đã tạo lịch và gửi 1 khảo sát")).toBeVisible();

  await page.goto("/khao-sat/lan-gui");
  await page.getByRole("row", { name: /Hòa Bình.*Chờ trả lời/ }).getByRole("button", { name: /Xem thư/ }).click();
  const href = await page.getByTestId("thu-di").getByRole("link", { name: "Mở link trong thư" }).getAttribute("href");

  // Khách mở link ở trình duyệt khác, không đăng nhập
  const guest = await browser.newContext();
  const survey = await guest.newPage();
  await survey.goto(href!);
  await expect(survey.getByRole("heading", { level: 1, name: "Đánh giá dịch vụ bảo vệ" })).toBeVisible();
  for (const g of await survey.getByRole("radiogroup").all()) {
    const label = (await g.getAttribute("aria-label"))!;
    await g.getByText(label === "Mức hài lòng chung" ? "3" : label.startsWith("Quân số") && label.includes("Cầu Giấy") ? "Không đạt" : "Đạt", { exact: true }).click();
  }
  await survey.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(survey.getByText("Nêu vấn đề chưa đạt (ít nhất 5 ký tự)")).toBeVisible();
  await survey.getByLabel(/Vấn đề chưa đạt tại Hòa Bình Mart Cầu Giấy/).fill("Đổi ca trễ 20 phút, cửa kho không người trực");
  await survey.getByRole("button", { name: "Gửi đánh giá" }).click();
  await expect(survey.getByText(/Đã nhận đánh giá của Quý khách/)).toBeVisible();
  await survey.reload();
  await expect(survey.getByRole("heading", { level: 1, name: "Cảm ơn Quý khách" })).toBeVisible();
  await expect(survey.getByText("Đổi ca trễ 20 phút")).toHaveCount(0);
  await guest.close();

  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khao-sat");
  const row = page.getByRole("row", { name: /Hòa Bình.*Không đạt/ });
  await expect(row).toContainText("1 câu");
  const site = page.locator("#theo-muc-tieu").getByRole("row", { name: /Hòa Bình Mart Cầu Giấy/ });
  await expect(site.getByRole("cell")).toHaveText([/Cầu Giấy/, "Chi nhánh Hà Nội", "3", "1", "1"]);
  await row.getByRole("link").click();
  const work = page.locator("#viec");
  await expect(work).toContainText("Khắc phục: Quân số và giờ trực đúng thỏa thuận");
  await expect(work).toContainText("Đổi ca trễ 20 phút, cửa kho không người trực");
  await work.getByRole("button", { name: /^Bắt đầu/ }).click();
  await expect(work).toContainText("Đang xử lý");
});

test("link thu hồi, đã trả lời và sai", async ({ page }) => {
  await page.goto(`/s/${DEMO_TOKENS.surveyAnswered}`);
  await expect(page.getByText(/Khảo sát đã được trả lời lúc/)).toBeVisible();
  await expect(page.getByText("Duy trì như hiện tại.")).toHaveCount(0);
  expect((await page.goto("/s/khong-phai-link-dung-1234"))!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Link không còn hiệu lực" })).toBeVisible();
  await loginAs(page, IDS.users.admin);
  await page.goto("/khao-sat/lan-gui");
  await page.getByRole("button", { name: /Thu hồi link của Trần Minh Khôi/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Thu hồi" }).click();
  await expect(page.getByText("Đã thu hồi link khảo sát")).toBeVisible();
  expect((await page.goto(`/s/${DEMO_TOKENS.surveyOpen}`))!.status()).toBe(404);
});

test("sửa mẫu tạo phiên bản 2; quản lý không vào được mẫu và lịch", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto(`/khao-sat/mau/${DOT2.surveyTemplate}`);
  await page.getByRole("button", { name: "Thêm câu hỏi" }).click();
  await page.getByLabel(/^Câu 6/).fill("Bàn giao ca đầy đủ");
  await page.getByRole("button", { name: "Lưu mẫu" }).click();
  await expect(page.getByText(/^Phiên bản 2\./)).toBeVisible();
  await expect(page.getByTestId("cau-hoi-mau")).toHaveCount(6);
  await page.goto("/khao-sat/mau");
  await expect(page.getByRole("row", { name: /Phiên bản cũ/ })).toHaveCount(1);
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/khao-sat/lich");
  await expect(page).toHaveURL(/\/khong-co-quyen$/);
});
```

Chạy: `E2E_PORT=3147 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=desktop tests/e2e/survey.spec.ts`. Kỳ vọng: 3 PASS.

- [ ] **Step 7: Gate và commit**

Chạy gate với `E2E_PORT=3147`. Kỳ vọng: tất cả PASS.

```bash
git add -A && git commit -m "feat(khao-sat): mẫu, lịch gửi, tổng hợp và trang trả lời của khách hàng

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Quét giao diện, luồng xuyên module, gate cuối (chạy một mình, sau khi gộp Task 2–7)

**Model gợi ý:** Sonnet. **Cổng e2e:** 3148. **Worktree:** `d2-8`, tạo từ `feat/dot-2` sau khi đã gộp đủ Task 2–7.

**Files:**
- Modify: `apps/web/tests/e2e/visual-sweep.spec.ts`, `apps/web/tests/e2e/m/visual-sweep-m.spec.ts`
- Create: `apps/web/tests/e2e/m/dot2-flows.spec.ts`
- Được sửa file của Task 1–7 **chỉ khi** quét tìm ra lỗi; mỗi lỗi một commit `fix(<module>): …`, ghi nguyên nhân vào báo cáo.

**Interfaces:**
- Consumes: mọi route của Task 2–7; `DOT2`, `DEMO_TOKENS`, `IDS`; `loginAs`, `resetData`, `setClock`; `seedNow`.
- Produces: không có interface mới. Ảnh chụp nằm ở `apps/web/tests/e2e/__screenshots__/` (đã gitignore).

- [ ] **Step 1: Thêm route Đợt 2 vào hai bộ quét**

Bộ quét desktop chạy mỗi route ở 1440 và 390, sáng và tối: mã trả về, URL cuối, `h1`, axe mức serious/critical, không cuộn ngang ở 390, không lỗi console. Bộ quét mobile thêm kiểm vùng chạm ≥ 48px và chế độ tối theo hệ điều hành.

`tests/e2e/visual-sweep.spec.ts`:

```diff
@@ -3,3 +3,3 @@
 import { can } from "@/lib/domain/permissions";
-import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
+import { DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
 import { loginAs, resetData } from "./helpers";
@@ -10,2 +10,3 @@
 const firstSubmittedSlot = db.submissions.find((s) => s.slotId.includes(":2026-12-09:"))!.slotId;
+const openIncident = db.incidents.find((i) => i.status === "open")!.id;
 
@@ -27,2 +28,38 @@
   { name: "bao-cao-chi-tiet", path: "/bao-cao-ngay/dr-S01-2026-12-09", user: IDS.users.managerHn },
+  // Đợt 2
+  { name: "su-co", path: "/su-co", user: IDS.users.managerHn },
+  { name: "viec-bang", path: "/su-co?muc=viec&kieu=bang", user: IDS.users.managerHn },
+  { name: "viec-board", path: "/su-co?muc=viec", user: IDS.users.managerHn },
+  { name: "su-co-moi", path: "/su-co/moi", user: IDS.users.managerHn },
+  { name: "su-co-chi-tiet", path: `/su-co/${openIncident}`, user: IDS.users.admin },
+  { name: "bao-cao-tuan", path: "/bao-cao-tuan", user: IDS.users.managerHn },
+  { name: "bao-cao-tuan-chi-tiet", path: `/bao-cao-tuan/wr-${IDS.sites.s3}-2026-11-30`, user: IDS.users.managerHn },
+  { name: "bao-cao-tuan-mau", path: "/bao-cao-tuan/mau", user: IDS.users.admin },
+  { name: "dao-tao", path: "/dao-tao", user: IDS.users.hr },
+  { name: "lo-trinh-chi-tiet", path: `/dao-tao/lo-trinh/${DOT2.paths.newHire}`, user: IDS.users.hr },
+  { name: "khoa-hoc", path: "/dao-tao/khoa-hoc", user: IDS.users.hr },
+  { name: "khoa-hoc-noi-dung", path: `/dao-tao/khoa-hoc/${DOT2.courses.pc01}?tab=noi-dung`, user: IDS.users.hr },
+  { name: "khoa-hoc-kiem-tra", path: `/dao-tao/khoa-hoc/${DOT2.courses.pc01}?tab=kiem-tra`, user: IDS.users.hr },
+  { name: "khoa-hoc-ket-qua", path: `/dao-tao/khoa-hoc/${DOT2.courses.vh01}?tab=hoc-vien`, user: IDS.users.hr },
+  { name: "hoc-vien", path: "/dao-tao/hoc-vien", user: IDS.users.hr },
+  { name: "khach-hang", path: "/khach-hang", user: IDS.users.admin },
+  { name: "khach-hang-chi-tiet", path: "/khach-hang/c-01", user: IDS.users.managerHn },
+  { name: "khach-hang-lien-he", path: "/khach-hang/c-01?tab=lien-he", user: IDS.users.managerHn },
+  { name: "khach-hang-khao-sat", path: "/khach-hang/c-01?tab=khao-sat", user: IDS.users.managerHn },
+  { name: "du-an", path: "/muc-tieu/du-an", user: IDS.users.admin },
+  { name: "du-an-chi-tiet", path: `/muc-tieu/du-an/${IDS.projects.p1}`, user: IDS.users.managerHn },
+  { name: "muc-tieu-bao-cao", path: `/muc-tieu/${IDS.sites.s2}?tab=bao-cao`, user: IDS.users.managerHn },
+  { name: "khao-sat", path: "/khao-sat", user: IDS.users.admin },
+  { name: "khao-sat-lan-gui", path: "/khao-sat/lan-gui", user: IDS.users.admin },
+  { name: "khao-sat-lich", path: "/khao-sat/lich", user: IDS.users.admin },
+  { name: "khao-sat-mau", path: "/khao-sat/mau", user: IDS.users.admin },
+  { name: "khao-sat-soan-mau", path: `/khao-sat/mau/${DOT2.surveyTemplate}`, user: IDS.users.admin },
+  { name: "khao-sat-phan-hoi", path: "/khao-sat/phan-hoi/sr-1", user: IDS.users.managerHn },
+  { name: "m-bao-cao-tuan", path: "/m/bao-cao-tuan", user: IDS.users.commanderS1 },
+  { name: "m-bao-cao-tuan-nop", path: "/m/bao-cao-tuan/2026-11-30", user: IDS.users.commanderS1 },
+  { name: "m-khoa-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}`, user: IDS.users.guardS1 },
+  { name: "m-bai-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}/bai/ls-pc01-1`, user: IDS.users.guardS1 },
+  { name: "kh-khao-sat", path: `/s/${DEMO_TOKENS.surveyOpen}`, user: null, heading: /Đánh giá dịch vụ bảo vệ/ },
+  { name: "kh-khao-sat-da-tra-loi", path: `/s/${DEMO_TOKENS.surveyAnswered}`, user: null, heading: /Cảm ơn Quý khách/ },
+  { name: "kh-khao-sat-sai-link", path: "/s/link-khao-sat-khong-dung", user: null, status: 404, heading: /^Link không còn hiệu lực$/ },
   { name: "dang-xay-dung", path: "/hop-dong", user: IDS.users.admin },
```

`tests/e2e/m/visual-sweep-m.spec.ts`:

```diff
@@ -2,4 +2,4 @@
 import { expect, test } from "@playwright/test";
-import { IDS } from "@/lib/mock/fixtures";
-import { loginAs, resetData } from "../helpers";
+import { DOT2, IDS } from "@/lib/mock/fixtures";
+import { loginAs, resetData, setClock } from "../helpers";
 
@@ -22,2 +22,7 @@
   { name: "m-hoc-tap", path: "/m/hoc-tap", user: IDS.users.guardS1 },
+  { name: "m-khoa-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}`, user: IDS.users.guardS1 },
+  { name: "m-bai-hoc", path: `/m/hoc-tap/${DOT2.enrollmentPc01}/bai/ls-pc01-1`, user: IDS.users.guardS1 },
+  { name: "m-hom-nay-chi-huy", path: "/m", user: IDS.users.commanderS1 },
+  { name: "m-bao-cao-tuan", path: "/m/bao-cao-tuan", user: IDS.users.commanderS1 },
+  { name: "m-bao-cao-tuan-nop", path: "/m/bao-cao-tuan/2026-11-30", user: IDS.users.commanderS1 },
   { name: "m-tai-khoan", path: "/m/tai-khoan", user: IDS.users.guardS1 },
@@ -55,2 +60,30 @@
   }
+  test(`quét mobile làm bài và kết quả ${scheme}`, async ({ page, request }) => {
+    await resetData(request);
+    await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
+    await page.emulateMedia({ colorScheme: scheme });
+    await loginAs(page, IDS.users.guardS1);
+    const course = `/m/hoc-tap/${DOT2.enrollmentPc01}`;
+    for (const [i, lesson] of ["ls-pc01-1", "ls-pc01-2"].entries()) {
+      await page.goto(`${course}/bai/${lesson}`);
+      await setClock(request, `2026-12-10T21:3${i + 1}:00+07:00`);
+      await page.reload();
+      await page.getByRole("button", { name: "Hoàn thành bài" }).click();
+      await page.waitForURL((u) => !u.pathname.endsWith(lesson));
+    }
+    await page.goto(course);
+    await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
+    await expect(page.getByTestId("cau-hoi")).toHaveCount(4);
+    const check = async (name: string) => {
+      await page.screenshot({ path: `tests/e2e/__screenshots__/mobile-${name}-${scheme}.png`, fullPage: true });
+      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
+      expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
+      expect(await page.locator("main a:visible, main button:visible, main input:visible").evaluateAll(smallTargets)).toEqual([]);
+    };
+    await check("m-lam-bai");
+    await page.getByRole("button", { name: "Nộp bài" }).click();
+    await page.getByRole("button", { name: "Nộp bài" }).click();
+    await expect(page.getByTestId("ket-qua")).toBeVisible();
+    await check("m-ket-qua");
+  });
   test(`quét mobile màn chụp ${scheme}`, async ({ page, request }) => {
```

Chạy: `E2E_PORT=3148 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=desktop --project=mobile tests/e2e/visual-sweep.spec.ts tests/e2e/m/visual-sweep-m.spec.ts`. Kỳ vọng: tất cả PASS. Nếu trượt, sửa ở component gây lỗi, không nới điều kiện quét.

- [ ] **Step 2: Luồng xuyên module**

Bốn test nối nhiều module, nên không task nào trong 2–7 tự kiểm được:

1. Nhân sự giao khóa (T5) → bảo vệ thấy việc (T1), học, trượt rồi đạt (T4) → điểm hiện trong hồ sơ (T1) và danh sách học viên (T5).
2. Việc của sự cố (T2) → tự vào tồn đọng báo cáo tuần (T3) → đóng ở đó → sự cố thấy Xong (T2).
3. Kết thúc dự án (T6) → thư khảo sát cuối dự án (T7) → link trong thư mở được.
4. Ranh giới quyền của chỉ huy, bảo vệ, quản lý chi nhánh, kế toán.

`tests/e2e/m/dot2-flows.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { DOT2, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData, setClock } from "../helpers";
import { seedNow } from "../seed-expect";

const seed = seedNow();
const employeeOf = (uid: string) => seed.employees.find((e) => e.id === seed.users.find((u) => u.id === uid)!.employeeId)!;

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("nhân sự giao khóa → bảo vệ S04 thấy việc, học, trượt rồi đạt → điểm trong hồ sơ và danh sách học viên", async ({ page, request }) => {
  const guard = employeeOf(IDS.users.guardS4);
  await loginAs(page, IDS.users.hr);
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}`);
  await page.getByRole("button", { name: "Giao khóa" }).click();
  await page.getByLabel("Tìm nhân viên").fill(guard.code);
  await page.getByRole("checkbox", { name: new RegExp(guard.code) }).check();
  await page.getByRole("button", { name: "Giao", exact: true }).click();
  await expect(page.getByText("Đã giao 1 lượt")).toBeVisible();

  await loginAs(page, IDS.users.guardS4);
  await page.goto("/m");
  await page.getByRole("link", { name: /Học: Phòng cháy chữa cháy cơ bản/ }).click();
  for (const [i, lesson] of [/Nguyên nhân gây cháy/, /Sử dụng bình chữa cháy/].entries()) {
    if (i === 0) await page.getByRole("link", { name: lesson }).click();
    await expect(page.getByRole("heading", { level: 1, name: lesson })).toBeVisible();
    await setClock(request, `2026-12-10T21:3${i + 1}:00+07:00`);
    await page.reload();
    await page.getByRole("button", { name: "Hoàn thành bài" }).click();
    await expect(page.getByRole("heading", { level: 1, name: lesson })).toHaveCount(0);
  }
  const round = async (picks: string[]) => {
    await expect(page.getByTestId("cau-hoi")).toHaveCount(4);
    for (const [i, t] of picks.entries()) await page.getByTestId("cau-hoi").nth(i).getByText(t, { exact: true }).click();
    await page.getByRole("button", { name: "Nộp bài" }).click();
  };
  await page.getByRole("button", { name: "Bắt đầu làm bài" }).click();
  await round(["Dọn tài sản", "113", "Chỉ chất rắn", "Khói"]);
  await expect(page.getByRole("heading", { level: 1, name: "Chưa đạt" })).toBeVisible();
  await page.getByRole("link", { name: "Về khóa học" }).click();
  await page.getByRole("button", { name: "Làm lại" }).click();
  await round(["Báo động cho mọi người", "114", "Chất rắn, lỏng, khí và thiết bị điện", "Gốc lửa"]);
  await expect(page.getByRole("heading", { level: 1, name: "Đạt" })).toBeVisible();

  await loginAs(page, IDS.users.hr);
  await page.goto(`/nhan-su/${guard.id}?tab=dao-tao`);
  await expect(page.locator("#khoa-dao-tao").getByRole("row", { name: /Phòng cháy chữa cháy/ })).toContainText("100");
  await page.goto(`/dao-tao/khoa-hoc/${DOT2.courses.pc01}?tab=hoc-vien`);
  await expect(page.getByRole("row", { name: new RegExp(guard.fullName) })).toContainText("Đạt");
});

test("việc của sự cố chưa đóng → tự vào tồn đọng báo cáo tuần của chỉ huy → đóng ở đó → bảng việc và sự cố thấy Xong", async ({ page }) => {
  // S01 không có sự cố mở trong seed nên chỉ huy báo một sự cố trước
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/su-co/moi");
  const next = page.getByRole("button", { name: "Tiếp tục" });
  await page.getByLabel("Mục tiêu").selectOption(IDS.sites.s1);
  await page.getByLabel("Giờ xảy ra").fill("20:15");
  await next.click();
  await page.getByLabel("Loại sự cố").selectOption("Mất trộm, mất tài sản");
  await page.getByLabel("Mức độ").selectOption("medium");
  await next.click();
  await page.getByLabel("Diễn biến").fill("Mất bóng đèn hành lang B2, khu vực tối hoàn toàn.");
  for (let i = 0; i < 3; i++) await next.click();
  await page.getByRole("button", { name: "Gửi báo cáo sự cố" }).click();
  await expect(page).toHaveURL(/\/su-co\/inc-\d+$/);
  const url = page.url();
  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await page.getByRole("button", { name: "Giao việc khắc phục" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nội dung việc").fill("Sửa đèn hành lang B2");
  await dialog.getByLabel("Người xử lý").selectOption(IDS.users.commanderS1);
  await dialog.getByRole("button", { name: "Giao việc" }).click();
  await expect(page.getByText("Sửa đèn hành lang B2").first()).toBeVisible();

  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/m/bao-cao-tuan/2026-11-30");
  const backlog = page.locator('[data-testid^="ton-dong-"]');
  await expect(backlog).toHaveCount(2);
  const mine = backlog.filter({ hasText: "Sửa đèn hành lang B2" });
  await mine.getByText("Đã xử lý xong", { exact: true }).click();
  await mine.getByLabel("Kết quả xử lý").fill("Đã thay bóng và thử công tắc");
  const other = backlog.filter({ hasNotText: "Sửa đèn hành lang B2" });
  await other.getByText("Chuyển tuần sau", { exact: true }).click();
  await other.getByLabel("Lý do chuyển tuần").fill("Chờ cấp bóng mới");
  for (const g of await page.getByRole("radiogroup", { name: /^[1-4]\. / }).all()) await g.getByText("Đạt", { exact: true }).click();
  await page.getByLabel(/^5\. /).fill("2");
  await page.getByRole("radiogroup", { name: /^6\. / }).getByText("4", { exact: true }).click();
  await page.getByLabel(/^7\. /).fill("Ca trực ổn định");
  await page.getByRole("button", { name: "Nộp báo cáo" }).click();
  await expect(page).toHaveURL(/\/m\/bao-cao-tuan$/);

  await loginAs(page, IDS.users.managerHn);
  await page.goto(url);
  await expect(page.locator('[data-testid^="viec-VX-"]').filter({ hasText: "Sửa đèn hành lang B2" })).toContainText("Xong");
  await expect(page.getByText("Đã thay bóng và thử công tắc").first()).toBeVisible();
});

test("kết thúc dự án → khảo sát cuối dự án được gửi, trả lời được bằng link trong thư", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto(`/muc-tieu/du-an/${IDS.projects.p1}`);
  await page.getByRole("button", { name: "Kết thúc dự án" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Kết thúc dự án" }).click();
  await expect(page.getByText("Đã kết thúc dự án")).toBeVisible();
  await page.goto("/khao-sat?ky=END");
  await expect(page.getByTestId("kpi-tra-loi")).toContainText("0/1");
  await page.goto("/khao-sat/lan-gui");
  await page.getByRole("row", { name: /Kết thúc dự án/ }).getByRole("button", { name: /Xem thư/ }).click();
  const href = await page.getByTestId("thu-di").getByRole("link", { name: "Mở link trong thư" }).getAttribute("href");
  await page.goto(href!);
  await expect(page.getByText(/Bảo vệ tòa nhà An Phú 2026 · Kết thúc dự án/)).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: /An Phú Tower/ })).toHaveCount(2);
});

test("ranh giới quyền: chỉ huy và bảo vệ không vào màn của người khác", async ({ page }) => {
  // Bảo vệ mở trang quản trị thì về app (hành vi Đợt 1); các vai trò khác tới trang báo không có quyền
  const denied = /\/khong-co-quyen$/;
  const blocked: [string, string[], RegExp][] = [
    [IDS.users.commanderS1, ["/khao-sat", "/dao-tao", "/bao-cao-tuan/mau", `/bao-cao-tuan/wr-${IDS.sites.s3}-2026-11-30`, "/khach-hang/c-02"], denied],
    [IDS.users.guardS1, ["/su-co", "/khach-hang"], /\/m$/],
    [IDS.users.guardS1, ["/m/bao-cao-tuan"], denied],
    [IDS.users.managerHn, ["/khao-sat/mau", `/muc-tieu/du-an/${IDS.projects.p3}`, "/khach-hang/c-03"], denied],
    [IDS.users.accountant, ["/su-co", "/khao-sat", "/dao-tao"], denied],
  ];
  for (const [uid, paths, to] of blocked) {
    await loginAs(page, uid);
    for (const p of paths) { await page.goto(p); await expect(page, `${uid} ${p}`).toHaveURL(to); }
  }
});
```

Chạy: `E2E_PORT=3148 PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright corepack pnpm e2e --project=mobile tests/e2e/m/dot2-flows.spec.ts`. Kỳ vọng: 4 PASS.

- [ ] **Step 3: Xem ảnh bằng mắt**

Mở ảnh của từng route Đợt 2 (1440 sáng, 1440 tối, 390 sáng). Đối chiếu từng điểm, ghi "đạt" hoặc lỗi kèm tên ảnh vào báo cáo:

- Tối đa một nút nền xanh (`variant="default"`) mỗi màn; tối đa 4 ô số liệu.
- Ô bảng không xuống dòng, trừ cột khai `meta.wrap`; bảng hẹp cuộn trong khung của nó.
- Trạng thái luôn có chữ và dấu, không chỉ có màu.
- Không có chữ bị che bởi thanh dưới của app; nút chính của biểu mẫu dài cuộn tới được.
- Màn rỗng có một câu nói rõ vì sao rỗng và việc làm tiếp theo.
- `/s/[token]` không lộ menu quản trị, mã nội bộ, tên nhân viên bảo vệ.

- [ ] **Step 4: Soát quy ước bằng lệnh**

```bash
# Chữ màu trạng thái chỉ ở hai file được phép: kỳ vọng không in dòng nào
grep -rnE "text-status-[a-z-]+-fg" apps/web/src --include='*.tsx' --include='*.ts' | grep -vE "status-config.ts|status-chip.tsx"
# Không còn trang tạm của Task 1: kỳ vọng không in dòng nào
grep -rln "Màn đang được dựng" "apps/web/src/app/(admin)"
# Không thêm gói: kỳ vọng không in dòng nào
git diff c90d760 --stat -- apps/web/package.json pnpm-lock.yaml
```

- [ ] **Step 5: Gate cuối và commit**

Chạy gate với `E2E_PORT=3148`. Kỳ vọng: tất cả PASS. Ghi vào báo cáo: số test unit, component, e2e; danh sách lỗi đã sửa; route nào chưa xem ảnh (nếu có).

```bash
git add -A && git commit -m "test(dot-2): quét giao diện mọi màn mới và luồng xuyên module

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>"
```

Dừng ở đây. Không merge vào `main`, không push, không deploy khi chưa có phê duyệt.

---

## Tự rà soát (writing-plans self-review)

**1. Độ phủ spec**

| Yêu cầu | Task | Kiểm bằng |
|---|---|---|
| Spec 7: Sự cố & việc cần xử lý (bảng + board) | 2 | `incidents.spec.ts`, `action-board.test.tsx` |
| Spec 7: Báo cáo tuần (kèm tồn đọng), web và app | 3 | `weekly-report.spec.ts`, `m/weekly-report-app.spec.ts` |
| Spec 7: Đào tạo lộ trình/khóa/bài; đề kiểm tra + kết quả | 5 | `training-admin.spec.ts` |
| Spec 7: App Học tập (học bài + làm bài) | 4 | `m/training-app.spec.ts` |
| Spec 7: Khách hàng; Dự án & mục tiêu | 6 | `customers.spec.ts` |
| Spec 7: Khảo sát (mẫu, lịch gửi, tổng hợp) và `/s/[token]` | 7 | `survey.spec.ts` |
| 8.2 Sự cố: tạo → giao → đóng; tồn đọng chuyển tuần | 2, 3, 8 | `incidents.spec.ts`, `m/weekly-report-app.spec.ts`, `m/dot2-flows.spec.ts` |
| 8.2 Báo cáo tuần: nộp trên app, nhắc quá hạn, quản lý duyệt | 3 | `weekly-report.spec.ts`, `m/weekly-report-app.spec.ts` |
| 8.2 Đào tạo: giao → học → trượt → đạt → điểm ở hồ sơ, lý lịch | 4, 5, 8 | `m/training-app.spec.ts`, `m/dot2-flows.spec.ts` |
| 8.2 Khảo sát: gửi theo lịch → "Không đạt" → sinh việc | 7 | `survey.spec.ts` |
| 8.3, 8.4: ảnh 1440/390, sáng/tối, axe, không cuộn ngang | 8 | hai bộ quét |
| R3: kết quả đào tạo một nguồn cho R2 | 1 (Step 6) | `profiles.test.ts`, `seed-dot2.test.ts` |
| R6: gửi định kỳ và khi dự án kết thúc; xem theo dự án, mục tiêu, chi nhánh | 7 | `surveys-data.test.ts` (kết quả theo mục tiêu lọc theo phạm vi của mục tiêu, có test với mục tiêu ở TP.HCM của dự án Hà Nội) |
| R7: mẫu cấu hình được; tồn đọng theo tới khi đóng | 3 | `weekly-data.test.ts` |
| NFR-4 audit, NFR-5 cách ly khách hàng, NFR-9 dữ liệu giả | 1–7 | test data của từng module; `m/dot2-flows.spec.ts` (ranh giới quyền) |

Phần spec **không** làm trong đợt này, có chủ ý: gửi email thật, phát video và lưu tệp thật (Q11, Q18); tab Định biên và Hợp đồng dịch vụ (Q23, Q26); báo sự cố nhiều bước trên app (Q7).

**2. Quét chỗ trống.** Đã tìm `TBD`, `TODO`, "tương tự Task", "điền sau": không có. Trang tạm của Task 1 Step 10 là bước có chủ ý, Task 8 Step 4 kiểm không còn sót.

**3. Nhất quán kiểu.** Toàn bộ code trong plan được chép từ một bản nháp đã chạy trên `c90d760` cộng Task 1–7; một script đã đối chiếu từng file và từng diff của bản nháp với plan, không lệch. Các module 2–7 không import lẫn nhau, chỉ import Task 1.

**4. Giới hạn của lần kiểm thử này.** Bản nháp chứa cả 8 task cùng lúc. Chưa dựng từng worktree riêng, nên người làm vẫn phải chạy gate riêng của mỗi task. Lỗi chỉ xuất hiện khi thiếu module khác (nếu có) sẽ lộ ở gate đó.

