# Đợt 3 — Ca, công, lương, hợp đồng, hệ thống – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Trạng thái:** v0.2 – 2026-12-14. Task 1–7 đã dựng thành code chạy được trên nhánh `feat/dot-3` (8 commit từ `aec5423`), mỗi task có mục "Code đầy đủ". Kiểm đạt: `tsc --noEmit`, `eslint .`, Vitest 107 file / 819 test, `next build`. **E2E Playwright chưa chạy** (chưa tải trình duyệt). Ba đề xuất vẫn chờ duyệt: không chụp ảnh khi vào ca (Q6), không tự xếp ca bằng OR-Tools (Q1), ma trận quyền chỉ đọc (Q22).
>
> **Áp code:** `git am /mnt/project-files/weberp/patches/dot-3/*.patch` trên `main` tại `aec5423`, hoặc `git fetch …/dot-3.bundle feat/dot-3:feat/dot-3`.

**Goal:** Dựng 11 màn của Đợt 3 trên dữ liệu giả: Phân ca (lịch tuần, đơn nghỉ, đổi ca, thay người), Chấm công (bản ghi, bảng công, duyệt 2 bước), Lương (kỳ lương, tính, khóa, xuất, phiếu lương, cấu hình đơn giá và công thức), Hợp đồng (kho, xem Markdown, soạn từ mẫu, nhắc hạn), Người dùng & phân quyền, Audit log, Cài đặt trên web; Lịch ca + xin nghỉ/đổi ca, Vào/ra ca, Phiếu lương trên app `/m`. Chạy trọn chuỗi xếp ca → vào/ra ca → duyệt công → tính lương → khóa kỳ → phiếu lương trên app.

**Architecture:** Giữ ba lớp đã có ở `apps/web`: `src/lib/domain` (kiểu + logic thuần, test bằng Vitest), `src/lib/mock` (seed cố định + kho trong bộ nhớ), `src/lib/data` (hàm `Ctx`, kiểm quyền + phạm vi, ghi audit). Trang là server component gọi `getCtx(perm)` + `guardPage`; form là client component gọi server action trong `actions.ts` cạnh trang, bọc `withCtx`. Task 1 (một mình) chốt kiểu, quyền, menu, seed, toàn bộ logic thuần của ca/công/lương/hợp đồng, khóa tài khoản và audit đăng nhập. Sáu task module (2–7) chạy song song, mỗi task một worktree. Task 8 quét giao diện, luồng xuyên module và gate cuối.

**Tech Stack:** Next.js 16.5 App Router (đọc `apps/web/AGENTS.md` và tài liệu trong `apps/web/node_modules/next/dist/docs` trước khi viết action hoặc route handler) · React 19.3 · TypeScript strict + `noUncheckedIndexedAccess` · Tailwind CSS 4 · shadcn/Radix · lucide-react · react-hook-form 7 + zod 4 · nuqs · TanStack Table (qua `DataTable`) · Vitest · Playwright · `corepack pnpm`. **Không thêm gói npm nào** (bộ đánh giá công thức, bộ đọc `.docx`, bộ đọc Markdown đều tự viết; `node:zlib` và `node:crypto` có sẵn).

**Spec:**
- [docs/superpowers/specs/2026-12-14-dot-3-ca-cong-luong-hop-dong-design.md](../specs/2026-12-14-dot-3-ca-cong-luong-hop-dong-design.md): toàn bộ (luật P1–P9, C1–C10, L1–L13, H1–H9, H-1…H-7; mục 10 kiểm thử). **Đọc trước khi làm bất kỳ task nào.**
- [docs/superpowers/specs/2026-12-10-ui-design-system-design.md](../specs/2026-12-10-ui-design-system-design.md): mục 4, 5 (`RosterGrid`), 6.1 (IA-1…IA-10), 6.7–6.10, 7 ("Đợt 3"), 8.2–8.5.
- [docs/superpowers/specs/2026-12-10-ui-redesign-design.md](../specs/2026-12-10-ui-redesign-design.md): ngôn ngữ hình ảnh 1.5.
- [docs/requirements.md](../../requirements.md) R8, R9, R10, NFR-1…NFR-11; [docs/erd.md](../../erd.md) mục 2, 9, 10, 11, 12; [docs/plan.md](../../plan.md) Giai đoạn 3–5.

**Nền code:** `main` tại `aec5423` (Đợt 2 đã gộp). Mọi chỗ sửa file có sẵn neo theo **nội dung**, không theo số dòng.

---

## Global Constraints

Giữ nguyên toàn bộ mục "Global Constraints" của plan Đợt 2 (dữ liệu giả, không email thật, không lưu tệp thật, quyền kiểm ở lớp `data`, audit `module.verb`, ngôn ngữ hình ảnh 1.5, màu trạng thái, bảng, chế độ tối, văn phong, app `/m`, test, giấy phép, commit). Thêm hoặc thay:

- **Nhãn "Đề xuất"** (spec Đợt 3 mục 2.1): mục menu Phân ca, Chấm công, Lương, Hợp đồng giữ `proposed: true`; header mỗi màn của 4 module này có `description` "Module đề xuất – khách hàng chưa yêu cầu."
- **Số tiền** là số nguyên đồng (`number`, không số thập phân); hiển thị bằng `formatVnd`. Giờ công lưu bằng **phút** nguyên; chỉ đổi ra giờ (2 chữ số thập phân) khi hiển thị và khi đưa vào công thức.
- **Thời gian:** mọi phép tính ngày/giờ đi qua `src/lib/domain/time.ts` (giờ VN cố định +07:00). Không dùng `new Date().getHours()` hay múi giờ máy.
- **Bất biến sau khóa kỳ** (NFR-11): chặn ở lớp `data` bằng `PayrollLockedError` (thông báo tiếng Việt), không chỉ ẩn nút. Test data phải thử ghi vào kỳ đã khóa.
- **Dữ liệu nhạy cảm** (NFR-1, IA-9): lương, đơn giá, phiếu lương, hợp đồng lao động không bao giờ trả ra từ hàm `data` khi thiếu quyền, kể cả trong danh sách gộp và tìm kiếm.
- **Không `dangerouslySetInnerHTML`** cho nội dung hợp đồng: Markdown được đọc thành khối (`parseMarkdown`) rồi vẽ bằng React.
- **Git:** nhánh tích hợp `feat/dot-3`, tạo từ `main` tại `aec5423`. Không merge vào `main`, không push, không deploy khi chưa có phê duyệt.
- **Commit:** Conventional Commits tiếng Việt, kết thúc bằng `Co-Authored-By:` ghi đúng model thực hiện task.
- **Không đổi chữ ký** các interface Task 1 công bố ở mục "Produces". Task 2–7 chỉ dùng; cần thêm thì thêm hàm mới trong file mình sở hữu.

## Môi trường và lệnh

- Thư mục gốc: `/Users/_qh.fol_/WebERPCtyBaoVe` (gọi tắt `$ROOT`). Worktree tích hợp: `$ROOT/.superpowers/wt/d3`, nhánh `feat/dot-3`. Worktree task: `$ROOT/.superpowers/wt/d3-<N>`, nhánh `feat/dot-3-t<N>`.
- Worktree mới phải cài gói: `CI=true corepack pnpm install --frozen-lockfile --prefer-offline` (ở gốc worktree).
- `git worktree add/remove`, `git commit`, `git merge` và e2e chạy **ngoài sandbox**, như Đợt 2 (kể cả `PLAYWRIGHT_BROWSERS_PATH`).
- Cổng e2e: Task 1 = **3151**, Task 2 = **3152**, Task 3 = **3153**, Task 4 = **3154**, Task 5 = **3155**, Task 6 = **3156**, Task 7 = **3157**, Task 8 = **3158**, gate tích hợp = **3159**.
- Mọi lệnh `corepack pnpm …` chạy trong `apps/web` của worktree đang làm.
- **Gate** (mỗi task, thay `<cổng>`; ghi số test qua/trượt vào báo cáo task):

```bash
cd apps/web
corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build \
  && E2E_PORT=<cổng> PLAYWRIGHT_BROWSERS_PATH=/tmp/claude-501/ms-playwright corepack pnpm e2e --project=desktop --project=mobile
```

- **Tạo worktree và gộp** (ở `$ROOT`, ngoài sandbox):

```bash
git worktree add .superpowers/wt/d3 -b feat/dot-3 aec5423
git worktree add .superpowers/wt/d3-1 -b feat/dot-3-t1 feat/dot-3
# Sau khi review Task 1 sạch, trong .superpowers/wt/d3:
git merge --no-ff feat/dot-3-t1 -m "merge: đợt 3 task 1 — nền tảng (feat/dot-3-t1)"
# Task 2–7 (song song), N = 2..7
git worktree add .superpowers/wt/d3-<N> -b feat/dot-3-t<N> feat/dot-3
# Kiểm tra sở hữu file trước khi gộp, rồi gộp và chạy gate tích hợp ở cổng 3159
git diff --name-only feat/dot-3...feat/dot-3-t<N>
git merge --no-ff feat/dot-3-t<N> -m "merge: đợt 3 task <N> — <tên> (feat/dot-3-t<N>)"
# Task 8 sau khi đã gộp 2–7
git worktree add .superpowers/wt/d3-8 -b feat/dot-3-t8 feat/dot-3
```

## Danh sách task

| # | Task | Chạy | Model gợi ý |
|---|---|---|---|
| 1 | Nền tảng: kiểu, quyền, menu, seed, logic thuần ca/công/lương/hợp đồng, khóa tài khoản, audit đăng nhập, cài đặt trong kho, ô trống trên hồ sơ nhân sự | Một mình, trước | Opus |
| 2 | Phân ca web: lịch tuần, kiểm lịch, công bố, đơn nghỉ, đổi ca, thay người | Song song | Opus |
| 3 | Chấm công web: bản ghi, chấm hộ, duyệt 2 bước, bảng công | Song song | Opus |
| 4 | Lương web: kỳ lương, tính, khóa, điều chỉnh, xuất CSV, phiếu lương, cấu hình | Song song | Opus |
| 5 | App `/m`: lịch ca, xin nghỉ, nhường ca, vào/ra ca, phiếu lương | Song song | Sonnet |
| 6 | Hợp đồng: kho, upload Word/scan, xem Markdown, soạn từ mẫu, nhắc hạn, tab KH | Song song | Opus |
| 7 | Hệ thống: người dùng, vai trò, audit log, cài đặt | Song song | Sonnet |
| 8 | Quét giao diện, luồng xuyên module, gate cuối | Một mình, sau cùng | Sonnet |

## Cấu trúc file mới

```
apps/web/src/lib/domain/
  attendance.ts           # T1  tách phút công, ngoại lệ
  shift.ts                # T1  khung ca, kiểm lịch, xếp hạng người thay, cam kết 24 giờ
  formula.ts              # T1  bộ đọc + đánh giá công thức lương an toàn
  payroll.ts              # T1  chọn đơn giá, tính phiếu, kỳ tháng
  contract.ts             # T1  trạng thái hợp đồng, ngày nhắc, điền mẫu
  docx-markdown.ts        # T1  .docx → Markdown (node:zlib, chỉ chạy ở server)
  markdown.ts             # T1  Markdown → khối để vẽ, khóa tìm không dấu
  dot3-schemas.ts         # T1  zod của mọi form Đợt 3
apps/web/src/lib/mock/seed-dot3.ts                  # T1
apps/web/src/lib/data/
  settings.ts holidays.ts payroll-guard.ts            # T1
  rosters.ts shift-requests.ts                        # T2
  attendance.ts                                       # T3
  payroll.ts payroll-config.ts payslips.ts            # T4
  guard-shift.ts                                      # T5
  contracts.ts contract-templates.ts contract-reminders.ts # T6
  users.ts audit-log.ts                               # T7
apps/web/src/components/employee/
  pay-rate-section.tsx    # T1 (khung) → T4
  shift-section.tsx       # T1 (khung) → T3
  labor-contract-section.tsx # T1 (khung) → T6
apps/web/src/components/shift/**                    # T2  roster-grid, roster-issues, replacement-sheet
apps/web/src/components/payroll/payslip-view.tsx    # T4  (T5 import)
apps/web/src/components/contract/markdown-view.tsx  # T6
apps/web/src/app/(admin)/phan-ca/**                 # T1 (trang tạm) → T2
apps/web/src/app/(admin)/cham-cong/**               # T1 (trang tạm) → T3
apps/web/src/app/(admin)/luong/**                   # T1 (trang tạm) → T4
apps/web/src/app/api/xuat/bang-luong/route.ts       # T4
apps/web/src/app/m/(app)/lich-ca/**                 # T5 (trang có sẵn)
apps/web/src/app/m/(app)/phieu-luong/**             # T5
apps/web/src/components/mobile/shift-now-card.tsx   # T1 (khung) → T5
apps/web/src/app/(admin)/hop-dong/**                # T1 (trang tạm) → T6
apps/web/src/app/(admin)/he-thong/**                # T1 (trang tạm) → T7
```

## Bảng sở hữu file

Đường dẫn tính từ `apps/web/`. "T1 → Tx" nghĩa là Task 1 tạo trước, sau đó **chỉ** Task x sửa.

| File | Sở hữu | Chỉ import |
|---|---|---|
| `src/lib/domain/{types,permissions,attendance,shift,formula,payroll,contract,docx-markdown,markdown,dot3-schemas,form-schemas}.ts` | T1 | 2–8 |
| `src/lib/mock/{store,seed,seed-dot3,fixtures}.ts` | T1 | 2–8 |
| `src/lib/data/{session,settings,holidays,payroll-guard,outbox}.ts`, `src/app/dang-nhap/actions.ts` | T1 | 2–7 |
| `src/lib/domain/company.ts` và 3 chỗ đang dùng `COMPANY` | T1 | — |
| `src/components/shell/{nav-config.ts,app-sidebar.tsx}`, `src/app/(admin)/[...dangXayDung]/page.tsx` | T1 | — |
| `src/app/(admin)/nhan-su/[id]/**` (tab Hợp đồng & lương: chỉ chèn 3 component) | T1 | — |
| `src/components/employee/pay-rate-section.tsx` | T1 → T4 | — |
| `src/components/employee/shift-section.tsx` | T1 → T3 | — |
| `src/components/employee/labor-contract-section.tsx` | T1 → T6 | — |
| `src/components/mobile/shift-now-card.tsx`, `src/app/m/(app)/page.tsx` (chỉ chèn thẻ) | T1 → T5 | — |
| `src/lib/data/{rosters,shift-requests}.ts`, `src/components/shift/**`, `src/app/(admin)/phan-ca/**` | T2 | 5 (`shift-requests`) |
| `src/lib/data/attendance.ts`, `src/app/(admin)/cham-cong/**` | T3 | 4, 5 |
| `src/lib/data/{payroll,payroll-config,payslips}.ts`, `src/components/payroll/**`, `src/app/(admin)/luong/**`, `src/app/api/xuat/bang-luong/**` | T4 | 5 (`payslips`, `payslip-view`) |
| `src/lib/data/guard-shift.ts`, `src/app/m/(app)/{lich-ca,phieu-luong}/**`, `src/components/mobile/bottom-tabs.tsx` | T5 | — |
| `src/lib/data/{contracts,contract-templates,contract-reminders}.ts`, `src/components/contract/**`, `src/app/(admin)/hop-dong/**`, tab HĐ dịch vụ trong `src/app/(admin)/khach-hang/[id]/**` | T6 | — |
| `src/lib/data/{users,audit-log}.ts`, `src/app/(admin)/he-thong/**`, `src/components/patrol/schedule-form*.tsx` (chỉ giá trị mặc định ân hạn) | T7 | — |
| `tests/e2e/visual-sweep.spec.ts`, `tests/e2e/m/visual-sweep-m.spec.ts`, `tests/e2e/m/dot3-flows.spec.ts` | T8 | — |

Mỗi task sở hữu test của mình theo tên ghi trong task. Task 3 và Task 4 cùng đụng chấm công: **chỉ** `src/lib/data/attendance.ts` (T3) được đổi trạng thái bản chấm công; Task 4 đọc qua `listPayableRecords` (T3 công bố) và chặn kỳ khóa qua `assertPeriodOpen` (T1). Task 5 gọi hàm ghi của T2/T3 (`requestLeave`, `checkIn`, …) chứ không tự ghi kho.

**Thứ tự phụ thuộc trong nhóm song song:** Task 4 và Task 5 import hàm của Task 2/3. Để chạy song song thật, Task 1 tạo sẵn **chữ ký** (`export function … { throw new Error("Task N") }`) của mọi hàm liệt kê ở cột "Produces" của Task 2–4 trong file của chủ sở hữu; chủ sở hữu thay thân hàm. Test của Task 4/5 dùng dữ liệu seed (đã đủ trạng thái), không phụ thuộc thân hàm của task khác, trừ e2e xuyên module (để Task 8).

## Quyết định khi spec chưa rõ

Bảng này nối tiếp các quyết định đã ghi trong spec Đợt 3 (luật P, C, L, H). Chỉ ghi chỗ spec để ngỏ cho người làm.

| # | Chỗ chưa rõ hoặc mâu thuẫn | Quyết định | Vì sao | Giá phải trả nếu sai |
|---|---|---|---|---|
| Q1 | Engine xếp ca (plan.md GĐ4: OR-Tools) | Không làm. Xếp tay + "Sao chép tuần trước" + kiểm lịch + gợi ý người thay. | Cần service Python; H1 chưa trả lời. | Thêm nút "Tự xếp" gọi API sau; kiểu `Roster` đã đủ chỗ. |
| Q2 | Lịch đã công bố có mở lại nháp không | Không. Chỉ đổi qua vắng + thay, đơn nghỉ, đổi ca. | Bảo vệ đã thấy lịch; sửa im lặng gây nhầm ca. | Thêm trạng thái "Đang sửa" + thông báo app. |
| Q3 | Kiểm lịch theo luật nào | Lỗi: trùng giờ, nghỉ < 12 giờ, thiếu 24 giờ nghỉ/tuần, chứng chỉ, nghỉ phép. Cảnh báo: > 48 giờ/tuần, thiếu quân số, chưa điều động. | BLLĐ 2019 Điều 105, 109, 111 (tham khảo, chưa pháp chế duyệt). | Đổi 3 hằng số trong `shift.ts` + test. |
| Q4 | Định biên nhập ở đâu | Section "Định biên" trên màn lịch tuần của mục tiêu; mặc định seed 1 người mỗi ca 12 giờ. | Gắn với mục tiêu, không cần màn riêng. | Chuyển section sang tab Định biên của mục tiêu. |
| Q5 | Đổi ca hai chiều (ERD `to_assignment_id`) | Chỉ nhường ca một chiều. | Đủ cho nhu cầu phổ biến, ít trạng thái. | Thêm trường và bước chọn ca của B. |
| Q6 | Ảnh khi vào ca (H3) | Không chụp. `AttendanceRecord` không có trường ảnh. | Chưa có căn cứ thu ảnh khuôn mặt; NFR-10 hoãn. | Thêm `checkInPhotoHash` + bước chụp như tuần tra. |
| Q7 | Vào ca khi mất mạng | Không cho; thông báo nhờ chỉ huy chấm hộ. | Hàng đợi offline Đợt 1 chỉ cho ảnh tuần tra; giờ vào ca cần mốc máy chủ. | Mở rộng hàng đợi, ghi giờ máy + đánh dấu "giờ máy". |
| Q8 | Chấm công không có ca | Bảo vệ không tự vào ca được; chỉ huy chấm hộ, ngoại lệ "Không có ca". | Tránh công không ai xếp. | Cho phép vào ca tự do, chờ duyệt. |
| Q9 | Làm thêm vào ban đêm, ngày nghỉ hằng tuần (Điều 98) | Chưa tách; thứ tự ưu tiên lễ → thêm → đêm → thường. | K2 chưa trả lời; giữ 4 biến dễ hiểu. | Thêm biến `gio_them_dem`, `gio_nghi_tuan` + test; công thức cũ vẫn chạy. |
| Q10 | Giờ nghỉ giữa ca | Ca mẫu có `breakMinutes`, seed = 0 (Điều 109 tính nghỉ giữa giờ vào giờ làm). | Bảo vệ trực liên tục. | Sửa `breakMinutes` ở Cài đặt; không đổi code. |
| Q11 | Ngôn ngữ công thức | Tự viết bộ đọc đệ quy: 5 biến, `+ - * /`, ngoặc, `min/max/round`. Không `eval`, không `Function`. | R10 "không eval mã tùy ý"; không thêm gói. | Thêm hàm `if` cần bổ sung phép so sánh. |
| Q12 | Đơn giá theo dự án/mục tiêu (K1) | Chưa có; chỉ riêng người hoặc chức danh. | K1 chưa trả lời. | Thêm `siteId` vào `PayRate` và một bậc ưu tiên trong `pickRate`. |
| Q13 | Kỳ lương (K4) | Tháng dương lịch, chốt công ngày 3 tháng sau (chỉ hiển thị). | Phổ biến ở công ty dịch vụ. | Đổi `monthPeriod`; seed theo. |
| Q14 | Dữ liệu đổi sau khi tính | Lưu `inputHash` (sha256 của bản chấm công đã duyệt lương, đơn giá, điều chỉnh, công thức). Khóa đòi khớp. | Tránh khóa số cũ. | — |
| Q15 | Xuất Excel | CSV UTF-8 có BOM, cột Mẫu 01-LĐTL. | Không thêm gói `xlsx`. | Thay route bằng `.xlsx` khi có API. |
| Q16 | Phiếu lương trên app khi kỳ chưa khóa | Không hiện. | Nhân viên không thấy số chưa chốt. | — |
| Q17 | Đọc `.docx` (mammoth là BSD-2) | Tự viết bằng `node:zlib`: tiêu đề, đậm, nghiêng, danh sách, bảng; bỏ ảnh có cảnh báo. | Quy tắc chỉ thêm gói MIT. | Đổi sang thư viện khi được phép; giữ test làm chuẩn. |
| Q18 | Tệp gốc hợp đồng | Không lưu nội dung tệp; lưu tên, cỡ, sha256. Nút "Tải tệp gốc" hiện "Bản demo không lưu tệp gốc". | NFR-10 hoãn. | Thêm `file_id` khi có object storage. |
| Q19 | Mẫu hợp đồng dạng gì | Markdown có `{{khoa}}`. Xuất là bản in (CSS in), không `.docx`. | Không thêm docxtemplater. | Chuyển mẫu sang `.docx` khi có API. |
| Q20 | Ai duyệt mẫu thay pháp chế | Quản trị (`system.admin`). Người soạn văn bản không tự duyệt. | Demo chưa có vai trò pháp chế. | Thêm vai trò `legal`. |
| Q21 | Nhắc hạn gửi ai | HĐ dịch vụ: các tài khoản quản lý chi nhánh của KH; HĐ lao động: các tài khoản Nhân sự. | I4 chưa trả lời. | Đổi hàm chọn người nhận. |
| Q22 | Ma trận quyền sửa được không | Chỉ xem. | `can()` đồng bộ, đọc hằng số; sửa cần API. | Thêm bảng `role_permission` + cache. |
| Q23 | Một người nhiều vai trò | Không; mỗi tài khoản một vai trò, một phạm vi. | Kiểu `AppUser` hiện có. | Đổi `role` thành mảng, sửa `can`. |
| Q24 | Seed HĐ lao động xác định thời hạn đang có `effectiveTo = null` | `seedDot3` đặt `effectiveTo` cho mọi HĐ `definite`: `max(effectiveFrom + 36 tháng − 1 ngày, 2027-06-30)`; riêng HĐ của bảo vệ đầu tiên mục tiêu S01 = `2026-12-30` (ngày nhắc 30/11 đã qua → "Sắp hết hạn"). Không HĐ nào hết hạn trước `DEMO_NOW`. | Cần dữ liệu nhắc hạn; tránh làm đổi cảnh báo "Chưa có hợp đồng hiệu lực" của Đợt 1. | Test Đợt 1 bám `effectiveTo = null` (nếu có) sửa giá trị mong đợi, ghi tên vào báo cáo Task 1. |
| Q25 | Nhóm gập "Sắp triển khai" của sidebar | `splitProposed` chỉ gập mục `proposed && batch > BUILT_BATCH` (`BUILT_BATCH = 3`); mục đề xuất đã dựng hiện tại chỗ, kèm chip "Đề xuất". | Mọi màn đã dựng; vẫn cần nhãn đề xuất. | Một hằng số. |
| Q26 | `COMPANY` hằng số | Thay bằng `getCompany(db)` đọc `db.settings.company`; giữ `COMPANY` làm giá trị seed. | Cài đặt sửa được tên công ty. | — |
| Q27 | Thời gian sống của đổi vai trò | Áp từ request kế tiếp (session đọc user từ kho mỗi request); không đăng xuất cưỡng bức. | `getCurrentUser` đã đọc kho. | — |

---

### Task 1: Nền tảng (chạy một mình, trước mọi task khác)

**Model gợi ý:** Opus. **Cổng e2e:** 3151. **Worktree:** `.superpowers/wt/d3-1`, nhánh `feat/dot-3-t1`.

Đường dẫn trong mọi task tính từ `apps/web/`.

**Files:**
- Create: `src/lib/domain/{attendance,shift,formula,payroll,contract,docx-markdown,markdown,dot3-schemas}.ts`, `src/lib/mock/seed-dot3.ts`, `src/lib/data/{settings,holidays,payroll-guard}.ts`
- Create (chữ ký hàm, thân `throw`): `src/lib/data/{rosters,shift-requests,attendance,payroll,payroll-config,payslips}.ts`
- Create (khung, sau đó thuộc T3/T4/T5/T6): `src/components/employee/{shift-section,pay-rate-section,labor-contract-section}.tsx`, `src/components/mobile/shift-now-card.tsx`
- Create (trang tạm, sau đó thuộc T2/T3/T4/T6/T7): `src/app/(admin)/{phan-ca,cham-cong,luong,hop-dong}/page.tsx`, `src/app/(admin)/he-thong/{nguoi-dung,audit-log,cai-dat}/page.tsx`
- Modify: `src/lib/domain/{types,permissions,company,form-schemas}.ts`, `src/lib/mock/{store,seed,fixtures}.ts`, `src/lib/data/{session,outbox}.ts`, `src/app/dang-nhap/actions.ts`, `src/components/shell/{nav-config.ts,app-sidebar.tsx}`, `src/app/(admin)/[...dangXayDung]/page.tsx`, tab "Hợp đồng & lương" trong `src/app/(admin)/nhan-su/[id]/`, `src/app/m/(app)/page.tsx`, 3 chỗ dùng `COMPANY` (`daily-report-view`, `src/app/s/[token]/**`, `profile-preview`)
- Test: `tests/unit/{attendance,shift,formula,payroll,contract,docx-markdown,permissions-dot3,seed-dot3,session-lock,settings}.test.ts`; sửa `tests/unit/{permissions-dot2,nav-split,nav-config}.test.ts`

**Interfaces:**
- Consumes: `Ctx`, `recordAudit`, `requirePerm`, `assertSiteInScope`, `inScope`, `employeesInScope`, `sitesInScope`, `sendOutbox`, `nextId`, `resetDb`, `getNow`, các hàm thời gian trong `time.ts` (đã có).
- Produces: mọi kiểu ở Step 2; mọi hàm export của 7 module domain ở Step 3–4; `getCompany(db)`, `listHolidays(db, from, to)`, `holidaySet(db)`, `PayrollLockedError`, `assertPeriodOpen(db, date)`, `lockedThrough(db)`; quyền và menu Step 5; seed Step 6; chữ ký hàm của Task 2–4 (Step 8). Đây là hợp đồng cho Task 2–7.

- [x] **Step 1: Viết test trượt cho logic thuần**

Sáu file dưới đây là test đã chạy đạt trên bản nháp (35/35, Node 22 + TypeScript strict, `noUncheckedIndexedAccess`). Chép nguyên văn.

`tests/unit/attendance.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { attendanceExceptions, splitMinutes } from "@/lib/domain/attendance";

const t = (iso: string) => new Date(iso);
const none = new Set<string>();

describe("tách phút công (Q-C1…Q-C3)", () => {
  it("ca ngày đúng giờ: vào sớm không được tính thêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T05:50:00+07:00"), checkOut: t("2026-12-08T14:00:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 480, night: 0, overtime: 0, holiday: 0 });
    expect(r.lateMinutes).toBe(0);
  });
  it("ca đêm 22:00–06:00 là giờ đêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T22:00:00+07:00"), checkOut: t("2026-12-09T06:00:00+07:00"), plannedStart: t("2026-12-08T22:00:00+07:00"), plannedEnd: t("2026-12-09T06:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 0, night: 480, overtime: 0, holiday: 0 });
  });
  it("ca 12 tiếng 18:00–06:00: vào trễ 7 phút, ra muộn 30 phút", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T18:07:00+07:00"), checkOut: t("2026-12-09T06:30:00+07:00"), plannedStart: t("2026-12-08T18:00:00+07:00"), plannedEnd: t("2026-12-09T06:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 233, night: 480, overtime: 30, holiday: 0 });
    expect(r.lateMinutes).toBe(7);
    expect(attendanceExceptions({ checkOutAt: t("2026-12-09T06:30:00+07:00"), hasShift: true, plannedEnd: t("2026-12-09T06:00:00+07:00"), lateMinutes: 7, earlyLeaveMinutes: 0, overtimeMinutes: 30 }, t("2026-12-09T07:00:00+07:00"))).toEqual(["late", "overtime"]);
  });
  it("giờ rơi vào ngày lễ tính là giờ lễ, kể cả ca qua đêm", () => {
    const tet = new Set(["2027-01-01"]);
    const r = splitMinutes({ checkIn: t("2026-12-31T22:00:00+07:00"), checkOut: t("2027-01-01T06:00:00+07:00"), plannedStart: t("2026-12-31T22:00:00+07:00"), plannedEnd: t("2027-01-01T06:00:00+07:00"), breakMinutes: 0, holidays: tet });
    expect(r.minutes).toEqual({ regular: 0, night: 120, overtime: 0, holiday: 360 });
  });
  it("không gắn ca: quá 8 giờ là làm thêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T08:00:00+07:00"), checkOut: t("2026-12-08T18:30:00+07:00"), plannedStart: null, plannedEnd: null, breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 480, night: 0, overtime: 150, holiday: 0 });
  });
  it("giờ nghỉ giữa ca trừ vào giờ thường", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-08T14:00:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 60, holidays: none });
    expect(r.minutes.regular).toBe(420);
    expect(r.workedMinutes).toBe(420);
  });
  it("về sớm được ghi nhận", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-08T13:40:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.earlyLeaveMinutes).toBe(20);
  });
  it("từ chối giờ ra trước giờ vào và bản ghi quá 16 giờ", () => {
    const base = { plannedStart: null, plannedEnd: null, breakMinutes: 0, holidays: none };
    expect(() => splitMinutes({ ...base, checkIn: t("2026-12-08T10:00:00+07:00"), checkOut: t("2026-12-08T09:00:00+07:00") })).toThrow("Giờ ra phải sau giờ vào");
    expect(() => splitMinutes({ ...base, checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-09T06:00:00+07:00") })).toThrow("16 giờ");
  });
  it("thiếu giờ ra sau 2 giờ kể từ hết ca là ngoại lệ", () => {
    const x = { checkOutAt: null, hasShift: true, plannedEnd: t("2026-12-08T14:00:00+07:00"), lateMinutes: 0, earlyLeaveMinutes: 0, overtimeMinutes: 0 };
    expect(attendanceExceptions(x, t("2026-12-08T15:59:00+07:00"))).toEqual([]);
    expect(attendanceExceptions(x, t("2026-12-08T16:01:00+07:00"))).toEqual(["missing_checkout"]);
  });
});
```

`tests/unit/shift.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { canPublish, rankReplacements, replacementOverdue, rosterIssues, shiftWindow, type PlannedShift, type RosterCheckInput } from "@/lib/domain/shift";
import { addDays } from "@/lib/domain/time";

const W = "2026-12-14"; // thứ Hai
const CA = { "ca-s": { startTime: "06:00", endTime: "14:00", isOvernight: false }, "ca-c": { startTime: "14:00", endTime: "22:00", isOvernight: false }, "ca-d": { startTime: "22:00", endTime: "06:00", isOvernight: true }, "ca-12": { startTime: "18:00", endTime: "06:00", isOvernight: true } } as const;
let n = 0;
const sh = (emp: string, date: string, tpl: keyof typeof CA, siteId = "s-01"): PlannedShift => ({ id: `x${++n}`, employeeId: emp, siteId, shiftDate: date, templateId: tpl, breakMinutes: 0, ...shiftWindow(CA[tpl], date) });
const base = (shifts: PlannedShift[], over: Partial<RosterCheckInput> = {}): RosterCheckInput => ({
  weekStart: W, siteId: "s-01", shifts, requirements: [], leaves: [],
  certExpiry: new Map([["e-1", "2029-01-01"], ["e-2", "2029-01-01"], ["e-3", "2026-12-15"]]), members: new Set(["e-1", "e-2", "e-3"]), names: new Map([["e-1", "An"], ["e-2", "Bình"], ["e-3", "Cường"]]), ...over,
});
const codes = (i: RosterCheckInput) => rosterIssues(i).map((x) => x.code).sort();

describe("ca qua đêm", () => {
  it("giờ kết thúc sang ngày hôm sau", () => {
    const w = shiftWindow(CA["ca-d"], W);
    expect(w.start.toISOString()).toBe("2026-12-14T15:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-12-14T23:00:00.000Z");
  });
});

describe("kiểm lịch trực (Q-P3)", () => {
  it("lịch hợp lệ: 5 ca sáng, nghỉ cuối tuần", () => {
    expect(codes(base([0, 1, 2, 3, 4].map((d) => sh("e-1", addDays(W, d), "ca-s"))))).toEqual([]);
  });
  it("trùng giờ ở hai mục tiêu là lỗi", () => {
    const i = base([sh("e-1", W, "ca-s"), sh("e-1", W, "ca-s", "s-02")]);
    expect(codes(i)).toEqual(["overlap"]);
    expect(canPublish(rosterIssues(i))).toBe(false);
  });
  it("nghỉ dưới 12 giờ giữa hai ca là lỗi", () => {
    expect(codes(base([sh("e-1", W, "ca-c"), sh("e-1", addDays(W, 1), "ca-s")]))).toEqual(["rest"]);
  });
  it("làm cả 7 ngày thì không có 24 giờ nghỉ liền", () => {
    expect(codes(base([0, 1, 2, 3, 4, 5, 6].map((d) => sh("e-1", addDays(W, d), "ca-s"))))).toEqual(["week_hours", "weekly_rest"]);
  });
  it("ca 12 tiếng 5 đêm: vượt 48 giờ chỉ là cảnh báo", () => {
    const i = base([0, 1, 2, 3, 4].map((d) => sh("e-2", addDays(W, d), "ca-12")));
    expect(codes(i)).toEqual(["week_hours"]);
    expect(canPublish(rosterIssues(i))).toBe(true);
  });
  it("chứng chỉ hết hạn, đơn nghỉ đã duyệt, chưa điều động", () => {
    const i = base([sh("e-3", addDays(W, 2), "ca-s"), sh("e-2", W, "ca-s")], {
      leaves: [{ employeeId: "e-2", fromDate: W, toDate: W }], members: new Set(["e-3"]),
    });
    expect(codes(i)).toEqual(["cert", "leave", "not_member"]);
  });
  it("thiếu quân số theo định biên là cảnh báo", () => {
    const i = base([sh("e-1", W, "ca-s")], { requirements: [{ templateId: "ca-s", daysOfWeek: [1], headcount: 2 }] });
    expect(rosterIssues(i)).toMatchObject([{ code: "understaffed", severity: "warning", date: W, message: "Thiếu 1 người." }]);
  });
});

describe("người thay thế", () => {
  it("bỏ người bị chặn; ưu tiên cùng mục tiêu, ít giờ", () => {
    const r = rankReplacements([
      { employeeId: "a", fullName: "An", member: false, weekMinutes: 0, blocking: [] },
      { employeeId: "b", fullName: "Bình", member: true, weekMinutes: 2400, blocking: [] },
      { employeeId: "c", fullName: "Cường", member: true, weekMinutes: 960, blocking: [] },
      { employeeId: "d", fullName: "Dũng", member: true, weekMinutes: 0, blocking: ["rest"] },
    ]);
    expect(r.map((x) => x.employeeId)).toEqual(["c", "b", "a"]);
  });
  it("quá 24 giờ chưa có người thay là trễ cam kết", () => {
    const vang = new Date("2026-12-14T08:00:00+07:00");
    expect(replacementOverdue(vang, null, new Date("2026-12-15T07:59:00+07:00"))).toBe(false);
    expect(replacementOverdue(vang, null, new Date("2026-12-15T08:01:00+07:00"))).toBe(true);
    expect(replacementOverdue(vang, new Date("2026-12-14T20:00:00+07:00"), new Date("2026-12-20T00:00:00+07:00"))).toBe(false);
  });
});
```

`tests/unit/formula.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULA, evalFormula, parseFormula, variablesUsed } from "@/lib/domain/formula";

const run = (src: string, vars: Record<string, number> = {}) => evalFormula(parseFormula(src, ["a", "b", ...Object.keys(vars)]), vars);

describe("bộ đánh giá công thức lương", () => {
  it("công thức mặc định", () => {
    const v = evalFormula(parseFormula(DEFAULT_FORMULA), { gio_thuong: 8, gio_dem: 0, gio_them: 2, gio_le: 0, don_gia: 30_000 });
    expect(v).toBe(330_000);
    expect(variablesUsed(parseFormula(DEFAULT_FORMULA)).size).toBe(5);
  });
  it("thứ tự phép tính, ngoặc, dấu âm, hàm", () => {
    expect(run("2 + 3 * 4")).toBe(14);
    expect(run("(2 + 3) * 4")).toBe(20);
    expect(run("-2 * -3")).toBe(6);
    expect(run("10 - 4 - 3")).toBe(3);
    expect(run("min(1, 2, 3) + max(4, 5) + round(2.5)")).toBe(9);
  });
  it("chặn biến, hàm và ký tự lạ (không chạy mã)", () => {
    expect(() => parseFormula("luong_cb * 2")).toThrow('Không có biến "luong_cb"');
    expect(() => parseFormula("eval(1)")).toThrow('Không có hàm "eval"');
    expect(() => parseFormula("process.exit()")).toThrow("Ký tự không dùng được");
    expect(() => parseFormula("constructor")).toThrow("Không có biến");
    expect(() => parseFormula("Don_gia")).toThrow("chữ thường");
    expect(() => parseFormula("x[0]")).toThrow("Ký tự không dùng được");
  });
  it("báo lỗi cú pháp dễ hiểu", () => {
    expect(() => parseFormula("")).toThrow("trống");
    expect(() => parseFormula("1 +")).toThrow("kết thúc giữa chừng");
    expect(() => parseFormula("(1 + 2")).toThrow('Thiếu ")"');
    expect(() => parseFormula("1 2")).toThrow('Thừa "2"');
    expect(() => parseFormula("round(1, 2)")).toThrow("đúng 1");
    expect(() => parseFormula("1+".repeat(260) + "1")).toThrow("dài quá");
    expect(() => parseFormula(`${"(".repeat(30)}1${")".repeat(30)}`)).toThrow("lồng quá sâu");
  });
  it("chia cho 0 là lỗi khi tính", () => {
    expect(() => run("a / b", { a: 1, b: 0 })).toThrow("chia cho 0");
  });
});
```

`tests/unit/payroll.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULA } from "@/lib/domain/formula";
import { calcPayslip, monthPeriod, overlappingRates, pickRate } from "@/lib/domain/payroll";
import type { PayRate } from "@/lib/domain/types";

const emp = { id: "e-02", code: "NV0002", jobTitle: "Nhân viên bảo vệ" };
const rates: PayRate[] = [
  { id: "pr-title", employeeId: null, jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: 28_000, effectiveFrom: "2026-01-01", effectiveTo: null },
  { id: "pr-1", employeeId: "e-02", jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: "2026-11-01", effectiveTo: "2026-12-15" },
  { id: "pr-2", employeeId: "e-02", jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: "2026-12-16", effectiveTo: null },
];
const M = (regular: number, night = 0, overtime = 0, holiday = 0) => ({ regular, night, overtime, holiday });

describe("đơn giá theo mốc hiệu lực", () => {
  it("riêng người trước, chức danh sau, đổi giữa kỳ theo ngày", () => {
    expect(pickRate(rates, emp, "2026-12-10")!.id).toBe("pr-1");
    expect(pickRate(rates, emp, "2026-12-16")!.id).toBe("pr-2");
    expect(pickRate(rates, emp, "2026-10-31")!.id).toBe("pr-title");
    expect(pickRate(rates, { id: "e-09", jobTitle: "Nhân viên bảo vệ" }, "2026-12-10")!.id).toBe("pr-title");
    expect(pickRate(rates, { id: "e-09", jobTitle: "Kế toán" }, "2026-12-10")).toBeNull();
  });
  it("phát hiện khoảng hiệu lực chồng nhau cùng đối tượng", () => {
    expect(overlappingRates(rates, { employeeId: "e-02", jobTitle: null, effectiveFrom: "2026-12-01", effectiveTo: null }).map((r) => r.id)).toEqual(["pr-1", "pr-2"]);
    expect(overlappingRates(rates, { employeeId: "e-03", jobTitle: null, effectiveFrom: "2026-12-01", effectiveTo: null })).toEqual([]);
  });
});

describe("tính phiếu lương", () => {
  it("đổi đơn giá giữa kỳ ra hai dòng lương giờ công, cộng phụ cấp, trừ khấu trừ", () => {
    const p = calcPayslip({
      employee: emp, rates, expression: DEFAULT_FORMULA,
      records: [{ workDate: "2026-12-10", minutes: M(480) }, { workDate: "2026-12-20", minutes: M(0, 480) }],
      adjustments: [
        { componentCode: "PC_XANG", componentName: "Phụ cấp xăng xe", kind: "allowance", amountVnd: 200_000, note: "" },
        { componentCode: "KT_DONG_PHUC", componentName: "Khấu trừ đồng phục", kind: "deduction", amountVnd: 50_000, note: "Áo mưa" },
      ],
    });
    expect(p.lines.map((l) => l.amountVnd)).toEqual([240_000, 332_800, 200_000, 50_000]);
    expect([p.grossVnd, p.deductionVnd, p.netVnd]).toEqual([772_800, 50_000, 722_800]);
    expect(p.minutes).toEqual(M(480, 480));
    expect(p.rateSnapshot.map((r) => r.rateId)).toEqual(["pr-1", "pr-2"]);
    expect(p.lines[3]!.description).toBe("Khấu trừ đồng phục – Áo mưa");
  });
  it("thiếu đơn giá thì dừng, không tính 0 đồng", () => {
    expect(() => calcPayslip({ employee: { id: "e-09", code: "NV0009", jobTitle: "Kế toán" }, rates, expression: DEFAULT_FORMULA, records: [{ workDate: "2026-12-10", minutes: M(60) }], adjustments: [] }))
      .toThrow("chưa có đơn giá");
  });
  it("số tiền điều chỉnh phải là số nguyên không âm", () => {
    expect(() => calcPayslip({ employee: emp, rates, expression: DEFAULT_FORMULA, records: [], adjustments: [{ componentCode: "X", componentName: "Thưởng", kind: "allowance", amountVnd: -1, note: "" }] }))
      .toThrow("số nguyên không âm");
  });
  it("kỳ lương theo tháng", () => {
    expect(monthPeriod("2026-12")).toEqual({ code: "2026-12", startDate: "2026-12-01", endDate: "2026-12-31", cutoffDate: "2027-01-03" });
    expect(monthPeriod("2027-02").endDate).toBe("2027-02-28");
    expect(() => monthPeriod("2026-13")).toThrow("yyyy-MM");
  });
});
```

`tests/unit/contract.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { contractPhase, fillTemplate, placeholdersOf, reminderDate } from "@/lib/domain/contract";

describe("hợp đồng", () => {
  it("ngày nhắc và trạng thái hiển thị", () => {
    expect(reminderDate("2027-01-31", 30)).toBe("2027-01-01");
    expect(reminderDate(null, 30)).toBeNull();
    const c = { status: "active" as const, effectiveTo: "2027-01-31", noticeDays: 30 };
    expect(contractPhase(c, "2026-12-31")).toBe("active");
    expect(contractPhase(c, "2027-01-01")).toBe("expiring");
    expect(contractPhase(c, "2027-02-01")).toBe("expired");
    expect(contractPhase({ ...c, effectiveTo: null }, "2030-01-01")).toBe("active");
    expect(contractPhase({ ...c, status: "terminated" }, "2026-12-31")).toBe("terminated");
  });
  it("điền mẫu và báo khóa còn thiếu", () => {
    const body = "Bên B: {{ten_nhan_vien}}, sinh ngày {{ ngay_sinh }}. Lương {{muc_luong}} – {{ten_nhan_vien}}";
    expect(placeholdersOf(body)).toEqual(["ten_nhan_vien", "ngay_sinh", "muc_luong"]);
    expect(fillTemplate(body, { ten_nhan_vien: "Nguyễn Văn A", ngay_sinh: "01/01/1990", muc_luong: " " }))
      .toEqual({ text: "Bên B: Nguyễn Văn A, sinh ngày 01/01/1990. Lương {{muc_luong}} – Nguyễn Văn A", missing: ["muc_luong"] });
  });
});
```

`tests/unit/docx-markdown.test.ts` (tự dựng tệp `.docx` tối giản trong test, không cần tệp mẫu):

```ts
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
import { parseMarkdown, searchKey } from "@/lib/domain/markdown";

/** Gói zip tối thiểu (không CRC, bộ đọc không kiểm CRC) để test không cần tệp mẫu */
function zip(files: Record<string, string>, method: 0 | 8 = 8): Buffer {
  const locals: Buffer[] = [], centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, "utf8"), data = method === 8 ? deflateRawSync(raw) : raw, fn = Buffer.from(name, "utf8");
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(fn.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(fn.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, fn, data); centrals.push(ch, fn);
    offset += 30 + fn.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
const r = (text: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const STYLES = `<w:styles ${W}><w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="u2"><w:name w:val="heading 2"/></w:style></w:styles>`;
const DOC = `<w:document ${W}><w:body>
${p(r("HỢP ĐỒNG DỊCH VỤ BẢO VỆ"), '<w:pStyle w:val="u1"/>')}
${p(r("Điều 1. Nội dung"), '<w:pStyle w:val="u2"/>')}
${p(r("Bên B cung cấp ") + r("02 bảo vệ", "<w:b/>") + r(" mỗi ca, ") + r("24/24", "<w:i/>") + r(" &amp; trực *liên tục*."))}
${p(r("Mục tiêu A"), "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>")}
${p(r("Cổng chính"), "<w:numPr><w:ilvl w:val=\"1\"/><w:numId w:val=\"1\"/></w:numPr>")}
<w:tbl><w:tr><w:tc>${p(r("Hạng mục"))}</w:tc><w:tc>${p(r("Đơn giá"))}</w:tc></w:tr><w:tr><w:tc>${p(r("Ca ngày"))}</w:tc><w:tc>${p(r("7.500.000 | tháng"))}</w:tc></w:tr></w:tbl>
${p("<w:r><w:drawing/></w:r>" + r("Ký tên"))}
<w:p/>
</w:body></w:document>`;

describe("docx → Markdown (Q-H1)", () => {
  it("giữ tiêu đề theo tên kiểu, đậm/nghiêng, danh sách, bảng; báo bỏ ảnh", () => {
    const { markdown, warnings } = docxToMarkdown(zip({ "word/document.xml": DOC, "word/styles.xml": STYLES }));
    expect(markdown).toBe([
      "# HỢP ĐỒNG DỊCH VỤ BẢO VỆ",
      "## Điều 1. Nội dung",
      "Bên B cung cấp **02 bảo vệ** mỗi ca, *24/24* & trực \\*liên tục\\*.",
      "- Mục tiêu A\n  - Cổng chính",
      "| Hạng mục | Đơn giá |\n| --- | --- |\n| Ca ngày | 7.500.000 \\| tháng |",
      "Ký tên",
    ].join("\n\n"));
    expect(warnings).toEqual(["Bỏ qua 1 hình ảnh (xem ở tệp gốc)."]);
  });
  it("đọc được tệp không nén và báo lỗi tệp sai", () => {
    expect(docxToMarkdown(zip({ "word/document.xml": DOC }, 0)).markdown).toContain("Bên B cung cấp");
    expect(() => docxToMarkdown(Buffer.from("không phải zip"))).toThrow(DocxError);
    expect(() => docxToMarkdown(zip({ "a.txt": "x" }))).toThrow("Không tìm thấy nội dung");
  });
  it("Markdown đọc lại thành khối đúng", () => {
    const blocks = parseMarkdown(docxToMarkdown(zip({ "word/document.xml": DOC, "word/styles.xml": STYLES })).markdown);
    expect(blocks.map((b) => b.t)).toEqual(["h", "h", "p", "ul", "table", "p"]);
    expect(blocks[2]).toMatchObject({ content: [{ text: "Bên B cung cấp ", b: false }, { text: "02 bảo vệ", b: true }, { text: " mỗi ca, ", b: false }, { text: "24/24", i: true }, { text: " & trực *liên tục*.", b: false, i: false }] });
    expect(blocks[3]).toMatchObject({ items: [{ level: 0 }, { level: 1 }] });
    expect(blocks[4]).toMatchObject({ rows: [[[{ text: "Ca ngày" }], [{ text: "7.500.000 | tháng" }]]] });
    expect(searchKey("Hợp đồng Đà Nẵng")).toBe("hop dong da nang");
  });
});
```

`tests/unit/permissions-dot3.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { can, ROLE_PERMISSIONS, type Permission } from "@/lib/domain/permissions";
import type { RoleCode } from "@/lib/domain/types";

const DOT3: Permission[] = [
  "shift.read", "shift.manage", "shift.approve", "shift.self",
  "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "attendance.approve_pay",
  "payroll.read", "payroll.manage", "payslip.self",
  "contract.read", "contract.service.read", "contract.service.manage", "contract.labor.read", "contract.labor.manage", "contract.template.manage",
  "audit.read",
];
const EXPECT: Record<RoleCode, Permission[]> = {
  admin: DOT3,
  branch_manager: ["shift.read", "shift.manage", "shift.approve", "attendance.read", "attendance.record", "attendance.approve_time", "contract.read", "contract.service.read", "contract.service.manage"],
  hr: ["shift.read", "attendance.read", "contract.read", "contract.labor.read", "contract.labor.manage", "contract.template.manage"],
  accountant: ["attendance.read", "attendance.approve_pay", "payroll.read", "payroll.manage", "contract.read", "contract.service.read"],
  site_commander: ["shift.read", "shift.approve", "shift.self", "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "payslip.self"],
  guard: ["shift.self", "attendance.self", "payslip.self"],
};

describe("quyền Đợt 3 (spec Đợt 3 mục 4)", () => {
  it("mỗi vai trò có đúng tập quyền Đợt 3", () => {
    for (const role of Object.keys(EXPECT) as RoleCode[]) {
      expect(ROLE_PERMISSIONS[role].filter((p) => DOT3.includes(p)).sort()).toEqual([...EXPECT[role]].sort());
    }
  });
  it("NFR-1: chỉ nhân sự và quản trị xem hợp đồng lao động; chỉ kế toán và quản trị xem lương", () => {
    const roles = Object.keys(EXPECT) as RoleCode[];
    expect(roles.filter((r) => can({ role: r }, "contract.labor.read")).sort()).toEqual(["admin", "hr"]);
    expect(roles.filter((r) => can({ role: r }, "payroll.read")).sort()).toEqual(["accountant", "admin"]);
  });
  it("audit log chỉ quản trị", () => {
    expect((Object.keys(EXPECT) as RoleCode[]).filter((r) => can({ role: r }, "audit.read"))).toEqual(["admin"]);
  });
});
```

Run: `corepack pnpm vitest run tests/unit/{attendance,shift,formula,payroll,contract,docx-markdown,permissions-dot3}.test.ts`
Expected: FAIL (module chưa có).

- [x] **Step 2: Kiểu dữ liệu Đợt 3**

Nối khối sau vào cuối `src/lib/domain/types.ts` (đã typecheck độc lập):

```ts
// ===== Đợt 3: phân ca =====
export interface ShiftTemplate { id: ID; code: string; name: string; startTime: string; endTime: string; breakMinutes: number; isOvernight: boolean; active: boolean }
export interface StaffingRequirement { id: ID; siteId: ID; shiftTemplateId: ID; daysOfWeek: number[]; headcount: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }
export type RosterStatus = "draft" | "published";
export interface Roster { id: ID; siteId: ID; weekStart: ISODate; status: RosterStatus; createdBy: ID; createdAt: ISODateTime; publishedBy: ID | null; publishedAt: ISODateTime | null }
export type AssignmentSource = "manual" | "copied" | "replacement" | "swap";
export type AssignmentStatus = "planned" | "absent" | "replaced";
export interface ShiftAssignment {
  id: ID; rosterId: ID; siteId: ID; employeeId: ID; shiftTemplateId: ID; shiftDate: ISODate;
  plannedStart: ISODateTime; plannedEnd: ISODateTime; breakMinutes: number;
  source: AssignmentSource; status: AssignmentStatus; replacesAssignmentId: ID | null; absentAt: ISODateTime | null; replacedAt: ISODateTime | null; note: string;
}
export type LeaveType = "annual" | "sick" | "personal" | "unpaid";
export type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";
export interface LeaveRequest {
  id: ID; employeeId: ID; leaveType: LeaveType; startDate: ISODate; endDate: ISODate; reason: string; status: RequestStatus;
  createdAt: ISODateTime; decidedBy: ID | null; decidedAt: ISODateTime | null; decisionNote: string;
}
export type SwapStatus = "pending" | "accepted" | "approved" | "rejected" | "cancelled";
export interface ShiftSwapRequest {
  id: ID; fromAssignmentId: ID; requesterId: ID; toEmployeeId: ID; reason: string; status: SwapStatus; createdAt: ISODateTime;
  acceptedAt: ISODateTime | null; decidedBy: ID | null; decidedAt: ISODateTime | null; decisionNote: string;
}
export interface Holiday { date: ISODate; name: string }

// ===== Đợt 3: chấm công =====
export interface AttendanceMinutes { regular: number; night: number; overtime: number; holiday: number }
export type AttendanceStatus = "open" | "pending" | "time_approved" | "pay_approved" | "rejected";
export interface AttendanceRecord {
  id: ID; employeeId: ID; siteId: ID; shiftAssignmentId: ID | null; workDate: ISODate;
  checkInAt: ISODateTime; checkOutAt: ISODateTime | null; method: "app" | "commander"; methodNote: string; recordedBy: ID;
  minutes: AttendanceMinutes; lateMinutes: number; earlyLeaveMinutes: number; status: AttendanceStatus;
  timeApprovedBy: ID | null; timeApprovedAt: ISODateTime | null; payApprovedBy: ID | null; payApprovedAt: ISODateTime | null;
  rejectReason: string; returnNote: string;
}

// ===== Đợt 3: lương =====
export interface PayRate { id: ID; employeeId: ID | null; jobTitle: string | null; hourlyRateVnd: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }
export interface PayRateRecord extends PayRate { createdBy: ID; createdAt: ISODateTime }
export type FormulaStatus = "draft" | "active" | "retired";
export interface PayFormula { id: ID; code: string; name: string; version: number; expression: string; status: FormulaStatus; effectiveFrom: ISODate | null; createdBy: ID; createdAt: ISODateTime }
export type ComponentKind = "earning" | "allowance" | "deduction";
export interface PayComponent { id: ID; code: string; name: string; kind: ComponentKind; active: boolean }
export type PayrollStatus = "open" | "calculated" | "locked";
export interface PayrollPeriod {
  id: ID; code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate; status: PayrollStatus;
  calculatedAt: ISODateTime | null; calculatedBy: ID | null; inputHash: string | null; lockedAt: ISODateTime | null; lockedBy: ID | null;
}
export interface PayrollAdjustment { id: ID; periodId: ID; employeeId: ID; componentId: ID; amountVnd: number; note: string; sourcePeriodCode: string | null; createdBy: ID; createdAt: ISODateTime }
export interface PayslipLine { componentCode: string; kind: ComponentKind; description: string; quantity: number | null; unitAmountVnd: number | null; amountVnd: number }
export interface Payslip {
  id: ID; periodId: ID; employeeId: ID; totalMinutes: AttendanceMinutes; lines: PayslipLine[];
  grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: PayRate[]; formulaSnapshot: { code: string; version: number; expression: string }; calculatedAt: ISODateTime;
}

// ===== Đợt 3: hợp đồng =====
export type ContractStatus = "draft" | "active" | "terminated";
export interface ServiceContract {
  id: ID; contractNo: string; title: string; customerId: ID; projectIds: ID[]; signedDate: ISODate | null; effectiveFrom: ISODate; effectiveTo: ISODate | null;
  valueVnd: number | null; autoRenew: boolean; noticeDays: number; status: ContractStatus;
}
export interface ContractFileMeta { name: string; sizeBytes: number; sha256: string }
export type ContractDocKind = "main" | "annex";
export type ContractDocSource = "upload_word" | "upload_scan" | "generated";
export type ContractDocStatus = "draft" | "approved";
export interface ContractDocument {
  id: ID; contractType: "service" | "labor"; contractId: ID; kind: ContractDocKind; source: ContractDocSource; version: number; title: string;
  file: ContractFileMeta | null; contentMarkdown: string | null; warnings: string[]; templateId: ID | null; filledValues: Record<string, string>;
  status: ContractDocStatus; createdBy: ID; createdAt: ISODateTime; approvedBy: ID | null; approvedAt: ISODateTime | null;
}
export type TemplateStatus = "draft" | "legal_approved" | "retired";
export interface ContractTemplate {
  id: ID; code: string; contractType: "service" | "labor"; name: string; version: number; body: string; placeholders: string[];
  status: TemplateStatus; createdBy: ID; createdAt: ISODateTime; approvedBy: ID | null; approvedAt: ISODateTime | null;
}
export interface ContractReminder { id: ID; contractType: "service" | "labor"; contractId: ID; remindOn: ISODate; recipientUserId: ID; outboxId: ID; acknowledgedAt: ISODateTime | null }

// ===== Đợt 3: hệ thống =====
export interface CompanySettings { name: string; hotline: string; defaultGraceMinutes: number }
```

Sửa thêm trong `types.ts`:
- `AppUser`: thêm `status: "active" | "locked"; lastLoginAt: ISODateTime | null`.
- `LaborContract`: thêm `noticeDays: number`.
- `OutboxMessage.kind` thêm `"contract_reminder"`; `relatedType` thêm `"service_contract" | "labor_contract"`.

Sửa `src/lib/mock/store.ts`, interface `Db`, thêm sau khối "Đợt 2":

```ts
  // Đợt 3
  shiftTemplates: ShiftTemplate[]; staffing: StaffingRequirement[]; rosters: Roster[]; shiftAssignments: ShiftAssignment[];
  leaveRequests: LeaveRequest[]; swapRequests: ShiftSwapRequest[]; holidays: Holiday[]; attendance: AttendanceRecord[];
  payRates: PayRateRecord[]; payFormulas: PayFormula[]; payComponents: PayComponent[]; payrollPeriods: PayrollPeriod[];
  payrollAdjustments: PayrollAdjustment[]; payslips: Payslip[];
  serviceContracts: ServiceContract[]; contractDocuments: ContractDocument[]; contractTemplates: ContractTemplate[]; contractReminders: ContractReminder[];
  settings: { company: CompanySettings };
```

- [x] **Step 3: Cài đặt logic thuần**

Chép nguyên văn bảy file. Mỗi file chỉ import `./time`, `./format`, `./types` hoặc nhau; `docx-markdown.ts` dùng `node:zlib` nên **chỉ** được import từ lớp `data` hoặc route handler (không từ client component).

`src/lib/domain/attendance.ts` (luật C1–C4):

```ts
import { toVnDate, vnParts } from "./time";
import type { AttendanceMinutes, ISODate } from "./types";

/** Giờ đêm 22:00–06:00 (BLLĐ 2019 Điều 106 – tham khảo, chờ pháp chế xác nhận) */
export const NIGHT_FROM_HOUR = 22;
export const NIGHT_TO_HOUR = 6;
/** Trễ/về sớm dưới ngưỡng này không thành ngoại lệ (Q-C4) */
export const LATE_GRACE_MIN = 5;
/** Chấm công không gắn ca: quá 8 giờ làm (cộng giờ nghỉ) thì phần sau là làm thêm (Q-C2) */
export const NO_SHIFT_CAPACITY_MIN = 8 * 60;
/** Một lần chấm công dài quá 16 giờ coi là sai dữ liệu (quên chấm ra) */
export const MAX_RECORD_MIN = 16 * 60;

const MIN = 60_000;

export interface SplitInput {
  checkIn: Date; checkOut: Date;
  plannedStart: Date | null; plannedEnd: Date | null;
  breakMinutes: number;
  holidays: ReadonlySet<ISODate>;
}
export interface SplitResult { minutes: AttendanceMinutes; lateMinutes: number; earlyLeaveMinutes: number; workedMinutes: number }

export function isNightMinute(d: Date): boolean {
  const { hh } = vnParts(d);
  return hh >= NIGHT_FROM_HOUR || hh < NIGHT_TO_HOUR;
}

/**
 * Tách phút công (Q-C1, Q-C2, Q-C3). Mỗi phút thuộc đúng một nhóm theo thứ tự ưu tiên:
 * lễ → làm thêm → đêm → thường. Vào sớm hơn giờ ca không được tính; giờ nghỉ giữa ca trừ vào giờ thường rồi giờ đêm.
 */
export function splitMinutes(i: SplitInput): SplitResult {
  if (i.checkOut.getTime() <= i.checkIn.getTime()) throw new RangeError("Giờ ra phải sau giờ vào.");
  const start = i.plannedStart && i.checkIn < i.plannedStart ? i.plannedStart : i.checkIn;
  const total = Math.max(0, Math.floor((i.checkOut.getTime() - start.getTime()) / MIN));
  if (total > MAX_RECORD_MIN) throw new RangeError("Một lần chấm công không được dài quá 16 giờ.");
  const otFrom = i.plannedEnd ? i.plannedEnd.getTime() : start.getTime() + (NO_SHIFT_CAPACITY_MIN + i.breakMinutes) * MIN;
  const m: AttendanceMinutes = { regular: 0, night: 0, overtime: 0, holiday: 0 };
  for (let k = 0; k < total; k++) {
    const t = start.getTime() + k * MIN;
    const d = new Date(t);
    if (i.holidays.has(toVnDate(d))) m.holiday++;
    else if (t >= otFrom) m.overtime++;
    else if (isNightMinute(d)) m.night++;
    else m.regular++;
  }
  let rest = Math.min(i.breakMinutes, m.regular + m.night);
  const fromRegular = Math.min(rest, m.regular);
  m.regular -= fromRegular;
  rest -= fromRegular;
  m.night -= rest;
  const lateMinutes = i.plannedStart ? Math.max(0, Math.floor((i.checkIn.getTime() - i.plannedStart.getTime()) / MIN)) : 0;
  const earlyLeaveMinutes = i.plannedEnd ? Math.max(0, Math.floor((i.plannedEnd.getTime() - i.checkOut.getTime()) / MIN)) : 0;
  return { minutes: m, lateMinutes, earlyLeaveMinutes, workedMinutes: m.regular + m.night + m.overtime + m.holiday };
}

export type AttendanceException = "late" | "early_leave" | "missing_checkout" | "no_shift" | "overtime";

export function attendanceExceptions(r: {
  checkOutAt: Date | null; hasShift: boolean; plannedEnd: Date | null; lateMinutes: number; earlyLeaveMinutes: number; overtimeMinutes: number;
}, now: Date): AttendanceException[] {
  const out: AttendanceException[] = [];
  if (r.lateMinutes > LATE_GRACE_MIN) out.push("late");
  if (r.earlyLeaveMinutes > LATE_GRACE_MIN) out.push("early_leave");
  if (!r.checkOutAt && r.plannedEnd && now.getTime() > r.plannedEnd.getTime() + 2 * 3_600_000) out.push("missing_checkout");
  if (!r.hasShift) out.push("no_shift");
  if (r.overtimeMinutes > 0) out.push("overtime");
  return out;
}

export function sumMinutes(list: AttendanceMinutes[]): AttendanceMinutes {
  return list.reduce((a, b) => ({ regular: a.regular + b.regular, night: a.night + b.night, overtime: a.overtime + b.overtime, holiday: a.holiday + b.holiday }),
    { regular: 0, night: 0, overtime: 0, holiday: 0 });
}
```

`src/lib/domain/shift.ts` (luật P3, P7, P8):

```ts
import { addDays, vnDateTime } from "./time";
import type { ID, ISODate } from "./types";

/** Tham khảo BLLĐ 2019 (Điều 105, 109, 111) – chờ pháp chế xác nhận (NFR-3) */
export const MIN_REST_BETWEEN_SHIFTS_H = 12;
export const MIN_WEEKLY_REST_H = 24;
export const NORMAL_WEEK_HOURS = 48;

const H = 3_600_000;

export interface ShiftTime { startTime: string; endTime: string; isOvernight: boolean }

export function shiftWindow(t: ShiftTime, date: ISODate): { start: Date; end: Date } {
  return { start: vnDateTime(date, t.startTime), end: vnDateTime(t.isOvernight ? addDays(date, 1) : date, t.endTime) };
}

export interface PlannedShift { id: ID; employeeId: ID; siteId: ID; shiftDate: ISODate; templateId: ID; start: Date; end: Date; breakMinutes: number }
export type RosterIssueCode = "overlap" | "rest" | "weekly_rest" | "week_hours" | "cert" | "leave" | "understaffed" | "not_member";
export interface RosterIssue { code: RosterIssueCode; severity: "error" | "warning"; employeeId: ID | null; shiftIds: ID[]; date: ISODate | null; message: string }

export interface RosterCheckInput {
  weekStart: ISODate;
  siteId: ID;
  /** Mọi ca còn hiệu lực (không vắng, không bị thay) trong tuần ±1 ngày của các nhân viên có ca ở mục tiêu này, ở mọi mục tiêu */
  shifts: readonly PlannedShift[];
  requirements: readonly { templateId: ID; daysOfWeek: readonly number[]; headcount: number }[];
  /** Đơn nghỉ đã duyệt */
  leaves: readonly { employeeId: ID; fromDate: ISODate; toDate: ISODate }[];
  /** Ngày hết hạn chứng chỉ NVBV (null = không có chứng chỉ) */
  certExpiry: ReadonlyMap<ID, ISODate | null>;
  /** Nhân viên đang được điều động tới mục tiêu này */
  members: ReadonlySet<ID>;
  names: ReadonlyMap<ID, string>;
}

/** Kiểm lịch trực tuần của một mục tiêu (Q-P3). Có lỗi mức "error" thì không công bố được. */
export function rosterIssues(i: RosterCheckInput): RosterIssue[] {
  const out: RosterIssue[] = [];
  const weekEnd = addDays(i.weekStart, 6);
  const inWeek = (d: ISODate) => d >= i.weekStart && d <= weekEnd;
  const name = (id: ID) => i.names.get(id) ?? id;
  const byEmp = new Map<ID, PlannedShift[]>();
  for (const s of i.shifts) byEmp.set(s.employeeId, [...(byEmp.get(s.employeeId) ?? []), s]);

  for (const [emp, list] of byEmp) {
    const own = list.filter((s) => s.siteId === i.siteId && inWeek(s.shiftDate));
    if (own.length === 0) continue;
    const sorted = [...list].sort((a, b) => a.start.getTime() - b.start.getTime());
    for (let k = 1; k < sorted.length; k++) {
      const a = sorted[k - 1]!, b = sorted[k]!;
      if (!own.includes(a) && !own.includes(b)) continue;
      const gap = b.start.getTime() - a.end.getTime();
      if (gap < 0) out.push({ code: "overlap", severity: "error", employeeId: emp, shiftIds: [a.id, b.id], date: b.shiftDate, message: `${name(emp)} có hai ca trùng giờ.` });
      else if (gap < MIN_REST_BETWEEN_SHIFTS_H * H) out.push({ code: "rest", severity: "error", employeeId: emp, shiftIds: [a.id, b.id], date: b.shiftDate, message: `${name(emp)} chỉ nghỉ ${Math.floor(gap / H)} giờ giữa hai ca (cần ít nhất ${MIN_REST_BETWEEN_SHIFTS_H} giờ).` });
    }
    const weekFrom = vnDateTime(i.weekStart, "00:00").getTime(), weekTo = vnDateTime(addDays(i.weekStart, 7), "00:00").getTime();
    const inside = sorted.filter((s) => s.end.getTime() > weekFrom && s.start.getTime() < weekTo);
    let cursor = weekFrom, maxGap = 0, worked = 0;
    for (const s of inside) {
      maxGap = Math.max(maxGap, s.start.getTime() - cursor);
      cursor = Math.max(cursor, s.end.getTime());
      worked += (Math.min(s.end.getTime(), weekTo) - Math.max(s.start.getTime(), weekFrom)) / 60_000 - s.breakMinutes;
    }
    maxGap = Math.max(maxGap, weekTo - cursor);
    if (maxGap < MIN_WEEKLY_REST_H * H) out.push({ code: "weekly_rest", severity: "error", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} không có ${MIN_WEEKLY_REST_H} giờ nghỉ liền trong tuần.` });
    if (worked > NORMAL_WEEK_HOURS * 60) out.push({ code: "week_hours", severity: "warning", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} làm ${Math.round(worked / 60)} giờ trong tuần; phần vượt ${NORMAL_WEEK_HOURS} giờ là làm thêm.` });
    for (const s of own) {
      const exp = i.certExpiry.get(emp) ?? null;
      if (exp === null || exp < s.shiftDate) out.push({ code: "cert", severity: "error", employeeId: emp, shiftIds: [s.id], date: s.shiftDate, message: exp === null ? `${name(emp)} chưa có chứng chỉ nghiệp vụ bảo vệ.` : `Chứng chỉ nghiệp vụ của ${name(emp)} hết hạn trước ngày trực.` });
      if (i.leaves.some((l) => l.employeeId === emp && l.fromDate <= s.shiftDate && s.shiftDate <= l.toDate)) out.push({ code: "leave", severity: "error", employeeId: emp, shiftIds: [s.id], date: s.shiftDate, message: `${name(emp)} có đơn nghỉ đã duyệt ngày này.` });
    }
    if (!i.members.has(emp)) out.push({ code: "not_member", severity: "warning", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} chưa được điều động tới mục tiêu này.` });
  }

  for (let d = 0; d < 7; d++) {
    const date = addDays(i.weekStart, d);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const r of i.requirements) {
      if (!r.daysOfWeek.includes(dow)) continue;
      const have = i.shifts.filter((s) => s.siteId === i.siteId && s.shiftDate === date && s.templateId === r.templateId).length;
      if (have < r.headcount) out.push({ code: "understaffed", severity: "warning", employeeId: null, shiftIds: [], date, message: `Thiếu ${r.headcount - have} người.` });
    }
  }
  return out;
}

export const canPublish = (issues: readonly RosterIssue[]) => issues.every((x) => x.severity !== "error");

export interface ReplacementCandidate { employeeId: ID; fullName: string; member: boolean; weekMinutes: number; blocking: RosterIssueCode[] }

/**
 * Xếp hạng người thay (Q-P6): bỏ người có lỗi chặn nếu nhận ca này; còn lại ưu tiên người thuộc mục tiêu,
 * rồi ít giờ trong tuần, rồi tên.
 */
export function rankReplacements(cands: readonly ReplacementCandidate[]): ReplacementCandidate[] {
  return cands.filter((c) => c.blocking.length === 0)
    .sort((a, b) => Number(b.member) - Number(a.member) || a.weekMinutes - b.weekMinutes || a.fullName.localeCompare(b.fullName, "vi"));
}

/** Giờ cam kết thay người (website Công ty: 24 giờ). Tính từ lúc đánh vắng tới lúc có người nhận ca thay. */
export const REPLACEMENT_SLA_H = 24;
export function replacementOverdue(absentAt: Date, replacedAt: Date | null, now: Date): boolean {
  return (replacedAt ?? now).getTime() - absentAt.getTime() > REPLACEMENT_SLA_H * H;
}
```

`src/lib/domain/formula.ts` (luật L2, L3):

```ts
/** Bộ đánh giá công thức lương tự viết (R10: "không eval mã tùy ý"; không thêm gói npm). */
export const FORMULA_VARIABLES = ["gio_thuong", "gio_dem", "gio_them", "gio_le", "don_gia"] as const;
export type FormulaVariable = (typeof FORMULA_VARIABLES)[number];
export const FORMULA_FUNCTIONS = ["min", "max", "round"] as const;
type Fn = (typeof FORMULA_FUNCTIONS)[number];

export type FormulaNode =
  | { t: "num"; v: number }
  | { t: "var"; name: string }
  | { t: "neg"; e: FormulaNode }
  | { t: "bin"; op: "+" | "-" | "*" | "/"; l: FormulaNode; r: FormulaNode }
  | { t: "call"; fn: Fn; args: FormulaNode[] };

export class FormulaError extends Error {
  readonly pos: number;
  constructor(message: string, pos: number) { super(message); this.name = "FormulaError"; this.pos = pos; }
}

export const FORMULA_MAX_LENGTH = 500;
const MAX_DEPTH = 20;

type Tok = { k: "num"; v: number; pos: number } | { k: "id"; v: string; pos: number } | { k: "op"; v: string; pos: number } | { k: "end"; pos: number };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (c === " " || c === "\t" || c === "\n") { i++; continue; }
    const num = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (num) { out.push({ k: "num", v: Number(num[0]), pos: i }); i += num[0].length; continue; }
    const id = /^[a-z_][a-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ k: "id", v: id[0], pos: i }); i += id[0].length; continue; }
    if ("+-*/(),".includes(c)) { out.push({ k: "op", v: c, pos: i }); i++; continue; }
    if (/[A-Z]/.test(c)) throw new FormulaError("Tên biến viết chữ thường, không dấu.", i);
    throw new FormulaError(`Ký tự không dùng được: "${c}".`, i);
  }
  out.push({ k: "end", pos: src.length });
  return out;
}

export function parseFormula(src: string, allowed: readonly string[] = FORMULA_VARIABLES): FormulaNode {
  if (src.trim() === "") throw new FormulaError("Công thức đang trống.", 0);
  if (src.length > FORMULA_MAX_LENGTH) throw new FormulaError(`Công thức dài quá ${FORMULA_MAX_LENGTH} ký tự.`, FORMULA_MAX_LENGTH);
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p]!;
  const isOp = (v: string) => { const t = peek(); return t.k === "op" && t.v === v; };
  const expect = (v: string) => {
    if (!isOp(v)) throw new FormulaError(`Thiếu "${v}".`, peek().pos);
    p++;
  };
  const expr = (depth: number): FormulaNode => {
    if (depth > MAX_DEPTH) throw new FormulaError("Công thức lồng quá sâu.", peek().pos);
    let l = term(depth);
    while (isOp("+") || isOp("-")) { const op = (toks[p++] as { v: "+" | "-" }).v; l = { t: "bin", op, l, r: term(depth) }; }
    return l;
  };
  const term = (depth: number): FormulaNode => {
    let l = unary(depth);
    while (isOp("*") || isOp("/")) { const op = (toks[p++] as { v: "*" | "/" }).v; l = { t: "bin", op, l, r: unary(depth) }; }
    return l;
  };
  const unary = (depth: number): FormulaNode => {
    if (isOp("-")) { p++; if (depth + 1 > MAX_DEPTH) throw new FormulaError("Công thức lồng quá sâu.", peek().pos); return { t: "neg", e: unary(depth + 1) }; }
    return primary(depth);
  };
  const primary = (depth: number): FormulaNode => {
    const t = peek();
    if (t.k === "num") { p++; return { t: "num", v: t.v }; }
    if (t.k === "id") {
      p++;
      if (isOp("(")) {
        if (!(FORMULA_FUNCTIONS as readonly string[]).includes(t.v)) throw new FormulaError(`Không có hàm "${t.v}". Dùng: ${FORMULA_FUNCTIONS.join(", ")}.`, t.pos);
        p++;
        const args: FormulaNode[] = [];
        if (!isOp(")")) {
          args.push(expr(depth + 1));
          while (isOp(",")) { p++; args.push(expr(depth + 1)); }
        }
        expect(")");
        if (t.v === "round" && args.length !== 1) throw new FormulaError("Hàm round nhận đúng 1 giá trị.", t.pos);
        if (args.length === 0) throw new FormulaError(`Hàm ${t.v} cần ít nhất 1 giá trị.`, t.pos);
        return { t: "call", fn: t.v as Fn, args };
      }
      if (!allowed.includes(t.v)) throw new FormulaError(`Không có biến "${t.v}". Dùng: ${allowed.join(", ")}.`, t.pos);
      return { t: "var", name: t.v };
    }
    if (t.k === "op" && t.v === "(") { p++; const e = expr(depth + 1); expect(")"); return e; }
    throw new FormulaError(t.k === "end" ? "Công thức kết thúc giữa chừng." : `Không mong đợi "${t.v}" ở đây.`, t.pos);
  };
  const root = expr(0);
  if (peek().k !== "end") throw new FormulaError(`Thừa "${(peek() as { v: string }).v}" ở cuối.`, peek().pos);
  return root;
}

export function evalFormula(n: FormulaNode, vars: Readonly<Record<string, number>>): number {
  const v = ((): number => {
    switch (n.t) {
      case "num": return n.v;
      case "var": {
        const x = vars[n.name];
        if (x === undefined) throw new FormulaError(`Thiếu giá trị cho biến "${n.name}".`, -1);
        return x;
      }
      case "neg": return -evalFormula(n.e, vars);
      case "bin": {
        const l = evalFormula(n.l, vars), r = evalFormula(n.r, vars);
        if (n.op === "/" && r === 0) throw new FormulaError("Công thức chia cho 0.", -1);
        return n.op === "+" ? l + r : n.op === "-" ? l - r : n.op === "*" ? l * r : l / r;
      }
      case "call": {
        const a = n.args.map((x) => evalFormula(x, vars));
        return n.fn === "min" ? Math.min(...a) : n.fn === "max" ? Math.max(...a) : Math.round(a[0]!);
      }
    }
  })();
  if (!Number.isFinite(v)) throw new FormulaError("Kết quả không phải số hữu hạn.", -1);
  return v;
}

export function variablesUsed(n: FormulaNode, acc = new Set<string>()): Set<string> {
  if (n.t === "var") acc.add(n.name);
  else if (n.t === "neg") variablesUsed(n.e, acc);
  else if (n.t === "bin") { variablesUsed(n.l, acc); variablesUsed(n.r, acc); }
  else if (n.t === "call") n.args.forEach((a) => variablesUsed(a, acc));
  return acc;
}

/** Công thức mặc định của seed. Hệ số theo BLLĐ 2019 Điều 98 – tham khảo, chờ kế toán và pháp chế xác nhận (K2). */
export const DEFAULT_FORMULA = "gio_thuong * don_gia + gio_dem * don_gia * 1.3 + gio_them * don_gia * 1.5 + gio_le * don_gia * 3";
```

`src/lib/domain/payroll.ts` (luật L1, L5, L6, L11):

```ts
import { evalFormula, parseFormula } from "./formula";
import { formatDate, formatVnd } from "./format";
import type { AttendanceMinutes, ComponentKind, ID, ISODate, PayRate, PayslipLine } from "./types";

export class PayrollError extends Error { constructor(message: string) { super(message); this.name = "PayrollError"; } }

const covers = (r: Pick<PayRate, "effectiveFrom" | "effectiveTo">, date: ISODate) => r.effectiveFrom <= date && (r.effectiveTo === null || date <= r.effectiveTo);

/** Đơn giá áp cho một ngày: riêng người trước, rồi theo chức danh (ERD 10). Trả null nếu không có. */
export function pickRate(rates: readonly PayRate[], emp: { id: ID; jobTitle: string }, date: ISODate): PayRate | null {
  const own = rates.filter((r) => r.employeeId === emp.id && covers(r, date));
  if (own.length) return own.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0]!;
  const byTitle = rates.filter((r) => r.employeeId === null && r.jobTitle === emp.jobTitle && covers(r, date));
  return byTitle.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null;
}

/** Đơn giá mới không được chồng khoảng hiệu lực với đơn giá cùng đối tượng (ERD: exclusion constraint daterange) */
export function overlappingRates(rates: readonly PayRate[], c: Pick<PayRate, "employeeId" | "jobTitle" | "effectiveFrom" | "effectiveTo"> & { id?: ID }): PayRate[] {
  const end = (d: ISODate | null) => d ?? "9999-12-31";
  return rates.filter((r) => r.id !== c.id && r.employeeId === c.employeeId && r.jobTitle === c.jobTitle
    && r.effectiveFrom <= end(c.effectiveTo) && c.effectiveFrom <= end(r.effectiveTo));
}

export interface PayRecord { workDate: ISODate; minutes: AttendanceMinutes }
export interface PayAdjustmentInput { componentCode: string; componentName: string; kind: Exclude<ComponentKind, "earning">; amountVnd: number; note: string }
export interface PayslipCalc {
  minutes: AttendanceMinutes; lines: PayslipLine[]; grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: { rateId: ID; hourlyRateVnd: number; effectiveFrom: ISODate; source: "employee" | "job_title" }[];
}

/**
 * Tính phiếu lương (Q-L1…Q-L5). Bản chấm công được nhóm theo đơn giá áp cho ngày làm; mỗi nhóm tính công thức một lần
 * và ra một dòng "Lương giờ công". Mỗi dòng làm tròn tới đồng.
 */
export function calcPayslip(input: {
  employee: { id: ID; code: string; jobTitle: string };
  records: readonly PayRecord[]; rates: readonly PayRate[]; expression: string; adjustments: readonly PayAdjustmentInput[];
}): PayslipCalc {
  const ast = parseFormula(input.expression);
  const groups = new Map<ID, { rate: PayRate; m: AttendanceMinutes }>();
  const total: AttendanceMinutes = { regular: 0, night: 0, overtime: 0, holiday: 0 };
  for (const r of input.records) {
    const rate = pickRate(input.rates, input.employee, r.workDate);
    if (!rate) throw new PayrollError(`${input.employee.code} chưa có đơn giá áp cho ngày ${formatDate(r.workDate)}.`);
    const g = groups.get(rate.id) ?? { rate, m: { regular: 0, night: 0, overtime: 0, holiday: 0 } };
    for (const k of ["regular", "night", "overtime", "holiday"] as const) { g.m[k] += r.minutes[k]; total[k] += r.minutes[k]; }
    groups.set(rate.id, g);
  }
  const ordered = [...groups.values()].sort((a, b) => a.rate.effectiveFrom.localeCompare(b.rate.effectiveFrom));
  const lines: PayslipLine[] = ordered.map(({ rate, m }) => {
    const vars = { gio_thuong: m.regular / 60, gio_dem: m.night / 60, gio_them: m.overtime / 60, gio_le: m.holiday / 60, don_gia: rate.hourlyRateVnd };
    const hours = (m.regular + m.night + m.overtime + m.holiday) / 60;
    return {
      componentCode: "LUONG_GIO", kind: "earning",
      description: `Lương giờ công – đơn giá ${formatVnd(rate.hourlyRateVnd)}/giờ từ ${formatDate(rate.effectiveFrom)}`,
      quantity: Math.round(hours * 100) / 100, unitAmountVnd: rate.hourlyRateVnd, amountVnd: Math.round(evalFormula(ast, vars)),
    };
  });
  for (const a of input.adjustments) {
    if (!Number.isInteger(a.amountVnd) || a.amountVnd < 0) throw new PayrollError(`Số tiền của "${a.componentName}" phải là số nguyên không âm.`);
    lines.push({ componentCode: a.componentCode, kind: a.kind, description: a.note ? `${a.componentName} – ${a.note}` : a.componentName, quantity: null, unitAmountVnd: null, amountVnd: a.amountVnd });
  }
  const grossVnd = lines.filter((l) => l.kind !== "deduction").reduce((s, l) => s + l.amountVnd, 0);
  const deductionVnd = lines.filter((l) => l.kind === "deduction").reduce((s, l) => s + l.amountVnd, 0);
  return {
    minutes: total, lines, grossVnd, deductionVnd, netVnd: grossVnd - deductionVnd,
    rateSnapshot: ordered.map(({ rate }) => ({ rateId: rate.id, hourlyRateVnd: rate.hourlyRateVnd, effectiveFrom: rate.effectiveFrom, source: rate.employeeId ? "employee" : "job_title" })),
  };
}

/** Kỳ lương theo tháng: mã yyyy-MM, chốt công ngày 3 tháng sau (Q-L6) */
export function monthPeriod(code: string): { code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(code)) throw new PayrollError("Mã kỳ phải có dạng yyyy-MM.");
  const [y, m] = code.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { code, startDate: `${code}-01`, endDate: `${code}-${pad(last)}`, cutoffDate: `${ny}-${pad(nm)}-03` };
}
```

`src/lib/domain/contract.ts` (luật H3, H4, H5):

```ts
import { addDays } from "./time";
import type { ISODate } from "./types";

export const LABOR_NOTICE_DAYS = 30;

export type ContractPhase = "draft" | "active" | "expiring" | "expired" | "terminated";

export function reminderDate(effectiveTo: ISODate | null, noticeDays: number): ISODate | null {
  return effectiveTo ? addDays(effectiveTo, -noticeDays) : null;
}

/** Trạng thái hiển thị (Q-H3): "sắp hết hạn" từ ngày nhắc; "hết hạn" sau effectiveTo. Không lưu, tính khi đọc. */
export function contractPhase(c: { status: "draft" | "active" | "terminated"; effectiveTo: ISODate | null; noticeDays: number }, today: ISODate): ContractPhase {
  if (c.status !== "active") return c.status;
  if (c.effectiveTo && today > c.effectiveTo) return "expired";
  const r = reminderDate(c.effectiveTo, c.noticeDays);
  return r && today >= r ? "expiring" : "active";
}

/** Điền mẫu: {{khoa}} → giá trị. Trả cả các khóa còn thiếu để chặn duyệt. */
export function fillTemplate(body: string, values: Readonly<Record<string, string>>): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const text = body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, k: string) => {
    const v = values[k]?.trim();
    if (!v) { missing.add(k); return `{{${k}}}`; }
    return v;
  });
  return { text, missing: [...missing] };
}

export function placeholdersOf(body: string): string[] {
  return [...new Set([...body.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/g)].map((m) => m[1]!))];
}
```

`src/lib/domain/docx-markdown.ts` (luật H1):

```ts
import { inflateRawSync } from "node:zlib";

/** Chuyển .docx → Markdown không dùng gói ngoài (Q-H1). Chỉ giữ chữ, tiêu đề, đậm/nghiêng, danh sách, bảng. */
export const DOCX_MAX_BYTES = 5 * 1024 * 1024;
const MAX_ENTRY_BYTES = 20 * 1024 * 1024;

export class DocxError extends Error { constructor(message: string) { super(message); this.name = "DocxError"; } }

/** Đọc một file trong gói zip (đủ cho .docx: stored hoặc deflate) */
export function readZipEntry(buf: Buffer, name: string): Buffer | null {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new DocxError("Tệp không phải .docx hợp lệ.");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new DocxError("Tệp .docx bị hỏng.");
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const fnLen = buf.readUInt16LE(p + 28), exLen = buf.readUInt16LE(p + 30), cmLen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const fname = buf.toString("utf8", p + 46, p + 46 + fnLen);
    p += 46 + fnLen + exLen + cmLen;
    if (fname !== name) continue;
    if (usize > MAX_ENTRY_BYTES) throw new DocxError("Nội dung tệp quá lớn.");
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new DocxError("Tệp .docx bị hỏng.");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    if (method === 0) return Buffer.from(data);
    if (method === 8) return inflateRawSync(data, { maxOutputLength: MAX_ENTRY_BYTES });
    throw new DocxError("Tệp .docx dùng kiểu nén không hỗ trợ.");
  }
  return null;
}

const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const esc = (s: string) => s.replace(/([\\*_|`])/g, "\\$1");
const on = (rpr: string, tag: string) => new RegExp(`<w:${tag}(?:\\s+w:val="(?!0|false)[^"]*")?\\s*/>`).test(rpr);

function headingStyles(stylesXml: string | null): Map<string, number> {
  const map = new Map<string, number>();
  if (!stylesXml) return map;
  for (const m of stylesXml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const nm = /<w:name w:val="([^"]+)"/.exec(m[2]!)?.[1]?.toLowerCase() ?? "";
    const h = /^heading ([1-6])$/.exec(nm);
    if (h) map.set(m[1]!, Number(h[1]));
    else if (nm === "title") map.set(m[1]!, 1);
  }
  return map;
}

function runsToMd(pXml: string, warn: (w: string) => void): string {
  const parts: { text: string; b: boolean; i: boolean }[] = [];
  for (const r of pXml.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)) {
    const body = r[1]!;
    const rpr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(body)?.[1] ?? "";
    if (/<w:drawing\b|<w:pict\b/.test(body)) warn("image");
    let text = "";
    for (const t of body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) text += t[1] !== undefined ? decode(t[1]) : t[0] === "<w:tab/>" ? " " : "\n";
    if (!text) continue;
    const b = on(rpr, "b"), i = on(rpr, "i");
    const last = parts.at(-1);
    if (last && last.b === b && last.i === i) last.text += text; else parts.push({ text, b, i });
  }
  return parts.map((x) => {
    const lead = /^\s*/.exec(x.text)![0], trail = /\s*$/.exec(x.text)![0], core = x.text.trim();
    if (!core) return x.text;
    const mark = x.b && x.i ? "***" : x.b ? "**" : x.i ? "*" : "";
    return `${lead}${mark}${esc(core)}${mark}${trail}`;
  }).join("");
}

export function docxToMarkdown(buf: Buffer): { markdown: string; warnings: string[] } {
  if (buf.length > DOCX_MAX_BYTES) throw new DocxError("Tệp lớn hơn 5 MB.");
  const doc = readZipEntry(buf, "word/document.xml");
  if (!doc) throw new DocxError("Không tìm thấy nội dung văn bản trong tệp.");
  const styles = headingStyles(readZipEntry(buf, "word/styles.xml")?.toString("utf8") ?? null);
  const xml = doc.toString("utf8");
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? "";
  let images = 0, nested = false;
  const warn = (w: string) => { if (w === "image") images++; };
  const out: string[] = [];
  for (const m of body.matchAll(/<w:tbl>([\s\S]*?)<\/w:tbl>|<w:p\b[^>]*\/>|<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)) {
    if (m[1] !== undefined) {
      if (/<w:tbl>/.test(m[1])) nested = true;
      const rows = [...m[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)].map((tr) =>
        [...tr[1]!.matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((tc) =>
          [...tc[1]!.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map((p) => runsToMd(p[1]!, warn).replace(/\n/g, " ").trim()).filter(Boolean).join(" ")));
      if (rows.length === 0) continue;
      const cols = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, k) => r[k] ?? "").join(" | ")} |`;
      out.push([line(rows[0]!), `| ${Array(cols).fill("---").join(" | ")} |`, ...rows.slice(1).map(line)].join("\n"));
      continue;
    }
    const p = m[2] ?? "";
    const text = runsToMd(p, warn).trim();
    if (!text) continue;
    const styleId = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1];
    const level = styleId ? styles.get(styleId) : undefined;
    const ilvl = /<w:numPr>[\s\S]*?<w:ilvl w:val="(\d+)"/.exec(p)?.[1];
    if (level) out.push(`${"#".repeat(Math.min(level, 3))} ${text.replace(/\n/g, " ")}`);
    else if (ilvl !== undefined || /<w:numPr>/.test(p)) out.push(`${"  ".repeat(Number(ilvl ?? 0))}- ${text.replace(/\n/g, " ")}`);
    else out.push(text.replace(/^(#|\d+\.|- )/, "\\$1"));
  }
  const warnings: string[] = [];
  if (images) warnings.push(`Bỏ qua ${images} hình ảnh (xem ở tệp gốc).`);
  if (nested) warnings.push("Có bảng lồng trong bảng: phần lồng có thể hiển thị chưa đúng.");
  return { markdown: out.join("\n\n").replace(/\n(- )/g, "\n$1").replace(/(^|\n)((?: {2})*- [^\n]*)\n\n(?=(?: {2})*- )/g, "$1$2\n"), warnings };
}
```

`src/lib/domain/markdown.ts` (vẽ văn bản, luật H6):

```ts
/** Đọc Markdown do docxToMarkdown hoặc fillTemplate sinh ra, thành khối để React vẽ (không dùng dangerouslySetInnerHTML). */
export type Inline = { text: string; b: boolean; i: boolean } | { br: true };
export type MdBlock =
  | { t: "h"; level: 1 | 2 | 3; content: Inline[] }
  | { t: "p"; content: Inline[] }
  | { t: "ul"; items: { level: number; content: Inline[] }[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let b = false, i = false, buf = "";
  const flush = () => { if (buf) { out.push({ text: buf, b, i }); buf = ""; } };
  for (let k = 0; k < s.length; k++) {
    const c = s[k]!;
    if (c === "\\" && k + 1 < s.length) { buf += s[++k]; continue; }
    if (c === "\n") { flush(); out.push({ br: true }); continue; }
    if (c === "*") {
      const n = s.startsWith("***", k) ? 3 : s.startsWith("**", k) ? 2 : 1;
      flush();
      if (n === 3) { b = !b; i = !i; } else if (n === 2) b = !b; else i = !i;
      k += n - 1;
      continue;
    }
    buf += c;
  }
  flush();
  return out;
}

const splitRow = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim());

export function parseMarkdown(md: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  for (const chunk of md.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");
    if (lines.length === 0) continue;
    const first = lines[0]!;
    const h = /^(#{1,3}) (.*)$/.exec(first);
    if (h && lines.length === 1) { blocks.push({ t: "h", level: h[1]!.length as 1 | 2 | 3, content: parseInline(h[2]!) }); continue; }
    if (lines.every((l) => /^( {2})*- /.test(l))) {
      blocks.push({ t: "ul", items: lines.map((l) => ({ level: (/^ */.exec(l)![0].length) / 2, content: parseInline(l.trim().slice(2)) })) });
      continue;
    }
    if (lines.length >= 2 && first.trim().startsWith("|") && /^\|?\s*-{3,}/.test(lines[1]!.trim())) {
      blocks.push({ t: "table", head: splitRow(first).map(parseInline), rows: lines.slice(2).map((l) => splitRow(l).map(parseInline)) });
      continue;
    }
    blocks.push({ t: "p", content: parseInline(lines.join("\n")) });
  }
  return blocks;
}

/** Bỏ dấu, viết thường để tìm kiếm trong kho hợp đồng */
export function searchKey(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}
```

Run: `corepack pnpm vitest run tests/unit/{attendance,shift,formula,payroll,contract,docx-markdown}.test.ts`
Expected: PASS (35 test).

- [x] **Step 4: Schema form Đợt 3**

Tạo `src/lib/domain/dot3-schemas.ts` (zod 4, thông báo `{ error: "…" }` tiếng Việt), gộp vào `FORM_SCHEMAS` như `dot2-form-schemas.ts`. Mỗi schema có test hợp lệ/không hợp lệ trong `tests/unit/dot3-schemas.test.ts`:

| Schema | Trường và luật |
|---|---|
| `shiftAssignmentSchema` | `employeeId` (bắt buộc), `shiftTemplateId`, `shiftDate` (ngày thật trong tuần của lịch), `note` ≤ 200 |
| `staffingSchema` | `shiftTemplateId`, `daysOfWeek` (1–7, ≥ 1 ngày), `headcount` 1–20, `effectiveFrom`, `effectiveTo` ≥ `effectiveFrom` hoặc trống |
| `leaveRequestSchema` | `leaveType`, `startDate` ≥ hôm nay, `endDate` ≥ `startDate`, khoảng ≤ 60 ngày, `reason` 5–500 (P6) |
| `swapRequestSchema` | `fromAssignmentId`, `toEmployeeId` ≠ người xin, `reason` 5–300 |
| `decisionSchema` | `decision` approve/reject, `note` bắt buộc khi reject (≥ 5) |
| `attendanceManualSchema` | `employeeId`, `siteId`, `shiftAssignmentId` (trống được), `checkInDate`, `checkInTime`, `checkOutDate`, `checkOutTime`, `reason` 5–300 (C7); giờ ra > giờ vào, ≤ 16 giờ |
| `attendanceEditSchema` | 4 trường giờ + `reason` 5–300 (C8) |
| `payRateSchema` | đúng một trong `employeeId`/`jobTitle`, `hourlyRateVnd` nguyên 1.000–10.000.000, `effectiveFrom`, `effectiveTo` |
| `payFormulaSchema` | `expression` qua `parseFormula` (lỗi trả về `message` của `FormulaError`), `name` |
| `payComponentSchema` | `code` `^[A-Z][A-Z0-9_]{1,19}$`, `name`, `kind` allowance/deduction |
| `adjustmentSchema` | `employeeId`, `componentId`, `amountVnd` nguyên dương ≤ 1.000.000.000, `note` 5–300 |
| `serviceContractSchema` | `contractNo`, `title`, `customerId`, `projectIds[]`, `signedDate`, `effectiveFrom`, `effectiveTo`, `valueVnd`, `autoRenew`, `noticeDays` 0–180 |
| `templateSchema` | `code`, `contractType`, `name`, `body` ≥ 20 ký tự, mọi `{{…}}` đúng dạng `[a-z0-9_]+` |
| `generateDocSchema` | `templateId`, `contractType`, `contractId`, `values: Record<string,string>` |
| `userSchema` | `username` `^[a-z0-9.]{3,30}$`, `displayName`, `role`, `scopeKey`, `employeeId` (bắt buộc khi vai trò chỉ huy/bảo vệ) (H-1) |
| `companySchema` | `name` 3–200, `hotline` dạng số điện thoại VN, `defaultGraceMinutes` 0–60 |
| `holidaySchema`, `shiftTemplateSchema` | ngày thật + tên; `startTime`/`endTime` `HH:mm`, `breakMinutes` 0–120 |

- [x] **Step 5: Quyền, menu, sidebar**

Áp diff quyền (đã chạy với test Step 1):

```diff
--- a/src/lib/domain/permissions.ts
+++ b/src/lib/domain/permissions.ts
@@ -5,7 +5,13 @@
   | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin"
   | "incident.read" | "incident.write" | "action.read" | "action.manage" | "action.update"
   | "weekly_report.read" | "weekly_report.submit" | "weekly_report.review" | "weekly_report.configure"
-  | "training.read" | "training.manage" | "training.learn" | "customer.write" | "survey.read" | "survey.manage";
+  | "training.read" | "training.manage" | "training.learn" | "customer.write" | "survey.read" | "survey.manage"
+  // Đợt 3
+  | "shift.read" | "shift.manage" | "shift.approve" | "shift.self"
+  | "attendance.read" | "attendance.self" | "attendance.record" | "attendance.approve_time" | "attendance.approve_pay"
+  | "payroll.read" | "payroll.manage" | "payslip.self"
+  | "contract.read" | "contract.service.read" | "contract.service.manage" | "contract.labor.read" | "contract.labor.manage" | "contract.template.manage"
+  | "audit.read";
 
 const ALL: Permission[] = [
   "dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read",
@@ -13,6 +19,11 @@
   "incident.read", "incident.write", "action.read", "action.manage", "action.update",
   "weekly_report.read", "weekly_report.submit", "weekly_report.review", "weekly_report.configure",
   "training.read", "training.manage", "training.learn", "customer.write", "survey.read", "survey.manage",
+  "shift.read", "shift.manage", "shift.approve", "shift.self",
+  "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "attendance.approve_pay",
+  "payroll.read", "payroll.manage", "payslip.self",
+  "contract.read", "contract.service.read", "contract.service.manage", "contract.labor.read", "contract.labor.manage", "contract.template.manage",
+  "audit.read",
 ];
 
 export const ROLE_LABEL: Record<RoleCode, string> = {
@@ -23,12 +34,17 @@
 export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
   admin: ALL,
   branch_manager: ["dashboard.read", "employee.read", "employee.write", "profile.export", "labor_book.read", "site.read", "patrol.read", "patrol.configure", "report.read", "report.approve",
-    "incident.read", "incident.write", "action.read", "action.manage", "weekly_report.read", "weekly_report.review", "training.read", "customer.write", "survey.read"],
-  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read", "training.read", "training.manage"],
-  accountant: ["dashboard.read", "employee.read", "employee.read_sensitive"],
+    "incident.read", "incident.write", "action.read", "action.manage", "weekly_report.read", "weekly_report.review", "training.read", "customer.write", "survey.read",
+    "shift.read", "shift.manage", "shift.approve", "attendance.read", "attendance.record", "attendance.approve_time",
+    "contract.read", "contract.service.read", "contract.service.manage"],
+  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read", "training.read", "training.manage",
+    "shift.read", "attendance.read", "contract.read", "contract.labor.read", "contract.labor.manage", "contract.template.manage"],
+  accountant: ["dashboard.read", "employee.read", "employee.read_sensitive",
+    "attendance.read", "attendance.approve_pay", "payroll.read", "payroll.manage", "contract.read", "contract.service.read"],
   site_commander: ["dashboard.read", "employee.read", "site.read", "patrol.read", "patrol.submit", "report.read",
-    "incident.read", "incident.write", "action.read", "action.update", "weekly_report.read", "weekly_report.submit", "training.learn"],
-  guard: ["patrol.submit", "training.learn"],
+    "incident.read", "incident.write", "action.read", "action.update", "weekly_report.read", "weekly_report.submit", "training.learn",
+    "shift.read", "shift.approve", "shift.self", "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "payslip.self"],
+  guard: ["patrol.submit", "training.learn", "shift.self", "attendance.self", "payslip.self"],
 };
 
 export function can(user: Pick<AppUser, "role">, perm: Permission): boolean {
```

`nav-config.ts`: đổi quyền của 7 mục Đợt 3 theo spec Đợt 3 mục 4 (Phân ca `shift.read`, Chấm công `attendance.read`, Lương `payroll.read`, Hợp đồng `contract.read`, Audit log `audit.read`); thêm `export const BUILT_BATCH = 3;` và đổi `splitProposed` thành lọc `i.proposed && i.batch > BUILT_BATCH` (Q25). `app-sidebar.tsx`: mục `proposed` trong nhóm chính hiện `StatusChip` nhỏ "Đề xuất" (tone `neutral`) sau tên.

Sửa test cũ (lý do: quyền Đợt 3 cố ý thêm vào hai vai trò):
- `tests/unit/permissions-dot2.test.ts`: thêm `const dot2 = (r: RoleCode) => ROLE_PERMISSIONS[r].filter((p) => !/^(shift|attendance|payroll|payslip|contract|audit)\./.test(p));` và đổi hai dòng `ROLE_PERMISSIONS.guard`, `ROLE_PERMISSIONS.accountant` thành `dot2("guard")`, `dot2("accountant")` (giá trị mong đợi giữ nguyên).
- `tests/unit/nav-split.test.ts`: `proposed` rỗng; `main` có 4 mục `proposed` (Phân ca, Chấm công, Lương, Hợp đồng); kế toán thấy "Lương", chỉ huy không thấy "Lương".
- `tests/unit/nav-config.test.ts`: giữ (4 mục `proposed` không đổi).

Run: `corepack pnpm vitest run tests/unit/{permissions,permissions-dot2,permissions-dot3,nav-split,nav-config}.test.ts` → PASS.

- [x] **Step 6: Seed Đợt 3**

Tạo `src/lib/mock/seed-dot3.ts`, export `seedDot3(db: Db, now: Date): void`, gọi cuối `createSeedData` sau `seedDot2`. **Không dùng RNG**, chỉ thêm bảng mới, trừ hai chỗ sửa có chủ ý: `users[*].status = "active"`, `lastLoginAt = null`; `laborContracts[*].noticeDays = 30` và `effectiveTo` theo Q24. Mã cố định thêm vào `IDS` trong `fixtures.ts` (`IDS.shiftTemplates`, `IDS.periods`, `IDS.formulas`, `IDS.serviceContracts`, `IDS.templates`). Gọi `today = toVnDate(now)`, `w0 = weekStartOf(today)`.

| Bảng | Dữ liệu |
|---|---|
| `shiftTemplates` | `CA-S` 06:00–14:00, `CA-C` 14:00–22:00, `CA-D` 22:00–06:00 (qua đêm), `CA-N12` 06:00–18:00, `CA-D12` 18:00–06:00 (qua đêm); `breakMinutes = 0`, `active = true` |
| `holidays` | 2027-01-01 Tết Dương lịch; 2027-02-05 → 2027-02-09 Tết Nguyên đán (5 ngày); 2027-04-16 Giỗ Tổ (giả định); 2027-04-30; 2027-05-01; 2027-09-02, 2027-09-03 |
| `staffing` | mỗi mục tiêu: `CA-N12` và `CA-D12`, 7 ngày, `headcount = 1`, từ `2026-01-01` |
| `rosters` | mỗi mục tiêu, mỗi tuần từ `weekStartOf(<ngày 1 của tháng trước today>)` tới `w0 + 7`: `published` (người công bố: quản lý chi nhánh), **trừ** (S01, `w0 + 7`) là `draft` |
| `shiftAssignments` | trong mỗi lịch, 6 bảo vệ của mục tiêu theo chỉ số `g = 0..5`, ngày thứ `d = 0..6` trong tuần (đếm từ ngày đầu kỳ dữ liệu): bảo vệ `(2d) % 6` trực `CA-N12`, bảo vệ `(2d + 1) % 6` trực `CA-D12`. Mỗi người trực 2–3 ca/tuần, nghỉ ≥ 12 giờ. Chỉ huy không có ca. `plannedStart/End` từ `shiftWindow` |
| lịch nháp S01 `w0 + 7` | như mẫu, rồi tạo hai chỗ sai có chủ ý để demo P3: người trực `CA-D12` thứ Hai được xếp thêm `CA-N12` thứ Ba thay cho người đang trực ca đó (nghỉ 0 giờ → lỗi `rest`); bỏ ca `CA-N12` Chủ nhật (cảnh báo "Thiếu 1 người.") |
| `leaveRequests` | một `pending` (bảo vệ thứ 2 S01, 2 ngày, tuần `w0 + 7`), một `approved` (bảo vệ thứ 3 S02, đã có ca vắng và đã thay), một `rejected` có ghi chú |
| `swapRequests` | một `pending` (bảo vệ S04 nhường một ca tuần `w0 + 7` cho đồng nghiệp cùng mục tiêu), một `accepted` chờ chỉ huy duyệt |
| ca vắng | một ca S02 `replaced` + ca thay `source = replacement`; một ca S03 `absent` với `absentAt = now − 30 giờ`, chưa thay (P8 "Quá 24 giờ") |
| `attendance` | với mỗi ca `planned` đã kết thúc trước `now`: vào ca = `plannedStart + k` phút, ra ca = `plannedEnd + m` phút, với `k = [0, 3, 12, −10][(i) % 4]`, `m = [0, 0, 25, −8][(i) % 4]` (`i` = thứ tự ca) — có đủ trễ, về sớm, làm thêm; phút tách bằng `splitMinutes` + `holidaySet`. Trạng thái: ca thuộc tháng trước → `pay_approved`; tháng này tới hết `today − 2` → `time_approved`; hai ngày cuối → `pending`; ca đang diễn ra lúc `now` của `guardS1` → `open` (chưa ra). Một bản `commander` có lý do "Điện thoại hỏng" |
| `payRates` | chức danh "Nhân viên bảo vệ" 28.000, "Chỉ huy mục tiêu" 35.000 từ `2026-01-01`; riêng NV0002: 30.000 từ ngày 1 tháng trước, 32.000 từ ngày 16 tháng này (demo L5) |
| `payFormulas` | `LUONG_GIO` v1 `active`, `expression = DEFAULT_FORMULA`, `effectiveFrom = 2026-01-01` |
| `payComponents` | `LUONG_GIO` earning, `PC_XANG` allowance "Phụ cấp xăng xe", `PC_TRACH_NHIEM` allowance "Phụ cấp trách nhiệm", `KT_DONG_PHUC` deduction "Khấu trừ đồng phục" |
| `payrollPeriods` | tháng trước `locked` (đã tính bằng `calcPayslip` lúc seed, có `inputHash`), tháng này `open` |
| `payrollAdjustments` | tháng trước: `PC_TRACH_NHIEM` 500.000 cho mỗi chỉ huy; tháng này: `PC_XANG` 300.000 cho 3 bảo vệ S01, `KT_DONG_PHUC` 150.000 cho 1 người |
| `payslips` | của kỳ đã khóa, sinh bằng `calcPayslip` |
| `serviceContracts` | mỗi khách hàng một HĐ `active` 12 tháng, `noticeDays = 30`, áp cho mọi dự án của KH; HĐ của KH thứ nhất có `effectiveTo = today + 20` (sắp hết hạn); một HĐ `draft` |
| `contractTemplates` | `TPL-HDDV` (dịch vụ bảo vệ) và `TPL-HDLD` (lao động) `legal_approved` v1, nội dung Markdown giả có tiêu đề, bảng giá, danh sách điều khoản và chỗ điền (`{{ten_khach_hang}}`, `{{dia_chi_khach_hang}}`, `{{gia_tri_hop_dong}}`, `{{ngay_hieu_luc}}`, `{{ho_ten}}`, `{{ngay_sinh}}`, `{{chuc_danh}}`, `{{muc_luong}}`…); một mẫu `draft` v2 của `TPL-HDDV` |
| `contractDocuments` | mỗi HĐ dịch vụ `active` một văn bản `generated` v1 `approved` (điền từ mẫu); HĐ của KH thứ hai thêm một `upload_scan` (chỉ metadata) |
| `settings.company` | lấy từ `COMPANY` + `defaultGraceMinutes = 10` |

`tests/unit/seed-dot3.test.ts` kiểm: số lịch; lịch nháp S01 có lỗi `rest` và cảnh báo `understaffed` (`rosterIssues`), và bỏ ca gây lỗi `rest` thì `canPublish` đúng; mọi lịch đã công bố khác không có lỗi; mọi bản chấm công có `minutes` khớp `splitMinutes`; kỳ trước `locked`, kỳ này `open`; phiếu kỳ trước khớp `calcPayslip` chạy lại; không HĐ lao động nào hết hạn trước `today`; đúng 1 HĐ lao động và 1 HĐ dịch vụ ở trạng thái `expiring`; seed chạy hai lần cho kết quả giống hệt (`JSON.stringify`).

Run: `corepack pnpm test` → mọi test cũ vẫn PASS (sửa test bám `effectiveTo = null` nếu có, ghi tên vào báo cáo).

- [x] **Step 7: Khóa tài khoản, audit đăng nhập (H-3, H-4)**

- `session.ts` `getCurrentUser`: user có `status === "locked"` → trả `null` (request kế tiếp về `/dang-nhap`).
- `dang-nhap/actions.ts` `loginAs`: user khóa → `redirect("/dang-nhap?loi=khoa")` (trang đăng nhập hiện "Tài khoản đã bị khóa. Liên hệ quản trị."); thành công → `lastLoginAt = getNow()` và `recordAudit({ action: "auth.login", entityType: "user", entityId: user.id, summary: "Đăng nhập", before: null, after: null })`. Trang chọn tài khoản demo ẩn tài khoản khóa? **Không** – hiện kèm chip "Đã khóa" để demo được H-3.
- `tests/unit/session-lock.test.ts`: tài khoản khóa không qua `getCurrentUser` (mock cookie như test session hiện có); `loginAs` ghi một audit `auth.login`.

- [x] **Step 8: Dữ liệu dùng chung và chữ ký hàm cho Task 2–4**

`src/lib/data/settings.ts`: `getCompany(db): CompanySettings`. Thay mọi chỗ dùng `COMPANY` (3 file) bằng `getCompany(getDb())` ở server component; `company.ts` giữ `COMPANY` làm giá trị seed.

`src/lib/data/holidays.ts`: `listHolidays(db, from, to)`, `holidaySet(db): ReadonlySet<ISODate>`.

`src/lib/data/payroll-guard.ts`:

```ts
import type { ISODate } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export class PayrollLockedError extends Error {
  constructor(periodCode: string) { super(`Kỳ lương ${periodCode} đã khóa. Sửa bằng điều chỉnh ở kỳ đang mở.`); this.name = "PayrollLockedError"; }
}

/** Ngày cuối của kỳ đã khóa gần nhất, hoặc null. */
export function lockedThrough(db: Db): ISODate | null {
  const locked = db.payrollPeriods.filter((p) => p.status === "locked").map((p) => p.endDate).sort();
  return locked.at(-1) ?? null;
}

/** Chặn mọi ghi vào ngày thuộc kỳ đã khóa (NFR-11, luật C10, L9). */
export function assertPeriodOpen(db: Db, date: ISODate): void {
  const p = db.payrollPeriods.find((x) => x.startDate <= date && date <= x.endDate);
  if (p?.status === "locked") throw new PayrollLockedError(p.code);
}
```

`withCtx` bắt `PayrollLockedError` như `ForbiddenError`: trả `{ ok: false, error: e.message }` (thêm vào `src/lib/data/action.ts`, có test).

Tạo các file chữ ký sau với thân `throw new Error("Chưa làm – Task N")`, đúng tên và kiểu ở cột "Produces" của Task 2, 3, 4 (sao chép từ mục Interfaces của các task đó): `src/lib/data/{rosters,shift-requests}.ts` (Task 2), `src/lib/data/attendance.ts` (Task 3), `src/lib/data/{payroll,payroll-config,payslips}.ts` (Task 4).

- [x] **Step 9: Trang tạm, khung component, tab hồ sơ**

- Trang tạm `phan-ca`, `cham-cong`, `luong`, `hop-dong`, `he-thong/{nguoi-dung,audit-log,cai-dat}`: `getCtx(<quyền menu>)` + `PageHeader` + `EmptyState` "Đang dựng trong Đợt 3". Bỏ 7 route này khỏi danh sách của `[...dangXayDung]`.
- `src/components/employee/{shift-section,pay-rate-section,labor-contract-section}.tsx`: server component nhận `employeeId`, render `SectionCard` có tiêu đề ("Lịch ca & chấm công gần đây", "Đơn giá theo giờ", "Hợp đồng lao động") và `EmptyState`. Chèn vào tab "Hợp đồng & lương" thay cho hai placeholder "(đợt 3)" hiện có; `labor-contract-section` thay khối hợp đồng hiện tại. Điều kiện hiển thị theo spec Đợt 3 mục 4 (`contract.labor.read`, `payroll.read`).
- `src/components/mobile/shift-now-card.tsx`: khung "Ca hiện tại" (chỉ tiêu đề + "Đang dựng"), chèn đầu trang `/m` (Hôm nay) cho người có `attendance.self`.

- [x] **Step 10: Gate và commit**

Chạy gate ở cổng 3151. Commit:

```bash
git add -A && git commit -m "feat(dot-3): nền tảng ca, công, lương, hợp đồng, hệ thống

Co-Authored-By: <model thực hiện> <noreply@anthropic.com>"
```

---

### Cách viết Task 2–7

Task 2–7 cho **interface, kịch bản test và bố cục**; không chép sẵn code giao diện như plan Đợt 2 (bản nháp chưa dựng). Người làm theo đúng thứ tự trong mỗi task: test data trượt → hàm `data` → trang/action → e2e → gate. Mọi luật đã có số hiệu trong spec Đợt 3; test ghi số hiệu luật trong tên `describe`. Pattern UI dùng lại của Đợt 1.5–2 (`PageHeader`, `RecordHeader`, `KpiStrip`, `DataTable`, `SimpleTable`, `SectionCard`, `PropertyGrid`, `FormDialog`, `SchemaForm`, `ConfirmDialog`, `LinkTabs`, `StatusChip`, `EmptyState`), nhãn trạng thái **không** thêm vào `business-status.ts`: mỗi task đặt hằng `*_META` của mình trong file `*-status.ts` riêng (đã ghi trong mục Files) để tránh hai task cùng sửa một file.

#### Đã dựng: chệch khỏi plan

- Hàm của Task 2–4 không còn là thân `throw`: mỗi task thay thân trong commit của mình.
- Mục "Code đầy đủ" dưới đây là bản đã chạy; chỗ nào khác code chép ở Step 1–8 phía trên thì theo mục này.

#### Code đầy đủ Task 1

Commit `d76fd5d`, `80a694a` trên nhánh `feat/dot-3`. 25 file mới, 26 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Modify** `src/app/(admin)/[...dangXayDung]/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/[...dangXayDung]/page.tsx
+++ b/apps/web/src/app/(admin)/[...dangXayDung]/page.tsx
@@ -1,14 +1,14 @@
 import { notFound, redirect } from "next/navigation";
 import { Construction } from "lucide-react";
 import { PageHeader } from "@/components/patterns/page-header";
-import { findNav } from "@/components/shell/nav-config";
+import { BUILT_BATCH, findNav } from "@/components/shell/nav-config";
 import { can } from "@/lib/domain/permissions";
 import { requireUser } from "@/lib/data/session";
 
 export default async function ComingSoon({ params }: { params: Promise<{ dangXayDung: string[] }> }) {
   const { dangXayDung } = await params;
   const item = findNav(`/${dangXayDung.join("/")}`);
-  if (!item || item.batch < 3) notFound();
+  if (!item || item.batch <= BUILT_BATCH) notFound();
   const user = await requireUser();
   if (item.permission && !can(user, item.permission)) redirect("/khong-co-quyen");
   return (
```

**Modify** `src/app/(admin)/nhan-su/ly-lich/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/ly-lich/page.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/ly-lich/page.tsx
@@ -7,6 +7,7 @@ import { can } from "@/lib/domain/permissions";
 import { toVnDate } from "@/lib/domain/time";
 import { EmployeeTable } from "../employee-table";
 import { ProfilePreview } from "./profile-preview";
+import { getCompany } from "@/lib/data/settings";
 
 export const metadata = { title: "Xuất lý lịch" };
 
@@ -26,7 +27,7 @@ export default async function ProfileExportPage({ searchParams }: { searchParams
   return (
     <>
       <div className="no-print"><PageHeader title={`Xuất lý lịch (${sheets.length} người)`} description="Xem trước phiếu, chọn khách hàng nhận và nhóm thông tin, rồi ghi nhận và in." /></div>
-      <ProfilePreview sheets={sheets} targets={exportTargets(ctx)} preparedBy={ctx.user.displayName} today={toVnDate(ctx.now)} />
+      <ProfilePreview sheets={sheets} targets={exportTargets(ctx)} preparedBy={ctx.user.displayName} today={toVnDate(ctx.now)} companyName={getCompany(ctx.db).name} />
     </>
   );
 }
```

**Modify** `src/app/(admin)/nhan-su/ly-lich/profile-preview.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/ly-lich/profile-preview.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/ly-lich/profile-preview.tsx
@@ -8,7 +8,6 @@ import { Label } from "@/components/ui/label";
 import { Switch } from "@/components/ui/switch";
 import { Field } from "@/components/patterns/field";
 import { selectClass } from "@/components/patterns/schema-form";
-import { COMPANY } from "@/lib/domain/company";
 import { formatDate } from "@/lib/domain/format";
 import type { ExportTarget, ProfileGroupKey, ProfileSheet } from "@/lib/data/profiles";
 import { PROFILE_GROUPS } from "@/lib/data/profiles";
@@ -19,7 +18,7 @@ function Group({ label, children }: { label: string; children: React.ReactNode }
 }
 const none = <p className="text-sm text-muted-foreground">Không có.</p>;
 
-export function ProfilePreview({ sheets, targets, preparedBy, today }: { sheets: ProfileSheet[]; targets: ExportTarget[]; preparedBy: string; today: string }) {
+export function ProfilePreview({ sheets, targets, preparedBy, today, companyName }: { sheets: ProfileSheet[]; targets: ExportTarget[]; preparedBy: string; today: string; companyName: string }) {
   const [hidden, setHidden] = useState<ProfileGroupKey[]>([]);
   const [showId, setShowId] = useState(false);
   const [customerId, setCustomerId] = useState("");
@@ -76,7 +75,7 @@ export function ProfilePreview({ sheets, targets, preparedBy, today }: { sheets:
         {sheets.map((s) => (
           <article key={s.employeeId} aria-label={`Phiếu lý lịch ${s.fullName}`} className="surface-frame space-y-5 p-6 print:break-after-page print:border-0 print:p-0">
             <header className="flex items-start justify-between gap-4 border-b pb-3">
-              <div><p className="text-xs uppercase text-muted-foreground">{COMPANY.name}</p><h2 className="text-group">Lý lịch trích ngang – {s.fullName}</h2></div>
+              <div><p className="text-xs uppercase text-muted-foreground">{companyName}</p><h2 className="text-group">Lý lịch trích ngang – {s.fullName}</h2></div>
               <span className="font-mono text-sm">{s.code}</span>
             </header>
             {visible("personal") && <Group label="Thông tin cá nhân">
```

**Modify** `src/app/dang-nhap/actions.ts`:

```diff
--- a/apps/web/src/app/dang-nhap/actions.ts
+++ b/apps/web/src/app/dang-nhap/actions.ts
@@ -3,16 +3,17 @@ import { cookies } from "next/headers";
 import { redirect } from "next/navigation";
 import type { RoleCode } from "@/lib/domain/types";
 import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
-import { getDb } from "@/lib/mock/store";
+import { signIn } from "@/lib/data/auth";
+import { getDb, getNow } from "@/lib/mock/store";
 
 export async function homeFor(role: RoleCode): Promise<string> {
   return role === "guard" ? "/m" : "/tong-quan";
 }
 
 export async function loginAs(formData: FormData) {
-  const userId = String(formData.get("userId") ?? "");
-  const user = getDb().users.find((u) => u.id === userId);
-  if (!user) redirect("/dang-nhap");
+  const res = signIn(getDb(), String(formData.get("userId") ?? ""), getNow());
+  if (!res.ok) redirect(res.error === "locked" ? "/dang-nhap?loi=khoa" : "/dang-nhap");
+  const user = res.user;
   const jar = await cookies();
   jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
   jar.delete(SCOPE_COOKIE);
```

**Modify** `src/app/dang-nhap/page.tsx`:

```diff
--- a/apps/web/src/app/dang-nhap/page.tsx
+++ b/apps/web/src/app/dang-nhap/page.tsx
@@ -7,7 +7,8 @@ import { loginAs } from "./actions";
 export const metadata: Metadata = { title: "Đăng nhập" };
 export const dynamic = "force-dynamic";
 
-export default function LoginPage() {
+export default async function LoginPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
+  const { loi } = await searchParams;
   const users = getDb().users;
   return (
     <main className="min-h-dvh bg-background px-4 pb-10">
@@ -17,13 +18,14 @@ export default function LoginPage() {
           <h1 className="text-title">Đăng nhập bản demo</h1>
           <p className="text-sm text-muted-foreground">Chọn một tài khoản để xem hệ thống theo vai trò. Toàn bộ dữ liệu là dữ liệu giả.</p>
         </div>
+        {loi === "khoa" && <p role="alert" className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">Tài khoản đã bị khóa. Liên hệ quản trị.</p>}
         <form action={loginAs} className="grid gap-2">
           {users.map((u) => (
             <button key={u.id} name="userId" value={u.id} type="submit"
               className="relative flex min-h-12 w-full flex-col items-start rounded-md border px-3 py-2 pr-12 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none">
               <span className="text-sm font-semibold">{u.displayName}</span>
               <span className="text-xs text-muted-foreground">{ROLE_LABEL[u.role]} · {u.username}</span>
-              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-accent-foreground">Vào</span>
+              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-accent-foreground">{u.status === "locked" ? "Đã khóa" : "Vào"}</span>
             </button>
           ))}
         </form>
```

**Modify** `src/app/m/actions.ts`:

```diff
--- a/apps/web/src/app/m/actions.ts
+++ b/apps/web/src/app/m/actions.ts
@@ -3,11 +3,16 @@ import { cookies } from "next/headers";
 import { redirect } from "next/navigation";
 import { SCOPE_COOKIE, SESSION_COOKIE } from "@/lib/data/session";
 import { can } from "@/lib/domain/permissions";
-import { getDb } from "@/lib/mock/store";
+import { signIn } from "@/lib/data/auth";
+import { getDb, getNow } from "@/lib/mock/store";
 
 export async function mobileLogin(formData: FormData) {
-  const user = getDb().users.find((u) => u.id === String(formData.get("userId") ?? ""));
-  if (!user || !can(user, "patrol.submit") || user.scope.type !== "site") redirect("/m/dang-nhap");
+  const db = getDb();
+  const candidate = db.users.find((u) => u.id === String(formData.get("userId") ?? ""));
+  if (!candidate || !can(candidate, "patrol.submit") || candidate.scope.type !== "site") redirect("/m/dang-nhap");
+  const res = signIn(db, candidate.id, getNow());
+  if (!res.ok) redirect("/m/dang-nhap?loi=khoa");
+  const user = res.user;
   const jar = await cookies();
   jar.set(SESSION_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/" });
   jar.delete(SCOPE_COOKIE);
```

**Modify** `src/app/m/dang-nhap/page.tsx`:

```diff
--- a/apps/web/src/app/m/dang-nhap/page.tsx
+++ b/apps/web/src/app/m/dang-nhap/page.tsx
@@ -7,7 +7,8 @@ import { mobileLogin } from "../actions";
 export const metadata: Metadata = { title: "Đăng nhập app tuần tra" };
 export const dynamic = "force-dynamic";
 
-export default function MobileLoginPage() {
+export default async function MobileLoginPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
+  const { loi } = await searchParams;
   const db = getDb();
   const users = db.users.filter((u) => can(u, "patrol.submit") && u.scope.type === "site");
   return (
@@ -18,6 +19,7 @@ export default function MobileLoginPage() {
           <h1 className="text-title">App tuần tra</h1>
           <p className="text-sm text-muted-foreground">Bản demo – chọn tài khoản bảo vệ hoặc chỉ huy. Dữ liệu là dữ liệu giả.</p>
         </div>
+        {loi === "khoa" && <p role="alert" className="rounded-md border border-destructive/40 px-3 py-2 text-sm text-destructive">Tài khoản đã bị khóa. Liên hệ quản trị.</p>}
         <form action={mobileLogin} className="grid gap-2">
           {users.map((u) => {
             const site = u.scope.type === "site" ? db.sites.find((s) => s.id === u.scope.siteId) : undefined;
@@ -26,7 +28,7 @@ export default function MobileLoginPage() {
                 className="relative flex min-h-12 w-full flex-col items-start rounded-md border px-3 py-2 pr-12 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none">
                 <span className="text-sm font-semibold">{u.displayName}</span>
                 <span className="text-xs text-muted-foreground">{ROLE_LABEL[u.role]} · {site?.name}</span>
-                <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-accent-foreground">Vào</span>
+                <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-accent-foreground">{u.status === "locked" ? "Đã khóa" : "Vào"}</span>
               </button>
             );
           })}
```

**Modify** `src/app/r/[token]/not-found.tsx`:

```diff
--- a/apps/web/src/app/r/[token]/not-found.tsx
+++ b/apps/web/src/app/r/[token]/not-found.tsx
@@ -1,11 +1,13 @@
-import { COMPANY } from "@/lib/domain/company";
+import { getCompany } from "@/lib/data/settings";
+import { getDb } from "@/lib/mock/store";
 
 export default function LinkInvalid() {
+  const company = getCompany(getDb());
   return (
     <header className="space-y-1">
-      <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
+      <p className="text-xs uppercase tracking-wide text-muted-foreground">{company.name}</p>
       <h1 className="text-title">Link không còn hiệu lực</h1>
-      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {COMPANY.name} qua số {COMPANY.hotline} để nhận link mới.</p>
+      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {company.name} qua số {company.hotline} để nhận link mới.</p>
     </header>
   );
 }
```

**Modify** `src/app/s/[token]/not-found.tsx`:

```diff
--- a/apps/web/src/app/s/[token]/not-found.tsx
+++ b/apps/web/src/app/s/[token]/not-found.tsx
@@ -1,11 +1,13 @@
-import { COMPANY } from "@/lib/domain/company";
+import { getCompany } from "@/lib/data/settings";
+import { getDb } from "@/lib/mock/store";
 
 export default function LinkInvalid() {
+  const company = getCompany(getDb());
   return (
     <header className="space-y-1">
-      <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
+      <p className="text-xs uppercase tracking-wide text-muted-foreground">{company.name}</p>
       <h1 className="text-title">Link không còn hiệu lực</h1>
-      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {COMPANY.name} qua số {COMPANY.hotline} để nhận link mới.</p>
+      <p className="text-sm text-muted-foreground">Link đã hết hạn, đã bị thu hồi hoặc không đúng. Liên hệ {company.name} qua số {company.hotline} để nhận link mới.</p>
     </header>
   );
 }
```

**Modify** `src/app/s/[token]/page.tsx`:

```diff
--- a/apps/web/src/app/s/[token]/page.tsx
+++ b/apps/web/src/app/s/[token]/page.tsx
@@ -1,25 +1,26 @@
 import { notFound } from "next/navigation";
 import { answeredMessage, getPublicSurvey } from "@/lib/data/surveys";
-import { COMPANY } from "@/lib/domain/company";
-import { formatDateTime } from "@/lib/domain/format";
+import { getCompany } from "@/lib/data/settings";
 import { getDb, getNow } from "@/lib/mock/store";
+import { formatDateTime } from "@/lib/domain/format";
 import { SurveyForm } from "./survey-form";
 
 export const dynamic = "force-dynamic";
 export const metadata = { title: "Đánh giá dịch vụ bảo vệ" };
 
 export default async function PublicSurveyPage({ params }: { params: Promise<{ token: string }> }) {
+  const company = getCompany(getDb());
   const { token } = await params;
   const s = getPublicSurvey(getDb(), token, getNow());
   if (!s) notFound();
   return (
     <div className="space-y-6">
       <header className="space-y-1">
-        <p className="text-xs tracking-wide text-muted-foreground uppercase">{COMPANY.name}</p>
+        <p className="text-xs tracking-wide text-muted-foreground uppercase">{company.name}</p>
         <h1 className="text-title">{s.state === "open" ? "Đánh giá dịch vụ bảo vệ" : "Cảm ơn Quý khách"}</h1>
         <p className="text-sm text-muted-foreground">{s.projectName}{s.state === "open" && ` · ${s.period}`}</p>
       </header>
-      {s.state === "answered" ? <p>{answeredMessage(s.submittedAt)} Cần bổ sung ý kiến, gọi {COMPANY.hotline}.</p> : (<>
+      {s.state === "answered" ? <p>{answeredMessage(s.submittedAt)} Cần bổ sung ý kiến, gọi {company.hotline}.</p> : (<>
         <p>Kính gửi {s.contactName}. Khảo sát mất khoảng 2 phút, trả lời trước {formatDateTime(s.expiresAt)}.</p>
         <SurveyForm token={token} questions={s.questions} sites={s.sites} />
       </>)}
```

**Modify** `src/components/reports/daily-report-view.tsx`:

```diff
--- a/apps/web/src/components/reports/daily-report-view.tsx
+++ b/apps/web/src/components/reports/daily-report-view.tsx
@@ -2,7 +2,8 @@ import { CircleCheck, Clock } from "lucide-react";
 import { PatrolGrid, PatrolLegend } from "@/components/patrol/patrol-grid";
 import { PatrolKpiRow } from "@/components/patrol/kpi-row";
 import { StatusChip } from "@/components/patterns/status-chip";
-import { COMPANY } from "@/lib/domain/company";
+import { getCompany } from "@/lib/data/settings";
+import { getDb } from "@/lib/mock/store";
 import { formatDate, formatDateTime } from "@/lib/domain/format";
 import type { DailyReportData } from "@/lib/data/reports";
 import { PrintButton } from "./print-button";
@@ -15,12 +16,13 @@ function Part({ id, title, children }: { id: string; title: string; children: Re
 }
 
 export function DailyReportView({ data, variant, linkExpiresAt, headerExtra }: { data: DailyReportData; variant: "admin" | "client"; linkExpiresAt?: string; headerExtra?: React.ReactNode }) {
+  const company = getCompany(getDb());
   const r = data.report;
   return (
     <div className="space-y-5">
       <header className="flex flex-wrap items-start justify-between gap-4">
         <div className="min-w-0 space-y-1">
-          <p className="text-xs uppercase tracking-wide text-muted-foreground">{COMPANY.name}</p>
+          <p className="text-xs uppercase tracking-wide text-muted-foreground">{company.name}</p>
           <h1 className="text-title">Báo cáo hoạt động ngày {formatDate(r.reportDate)}</h1>
           <p className="text-sm text-muted-foreground">{data.customer.name} · {data.site.name}</p>
           {linkExpiresAt && <p className="text-xs text-muted-foreground">Link xem báo cáo hiệu lực đến {formatDateTime(linkExpiresAt)}</p>}
```

**Modify** `src/components/shell/app-sidebar.tsx`:

```diff
--- a/apps/web/src/components/shell/app-sidebar.tsx
+++ b/apps/web/src/components/shell/app-sidebar.tsx
@@ -15,7 +15,10 @@ function renderItem(item: NavItemData, active: boolean) {
   return (
     <SidebarMenuItem key={item.href}>
       <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
-        <Link href={item.href} aria-current={active ? "page" : undefined}><Icon aria-hidden /><span>{item.title}</span></Link>
+        <Link href={item.href} aria-current={active ? "page" : undefined}>
+          <Icon aria-hidden /><span>{item.title}</span>
+          {item.proposed && <span className="ml-auto rounded-[4px] border border-border px-1.5 py-px text-[10.5px] text-muted-foreground group-data-[collapsible=icon]:hidden">Đề xuất</span>}
+        </Link>
       </SidebarMenuButton>
     </SidebarMenuItem>
   );
```

**Modify** `src/components/shell/nav-config.ts`:

```diff
--- a/apps/web/src/components/shell/nav-config.ts
+++ b/apps/web/src/components/shell/nav-config.ts
@@ -23,19 +23,19 @@ export const NAV: NavGroup[] = [
     { title: "Đào tạo", href: "/dao-tao", icon: GraduationCap, permission: "training.read", batch: 2 },
   ] },
   { label: "Ca & công", items: [
-    { title: "Phân ca", href: "/phan-ca", icon: CalendarRange, permission: "employee.read", proposed: true, batch: 3 },
-    { title: "Chấm công", href: "/cham-cong", icon: Clock, permission: "employee.read", proposed: true, batch: 3 },
-    { title: "Lương", href: "/luong", icon: Wallet, permission: "employee.read_sensitive", proposed: true, batch: 3 },
+    { title: "Phân ca", href: "/phan-ca", icon: CalendarRange, permission: "shift.read", proposed: true, batch: 3 },
+    { title: "Chấm công", href: "/cham-cong", icon: Clock, permission: "attendance.read", proposed: true, batch: 3 },
+    { title: "Lương", href: "/luong", icon: Wallet, permission: "payroll.read", proposed: true, batch: 3 },
   ] },
   { label: "Khách hàng", items: [
     { title: "Khách hàng", href: "/khach-hang", icon: Building2, permission: "site.read", batch: 2 },
     { title: "Dự án & mục tiêu", href: "/muc-tieu", icon: MapPin, permission: "site.read", batch: 1 },
     { title: "Khảo sát", href: "/khao-sat", icon: MessageSquareHeart, permission: "survey.read", batch: 2 },
-    { title: "Hợp đồng", href: "/hop-dong", icon: FileSignature, permission: "employee.read_sensitive", proposed: true, batch: 3 },
+    { title: "Hợp đồng", href: "/hop-dong", icon: FileSignature, permission: "contract.read", proposed: true, batch: 3 },
   ] },
   { label: "Hệ thống", items: [
     { title: "Người dùng & phân quyền", href: "/he-thong/nguoi-dung", icon: UserCog, permission: "system.admin", batch: 3 },
-    { title: "Audit log", href: "/he-thong/audit-log", icon: ScrollText, permission: "system.admin", batch: 3 },
+    { title: "Audit log", href: "/he-thong/audit-log", icon: ScrollText, permission: "audit.read", batch: 3 },
     { title: "Cài đặt", href: "/he-thong/cai-dat", icon: Settings, permission: "system.admin", batch: 3 },
   ] },
 ];
@@ -62,8 +62,12 @@ export function iconFor(href: string): LucideIcon {
   return NAV.flatMap((g) => g.items).find((i) => i.href === href)!.icon;
 }
 
-/** Tách mục `proposed` ra nhóm gập "Sắp triển khai" (spec 3.1). NAV giữ nguyên; nhóm chỉ còn mục đề xuất thì bỏ. */
+/** Đợt đã dựng xong. Mục đề xuất thuộc đợt đã dựng hiện tại chỗ kèm chip "Đề xuất" (Q25). */
+export const BUILT_BATCH = 3;
+
+/** Tách mục `proposed` chưa dựng ra nhóm gập "Sắp triển khai" (spec 3.1). NAV giữ nguyên; nhóm chỉ còn mục chưa dựng thì bỏ. */
 export function splitProposed(groups: NavGroupData[]): { main: NavGroupData[]; proposed: NavItemData[] } {
-  const main = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.proposed) })).filter((g) => g.items.length > 0);
-  return { main, proposed: groups.flatMap((g) => g.items.filter((i) => i.proposed)) };
+  const later = (i: NavItemData) => Boolean(i.proposed) && i.batch > BUILT_BATCH;
+  const main = groups.map((g) => ({ ...g, items: g.items.filter((i) => !later(i)) })).filter((g) => g.items.length > 0);
+  return { main, proposed: groups.flatMap((g) => g.items.filter(later)) };
 }
```

**Modify** `src/lib/data/action.ts`:

```diff
--- a/apps/web/src/lib/data/action.ts
+++ b/apps/web/src/lib/data/action.ts
@@ -1,6 +1,7 @@
 import "server-only";
 import { getCtx } from "./context";
 import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
+import { PayrollLockedError } from "./payroll-guard";
 import type { Ctx } from "./types";
 
 export async function withCtx<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<ActionResult<T>> {
@@ -8,7 +9,7 @@ export async function withCtx<T>(fn: (ctx: Ctx) => ActionResult<T>): Promise<Act
   try {
     return fn(ctx);
   } catch (e) {
-    if (e instanceof ForbiddenError || e instanceof NotFoundError) return { ok: false, error: e.message };
+    if (e instanceof ForbiddenError || e instanceof NotFoundError || e instanceof PayrollLockedError) return { ok: false, error: e.message };
     throw e;
   }
 }
```

**Create** `src/lib/data/auth.ts`:

```ts
import { toIsoVn } from "@/lib/domain/time";
import type { AppUser, ID } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";

/** Người dùng của phiên: tài khoản khóa coi như chưa đăng nhập (H-3), có hiệu lực từ request kế tiếp */
export function userForSession(db: Pick<Db, "users">, id: ID | undefined): AppUser | null {
  const u = id ? db.users.find((x) => x.id === id) : undefined;
  return u && u.status === "active" ? u : null;
}

/** Đăng nhập demo (H-4): chặn tài khoản khóa, ghi giờ đăng nhập và audit `auth.login` */
export function signIn(db: Db, userId: ID, now: Date): { ok: true; user: AppUser } | { ok: false; error: "missing" | "locked" } {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: "missing" };
  if (user.status === "locked") return { ok: false, error: "locked" };
  user.lastLoginAt = toIsoVn(now);
  recordAudit(db, { userId: user.id, action: "auth.login", entityType: "user", entityId: user.id, summary: "Đăng nhập", before: null, after: null });
  return { ok: true, user };
}
```

**Create** `src/lib/data/holidays.ts`:

```ts
import type { Holiday, ISODate } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

export function listHolidays(db: Pick<Db, "holidays">, from: ISODate, to: ISODate): Holiday[] {
  return db.holidays.filter((h) => h.date >= from && h.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export function holidaySet(db: Pick<Db, "holidays">): ReadonlySet<ISODate> {
  return new Set(db.holidays.map((h) => h.date));
}
```

**Create** `src/lib/data/payroll-guard.ts`:

```ts
import { formatDate } from "@/lib/domain/format";
import type { ISODate } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Ghi vào dữ liệu của kỳ lương đã khóa (NFR-11). `withCtx` trả thông báo này cho người dùng. */
export class PayrollLockedError extends Error {
  constructor(message = "Kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.") { super(message); this.name = "PayrollLockedError"; }
}

/** Ngày cuối của kỳ khóa muộn nhất, hoặc null nếu chưa khóa kỳ nào */
export function lockedThrough(db: Pick<Db, "payrollPeriods">): ISODate | null {
  const ends = db.payrollPeriods.filter((p) => p.status === "locked").map((p) => p.endDate).sort();
  return ends.at(-1) ?? null;
}

/** Chặn ghi vào ngày thuộc kỳ đã khóa (chấm công, đơn giá, điều chỉnh) */
export function assertPeriodOpen(db: Pick<Db, "payrollPeriods">, date: ISODate): void {
  const through = lockedThrough(db);
  if (through !== null && date <= through) throw new PayrollLockedError(`Ngày ${formatDate(date)} thuộc kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.`);
}
```

**Modify** `src/lib/data/session.ts`:

```diff
--- a/apps/web/src/lib/data/session.ts
+++ b/apps/web/src/lib/data/session.ts
@@ -4,6 +4,7 @@ import { redirect } from "next/navigation";
 import { can, narrowScope, parseScopeKey, type Permission } from "@/lib/domain/permissions";
 import type { AppUser, Scope } from "@/lib/domain/types";
 import { getDb } from "@/lib/mock/store";
+import { userForSession } from "./auth";
 import { siteBranch } from "./scope";
 
 export const SESSION_COOKIE = "weberp_uid";
@@ -11,7 +12,7 @@ export const SCOPE_COOKIE = "weberp_scope";
 
 export async function getCurrentUser(): Promise<AppUser | null> {
   const id = (await cookies()).get(SESSION_COOKIE)?.value;
-  return id ? getDb().users.find((u) => u.id === id) ?? null : null;
+  return userForSession(getDb(), id);
 }
 
 export async function requireUser(perm?: Permission): Promise<AppUser> {
```

**Create** `src/lib/data/settings.ts`:

```ts
import type { CompanySettings } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";

/** Thông tin công ty đang dùng (Q26). `COMPANY` trong domain chỉ còn là giá trị seed. */
export function getCompany(db: Pick<Db, "settings">): CompanySettings {
  return db.settings.company;
}
```

**Create** `src/lib/domain/attendance.ts`:

```ts
import { toVnDate, vnParts } from "./time";
import type { AttendanceMinutes, ISODate } from "./types";

/** Giờ đêm 22:00–06:00 (BLLĐ 2019 Điều 106 – tham khảo, chờ pháp chế xác nhận) */
export const NIGHT_FROM_HOUR = 22;
export const NIGHT_TO_HOUR = 6;
/** Trễ/về sớm dưới ngưỡng này không thành ngoại lệ (Q-C4) */
export const LATE_GRACE_MIN = 5;
/** Chấm công không gắn ca: quá 8 giờ làm (cộng giờ nghỉ) thì phần sau là làm thêm (Q-C2) */
export const NO_SHIFT_CAPACITY_MIN = 8 * 60;
/** Một lần chấm công dài quá 16 giờ coi là sai dữ liệu (quên chấm ra) */
export const MAX_RECORD_MIN = 16 * 60;

const MIN = 60_000;

export interface SplitInput {
  checkIn: Date; checkOut: Date;
  plannedStart: Date | null; plannedEnd: Date | null;
  breakMinutes: number;
  holidays: ReadonlySet<ISODate>;
}
export interface SplitResult { minutes: AttendanceMinutes; lateMinutes: number; earlyLeaveMinutes: number; workedMinutes: number }

export function isNightMinute(d: Date): boolean {
  const { hh } = vnParts(d);
  return hh >= NIGHT_FROM_HOUR || hh < NIGHT_TO_HOUR;
}

/**
 * Tách phút công (Q-C1, Q-C2, Q-C3). Mỗi phút thuộc đúng một nhóm theo thứ tự ưu tiên:
 * lễ → làm thêm → đêm → thường. Vào sớm hơn giờ ca không được tính; giờ nghỉ giữa ca trừ vào giờ thường rồi giờ đêm.
 */
export function splitMinutes(i: SplitInput): SplitResult {
  if (i.checkOut.getTime() <= i.checkIn.getTime()) throw new RangeError("Giờ ra phải sau giờ vào.");
  const start = i.plannedStart && i.checkIn < i.plannedStart ? i.plannedStart : i.checkIn;
  const total = Math.max(0, Math.floor((i.checkOut.getTime() - start.getTime()) / MIN));
  if (total > MAX_RECORD_MIN) throw new RangeError("Một lần chấm công không được dài quá 16 giờ.");
  const otFrom = i.plannedEnd ? i.plannedEnd.getTime() : start.getTime() + (NO_SHIFT_CAPACITY_MIN + i.breakMinutes) * MIN;
  const m: AttendanceMinutes = { regular: 0, night: 0, overtime: 0, holiday: 0 };
  for (let k = 0; k < total; k++) {
    const t = start.getTime() + k * MIN;
    const d = new Date(t);
    if (i.holidays.has(toVnDate(d))) m.holiday++;
    else if (t >= otFrom) m.overtime++;
    else if (isNightMinute(d)) m.night++;
    else m.regular++;
  }
  let rest = Math.min(i.breakMinutes, m.regular + m.night);
  const fromRegular = Math.min(rest, m.regular);
  m.regular -= fromRegular;
  rest -= fromRegular;
  m.night -= rest;
  const lateMinutes = i.plannedStart ? Math.max(0, Math.floor((i.checkIn.getTime() - i.plannedStart.getTime()) / MIN)) : 0;
  const earlyLeaveMinutes = i.plannedEnd ? Math.max(0, Math.floor((i.plannedEnd.getTime() - i.checkOut.getTime()) / MIN)) : 0;
  return { minutes: m, lateMinutes, earlyLeaveMinutes, workedMinutes: m.regular + m.night + m.overtime + m.holiday };
}

export type AttendanceException = "late" | "early_leave" | "missing_checkout" | "no_shift" | "overtime";

export function attendanceExceptions(r: {
  checkOutAt: Date | null; hasShift: boolean; plannedEnd: Date | null; lateMinutes: number; earlyLeaveMinutes: number; overtimeMinutes: number;
}, now: Date): AttendanceException[] {
  const out: AttendanceException[] = [];
  if (r.lateMinutes > LATE_GRACE_MIN) out.push("late");
  if (r.earlyLeaveMinutes > LATE_GRACE_MIN) out.push("early_leave");
  if (!r.checkOutAt && r.plannedEnd && now.getTime() > r.plannedEnd.getTime() + 2 * 3_600_000) out.push("missing_checkout");
  if (!r.hasShift) out.push("no_shift");
  if (r.overtimeMinutes > 0) out.push("overtime");
  return out;
}

export function sumMinutes(list: AttendanceMinutes[]): AttendanceMinutes {
  return list.reduce((a, b) => ({ regular: a.regular + b.regular, night: a.night + b.night, overtime: a.overtime + b.overtime, holiday: a.holiday + b.holiday }),
    { regular: 0, night: 0, overtime: 0, holiday: 0 });
}
```

**Create** `src/lib/domain/contract.ts`:

```ts
import { addDays } from "./time";
import type { ISODate } from "./types";

export const LABOR_NOTICE_DAYS = 30;

export type ContractPhase = "draft" | "active" | "expiring" | "expired" | "terminated";

export function reminderDate(effectiveTo: ISODate | null, noticeDays: number): ISODate | null {
  return effectiveTo ? addDays(effectiveTo, -noticeDays) : null;
}

/** Trạng thái hiển thị (Q-H3): "sắp hết hạn" từ ngày nhắc; "hết hạn" sau effectiveTo. Không lưu, tính khi đọc. */
export function contractPhase(c: { status: "draft" | "active" | "terminated"; effectiveTo: ISODate | null; noticeDays: number }, today: ISODate): ContractPhase {
  if (c.status !== "active") return c.status;
  if (c.effectiveTo && today > c.effectiveTo) return "expired";
  const r = reminderDate(c.effectiveTo, c.noticeDays);
  return r && today >= r ? "expiring" : "active";
}

/** Điền mẫu: {{khoa}} → giá trị. Trả cả các khóa còn thiếu để chặn duyệt. */
export function fillTemplate(body: string, values: Readonly<Record<string, string>>): { text: string; missing: string[] } {
  const missing = new Set<string>();
  const text = body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, k: string) => {
    const v = values[k]?.trim();
    if (!v) { missing.add(k); return `{{${k}}}`; }
    return v;
  });
  return { text, missing: [...missing] };
}

export function placeholdersOf(body: string): string[] {
  return [...new Set([...body.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/g)].map((m) => m[1]!))];
}
```

**Create** `src/lib/domain/docx-markdown.ts`:

```ts
import { inflateRawSync } from "node:zlib";

/** Chuyển .docx → Markdown không dùng gói ngoài (Q-H1). Chỉ giữ chữ, tiêu đề, đậm/nghiêng, danh sách, bảng. */
export const DOCX_MAX_BYTES = 5 * 1024 * 1024;
const MAX_ENTRY_BYTES = 20 * 1024 * 1024;

export class DocxError extends Error { constructor(message: string) { super(message); this.name = "DocxError"; } }

/** Đọc một file trong gói zip (đủ cho .docx: stored hoặc deflate) */
export function readZipEntry(buf: Buffer, name: string): Buffer | null {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new DocxError("Tệp không phải .docx hợp lệ.");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new DocxError("Tệp .docx bị hỏng.");
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const fnLen = buf.readUInt16LE(p + 28), exLen = buf.readUInt16LE(p + 30), cmLen = buf.readUInt16LE(p + 32), local = buf.readUInt32LE(p + 42);
    const fname = buf.toString("utf8", p + 46, p + 46 + fnLen);
    p += 46 + fnLen + exLen + cmLen;
    if (fname !== name) continue;
    if (usize > MAX_ENTRY_BYTES) throw new DocxError("Nội dung tệp quá lớn.");
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new DocxError("Tệp .docx bị hỏng.");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    if (method === 0) return Buffer.from(data);
    if (method === 8) return inflateRawSync(data, { maxOutputLength: MAX_ENTRY_BYTES });
    throw new DocxError("Tệp .docx dùng kiểu nén không hỗ trợ.");
  }
  return null;
}

const decode = (s: string) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const esc = (s: string) => s.replace(/([\\*_|`])/g, "\\$1");
const on = (rpr: string, tag: string) => new RegExp(`<w:${tag}(?:\\s+w:val="(?!0|false)[^"]*")?\\s*/>`).test(rpr);

function headingStyles(stylesXml: string | null): Map<string, number> {
  const map = new Map<string, number>();
  if (!stylesXml) return map;
  for (const m of stylesXml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const nm = /<w:name w:val="([^"]+)"/.exec(m[2]!)?.[1]?.toLowerCase() ?? "";
    const h = /^heading ([1-6])$/.exec(nm);
    if (h) map.set(m[1]!, Number(h[1]));
    else if (nm === "title") map.set(m[1]!, 1);
  }
  return map;
}

function runsToMd(pXml: string, warn: (w: string) => void): string {
  const parts: { text: string; b: boolean; i: boolean }[] = [];
  for (const r of pXml.matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)) {
    const body = r[1]!;
    const rpr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(body)?.[1] ?? "";
    if (/<w:drawing\b|<w:pict\b/.test(body)) warn("image");
    let text = "";
    for (const t of body.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) text += t[1] !== undefined ? decode(t[1]) : t[0] === "<w:tab/>" ? " " : "\n";
    if (!text) continue;
    const b = on(rpr, "b"), i = on(rpr, "i");
    const last = parts.at(-1);
    if (last && last.b === b && last.i === i) last.text += text; else parts.push({ text, b, i });
  }
  return parts.map((x) => {
    const lead = /^\s*/.exec(x.text)![0], trail = /\s*$/.exec(x.text)![0], core = x.text.trim();
    if (!core) return x.text;
    const mark = x.b && x.i ? "***" : x.b ? "**" : x.i ? "*" : "";
    return `${lead}${mark}${esc(core)}${mark}${trail}`;
  }).join("");
}

export function docxToMarkdown(buf: Buffer): { markdown: string; warnings: string[] } {
  if (buf.length > DOCX_MAX_BYTES) throw new DocxError("Tệp lớn hơn 5 MB.");
  const doc = readZipEntry(buf, "word/document.xml");
  if (!doc) throw new DocxError("Không tìm thấy nội dung văn bản trong tệp.");
  const styles = headingStyles(readZipEntry(buf, "word/styles.xml")?.toString("utf8") ?? null);
  const xml = doc.toString("utf8");
  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? "";
  let images = 0, nested = false;
  const warn = (w: string) => { if (w === "image") images++; };
  const out: string[] = [];
  for (const m of body.matchAll(/<w:tbl>([\s\S]*?)<\/w:tbl>|<w:p\b[^>]*\/>|<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)) {
    if (m[1] !== undefined) {
      if (/<w:tbl>/.test(m[1])) nested = true;
      const rows = [...m[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)].map((tr) =>
        [...tr[1]!.matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((tc) =>
          [...tc[1]!.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)].map((p) => runsToMd(p[1]!, warn).replace(/\n/g, " ").trim()).filter(Boolean).join(" ")));
      if (rows.length === 0) continue;
      const cols = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => `| ${Array.from({ length: cols }, (_, k) => r[k] ?? "").join(" | ")} |`;
      out.push([line(rows[0]!), `| ${Array(cols).fill("---").join(" | ")} |`, ...rows.slice(1).map(line)].join("\n"));
      continue;
    }
    const p = m[2] ?? "";
    const text = runsToMd(p, warn).trim();
    if (!text) continue;
    const styleId = /<w:pStyle w:val="([^"]+)"/.exec(p)?.[1];
    const level = styleId ? styles.get(styleId) : undefined;
    const ilvl = /<w:numPr>[\s\S]*?<w:ilvl w:val="(\d+)"/.exec(p)?.[1];
    if (level) out.push(`${"#".repeat(Math.min(level, 3))} ${text.replace(/\n/g, " ")}`);
    else if (ilvl !== undefined || /<w:numPr>/.test(p)) out.push(`${"  ".repeat(Number(ilvl ?? 0))}- ${text.replace(/\n/g, " ")}`);
    else out.push(text.replace(/^(#|\d+\.|- )/, "\\$1"));
  }
  const warnings: string[] = [];
  if (images) warnings.push(`Bỏ qua ${images} hình ảnh (xem ở tệp gốc).`);
  if (nested) warnings.push("Có bảng lồng trong bảng: phần lồng có thể hiển thị chưa đúng.");
  return { markdown: out.join("\n\n").replace(/\n(- )/g, "\n$1").replace(/(^|\n)((?: {2})*- [^\n]*)\n\n(?=(?: {2})*- )/g, "$1$2\n"), warnings };
}
```

**Create** `src/lib/domain/dot3-schemas.ts`:

```ts
import { z } from "zod";
import { requiredDate } from "./action-schema";
import { FormulaError, parseFormula } from "./formula";
import { diffDays, isRealDate } from "./time";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const optionalDate = z.string().refine((v) => v === "" || isRealDate(v), "Ngày không hợp lệ").transform((v) => v || null);
const intIn = (min: number, max: number, message: string) => z.coerce.number({ error: message }).int(message).min(min, message).max(max, message);
const text = (min: number, max: number, what: string) => z.string().trim().min(min, `${what} (ít nhất ${min} ký tự)`).max(max, `Tối đa ${max} ký tự`);
const endAfter = (from: string, to: string | null) => to === null || to >= from;

// ===== Phân ca =====
export const shiftAssignmentSchema = z.object({
  employeeId: z.string().min(1, "Chọn nhân viên"),
  shiftTemplateId: z.string().min(1, "Chọn ca"),
  shiftDate: requiredDate("Chọn ngày trực"),
  note: z.string().trim().max(200, "Ghi chú tối đa 200 ký tự"),
});
export const staffingSchema = z.object({
  shiftTemplateId: z.string().min(1, "Chọn ca"),
  daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Chọn ít nhất một ngày"),
  headcount: intIn(1, 20, "Số người từ 1 đến 20"),
  effectiveFrom: requiredDate("Chọn ngày bắt đầu"),
  effectiveTo: optionalDate,
}).refine((v) => endAfter(v.effectiveFrom, v.effectiveTo), { path: ["effectiveTo"], message: "Ngày kết thúc phải sau ngày bắt đầu" });

export const LEAVE_TYPE_LABEL = { annual: "Nghỉ phép năm", sick: "Nghỉ ốm", personal: "Việc riêng", unpaid: "Nghỉ không lương" } as const;
export const leaveRequestSchema = z.object({
  leaveType: z.enum(["annual", "sick", "personal", "unpaid"], { error: "Chọn loại nghỉ" }),
  startDate: requiredDate("Chọn ngày bắt đầu nghỉ"),
  endDate: requiredDate("Chọn ngày cuối cùng nghỉ"),
  reason: text(5, 500, "Ghi lý do nghỉ"),
}).superRefine((v, ctx) => {
  if (!isRealDate(v.startDate) || !isRealDate(v.endDate)) return;
  if (v.endDate < v.startDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Ngày cuối phải từ ngày bắt đầu trở đi" });
  else if (diffDays(v.startDate, v.endDate) >= 60) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Mỗi đơn nghỉ tối đa 60 ngày" });
});
export const swapRequestSchema = z.object({
  fromAssignmentId: z.string().min(1, "Chọn ca muốn nhường"),
  toEmployeeId: z.string().min(1, "Chọn người nhận ca"),
  reason: text(5, 300, "Ghi lý do nhường ca"),
});
export const decisionSchema = z.object({
  decision: z.enum(["approve", "reject"], { error: "Chọn Duyệt hoặc Từ chối" }),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự"),
}).refine((v) => v.decision === "approve" || v.note.length >= 5, { path: ["note"], message: "Ghi lý do từ chối (ít nhất 5 ký tự)" });

// ===== Chấm công =====
const times = {
  checkInDate: requiredDate("Chọn ngày vào"), checkInTime: z.string().regex(HHMM, "Giờ vào dạng HH:mm"),
  checkOutDate: requiredDate("Chọn ngày ra"), checkOutTime: z.string().regex(HHMM, "Giờ ra dạng HH:mm"),
  reason: text(5, 300, "Ghi lý do"),
};
const checkTimes = (v: { checkInDate: string; checkInTime: string; checkOutDate: string; checkOutTime: string }, ctx: z.RefinementCtx) => {
  if (!isRealDate(v.checkInDate) || !isRealDate(v.checkOutDate) || !HHMM.test(v.checkInTime) || !HHMM.test(v.checkOutTime)) return;
  const ms = Date.parse(`${v.checkOutDate}T${v.checkOutTime}:00+07:00`) - Date.parse(`${v.checkInDate}T${v.checkInTime}:00+07:00`);
  if (ms <= 0) ctx.addIssue({ code: "custom", path: ["checkOutTime"], message: "Giờ ra phải sau giờ vào" });
  else if (ms > 16 * 3_600_000) ctx.addIssue({ code: "custom", path: ["checkOutTime"], message: "Một lần chấm công không dài quá 16 giờ" });
};
export const attendanceManualSchema = z.object({
  employeeId: z.string().min(1, "Chọn nhân viên"), siteId: z.string().min(1, "Chọn mục tiêu"), shiftAssignmentId: z.string(), ...times,
}).superRefine(checkTimes);
export const attendanceEditSchema = z.object(times).superRefine(checkTimes);
export const attendanceRejectSchema = z.object({ reason: text(5, 300, "Ghi lý do") });

// ===== Lương =====
export const payRateSchema = z.object({
  target: z.enum(["employee", "job_title"], { error: "Chọn áp cho ai" }),
  employeeId: z.string(), jobTitle: z.string().trim(),
  hourlyRateVnd: intIn(1_000, 10_000_000, "Đơn giá là số nguyên từ 1.000 đến 10.000.000 đồng"),
  effectiveFrom: requiredDate("Chọn ngày bắt đầu"), effectiveTo: optionalDate,
}).superRefine((v, ctx) => {
  if (v.target === "employee" && !v.employeeId) ctx.addIssue({ code: "custom", path: ["employeeId"], message: "Chọn nhân viên" });
  if (v.target === "job_title" && v.jobTitle.length < 2) ctx.addIssue({ code: "custom", path: ["jobTitle"], message: "Nhập chức danh" });
  if (!endAfter(v.effectiveFrom, v.effectiveTo)) ctx.addIssue({ code: "custom", path: ["effectiveTo"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
});
export const payFormulaSchema = z.object({
  name: text(3, 100, "Nhập tên công thức"),
  expression: z.string().trim().min(1, "Nhập công thức").superRefine((v, ctx) => {
    try { parseFormula(v); } catch (e) { if (e instanceof FormulaError) ctx.addIssue({ code: "custom", message: e.message }); else throw e; }
  }),
});
export const payComponentSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9_]{1,19}$/, "Mã viết hoa không dấu, 2–20 ký tự, ví dụ PC_XANG"),
  name: text(3, 100, "Nhập tên khoản"),
  kind: z.enum(["allowance", "deduction"], { error: "Chọn phụ cấp hoặc khấu trừ" }),
});
export const adjustmentSchema = z.object({
  employeeId: z.string().min(1, "Chọn nhân viên"),
  componentId: z.string().min(1, "Chọn khoản"),
  amountVnd: intIn(1, 1_000_000_000, "Số tiền là số nguyên dương, tối đa 1 tỷ đồng"),
  note: text(5, 300, "Ghi nội dung"),
});

// ===== Hợp đồng =====
export const serviceContractSchema = z.object({
  contractNo: z.string().trim().min(3, "Nhập số hợp đồng").max(50, "Số hợp đồng tối đa 50 ký tự"),
  title: text(5, 200, "Nhập tên hợp đồng"),
  customerId: z.string().min(1, "Chọn khách hàng"),
  projectIds: z.array(z.string()),
  signedDate: optionalDate,
  effectiveFrom: requiredDate("Chọn ngày hiệu lực"),
  effectiveTo: optionalDate,
  valueVnd: z.string().trim().refine((v) => v === "" || /^\d{1,13}$/.test(v), "Giá trị là số nguyên đồng").transform((v) => (v === "" ? null : Number(v))),
  autoRenew: z.enum(["co", "khong"], { error: "Chọn Có hoặc Không" }).transform((v) => v === "co"),
  noticeDays: intIn(0, 180, "Số ngày báo trước từ 0 đến 180"),
}).refine((v) => endAfter(v.effectiveFrom, v.effectiveTo), { path: ["effectiveTo"], message: "Ngày hết hạn phải sau ngày hiệu lực" });
export const templateSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9-]{2,19}$/, "Mã viết hoa không dấu, ví dụ TPL-HDDV"),
  contractType: z.enum(["service", "labor"], { error: "Chọn loại hợp đồng" }),
  name: text(3, 150, "Nhập tên mẫu"),
  body: z.string().min(20, "Nội dung mẫu ít nhất 20 ký tự").max(50_000, "Nội dung mẫu tối đa 50.000 ký tự")
    .refine((v) => [...v.matchAll(/\{\{([^}]*)\}\}/g)].every((m) => /^\s*[a-z0-9_]+\s*$/.test(m[1]!)), "Chỗ điền dạng {{ten_khoa}}: chữ thường không dấu, số, gạch dưới"),
});
export const generateDocSchema = z.object({
  templateId: z.string().min(1, "Chọn mẫu"),
  contractType: z.enum(["service", "labor"]),
  contractId: z.string().min(1, "Chọn hợp đồng"),
  values: z.record(z.string(), z.string().max(2000, "Tối đa 2000 ký tự")),
});

// ===== Hệ thống =====
export const userSchema = z.object({
  username: z.string().trim().regex(/^[a-z0-9.]{3,30}$/, "Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, dấu chấm"),
  displayName: text(2, 100, "Nhập tên hiển thị"),
  role: z.enum(["admin", "branch_manager", "hr", "accountant", "site_commander", "guard"], { error: "Chọn vai trò" }),
  scopeKey: z.string().min(1, "Chọn phạm vi"),
  employeeId: z.string(),
}).refine((v) => !(v.role === "site_commander" || v.role === "guard") || v.employeeId !== "", { path: ["employeeId"], message: "Chỉ huy và bảo vệ phải gắn với hồ sơ nhân viên" });
export const companySchema = z.object({
  name: text(3, 200, "Nhập tên công ty"),
  hotline: z.string().trim().regex(/^(0\d{9,10}|1[89]00 ?\d{4}( \(demo\))?)$/, "Số điện thoại gồm 10–11 số bắt đầu bằng 0, hoặc dạng 1900 xxxx"),
  defaultGraceMinutes: intIn(0, 60, "Ân hạn từ 0 đến 60 phút"),
});
export const holidaySchema = z.object({ date: requiredDate("Chọn ngày lễ"), name: text(3, 100, "Nhập tên ngày lễ") });
export const shiftTemplateSchema = z.object({
  code: z.string().trim().regex(/^[A-Z][A-Z0-9-]{1,14}$/, "Mã viết hoa không dấu, ví dụ CA-N12"),
  name: text(3, 100, "Nhập tên ca"),
  startTime: z.string().regex(HHMM, "Giờ bắt đầu dạng HH:mm"),
  endTime: z.string().regex(HHMM, "Giờ kết thúc dạng HH:mm"),
  breakMinutes: intIn(0, 120, "Nghỉ giữa ca từ 0 đến 120 phút"),
}).refine((v) => v.startTime !== v.endTime, { path: ["endTime"], message: "Giờ kết thúc phải khác giờ bắt đầu" });

export const DOT3_FORM_SCHEMAS = {
  shiftAssignment: shiftAssignmentSchema, staffing: staffingSchema, leaveRequest: leaveRequestSchema, swapRequest: swapRequestSchema, decision: decisionSchema,
  attendanceManual: attendanceManualSchema, attendanceEdit: attendanceEditSchema, attendanceReject: attendanceRejectSchema,
  payRate: payRateSchema, payFormula: payFormulaSchema, payComponent: payComponentSchema, adjustment: adjustmentSchema,
  serviceContract: serviceContractSchema, template: templateSchema, user: userSchema, company: companySchema, holiday: holidaySchema, shiftTemplate: shiftTemplateSchema,
} as const;
```

**Modify** `src/lib/domain/form-schemas.ts`:

```diff
--- a/apps/web/src/lib/domain/form-schemas.ts
+++ b/apps/web/src/lib/domain/form-schemas.ts
@@ -1,5 +1,6 @@
 import { conductSchema, createEmployeeSchema, qualificationSchema, SECTION_SCHEMAS } from "./employee-schema";
 import { DOT2_FORM_SCHEMAS } from "./dot2-form-schemas";
+import { DOT3_FORM_SCHEMAS } from "./dot3-schemas";
 import { patrolPointSchema } from "./patrol-schema";
 import { approveReportSchema, reportLinkSchema } from "./report-schema";
 
@@ -12,5 +13,6 @@ export const FORM_SCHEMAS = {
   approveReport: approveReportSchema,
   reportLink: reportLinkSchema,
   ...DOT2_FORM_SCHEMAS,
+  ...DOT3_FORM_SCHEMAS,
 } as const;
 export type FormSchemaKey = keyof typeof FORM_SCHEMAS;
```

**Create** `src/lib/domain/formula.ts`:

```ts
/** Bộ đánh giá công thức lương tự viết (R10: "không eval mã tùy ý"; không thêm gói npm). */
export const FORMULA_VARIABLES = ["gio_thuong", "gio_dem", "gio_them", "gio_le", "don_gia"] as const;
export type FormulaVariable = (typeof FORMULA_VARIABLES)[number];
export const FORMULA_FUNCTIONS = ["min", "max", "round"] as const;
type Fn = (typeof FORMULA_FUNCTIONS)[number];

export type FormulaNode =
  | { t: "num"; v: number }
  | { t: "var"; name: string }
  | { t: "neg"; e: FormulaNode }
  | { t: "bin"; op: "+" | "-" | "*" | "/"; l: FormulaNode; r: FormulaNode }
  | { t: "call"; fn: Fn; args: FormulaNode[] };

export class FormulaError extends Error {
  readonly pos: number;
  constructor(message: string, pos: number) { super(message); this.name = "FormulaError"; this.pos = pos; }
}

export const FORMULA_MAX_LENGTH = 500;
const MAX_DEPTH = 20;

type Tok = { k: "num"; v: number; pos: number } | { k: "id"; v: string; pos: number } | { k: "op"; v: string; pos: number } | { k: "end"; pos: number };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (c === " " || c === "\t" || c === "\n") { i++; continue; }
    const num = /^\d+(\.\d+)?/.exec(src.slice(i));
    if (num) { out.push({ k: "num", v: Number(num[0]), pos: i }); i += num[0].length; continue; }
    const id = /^[a-z_][a-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ k: "id", v: id[0], pos: i }); i += id[0].length; continue; }
    if ("+-*/(),".includes(c)) { out.push({ k: "op", v: c, pos: i }); i++; continue; }
    if (/[A-Z]/.test(c)) throw new FormulaError("Tên biến viết chữ thường, không dấu.", i);
    throw new FormulaError(`Ký tự không dùng được: "${c}".`, i);
  }
  out.push({ k: "end", pos: src.length });
  return out;
}

export function parseFormula(src: string, allowed: readonly string[] = FORMULA_VARIABLES): FormulaNode {
  if (src.trim() === "") throw new FormulaError("Công thức đang trống.", 0);
  if (src.length > FORMULA_MAX_LENGTH) throw new FormulaError(`Công thức dài quá ${FORMULA_MAX_LENGTH} ký tự.`, FORMULA_MAX_LENGTH);
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p]!;
  const isOp = (v: string) => { const t = peek(); return t.k === "op" && t.v === v; };
  const expect = (v: string) => {
    if (!isOp(v)) throw new FormulaError(`Thiếu "${v}".`, peek().pos);
    p++;
  };
  const expr = (depth: number): FormulaNode => {
    if (depth > MAX_DEPTH) throw new FormulaError("Công thức lồng quá sâu.", peek().pos);
    let l = term(depth);
    while (isOp("+") || isOp("-")) { const op = (toks[p++] as { v: "+" | "-" }).v; l = { t: "bin", op, l, r: term(depth) }; }
    return l;
  };
  const term = (depth: number): FormulaNode => {
    let l = unary(depth);
    while (isOp("*") || isOp("/")) { const op = (toks[p++] as { v: "*" | "/" }).v; l = { t: "bin", op, l, r: unary(depth) }; }
    return l;
  };
  const unary = (depth: number): FormulaNode => {
    if (isOp("-")) { p++; if (depth + 1 > MAX_DEPTH) throw new FormulaError("Công thức lồng quá sâu.", peek().pos); return { t: "neg", e: unary(depth + 1) }; }
    return primary(depth);
  };
  const primary = (depth: number): FormulaNode => {
    const t = peek();
    if (t.k === "num") { p++; return { t: "num", v: t.v }; }
    if (t.k === "id") {
      p++;
      if (isOp("(")) {
        if (!(FORMULA_FUNCTIONS as readonly string[]).includes(t.v)) throw new FormulaError(`Không có hàm "${t.v}". Dùng: ${FORMULA_FUNCTIONS.join(", ")}.`, t.pos);
        p++;
        const args: FormulaNode[] = [];
        if (!isOp(")")) {
          args.push(expr(depth + 1));
          while (isOp(",")) { p++; args.push(expr(depth + 1)); }
        }
        expect(")");
        if (t.v === "round" && args.length !== 1) throw new FormulaError("Hàm round nhận đúng 1 giá trị.", t.pos);
        if (args.length === 0) throw new FormulaError(`Hàm ${t.v} cần ít nhất 1 giá trị.`, t.pos);
        return { t: "call", fn: t.v as Fn, args };
      }
      if (!allowed.includes(t.v)) throw new FormulaError(`Không có biến "${t.v}". Dùng: ${allowed.join(", ")}.`, t.pos);
      return { t: "var", name: t.v };
    }
    if (t.k === "op" && t.v === "(") { p++; const e = expr(depth + 1); expect(")"); return e; }
    throw new FormulaError(t.k === "end" ? "Công thức kết thúc giữa chừng." : `Không mong đợi "${t.v}" ở đây.`, t.pos);
  };
  const root = expr(0);
  if (peek().k !== "end") throw new FormulaError(`Thừa "${(peek() as { v: string }).v}" ở cuối.`, peek().pos);
  return root;
}

export function evalFormula(n: FormulaNode, vars: Readonly<Record<string, number>>): number {
  const v = ((): number => {
    switch (n.t) {
      case "num": return n.v;
      case "var": {
        const x = vars[n.name];
        if (x === undefined) throw new FormulaError(`Thiếu giá trị cho biến "${n.name}".`, -1);
        return x;
      }
      case "neg": return -evalFormula(n.e, vars);
      case "bin": {
        const l = evalFormula(n.l, vars), r = evalFormula(n.r, vars);
        if (n.op === "/" && r === 0) throw new FormulaError("Công thức chia cho 0.", -1);
        return n.op === "+" ? l + r : n.op === "-" ? l - r : n.op === "*" ? l * r : l / r;
      }
      case "call": {
        const a = n.args.map((x) => evalFormula(x, vars));
        return n.fn === "min" ? Math.min(...a) : n.fn === "max" ? Math.max(...a) : Math.round(a[0]!);
      }
    }
  })();
  if (!Number.isFinite(v)) throw new FormulaError("Kết quả không phải số hữu hạn.", -1);
  return v;
}

export function variablesUsed(n: FormulaNode, acc = new Set<string>()): Set<string> {
  if (n.t === "var") acc.add(n.name);
  else if (n.t === "neg") variablesUsed(n.e, acc);
  else if (n.t === "bin") { variablesUsed(n.l, acc); variablesUsed(n.r, acc); }
  else if (n.t === "call") n.args.forEach((a) => variablesUsed(a, acc));
  return acc;
}

/** Công thức mặc định của seed. Hệ số theo BLLĐ 2019 Điều 98 – tham khảo, chờ kế toán và pháp chế xác nhận (K2). */
export const DEFAULT_FORMULA = "gio_thuong * don_gia + gio_dem * don_gia * 1.3 + gio_them * don_gia * 1.5 + gio_le * don_gia * 3";
```

**Create** `src/lib/domain/markdown.ts`:

```ts
/** Đọc Markdown do docxToMarkdown hoặc fillTemplate sinh ra, thành khối để React vẽ (không dùng dangerouslySetInnerHTML). */
export type Inline = { text: string; b: boolean; i: boolean } | { br: true };
export type MdBlock =
  | { t: "h"; level: 1 | 2 | 3; content: Inline[] }
  | { t: "p"; content: Inline[] }
  | { t: "ul"; items: { level: number; content: Inline[] }[] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let b = false, i = false, buf = "";
  const flush = () => { if (buf) { out.push({ text: buf, b, i }); buf = ""; } };
  for (let k = 0; k < s.length; k++) {
    const c = s[k]!;
    if (c === "\\" && k + 1 < s.length) { buf += s[++k]; continue; }
    if (c === "\n") { flush(); out.push({ br: true }); continue; }
    if (c === "*") {
      const n = s.startsWith("***", k) ? 3 : s.startsWith("**", k) ? 2 : 1;
      flush();
      if (n === 3) { b = !b; i = !i; } else if (n === 2) b = !b; else i = !i;
      k += n - 1;
      continue;
    }
    buf += c;
  }
  flush();
  return out;
}

const splitRow = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim());

export function parseMarkdown(md: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  for (const chunk of md.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = chunk.split("\n").filter((l) => l.trim() !== "");
    if (lines.length === 0) continue;
    const first = lines[0]!;
    const h = /^(#{1,3}) (.*)$/.exec(first);
    if (h && lines.length === 1) { blocks.push({ t: "h", level: h[1]!.length as 1 | 2 | 3, content: parseInline(h[2]!) }); continue; }
    if (lines.every((l) => /^( {2})*- /.test(l))) {
      blocks.push({ t: "ul", items: lines.map((l) => ({ level: (/^ */.exec(l)![0].length) / 2, content: parseInline(l.trim().slice(2)) })) });
      continue;
    }
    if (lines.length >= 2 && first.trim().startsWith("|") && /^\|?\s*-{3,}/.test(lines[1]!.trim())) {
      blocks.push({ t: "table", head: splitRow(first).map(parseInline), rows: lines.slice(2).map((l) => splitRow(l).map(parseInline)) });
      continue;
    }
    blocks.push({ t: "p", content: parseInline(lines.join("\n")) });
  }
  return blocks;
}

/** Bỏ dấu, viết thường để tìm kiếm trong kho hợp đồng */
export function searchKey(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
}
```

**Create** `src/lib/domain/payroll.ts`:

```ts
import { evalFormula, parseFormula } from "./formula";
import { formatDate, formatVnd } from "./format";
import type { AttendanceMinutes, ComponentKind, ID, ISODate, PayRate, PayslipLine } from "./types";

export class PayrollError extends Error { constructor(message: string) { super(message); this.name = "PayrollError"; } }

const covers = (r: Pick<PayRate, "effectiveFrom" | "effectiveTo">, date: ISODate) => r.effectiveFrom <= date && (r.effectiveTo === null || date <= r.effectiveTo);

/** Đơn giá áp cho một ngày: riêng người trước, rồi theo chức danh (ERD 10). Trả null nếu không có. */
export function pickRate(rates: readonly PayRate[], emp: { id: ID; jobTitle: string }, date: ISODate): PayRate | null {
  const own = rates.filter((r) => r.employeeId === emp.id && covers(r, date));
  if (own.length) return own.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0]!;
  const byTitle = rates.filter((r) => r.employeeId === null && r.jobTitle === emp.jobTitle && covers(r, date));
  return byTitle.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null;
}

/** Đơn giá mới không được chồng khoảng hiệu lực với đơn giá cùng đối tượng (ERD: exclusion constraint daterange) */
export function overlappingRates(rates: readonly PayRate[], c: Pick<PayRate, "employeeId" | "jobTitle" | "effectiveFrom" | "effectiveTo"> & { id?: ID }): PayRate[] {
  const end = (d: ISODate | null) => d ?? "9999-12-31";
  return rates.filter((r) => r.id !== c.id && r.employeeId === c.employeeId && r.jobTitle === c.jobTitle
    && r.effectiveFrom <= end(c.effectiveTo) && c.effectiveFrom <= end(r.effectiveTo));
}

export interface PayRecord { workDate: ISODate; minutes: AttendanceMinutes }
export interface PayAdjustmentInput { componentCode: string; componentName: string; kind: Exclude<ComponentKind, "earning">; amountVnd: number; note: string }
export interface PayslipCalc {
  minutes: AttendanceMinutes; lines: PayslipLine[]; grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: { rateId: ID; hourlyRateVnd: number; effectiveFrom: ISODate; source: "employee" | "job_title" }[];
}

/**
 * Tính phiếu lương (Q-L1…Q-L5). Bản chấm công được nhóm theo đơn giá áp cho ngày làm; mỗi nhóm tính công thức một lần
 * và ra một dòng "Lương giờ công". Mỗi dòng làm tròn tới đồng.
 */
export function calcPayslip(input: {
  employee: { id: ID; code: string; jobTitle: string };
  records: readonly PayRecord[]; rates: readonly PayRate[]; expression: string; adjustments: readonly PayAdjustmentInput[];
}): PayslipCalc {
  const ast = parseFormula(input.expression);
  const groups = new Map<ID, { rate: PayRate; m: AttendanceMinutes }>();
  const total: AttendanceMinutes = { regular: 0, night: 0, overtime: 0, holiday: 0 };
  for (const r of input.records) {
    const rate = pickRate(input.rates, input.employee, r.workDate);
    if (!rate) throw new PayrollError(`${input.employee.code} chưa có đơn giá áp cho ngày ${formatDate(r.workDate)}.`);
    const g = groups.get(rate.id) ?? { rate, m: { regular: 0, night: 0, overtime: 0, holiday: 0 } };
    for (const k of ["regular", "night", "overtime", "holiday"] as const) { g.m[k] += r.minutes[k]; total[k] += r.minutes[k]; }
    groups.set(rate.id, g);
  }
  const ordered = [...groups.values()].sort((a, b) => a.rate.effectiveFrom.localeCompare(b.rate.effectiveFrom));
  const lines: PayslipLine[] = ordered.map(({ rate, m }) => {
    const vars = { gio_thuong: m.regular / 60, gio_dem: m.night / 60, gio_them: m.overtime / 60, gio_le: m.holiday / 60, don_gia: rate.hourlyRateVnd };
    const hours = (m.regular + m.night + m.overtime + m.holiday) / 60;
    return {
      componentCode: "LUONG_GIO", kind: "earning",
      description: `Lương giờ công – đơn giá ${formatVnd(rate.hourlyRateVnd)}/giờ từ ${formatDate(rate.effectiveFrom)}`,
      quantity: Math.round(hours * 100) / 100, unitAmountVnd: rate.hourlyRateVnd, amountVnd: Math.round(evalFormula(ast, vars)),
    };
  });
  for (const a of input.adjustments) {
    if (!Number.isInteger(a.amountVnd) || a.amountVnd < 0) throw new PayrollError(`Số tiền của "${a.componentName}" phải là số nguyên không âm.`);
    lines.push({ componentCode: a.componentCode, kind: a.kind, description: a.note ? `${a.componentName} – ${a.note}` : a.componentName, quantity: null, unitAmountVnd: null, amountVnd: a.amountVnd });
  }
  const grossVnd = lines.filter((l) => l.kind !== "deduction").reduce((s, l) => s + l.amountVnd, 0);
  const deductionVnd = lines.filter((l) => l.kind === "deduction").reduce((s, l) => s + l.amountVnd, 0);
  return {
    minutes: total, lines, grossVnd, deductionVnd, netVnd: grossVnd - deductionVnd,
    rateSnapshot: ordered.map(({ rate }) => ({ rateId: rate.id, hourlyRateVnd: rate.hourlyRateVnd, effectiveFrom: rate.effectiveFrom, source: rate.employeeId ? "employee" : "job_title" })),
  };
}

/** Kỳ lương theo tháng: mã yyyy-MM, chốt công ngày 3 tháng sau (Q-L6) */
export function monthPeriod(code: string): { code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(code)) throw new PayrollError("Mã kỳ phải có dạng yyyy-MM.");
  const [y, m] = code.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const pad = (n: number) => String(n).padStart(2, "0");
  return { code, startDate: `${code}-01`, endDate: `${code}-${pad(last)}`, cutoffDate: `${ny}-${pad(nm)}-03` };
}
```

**Modify** `src/lib/domain/permissions.ts`:

```diff
--- a/apps/web/src/lib/domain/permissions.ts
+++ b/apps/web/src/lib/domain/permissions.ts
@@ -5,7 +5,13 @@ export type Permission =
   | "site.read" | "patrol.read" | "patrol.configure" | "patrol.submit" | "report.read" | "report.approve" | "system.admin"
   | "incident.read" | "incident.write" | "action.read" | "action.manage" | "action.update"
   | "weekly_report.read" | "weekly_report.submit" | "weekly_report.review" | "weekly_report.configure"
-  | "training.read" | "training.manage" | "training.learn" | "customer.write" | "survey.read" | "survey.manage";
+  | "training.read" | "training.manage" | "training.learn" | "customer.write" | "survey.read" | "survey.manage"
+  // Đợt 3
+  | "shift.read" | "shift.manage" | "shift.approve" | "shift.self"
+  | "attendance.read" | "attendance.self" | "attendance.record" | "attendance.approve_time" | "attendance.approve_pay"
+  | "payroll.read" | "payroll.manage" | "payslip.self"
+  | "contract.read" | "contract.service.read" | "contract.service.manage" | "contract.labor.read" | "contract.labor.manage" | "contract.template.manage"
+  | "audit.read";
 
 const ALL: Permission[] = [
   "dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read",
@@ -13,6 +19,11 @@ const ALL: Permission[] = [
   "incident.read", "incident.write", "action.read", "action.manage", "action.update",
   "weekly_report.read", "weekly_report.submit", "weekly_report.review", "weekly_report.configure",
   "training.read", "training.manage", "training.learn", "customer.write", "survey.read", "survey.manage",
+  "shift.read", "shift.manage", "shift.approve", "shift.self",
+  "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "attendance.approve_pay",
+  "payroll.read", "payroll.manage", "payslip.self",
+  "contract.read", "contract.service.read", "contract.service.manage", "contract.labor.read", "contract.labor.manage", "contract.template.manage",
+  "audit.read",
 ];
 
 export const ROLE_LABEL: Record<RoleCode, string> = {
@@ -23,12 +34,17 @@ export const ROLE_LABEL: Record<RoleCode, string> = {
 export const ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
   admin: ALL,
   branch_manager: ["dashboard.read", "employee.read", "employee.write", "profile.export", "labor_book.read", "site.read", "patrol.read", "patrol.configure", "report.read", "report.approve",
-    "incident.read", "incident.write", "action.read", "action.manage", "weekly_report.read", "weekly_report.review", "training.read", "customer.write", "survey.read"],
-  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read", "training.read", "training.manage"],
-  accountant: ["dashboard.read", "employee.read", "employee.read_sensitive"],
+    "incident.read", "incident.write", "action.read", "action.manage", "weekly_report.read", "weekly_report.review", "training.read", "customer.write", "survey.read",
+    "shift.read", "shift.manage", "shift.approve", "attendance.read", "attendance.record", "attendance.approve_time",
+    "contract.read", "contract.service.read", "contract.service.manage"],
+  hr: ["dashboard.read", "employee.read", "employee.write", "employee.read_sensitive", "profile.export", "labor_book.read", "site.read", "training.read", "training.manage",
+    "shift.read", "attendance.read", "contract.read", "contract.labor.read", "contract.labor.manage", "contract.template.manage"],
+  accountant: ["dashboard.read", "employee.read", "employee.read_sensitive",
+    "attendance.read", "attendance.approve_pay", "payroll.read", "payroll.manage", "contract.read", "contract.service.read"],
   site_commander: ["dashboard.read", "employee.read", "site.read", "patrol.read", "patrol.submit", "report.read",
-    "incident.read", "incident.write", "action.read", "action.update", "weekly_report.read", "weekly_report.submit", "training.learn"],
-  guard: ["patrol.submit", "training.learn"],
+    "incident.read", "incident.write", "action.read", "action.update", "weekly_report.read", "weekly_report.submit", "training.learn",
+    "shift.read", "shift.approve", "shift.self", "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "payslip.self"],
+  guard: ["patrol.submit", "training.learn", "shift.self", "attendance.self", "payslip.self"],
 };
 
 export function can(user: Pick<AppUser, "role">, perm: Permission): boolean {
```

**Create** `src/lib/domain/shift.ts`:

```ts
import { addDays, vnDateTime } from "./time";
import type { ID, ISODate } from "./types";

/** Tham khảo BLLĐ 2019 (Điều 105, 109, 111) – chờ pháp chế xác nhận (NFR-3) */
export const MIN_REST_BETWEEN_SHIFTS_H = 12;
export const MIN_WEEKLY_REST_H = 24;
export const NORMAL_WEEK_HOURS = 48;

const H = 3_600_000;

export interface ShiftTime { startTime: string; endTime: string; isOvernight: boolean }

export function shiftWindow(t: ShiftTime, date: ISODate): { start: Date; end: Date } {
  return { start: vnDateTime(date, t.startTime), end: vnDateTime(t.isOvernight ? addDays(date, 1) : date, t.endTime) };
}

export interface PlannedShift { id: ID; employeeId: ID; siteId: ID; shiftDate: ISODate; templateId: ID; start: Date; end: Date; breakMinutes: number }
export type RosterIssueCode = "overlap" | "rest" | "weekly_rest" | "week_hours" | "cert" | "leave" | "understaffed" | "not_member";
export interface RosterIssue { code: RosterIssueCode; severity: "error" | "warning"; employeeId: ID | null; shiftIds: ID[]; date: ISODate | null; message: string }

export interface RosterCheckInput {
  weekStart: ISODate;
  siteId: ID;
  /** Mọi ca còn hiệu lực (không vắng, không bị thay) trong tuần ±1 ngày của các nhân viên có ca ở mục tiêu này, ở mọi mục tiêu */
  shifts: readonly PlannedShift[];
  requirements: readonly { templateId: ID; daysOfWeek: readonly number[]; headcount: number }[];
  /** Đơn nghỉ đã duyệt */
  leaves: readonly { employeeId: ID; fromDate: ISODate; toDate: ISODate }[];
  /** Ngày hết hạn chứng chỉ NVBV (null = không có chứng chỉ) */
  certExpiry: ReadonlyMap<ID, ISODate | null>;
  /** Nhân viên đang được điều động tới mục tiêu này */
  members: ReadonlySet<ID>;
  names: ReadonlyMap<ID, string>;
}

/** Kiểm lịch trực tuần của một mục tiêu (Q-P3). Có lỗi mức "error" thì không công bố được. */
export function rosterIssues(i: RosterCheckInput): RosterIssue[] {
  const out: RosterIssue[] = [];
  const weekEnd = addDays(i.weekStart, 6);
  const inWeek = (d: ISODate) => d >= i.weekStart && d <= weekEnd;
  const name = (id: ID) => i.names.get(id) ?? id;
  const byEmp = new Map<ID, PlannedShift[]>();
  for (const s of i.shifts) byEmp.set(s.employeeId, [...(byEmp.get(s.employeeId) ?? []), s]);

  for (const [emp, list] of byEmp) {
    const own = list.filter((s) => s.siteId === i.siteId && inWeek(s.shiftDate));
    if (own.length === 0) continue;
    const sorted = [...list].sort((a, b) => a.start.getTime() - b.start.getTime());
    for (let k = 1; k < sorted.length; k++) {
      const a = sorted[k - 1]!, b = sorted[k]!;
      if (!own.includes(a) && !own.includes(b)) continue;
      const gap = b.start.getTime() - a.end.getTime();
      if (gap < 0) out.push({ code: "overlap", severity: "error", employeeId: emp, shiftIds: [a.id, b.id], date: b.shiftDate, message: `${name(emp)} có hai ca trùng giờ.` });
      else if (gap < MIN_REST_BETWEEN_SHIFTS_H * H) out.push({ code: "rest", severity: "error", employeeId: emp, shiftIds: [a.id, b.id], date: b.shiftDate, message: `${name(emp)} chỉ nghỉ ${Math.floor(gap / H)} giờ giữa hai ca (cần ít nhất ${MIN_REST_BETWEEN_SHIFTS_H} giờ).` });
    }
    const weekFrom = vnDateTime(i.weekStart, "00:00").getTime(), weekTo = vnDateTime(addDays(i.weekStart, 7), "00:00").getTime();
    const inside = sorted.filter((s) => s.end.getTime() > weekFrom && s.start.getTime() < weekTo);
    let cursor = weekFrom, maxGap = 0, worked = 0;
    for (const s of inside) {
      maxGap = Math.max(maxGap, s.start.getTime() - cursor);
      cursor = Math.max(cursor, s.end.getTime());
      worked += (Math.min(s.end.getTime(), weekTo) - Math.max(s.start.getTime(), weekFrom)) / 60_000 - s.breakMinutes;
    }
    maxGap = Math.max(maxGap, weekTo - cursor);
    if (maxGap < MIN_WEEKLY_REST_H * H) out.push({ code: "weekly_rest", severity: "error", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} không có ${MIN_WEEKLY_REST_H} giờ nghỉ liền trong tuần.` });
    if (worked > NORMAL_WEEK_HOURS * 60) out.push({ code: "week_hours", severity: "warning", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} làm ${Math.round(worked / 60)} giờ trong tuần; phần vượt ${NORMAL_WEEK_HOURS} giờ là làm thêm.` });
    for (const s of own) {
      const exp = i.certExpiry.get(emp) ?? null;
      if (exp === null || exp < s.shiftDate) out.push({ code: "cert", severity: "error", employeeId: emp, shiftIds: [s.id], date: s.shiftDate, message: exp === null ? `${name(emp)} chưa có chứng chỉ nghiệp vụ bảo vệ.` : `Chứng chỉ nghiệp vụ của ${name(emp)} hết hạn trước ngày trực.` });
      if (i.leaves.some((l) => l.employeeId === emp && l.fromDate <= s.shiftDate && s.shiftDate <= l.toDate)) out.push({ code: "leave", severity: "error", employeeId: emp, shiftIds: [s.id], date: s.shiftDate, message: `${name(emp)} có đơn nghỉ đã duyệt ngày này.` });
    }
    if (!i.members.has(emp)) out.push({ code: "not_member", severity: "warning", employeeId: emp, shiftIds: own.map((s) => s.id), date: null, message: `${name(emp)} chưa được điều động tới mục tiêu này.` });
  }

  for (let d = 0; d < 7; d++) {
    const date = addDays(i.weekStart, d);
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const r of i.requirements) {
      if (!r.daysOfWeek.includes(dow)) continue;
      const have = i.shifts.filter((s) => s.siteId === i.siteId && s.shiftDate === date && s.templateId === r.templateId).length;
      if (have < r.headcount) out.push({ code: "understaffed", severity: "warning", employeeId: null, shiftIds: [], date, message: `Thiếu ${r.headcount - have} người.` });
    }
  }
  return out;
}

export const canPublish = (issues: readonly RosterIssue[]) => issues.every((x) => x.severity !== "error");

export interface ReplacementCandidate { employeeId: ID; fullName: string; member: boolean; weekMinutes: number; blocking: RosterIssueCode[] }

/**
 * Xếp hạng người thay (Q-P6): bỏ người có lỗi chặn nếu nhận ca này; còn lại ưu tiên người thuộc mục tiêu,
 * rồi ít giờ trong tuần, rồi tên.
 */
export function rankReplacements(cands: readonly ReplacementCandidate[]): ReplacementCandidate[] {
  return cands.filter((c) => c.blocking.length === 0)
    .sort((a, b) => Number(b.member) - Number(a.member) || a.weekMinutes - b.weekMinutes || a.fullName.localeCompare(b.fullName, "vi"));
}

/** Giờ cam kết thay người (website Công ty: 24 giờ). Tính từ lúc đánh vắng tới lúc có người nhận ca thay. */
export const REPLACEMENT_SLA_H = 24;
export function replacementOverdue(absentAt: Date, replacedAt: Date | null, now: Date): boolean {
  return (replacedAt ?? now).getTime() - absentAt.getTime() > REPLACEMENT_SLA_H * H;
}
```

**Modify** `src/lib/domain/types.ts`:

```diff
--- a/apps/web/src/lib/domain/types.ts
+++ b/apps/web/src/lib/domain/types.ts
@@ -32,7 +32,7 @@ export type DocType = "id_card" | "health_check" | "judicial_record" | "cv_form"
 export interface EmployeeDocument { id: ID; employeeId: ID; docType: DocType; docNo: string | null; issueDate: ISODate | null; expiryDate: ISODate | null; fileName: string }
 export interface SiteAssignment { id: ID; employeeId: ID; siteId: ID; projectId: ID; assignmentRole: "guard" | "commander"; startDate: ISODate; endDate: ISODate | null; note: string | null }
 export interface ConductRecord { id: ID; employeeId: ID; kind: "reward" | "discipline"; eventDate: ISODate; title: string; description: string; decisionNo: string | null; siteId: ID | null }
-export interface LaborContract { id: ID; employeeId: ID; contractNo: string; laborType: "indefinite" | "definite" | "probation"; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; status: "active" | "expired" | "terminated" }
+export interface LaborContract { id: ID; employeeId: ID; contractNo: string; laborType: "indefinite" | "definite" | "probation"; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; status: "active" | "expired" | "terminated"; noticeDays: number }
 /** Kết quả khóa học để hiển thị (hồ sơ, lý lịch, sổ lao động): suy ra từ CourseEnrollment qua courseResultsOf (Q14), không lưu riêng */
 export interface CourseResult { id: ID; employeeId: ID; courseCode: string; courseName: string; completedAt: ISODate | null; bestScore: number | null; passed: boolean }
 
@@ -70,7 +70,7 @@ export interface IncidentDetails {
 }
 export interface DailyReport { id: ID; siteId: ID; projectId: ID; reportDate: ISODate; status: "draft" | "approved" | "sent"; approvedBy: ID | null; approvedAt: ISODateTime | null; commanderNote: string | null }
 export interface AccessLink { id: ID; tokenHash: string; purpose: "daily_report" | "survey"; customerContactId: ID; projectId: ID; siteId: ID | null; reportDate: ISODate | null; expiresAt: ISODateTime; revokedAt: ISODateTime | null }
-export interface AppUser { id: ID; username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null }
+export interface AppUser { id: ID; username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null; status: "active" | "locked"; lastLoginAt: ISODateTime | null }
 export interface AuditEntry { id: ID; occurredAt: ISODateTime; userId: ID | null; action: string; entityType: string; entityId: ID; summary: string; before: unknown; after: unknown }
 export interface ProfileExport { id: ID; exportedBy: ID; customerId: ID; projectId: ID | null; employeeIds: ID[]; hiddenGroups: string[]; exportedAt: ISODateTime }
 
@@ -147,6 +147,87 @@ export interface SurveyResponse { id: ID; invitationId: ID; submittedAt: ISODate
 
 // ===== Đợt 2: hộp thư đi giả (không gửi email thật) =====
 export interface OutboxMessage {
-  id: ID; kind: "survey_invitation" | "weekly_report_reminder"; toName: string; toAddress: string; subject: string; body: string;
-  linkPath: string | null; createdAt: ISODateTime; relatedType: "survey_invitation" | "weekly_report"; relatedId: ID;
+  id: ID; kind: "survey_invitation" | "weekly_report_reminder" | "contract_reminder"; toName: string; toAddress: string; subject: string; body: string;
+  linkPath: string | null; createdAt: ISODateTime; relatedType: "survey_invitation" | "weekly_report" | "service_contract" | "labor_contract"; relatedId: ID;
 }
+
+// ===== Đợt 3: phân ca =====
+export interface ShiftTemplate { id: ID; code: string; name: string; startTime: string; endTime: string; breakMinutes: number; isOvernight: boolean; active: boolean }
+export interface StaffingRequirement { id: ID; siteId: ID; shiftTemplateId: ID; daysOfWeek: number[]; headcount: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }
+export type RosterStatus = "draft" | "published";
+export interface Roster { id: ID; siteId: ID; weekStart: ISODate; status: RosterStatus; createdBy: ID; createdAt: ISODateTime; publishedBy: ID | null; publishedAt: ISODateTime | null }
+export type AssignmentSource = "manual" | "copied" | "replacement" | "swap";
+export type AssignmentStatus = "planned" | "absent" | "replaced";
+export interface ShiftAssignment {
+  id: ID; rosterId: ID; siteId: ID; employeeId: ID; shiftTemplateId: ID; shiftDate: ISODate;
+  plannedStart: ISODateTime; plannedEnd: ISODateTime; breakMinutes: number;
+  source: AssignmentSource; status: AssignmentStatus; replacesAssignmentId: ID | null; absentAt: ISODateTime | null; replacedAt: ISODateTime | null; note: string;
+}
+export type LeaveType = "annual" | "sick" | "personal" | "unpaid";
+export type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";
+export interface LeaveRequest {
+  id: ID; employeeId: ID; leaveType: LeaveType; startDate: ISODate; endDate: ISODate; reason: string; status: RequestStatus;
+  createdAt: ISODateTime; decidedBy: ID | null; decidedAt: ISODateTime | null; decisionNote: string;
+}
+export type SwapStatus = "pending" | "accepted" | "approved" | "rejected" | "cancelled";
+export interface ShiftSwapRequest {
+  id: ID; fromAssignmentId: ID; requesterId: ID; toEmployeeId: ID; reason: string; status: SwapStatus; createdAt: ISODateTime;
+  acceptedAt: ISODateTime | null; decidedBy: ID | null; decidedAt: ISODateTime | null; decisionNote: string;
+}
+export interface Holiday { date: ISODate; name: string }
+
+// ===== Đợt 3: chấm công =====
+export interface AttendanceMinutes { regular: number; night: number; overtime: number; holiday: number }
+export type AttendanceStatus = "open" | "pending" | "time_approved" | "pay_approved" | "rejected";
+export interface AttendanceRecord {
+  id: ID; employeeId: ID; siteId: ID; shiftAssignmentId: ID | null; workDate: ISODate;
+  checkInAt: ISODateTime; checkOutAt: ISODateTime | null; method: "app" | "commander"; methodNote: string; recordedBy: ID;
+  minutes: AttendanceMinutes; lateMinutes: number; earlyLeaveMinutes: number; status: AttendanceStatus;
+  timeApprovedBy: ID | null; timeApprovedAt: ISODateTime | null; payApprovedBy: ID | null; payApprovedAt: ISODateTime | null;
+  rejectReason: string; returnNote: string;
+}
+
+// ===== Đợt 3: lương =====
+export interface PayRate { id: ID; employeeId: ID | null; jobTitle: string | null; hourlyRateVnd: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }
+export interface PayRateRecord extends PayRate { createdBy: ID; createdAt: ISODateTime }
+export type FormulaStatus = "draft" | "active" | "retired";
+export interface PayFormula { id: ID; code: string; name: string; version: number; expression: string; status: FormulaStatus; effectiveFrom: ISODate | null; createdBy: ID; createdAt: ISODateTime }
+export type ComponentKind = "earning" | "allowance" | "deduction";
+export interface PayComponent { id: ID; code: string; name: string; kind: ComponentKind; active: boolean }
+export type PayrollStatus = "open" | "calculated" | "locked";
+export interface PayrollPeriod {
+  id: ID; code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate; status: PayrollStatus;
+  calculatedAt: ISODateTime | null; calculatedBy: ID | null; inputHash: string | null; lockedAt: ISODateTime | null; lockedBy: ID | null;
+}
+export interface PayrollAdjustment { id: ID; periodId: ID; employeeId: ID; componentId: ID; amountVnd: number; note: string; sourcePeriodCode: string | null; createdBy: ID; createdAt: ISODateTime }
+export interface PayslipLine { componentCode: string; kind: ComponentKind; description: string; quantity: number | null; unitAmountVnd: number | null; amountVnd: number }
+export interface Payslip {
+  id: ID; periodId: ID; employeeId: ID; totalMinutes: AttendanceMinutes; lines: PayslipLine[];
+  grossVnd: number; deductionVnd: number; netVnd: number;
+  rateSnapshot: { rateId: ID; hourlyRateVnd: number; effectiveFrom: ISODate; source: "employee" | "job_title" }[]; formulaSnapshot: { code: string; version: number; expression: string }; calculatedAt: ISODateTime;
+}
+
+// ===== Đợt 3: hợp đồng =====
+export type ContractStatus = "draft" | "active" | "terminated";
+export interface ServiceContract {
+  id: ID; contractNo: string; title: string; customerId: ID; projectIds: ID[]; signedDate: ISODate | null; effectiveFrom: ISODate; effectiveTo: ISODate | null;
+  valueVnd: number | null; autoRenew: boolean; noticeDays: number; status: ContractStatus;
+}
+export interface ContractFileMeta { name: string; sizeBytes: number; sha256: string }
+export type ContractDocKind = "main" | "annex";
+export type ContractDocSource = "upload_word" | "upload_scan" | "generated";
+export type ContractDocStatus = "draft" | "approved";
+export interface ContractDocument {
+  id: ID; contractType: "service" | "labor"; contractId: ID; kind: ContractDocKind; source: ContractDocSource; version: number; title: string;
+  file: ContractFileMeta | null; contentMarkdown: string | null; warnings: string[]; templateId: ID | null; filledValues: Record<string, string>;
+  status: ContractDocStatus; createdBy: ID; createdAt: ISODateTime; approvedBy: ID | null; approvedAt: ISODateTime | null;
+}
+export type TemplateStatus = "draft" | "legal_approved" | "retired";
+export interface ContractTemplate {
+  id: ID; code: string; contractType: "service" | "labor"; name: string; version: number; body: string; placeholders: string[];
+  status: TemplateStatus; createdBy: ID; createdAt: ISODateTime; approvedBy: ID | null; approvedAt: ISODateTime | null;
+}
+export interface ContractReminder { id: ID; contractType: "service" | "labor"; contractId: ID; remindOn: ISODate; recipientUserId: ID; outboxId: ID; acknowledgedAt: ISODateTime | null }
+
+// ===== Đợt 3: hệ thống =====
+export interface CompanySettings { name: string; hotline: string; defaultGraceMinutes: number }
```

**Modify** `src/lib/mock/fixtures.ts`:

```diff
--- a/apps/web/src/lib/mock/fixtures.ts
+++ b/apps/web/src/lib/mock/fixtures.ts
@@ -17,3 +17,11 @@ export const DOT2 = {
   schedules: { monthly: "ss-01", projectEnd: "ss-02" },
   enrollmentPc01: "en-pc01-gs1",
 } as const;
+/** Mã cố định của dữ liệu Đợt 3 (seed-dot3.ts) */
+export const DOT3 = {
+  shiftTemplates: { s: "st-s", c: "st-c", d: "st-d", n12: "st-n12", d12: "st-d12" },
+  formula: "pf-luong-gio-1",
+  components: { luongGio: "pc-luong-gio", xang: "pc-xang", trachNhiem: "pc-trach-nhiem", dongPhuc: "pc-dong-phuc" },
+  templates: { service: "tpl-hddv-1", labor: "tpl-hdld-1", serviceDraft: "tpl-hddv-2" },
+  serviceContracts: { c1: "sc-01", c2: "sc-02", c3: "sc-03", draft: "sc-04" },
+} as const;
```

**Create** `src/lib/mock/payroll-input.ts`:

```ts
import type { PayrollPeriod } from "@/lib/domain/types";
import { sha256Hex } from "./photo";
import type { Db } from "./store";

const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => a.id.localeCompare(b.id));

/**
 * Dấu vân tay dữ liệu đầu vào của một kỳ lương (Q14): bản chấm công đã duyệt lương trong kỳ, đơn giá giao kỳ,
 * điều chỉnh của kỳ, công thức đang dùng. Khóa kỳ đòi dấu này khớp lần tính gần nhất.
 */
export function payrollInputHash(db: Db, period: Pick<PayrollPeriod, "id" | "startDate" | "endDate">): string {
  const records = byId(db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate))
    .map((r) => [r.id, r.employeeId, r.workDate, r.minutes.regular, r.minutes.night, r.minutes.overtime, r.minutes.holiday]);
  const rates = byId(db.payRates.filter((r) => r.effectiveFrom <= period.endDate && (r.effectiveTo === null || r.effectiveTo >= period.startDate)))
    .map((r) => [r.id, r.employeeId, r.jobTitle, r.hourlyRateVnd, r.effectiveFrom, r.effectiveTo]);
  const adjustments = byId(db.payrollAdjustments.filter((a) => a.periodId === period.id)).map((a) => [a.id, a.employeeId, a.componentId, a.amountVnd]);
  const formula = db.payFormulas.find((f) => f.status === "active");
  return sha256Hex(JSON.stringify({ records, rates, adjustments, formula: formula ? [formula.id, formula.version, formula.expression] : null }));
}
```

**Create** `src/lib/mock/roster-check.ts`:

```ts
import { shiftWindow, type PlannedShift, type RosterCheckInput } from "@/lib/domain/shift";
import { addDays } from "@/lib/domain/time";
import type { ID, ISODate, ShiftAssignment } from "@/lib/domain/types";
import type { Db } from "./store";

export function toPlanned(a: Pick<ShiftAssignment, "id" | "employeeId" | "siteId" | "shiftDate" | "shiftTemplateId" | "plannedStart" | "plannedEnd" | "breakMinutes">): PlannedShift {
  return { id: a.id, employeeId: a.employeeId, siteId: a.siteId, shiftDate: a.shiftDate, templateId: a.shiftTemplateId, start: new Date(a.plannedStart), end: new Date(a.plannedEnd), breakMinutes: a.breakMinutes };
}

/** Giờ bắt đầu/kết thúc của một ca theo ca mẫu (giờ VN) */
export function plannedTimes(db: Pick<Db, "shiftTemplates">, templateId: ID, date: ISODate): { start: Date; end: Date; breakMinutes: number } {
  const t = db.shiftTemplates.find((x) => x.id === templateId);
  if (!t) throw new Error(`Không có ca mẫu ${templateId}`);
  return { ...shiftWindow(t, date), breakMinutes: t.breakMinutes };
}

/**
 * Dựng đầu vào kiểm lịch (luật P3) cho một mục tiêu, một tuần: ca còn hiệu lực của mọi người có ca ở mục tiêu này,
 * ở mọi mục tiêu, trong tuần ±1 ngày; đơn nghỉ đã duyệt; hạn chứng chỉ; thành viên đang điều động.
 * `extra.add` thêm ca giả định (thử xếp), `extra.removeIds` bỏ ca (thử đổi người).
 */
export function rosterCheckInput(db: Db, siteId: ID, weekStart: ISODate, extra: { add?: PlannedShift[]; removeIds?: ID[] } = {}): RosterCheckInput {
  const from = addDays(weekStart, -1), to = addDays(weekStart, 7);
  const removed = new Set(extra.removeIds ?? []);
  const live = db.shiftAssignments.filter((a) => a.status === "planned" && !removed.has(a.id) && a.shiftDate >= from && a.shiftDate <= to).map(toPlanned);
  const all = [...live, ...(extra.add ?? [])];
  const emps = new Set(all.filter((s) => s.siteId === siteId && s.shiftDate >= weekStart && s.shiftDate <= addDays(weekStart, 6)).map((s) => s.employeeId));
  const certExpiry = new Map<ID, ISODate | null>();
  for (const id of emps) {
    const certs = db.qualifications.filter((q) => q.employeeId === id && q.qualType === "security_guard_cert");
    certExpiry.set(id, certs.length ? certs.map((q) => q.expiryDate ?? "9999-12-31").sort().at(-1)! : null);
  }
  return {
    weekStart, siteId,
    shifts: all.filter((s) => emps.has(s.employeeId)),
    requirements: db.staffing.filter((r) => r.siteId === siteId && r.effectiveFrom <= addDays(weekStart, 6) && (r.effectiveTo === null || r.effectiveTo >= weekStart))
      .map((r) => ({ templateId: r.shiftTemplateId, daysOfWeek: r.daysOfWeek, headcount: r.headcount })),
    leaves: db.leaveRequests.filter((l) => l.status === "approved").map((l) => ({ employeeId: l.employeeId, fromDate: l.startDate, toDate: l.endDate })),
    certExpiry,
    members: new Set(db.assignments.filter((a) => a.siteId === siteId && a.startDate <= addDays(weekStart, 6) && (a.endDate === null || a.endDate >= weekStart)).map((a) => a.employeeId)),
    names: new Map(db.employees.map((e) => [e.id, e.fullName])),
  };
}
```

**Create** `src/lib/mock/seed-dot3.ts`:

```ts
import { splitMinutes } from "@/lib/domain/attendance";
import { fillTemplate, placeholdersOf } from "@/lib/domain/contract";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { DEFAULT_FORMULA } from "@/lib/domain/formula";
import { canPublish, rosterIssues } from "@/lib/domain/shift";
import { calcPayslip, monthPeriod, type PayAdjustmentInput } from "@/lib/domain/payroll";
import { addDays, addMinutes, diffDays, monthKey, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type {
  AttendanceRecord, ContractTemplate, Employee, ID, ISODate, LeaveRequest, PayrollAdjustment, ServiceContract, ShiftAssignment, ShiftSwapRequest,
} from "@/lib/domain/types";
import { DOT3, IDS } from "./fixtures";
import { payrollInputHash } from "./payroll-input";
import { sha256Hex } from "./photo";
import { plannedTimes, rosterCheckInput, toPlanned } from "./roster-check";
import type { Db } from "./store";

const T = DOT3.shiftTemplates;
const at = (d: Date) => toIsoVn(d);

/** Dữ liệu Đợt 3. Không dùng RNG; chỉ thêm bảng mới, trừ `effectiveTo` của HĐ lao động xác định thời hạn (Q24). */
export function seedDot3(db: Db, now: Date): void {
  const today = toVnDate(now);
  const nowIso = at(now);
  seedSettings(db);
  seedLaborContracts(db, today);
  const ctx = seedRosters(db, today);
  seedRequests(db, now, today, ctx);
  seedAttendance(db, now, today);
  seedPayroll(db, now, today);
  seedContracts(db, nowIso, today);
}

// ===== Cài đặt, ca mẫu, ngày lễ =====
function seedSettings(db: Db): void {
  const tpl = (id: ID, code: string, name: string, startTime: string, endTime: string) =>
    ({ id, code, name, startTime, endTime, breakMinutes: 0, isOvernight: endTime <= startTime, active: true });
  db.shiftTemplates.push(
    tpl(T.s, "CA-S", "Ca sáng 8 giờ", "06:00", "14:00"),
    tpl(T.c, "CA-C", "Ca chiều 8 giờ", "14:00", "22:00"),
    tpl(T.d, "CA-D", "Ca đêm 8 giờ", "22:00", "06:00"),
    tpl(T.n12, "CA-N12", "Ca ngày 12 giờ", "06:00", "18:00"),
    tpl(T.d12, "CA-D12", "Ca đêm 12 giờ", "18:00", "06:00"),
  );
  db.holidays.push(
    { date: "2027-01-01", name: "Tết Dương lịch" },
    ...["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"].map((date) => ({ date, name: "Tết Nguyên đán" })),
    { date: "2027-04-16", name: "Giỗ Tổ Hùng Vương (giả định)" },
    { date: "2027-04-30", name: "Ngày Chiến thắng" },
    { date: "2027-05-01", name: "Quốc tế Lao động" },
    { date: "2027-09-02", name: "Quốc khánh" },
    { date: "2027-09-03", name: "Quốc khánh (nghỉ thêm)" },
  );
}

/** Bảo vệ đầu tiên của S01 trong danh sách điều động (cũng là tài khoản demo `baove.s01`) */
function firstGuardS1(db: Db): ID {
  return db.assignments.find((a) => a.siteId === IDS.sites.s1 && a.endDate === null && a.assignmentRole === "guard")!.employeeId;
}

/** Q24: HĐ xác định thời hạn có ngày hết hạn; đúng một HĐ sắp hết hạn (bảo vệ đầu tiên S01) */
function seedLaborContracts(db: Db, today: ISODate): void {
  const floor = addDays(today, 200);
  const expiringEmp = firstGuardS1(db);
  for (const c of db.laborContracts) {
    if (c.employeeId === expiringEmp) { c.laborType = "definite"; c.effectiveTo = addDays(today, 20); continue; }
    if (c.laborType !== "definite" || c.status !== "active") continue;
    const [y, m, d] = c.effectiveFrom.split("-") as [string, string, string];
    const plus36 = addDays(`${Number(y) + 3}-${m}-${d}`, -1);
    c.effectiveTo = plus36 > floor ? plus36 : floor;
  }
}

// ===== Phân ca =====
interface RosterCtx { guardsBySite: Map<ID, ID[]>; w0: ISODate; managerOf: (siteId: ID) => ID }

/** Bảo vệ được xếp lịch: đang điều động, còn làm việc, chứng chỉ còn hạn ít nhất tới hết tuần sau */
function eligibleGuards(db: Db, siteId: ID, until: ISODate): ID[] {
  const certOk = (id: ID) => db.qualifications.some((q) => q.employeeId === id && q.qualType === "security_guard_cert" && (q.expiryDate === null || q.expiryDate >= until));
  return db.assignments
    .filter((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === "guard")
    .map((a) => a.employeeId)
    .filter((id) => db.employees.find((e) => e.id === id)?.status === "active" && certOk(id));
}

function seedRosters(db: Db, today: ISODate): RosterCtx {
  const w0 = weekStartOf(today);
  const firstWeek = weekStartOf(`${monthKey(addDays(`${monthKey(today)}-01`, -1))}-01`);
  const lastWeek = addDays(w0, 7);
  const guardS1 = firstGuardS1(db);
  const managerOf = (siteId: ID) => {
    const site = db.sites.find((s) => s.id === siteId)!;
    return db.users.find((u) => u.role === "branch_manager" && u.scope.branchId === site.branchId)?.id ?? IDS.users.admin;
  };
  const guardsBySite = new Map<ID, ID[]>();
  for (const site of db.sites) {
    db.staffing.push(
      { id: `sf-${site.code}-n12`, siteId: site.id, shiftTemplateId: T.n12, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: 1, effectiveFrom: "2026-01-01", effectiveTo: null },
      { id: `sf-${site.code}-d12`, siteId: site.id, shiftTemplateId: T.d12, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: 1, effectiveFrom: "2026-01-01", effectiveTo: null },
    );
    let guards = eligibleGuards(db, site.id, addDays(lastWeek, 6));
    // `baove.s01` trực ca đêm 12 giờ hôm nay (chỉ số 1 ứng với ca đêm của ngày 0)
    if (site.id === IDS.sites.s1 && guards.includes(guardS1)) { const rest = guards.filter((x) => x !== guardS1); guards = [rest[0]!, guardS1, ...rest.slice(1)]; }
    guardsBySite.set(site.id, guards);
    const n = guards.length;
    for (let week = firstWeek; week <= lastWeek; week = addDays(week, 7)) {
      const draft = site.id === IDS.sites.s1 && week === lastWeek;
      const rosterId = `ro-${site.code}-${week}`;
      db.rosters.push({
        id: rosterId, siteId: site.id, weekStart: week, status: draft ? "draft" : "published", createdBy: managerOf(site.id), createdAt: at(addMinutes(new Date(`${week}T09:00:00+07:00`), -7 * 24 * 60)),
        publishedBy: draft ? null : managerOf(site.id), publishedAt: draft ? null : at(addMinutes(new Date(`${week}T09:00:00+07:00`), -4 * 24 * 60)),
      });
      for (let d = 0; d < 7; d++) {
        const date = addDays(week, d);
        const k = diffDays(today, date);
        const mod = (x: number) => ((x % n) + n) % n;
        pushShift(db, rosterId, site.id, guards[mod(2 * k)]!, T.n12, date, "manual");
        pushShift(db, rosterId, site.id, guards[mod(2 * k + 1)]!, T.d12, date, "manual");
      }
    }
  }
  // Lịch nháp S01 tuần sau: hai chỗ sai có chủ ý (luật P3)
  const draftId = `ro-S01-${lastWeek}`;
  const inDraft = (date: ISODate, tpl: ID) => db.shiftAssignments.find((a) => a.rosterId === draftId && a.shiftDate === date && a.shiftTemplateId === tpl)!;
  const monNight = inDraft(lastWeek, T.d12), tueDay = inDraft(addDays(lastWeek, 1), T.n12);
  tueDay.employeeId = monNight.employeeId;
  tueDay.note = "Xếp tạm, cần kiểm lại";
  const sunDay = inDraft(addDays(lastWeek, 6), T.n12);
  db.shiftAssignments.splice(db.shiftAssignments.indexOf(sunDay), 1);
  return { guardsBySite, w0, managerOf };
}

function pushShift(db: Db, rosterId: ID, siteId: ID, employeeId: ID, templateId: ID, date: ISODate, source: ShiftAssignment["source"], over: Partial<ShiftAssignment> = {}): ShiftAssignment {
  const { start, end, breakMinutes } = plannedTimes(db, templateId, date);
  const tpl = db.shiftTemplates.find((t) => t.id === templateId)!;
  const a: ShiftAssignment = {
    id: `sh-${siteId}-${date}-${tpl.code}${over.replacesAssignmentId ? "-r" : ""}`, rosterId, siteId, employeeId, shiftTemplateId: templateId, shiftDate: date,
    plannedStart: at(start), plannedEnd: at(end), breakMinutes, source, status: "planned", replacesAssignmentId: null, absentAt: null, replacedAt: null, note: "",
    ...over,
  };
  db.shiftAssignments.push(a);
  return a;
}

// ===== Đơn nghỉ, nhường ca, ca vắng =====
function seedRequests(db: Db, now: Date, today: ISODate, ctx: RosterCtx): void {
  const S = IDS.sites;
  const g = (siteId: ID, i: number) => ctx.guardsBySite.get(siteId)![i]!;
  const w1 = addDays(ctx.w0, 7);
  const base = (id: ID, employeeId: ID, over: Partial<LeaveRequest>): LeaveRequest => ({
    id, employeeId, leaveType: "annual", startDate: today, endDate: today, reason: "", status: "pending", createdAt: at(addMinutes(now, -26 * 60)),
    decidedBy: null, decidedAt: null, decisionNote: "", ...over,
  });
  // Đơn chờ duyệt: bảo vệ thứ 3 của S01 (không phải `baove.s01`), 2 ngày tuần sau
  db.leaveRequests.push(base("lr-01", g(S.s1, 2), { startDate: addDays(w1, 3), endDate: addDays(w1, 4), reason: "Về quê dự đám cưới em gái." }));

  // Đơn đã duyệt ở S02: ca đầu tiên sau hôm nay của bảo vệ thứ 3 thành vắng, đã có người thay (luật P6, P7)
  const absentEmp = g(S.s2, 2);
  const target = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.employeeId === absentEmp && a.shiftDate > today).sort((a, b) => a.shiftDate.localeCompare(b.shiftDate))[0]!;
  const decidedAt = at(addMinutes(now, -20 * 60));
  db.leaveRequests.push(base("lr-02", absentEmp, { leaveType: "sick", startDate: target.shiftDate, endDate: target.shiftDate, reason: "Ốm, có giấy khám bệnh.", status: "approved", decidedBy: ctx.managerOf(S.s2), decidedAt }));
  Object.assign(target, { status: "replaced", absentAt: decidedAt, replacedAt: at(addMinutes(now, -18 * 60)) });
  const guards2 = ctx.guardsBySite.get(S.s2)!;
  const replacer = guards2[(guards2.indexOf(absentEmp) + 3) % guards2.length]!;
  pushShift(db, target.rosterId, S.s2, replacer, target.shiftTemplateId, target.shiftDate, "replacement", { replacesAssignmentId: target.id, note: "Thay ca nghỉ ốm" });

  db.leaveRequests.push(base("lr-03", g(S.s3, 1), { leaveType: "personal", startDate: addDays(today, 2), endDate: addDays(today, 3), reason: "Việc gia đình.", status: "rejected", decidedBy: ctx.managerOf(S.s3), decidedAt, decisionNote: "Tuần này mục tiêu thiếu người, đề nghị chọn tuần sau." }));

  // Ca vắng S03 chưa thay, đánh vắng 30 giờ trước (P8: quá 24 giờ)
  const s3Emp = g(S.s3, 0);
  const s3Shift = db.shiftAssignments.filter((a) => a.siteId === S.s3 && a.employeeId === s3Emp && a.shiftDate > today && a.status === "planned").sort((a, b) => a.shiftDate.localeCompare(b.shiftDate))[0]!;
  Object.assign(s3Shift, { status: "absent", absentAt: at(addMinutes(now, -30 * 60)), note: "Báo ốm qua điện thoại" });

  // Nhường ca: S04 có đơn chờ `baove.s04` trả lời; S01 có đơn đã nhận, chờ chỉ huy duyệt (luật P5)
  const guardS4 = db.users.find((u) => u.id === IDS.users.guardS4)!.employeeId!;
  const swap = (id: ID, siteId: ID, toEmployeeId: ID, status: ShiftSwapRequest["status"], reason: string): void => {
    // Ca đầu tiên còn hơn 24 giờ, trên lịch đã công bố, mà người nhận nhận được không phạm luật P3
    const published = new Set(db.rosters.filter((r) => r.status === "published").map((r) => r.id));
    const shift = db.shiftAssignments
      .filter((a) => a.siteId === siteId && a.status === "planned" && a.employeeId !== toEmployeeId && published.has(a.rosterId) && Date.parse(a.plannedStart) > now.getTime() + 24 * 3_600_000)
      .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart))
      .find((a) => canPublish(rosterIssues(rosterCheckInput(db, siteId, weekStartOf(a.shiftDate), { removeIds: [a.id], add: [{ ...toPlanned(a), id: "thu", employeeId: toEmployeeId }] }))));
    if (!shift) return; // seed theo giờ thật: cuối tuần có thể không còn ca phù hợp
    db.swapRequests.push({ id, fromAssignmentId: shift.id, requesterId: shift.employeeId, toEmployeeId, reason, status, createdAt: at(addMinutes(now, -5 * 60)),
      acceptedAt: status === "accepted" ? at(addMinutes(now, -3 * 60)) : null, decidedBy: null, decidedAt: null, decisionNote: "" });
  };
  swap("sw-01", S.s4, guardS4, "pending", "Có lịch khám sức khỏe định kỳ.");
  const s1Guards = ctx.guardsBySite.get(S.s1)!;
  swap("sw-02", S.s1, s1Guards[s1Guards.length - 1]!, "accepted", "Đưa con đi tiêm phòng.");
}

// ===== Chấm công =====
function seedAttendance(db: Db, now: Date, today: ISODate): void {
  const lastMonth = monthKey(addDays(`${monthKey(today)}-01`, -1));
  const commanderOf = (siteId: ID) => {
    const branchId = db.sites.find((s) => s.id === siteId)!.branchId;
    return (db.users.find((u) => u.role === "site_commander" && u.scope.siteId === siteId) ?? db.users.find((u) => u.role === "branch_manager" && u.scope.branchId === branchId))?.id ?? IDS.users.admin;
  };
  const holidays = new Set(db.holidays.map((h) => h.date));
  const done = db.shiftAssignments
    .filter((a) => a.status === "planned" && monthKey(a.shiftDate) >= lastMonth && Date.parse(a.plannedStart) < now.getTime())
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart) || a.id.localeCompare(b.id));
  const K = [0, 3, 12, -10], M = [0, 0, 25, -8];
  let commanderDone = false;
  done.forEach((a, i) => {
    const start = new Date(a.plannedStart), end = new Date(a.plannedEnd);
    const checkIn = addMinutes(start, K[i % 4]!);
    const ongoing = end.getTime() > now.getTime();
    const checkOut = ongoing ? null : addMinutes(end, M[i % 4]!);
    if (ongoing && checkOut === null && checkIn.getTime() > now.getTime()) return;
    const split = checkOut ? splitMinutes({ checkIn, checkOut, plannedStart: start, plannedEnd: end, breakMinutes: a.breakMinutes, holidays }) : null;
    const status: AttendanceRecord["status"] = ongoing ? "open" : monthKey(a.shiftDate) === lastMonth ? "pay_approved" : a.shiftDate <= addDays(today, -2) ? "time_approved" : "pending";
    const byCommander = !commanderDone && !ongoing && a.siteId === IDS.sites.s1 && a.shiftDate === addDays(today, -1);
    if (byCommander) commanderDone = true;
    const approver = commanderOf(a.siteId);
    const closedAt = checkOut ? at(addMinutes(checkOut, 60)) : null;
    db.attendance.push({
      id: `at-${a.id}`, employeeId: a.employeeId, siteId: a.siteId, shiftAssignmentId: a.id, workDate: a.shiftDate,
      checkInAt: at(checkIn), checkOutAt: checkOut ? at(checkOut) : null,
      method: byCommander ? "commander" : "app", methodNote: byCommander ? "Điện thoại hỏng" : "", recordedBy: byCommander ? approver : (db.employees.find((e) => e.id === a.employeeId)!.userId ?? approver),
      minutes: split?.minutes ?? { regular: 0, night: 0, overtime: 0, holiday: 0 }, lateMinutes: split?.lateMinutes ?? Math.max(0, K[i % 4]!), earlyLeaveMinutes: split?.earlyLeaveMinutes ?? 0,
      status,
      timeApprovedBy: status === "time_approved" || status === "pay_approved" ? approver : null, timeApprovedAt: status === "time_approved" || status === "pay_approved" ? closedAt : null,
      payApprovedBy: status === "pay_approved" ? IDS.users.accountant : null, payApprovedAt: status === "pay_approved" ? closedAt : null,
      rejectReason: "", returnNote: "",
    });
  });
}

// ===== Lương =====
function seedPayroll(db: Db, now: Date, today: ISODate): void {
  const C = DOT3.components;
  const thisMonth = monthKey(today);
  const lastMonth = monthKey(addDays(`${thisMonth}-01`, -1));
  const createdAt = "2026-01-01T08:00:00+07:00";
  const guardS1 = firstGuardS1(db);
  db.payRates.push(
    { id: "pr-bv", employeeId: null, jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: 28_000, effectiveFrom: "2026-01-01", effectiveTo: null, createdBy: IDS.users.accountant, createdAt },
    { id: "pr-ch", employeeId: null, jobTitle: "Chỉ huy mục tiêu", hourlyRateVnd: 35_000, effectiveFrom: "2026-01-01", effectiveTo: null, createdBy: IDS.users.accountant, createdAt },
    { id: "pr-nv0002-a", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: `${lastMonth}-01`, effectiveTo: `${thisMonth}-15`, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -40 * 24 * 60)) },
    { id: "pr-nv0002-b", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: `${thisMonth}-16`, effectiveTo: null, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -2 * 24 * 60)) },
  );
  db.payFormulas.push({ id: DOT3.formula, code: "LUONG_GIO", name: "Lương giờ công", version: 1, expression: DEFAULT_FORMULA, status: "active", effectiveFrom: "2026-01-01", createdBy: IDS.users.admin, createdAt });
  db.payComponents.push(
    { id: C.luongGio, code: "LUONG_GIO", name: "Lương giờ công", kind: "earning", active: true },
    { id: C.xang, code: "PC_XANG", name: "Phụ cấp xăng xe", kind: "allowance", active: true },
    { id: C.trachNhiem, code: "PC_TRACH_NHIEM", name: "Phụ cấp trách nhiệm", kind: "allowance", active: true },
    { id: C.dongPhuc, code: "KT_DONG_PHUC", name: "Khấu trừ đồng phục", kind: "deduction", active: true },
  );
  const period = (code: string) => {
    const m = monthPeriod(code);
    return { id: `pp-${code}`, ...m, status: "open" as const, calculatedAt: null, calculatedBy: null, inputHash: null, lockedAt: null, lockedBy: null };
  };
  const prev = period(lastMonth), cur = period(thisMonth);
  db.payrollPeriods.push(prev, cur);

  const adj = (id: ID, periodId: ID, employeeId: ID, componentId: ID, amountVnd: number, note: string): PayrollAdjustment =>
    ({ id, periodId, employeeId, componentId, amountVnd, note, sourcePeriodCode: null, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -3 * 24 * 60)) });
  const commanders = db.assignments.filter((a) => a.assignmentRole === "commander" && a.endDate === null).map((a) => a.employeeId);
  commanders.forEach((e, i) => db.payrollAdjustments.push(adj(`pa-prev-${i + 1}`, prev.id, e, C.trachNhiem, 500_000, "Phụ trách mục tiêu")));
  const s1Guards = db.shiftAssignments.filter((a) => a.siteId === IDS.sites.s1).map((a) => a.employeeId).filter((v, i, xs) => xs.indexOf(v) === i).slice(0, 3);
  s1Guards.forEach((e, i) => db.payrollAdjustments.push(adj(`pa-cur-${i + 1}`, cur.id, e, C.xang, 300_000, "Đi tuần khu vực xa")));
  db.payrollAdjustments.push(adj("pa-cur-dp", cur.id, s1Guards[0]!, C.dongPhuc, 150_000, "Bộ đồng phục mùa đông"));

  // Kỳ trước: tính và khóa (L8, L9)
  const calcAt = at(new Date(`${prev.cutoffDate}T10:00:00+07:00`));
  for (const p of calcPayslips(db, prev.id, calcAt)) db.payslips.push(p);
  Object.assign(prev, { status: "locked", calculatedAt: calcAt, calculatedBy: IDS.users.accountant, inputHash: payrollInputHash(db, prev), lockedAt: at(new Date(`${prev.cutoffDate}T15:00:00+07:00`)), lockedBy: IDS.users.accountant });
}

/** Tính phiếu lương cho mọi người có công đã duyệt lương hoặc có điều chỉnh trong kỳ. Dùng chung với Task 4 khi tính kỳ. */
export function calcPayslips(db: Db, periodId: ID, calculatedAt: string): import("@/lib/domain/types").Payslip[] {
  const period = db.payrollPeriods.find((p) => p.id === periodId)!;
  const formula = db.payFormulas.find((f) => f.status === "active")!;
  const records = db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate);
  const adjustments = db.payrollAdjustments.filter((a) => a.periodId === periodId);
  const empIds = [...new Set([...records.map((r) => r.employeeId), ...adjustments.map((a) => a.employeeId)])].sort();
  return empIds.map((id) => {
    const e: Employee = db.employees.find((x) => x.id === id)!;
    const adjInputs: PayAdjustmentInput[] = adjustments.filter((a) => a.employeeId === id).map((a) => {
      const c = db.payComponents.find((x) => x.id === a.componentId)!;
      return { componentCode: c.code, componentName: c.name, kind: c.kind === "deduction" ? "deduction" : "allowance", amountVnd: a.amountVnd, note: a.note };
    });
    const calc = calcPayslip({ employee: e, records: records.filter((r) => r.employeeId === id), rates: db.payRates, expression: formula.expression, adjustments: adjInputs });
    return {
      id: `ps-${period.code}-${e.code}`, periodId, employeeId: id, totalMinutes: calc.minutes, lines: calc.lines, grossVnd: calc.grossVnd, deductionVnd: calc.deductionVnd, netVnd: calc.netVnd,
      rateSnapshot: calc.rateSnapshot, formulaSnapshot: { code: formula.code, version: formula.version, expression: formula.expression }, calculatedAt,
    };
  });
}

// ===== Hợp đồng =====
const SERVICE_BODY = `# HỢP ĐỒNG DỊCH VỤ BẢO VỆ

Số: {{so_hop_dong}}

Hôm nay, ngày {{ngay_ky}}, chúng tôi gồm:

## Bên A: Khách hàng

- Tên: **{{ten_khach_hang}}**
- Địa chỉ: {{dia_chi_khach_hang}}
- Mã số thuế: {{ma_so_thue}}

## Bên B: Công ty dịch vụ bảo vệ

- Tên: **{{ten_cong_ty}}**

## Điều 1. Phạm vi dịch vụ

Bên B cung cấp dịch vụ bảo vệ tại các mục tiêu sau:

{{danh_sach_muc_tieu}}

## Điều 2. Giá trị và điều khoản thanh toán

| Hạng mục | Giá trị |
| --- | --- |
| Tổng giá trị hợp đồng | {{gia_tri_hop_dong}} |
| Kỳ thanh toán | Hằng tháng, trước ngày 10 |

## Điều 3. Thời hạn

Hợp đồng có hiệu lực từ ngày {{ngay_hieu_luc}} đến ngày {{ngay_het_han}}.

## Điều 4. Trách nhiệm các bên

- Bên B bố trí đủ quân số theo định biên đã thống nhất.
- Bên B thay người trong vòng *24 giờ* khi có nhân viên vắng.
- Bên A thông báo cho Bên B mọi thay đổi về giờ hoạt động của mục tiêu.

_Văn bản demo, chưa qua pháp chế._
`;

const LABOR_BODY = `# HỢP ĐỒNG LAO ĐỘNG

Số: {{so_hop_dong}}

## Người sử dụng lao động

- Tên: **{{ten_cong_ty}}**

## Người lao động

- Họ tên: **{{ho_ten}}**
- Ngày sinh: {{ngay_sinh}}
- Số CCCD: {{so_cccd}}

## Điều 1. Công việc

- Chức danh: {{chuc_danh}}
- Địa điểm làm việc: theo phân công của Công ty

## Điều 2. Tiền lương

| Khoản | Mức |
| --- | --- |
| Đơn giá theo giờ | {{muc_luong}} |
| Hình thức trả | Chuyển khoản hằng tháng |

## Điều 3. Thời hạn hợp đồng

Từ ngày {{ngay_hieu_luc}} đến ngày {{ngay_het_han}}.

_Văn bản demo, chưa qua pháp chế._
`;

function seedContracts(db: Db, nowIso: string, today: ISODate): void {
  const SC = DOT3.serviceContracts, TP = DOT3.templates;
  const tpl = (id: ID, code: string, contractType: ContractTemplate["contractType"], name: string, version: number, body: string, status: ContractTemplate["status"]): ContractTemplate => ({
    id, code, contractType, name, version, body, placeholders: placeholdersOf(body), status, createdBy: IDS.users.hr, createdAt: "2026-06-01T09:00:00+07:00",
    approvedBy: status === "legal_approved" ? IDS.users.admin : null, approvedAt: status === "legal_approved" ? "2026-06-05T09:00:00+07:00" : null,
  });
  db.contractTemplates.push(
    tpl(TP.service, "TPL-HDDV", "service", "Hợp đồng dịch vụ bảo vệ", 1, SERVICE_BODY, "legal_approved"),
    tpl(TP.labor, "TPL-HDLD", "labor", "Hợp đồng lao động bảo vệ", 1, LABOR_BODY, "legal_approved"),
    tpl(TP.serviceDraft, "TPL-HDDV", "service", "Hợp đồng dịch vụ bảo vệ", 2, SERVICE_BODY.replace("## Điều 4.", "## Điều 4. Bảo hiểm trách nhiệm\n\nBên B mua bảo hiểm trách nhiệm nghề nghiệp.\n\n## Điều 5."), "draft"),
  );

  const ids = [SC.c1, SC.c2, SC.c3];
  db.customers.forEach((c, i) => {
    const projectIds = db.projects.filter((p) => p.customerId === c.id).map((p) => p.id);
    const from = i === 0 ? addDays(today, 20 - 365) : "2026-07-01";
    const to = i === 0 ? addDays(today, 20) : "2027-06-30";
    const value = [1_200_000_000, 960_000_000, 540_000_000][i] ?? 500_000_000;
    const sc: ServiceContract = {
      id: ids[i]!, contractNo: `${String(i + 1).padStart(2, "0")}/2026/HĐDV`, title: `Dịch vụ bảo vệ ${c.name}`, customerId: c.id, projectIds,
      signedDate: addDays(from, -10), effectiveFrom: from, effectiveTo: to, valueVnd: value, autoRenew: false, noticeDays: 30, status: "active",
    };
    db.serviceContracts.push(sc);
    const values: Record<string, string> = {
      so_hop_dong: sc.contractNo, ngay_ky: formatDate(sc.signedDate!), ten_khach_hang: c.name, dia_chi_khach_hang: c.address, ma_so_thue: c.taxCode,
      ten_cong_ty: db.settings.company.name, danh_sach_muc_tieu: db.sites.filter((s) => s.customerId === c.id).map((s) => `- ${s.code} – ${s.name}`).join("\n"),
      gia_tri_hop_dong: formatVnd(value), ngay_hieu_luc: formatDate(from), ngay_het_han: formatDate(to),
    };
    const filled = fillTemplate(SERVICE_BODY, values);
    db.contractDocuments.push({
      id: `cd-${sc.id}-1`, contractType: "service", contractId: sc.id, kind: "main", source: "generated", version: 1, title: "Hợp đồng chính",
      file: null, contentMarkdown: filled.text, warnings: [], templateId: TP.service, filledValues: values, status: "approved",
      createdBy: IDS.users.managerHn, createdAt: `${addDays(from, -15)}T09:00:00+07:00`, approvedBy: IDS.users.admin, approvedAt: `${addDays(from, -12)}T09:00:00+07:00`,
    });
    if (i === 1) {
      const name = "phu-luc-01-bo-sung-muc-tieu-scan.pdf";
      db.contractDocuments.push({
        id: `cd-${sc.id}-scan`, contractType: "service", contractId: sc.id, kind: "annex", source: "upload_scan", version: 1, title: "Phụ lục 01 (bản scan có chữ ký)",
        file: { name, sizeBytes: 2_480_000, sha256: sha256Hex(name) }, contentMarkdown: null, warnings: [], templateId: null, filledValues: {}, status: "approved",
        createdBy: IDS.users.managerHn, createdAt: "2026-09-02T10:00:00+07:00", approvedBy: IDS.users.managerHn, approvedAt: "2026-09-02T10:05:00+07:00",
      });
    }
  });
  const c1 = db.customers[0]!;
  db.serviceContracts.push({
    id: SC.draft, contractNo: "05/2026/HĐDV", title: `Mở rộng mục tiêu ${c1.name}`, customerId: c1.id, projectIds: [], signedDate: null,
    effectiveFrom: addDays(today, 21), effectiveTo: addDays(today, 21 + 364), valueVnd: null, autoRenew: true, noticeDays: 30, status: "draft",
  });
  void nowIso;
}
```

**Modify** `src/lib/mock/seed.ts`:

```diff
--- a/apps/web/src/lib/mock/seed.ts
+++ b/apps/web/src/lib/mock/seed.ts
@@ -8,6 +8,8 @@ import { DAN_TOC, DEM_NAM, DEM_NU, HO, KHEN_THUONG, KY_LUAT, NHOM_MAU, TEN_NAM,
 import { placeholderPhoto, sha256Hex } from "./photo";
 import { createRng } from "./prng";
 import { seedDot2, type LegacyCourseResult } from "./seed-dot2";
+import { seedDot3 } from "./seed-dot3";
+import { COMPANY } from "@/lib/domain/company";
 import type { Db } from "./store";
 
 const pad = (n: number, w = 4) => String(n).padStart(w, "0");
@@ -64,6 +66,10 @@ export function createSeedData(opts: { seed?: number; now: Date }): Db {
     actionItems: [], weeklyTemplates: [], weeklyReports: [], trainingPaths: [], trainingCourses: [], lessons: [], quizzes: [],
     enrollments: [], lessonProgress: [], quizAttempts: [], surveyTemplates: [], surveySchedules: [], surveyInvitations: [], surveyResponses: [],
     outbox: [],
+    shiftTemplates: [], staffing: [], rosters: [], shiftAssignments: [], leaveRequests: [], swapRequests: [], holidays: [], attendance: [],
+    payRates: [], payFormulas: [], payComponents: [], payrollPeriods: [], payrollAdjustments: [], payslips: [],
+    serviceContracts: [], contractDocuments: [], contractTemplates: [], contractReminders: [],
+    settings: { company: { ...COMPANY, defaultGraceMinutes: 10 } },
   };
   // Kết quả khóa học của Đợt 1: vẫn sinh ở đây (giữ nguyên thứ tự gọi RNG), seedDot2 chuyển thành CourseEnrollment (Q14)
   const legacyResults: LegacyCourseResult[] = [];
@@ -129,7 +135,7 @@ export function createSeedData(opts: { seed?: number; now: Date }): Db {
 
     db.laborContracts.push({
       id: `lc-${n}`, employeeId: id, contractNo: `${pad(n, 3)}/2025/HĐLĐ`, laborType: rng.chance(0.6) ? "definite" : "indefinite",
-      signedDate: hireDate, effectiveFrom: hireDate, effectiveTo: null, status: e.status === "terminated" ? "terminated" : "active",
+      signedDate: hireDate, effectiveFrom: hireDate, effectiveTo: null, status: e.status === "terminated" ? "terminated" : "active", noticeDays: 30,
     });
 
     if (p.siteId) {
@@ -172,13 +178,13 @@ export function createSeedData(opts: { seed?: number; now: Date }): Db {
   // --- Người dùng
   const empAt = (siteId: string, role: "commander" | "guard") => db.assignments.find((a) => a.siteId === siteId && a.endDate === null && a.assignmentRole === role)!.employeeId;
   const users: AppUser[] = [
-    { id: IDS.users.admin, username: "admin", displayName: "Quản trị hệ thống", role: "admin", scope: { type: "company" }, employeeId: null },
-    { id: IDS.users.managerHn, username: "quanly.hn", displayName: "Quản lý CN Hà Nội", role: "branch_manager", scope: { type: "branch", branchId: IDS.branches.hn }, employeeId: null },
-    { id: IDS.users.hr, username: "nhansu", displayName: "Phòng Nhân sự", role: "hr", scope: { type: "company" }, employeeId: null },
-    { id: IDS.users.accountant, username: "ketoan", displayName: "Phòng Kế toán", role: "accountant", scope: { type: "company" }, employeeId: null },
-    { id: IDS.users.commanderS1, username: "chihuy.s01", displayName: "", role: "site_commander", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "commander") },
-    { id: IDS.users.guardS1, username: "baove.s01", displayName: "", role: "guard", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "guard") },
-    { id: IDS.users.guardS4, username: "baove.s04", displayName: "", role: "guard", scope: { type: "site", siteId: S.s4 }, employeeId: empAt(S.s4, "guard") },
+    { id: IDS.users.admin, username: "admin", displayName: "Quản trị hệ thống", role: "admin", scope: { type: "company" }, employeeId: null, status: "active", lastLoginAt: null },
+    { id: IDS.users.managerHn, username: "quanly.hn", displayName: "Quản lý CN Hà Nội", role: "branch_manager", scope: { type: "branch", branchId: IDS.branches.hn }, employeeId: null, status: "active", lastLoginAt: null },
+    { id: IDS.users.hr, username: "nhansu", displayName: "Phòng Nhân sự", role: "hr", scope: { type: "company" }, employeeId: null, status: "active", lastLoginAt: null },
+    { id: IDS.users.accountant, username: "ketoan", displayName: "Phòng Kế toán", role: "accountant", scope: { type: "company" }, employeeId: null, status: "active", lastLoginAt: null },
+    { id: IDS.users.commanderS1, username: "chihuy.s01", displayName: "", role: "site_commander", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "commander"), status: "active", lastLoginAt: null },
+    { id: IDS.users.guardS1, username: "baove.s01", displayName: "", role: "guard", scope: { type: "site", siteId: S.s1 }, employeeId: empAt(S.s1, "guard"), status: "active", lastLoginAt: null },
+    { id: IDS.users.guardS4, username: "baove.s04", displayName: "", role: "guard", scope: { type: "site", siteId: S.s4 }, employeeId: empAt(S.s4, "guard"), status: "active", lastLoginAt: null },
   ];
   for (const u of users) {
     if (!u.employeeId) continue;
@@ -264,5 +270,6 @@ export function createSeedData(opts: { seed?: number; now: Date }): Db {
   db.accessLinks.push(link(DEMO_TOKENS.s1Yesterday, S.s1, 7, false), link(DEMO_TOKENS.s3Revoked, S.s3, 7, true), link(DEMO_TOKENS.s2Expired, S.s2, -1, false));
 
   seedDot2(db, { now, legacyResults });
+  seedDot3(db, now);
   return db;
 }
```

**Modify** `src/lib/mock/store.ts`:

```diff
--- a/apps/web/src/lib/mock/store.ts
+++ b/apps/web/src/lib/mock/store.ts
@@ -4,6 +4,8 @@ import type {
   Employee, EmployeeContact, EmployeeDocument, ISODate, Incident, LaborContract, Lesson, LessonProgress, OutboxMessage, PatrolPoint, PatrolSchedule, PatrolSlot,
   PatrolSubmission, ProfileExport, Project, ProjectSite, Qualification, Quiz, QuizAttempt, Site, SiteAssignment,
   SurveyInvitation, SurveyResponse, SurveySchedule, SurveyTemplate, TrainingCourse, TrainingPath, WeeklyReport, WeeklyReportTemplate,
+  AttendanceRecord, CompanySettings, ContractDocument, ContractReminder, ContractTemplate, Holiday, LeaveRequest, PayComponent, PayFormula,
+  PayRateRecord, PayrollAdjustment, PayrollPeriod, Payslip, Roster, ServiceContract, ShiftAssignment, ShiftSwapRequest, ShiftTemplate, StaffingRequirement,
 } from "@/lib/domain/types";
 import type { DailyReportData } from "@/lib/data/reports";
 import { createSeedData } from "./seed";
@@ -24,6 +26,13 @@ export interface Db {
   enrollments: CourseEnrollment[]; lessonProgress: LessonProgress[]; quizAttempts: QuizAttempt[];
   surveyTemplates: SurveyTemplate[]; surveySchedules: SurveySchedule[]; surveyInvitations: SurveyInvitation[]; surveyResponses: SurveyResponse[];
   outbox: OutboxMessage[];
+  // Đợt 3
+  shiftTemplates: ShiftTemplate[]; staffing: StaffingRequirement[]; rosters: Roster[]; shiftAssignments: ShiftAssignment[];
+  leaveRequests: LeaveRequest[]; swapRequests: ShiftSwapRequest[]; holidays: Holiday[]; attendance: AttendanceRecord[];
+  payRates: PayRateRecord[]; payFormulas: PayFormula[]; payComponents: PayComponent[]; payrollPeriods: PayrollPeriod[];
+  payrollAdjustments: PayrollAdjustment[]; payslips: Payslip[];
+  serviceContracts: ServiceContract[]; contractDocuments: ContractDocument[]; contractTemplates: ContractTemplate[]; contractReminders: ContractReminder[];
+  settings: { company: CompanySettings };
 }
 
 const g = globalThis as unknown as { __weberpDb?: Db };
```

**Modify** `tests/component/client-report-auth.test.tsx`:

```diff
--- a/apps/web/tests/component/client-report-auth.test.tsx
+++ b/apps/web/tests/component/client-report-auth.test.tsx
@@ -70,7 +70,8 @@ describe("Đăng nhập và Không có quyền (spec 6.3)", () => {
       () => getDb().users.filter((u) => can(u, "patrol.submit") && u.scope.type === "site").length],
   ])("%s: khung 400px, h1 text-title giữ chữ, hàng tài khoản ≥48px là nút submit", async (_p, load, title, count) => {
     const Page = await load();
-    const { container } = render(<Page />);
+    // Trang đăng nhập là async (đọc ?loi=khoa, H-3)
+    const { container } = render(await Page({ searchParams: Promise.resolve({}) }));
     expect(container.querySelector(".bg-sidebar")).toBeNull();
     const frame = container.querySelector(".surface-frame")!;
     expect(frame).toHaveClass("max-w-[400px]", "mx-auto", "w-full");
```

**Modify** `tests/unit/action-item-domain.test.ts`:

```diff
--- a/apps/web/tests/unit/action-item-domain.test.ts
+++ b/apps/web/tests/unit/action-item-domain.test.ts
@@ -3,7 +3,7 @@ import { actionCode, allowedTransitions, carriedWeeks, isOverdue, pickDefaultAss
 import { actionStatusSchema } from "@/lib/domain/action-schema";
 import type { AppUser, WeeklyReport } from "@/lib/domain/types";
 
-const user = (id: string, role: AppUser["role"], scope: AppUser["scope"]): AppUser => ({ id, username: id, displayName: id, role, scope, employeeId: null });
+const user = (id: string, role: AppUser["role"], scope: AppUser["scope"]): AppUser => ({ id, username: id, displayName: id, role, scope, employeeId: null, status: "active", lastLoginAt: null });
 const ADMIN = user("admin", "admin", { type: "company" });
 const HN = user("hn", "branch_manager", { type: "branch", branchId: "b-hn" });
 const CH1 = user("ch1", "site_commander", { type: "site", siteId: "s-01" });
```

**Create** `tests/unit/attendance.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { attendanceExceptions, splitMinutes } from "@/lib/domain/attendance";

const t = (iso: string) => new Date(iso);
const none = new Set<string>();

describe("tách phút công (Q-C1…Q-C3)", () => {
  it("ca ngày đúng giờ: vào sớm không được tính thêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T05:50:00+07:00"), checkOut: t("2026-12-08T14:00:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 480, night: 0, overtime: 0, holiday: 0 });
    expect(r.lateMinutes).toBe(0);
  });
  it("ca đêm 22:00–06:00 là giờ đêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T22:00:00+07:00"), checkOut: t("2026-12-09T06:00:00+07:00"), plannedStart: t("2026-12-08T22:00:00+07:00"), plannedEnd: t("2026-12-09T06:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 0, night: 480, overtime: 0, holiday: 0 });
  });
  it("ca 12 tiếng 18:00–06:00: vào trễ 7 phút, ra muộn 30 phút", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T18:07:00+07:00"), checkOut: t("2026-12-09T06:30:00+07:00"), plannedStart: t("2026-12-08T18:00:00+07:00"), plannedEnd: t("2026-12-09T06:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 233, night: 480, overtime: 30, holiday: 0 });
    expect(r.lateMinutes).toBe(7);
    expect(attendanceExceptions({ checkOutAt: t("2026-12-09T06:30:00+07:00"), hasShift: true, plannedEnd: t("2026-12-09T06:00:00+07:00"), lateMinutes: 7, earlyLeaveMinutes: 0, overtimeMinutes: 30 }, t("2026-12-09T07:00:00+07:00"))).toEqual(["late", "overtime"]);
  });
  it("giờ rơi vào ngày lễ tính là giờ lễ, kể cả ca qua đêm", () => {
    const tet = new Set(["2027-01-01"]);
    const r = splitMinutes({ checkIn: t("2026-12-31T22:00:00+07:00"), checkOut: t("2027-01-01T06:00:00+07:00"), plannedStart: t("2026-12-31T22:00:00+07:00"), plannedEnd: t("2027-01-01T06:00:00+07:00"), breakMinutes: 0, holidays: tet });
    expect(r.minutes).toEqual({ regular: 0, night: 120, overtime: 0, holiday: 360 });
  });
  it("không gắn ca: quá 8 giờ là làm thêm", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T08:00:00+07:00"), checkOut: t("2026-12-08T18:30:00+07:00"), plannedStart: null, plannedEnd: null, breakMinutes: 0, holidays: none });
    expect(r.minutes).toEqual({ regular: 480, night: 0, overtime: 150, holiday: 0 });
  });
  it("giờ nghỉ giữa ca trừ vào giờ thường", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-08T14:00:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 60, holidays: none });
    expect(r.minutes.regular).toBe(420);
    expect(r.workedMinutes).toBe(420);
  });
  it("về sớm được ghi nhận", () => {
    const r = splitMinutes({ checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-08T13:40:00+07:00"), plannedStart: t("2026-12-08T06:00:00+07:00"), plannedEnd: t("2026-12-08T14:00:00+07:00"), breakMinutes: 0, holidays: none });
    expect(r.earlyLeaveMinutes).toBe(20);
  });
  it("từ chối giờ ra trước giờ vào và bản ghi quá 16 giờ", () => {
    const base = { plannedStart: null, plannedEnd: null, breakMinutes: 0, holidays: none };
    expect(() => splitMinutes({ ...base, checkIn: t("2026-12-08T10:00:00+07:00"), checkOut: t("2026-12-08T09:00:00+07:00") })).toThrow("Giờ ra phải sau giờ vào");
    expect(() => splitMinutes({ ...base, checkIn: t("2026-12-08T06:00:00+07:00"), checkOut: t("2026-12-09T06:00:00+07:00") })).toThrow("16 giờ");
  });
  it("thiếu giờ ra sau 2 giờ kể từ hết ca là ngoại lệ", () => {
    const x = { checkOutAt: null, hasShift: true, plannedEnd: t("2026-12-08T14:00:00+07:00"), lateMinutes: 0, earlyLeaveMinutes: 0, overtimeMinutes: 0 };
    expect(attendanceExceptions(x, t("2026-12-08T15:59:00+07:00"))).toEqual([]);
    expect(attendanceExceptions(x, t("2026-12-08T16:01:00+07:00"))).toEqual(["missing_checkout"]);
  });
});
```

**Create** `tests/unit/contract.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { contractPhase, fillTemplate, placeholdersOf, reminderDate } from "@/lib/domain/contract";

describe("hợp đồng", () => {
  it("ngày nhắc và trạng thái hiển thị", () => {
    expect(reminderDate("2027-01-31", 30)).toBe("2027-01-01");
    expect(reminderDate(null, 30)).toBeNull();
    const c = { status: "active" as const, effectiveTo: "2027-01-31", noticeDays: 30 };
    expect(contractPhase(c, "2026-12-31")).toBe("active");
    expect(contractPhase(c, "2027-01-01")).toBe("expiring");
    expect(contractPhase(c, "2027-02-01")).toBe("expired");
    expect(contractPhase({ ...c, effectiveTo: null }, "2030-01-01")).toBe("active");
    expect(contractPhase({ ...c, status: "terminated" }, "2026-12-31")).toBe("terminated");
  });
  it("điền mẫu và báo khóa còn thiếu", () => {
    const body = "Bên B: {{ten_nhan_vien}}, sinh ngày {{ ngay_sinh }}. Lương {{muc_luong}} – {{ten_nhan_vien}}";
    expect(placeholdersOf(body)).toEqual(["ten_nhan_vien", "ngay_sinh", "muc_luong"]);
    expect(fillTemplate(body, { ten_nhan_vien: "Nguyễn Văn A", ngay_sinh: "01/01/1990", muc_luong: " " }))
      .toEqual({ text: "Bên B: Nguyễn Văn A, sinh ngày 01/01/1990. Lương {{muc_luong}} – Nguyễn Văn A", missing: ["muc_luong"] });
  });
});
```

**Create** `tests/unit/docx-markdown.test.ts`:

```ts
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
import { parseMarkdown, searchKey } from "@/lib/domain/markdown";

/** Gói zip tối thiểu (không CRC, bộ đọc không kiểm CRC) để test không cần tệp mẫu */
function zip(files: Record<string, string>, method: 0 | 8 = 8): Buffer {
  const locals: Buffer[] = [], centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, "utf8"), data = method === 8 ? deflateRawSync(raw) : raw, fn = Buffer.from(name, "utf8");
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(fn.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(fn.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, fn, data); centrals.push(ch, fn);
    offset += 30 + fn.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
const r = (text: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const STYLES = `<w:styles ${W}><w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="u2"><w:name w:val="heading 2"/></w:style></w:styles>`;
const DOC = `<w:document ${W}><w:body>
${p(r("HỢP ĐỒNG DỊCH VỤ BẢO VỆ"), '<w:pStyle w:val="u1"/>')}
${p(r("Điều 1. Nội dung"), '<w:pStyle w:val="u2"/>')}
${p(r("Bên B cung cấp ") + r("02 bảo vệ", "<w:b/>") + r(" mỗi ca, ") + r("24/24", "<w:i/>") + r(" &amp; trực *liên tục*."))}
${p(r("Mục tiêu A"), "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>")}
${p(r("Cổng chính"), "<w:numPr><w:ilvl w:val=\"1\"/><w:numId w:val=\"1\"/></w:numPr>")}
<w:tbl><w:tr><w:tc>${p(r("Hạng mục"))}</w:tc><w:tc>${p(r("Đơn giá"))}</w:tc></w:tr><w:tr><w:tc>${p(r("Ca ngày"))}</w:tc><w:tc>${p(r("7.500.000 | tháng"))}</w:tc></w:tr></w:tbl>
${p("<w:r><w:drawing/></w:r>" + r("Ký tên"))}
<w:p/>
</w:body></w:document>`;

describe("docx → Markdown (Q-H1)", () => {
  it("giữ tiêu đề theo tên kiểu, đậm/nghiêng, danh sách, bảng; báo bỏ ảnh", () => {
    const { markdown, warnings } = docxToMarkdown(zip({ "word/document.xml": DOC, "word/styles.xml": STYLES }));
    expect(markdown).toBe([
      "# HỢP ĐỒNG DỊCH VỤ BẢO VỆ",
      "## Điều 1. Nội dung",
      "Bên B cung cấp **02 bảo vệ** mỗi ca, *24/24* & trực \\*liên tục\\*.",
      "- Mục tiêu A\n  - Cổng chính",
      "| Hạng mục | Đơn giá |\n| --- | --- |\n| Ca ngày | 7.500.000 \\| tháng |",
      "Ký tên",
    ].join("\n\n"));
    expect(warnings).toEqual(["Bỏ qua 1 hình ảnh (xem ở tệp gốc)."]);
  });
  it("đọc được tệp không nén và báo lỗi tệp sai", () => {
    expect(docxToMarkdown(zip({ "word/document.xml": DOC }, 0)).markdown).toContain("Bên B cung cấp");
    expect(() => docxToMarkdown(Buffer.from("không phải zip"))).toThrow(DocxError);
    expect(() => docxToMarkdown(zip({ "a.txt": "x" }))).toThrow("Không tìm thấy nội dung");
  });
  it("Markdown đọc lại thành khối đúng", () => {
    const blocks = parseMarkdown(docxToMarkdown(zip({ "word/document.xml": DOC, "word/styles.xml": STYLES })).markdown);
    expect(blocks.map((b) => b.t)).toEqual(["h", "h", "p", "ul", "table", "p"]);
    expect(blocks[2]).toMatchObject({ content: [{ text: "Bên B cung cấp ", b: false }, { text: "02 bảo vệ", b: true }, { text: " mỗi ca, ", b: false }, { text: "24/24", i: true }, { text: " & trực *liên tục*.", b: false, i: false }] });
    expect(blocks[3]).toMatchObject({ items: [{ level: 0 }, { level: 1 }] });
    expect(blocks[4]).toMatchObject({ rows: [[[{ text: "Ca ngày" }], [{ text: "7.500.000 | tháng" }]]] });
    expect(searchKey("Hợp đồng Đà Nẵng")).toBe("hop dong da nang");
  });
});
```

**Create** `tests/unit/dot3-schemas.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  adjustmentSchema, attendanceEditSchema, attendanceManualSchema, companySchema, decisionSchema, leaveRequestSchema, payComponentSchema, payFormulaSchema,
  payRateSchema, serviceContractSchema, shiftTemplateSchema, staffingSchema, swapRequestSchema, templateSchema, userSchema,
} from "@/lib/domain/dot3-schemas";
import { FORM_SCHEMAS } from "@/lib/domain/form-schemas";

const msg = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, path: string) =>
  r.error?.issues.find((i) => i.path.join(".") === path)?.message;

describe("schema Đợt 3", () => {
  it("đã gộp vào FORM_SCHEMAS", () => {
    for (const k of ["leaveRequest", "attendanceManual", "payRate", "serviceContract", "user", "company"] as const) expect(FORM_SCHEMAS[k]).toBeDefined();
  });
  it("(P6) đơn nghỉ: ngày cuối trước ngày đầu, quá 60 ngày, lý do ngắn", () => {
    const base = { leaveType: "annual", startDate: "2026-12-14", endDate: "2026-12-15", reason: "Về quê" };
    expect(leaveRequestSchema.safeParse(base).success).toBe(true);
    expect(msg(leaveRequestSchema.safeParse({ ...base, endDate: "2026-12-13" }), "endDate")).toBe("Ngày cuối phải từ ngày bắt đầu trở đi");
    expect(msg(leaveRequestSchema.safeParse({ ...base, endDate: "2027-02-20" }), "endDate")).toBe("Mỗi đơn nghỉ tối đa 60 ngày");
    expect(msg(leaveRequestSchema.safeParse({ ...base, reason: "ốm" }), "reason")).toMatch(/ít nhất 5/);
  });
  it("quyết định: từ chối phải có lý do", () => {
    expect(decisionSchema.safeParse({ decision: "approve", note: "" }).success).toBe(true);
    expect(msg(decisionSchema.safeParse({ decision: "reject", note: "" }), "note")).toBe("Ghi lý do từ chối (ít nhất 5 ký tự)");
  });
  it("(C7, C8) chấm hộ: giờ ra sau giờ vào, không quá 16 giờ, có lý do", () => {
    const base = { employeeId: "e", siteId: "s", shiftAssignmentId: "", checkInDate: "2026-12-09", checkInTime: "18:00", checkOutDate: "2026-12-10", checkOutTime: "06:00", reason: "Điện thoại hỏng" };
    expect(attendanceManualSchema.safeParse(base).success).toBe(true);
    expect(msg(attendanceManualSchema.safeParse({ ...base, checkOutDate: "2026-12-09", checkOutTime: "17:00" }), "checkOutTime")).toBe("Giờ ra phải sau giờ vào");
    expect(msg(attendanceManualSchema.safeParse({ ...base, checkOutTime: "10:30" }), "checkOutTime")).toBe("Một lần chấm công không dài quá 16 giờ");
    expect(attendanceEditSchema.safeParse({ ...base, reason: "" }).success).toBe(false);
  });
  it("(L1, L3) đơn giá, công thức, khoản, điều chỉnh", () => {
    const rate = { target: "job_title", employeeId: "", jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: "28000", effectiveFrom: "2027-01-01", effectiveTo: "" };
    expect(payRateSchema.parse(rate)).toMatchObject({ hourlyRateVnd: 28_000, effectiveTo: null });
    expect(msg(payRateSchema.safeParse({ ...rate, hourlyRateVnd: "28000.5" }), "hourlyRateVnd")).toMatch(/số nguyên/);
    expect(msg(payRateSchema.safeParse({ ...rate, target: "employee" }), "employeeId")).toBe("Chọn nhân viên");
    expect(msg(payFormulaSchema.safeParse({ name: "Thử", expression: "gio_thuong * " }), "expression")).toBeTruthy();
    expect(payFormulaSchema.safeParse({ name: "Thử", expression: "gio_thuong * don_gia" }).success).toBe(true);
    expect(payComponentSchema.safeParse({ code: "pc_xang", name: "Phụ cấp", kind: "allowance" }).success).toBe(false);
    expect(adjustmentSchema.safeParse({ employeeId: "e", componentId: "c", amountVnd: "0", note: "Thưởng tết" }).success).toBe(false);
  });
  it("(H4, H-1, H-7) hợp đồng, mẫu, người dùng, cài đặt, ca mẫu", () => {
    const sc = { contractNo: "01/2027/HĐDV", title: "Dịch vụ bảo vệ", customerId: "c", projectIds: [], signedDate: "", effectiveFrom: "2027-01-01", effectiveTo: "2026-12-31", valueVnd: "", autoRenew: "khong", noticeDays: "30" };
    expect(msg(serviceContractSchema.safeParse(sc), "effectiveTo")).toBe("Ngày hết hạn phải sau ngày hiệu lực");
    expect(serviceContractSchema.parse({ ...sc, effectiveTo: "" })).toMatchObject({ valueVnd: null, autoRenew: false, effectiveTo: null });
    expect(templateSchema.safeParse({ code: "TPL-X", contractType: "service", name: "Mẫu X", body: "Xin chào {{Ten Khach}} – nội dung đủ dài" }).success).toBe(false);
    expect(msg(userSchema.safeParse({ username: "bv.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: "site:s-01", employeeId: "" }), "employeeId")).toMatch(/gắn với hồ sơ/);
    expect(companySchema.safeParse({ name: "Công ty", hotline: "0912345678", defaultGraceMinutes: "10" }).success).toBe(true);
    expect(shiftTemplateSchema.safeParse({ code: "CA-X", name: "Ca thử", startTime: "06:00", endTime: "06:00", breakMinutes: "0" }).success).toBe(false);
    expect(staffingSchema.safeParse({ shiftTemplateId: "t", daysOfWeek: [], headcount: "1", effectiveFrom: "2027-01-01", effectiveTo: "" }).success).toBe(false);
    expect(swapRequestSchema.safeParse({ fromAssignmentId: "a", toEmployeeId: "b", reason: "Bận việc nhà" }).success).toBe(true);
  });
});
```

**Modify** `tests/unit/employee.test.ts`:

```diff
--- a/apps/web/tests/unit/employee.test.ts
+++ b/apps/web/tests/unit/employee.test.ts
@@ -15,7 +15,7 @@ const cert = (expiryDate: string | null): Qualification => ({
   issuer: "PC06", issueDate: "2022-01-10", expiryDate,
 });
 const doc = (docType: EmployeeDocument["docType"]): EmployeeDocument => ({ id: docType, employeeId: "e1", docType, docNo: null, issueDate: null, expiryDate: null, fileName: `${docType}.pdf` });
-const contract: LaborContract = { id: "c1", employeeId: "e1", contractNo: "HĐLĐ-001", laborType: "definite", signedDate: "2023-09-01", effectiveFrom: "2023-09-01", effectiveTo: "2027-08-31", status: "active" };
+const contract: LaborContract = { id: "c1", employeeId: "e1", contractNo: "HĐLĐ-001", laborType: "definite", signedDate: "2023-09-01", effectiveFrom: "2023-09-01", effectiveTo: "2027-08-31", status: "active", noticeDays: 30 };
 
 describe("formatTenure", () => {
   it("năm và tháng", () => expect(formatTenure("2023-09-01", "2026-12-10")).toBe("3 năm 3 tháng"));
```

**Create** `tests/unit/formula.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULA, evalFormula, parseFormula, variablesUsed } from "@/lib/domain/formula";

const run = (src: string, vars: Record<string, number> = {}) => evalFormula(parseFormula(src, ["a", "b", ...Object.keys(vars)]), vars);

describe("bộ đánh giá công thức lương", () => {
  it("công thức mặc định", () => {
    const v = evalFormula(parseFormula(DEFAULT_FORMULA), { gio_thuong: 8, gio_dem: 0, gio_them: 2, gio_le: 0, don_gia: 30_000 });
    expect(v).toBe(330_000);
    expect(variablesUsed(parseFormula(DEFAULT_FORMULA)).size).toBe(5);
  });
  it("thứ tự phép tính, ngoặc, dấu âm, hàm", () => {
    expect(run("2 + 3 * 4")).toBe(14);
    expect(run("(2 + 3) * 4")).toBe(20);
    expect(run("-2 * -3")).toBe(6);
    expect(run("10 - 4 - 3")).toBe(3);
    expect(run("min(1, 2, 3) + max(4, 5) + round(2.5)")).toBe(9);
  });
  it("chặn biến, hàm và ký tự lạ (không chạy mã)", () => {
    expect(() => parseFormula("luong_cb * 2")).toThrow('Không có biến "luong_cb"');
    expect(() => parseFormula("eval(1)")).toThrow('Không có hàm "eval"');
    expect(() => parseFormula("process.exit()")).toThrow("Ký tự không dùng được");
    expect(() => parseFormula("constructor")).toThrow("Không có biến");
    expect(() => parseFormula("Don_gia")).toThrow("chữ thường");
    expect(() => parseFormula("x[0]")).toThrow("Ký tự không dùng được");
  });
  it("báo lỗi cú pháp dễ hiểu", () => {
    expect(() => parseFormula("")).toThrow("trống");
    expect(() => parseFormula("1 +")).toThrow("kết thúc giữa chừng");
    expect(() => parseFormula("(1 + 2")).toThrow('Thiếu ")"');
    expect(() => parseFormula("1 2")).toThrow('Thừa "2"');
    expect(() => parseFormula("round(1, 2)")).toThrow("đúng 1");
    expect(() => parseFormula("1+".repeat(260) + "1")).toThrow("dài quá");
    expect(() => parseFormula(`${"(".repeat(30)}1${")".repeat(30)}`)).toThrow("lồng quá sâu");
  });
  it("chia cho 0 là lỗi khi tính", () => {
    expect(() => run("a / b", { a: 1, b: 0 })).toThrow("chia cho 0");
  });
});
```

**Modify** `tests/unit/nav-split.test.ts`:

```diff
--- a/apps/web/tests/unit/nav-split.test.ts
+++ b/apps/web/tests/unit/nav-split.test.ts
@@ -1,20 +1,24 @@
 import { describe, expect, it } from "vitest";
-import { NAV, splitProposed, toNavData, visibleNav } from "@/components/shell/nav-config";
+import { BUILT_BATCH, NAV, splitProposed, toNavData, visibleNav } from "@/components/shell/nav-config";
 
-describe("splitProposed", () => {
-  it("gom mọi mục đề xuất vào một nhóm, giữ thứ tự", () => {
+describe("splitProposed (Q25)", () => {
+  it("đợt 3 đã dựng: không còn mục gập; 4 mục đề xuất ở lại nhóm chính, giữ cờ proposed", () => {
+    expect(BUILT_BATCH).toBe(3);
     const { main, proposed } = splitProposed(toNavData(NAV));
-    expect(proposed.map((i) => i.title)).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
-    expect(main.flatMap((g) => g.items).some((i) => i.proposed)).toBe(false);
+    expect(proposed).toEqual([]);
+    expect(main.flatMap((g) => g.items).filter((i) => i.proposed).map((i) => i.title)).toEqual(["Phân ca", "Chấm công", "Lương", "Hợp đồng"]);
+    expect(main.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Ca & công", "Khách hàng", "Hệ thống"]);
   });
-  it("bỏ nhóm chỉ có mục đề xuất (Ca & công), giữ route", () => {
-    const { main, proposed } = splitProposed(toNavData(NAV));
-    expect(main.map((g) => g.label)).toEqual([null, "Vận hành", "Nhân sự", "Khách hàng", "Hệ thống"]);
-    expect(proposed.find((i) => i.title === "Lương")?.href).toBe("/luong");
+  it("mục đề xuất của đợt sau vẫn gập vào Sắp triển khai", () => {
+    const groups = [{ label: "X", items: [{ title: "Sau", href: "/sau", proposed: true, batch: 4 as unknown as 3 }, { title: "Có", href: "/co", batch: 1 as const }] }];
+    const { main, proposed } = splitProposed(groups);
+    expect(proposed.map((i) => i.title)).toEqual(["Sau"]);
+    expect(main[0]!.items.map((i) => i.title)).toEqual(["Có"]);
   });
-  it("theo quyền: chỉ huy không có Lương, Hợp đồng trong nhóm đề xuất", () => {
-    const { proposed } = splitProposed(toNavData(visibleNav({ role: "site_commander" })));
-    expect(proposed.map((i) => i.title)).not.toContain("Lương");
-    expect(proposed.map((i) => i.title)).not.toContain("Hợp đồng");
+  it("theo quyền: kế toán thấy Lương; chỉ huy không thấy Lương", () => {
+    const titles = (role: "accountant" | "site_commander") => splitProposed(toNavData(visibleNav({ role }))).main.flatMap((g) => g.items.map((i) => i.title));
+    expect(titles("accountant")).toContain("Lương");
+    expect(titles("site_commander")).not.toContain("Lương");
+    expect(titles("site_commander")).toContain("Phân ca");
   });
 });
```

**Create** `tests/unit/payroll.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { DEFAULT_FORMULA } from "@/lib/domain/formula";
import { calcPayslip, monthPeriod, overlappingRates, pickRate } from "@/lib/domain/payroll";
import type { PayRate } from "@/lib/domain/types";

const emp = { id: "e-02", code: "NV0002", jobTitle: "Nhân viên bảo vệ" };
const rates: PayRate[] = [
  { id: "pr-title", employeeId: null, jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: 28_000, effectiveFrom: "2026-01-01", effectiveTo: null },
  { id: "pr-1", employeeId: "e-02", jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: "2026-11-01", effectiveTo: "2026-12-15" },
  { id: "pr-2", employeeId: "e-02", jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: "2026-12-16", effectiveTo: null },
];
const M = (regular: number, night = 0, overtime = 0, holiday = 0) => ({ regular, night, overtime, holiday });

describe("đơn giá theo mốc hiệu lực", () => {
  it("riêng người trước, chức danh sau, đổi giữa kỳ theo ngày", () => {
    expect(pickRate(rates, emp, "2026-12-10")!.id).toBe("pr-1");
    expect(pickRate(rates, emp, "2026-12-16")!.id).toBe("pr-2");
    expect(pickRate(rates, emp, "2026-10-31")!.id).toBe("pr-title");
    expect(pickRate(rates, { id: "e-09", jobTitle: "Nhân viên bảo vệ" }, "2026-12-10")!.id).toBe("pr-title");
    expect(pickRate(rates, { id: "e-09", jobTitle: "Kế toán" }, "2026-12-10")).toBeNull();
  });
  it("phát hiện khoảng hiệu lực chồng nhau cùng đối tượng", () => {
    expect(overlappingRates(rates, { employeeId: "e-02", jobTitle: null, effectiveFrom: "2026-12-01", effectiveTo: null }).map((r) => r.id)).toEqual(["pr-1", "pr-2"]);
    expect(overlappingRates(rates, { employeeId: "e-03", jobTitle: null, effectiveFrom: "2026-12-01", effectiveTo: null })).toEqual([]);
  });
});

describe("tính phiếu lương", () => {
  it("đổi đơn giá giữa kỳ ra hai dòng lương giờ công, cộng phụ cấp, trừ khấu trừ", () => {
    const p = calcPayslip({
      employee: emp, rates, expression: DEFAULT_FORMULA,
      records: [{ workDate: "2026-12-10", minutes: M(480) }, { workDate: "2026-12-20", minutes: M(0, 480) }],
      adjustments: [
        { componentCode: "PC_XANG", componentName: "Phụ cấp xăng xe", kind: "allowance", amountVnd: 200_000, note: "" },
        { componentCode: "KT_DONG_PHUC", componentName: "Khấu trừ đồng phục", kind: "deduction", amountVnd: 50_000, note: "Áo mưa" },
      ],
    });
    expect(p.lines.map((l) => l.amountVnd)).toEqual([240_000, 332_800, 200_000, 50_000]);
    expect([p.grossVnd, p.deductionVnd, p.netVnd]).toEqual([772_800, 50_000, 722_800]);
    expect(p.minutes).toEqual(M(480, 480));
    expect(p.rateSnapshot.map((r) => r.rateId)).toEqual(["pr-1", "pr-2"]);
    expect(p.lines[3]!.description).toBe("Khấu trừ đồng phục – Áo mưa");
  });
  it("thiếu đơn giá thì dừng, không tính 0 đồng", () => {
    expect(() => calcPayslip({ employee: { id: "e-09", code: "NV0009", jobTitle: "Kế toán" }, rates, expression: DEFAULT_FORMULA, records: [{ workDate: "2026-12-10", minutes: M(60) }], adjustments: [] }))
      .toThrow("chưa có đơn giá");
  });
  it("số tiền điều chỉnh phải là số nguyên không âm", () => {
    expect(() => calcPayslip({ employee: emp, rates, expression: DEFAULT_FORMULA, records: [], adjustments: [{ componentCode: "X", componentName: "Thưởng", kind: "allowance", amountVnd: -1, note: "" }] }))
      .toThrow("số nguyên không âm");
  });
  it("kỳ lương theo tháng", () => {
    expect(monthPeriod("2026-12")).toEqual({ code: "2026-12", startDate: "2026-12-01", endDate: "2026-12-31", cutoffDate: "2027-01-03" });
    expect(monthPeriod("2027-02").endDate).toBe("2027-02-28");
    expect(() => monthPeriod("2026-13")).toThrow("yyyy-MM");
  });
});
```

**Modify** `tests/unit/permissions-dot2.test.ts`:

```diff
--- a/apps/web/tests/unit/permissions-dot2.test.ts
+++ b/apps/web/tests/unit/permissions-dot2.test.ts
@@ -4,6 +4,8 @@ import { visibleNav } from "@/components/shell/nav-config";
 import type { RoleCode } from "@/lib/domain/types";
 
 const has = (role: RoleCode, perm: Permission) => can({ role }, perm);
+/** Quyền Đợt 3 cố ý thêm vào các vai trò; phần Đợt 2 giữ nguyên */
+const dot2 = (r: RoleCode) => ROLE_PERMISSIONS[r].filter((p) => !/^(shift|attendance|payroll|payslip|contract|audit)\./.test(p));
 const hrefs = (role: RoleCode) => visibleNav({ role }).flatMap((g) => g.items.map((i) => i.href));
 
 describe("quyền Đợt 2 (Q27, Q34)", () => {
@@ -16,8 +18,8 @@ describe("quyền Đợt 2 (Q27, Q34)", () => {
     expect(only("action.manage")).toEqual(["admin", "branch_manager"]);
   });
   it("bảo vệ chỉ thêm quyền học; kế toán không đổi", () => {
-    expect(ROLE_PERMISSIONS.guard).toEqual(["patrol.submit", "training.learn"]);
-    expect(ROLE_PERMISSIONS.accountant).toEqual(["dashboard.read", "employee.read", "employee.read_sensitive"]);
+    expect(dot2("guard")).toEqual(["patrol.submit", "training.learn"]);
+    expect(dot2("accountant")).toEqual(["dashboard.read", "employee.read", "employee.read_sensitive"]);
   });
   it("menu theo vai trò", () => {
     expect(hrefs("site_commander")).toEqual(expect.arrayContaining(["/su-co", "/bao-cao-tuan", "/khach-hang"]));
```

**Create** `tests/unit/permissions-dot3.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { can, ROLE_PERMISSIONS, type Permission } from "@/lib/domain/permissions";
import type { RoleCode } from "@/lib/domain/types";

const DOT3: Permission[] = [
  "shift.read", "shift.manage", "shift.approve", "shift.self",
  "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "attendance.approve_pay",
  "payroll.read", "payroll.manage", "payslip.self",
  "contract.read", "contract.service.read", "contract.service.manage", "contract.labor.read", "contract.labor.manage", "contract.template.manage",
  "audit.read",
];
const EXPECT: Record<RoleCode, Permission[]> = {
  admin: DOT3,
  branch_manager: ["shift.read", "shift.manage", "shift.approve", "attendance.read", "attendance.record", "attendance.approve_time", "contract.read", "contract.service.read", "contract.service.manage"],
  hr: ["shift.read", "attendance.read", "contract.read", "contract.labor.read", "contract.labor.manage", "contract.template.manage"],
  accountant: ["attendance.read", "attendance.approve_pay", "payroll.read", "payroll.manage", "contract.read", "contract.service.read"],
  site_commander: ["shift.read", "shift.approve", "shift.self", "attendance.read", "attendance.self", "attendance.record", "attendance.approve_time", "payslip.self"],
  guard: ["shift.self", "attendance.self", "payslip.self"],
};

describe("quyền Đợt 3 (spec Đợt 3 mục 4)", () => {
  it("mỗi vai trò có đúng tập quyền Đợt 3", () => {
    for (const role of Object.keys(EXPECT) as RoleCode[]) {
      expect(ROLE_PERMISSIONS[role].filter((p) => DOT3.includes(p)).sort()).toEqual([...EXPECT[role]].sort());
    }
  });
  it("NFR-1: chỉ nhân sự và quản trị xem hợp đồng lao động; chỉ kế toán và quản trị xem lương", () => {
    const roles = Object.keys(EXPECT) as RoleCode[];
    expect(roles.filter((r) => can({ role: r }, "contract.labor.read")).sort()).toEqual(["admin", "hr"]);
    expect(roles.filter((r) => can({ role: r }, "payroll.read")).sort()).toEqual(["accountant", "admin"]);
  });
  it("audit log chỉ quản trị", () => {
    expect((Object.keys(EXPECT) as RoleCode[]).filter((r) => can({ role: r }, "audit.read"))).toEqual(["admin"]);
  });
});
```

**Create** `tests/unit/seed-dot3.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { splitMinutes } from "@/lib/domain/attendance";
import { contractPhase } from "@/lib/domain/contract";
import { canPublish, rosterIssues } from "@/lib/domain/shift";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { payrollInputHash } from "@/lib/mock/payroll-input";
import { rosterCheckInput } from "@/lib/mock/roster-check";
import { calcPayslips, seedDot3 } from "@/lib/mock/seed-dot3";
import { createSeedData } from "@/lib/mock/seed";
import type { Db } from "@/lib/mock/store";

const now = new Date(DEMO_NOW);
const today = toVnDate(now);
const w1 = addDays(weekStartOf(today), 7);
let db: Db;
beforeEach(() => { db = createSeedData({ now }); });

describe("seed Đợt 3", () => {
  it("lịch: 8 tuần × 5 mục tiêu; chỉ lịch S01 tuần sau là nháp", () => {
    expect(db.rosters).toHaveLength(40);
    expect(db.rosters.filter((r) => r.status === "draft").map((r) => [r.siteId, r.weekStart])).toEqual([[IDS.sites.s1, w1]]);
  });

  it("(P3) lịch nháp S01 có lỗi nghỉ giữa ca và cảnh báo thiếu người; bỏ ca gây lỗi thì công bố được", () => {
    const issues = rosterIssues(rosterCheckInput(db, IDS.sites.s1, w1));
    expect(issues.filter((i) => i.severity === "error").map((i) => i.code)).toEqual(["rest"]);
    expect(issues.some((i) => i.code === "understaffed" && i.date === addDays(w1, 6))).toBe(true);
    const bad = issues.find((i) => i.code === "rest")!;
    const tue = bad.shiftIds.map((id) => db.shiftAssignments.find((a) => a.id === id)!).find((a) => a.shiftDate === addDays(w1, 1))!;
    expect(canPublish(rosterIssues(rosterCheckInput(db, IDS.sites.s1, w1, { removeIds: [tue.id] })))).toBe(true);
  });

  it("mọi lịch đã công bố không có lỗi; cảnh báo duy nhất là ngày có ca vắng chưa thay", () => {
    const absent = db.shiftAssignments.find((a) => a.status === "absent")!;
    for (const r of db.rosters.filter((x) => x.status === "published")) {
      const issues = rosterIssues(rosterCheckInput(db, r.siteId, r.weekStart));
      const expected = r.id === absent.rosterId ? [{ code: "understaffed", date: absent.shiftDate }] : [];
      expect(issues.map((i) => ({ code: i.code, date: i.date })), `${r.siteId} ${r.weekStart}`).toEqual(expected);
    }
  });

  it("(P5, P7) đơn nhường ca hợp lệ nếu được duyệt; ca thay không làm phát sinh lỗi", () => {
    for (const s of db.swapRequests) {
      const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
      const moved = { ...a, id: "thu", employeeId: s.toEmployeeId };
      const issues = rosterIssues(rosterCheckInput(db, a.siteId, weekStartOf(a.shiftDate), { removeIds: [a.id], add: [{ id: "thu", employeeId: moved.employeeId, siteId: a.siteId, shiftDate: a.shiftDate, templateId: a.shiftTemplateId, start: new Date(a.plannedStart), end: new Date(a.plannedEnd), breakMinutes: 0 }] }));
      expect(canPublish(issues), s.id).toBe(true);
    }
    expect(db.swapRequests.map((s) => s.status)).toEqual(["pending", "accepted"]);
    expect(db.swapRequests[0]!.toEmployeeId).toBe(db.users.find((u) => u.id === IDS.users.guardS4)!.employeeId);
  });

  it("(P6, P8) một ca vắng đã thay, một ca vắng quá 24 giờ chưa thay", () => {
    const replaced = db.shiftAssignments.filter((a) => a.status === "replaced");
    expect(replaced).toHaveLength(1);
    expect(db.shiftAssignments.find((a) => a.replacesAssignmentId === replaced[0]!.id)?.source).toBe("replacement");
    const absent = db.shiftAssignments.filter((a) => a.status === "absent");
    expect(absent).toHaveLength(1);
    expect(now.getTime() - Date.parse(absent[0]!.absentAt!)).toBe(30 * 3_600_000);
  });

  it("(C1) phút công khớp splitMinutes; có đủ trạng thái; một bản chấm hộ; baove.s01 đang trong ca", () => {
    const holidays = new Set(db.holidays.map((h) => h.date));
    for (const r of db.attendance.filter((x) => x.checkOutAt)) {
      const a = db.shiftAssignments.find((x) => x.id === r.shiftAssignmentId)!;
      const s = splitMinutes({ checkIn: new Date(r.checkInAt), checkOut: new Date(r.checkOutAt!), plannedStart: new Date(a.plannedStart), plannedEnd: new Date(a.plannedEnd), breakMinutes: a.breakMinutes, holidays });
      expect(r.minutes).toEqual(s.minutes);
    }
    const statuses = new Set(db.attendance.map((r) => r.status));
    for (const s of ["open", "pending", "time_approved", "pay_approved"] as const) expect(statuses.has(s), s).toBe(true);
    expect(db.attendance.filter((r) => r.method === "commander")).toHaveLength(1);
    const guard = db.users.find((u) => u.id === IDS.users.guardS1)!.employeeId;
    expect(db.attendance.filter((r) => r.status === "open").map((r) => r.employeeId)).toContain(guard);
  });

  it("(L8) kỳ trước đã khóa, kỳ này mở; phiếu và dấu vân tay khớp khi tính lại", () => {
    const [prev, cur] = db.payrollPeriods;
    expect(prev!.status).toBe("locked");
    expect(cur!.status).toBe("open");
    expect(prev!.inputHash).toBe(payrollInputHash(db, prev!));
    expect(calcPayslips(db, prev!.id, prev!.calculatedAt!)).toEqual(db.payslips);
    expect(db.payslips.length).toBeGreaterThan(20);
  });

  it("(H3, Q24) đúng một HĐ lao động và một HĐ dịch vụ sắp hết hạn; không HĐ nào đã hết hạn", () => {
    const labor = db.laborContracts.filter((c) => c.status === "active").map((c) => contractPhase({ ...c, status: "active" }, today));
    expect(labor.filter((p) => p === "expiring")).toHaveLength(1);
    expect(labor).not.toContain("expired");
    const service = db.serviceContracts.map((c) => contractPhase(c, today));
    expect(service.filter((p) => p === "expiring")).toHaveLength(1);
    expect(service).toContain("draft");
  });

  it("văn bản sinh từ mẫu không còn chỗ trống; tạo hai lần cho kết quả giống hệt", () => {
    for (const d of db.contractDocuments.filter((x) => x.source === "generated")) expect(d.contentMarkdown).not.toContain("{{");
    const again = createSeedData({ now });
    const pick = (x: Db) => JSON.stringify([x.rosters, x.shiftAssignments, x.attendance, x.payslips, x.serviceContracts, x.contractDocuments, x.laborContracts]);
    expect(pick(again)).toBe(pick(db));
    expect(typeof seedDot3).toBe("function");
  });
});
```

**Create** `tests/unit/session-lock.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { signIn, userForSession } from "@/lib/data/auth";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("khóa tài khoản, audit đăng nhập (H-3, H-4)", () => {
  it("tài khoản khóa không qua phiên, kể cả cookie còn hạn", () => {
    const db = getDb();
    expect(userForSession(db, IDS.users.guardS4)?.id).toBe(IDS.users.guardS4);
    db.users.find((u) => u.id === IDS.users.guardS4)!.status = "locked";
    expect(userForSession(db, IDS.users.guardS4)).toBeNull();
    expect(userForSession(db, undefined)).toBeNull();
  });
  it("đăng nhập ghi giờ và một audit auth.login; tài khoản khóa bị chặn, không ghi audit", () => {
    const db = getDb();
    const before = db.audit.length;
    const res = signIn(db, IDS.users.accountant, new Date(DEMO_NOW));
    expect(res.ok).toBe(true);
    expect(db.users.find((u) => u.id === IDS.users.accountant)!.lastLoginAt).toBe("2026-12-10T21:30:00+07:00");
    expect(db.audit.slice(before)).toMatchObject([{ action: "auth.login", entityType: "user", entityId: IDS.users.accountant, userId: IDS.users.accountant }]);
    db.users.find((u) => u.id === IDS.users.hr)!.status = "locked";
    expect(signIn(db, IDS.users.hr, new Date(DEMO_NOW))).toEqual({ ok: false, error: "locked" });
    expect(signIn(db, "khong-co", new Date(DEMO_NOW))).toEqual({ ok: false, error: "missing" });
    expect(db.audit.length).toBe(before + 1);
  });
});
```

**Create** `tests/unit/shift.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { canPublish, rankReplacements, replacementOverdue, rosterIssues, shiftWindow, type PlannedShift, type RosterCheckInput } from "@/lib/domain/shift";
import { addDays } from "@/lib/domain/time";

const W = "2026-12-14"; // thứ Hai
const CA = { "ca-s": { startTime: "06:00", endTime: "14:00", isOvernight: false }, "ca-c": { startTime: "14:00", endTime: "22:00", isOvernight: false }, "ca-d": { startTime: "22:00", endTime: "06:00", isOvernight: true }, "ca-12": { startTime: "18:00", endTime: "06:00", isOvernight: true } } as const;
let n = 0;
const sh = (emp: string, date: string, tpl: keyof typeof CA, siteId = "s-01"): PlannedShift => ({ id: `x${++n}`, employeeId: emp, siteId, shiftDate: date, templateId: tpl, breakMinutes: 0, ...shiftWindow(CA[tpl], date) });
const base = (shifts: PlannedShift[], over: Partial<RosterCheckInput> = {}): RosterCheckInput => ({
  weekStart: W, siteId: "s-01", shifts, requirements: [], leaves: [],
  certExpiry: new Map([["e-1", "2029-01-01"], ["e-2", "2029-01-01"], ["e-3", "2026-12-15"]]), members: new Set(["e-1", "e-2", "e-3"]), names: new Map([["e-1", "An"], ["e-2", "Bình"], ["e-3", "Cường"]]), ...over,
});
const codes = (i: RosterCheckInput) => rosterIssues(i).map((x) => x.code).sort();

describe("ca qua đêm", () => {
  it("giờ kết thúc sang ngày hôm sau", () => {
    const w = shiftWindow(CA["ca-d"], W);
    expect(w.start.toISOString()).toBe("2026-12-14T15:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-12-14T23:00:00.000Z");
  });
});

describe("kiểm lịch trực (Q-P3)", () => {
  it("lịch hợp lệ: 5 ca sáng, nghỉ cuối tuần", () => {
    expect(codes(base([0, 1, 2, 3, 4].map((d) => sh("e-1", addDays(W, d), "ca-s"))))).toEqual([]);
  });
  it("trùng giờ ở hai mục tiêu là lỗi", () => {
    const i = base([sh("e-1", W, "ca-s"), sh("e-1", W, "ca-s", "s-02")]);
    expect(codes(i)).toEqual(["overlap"]);
    expect(canPublish(rosterIssues(i))).toBe(false);
  });
  it("nghỉ dưới 12 giờ giữa hai ca là lỗi", () => {
    expect(codes(base([sh("e-1", W, "ca-c"), sh("e-1", addDays(W, 1), "ca-s")]))).toEqual(["rest"]);
  });
  it("làm cả 7 ngày thì không có 24 giờ nghỉ liền", () => {
    expect(codes(base([0, 1, 2, 3, 4, 5, 6].map((d) => sh("e-1", addDays(W, d), "ca-s"))))).toEqual(["week_hours", "weekly_rest"]);
  });
  it("ca 12 tiếng 5 đêm: vượt 48 giờ chỉ là cảnh báo", () => {
    const i = base([0, 1, 2, 3, 4].map((d) => sh("e-2", addDays(W, d), "ca-12")));
    expect(codes(i)).toEqual(["week_hours"]);
    expect(canPublish(rosterIssues(i))).toBe(true);
  });
  it("chứng chỉ hết hạn, đơn nghỉ đã duyệt, chưa điều động", () => {
    const i = base([sh("e-3", addDays(W, 2), "ca-s"), sh("e-2", W, "ca-s")], {
      leaves: [{ employeeId: "e-2", fromDate: W, toDate: W }], members: new Set(["e-3"]),
    });
    expect(codes(i)).toEqual(["cert", "leave", "not_member"]);
  });
  it("thiếu quân số theo định biên là cảnh báo", () => {
    const i = base([sh("e-1", W, "ca-s")], { requirements: [{ templateId: "ca-s", daysOfWeek: [1], headcount: 2 }] });
    expect(rosterIssues(i)).toMatchObject([{ code: "understaffed", severity: "warning", date: W, message: "Thiếu 1 người." }]);
  });
});

describe("người thay thế", () => {
  it("bỏ người bị chặn; ưu tiên cùng mục tiêu, ít giờ", () => {
    const r = rankReplacements([
      { employeeId: "a", fullName: "An", member: false, weekMinutes: 0, blocking: [] },
      { employeeId: "b", fullName: "Bình", member: true, weekMinutes: 2400, blocking: [] },
      { employeeId: "c", fullName: "Cường", member: true, weekMinutes: 960, blocking: [] },
      { employeeId: "d", fullName: "Dũng", member: true, weekMinutes: 0, blocking: ["rest"] },
    ]);
    expect(r.map((x) => x.employeeId)).toEqual(["c", "b", "a"]);
  });
  it("quá 24 giờ chưa có người thay là trễ cam kết", () => {
    const vang = new Date("2026-12-14T08:00:00+07:00");
    expect(replacementOverdue(vang, null, new Date("2026-12-15T07:59:00+07:00"))).toBe(false);
    expect(replacementOverdue(vang, null, new Date("2026-12-15T08:01:00+07:00"))).toBe(true);
    expect(replacementOverdue(vang, new Date("2026-12-14T20:00:00+07:00"), new Date("2026-12-20T00:00:00+07:00"))).toBe(false);
  });
});
```

---

### Task 2: Phân ca web

**Model gợi ý:** Opus. **Cổng e2e:** 3152. **Worktree:** `.superpowers/wt/d3-2`. Song song với Task 3–7.

**Files:**
- Modify (thay thân): `src/lib/data/{rosters,shift-requests}.ts`
- Create: `src/components/shift/{roster-grid.tsx,roster-issues.tsx,assignment-sheet.tsx,replacement-sheet.tsx,shift-status.ts}`, `src/app/(admin)/phan-ca/{page.tsx,actions.ts,[siteId]/[weekStart]/page.tsx,don/page.tsx}`
- Test: `tests/unit/{rosters-data,shift-requests-data}.test.ts`, `tests/component/roster-grid.test.tsx`, `tests/e2e/roster.spec.ts`

**Interfaces:**
- Consumes (Task 1): kiểu Đợt 3, `rosterIssues`, `canPublish`, `rankReplacements`, `replacementOverdue`, `shiftWindow`, `REPLACEMENT_SLA_H`, schema `shiftAssignmentSchema`, `staffingSchema`, `decisionSchema`.
- Produces:
  - `rosters.ts`: `listRosterWeeks(ctx, weekStart): RosterWeekRow[]` (mục tiêu trong phạm vi × trạng thái, số lỗi/cảnh báo), `getRosterWeek(ctx, siteId, weekStart): RosterWeekDetail` (lịch, ca, `issues`, định biên, người có thể xếp), `ensureDraftRoster(ctx, siteId, weekStart): Roster`, `saveAssignment(ctx, input): ActionResult<ShiftAssignment>`, `removeAssignment(ctx, id)`, `copyPreviousWeek(ctx, siteId, weekStart): ActionResult<{ copied: number; skipped: number }>`, `publishRoster(ctx, rosterId, { acceptWarnings: boolean })`, `markAbsent(ctx, assignmentId, note)`, `replacementCandidates(ctx, assignmentId): ReplacementCandidate[]`, `assignReplacement(ctx, assignmentId, employeeId)`, `saveStaffing(ctx, siteId, input)`, `openAbsences(ctx): { assignment: ShiftAssignment; overdue: boolean }[]` (Tổng quan dùng sau), `checkFor(db, siteId, weekStart, extra?): RosterIssue[]` (dùng chung cho đổi ca).
  - `shift-requests.ts`: `listLeaveRequests(ctx, filter)`, `listSwapRequests(ctx, filter)`, `requestLeave(ctx, input)`, `cancelLeave(ctx, id)`, `decideLeave(ctx, id, decision)`, `requestSwap(ctx, input)`, `respondSwap(ctx, id, accept: boolean)`, `decideSwap(ctx, id, decision)`, `myShifts(ctx, weekStart): ShiftAssignment[]` (app dùng).
- Quyền: đọc `shift.read`; ghi lịch `shift.manage`; quyết định đơn `shift.approve`; hàm "my…/request…/respond…" `shift.self` và chỉ trên dữ liệu của `ctx.user.employeeId`.

- [x] **Step 1: Test data trượt** — `tests/unit/rosters-data.test.ts`, `shift-requests-data.test.ts`, mỗi ca một `it`, dùng `resetDb({ now: DEMO_NOW })` và `ctxFor`:
  1. (P1) `listRosterWeeks` của quản lý HN chỉ có mục tiêu HN; bảo vệ gọi → `ForbiddenError`.
  2. (P2) `saveAssignment` vào lịch đã công bố → lỗi "Lịch đã công bố. Đánh vắng và chọn người thay."
  3. (P3) lịch nháp S01 tuần sau: `publishRoster` bị chặn bởi lỗi `rest`; sửa ca → còn cảnh báo, `acceptWarnings: false` bị chặn, `true` thì công bố; audit `roster.publish`.
  4. (P3) xếp một bảo vệ S01 vào S02 cùng giờ ca đã có → lỗi `overlap` hiện ở **cả hai** lịch.
  5. (P4) `copyPreviousWeek` vào tuần trống chép đủ ca, `source = copied`; tuần đã có ca → lỗi; người đã nghỉ việc bị bỏ (`skipped`).
  6. (P6) `requestLeave` ngày quá khứ → lỗi schema; `decideLeave` duyệt → mọi ca đã công bố trong khoảng thành `absent` với `absentAt = now`; từ chối không ghi chú → lỗi.
  7. (P5) `requestSwap` ca còn < 12 giờ → lỗi; B `respondSwap(true)` → `accepted`; `decideSwap` duyệt khi B có ca trùng → lỗi kèm thông điệp của `rosterIssues`; duyệt hợp lệ → ca đổi `employeeId`, `source = swap`.
  8. (P7) `replacementCandidates` không chứa người có lỗi, người cùng mục tiêu đứng trước; `assignReplacement` → ca cũ `replaced`, ca mới `replacement`, `replacesAssignmentId` đúng; audit 1 bản.
  9. (P8) `openAbsences` có ca S03 seed với `overdue = true`.
  10. Chỉ huy S01 duyệt đơn nghỉ của người S04 → `ForbiddenError`.
- [x] **Step 2: Cài đặt `rosters.ts`, `shift-requests.ts`** cho test qua. `checkFor` dựng `RosterCheckInput` từ kho: ca cùng tuần của **mọi mục tiêu** của những người có mặt trong lịch (để bắt trùng chéo mục tiêu), ca tuần trước/sau 1 ngày (để bắt nghỉ < 12 giờ qua ranh tuần), đơn nghỉ `approved`, hạn chứng chỉ NVBV từ `qualifications`, thành viên từ `assignments` đang hiệu lực.
- [x] **Step 3: Component `RosterGrid`** (spec tổng mục 5): hàng nhân viên, cột 7 ngày (nhãn "T2 14/12"), ô có chip ca (mã + giờ), ô lỗi viền `border-destructive` + icon, hàng "Ca trống" từ định biên. Bấm ô trống (nháp) → `assignment-sheet`; bấm chip → sheet chi tiết. Dạng danh sách dùng `DataTable`. Test component: vẽ đúng số chip, ô lỗi có `aria-describedby` trỏ tới dòng lỗi, bàn phím đi được giữa ô.
- [x] **Step 4: Trang** `/phan-ca` (bảng mục tiêu × trạng thái, chọn tuần bằng nuqs `?tuan=`), `/phan-ca/[siteId]/[weekStart]` (bố cục spec Đợt 3 mục 5.2; nút chính "Công bố lịch" khi nháp, `ConfirmDialog` liệt kê cảnh báo; "Sao chép tuần trước" outline khi trống), `/phan-ca/don` (hai tab). Action trong `phan-ca/actions.ts` bọc `withCtx`, `revalidatePath` đúng route.
- [x] **Step 5: E2E** `tests/e2e/roster.spec.ts`: kịch bản "Phân ca" và "Đơn nghỉ → thay người" của spec Đợt 3 mục 10.2 (phần web; phần bảo vệ thấy trên app để Task 8). Kiểm kết quả trên màn khác: Phân ca tổng hiện "Đã công bố" và số ca vắng chưa thay giảm 1.
- [x] **Step 6: Gate (3152), commit** `feat(dot-3): phân ca web`.

#### Đã dựng: chệch khỏi plan

- `daysOfWeek` của định biên dùng 0–6 (0 = Chủ nhật), giống lịch tuần tra Đợt 1, thay cho 1–7.

#### Code đầy đủ Task 2

Commit `0bb9e35` trên nhánh `feat/dot-3`. 18 file mới, 0 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Create** `src/app/(admin)/phan-ca/[siteId]/[weekStart]/page.tsx`:

```tsx
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { RosterIssues } from "@/components/shift/roster-issues";
import { DOW_OPTIONS, ROSTER_STATUS_META, weekRangeLabel } from "@/components/shift/shift-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getRosterWeek } from "@/lib/data/rosters";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { addDays, toIsoVn } from "@/lib/domain/time";
import { CopyWeekButton, PublishButton, RosterEditor, StaffingDialog } from "./roster-editor";

export const metadata = { title: "Lịch trực tuần" };

const daysText = (days: number[]) => (days.length === 7 ? "Mọi ngày" : DOW_OPTIONS.filter((d) => days.includes(d.value)).map((d) => d.label).join(", "));

export default async function RosterWeekPage({ params }: { params: Promise<{ siteId: string; weekStart: string }> }) {
  const { siteId, weekStart } = await params;
  const ctx = await getCtx("shift.read");
  const d = guardPage(() => getRosterWeek(ctx, decodeURIComponent(siteId), decodeURIComponent(weekStart)));
  const errors = d.issues.filter((i) => i.severity === "error").length;
  const warnings = d.issues.filter((i) => i.severity === "warning").map((i) => i.message);
  const canPublish = d.editable && d.roster !== null && d.assignments.length > 0;
  const canCopy = d.editable && d.assignments.length === 0 && d.previousWeekShifts > 0;
  const weekHref = (n: number) => `/phan-ca/${d.siteId}/${addDays(d.weekStart, 7 * n)}`;
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href={`/phan-ca?tuan=${d.weekStart}`} className="text-accent-foreground hover:underline">Phân ca</Link><span className="text-muted-foreground"> / {d.siteName}</span></nav>
      <PageHeader title={`Lịch trực ${d.siteName}`} description={`Tuần ${weekRangeLabel(d.weekStart)}`}
        actions={<>
          <Button asChild variant="ghost" size="icon" aria-label="Tuần trước"><Link href={weekHref(-1)}><ChevronLeft aria-hidden className="size-4" /></Link></Button>
          <Button asChild variant="ghost" size="icon" aria-label="Tuần sau"><Link href={weekHref(1)}><ChevronRight aria-hidden className="size-4" /></Link></Button>
          {canCopy && <CopyWeekButton siteId={d.siteId} weekStart={d.weekStart} count={d.previousWeekShifts} />}
          {canPublish && <PublishButton rosterId={d.roster!.id} errors={errors} warnings={warnings} />}
        </>} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <StatusChip {...ROSTER_STATUS_META[d.status]} size="lg" />
        {d.roster?.publishedAt && <span className="text-muted-foreground">Công bố lúc {formatDateTime(d.roster.publishedAt)}</span>}
        <span className="text-muted-foreground">{d.assignments.filter((a) => a.status !== "replaced").length} ca · {errors} lỗi · {warnings.length} cảnh báo</span>
      </div>
      <SectionCard id="lich" title="Lịch" description={d.editable ? "Bấm ô trống để xếp ca, bấm ca để xem hoặc bỏ. Dùng phím mũi tên để đi giữa các ô." : d.status === "published" ? "Lịch đã công bố. Bấm ca để đánh vắng và chọn người thay." : undefined}>
        <RosterEditor detail={d} now={toIsoVn(ctx.now)} />
      </SectionCard>
      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard id="loi" title="Lỗi và cảnh báo" description="Lỗi phải sửa trước khi công bố. Cảnh báo cần xác nhận khi công bố.">
          <RosterIssues issues={d.issues} />
        </SectionCard>
        <SectionCard id="dinh-bien" title="Định biên" action={d.can.manage ? <StaffingDialog siteId={d.siteId} templates={d.templates} today={d.today} /> : undefined}>
          <SimpleTable caption="Định biên của mục tiêu" columns={["Ca", "Ngày", "Số người", "Hiệu lực"]} empty="Chưa có định biên. Lịch sẽ không báo thiếu người."
            rows={d.staffing.map((s) => ({ key: s.id, cells: [`${s.templateCode} · ${s.templateName}`, daysText(s.daysOfWeek), String(s.headcount), `${formatDate(s.effectiveFrom)}${s.effectiveTo ? ` – ${formatDate(s.effectiveTo)}` : " trở đi"}`] }))} />
        </SectionCard>
      </div>
    </>
  );
}
```

**Create** `src/app/(admin)/phan-ca/[siteId]/[weekStart]/roster-editor.tsx`:

```tsx
"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Copy, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Field } from "@/components/patterns/field";
import { selectClass } from "@/components/patterns/schema-form";
import { DateInput } from "@/components/ui/date-input";
import { Input } from "@/components/ui/input";
import { AssignmentSheet } from "@/components/shift/assignment-sheet";
import { ShiftDetailSheet, type ShiftActions } from "@/components/shift/replacement-sheet";
import { RosterGrid } from "@/components/shift/roster-grid";
import { DOW_OPTIONS } from "@/components/shift/shift-status";
import type { AssignmentView, RosterWeekDetail } from "@/lib/data/rosters";
import {
  assignReplacementAction, copyPreviousWeekAction, markAbsentAction, publishRosterAction, removeAssignmentAction, replacementCandidatesAction, saveAssignmentAction, saveStaffingAction,
} from "../../actions";

const SHIFT_ACTIONS: ShiftActions = { remove: removeAssignmentAction, markAbsent: markAbsentAction, candidates: replacementCandidatesAction, assign: assignReplacementAction };

export function RosterEditor({ detail, now }: { detail: RosterWeekDetail; now: string }) {
  const [add, setAdd] = useState<{ employeeId: string; shiftDate: string } | null>(null);
  const [openShift, setOpenShift] = useState<AssignmentView | null>(null);
  const draft = detail.status !== "published";
  return (
    <>
      <RosterGrid days={detail.days} rows={detail.rows} gaps={detail.gaps} issues={detail.issues} editable={detail.editable} today={detail.today}
        onAdd={(employeeId, shiftDate) => setAdd({ employeeId, shiftDate })} onOpen={setOpenShift} />
      <AssignmentSheet open={add !== null} onOpenChange={(o) => { if (!o) setAdd(null); }} defaults={add ?? { employeeId: "", shiftDate: "" }}
        people={detail.people} templates={detail.templates} action={(v) => saveAssignmentAction(detail.siteId, v)} />
      <ShiftDetailSheet shift={openShift} open={openShift !== null} onOpenChange={(o) => { if (!o) setOpenShift(null); }} draft={draft} canEdit={detail.editable}
        canHandleAbsence={detail.can.manage || detail.can.approve} now={now} actions={SHIFT_ACTIONS} />
    </>
  );
}

export function PublishButton({ rosterId, errors, warnings }: { rosterId: string; errors: number; warnings: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const publish = () => start(async () => {
    const res = await publishRosterAction(rosterId, true);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success("Đã công bố lịch. Bảo vệ thấy ca trên app."); router.refresh();
  });
  if (errors > 0) return <Button disabled title="Sửa hết lỗi để công bố"><CalendarCheck aria-hidden className="size-4" />Công bố lịch ({errors} lỗi)</Button>;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button disabled={pending}><CalendarCheck aria-hidden className="size-4" />Công bố lịch</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Công bố lịch tuần này?</AlertDialogTitle>
          <AlertDialogDescription>{warnings.length === 0 ? "Bảo vệ sẽ thấy ca trên app. Sau khi công bố, đổi người phải qua đánh vắng hoặc nhường ca." : `Lịch còn ${warnings.length} cảnh báo. Vẫn công bố được; bảo vệ sẽ thấy ca trên app.`}</AlertDialogDescription>
        </AlertDialogHeader>
        {warnings.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{warnings.map((w, n) => <li key={n}>{w}</li>)}</ul>}
        <AlertDialogFooter><AlertDialogCancel>Hủy</AlertDialogCancel><AlertDialogAction onClick={publish}>Công bố</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function CopyWeekButton({ siteId, weekStart, count }: { siteId: string; weekStart: string; count: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" disabled={pending} onClick={() => start(async () => {
      const res = await copyPreviousWeekAction(siteId, weekStart);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(`Đã chép ${res.data.copied} ca${res.data.skipped ? `, bỏ ${res.data.skipped} ca của người đã nghỉ việc` : ""}`); router.refresh();
    })}><Copy aria-hidden className="size-4" />Sao chép tuần trước ({count} ca)</Button>
  );
}

export function StaffingDialog({ siteId, templates, today }: { siteId: string; templates: { id: string; code: string; startTime: string; endTime: string }[]; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ shiftTemplateId: templates[0]?.id ?? "", daysOfWeek: [0, 1, 2, 3, 4, 5, 6], headcount: "1", effectiveFrom: today, effectiveTo: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toggle = (d: number) => setV((x) => ({ ...x, daysOfWeek: x.daysOfWeek.includes(d) ? x.daysOfWeek.filter((y) => y !== d) : [...x.daysOfWeek, d] }));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Plus aria-hidden className="size-4" />Thêm định biên</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Thêm định biên</DialogTitle><DialogDescription>Số người cần cho một ca vào các ngày trong tuần. Lịch báo thiếu người theo định biên này.</DialogDescription></DialogHeader>
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); start(async () => {
          const res = await saveStaffingAction(siteId, { ...v, effectiveTo: v.effectiveTo });
          if (!res.ok) { setErrors(res.fieldErrors ?? { _: res.error }); return; }
          toast.success("Đã thêm định biên"); setOpen(false); router.refresh();
        }); }}>
          <Field label="Ca" htmlFor="dinh-bien-ca" required error={errors.shiftTemplateId}>
            <select id="dinh-bien-ca" className={selectClass} value={v.shiftTemplateId} onChange={(e) => setV({ ...v, shiftTemplateId: e.target.value })}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.code} · {t.startTime}–{t.endTime}</option>)}
            </select>
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Ngày trong tuần</legend>
            <div className="flex flex-wrap gap-2">
              {DOW_OPTIONS.map((d) => (
                <label key={d.value} className="flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                  <input type="checkbox" checked={v.daysOfWeek.includes(d.value)} onChange={() => toggle(d.value)} />{d.label}
                </label>
              ))}
            </div>
            {errors.daysOfWeek && <p role="alert" className="text-[13px] text-destructive">{errors.daysOfWeek}</p>}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Số người" htmlFor="dinh-bien-so" required error={errors.headcount}><Input id="dinh-bien-so" inputMode="numeric" value={v.headcount} onChange={(e) => setV({ ...v, headcount: e.target.value })} /></Field>
            <Field label="Từ ngày" htmlFor="dinh-bien-tu" required error={errors.effectiveFrom}><DateInput id="dinh-bien-tu" value={v.effectiveFrom} onChange={(iso) => setV({ ...v, effectiveFrom: iso ?? "" })} /></Field>
            <Field label="Đến ngày" htmlFor="dinh-bien-den" error={errors.effectiveTo}><DateInput id="dinh-bien-den" value={v.effectiveTo} onChange={(iso) => setV({ ...v, effectiveTo: iso ?? "" })} /></Field>
          </div>
          {errors._ && <p role="alert" className="text-sm text-destructive">{errors._}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Hủy</Button><Button type="submit" disabled={pending}>Thêm định biên</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

**Create** `src/app/(admin)/phan-ca/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { assignReplacement, copyPreviousWeek, markAbsent, publishRoster, removeAssignment, replacementCandidates, saveAssignment, saveStaffing } from "@/lib/data/rosters";
import { decideLeave, decideSwap } from "@/lib/data/shift-requests";
import type { ReplacementCandidate } from "@/lib/domain/shift";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });

export async function saveAssignmentAction(siteId: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => saveAssignment(ctx, siteId, values)));
}
export async function removeAssignmentAction(id: string) {
  return done(await withCtx((ctx) => removeAssignment(ctx, id)));
}
export async function copyPreviousWeekAction(siteId: string, weekStart: string) {
  return done(await withCtx((ctx) => copyPreviousWeek(ctx, siteId, weekStart)));
}
export async function publishRosterAction(rosterId: string, acceptWarnings: boolean) {
  return done(await withCtx((ctx) => publishRoster(ctx, rosterId, { acceptWarnings })));
}
export async function markAbsentAction(id: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => markAbsent(ctx, id, String(values.note ?? ""))));
}
export async function replacementCandidatesAction(id: string): Promise<ActionResult<ReplacementCandidate[]>> {
  return withCtx((ctx) => ok(replacementCandidates(ctx, id)));
}
export async function assignReplacementAction(id: string, employeeId: string) {
  return done(await withCtx((ctx) => assignReplacement(ctx, id, employeeId)));
}
export async function saveStaffingAction(siteId: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => saveStaffing(ctx, siteId, values)));
}
export async function decideLeaveAction(id: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => decideLeave(ctx, id, values)));
}
export async function decideSwapAction(id: string, values: Record<string, unknown>) {
  return done(await withCtx((ctx) => decideSwap(ctx, id, values)));
}
```

**Create** `src/app/(admin)/phan-ca/don/decision-buttons.tsx`:

```tsx
"use client";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { decideLeaveAction, decideSwapAction } from "../actions";

/** Duyệt / Từ chối một đơn nghỉ hoặc nhường ca. Từ chối phải ghi lý do. */
export function DecisionButtons({ kind, id, who }: { kind: "leave" | "swap"; id: string; who: string }) {
  const action = kind === "leave" ? decideLeaveAction : decideSwapAction;
  const what = kind === "leave" ? "đơn nghỉ" : "nhường ca";
  return (
    <div className="flex justify-end gap-2">
      <FormDialog title={`Từ chối ${what} của ${who}`} trigger={<Button size="sm" variant="outline" aria-label={`Từ chối ${what} của ${who}`}>Từ chối</Button>}>
        <SchemaForm schemaKey="decision" submitLabel="Từ chối" successMessage={`Đã từ chối ${what}`} defaults={{ decision: "reject", note: "" }} action={(v) => action(id, v)}
          fields={[{ name: "note", label: "Lý do từ chối", type: "textarea", required: true }]} />
      </FormDialog>
      <FormDialog title={`Duyệt ${what} của ${who}`} description={kind === "leave" ? "Mọi ca đã công bố trong những ngày nghỉ sẽ thành ca vắng, chờ chọn người thay." : "Ca chuyển sang người nhận sau khi kiểm giờ nghỉ và trùng ca."}
        trigger={<Button size="sm" aria-label={`Duyệt ${what} của ${who}`}>Duyệt</Button>}>
        <SchemaForm schemaKey="decision" submitLabel="Duyệt" successMessage={`Đã duyệt ${what}`} defaults={{ decision: "approve", note: "" }} action={(v) => action(id, v)}
          fields={[{ name: "note", label: "Ghi chú", type: "textarea" }]} />
      </FormDialog>
    </div>
  );
}
```

**Create** `src/app/(admin)/phan-ca/don/page.tsx`:

```tsx
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { dayLabel, REQUEST_STATUS_META, SWAP_STATUS_META } from "@/components/shift/shift-status";
import { getCtx } from "@/lib/data/context";
import { listLeaveRequests, listSwapRequests } from "@/lib/data/shift-requests";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { RequestStatus, SwapStatus } from "@/lib/domain/types";
import { DecisionButtons } from "./decision-buttons";

export const metadata = { title: "Đơn nghỉ và nhường ca" };

const wrap = (t: string) => <span className="block min-w-[14rem] whitespace-normal">{t}</span>;

export default async function ShiftRequestsPage({ searchParams }: { searchParams: Promise<{ tab?: string; tt?: string }> }) {
  const { tab, tt } = await searchParams;
  const ctx = await getCtx("shift.read");
  const leaves = listLeaveRequests(ctx, { status: "all" });
  const swaps = listSwapRequests(ctx, { status: "all" });
  const onSwap = tab === "nhuong-ca";
  const waitLeave = leaves.filter((l) => l.status === "pending").length;
  const waitSwap = swaps.filter((s) => s.status === "accepted").length;
  const status = tt ?? "cho";
  return (
    <>
      <PageHeader title="Đơn nghỉ và nhường ca" description="Bảo vệ gửi đơn trên app. Duyệt đơn nghỉ biến ca thành ca vắng để chọn người thay." />
      <LinkTabs label="Loại đơn" tabs={[
        { href: "/phan-ca/don", label: "Đơn nghỉ", active: !onSwap, count: waitLeave },
        { href: "/phan-ca/don?tab=nhuong-ca", label: "Nhường ca", active: onSwap, count: waitSwap },
      ]} />
      <UrlSelect param="tt" label="Trạng thái" value={status} options={[{ value: "cho", label: "Đang chờ" }, { value: "tat-ca", label: "Tất cả" }]} />
      {!onSwap ? (
        <SimpleTable caption="Đơn nghỉ" columns={["Nhân viên", "Loại", "Từ – đến", "Lý do", "Ca bị ảnh hưởng", "Trạng thái", ""]} empty="Không có đơn nghỉ nào."
          rows={leaves.filter((l) => status === "tat-ca" || l.status === "pending").map((l) => ({ key: l.id, cells: [
            <span key="n"><span className="block font-medium">{l.employeeName}</span><span className="text-xs text-muted-foreground">{l.employeeCode} · {l.siteNames}</span></span>,
            l.leaveTypeLabel, `${formatDate(l.startDate)} – ${formatDate(l.endDate)}`, wrap(l.reason), String(l.affectedShifts),
            <span key="s"><StatusChip {...REQUEST_STATUS_META[l.status as RequestStatus]} />{l.decisionNote && <span className="block text-xs text-muted-foreground">{l.decisionNote}</span>}</span>,
            l.canDecide ? <DecisionButtons key="d" kind="leave" id={l.id} who={l.employeeName} /> : <span key="d" className="text-xs text-muted-foreground">{l.decidedByName ?? ""}</span>,
          ] }))} />
      ) : (
        <SimpleTable caption="Nhường ca" columns={["Người nhường", "Người nhận", "Ca", "Lý do", "Gửi lúc", "Trạng thái", ""]} empty="Không có đơn nhường ca nào."
          rows={swaps.filter((s) => status === "tat-ca" || s.status === "pending" || s.status === "accepted").map((s) => ({ key: s.id, cells: [
            s.requesterName, s.toEmployeeName, <span key="c"><span className="block">{s.siteName}</span><span className="text-xs text-muted-foreground">{dayLabel(s.shiftDate)} · {s.shiftLabel}</span></span>,
            wrap(s.reason), formatDateTime(s.createdAt), <StatusChip key="s" {...SWAP_STATUS_META[s.status as SwapStatus]} />,
            s.canDecide ? <DecisionButtons key="d" kind="swap" id={s.id} who={s.requesterName} /> : null,
          ] }))} />
      )}
    </>
  );
}
```

**Create** `src/app/(admin)/phan-ca/page.tsx`:

```tsx
import Link from "next/link";
import { CalendarRange, Inbox } from "lucide-react";
import { EmptyState } from "@/components/patterns/empty-state";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { dayLabel, weekRangeLabel } from "@/components/shift/shift-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listRosterWeeks, openAbsences } from "@/lib/data/rosters";
import { listLeaveRequests, listSwapRequests } from "@/lib/data/shift-requests";
import { formatDateTime } from "@/lib/domain/format";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { RosterTable } from "./roster-table";

export const metadata = { title: "Phân ca" };

export default async function ShiftPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const { tuan } = await searchParams;
  const ctx = await getCtx("shift.read");
  const current = weekStartOf(toVnDate(ctx.now));
  const weeks = [-4, -3, -2, -1, 0, 1, 2].map((n) => addDays(current, 7 * n));
  const week = tuan && weeks.includes(tuan) ? tuan : current;
  const rows = listRosterWeeks(ctx, week);
  const absences = openAbsences(ctx);
  const pending = listLeaveRequests(ctx, { status: "pending" }).length + listSwapRequests(ctx, { status: "accepted" }).length;
  const published = rows.filter((r) => r.status === "published").length;
  return (
    <>
      <PageHeader title="Phân ca" description="Lịch trực theo tuần của từng mục tiêu. Bảo vệ chỉ thấy lịch đã công bố."
        actions={<Button asChild variant="outline"><Link href="/phan-ca/don"><Inbox aria-hidden className="size-4" />Đơn nghỉ và nhường ca{pending > 0 ? ` (${pending})` : ""}</Link></Button>} />
      <UrlSelect param="tuan" label="Tuần" value={week} options={weeks.map((w) => ({ value: w, label: `${weekRangeLabel(w)}${w === current ? " (tuần này)" : ""}` }))} />
      {rows.length === 0 ? <EmptyState icon={CalendarRange} title="Không có mục tiêu nào" description="Không có mục tiêu đang hoạt động trong phạm vi xem." /> : (<>
        <KpiStrip label="Tình hình lịch tuần" items={[
          { id: "cong-bo", label: "Đã công bố", value: `${published}/${rows.length}`, primary: true },
          { id: "nhap", label: "Còn nháp hoặc chưa lập", value: String(rows.length - published), tone: "late", alert: rows.length - published > 0 && week > current },
          { id: "loi", label: "Lịch có lỗi", value: String(rows.filter((r) => r.errors > 0).length), tone: "missed" },
          { id: "vang", label: "Ca vắng chưa thay", value: String(absences.length), tone: "missed", alert: absences.some((a) => a.overdue) },
        ]} />
        <RosterTable rows={rows} weekStart={week} />
      </>)}
      {absences.length > 0 && (
        <SectionCard id="ca-vang" title={`Ca vắng chưa có người thay (${absences.length})`} description="Công ty cam kết có người thay trong 24 giờ.">
          <SimpleTable caption="Ca vắng chưa có người thay" columns={["Mục tiêu", "Ngày", "Ca", "Người vắng", "Đánh vắng lúc", "Tình trạng"]} empty=""
            rows={absences.map(({ assignment: a, siteName, overdue }) => ({ key: a.id, cells: [
              <Link key="l" className="font-medium text-accent-foreground hover:underline" href={`/phan-ca/${a.siteId}/${weekStartOf(a.shiftDate)}`}>{siteName}</Link>,
              dayLabel(a.shiftDate), `${a.templateCode} ${a.timeLabel}`, a.employeeName, a.absentAt ? formatDateTime(a.absentAt) : "—",
              <StatusChip key="s" tone={overdue ? "missed" : "late"} label={overdue ? "Quá 24 giờ" : "Đang tìm người"} />,
            ] }))} />
        </SectionCard>
      )}
    </>
  );
}
```

**Create** `src/app/(admin)/phan-ca/roster-table.tsx`:

```tsx
"use client";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/patterns/data-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { ROSTER_STATUS_META } from "@/components/shift/shift-status";
import type { RosterWeekRow } from "@/lib/data/rosters";

export function RosterTable({ rows, weekStart }: { rows: RosterWeekRow[]; weekStart: string }) {
  const columns: ColumnDef<RosterWeekRow, unknown>[] = [
    { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" }, enableHiding: false, cell: ({ row: { original: r } }) => <Link className="font-medium text-accent-foreground hover:underline" href={`/phan-ca/${r.siteId}/${weekStart}`}>{r.siteName}</Link> },
    { accessorKey: "branchName", header: "Chi nhánh", meta: { label: "Chi nhánh" } },
    { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...ROSTER_STATUS_META[r.status]} /> },
    { accessorKey: "shifts", header: "Số ca", meta: { label: "Số ca", numeric: true } },
    { accessorKey: "errors", header: "Lỗi", meta: { label: "Lỗi", numeric: true }, cell: ({ row: { original: r } }) => (r.errors > 0 ? <span className="font-semibold text-destructive">{r.errors}</span> : "0") },
    { accessorKey: "warnings", header: "Cảnh báo", meta: { label: "Cảnh báo", numeric: true } },
    { accessorKey: "openAbsences", header: "Ca vắng chưa thay", meta: { label: "Ca vắng chưa thay", numeric: true } },
  ];
  return <DataTable<RosterWeekRow> tableId="phan-ca" label="Lịch trực theo mục tiêu" data={rows} columns={columns} getRowId={(r) => r.siteId} getSearchText={(r) => `${r.siteName} ${r.branchName}`} searchPlaceholder="Tìm mục tiêu"
    facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(ROSTER_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]} />;
}
```

**Create** `src/components/shift/assignment-sheet.tsx`:

```tsx
"use client";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FormHostContext } from "@/components/patterns/form-host";
import { SchemaForm } from "@/components/patterns/schema-form";
import type { ActionResult } from "@/lib/data/errors";
import { dayLabel } from "./shift-status";

/** Xếp một ca vào lịch nháp. Mở từ ô trống của lưới (người và ngày điền sẵn). */
export function AssignmentSheet({ open, onOpenChange, defaults, people, templates, action }: {
  open: boolean; onOpenChange: (open: boolean) => void; defaults: { employeeId: string; shiftDate: string };
  people: { id: string; name: string; code: string }[]; templates: { id: string; code: string; name: string; startTime: string; endTime: string }[];
  action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[480px]">
        <SheetHeader><SheetTitle>Xếp ca</SheetTitle><SheetDescription>{defaults.shiftDate ? dayLabel(defaults.shiftDate) : ""}. Lỗi giờ nghỉ, trùng ca hiện ngay trên lịch sau khi lưu.</SheetDescription></SheetHeader>
        <div className="px-4 pb-6">
          <FormHostContext.Provider value={{ close: () => onOpenChange(false) }}>
            <SchemaForm key={`${defaults.employeeId}-${defaults.shiftDate}`} schemaKey="shiftAssignment" submitLabel="Xếp ca" successMessage="Đã xếp ca" action={action}
              defaults={{ employeeId: defaults.employeeId, shiftTemplateId: templates[0]?.id ?? "", shiftDate: defaults.shiftDate, note: "" }}
              fields={[
                { name: "employeeId", label: "Nhân viên", type: "select", required: true, span: 6, options: people.map((p) => ({ value: p.id, label: `${p.name} (${p.code})` })) },
                { name: "shiftTemplateId", label: "Ca", type: "select", required: true, options: templates.map((t) => ({ value: t.id, label: `${t.code} · ${t.startTime}–${t.endTime}` })) },
                { name: "shiftDate", label: "Ngày trực", type: "date", required: true },
                { name: "note", label: "Ghi chú", type: "textarea" },
              ]} />
          </FormHostContext.Provider>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

**Create** `src/components/shift/replacement-sheet.tsx`:

```tsx
"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ActionResult } from "@/lib/data/errors";
import type { AssignmentView } from "@/lib/data/rosters";
import { formatDateTime } from "@/lib/domain/format";
import type { ReplacementCandidate } from "@/lib/domain/shift";
import { ASSIGNMENT_STATUS_META, dayLabel } from "./shift-status";

export interface ShiftActions {
  remove: (id: string) => Promise<ActionResult<unknown>>;
  markAbsent: (id: string, values: Record<string, unknown>) => Promise<ActionResult<unknown>>;
  candidates: (id: string) => Promise<ActionResult<ReplacementCandidate[]>>;
  assign: (id: string, employeeId: string) => Promise<ActionResult<unknown>>;
}

/** Danh sách người thay đã xếp hạng (luật P7) và nút chọn */
export function ReplacementPicker({ assignmentId, actions, onDone }: { assignmentId: string; actions: Pick<ShiftActions, "candidates" | "assign">; onDone: () => void }) {
  const router = useRouter();
  const [list, setList] = useState<ReplacementCandidate[] | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  useEffect(() => {
    let live = true;
    void actions.candidates(assignmentId).then((res) => { if (!live) return; if (res.ok) setList(res.data); else setError(res.error); });
    return () => { live = false; };
  }, [assignmentId, actions]);
  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
  if (!list) return <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 aria-hidden className="size-4 animate-spin" />Đang tìm người thay…</p>;
  if (list.length === 0) return <p className="text-sm">Không có ai nhận được ca này mà không vi phạm giờ nghỉ. Liên hệ chi nhánh để điều người.</p>;
  return (
    <ol className="divide-y rounded-md border" aria-label="Người có thể thay ca">
      {list.map((c, n) => (
        <li key={c.employeeId} className="flex items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{c.fullName}{n === 0 && <span className="ml-2 text-xs text-muted-foreground">Gợi ý</span>}</p>
            <p className="text-xs text-muted-foreground">{c.member ? "Cùng mục tiêu" : "Mục tiêu khác"} · {Math.round(c.weekMinutes / 60)} giờ trong tuần</p>
          </div>
          <Button size="sm" variant={n === 0 ? "default" : "outline"} disabled={pending} aria-label={`Chọn ${c.fullName} thay ca`}
            onClick={() => start(async () => {
              const res = await actions.assign(assignmentId, c.employeeId);
              if (!res.ok) { toast.error(res.error); return; }
              toast.success(`${c.fullName} đã nhận ca thay`); onDone(); router.refresh();
            })}>Chọn</Button>
        </li>
      ))}
    </ol>
  );
}

function AbsentForm({ id, action, onDone }: { id: string; action: ShiftActions["markAbsent"]; onDone: () => void }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <Field label="Lý do vắng" htmlFor="ly-do-vang" required error={error}>
        <Textarea id="ly-do-vang" rows={2} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error ? true : undefined} />
      </Field>
      <Button variant="outline" disabled={pending} onClick={() => start(async () => {
        const res = await action(id, { note });
        if (!res.ok) { setError(res.fieldErrors?.note ?? res.error); return; }
        toast.success("Đã đánh vắng. Chọn người thay."); setError(undefined); onDone(); router.refresh();
      })}>Đánh vắng</Button>
    </div>
  );
}

/** Chi tiết một ca: bỏ ca (lịch nháp), đánh vắng và chọn người thay (lịch đã công bố) */
export function ShiftDetailSheet({ shift, open, onOpenChange, draft, canEdit, canHandleAbsence, now, actions }: {
  shift: AssignmentView | null; open: boolean; onOpenChange: (open: boolean) => void; draft: boolean; canEdit: boolean; canHandleAbsence: boolean; now: string; actions: ShiftActions;
}) {
  const router = useRouter();
  const close = () => onOpenChange(false);
  const ended = shift ? Date.parse(shift.plannedEnd) <= Date.parse(now) : true;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[480px]">
        {shift && (<>
          <SheetHeader>
            <SheetTitle>{shift.employeeName}</SheetTitle>
            <SheetDescription>{dayLabel(shift.shiftDate)} · ca {shift.templateCode} {shift.timeLabel}</SheetDescription>
          </SheetHeader>
          <div className="space-y-5 px-4 pb-6">
            <StatusChip {...ASSIGNMENT_STATUS_META[shift.status]} size="lg" detail={shift.overdue ? "quá 24 giờ" : undefined} />
            <DefinitionList items={[
              { label: "Ca", value: `${shift.templateName} (${shift.timeLabel})` },
              { label: "Nguồn", value: { manual: "Xếp tay", copied: "Chép từ tuần trước", replacement: "Ca thay người", swap: "Nhận ca nhường" }[shift.source] },
              ...(shift.absentAt ? [{ label: "Đánh vắng lúc", value: formatDateTime(shift.absentAt) }] : []),
              ...(shift.replacedByName ? [{ label: "Người thay", value: shift.replacedByName }] : []),
              ...(shift.note ? [{ label: "Ghi chú", value: shift.note }] : []),
            ]} />
            {draft && canEdit && (
              <ConfirmDialog title="Bỏ ca này?" description={`${shift.employeeName} sẽ không còn ca ${shift.templateCode} ngày ${dayLabel(shift.shiftDate)}.`} confirmLabel="Bỏ ca" destructive
                trigger={<Button variant="outline">Bỏ ca</Button>}
                onConfirm={async () => { const res = await actions.remove(shift.id); if (!res.ok) { toast.error(res.error); return; } toast.success("Đã bỏ ca"); close(); router.refresh(); }} />
            )}
            {!draft && canHandleAbsence && shift.status === "planned" && !ended && <AbsentForm id={shift.id} action={actions.markAbsent} onDone={close} />}
            {!draft && canHandleAbsence && shift.status === "absent" && (
              <section className="space-y-2" aria-labelledby="chon-nguoi-thay"><h3 id="chon-nguoi-thay" className="text-group">Chọn người thay</h3><ReplacementPicker assignmentId={shift.id} actions={actions} onDone={close} /></section>
            )}
          </div>
        </>)}
      </SheetContent>
    </Sheet>
  );
}
```

**Create** `src/components/shift/roster-grid.tsx`:

```tsx
"use client";
import { AlertTriangle, Plus } from "lucide-react";
import type { AssignmentView, RosterGap } from "@/lib/data/rosters";
import type { RosterIssue } from "@/lib/domain/shift";
import type { ID } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { dayLabel, issueDomId, SOURCE_LABEL } from "./shift-status";

export interface RosterGridRow { employeeId: ID; name: string; code: string; member: boolean; shifts: AssignmentView[] }

/** Đi giữa các ô bằng phím mũi tên: mỗi ô có data-cell="hàng-cột", phần tử đầu tiên bấm được trong ô nhận focus */
function moveFocus(e: React.KeyboardEvent<HTMLTableElement>) {
  const delta = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]");
  if (!delta || !cell) return;
  const [r, c] = cell.dataset.cell!.split("-").map(Number) as [number, number];
  const next = e.currentTarget.querySelector<HTMLElement>(`[data-cell="${r + delta[0]!}-${c + delta[1]!}"] button`);
  if (next) { e.preventDefault(); next.focus(); }
}

export function RosterGrid({ days, rows, gaps, issues, editable, today, onAdd, onOpen }: {
  days: string[]; rows: RosterGridRow[]; gaps: RosterGap[]; issues: RosterIssue[]; editable: boolean; today: string;
  onAdd?: (employeeId: ID, date: string) => void; onOpen?: (a: AssignmentView) => void;
}) {
  const issueIdx = new Map<ID, number[]>();
  issues.forEach((i, n) => { if (i.severity === "error") for (const id of i.shiftIds) issueIdx.set(id, [...(issueIdx.get(id) ?? []), n]); });
  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full min-w-[920px] border-collapse text-sm" onKeyDown={moveFocus} aria-label="Lịch trực theo nhân viên và ngày">
        <thead>
          <tr className="bg-muted/50">
            <th scope="col" className="sticky left-0 z-10 w-48 bg-muted px-3 py-2 text-left font-medium">Nhân viên</th>
            {days.map((d) => <th key={d} scope="col" className={cn("px-2 py-2 text-left font-medium", d === today && "text-accent-foreground")}>{dayLabel(d)}{d === today && <span className="sr-only"> (hôm nay)</span>}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={row.employeeId} className="border-t">
              <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-2 text-left align-top font-normal">
                <span className="block font-medium">{row.name}</span>
                <span className="text-xs text-muted-foreground">{row.code}{row.member ? "" : " · ngoài mục tiêu"}</span>
              </th>
              {days.map((d, c) => {
                const list = row.shifts.filter((a) => a.shiftDate === d);
                const errs = [...new Set(list.flatMap((a) => issueIdx.get(a.id) ?? []))];
                const canAdd = editable && onAdd && d >= today;
                return (
                  <td key={d} data-cell={`${r}-${c}`} className={cn("h-16 min-w-28 border-l px-1.5 py-1.5 align-top", errs.length > 0 && "border-2 border-destructive bg-destructive/5")}
                    aria-describedby={errs.length ? errs.map(issueDomId).join(" ") : undefined}>
                    <div className="flex flex-col gap-1">
                      {list.map((a) => (
                        <button key={a.id} type="button" data-testid="chip-ca" onClick={() => onOpen?.(a)}
                          aria-label={`${row.name}, ${dayLabel(d)}, ca ${a.templateCode} ${a.timeLabel}${a.status === "absent" ? ", vắng" : a.status === "replaced" ? ", đã có người thay" : ""}${errs.length ? ", có lỗi" : ""}`}
                          className={cn("flex min-h-9 w-full items-center gap-1 rounded border bg-card px-2 py-1 text-left text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
                            a.status === "absent" && "border-status-missed-mark text-status-missed-fg", a.status === "replaced" && "text-muted-foreground line-through")}>
                          {errs.length > 0 && <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-destructive" />}
                          <span className="font-semibold">{a.templateCode}</span>
                          <span className="tabular-nums text-muted-foreground">{a.timeLabel}</span>
                          {SOURCE_LABEL[a.source] && <span className="ml-auto rounded bg-muted px-1 text-[11px] no-underline">{SOURCE_LABEL[a.source]}</span>}
                        </button>
                      ))}
                      {canAdd && (
                        <button type="button" onClick={() => onAdd(row.employeeId, d)} aria-label={`Xếp ca cho ${row.name} ${dayLabel(d)}`}
                          className={cn("flex min-h-9 w-full items-center justify-center rounded border border-dashed text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", list.length > 0 && "min-h-6 border-transparent")}>
                          <Plus aria-hidden className="size-4" />
                        </button>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="border-t bg-muted/30">
            <th scope="row" className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">Ca trống</th>
            {days.map((d) => {
              const g = gaps.filter((x) => x.date === d);
              return <td key={d} className="border-l px-2 py-2 align-top text-xs">{g.length === 0 ? <span className="text-muted-foreground">—</span> : g.map((x) => <span key={x.templateId} className="block font-medium text-status-missed-fg">{x.templateCode} thiếu {x.missing}</span>)}</td>;
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
```

**Create** `src/components/shift/roster-issues.tsx`:

```tsx
import { AlertTriangle, CircleAlert, CircleCheck } from "lucide-react";
import type { RosterIssue } from "@/lib/domain/shift";
import { dayLabel, issueDomId } from "./shift-status";

/** Danh sách lỗi (chặn công bố) và cảnh báo của lịch. Mỗi dòng có id để ô lịch trỏ tới bằng aria-describedby. */
export function RosterIssues({ issues }: { issues: RosterIssue[] }) {
  if (issues.length === 0) return <p className="flex items-center gap-2 text-sm text-status-on-time-fg"><CircleCheck aria-hidden className="size-4 text-status-on-time-mark" />Lịch không có lỗi hay cảnh báo.</p>;
  const order = issues.map((issue, index) => ({ issue, index })).sort((a, b) => Number(a.issue.severity !== "error") - Number(b.issue.severity !== "error"));
  return (
    <ul className="space-y-2" aria-label="Lỗi và cảnh báo của lịch">
      {order.map(({ issue, index }) => (
        <li key={index} id={issueDomId(index)} className="flex items-start gap-2 text-sm">
          {issue.severity === "error"
            ? <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
            : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-late-mark" />}
          <span><span className="font-medium">{issue.severity === "error" ? "Lỗi" : "Cảnh báo"}</span>{issue.date ? ` · ${dayLabel(issue.date)}` : ""}: {issue.message}</span>
        </li>
      ))}
    </ul>
  );
}
```

**Create** `src/components/shift/shift-status.ts`:

```ts
import type { ChipMeta } from "@/components/patterns/business-status";
import type { AssignmentStatus, RequestStatus, RosterStatus, SwapStatus } from "@/lib/domain/types";

export const ROSTER_STATUS_META: Record<RosterStatus | "none", ChipMeta> = {
  none: { label: "Chưa lập", tone: "late" }, draft: { label: "Nháp", tone: "pending-sync" }, published: { label: "Đã công bố", tone: "on-time" },
};
export const ASSIGNMENT_STATUS_META: Record<AssignmentStatus, ChipMeta> = {
  planned: { label: "Đã xếp", tone: "on-time" }, absent: { label: "Vắng, chưa có người thay", tone: "missed" }, replaced: { label: "Đã có người thay", tone: "upcoming" },
};
export const REQUEST_STATUS_META: Record<RequestStatus, ChipMeta> = {
  pending: { label: "Chờ duyệt", tone: "pending-sync" }, approved: { label: "Đã duyệt", tone: "on-time" }, rejected: { label: "Từ chối", tone: "missed" }, cancelled: { label: "Đã hủy", tone: "upcoming" },
};
export const SWAP_STATUS_META: Record<SwapStatus, ChipMeta> = {
  pending: { label: "Chờ người nhận", tone: "late" }, accepted: { label: "Chờ duyệt", tone: "pending-sync" }, approved: { label: "Đã duyệt", tone: "on-time" },
  rejected: { label: "Từ chối", tone: "missed" }, cancelled: { label: "Đã hủy", tone: "upcoming" },
};
export const SOURCE_LABEL = { manual: "", copied: "", replacement: "Thay ca", swap: "Nhận ca" } as const;

const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
/** "T2 14/12" */
export function dayLabel(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return `${DOW[dow]} ${date.slice(8, 10)}/${date.slice(5, 7)}`;
}
export const DOW_OPTIONS = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: d, label: DOW[d]! }));
/** "14/12 – 20/12/2026" */
export function weekRangeLabel(weekStart: string): string {
  const end = new Date(`${weekStart}T00:00:00Z`); end.setUTCDate(end.getUTCDate() + 6);
  const e = end.toISOString().slice(0, 10);
  return `${weekStart.slice(8, 10)}/${weekStart.slice(5, 7)} – ${e.slice(8, 10)}/${e.slice(5, 7)}/${e.slice(0, 4)}`;
}
export const issueDomId = (index: number) => `loi-lich-${index}`;
```

**Create** `src/lib/data/rosters.ts`:

```ts
import { can, inScope } from "@/lib/domain/permissions";
import { staffingSchema, shiftAssignmentSchema } from "@/lib/domain/dot3-schemas";
import { canPublish, rankReplacements, replacementOverdue, rosterIssues, type PlannedShift, type ReplacementCandidate, type RosterIssue } from "@/lib/domain/shift";
import { addDays, isRealDate, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { ID, ISODate, Roster, RosterStatus, ShiftAssignment, ShiftTemplate } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { plannedTimes, rosterCheckInput, toPlanned } from "@/lib/mock/roster-check";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertSiteInScope, requirePerm } from "./guards";
import { siteTarget, sitesInScope } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface RosterWeekRow {
  siteId: ID; siteName: string; branchName: string; rosterId: ID | null; status: RosterStatus | "none";
  shifts: number; errors: number; warnings: number; openAbsences: number;
}
export interface AssignmentView extends ShiftAssignment {
  employeeName: string; employeeCode: string; templateCode: string; templateName: string; timeLabel: string; overdue: boolean; replacedByName: string | null;
}
export interface RosterGap { date: ISODate; templateId: ID; templateCode: string; missing: number }
export interface RosterWeekDetail {
  siteId: ID; siteName: string; weekStart: ISODate; days: ISODate[]; today: ISODate;
  roster: Roster | null; status: RosterStatus | "none"; editable: boolean;
  rows: { employeeId: ID; name: string; code: string; member: boolean; shifts: AssignmentView[] }[];
  assignments: AssignmentView[]; issues: RosterIssue[]; gaps: RosterGap[];
  staffing: { id: ID; templateCode: string; templateName: string; daysOfWeek: number[]; headcount: number; effectiveFrom: ISODate; effectiveTo: ISODate | null }[];
  templates: Pick<ShiftTemplate, "id" | "code" | "name" | "startTime" | "endTime">[];
  people: { id: ID; name: string; code: string }[];
  previousWeekShifts: number;
  can: { manage: boolean; approve: boolean };
}

const MSG_PUBLISHED = "Lịch đã công bố. Đánh vắng và chọn người thay.";

/** Lỗi và cảnh báo của lịch một mục tiêu, một tuần (dùng chung cho đổi ca) */
export function checkFor(db: Db, siteId: ID, weekStart: ISODate, extra?: { add?: PlannedShift[]; removeIds?: ID[] }): RosterIssue[] {
  return rosterIssues(rosterCheckInput(db, siteId, weekStart, extra));
}

const rosterOf = (db: Db, siteId: ID, weekStart: ISODate) => db.rosters.find((r) => r.siteId === siteId && r.weekStart === weekStart) ?? null;
const templateOf = (db: Db, id: ID) => db.shiftTemplates.find((t) => t.id === id);
const empName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "";

function assertWeekStart(weekStart: string): asserts weekStart is ISODate {
  if (!isRealDate(weekStart) || weekStartOf(weekStart) !== weekStart) throw new NotFoundError("Không tìm thấy tuần.");
}

function requireAny(ctx: Ctx, ...perms: Parameters<typeof can>[1][]): void {
  if (!perms.some((p) => can(ctx.user, p))) throw new ForbiddenError();
}

function view(db: Db, a: ShiftAssignment, now: Date): AssignmentView {
  const t = templateOf(db, a.shiftTemplateId);
  const e = db.employees.find((x) => x.id === a.employeeId);
  const replacement = a.status === "replaced" ? db.shiftAssignments.find((x) => x.replacesAssignmentId === a.id) : undefined;
  return {
    ...a, employeeName: e?.fullName ?? a.employeeId, employeeCode: e?.code ?? "", templateCode: t?.code ?? "", templateName: t?.name ?? "",
    timeLabel: t ? `${t.startTime}–${t.endTime}` : "", replacedByName: replacement ? empName(db, replacement.employeeId) : null,
    overdue: a.absentAt !== null && a.status !== "replaced" ? replacementOverdue(new Date(a.absentAt), a.replacedAt ? new Date(a.replacedAt) : null, now) : false,
  };
}

export function listRosterWeeks(ctx: Ctx, weekStart: ISODate): RosterWeekRow[] {
  requirePerm(ctx, "shift.read");
  assertWeekStart(weekStart);
  const { db } = ctx;
  return sitesInScope(db, ctx.scope).filter((s) => s.status === "active").map((s) => {
    const r = rosterOf(db, s.id, weekStart);
    const list = r ? db.shiftAssignments.filter((a) => a.rosterId === r.id) : [];
    const issues = r ? checkFor(db, s.id, weekStart) : [];
    return {
      siteId: s.id, siteName: s.name, branchName: db.branches.find((b) => b.id === s.branchId)?.name ?? "", rosterId: r?.id ?? null, status: r?.status ?? "none",
      shifts: list.filter((a) => a.status !== "replaced").length, errors: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length, openAbsences: list.filter((a) => a.status === "absent").length,
    };
  });
}

export function getRosterWeek(ctx: Ctx, siteId: ID, weekStart: string): RosterWeekDetail {
  requirePerm(ctx, "shift.read");
  assertWeekStart(weekStart);
  const site = assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const roster = rosterOf(db, siteId, weekStart);
  const today = toVnDate(ctx.now);
  const days = Array.from({ length: 7 }, (_, d) => addDays(weekStart, d));
  const assignments = (roster ? db.shiftAssignments.filter((a) => a.rosterId === roster.id) : [])
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart)).map((a) => view(db, a, ctx.now));
  const issues = checkFor(db, siteId, weekStart);
  const members = new Set(db.assignments.filter((a) => a.siteId === siteId && a.startDate <= days[6]! && (a.endDate === null || a.endDate >= weekStart)).map((a) => a.employeeId));
  const rowIds = [...new Set([...members, ...assignments.map((a) => a.employeeId)])];
  const rows = rowIds.map((id) => {
    const e = db.employees.find((x) => x.id === id)!;
    return { employeeId: id, name: e.fullName, code: e.code, member: members.has(id), shifts: assignments.filter((a) => a.employeeId === id) };
  }).sort((a, b) => Number(b.member) - Number(a.member) || a.code.localeCompare(b.code));
  const reqs = db.staffing.filter((r) => r.siteId === siteId && r.effectiveFrom <= days[6]! && (r.effectiveTo === null || r.effectiveTo >= weekStart));
  const gaps: RosterGap[] = [];
  for (const date of days) {
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    for (const r of reqs) {
      if (!r.daysOfWeek.includes(dow) || r.effectiveFrom > date || (r.effectiveTo !== null && r.effectiveTo < date)) continue;
      const have = assignments.filter((a) => a.shiftDate === date && a.shiftTemplateId === r.shiftTemplateId && a.status === "planned").length;
      if (have < r.headcount) gaps.push({ date, templateId: r.shiftTemplateId, templateCode: templateOf(db, r.shiftTemplateId)?.code ?? "", missing: r.headcount - have });
    }
  }
  const prev = rosterOf(db, siteId, addDays(weekStart, -7));
  const manage = can(ctx.user, "shift.manage");
  return {
    siteId, siteName: site.name, weekStart, days, today, roster, status: roster?.status ?? "none",
    editable: manage && roster?.status !== "published" && days[6]! >= today,
    rows, assignments, issues, gaps,
    staffing: reqs.map((r) => ({ id: r.id, templateCode: templateOf(db, r.shiftTemplateId)?.code ?? "", templateName: templateOf(db, r.shiftTemplateId)?.name ?? "", daysOfWeek: r.daysOfWeek, headcount: r.headcount, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo })),
    templates: db.shiftTemplates.filter((t) => t.active).map(({ id, code, name, startTime, endTime }) => ({ id, code, name, startTime, endTime })),
    people: rows.filter((r) => r.member).map((r) => ({ id: r.employeeId, name: r.name, code: r.code })),
    previousWeekShifts: prev ? db.shiftAssignments.filter((a) => a.rosterId === prev.id && a.status !== "replaced").length : 0,
    can: { manage, approve: can(ctx.user, "shift.approve") },
  };
}

/** Lịch nháp của tuần (tạo nếu chưa có). Tuần đã qua hoặc lịch đã công bố thì không sửa được. */
export function ensureDraftRoster(ctx: Ctx, siteId: ID, weekStart: ISODate): Roster {
  requirePerm(ctx, "shift.manage");
  assertWeekStart(weekStart);
  assertSiteInScope(ctx, siteId);
  const existing = rosterOf(ctx.db, siteId, weekStart);
  if (existing) return existing;
  const r: Roster = { id: nextId("ro"), siteId, weekStart, status: "draft", createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now), publishedBy: null, publishedAt: null };
  ctx.db.rosters.push(r);
  return r;
}

function editableRoster(ctx: Ctx, siteId: ID, weekStart: ISODate): ActionResult<Roster> {
  if (addDays(weekStart, 6) < toVnDate(ctx.now)) return { ok: false, error: "Tuần này đã qua, không sửa lịch được." };
  const r = ensureDraftRoster(ctx, siteId, weekStart);
  if (r.status === "published") return { ok: false, error: MSG_PUBLISHED };
  return { ok: true, data: r };
}

function newAssignment(db: Db, r: Roster, p: { employeeId: ID; shiftTemplateId: ID; shiftDate: ISODate; note: string; source: ShiftAssignment["source"]; replacesAssignmentId?: ID | null }): ShiftAssignment {
  const t = plannedTimes(db, p.shiftTemplateId, p.shiftDate);
  return {
    id: nextId("sa"), rosterId: r.id, siteId: r.siteId, employeeId: p.employeeId, shiftTemplateId: p.shiftTemplateId, shiftDate: p.shiftDate,
    plannedStart: toIsoVn(t.start), plannedEnd: toIsoVn(t.end), breakMinutes: t.breakMinutes,
    source: p.source, status: "planned", replacesAssignmentId: p.replacesAssignmentId ?? null, absentAt: null, replacedAt: null, note: p.note,
  };
}

export function saveAssignment(ctx: Ctx, siteId: ID, raw: unknown): ActionResult<ShiftAssignment> {
  requirePerm(ctx, "shift.manage");
  assertSiteInScope(ctx, siteId);
  const parsed = shiftAssignmentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (v.shiftDate < toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftDate: "Không xếp ca vào ngày đã qua" } };
  const t = templateOf(db, v.shiftTemplateId);
  if (!t?.active) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftTemplateId: "Ca mẫu không còn dùng" } };
  const e = db.employees.find((x) => x.id === v.employeeId);
  if (!e || e.status === "terminated") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Nhân viên không còn làm việc" } };
  const roster = editableRoster(ctx, siteId, weekStartOf(v.shiftDate));
  if (!roster.ok) return roster;
  if (db.shiftAssignments.some((a) => a.rosterId === roster.data.id && a.employeeId === v.employeeId && a.shiftDate === v.shiftDate && a.shiftTemplateId === v.shiftTemplateId)) {
    return { ok: false, error: `${e.fullName} đã có ca ${t.code} ngày này.` };
  }
  const a = newAssignment(db, roster.data, { ...v, source: "manual" });
  db.shiftAssignments.push(a);
  recordAudit(db, { userId: ctx.user.id, action: "shift.assign", entityType: "roster", entityId: roster.data.id, summary: `Xếp ${e.fullName} ca ${t.code} ngày ${v.shiftDate}`, before: null, after: { assignmentId: a.id, employeeId: a.employeeId, shiftDate: a.shiftDate, template: t.code } });
  return { ok: true, data: a };
}

export function removeAssignment(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "shift.manage");
  const { db } = ctx;
  const a = db.shiftAssignments.find((x) => x.id === id);
  if (!a) throw new NotFoundError("Không tìm thấy ca.");
  assertSiteInScope(ctx, a.siteId);
  const r = db.rosters.find((x) => x.id === a.rosterId)!;
  if (r.status === "published") return { ok: false, error: MSG_PUBLISHED };
  db.shiftAssignments.splice(db.shiftAssignments.indexOf(a), 1);
  recordAudit(db, { userId: ctx.user.id, action: "shift.unassign", entityType: "roster", entityId: r.id, summary: `Bỏ ca của ${empName(db, a.employeeId)} ngày ${a.shiftDate}`, before: { assignmentId: a.id, employeeId: a.employeeId, shiftDate: a.shiftDate }, after: null });
  return { ok: true, data: undefined };
}

/** Sao chép ca tuần trước sang tuần trống (luật P4). Người đã nghỉ việc bị bỏ qua. */
export function copyPreviousWeek(ctx: Ctx, siteId: ID, weekStart: ISODate): ActionResult<{ copied: number; skipped: number }> {
  requirePerm(ctx, "shift.manage");
  assertWeekStart(weekStart);
  assertSiteInScope(ctx, siteId);
  const { db } = ctx;
  const target = rosterOf(db, siteId, weekStart);
  if (target && db.shiftAssignments.some((a) => a.rosterId === target.id)) return { ok: false, error: "Tuần này đã có ca. Chỉ sao chép vào tuần trống." };
  const prev = rosterOf(db, siteId, addDays(weekStart, -7));
  const source = prev ? db.shiftAssignments.filter((a) => a.rosterId === prev.id && a.status !== "replaced") : [];
  if (source.length === 0) return { ok: false, error: "Tuần trước chưa có ca nào để sao chép." };
  const roster = editableRoster(ctx, siteId, weekStart);
  if (!roster.ok) return roster;
  let copied = 0, skipped = 0;
  for (const a of source) {
    const e = db.employees.find((x) => x.id === a.employeeId);
    const t = templateOf(db, a.shiftTemplateId);
    if (!e || e.status === "terminated" || !t?.active) { skipped++; continue; }
    db.shiftAssignments.push(newAssignment(db, roster.data, { employeeId: a.employeeId, shiftTemplateId: a.shiftTemplateId, shiftDate: addDays(a.shiftDate, 7), note: "", source: "copied" }));
    copied++;
  }
  recordAudit(db, { userId: ctx.user.id, action: "roster.copy", entityType: "roster", entityId: roster.data.id, summary: `Sao chép ${copied} ca từ tuần trước`, before: null, after: { copied, skipped } });
  return { ok: true, data: { copied, skipped } };
}

export function publishRoster(ctx: Ctx, rosterId: ID, opts: { acceptWarnings: boolean }): ActionResult<Roster> {
  requirePerm(ctx, "shift.manage");
  const { db } = ctx;
  const r = db.rosters.find((x) => x.id === rosterId);
  if (!r) throw new NotFoundError("Không tìm thấy lịch.");
  assertSiteInScope(ctx, r.siteId);
  if (r.status === "published") return { ok: false, error: "Lịch đã công bố trước đó." };
  if (!db.shiftAssignments.some((a) => a.rosterId === r.id)) return { ok: false, error: "Lịch chưa có ca nào." };
  const issues = checkFor(db, r.siteId, r.weekStart);
  const errors = issues.filter((i) => i.severity === "error"), warnings = issues.filter((i) => i.severity === "warning");
  if (!canPublish(issues)) return { ok: false, error: `Còn ${errors.length} lỗi phải sửa trước khi công bố.` };
  if (warnings.length > 0 && !opts.acceptWarnings) return { ok: false, error: `Lịch còn ${warnings.length} cảnh báo. Xác nhận để công bố.` };
  Object.assign(r, { status: "published", publishedBy: ctx.user.id, publishedAt: toIsoVn(ctx.now) });
  recordAudit(db, { userId: ctx.user.id, action: "roster.publish", entityType: "roster", entityId: r.id, summary: `Công bố lịch tuần ${r.weekStart}`, before: { status: "draft" }, after: { status: "published", warnings: warnings.map((w) => w.message) } });
  return { ok: true, data: r };
}

function publishedAssignment(ctx: Ctx, id: ID): ShiftAssignment {
  const a = ctx.db.shiftAssignments.find((x) => x.id === id);
  if (!a) throw new NotFoundError("Không tìm thấy ca.");
  assertSiteInScope(ctx, a.siteId);
  return a;
}

/** Đánh vắng một ca đã công bố (người trực không tới hoặc báo nghỉ đột xuất) */
export function markAbsent(ctx: Ctx, assignmentId: ID, note: string): ActionResult<ShiftAssignment> {
  requireAny(ctx, "shift.manage", "shift.approve");
  const a = publishedAssignment(ctx, assignmentId);
  const r = ctx.db.rosters.find((x) => x.id === a.rosterId)!;
  if (r.status !== "published") return { ok: false, error: "Lịch còn nháp: bỏ ca hoặc đổi người trực tiếp trên lịch." };
  if (a.status !== "planned") return { ok: false, error: "Ca này đã đánh vắng trước đó." };
  if (new Date(a.plannedEnd) <= ctx.now) return { ok: false, error: "Ca đã kết thúc. Ghi nhận ở Chấm công." };
  const clean = note.trim();
  if (clean.length < 5) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { note: "Ghi lý do vắng (ít nhất 5 ký tự)" } };
  Object.assign(a, { status: "absent", absentAt: toIsoVn(ctx.now), note: clean });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "shift.absent", entityType: "shift_assignment", entityId: a.id, summary: `Đánh vắng ${empName(ctx.db, a.employeeId)} ngày ${a.shiftDate}`, before: { status: "planned" }, after: { status: "absent", note: clean } });
  return { ok: true, data: a };
}

/** Người có thể thay ca vắng (luật P7): cùng chi nhánh, còn làm việc, không vướng lỗi chặn; người cùng mục tiêu đứng trước */
export function replacementCandidates(ctx: Ctx, assignmentId: ID): ReplacementCandidate[] {
  requireAny(ctx, "shift.manage", "shift.approve");
  const a = publishedAssignment(ctx, assignmentId);
  const { db } = ctx;
  const week = weekStartOf(a.shiftDate);
  const branchId = db.sites.find((s) => s.id === a.siteId)!.branchId;
  const members = new Set(db.assignments.filter((x) => x.siteId === a.siteId && x.endDate === null).map((x) => x.employeeId));
  const candidates = db.employees.filter((e) => e.branchId === branchId && e.status === "active" && e.id !== a.employeeId && db.assignments.some((x) => x.employeeId === e.id && x.endDate === null));
  return rankReplacements(candidates.map((e) => {
    const trial = { ...toPlanned(a), id: "thu-thay", employeeId: e.id };
    const issues = checkFor(db, a.siteId, week, { add: [trial], removeIds: [a.id] });
    const blocking = [...new Set(issues.filter((i) => i.severity === "error" && i.employeeId === e.id && (i.shiftIds.includes(trial.id) || i.shiftIds.length === 0 || i.code === "weekly_rest")).map((i) => i.code))];
    const weekMinutes = db.shiftAssignments.filter((x) => x.employeeId === e.id && x.status === "planned" && x.shiftDate >= week && x.shiftDate <= addDays(week, 6))
      .reduce((n, x) => n + (Date.parse(x.plannedEnd) - Date.parse(x.plannedStart)) / 60_000 - x.breakMinutes, 0);
    return { employeeId: e.id, fullName: e.fullName, member: members.has(e.id), weekMinutes, blocking };
  }));
}

export function assignReplacement(ctx: Ctx, assignmentId: ID, employeeId: ID): ActionResult<ShiftAssignment> {
  requireAny(ctx, "shift.manage", "shift.approve");
  const a = publishedAssignment(ctx, assignmentId);
  if (a.status !== "absent") return { ok: false, error: a.status === "replaced" ? "Ca này đã có người thay." : "Đánh vắng ca trước khi chọn người thay." };
  if (!replacementCandidates(ctx, assignmentId).some((c) => c.employeeId === employeeId)) return { ok: false, error: "Người này không nhận được ca: trùng giờ, thiếu giờ nghỉ hoặc chứng chỉ." };
  const { db } = ctx;
  const r = db.rosters.find((x) => x.id === a.rosterId)!;
  const b = newAssignment(db, r, { employeeId, shiftTemplateId: a.shiftTemplateId, shiftDate: a.shiftDate, note: `Thay ${empName(db, a.employeeId)}`, source: "replacement", replacesAssignmentId: a.id });
  db.shiftAssignments.push(b);
  Object.assign(a, { status: "replaced", replacedAt: toIsoVn(ctx.now) });
  recordAudit(db, { userId: ctx.user.id, action: "shift.replace", entityType: "shift_assignment", entityId: a.id, summary: `${empName(db, employeeId)} thay ${empName(db, a.employeeId)} ngày ${a.shiftDate}`, before: { status: "absent" }, after: { status: "replaced", replacementId: b.id, employeeId } });
  return { ok: true, data: b };
}

export function saveStaffing(ctx: Ctx, siteId: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "shift.manage");
  assertSiteInScope(ctx, siteId);
  const parsed = staffingSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (!templateOf(ctx.db, v.shiftTemplateId)?.active) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftTemplateId: "Ca mẫu không còn dùng" } };
  const req = { id: nextId("stf"), siteId, shiftTemplateId: v.shiftTemplateId, daysOfWeek: [...new Set(v.daysOfWeek)].sort(), headcount: v.headcount, effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo };
  ctx.db.staffing.push(req);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "staffing.add", entityType: "site", entityId: siteId, summary: `Thêm định biên ${req.headcount} người ca ${templateOf(ctx.db, v.shiftTemplateId)!.code}`, before: null, after: req });
  return { ok: true, data: undefined };
}

export interface OpenAbsence { assignment: AssignmentView; siteName: string; overdue: boolean }
/** Ca vắng chưa có người thay, trong phạm vi xem (Tổng quan và trang Phân ca dùng) */
export function openAbsences(ctx: Ctx): OpenAbsence[] {
  requirePerm(ctx, "shift.read");
  const { db } = ctx;
  return db.shiftAssignments.filter((a) => a.status === "absent" && inScope(ctx.scope, siteTarget(db, a.siteId)))
    .sort((a, b) => (a.absentAt ?? "").localeCompare(b.absentAt ?? ""))
    .map((a) => { const v = view(db, a, ctx.now); return { assignment: v, siteName: db.sites.find((s) => s.id === a.siteId)?.name ?? "", overdue: v.overdue }; });
}
```

**Create** `src/lib/data/shift-requests.ts`:

```ts
import { decisionSchema, LEAVE_TYPE_LABEL, leaveRequestSchema, swapRequestSchema } from "@/lib/domain/dot3-schemas";
import { can, inScope } from "@/lib/domain/permissions";
import { addDays, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { ID, ISODate, ISODateTime, LeaveRequest, RequestStatus, ShiftAssignment, ShiftSwapRequest, SwapStatus } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { toPlanned } from "@/lib/mock/roster-check";
import { recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, assertSiteInScope, requirePerm } from "./guards";
import { checkFor } from "./rosters";
import { employeeTarget, siteTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

/** Nhường ca phải gửi trước giờ vào ca ít nhất chừng này giờ (luật P5) */
export const SWAP_MIN_LEAD_H = 12;

export interface LeaveRow {
  id: ID; employeeId: ID; employeeName: string; employeeCode: string; siteNames: string; leaveType: LeaveRequest["leaveType"]; leaveTypeLabel: string;
  startDate: ISODate; endDate: ISODate; reason: string; status: RequestStatus; createdAt: ISODateTime; decidedByName: string | null; decisionNote: string;
  affectedShifts: number; canDecide: boolean; canCancel: boolean;
}
export interface SwapRow {
  id: ID; requesterId: ID; requesterName: string; toEmployeeId: ID; toEmployeeName: string; siteName: string; shiftDate: ISODate; shiftLabel: string;
  reason: string; status: SwapStatus; createdAt: ISODateTime; decisionNote: string; canDecide: boolean; canRespond: boolean;
}

const empName = (db: Db, id: ID | null) => db.employees.find((e) => e.id === id)?.fullName ?? "";
const userName = (db: Db, id: ID | null) => db.users.find((u) => u.id === id)?.displayName ?? null;
const isPublished = (db: Db, a: ShiftAssignment) => db.rosters.find((r) => r.id === a.rosterId)?.status === "published";

function selfEmployee(ctx: Ctx): ID {
  requirePerm(ctx, "shift.self");
  if (!ctx.user.employeeId) throw new ForbiddenError();
  return ctx.user.employeeId;
}

/** Người duyệt xem đơn trong phạm vi; người chỉ có quyền tự phục vụ xem đơn của mình */
function visibleEmployee(ctx: Ctx): (employeeId: ID) => boolean {
  if (can(ctx.user, "shift.read")) return (id) => inScope(ctx.scope, employeeTarget(ctx.db, id));
  const me = selfEmployee(ctx);
  return (id) => id === me;
}

function shiftsInLeave(db: Db, l: Pick<LeaveRequest, "employeeId" | "startDate" | "endDate">): ShiftAssignment[] {
  return db.shiftAssignments.filter((a) => a.employeeId === l.employeeId && a.status === "planned" && a.shiftDate >= l.startDate && a.shiftDate <= l.endDate && isPublished(db, a));
}

export function listLeaveRequests(ctx: Ctx, filter: { status?: RequestStatus | "all"; employeeId?: ID } = {}): LeaveRow[] {
  const visible = visibleEmployee(ctx);
  const { db } = ctx;
  const approver = can(ctx.user, "shift.approve");
  return db.leaveRequests
    .filter((l) => visible(l.employeeId) && (!filter.status || filter.status === "all" || l.status === filter.status) && (!filter.employeeId || l.employeeId === filter.employeeId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((l) => {
      const e = db.employees.find((x) => x.id === l.employeeId);
      return {
        id: l.id, employeeId: l.employeeId, employeeName: e?.fullName ?? "", employeeCode: e?.code ?? "",
        siteNames: db.assignments.filter((a) => a.employeeId === l.employeeId && a.endDate === null).map((a) => db.sites.find((s) => s.id === a.siteId)?.name ?? "").join(", "),
        leaveType: l.leaveType, leaveTypeLabel: LEAVE_TYPE_LABEL[l.leaveType], startDate: l.startDate, endDate: l.endDate, reason: l.reason, status: l.status, createdAt: l.createdAt,
        decidedByName: userName(db, l.decidedBy), decisionNote: l.decisionNote, affectedShifts: shiftsInLeave(db, l).length,
        canDecide: approver && l.status === "pending" && l.employeeId !== ctx.user.employeeId && inScope(ctx.scope, employeeTarget(db, l.employeeId)),
        canCancel: l.status === "pending" && l.employeeId === ctx.user.employeeId,
      };
    });
}

export function listSwapRequests(ctx: Ctx, filter: { status?: SwapStatus | "all" } = {}): SwapRow[] {
  const visible = visibleEmployee(ctx);
  const { db } = ctx;
  const approver = can(ctx.user, "shift.approve");
  return db.swapRequests
    .filter((s) => (visible(s.requesterId) || visible(s.toEmployeeId)) && (!filter.status || filter.status === "all" || s.status === filter.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((s) => {
      const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
      const t = db.shiftTemplates.find((x) => x.id === a.shiftTemplateId);
      return {
        id: s.id, requesterId: s.requesterId, requesterName: empName(db, s.requesterId), toEmployeeId: s.toEmployeeId, toEmployeeName: empName(db, s.toEmployeeId),
        siteName: db.sites.find((x) => x.id === a.siteId)?.name ?? "", shiftDate: a.shiftDate, shiftLabel: t ? `${t.code} ${t.startTime}–${t.endTime}` : "",
        reason: s.reason, status: s.status, createdAt: s.createdAt, decisionNote: s.decisionNote,
        canDecide: approver && s.status === "accepted" && inScope(ctx.scope, siteTarget(db, a.siteId)),
        canRespond: s.status === "pending" && s.toEmployeeId === ctx.user.employeeId,
      };
    });
}

export function requestLeave(ctx: Ctx, raw: unknown): ActionResult<LeaveRequest> {
  const me = selfEmployee(ctx);
  const parsed = leaveRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  if (v.startDate < toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { startDate: "Không xin nghỉ cho ngày đã qua" } };
  const clash = db.leaveRequests.find((l) => l.employeeId === me && (l.status === "pending" || l.status === "approved") && l.startDate <= v.endDate && v.startDate <= l.endDate);
  if (clash) return { ok: false, error: `Bạn đã có đơn nghỉ từ ${clash.startDate} đến ${clash.endDate}.` };
  const l: LeaveRequest = { id: nextId("lr"), employeeId: me, ...v, status: "pending", createdAt: toIsoVn(ctx.now), decidedBy: null, decidedAt: null, decisionNote: "" };
  db.leaveRequests.push(l);
  recordAudit(db, { userId: ctx.user.id, action: "leave.request", entityType: "leave_request", entityId: l.id, summary: `Xin nghỉ ${v.startDate} đến ${v.endDate}`, before: null, after: v });
  return { ok: true, data: l };
}

function ownLeave(ctx: Ctx, id: ID): LeaveRequest {
  const me = selfEmployee(ctx);
  const l = ctx.db.leaveRequests.find((x) => x.id === id && x.employeeId === me);
  if (!l) throw new NotFoundError("Không tìm thấy đơn nghỉ.");
  return l;
}

export function cancelLeave(ctx: Ctx, id: ID): ActionResult {
  const l = ownLeave(ctx, id);
  if (l.status !== "pending") return { ok: false, error: "Chỉ hủy được đơn đang chờ duyệt." };
  l.status = "cancelled";
  recordAudit(ctx.db, { userId: ctx.user.id, action: "leave.cancel", entityType: "leave_request", entityId: id, summary: "Hủy đơn nghỉ", before: { status: "pending" }, after: { status: "cancelled" } });
  return { ok: true, data: undefined };
}

/** Duyệt đơn nghỉ: mọi ca đã công bố trong khoảng nghỉ thành vắng, chờ chọn người thay (luật P6) */
export function decideLeave(ctx: Ctx, id: ID, raw: unknown): ActionResult<{ absent: number }> {
  requirePerm(ctx, "shift.approve");
  const { db } = ctx;
  const l = db.leaveRequests.find((x) => x.id === id);
  if (!l) throw new NotFoundError("Không tìm thấy đơn nghỉ.");
  assertEmployeeInScope(ctx, l.employeeId);
  if (l.employeeId === ctx.user.employeeId) return { ok: false, error: "Không tự duyệt đơn của mình." };
  if (l.status !== "pending") return { ok: false, error: "Đơn đã được xử lý." };
  const parsed = decisionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { decision, note } = parsed.data;
  const nowIso = toIsoVn(ctx.now);
  let absent = 0;
  if (decision === "approve") {
    for (const a of shiftsInLeave(db, l).filter((x) => new Date(x.plannedEnd) > ctx.now)) {
      Object.assign(a, { status: "absent", absentAt: nowIso, note: `Nghỉ có đơn: ${LEAVE_TYPE_LABEL[l.leaveType]}` });
      absent++;
    }
  }
  Object.assign(l, { status: decision === "approve" ? "approved" : "rejected", decidedBy: ctx.user.id, decidedAt: nowIso, decisionNote: note });
  recordAudit(db, { userId: ctx.user.id, action: decision === "approve" ? "leave.approve" : "leave.reject", entityType: "leave_request", entityId: id, summary: decision === "approve" ? `Duyệt đơn nghỉ của ${empName(db, l.employeeId)}; ${absent} ca chờ người thay` : `Từ chối đơn nghỉ của ${empName(db, l.employeeId)}`, before: { status: "pending" }, after: { status: l.status, note, absent } });
  return { ok: true, data: { absent } };
}

export function requestSwap(ctx: Ctx, raw: unknown): ActionResult<ShiftSwapRequest> {
  const me = selfEmployee(ctx);
  const parsed = swapRequestSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  const a = db.shiftAssignments.find((x) => x.id === v.fromAssignmentId && x.employeeId === me);
  if (!a || !isPublished(db, a) || a.status !== "planned") throw new NotFoundError("Không tìm thấy ca.");
  if (new Date(a.plannedStart).getTime() - ctx.now.getTime() < SWAP_MIN_LEAD_H * 3_600_000) return { ok: false, error: `Chỉ nhường ca trước giờ vào ca ít nhất ${SWAP_MIN_LEAD_H} giờ. Báo chỉ huy để đánh vắng.` };
  const to = db.employees.find((e) => e.id === v.toEmployeeId);
  if (!to || to.id === me || to.status !== "active" || !db.assignments.some((x) => x.employeeId === to.id && x.siteId === a.siteId && x.endDate === null)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { toEmployeeId: "Chỉ nhường cho đồng nghiệp cùng mục tiêu" } };
  }
  if (db.swapRequests.some((s) => s.fromAssignmentId === a.id && (s.status === "pending" || s.status === "accepted"))) return { ok: false, error: "Ca này đã có đơn nhường đang chờ." };
  const s: ShiftSwapRequest = { id: nextId("sw"), fromAssignmentId: a.id, requesterId: me, toEmployeeId: to.id, reason: v.reason, status: "pending", createdAt: toIsoVn(ctx.now), acceptedAt: null, decidedBy: null, decidedAt: null, decisionNote: "" };
  db.swapRequests.push(s);
  recordAudit(db, { userId: ctx.user.id, action: "swap.request", entityType: "swap_request", entityId: s.id, summary: `Nhường ca ${a.shiftDate} cho ${to.fullName}`, before: null, after: v });
  return { ok: true, data: s };
}

/** Người nhận đồng ý hoặc từ chối nhận ca */
export function respondSwap(ctx: Ctx, id: ID, accept: boolean): ActionResult<ShiftSwapRequest> {
  const me = selfEmployee(ctx);
  const s = ctx.db.swapRequests.find((x) => x.id === id && x.toEmployeeId === me);
  if (!s) throw new NotFoundError("Không tìm thấy đơn nhường ca.");
  if (s.status !== "pending") return { ok: false, error: "Đơn đã được xử lý." };
  Object.assign(s, accept ? { status: "accepted", acceptedAt: toIsoVn(ctx.now) } : { status: "rejected", decisionNote: "Người nhận không nhận ca." });
  recordAudit(ctx.db, { userId: ctx.user.id, action: accept ? "swap.accept" : "swap.decline", entityType: "swap_request", entityId: id, summary: accept ? "Đồng ý nhận ca" : "Không nhận ca", before: { status: "pending" }, after: { status: s.status } });
  return { ok: true, data: s };
}

/** Chỉ huy/quản lý duyệt đổi ca: kiểm lại lịch như khi người nhận có thêm ca này (luật P5) */
export function decideSwap(ctx: Ctx, id: ID, raw: unknown): ActionResult<ShiftSwapRequest> {
  requirePerm(ctx, "shift.approve");
  const { db } = ctx;
  const s = db.swapRequests.find((x) => x.id === id);
  if (!s) throw new NotFoundError("Không tìm thấy đơn nhường ca.");
  const a = db.shiftAssignments.find((x) => x.id === s.fromAssignmentId)!;
  assertSiteInScope(ctx, a.siteId);
  if (s.status === "pending") return { ok: false, error: "Người nhận chưa đồng ý nhận ca." };
  if (s.status !== "accepted") return { ok: false, error: "Đơn đã được xử lý." };
  const parsed = decisionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { decision, note } = parsed.data;
  if (decision === "approve") {
    if (a.status !== "planned") return { ok: false, error: "Ca đã đánh vắng hoặc đã có người thay." };
    const trial = { ...toPlanned(a), id: "thu-doi", employeeId: s.toEmployeeId };
    const blocking = checkFor(db, a.siteId, weekStartOf(a.shiftDate), { add: [trial], removeIds: [a.id] })
      .filter((i) => i.severity === "error" && i.employeeId === s.toEmployeeId);
    if (blocking.length > 0) return { ok: false, error: blocking.map((i) => i.message).join(" ") };
    Object.assign(a, { employeeId: s.toEmployeeId, source: "swap", note: `Nhận ca từ ${empName(db, s.requesterId)}` });
  }
  Object.assign(s, { status: decision === "approve" ? "approved" : "rejected", decidedBy: ctx.user.id, decidedAt: toIsoVn(ctx.now), decisionNote: note });
  recordAudit(db, { userId: ctx.user.id, action: decision === "approve" ? "swap.approve" : "swap.reject", entityType: "swap_request", entityId: id, summary: `${decision === "approve" ? "Duyệt" : "Từ chối"} nhường ca ${a.shiftDate}: ${empName(db, s.requesterId)} → ${empName(db, s.toEmployeeId)}`, before: { status: "accepted" }, after: { status: s.status, note } });
  return { ok: true, data: s };
}

/** Ca của tôi trong tuần, chỉ lịch đã công bố (app bảo vệ) */
export function myShifts(ctx: Ctx, weekStart: ISODate): ShiftAssignment[] {
  const me = selfEmployee(ctx);
  const { db } = ctx;
  return db.shiftAssignments
    .filter((a) => a.employeeId === me && a.shiftDate >= weekStart && a.shiftDate <= addDays(weekStart, 6) && isPublished(db, a))
    .sort((a, b) => a.plannedStart.localeCompare(b.plannedStart));
}
```

**Create** `tests/component/roster-grid.test.tsx`:

```tsx
// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { RosterGrid } from "@/components/shift/roster-grid";
import { RosterIssues } from "@/components/shift/roster-issues";
import { getRosterWeek } from "@/lib/data/rosters";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "../unit/helpers";

const w1 = addDays(weekStartOf(toVnDate(new Date(DEMO_NOW))), 7);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

function setup(onAdd = vi.fn(), onOpen = vi.fn()) {
  const d = getRosterWeek(ctxFor(IDS.users.managerHn), IDS.sites.s1, w1);
  render(<><RosterGrid days={d.days} rows={d.rows} gaps={d.gaps} issues={d.issues} editable={d.editable} today={d.today} onAdd={onAdd} onOpen={onOpen} /><RosterIssues issues={d.issues} /></>);
  return { d, onAdd, onOpen };
}

it("vẽ một chip cho mỗi ca và nhãn ngày dạng T2 14/12", () => {
  const { d } = setup();
  expect(screen.getAllByTestId("chip-ca")).toHaveLength(d.assignments.length);
  expect(screen.getByRole("columnheader", { name: /^T2 \d\d\/12/ })).toBeTruthy();
  expect(screen.getByRole("rowheader", { name: "Ca trống" })).toBeTruthy();
});

it("ô có lỗi có viền đỏ và aria-describedby trỏ tới dòng lỗi", () => {
  const { d } = setup();
  const rest = d.issues.findIndex((i) => i.code === "rest");
  const bad = document.querySelectorAll("td[aria-describedby]");
  expect(bad.length).toBe(2);
  for (const td of bad) {
    expect(td.className).toContain("border-destructive");
    const target = document.getElementById(td.getAttribute("aria-describedby")!.split(" ")[0]!);
    expect(target?.textContent).toContain(d.issues[rest]!.message);
  }
});

it("bấm ô trống gọi xếp ca; bấm chip mở chi tiết; phím mũi tên đi giữa các ô", () => {
  const { d, onAdd, onOpen } = setup();
  const first = d.rows[0]!;
  fireEvent.click(screen.getAllByTestId("chip-ca")[0]!);
  expect(onOpen).toHaveBeenCalledTimes(1);
  const add = screen.getAllByRole("button", { name: new RegExp(`^Xếp ca cho ${first.name}`) });
  fireEvent.click(add[0]!);
  expect(onAdd).toHaveBeenCalledWith(first.employeeId, expect.any(String));
  const cell00 = document.querySelector<HTMLElement>('[data-cell="0-0"] button')!;
  cell00.focus();
  fireEvent.keyDown(cell00, { key: "ArrowRight" });
  expect(document.activeElement?.closest("[data-cell]")?.getAttribute("data-cell")).toBe("0-1");
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(document.activeElement?.closest("[data-cell]")?.getAttribute("data-cell")).toBe("1-1");
});
```

**Create** `tests/e2e/roster.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

// Đồng hồ demo: thứ Năm 10/12/2026 21:32. Tuần sau bắt đầu 14/12; lịch S01 tuần sau là nháp có 1 lỗi.
test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("Phân ca: sửa lỗi nghỉ giữa ca rồi công bố lịch nháp, bảng tổng hiện Đã công bố", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/phan-ca?tuan=2026-12-14");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Nháp");
  await page.getByRole("link", { name: "An Phú Tower" }).click();
  await expect(page.getByRole("button", { name: /Công bố lịch \(1 lỗi\)/ })).toBeDisabled();
  await expect(page.locator("#loi")).toContainText("chỉ nghỉ");
  // Ô lỗi ngày thứ Ba: bấm chip ca, bỏ ca
  await page.locator("td[aria-describedby]").filter({ has: page.getByRole("button", { name: /T3 15\/12/ }) }).getByTestId("chip-ca").first().click();
  await page.getByRole("button", { name: "Bỏ ca" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Bỏ ca" }).click();
  await expect(page.locator("td[aria-describedby]")).toHaveCount(0);
  await page.getByRole("button", { name: "Công bố lịch" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("cảnh báo");
  await page.getByRole("alertdialog").getByRole("button", { name: "Công bố" }).click();
  await expect(page.getByText("Đã công bố", { exact: true }).first()).toBeVisible();
  await page.goto("/phan-ca?tuan=2026-12-14");
  await expect(page.getByRole("row", { name: /An Phú Tower/ })).toContainText("Đã công bố");
});

test("Đơn nghỉ → thay người: ca vắng chưa thay giảm 1", async ({ page }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/phan-ca");
  await expect(page.getByTestId("kpi-vang")).toContainText("1");
  await page.locator("#ca-vang").getByRole("link").first().click();
  await page.getByRole("button", { name: /vắng/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Chọn .* thay ca$/ }).first().click();
  await expect(page.getByText(/đã nhận ca thay/)).toBeVisible();
  await page.goto("/phan-ca");
  await expect(page.getByTestId("kpi-vang")).toContainText("0");
});

test("Đơn nghỉ: chỉ huy từ chối phải ghi lý do", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/phan-ca/don");
  await page.getByRole("button", { name: /^Từ chối đơn nghỉ/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Từ chối" }).click();
  await expect(page.getByRole("dialog")).toContainText("Ghi lý do từ chối");
  await page.getByRole("dialog").getByLabel("Lý do từ chối").fill("Tuần này mục tiêu thiếu người");
  await page.getByRole("dialog").getByRole("button", { name: "Từ chối" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
```

**Create** `tests/unit/rosters-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { assignReplacement, checkFor, copyPreviousWeek, getRosterWeek, listRosterWeeks, markAbsent, openAbsences, publishRoster, removeAssignment, replacementCandidates, saveAssignment } from "@/lib/data/rosters";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const today = toVnDate(new Date(DEMO_NOW));
const w0 = weekStartOf(today), w1 = addDays(w0, 7), w2 = addDays(w0, 14);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("rosters (P1) phạm vi", () => {
  it("quản lý HN chỉ thấy mục tiêu HN; bảo vệ không xem được", () => {
    expect(listRosterWeeks(ctxFor(U.managerHn), w0).map((r) => r.siteId)).toEqual([S.s1, S.s2, S.s3]);
    expect(() => listRosterWeeks(ctxFor(U.guardS1), w0)).toThrow(ForbiddenError);
    expect(() => getRosterWeek(ctxFor(U.managerHn), S.s4, w0)).toThrow(ForbiddenError);
  });
  it("bảng tuần sau: S01 nháp có lỗi, mục tiêu khác đã công bố", () => {
    const rows = listRosterWeeks(ctxFor(U.admin), w1);
    expect(rows.find((r) => r.siteId === S.s1)).toMatchObject({ status: "draft", errors: 1 });
    expect(rows.filter((r) => r.siteId !== S.s1).every((r) => r.status === "published" && r.errors === 0)).toBe(true);
  });
});

describe("rosters (P2) lịch đã công bố", () => {
  it("không xếp thêm ca vào lịch đã công bố", () => {
    const res = saveAssignment(ctxFor(U.managerHn), S.s1, { employeeId: "e-0005", shiftTemplateId: DOT3.shiftTemplates.s, shiftDate: addDays(today, 1), note: "" });
    expect(res).toEqual({ ok: false, error: "Lịch đã công bố. Đánh vắng và chọn người thay." });
  });
});

describe("rosters (P3) công bố", () => {
  it("bị chặn bởi lỗi nghỉ giữa ca; sửa xong còn cảnh báo phải xác nhận", () => {
    const ctx = ctxFor(U.managerHn);
    const detail = getRosterWeek(ctx, S.s1, w1);
    const rosterId = detail.roster!.id;
    expect(publishRoster(ctx, rosterId, { acceptWarnings: true })).toMatchObject({ ok: false, error: "Còn 1 lỗi phải sửa trước khi công bố." });
    const rest = detail.issues.find((i) => i.code === "rest")!;
    const tue = rest.shiftIds.map((id) => detail.assignments.find((a) => a.id === id)!).find((a) => a.shiftDate === addDays(w1, 1))!;
    expect(removeAssignment(ctx, tue.id).ok).toBe(true);
    expect(publishRoster(ctx, rosterId, { acceptWarnings: false })).toMatchObject({ ok: false, error: expect.stringContaining("cảnh báo") });
    expect(publishRoster(ctx, rosterId, { acceptWarnings: true }).ok).toBe(true);
    expect(getDb().audit.filter((a) => a.action === "roster.publish" && a.entityId === rosterId)).toHaveLength(1);
    expect(listRosterWeeks(ctx, w1).find((r) => r.siteId === S.s1)!.status).toBe("published");
  });

  it("xếp một người đang trực S02 vào S01 cùng giờ: lỗi trùng hiện ở cả hai lịch", () => {
    const db = getDb();
    const other = db.shiftAssignments.find((a) => a.siteId === S.s2 && a.shiftDate === addDays(w1, 2) && a.status === "planned")!;
    const res = saveAssignment(ctxFor(U.managerHn), S.s1, { employeeId: other.employeeId, shiftTemplateId: other.shiftTemplateId, shiftDate: other.shiftDate, note: "" });
    expect(res.ok).toBe(true);
    for (const site of [S.s1, S.s2]) expect(checkFor(db, site, w1).some((i) => i.code === "overlap" && i.employeeId === other.employeeId), site).toBe(true);
  });
});

describe("rosters (P4) sao chép tuần trước", () => {
  it("chép đủ ca vào tuần trống, bỏ người đã nghỉ việc; tuần đã có ca thì báo lỗi", () => {
    const db = getDb();
    const ctx = ctxFor(U.managerHn);
    const prev = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.shiftDate >= w1 && a.shiftDate < w2 && a.status !== "replaced");
    const leaver = prev[0]!.employeeId;
    db.employees.find((e) => e.id === leaver)!.status = "terminated";
    const skipped = prev.filter((a) => a.employeeId === leaver).length;
    const res = copyPreviousWeek(ctx, S.s2, w2);
    expect(res).toEqual({ ok: true, data: { copied: prev.length - skipped, skipped } });
    const copied = db.shiftAssignments.filter((a) => a.siteId === S.s2 && a.shiftDate >= w2);
    expect(copied.every((a) => a.source === "copied" && a.employeeId !== leaver)).toBe(true);
    expect(copyPreviousWeek(ctx, S.s2, w2)).toMatchObject({ ok: false, error: "Tuần này đã có ca. Chỉ sao chép vào tuần trống." });
  });
});

describe("rosters (P7) thay người", () => {
  const absentId = () => getDb().shiftAssignments.find((a) => a.siteId === S.s3 && a.status === "absent")!.id;

  it("ứng viên không vướng lỗi, người cùng mục tiêu đứng trước", () => {
    const list = replacementCandidates(ctxFor(U.managerHn), absentId());
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((c) => c.blocking.length === 0)).toBe(true);
    const firstOutsider = list.findIndex((c) => !c.member);
    if (firstOutsider >= 0) expect(list.slice(firstOutsider).every((c) => !c.member)).toBe(true);
    expect(list[0]!.member).toBe(true);
  });

  it("chọn người thay: ca cũ thành 'đã thay', ca mới trỏ về ca cũ, một dòng nhật ký", () => {
    const ctx = ctxFor(U.managerHn);
    const id = absentId();
    const pick = replacementCandidates(ctx, id)[0]!;
    const res = assignReplacement(ctx, id, pick.employeeId);
    expect(res.ok).toBe(true);
    const db = getDb();
    expect(db.shiftAssignments.find((a) => a.id === id)).toMatchObject({ status: "replaced" });
    expect(res.ok && res.data).toMatchObject({ source: "replacement", replacesAssignmentId: id, employeeId: pick.employeeId, status: "planned" });
    expect(db.audit.filter((a) => a.action === "shift.replace" && a.entityId === id)).toHaveLength(1);
    expect(assignReplacement(ctx, id, pick.employeeId).ok).toBe(false);
  });

  it("đánh vắng cần lý do; ca đã vắng không đánh lại", () => {
    const db = getDb();
    const ctx = ctxFor(U.commanderS1);
    const a = db.shiftAssignments.find((x) => x.siteId === S.s1 && x.status === "planned" && x.shiftDate === addDays(today, 2))!;
    expect(markAbsent(ctx, a.id, "ốm")).toMatchObject({ ok: false, fieldErrors: { note: expect.any(String) } });
    expect(markAbsent(ctx, a.id, "Báo ốm qua điện thoại").ok).toBe(true);
    expect(markAbsent(ctx, a.id, "Báo ốm qua điện thoại").ok).toBe(false);
  });
});

describe("rosters (P8) ca vắng chưa thay", () => {
  it("ca vắng S03 quá 24 giờ chưa có người thay", () => {
    const list = openAbsences(ctxFor(U.managerHn));
    expect(list.map((x) => [x.assignment.siteId, x.overdue])).toEqual([[S.s3, true]]);
    expect(openAbsences(ctxFor(U.commanderS1))).toEqual([]);
  });
});
```

**Create** `tests/unit/shift-requests-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { decideLeave, decideSwap, listLeaveRequests, listSwapRequests, myShifts, requestLeave, requestSwap, respondSwap } from "@/lib/data/shift-requests";
import { addDays, toIsoVn, toVnDate, weekStartOf } from "@/lib/domain/time";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const now = new Date(DEMO_NOW);
const today = toVnDate(now);
const w0 = weekStartOf(today), w1 = addDays(w0, 7);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

function pendingLeave(employeeId: string, from: string, to: string) {
  const l = { id: `lr-t-${employeeId}`, employeeId, leaveType: "personal" as const, startDate: from, endDate: to, reason: "Việc gia đình gấp", status: "pending" as const, createdAt: toIsoVn(now), decidedBy: null, decidedAt: null, decisionNote: "" };
  getDb().leaveRequests.push(l);
  return l.id;
}

describe("shift-requests (P6) đơn nghỉ", () => {
  it("không xin nghỉ ngày đã qua", () => {
    const res = requestLeave(ctxFor(U.guardS1), { leaveType: "annual", startDate: addDays(today, -1), endDate: today, reason: "Về quê có việc" });
    expect(res).toMatchObject({ ok: false, fieldErrors: { startDate: "Không xin nghỉ cho ngày đã qua" } });
    expect(requestLeave(ctxFor(U.guardS1), { leaveType: "annual", startDate: addDays(today, 20), endDate: addDays(today, 21), reason: "Về quê có việc" }).ok).toBe(true);
  });

  it("duyệt: mọi ca đã công bố trong khoảng thành vắng với giờ đánh vắng là bây giờ; từ chối phải ghi lý do", () => {
    const db = getDb();
    const a = db.shiftAssignments.find((x) => x.siteId === S.s2 && x.status === "planned" && x.shiftDate === addDays(today, 2))!;
    const id = pendingLeave(a.employeeId, addDays(today, 1), addDays(today, 3));
    const ctx = ctxFor(U.managerHn);
    const affected = db.shiftAssignments.filter((x) => x.employeeId === a.employeeId && x.status === "planned" && x.shiftDate >= addDays(today, 1) && x.shiftDate <= addDays(today, 3));
    expect(decideLeave(ctx, id, { decision: "reject", note: "" })).toMatchObject({ ok: false, fieldErrors: { note: expect.any(String) } });
    expect(decideLeave(ctx, id, { decision: "approve", note: "" })).toEqual({ ok: true, data: { absent: affected.length } });
    expect(affected.every((x) => x.status === "absent" && x.absentAt === toIsoVn(now))).toBe(true);
    expect(listLeaveRequests(ctx, { status: "approved" }).some((l) => l.id === id)).toBe(true);
  });

  it("chỉ huy S01 không duyệt được đơn của người S04", () => {
    const id = pendingLeave("e-0027", addDays(today, 3), addDays(today, 3));
    expect(() => decideLeave(ctxFor(U.commanderS1), id, { decision: "approve", note: "" })).toThrow(ForbiddenError);
    expect(listLeaveRequests(ctxFor(U.commanderS1)).some((l) => l.id === id)).toBe(false);
  });

  it("bảo vệ chỉ thấy đơn của mình", () => {
    expect(listLeaveRequests(ctxFor(U.guardS1)).every((l) => l.employeeId === "e-0002")).toBe(true);
  });
});

describe("shift-requests (P5) nhường ca", () => {
  it("ca còn dưới 12 giờ thì không nhường được", () => {
    const db = getDb();
    db.swapRequests.find((s) => s.id === "sw-02")!.status = "cancelled";
    const a = db.shiftAssignments.filter((x) => x.employeeId === "e-0002" && x.status === "planned" && Date.parse(x.plannedStart) > now.getTime())
      .filter((x) => db.rosters.find((r) => r.id === x.rosterId)!.status === "published" && !db.swapRequests.some((s) => s.fromAssignmentId === x.id && s.status !== "cancelled"))
      .sort((p, q) => p.plannedStart.localeCompare(q.plannedStart))[0]!;
    const late = { ...ctxFor(U.guardS1), now: new Date(Date.parse(a.plannedStart) - 11 * 3_600_000) };
    expect(requestSwap(late, { fromAssignmentId: a.id, toEmployeeId: "e-0005", reason: "Có việc gia đình" })).toMatchObject({ ok: false, error: expect.stringContaining("12 giờ") });
    const early = { ...ctxFor(U.guardS1), now: new Date(Date.parse(a.plannedStart) - 13 * 3_600_000) };
    expect(requestSwap(early, { fromAssignmentId: a.id, toEmployeeId: "e-0005", reason: "Có việc gia đình" }).ok).toBe(true);
    expect(requestSwap(early, { fromAssignmentId: a.id, toEmployeeId: "e-0023", reason: "Có việc gia đình" })).toMatchObject({ ok: false });
  });

  it("người nhận đồng ý; duyệt khi người nhận có ca trùng thì báo lỗi lịch; hợp lệ thì đổi người trực", () => {
    const db = getDb();
    const sw = db.swapRequests.find((s) => s.id === "sw-01")!;
    const shift = db.shiftAssignments.find((a) => a.id === sw.fromAssignmentId)!;
    expect(decideSwap(ctxFor(U.admin), sw.id, { decision: "approve", note: "" })).toMatchObject({ ok: false, error: "Người nhận chưa đồng ý nhận ca." });
    expect(respondSwap(ctxFor(U.guardS4), sw.id, true).ok).toBe(true);
    expect(sw.status).toBe("accepted");
    const clash = { ...shift, id: "sa-clash", siteId: S.s5, employeeId: sw.toEmployeeId, rosterId: db.rosters.find((r) => r.siteId === S.s5 && r.weekStart === weekStartOf(shift.shiftDate))!.id };
    db.shiftAssignments.push(clash);
    expect(decideSwap(ctxFor(U.admin), sw.id, { decision: "approve", note: "" })).toMatchObject({ ok: false, error: expect.stringContaining("trùng giờ") });
    db.shiftAssignments.splice(db.shiftAssignments.indexOf(clash), 1);
    expect(decideSwap(ctxFor(U.admin), sw.id, { decision: "approve", note: "" }).ok).toBe(true);
    expect(shift).toMatchObject({ employeeId: sw.toEmployeeId, source: "swap" });
  });

  it("chỉ huy S01 duyệt đơn đã được nhận ở S01; danh sách hiện nút duyệt", () => {
    const ctx = ctxFor(U.commanderS1);
    expect(listSwapRequests(ctx).find((s) => s.id === "sw-02")!.canDecide).toBe(true);
    expect(decideSwap(ctx, "sw-02", { decision: "approve", note: "" }).ok).toBe(true);
    expect(() => decideSwap(ctx, "sw-01", { decision: "approve", note: "" })).toThrow(ForbiddenError);
  });
});

describe("shift-requests ca của tôi", () => {
  it("chỉ ca của mình và chỉ lịch đã công bố", () => {
    const db = getDb();
    const mine = myShifts(ctxFor(U.guardS1), w1);
    expect(mine.every((a) => a.employeeId === "e-0002")).toBe(true);
    expect(mine).toHaveLength(0); // lịch S01 tuần sau còn nháp
    expect(db.shiftAssignments.some((a) => a.employeeId === "e-0002" && a.shiftDate >= w1)).toBe(true);
    expect(myShifts(ctxFor(U.guardS1), w0).length).toBeGreaterThan(0);
    expect(() => myShifts(ctxFor(U.managerHn), w0)).toThrow(ForbiddenError);
  });
});
```

---

### Task 3: Chấm công web

**Model gợi ý:** Opus. **Cổng e2e:** 3153. **Worktree:** `.superpowers/wt/d3-3`.

**Files:**
- Modify (thay thân): `src/lib/data/attendance.ts`; `src/components/employee/shift-section.tsx`
- Create: `src/app/(admin)/cham-cong/{page.tsx,actions.ts,record-sheet.tsx,manual-dialog.tsx,attendance-status.ts,bang-cong/[employeeId]/page.tsx}`
- Test: `tests/unit/attendance-data.test.ts`, `tests/e2e/attendance.spec.ts`

**Interfaces:**
- Consumes: `splitMinutes`, `attendanceExceptions`, `sumMinutes`, `holidaySet`, `assertPeriodOpen`, `PayrollLockedError`, schema `attendanceManualSchema`, `attendanceEditSchema`, `decisionSchema`.
- Produces (`attendance.ts`): `listAttendance(ctx, filter): AttendanceRow[]` (kèm `exceptions`, tên, ca kế hoạch), `getAttendance(ctx, id)`, `timesheet(ctx, employeeId, periodCode): Timesheet`, `currentShiftFor(ctx): { assignment: ShiftAssignment | null; record: AttendanceRecord | null; canCheckIn: boolean; reason: string | null }`, `checkIn(ctx): ActionResult<AttendanceRecord>`, `checkOut(ctx): ActionResult<AttendanceRecord>`, `recordManual(ctx, input)`, `editTimes(ctx, id, input)`, `approveTime(ctx, ids: ID[])`, `approvePay(ctx, ids: ID[])`, `rejectRecords(ctx, ids, reason)`, `returnToTime(ctx, ids, note)`, `listPayableRecords(db, period): AttendanceRecord[]` (bản `pay_approved` có `workDate` trong kỳ; Task 4 dùng), `pendingInPeriod(db, period): AttendanceRecord[]` (Task 4 dùng cho kiểm trước khi khóa).
- Quyền: `attendance.read` đọc trong phạm vi; `attendance.self` cho `currentShiftFor`, `checkIn`, `checkOut`; `attendance.record` chấm hộ/sửa; `approve_time`, `approve_pay` theo bước.

- [x] **Step 1: Test data trượt** (`attendance-data.test.ts`):
  1. (C5) `checkIn` của `guardS1` lúc 31 phút trước ca → lỗi "Chưa tới giờ vào ca"; 30 phút trước → tạo `open`, `method = app`; gọi lại → lỗi "Bạn đã vào ca".
  2. (C5, Q8) bảo vệ không có ca hôm nay → `canCheckIn = false`, `reason = "Hôm nay bạn không có ca."`.
  3. (C1) `checkOut` sau ca đêm 18:07–06:30 → `minutes = { regular: 233, night: 480, overtime: 30, holiday: 0 }`, `lateMinutes = 7`, trạng thái `pending`.
  4. (C7) `recordManual` thiếu lý do → lỗi; đủ → `method = commander`, `recordedBy` = chỉ huy; người ngoài phạm vi → `ForbiddenError`.
  5. (C8) `editTimes` khi `time_approved` → lỗi; khi `pending` → phút tính lại, audit có `before`/`after`.
  6. (C9) chỉ huy `approveTime` bản của chính mình → lỗi "Không tự duyệt công của mình". Lô có một bản lỗi thì cả lô không đổi và trả danh sách lỗi.
  7. (C8) `approvePay` bản `pending` → lỗi "Cần duyệt công trước"; `returnToTime` → `pending` + `returnNote`.
  8. (C10) mọi hàm ghi trên bản thuộc kỳ trước (đã khóa trong seed) → `PayrollLockedError`.
  9. (C4) `listAttendance` lọc `exception=missing_checkout` có bản `open` quá 2 giờ sau ca khi tua đồng hồ.
  10. `timesheet` tổng giờ 4 nhóm bằng `sumMinutes` của bản không `rejected`.
- [x] **Step 2: Cài đặt** `attendance.ts`. `workDate` = ngày VN của `plannedStart` (có ca) hoặc của `checkInAt` (không ca). Giờ vào/ra ghi `getNow()` (server), không nhận giờ từ client.
- [x] **Step 3: Trang** `/cham-cong` (spec Đợt 3 mục 6.2; nút chính "Chấm hộ"; thanh hàng loạt hiện khi chọn dòng, mỗi nút chỉ hiện khi người dùng có quyền bước đó), sheet bản ghi, `/cham-cong/bang-cong/[employeeId]?ky=`. `shift-section.tsx` trên hồ sơ: 7 ca gần nhất + 7 bản chấm công gần nhất, liên kết "Xem bảng công".
- [x] **Step 4: E2E** `tests/e2e/attendance.spec.ts`: chấm hộ → duyệt công (chỉ huy) → duyệt lương (kế toán) → trả lại → duyệt lại; kiểm bảng công đổi tổng giờ. (Vào/ra ca trên app để Task 5.)
- [x] **Step 5: Gate (3153), commit** `feat(dot-3): chấm công web`.

#### Đã dựng: chệch khỏi plan

- E2E chọn trạng thái bằng `selectOption` theo nhãn, không theo giá trị nội bộ.

#### Code đầy đủ Task 3

Commit `a6cf939` trên nhánh `feat/dot-3`. 11 file mới, 2 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Create** `src/app/(admin)/cham-cong/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { approvePay, approveTime, editTimes, recordManual, rejectRecords, returnToTime } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function recordManualAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => recordManual(ctx, values))); }
export async function editTimesAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => editTimes(ctx, id, values))); }
export async function approveTimeAction(ids: string[]) { return done(await withCtx((ctx) => approveTime(ctx, ids))); }
export async function approvePayAction(ids: string[]) { return done(await withCtx((ctx) => approvePay(ctx, ids))); }
export async function rejectAction(ids: string[], values: Record<string, unknown>) { return done(await withCtx((ctx) => rejectRecords(ctx, ids, values))); }
export async function returnAction(ids: string[], values: Record<string, unknown>) { return done(await withCtx((ctx) => returnToTime(ctx, ids, values))); }
```

**Create** `src/app/(admin)/cham-cong/attendance-status.ts`:

```ts
import type { ChipMeta } from "@/components/patterns/business-status";
import type { AttendanceMinutes, AttendanceStatus } from "@/lib/domain/types";

export const ATTENDANCE_STATUS_META: Record<AttendanceStatus, ChipMeta> = {
  open: { label: "Đang trong ca", tone: "upcoming" }, pending: { label: "Chờ duyệt công", tone: "pending-sync" }, time_approved: { label: "Chờ duyệt lương", tone: "late" },
  pay_approved: { label: "Đã duyệt lương", tone: "on-time" }, rejected: { label: "Từ chối", tone: "missed" },
};
export const METHOD_LABEL = { app: "App", commander: "Chỉ huy chấm hộ" } as const;
/** "7 giờ 30" */
export function hoursLabel(min: number): string {
  const h = Math.floor(min / 60), m = min % 60;
  return m === 0 ? `${h} giờ` : `${h} giờ ${String(m).padStart(2, "0")}`;
}
export const MINUTE_GROUPS: { key: keyof AttendanceMinutes; label: string }[] = [
  { key: "regular", label: "Thường" }, { key: "night", label: "Đêm" }, { key: "overtime", label: "Làm thêm" }, { key: "holiday", label: "Lễ" },
];
```

**Create** `src/app/(admin)/cham-cong/attendance-table.tsx`:

```tsx
"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { DataTable } from "@/components/patterns/data-table";
import { Field } from "@/components/patterns/field";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { EXCEPTION_LABEL, type AttendanceRow } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";
import { formatDate, formatTime } from "@/lib/domain/format";
import { approvePayAction, approveTimeAction, rejectAction, returnAction } from "./actions";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL } from "./attendance-status";
import { RecordSheet } from "./record-sheet";

const columns: ColumnDef<AttendanceRow, unknown>[] = [
  { accessorKey: "employeeName", header: "Nhân viên", meta: { label: "Nhân viên" }, enableHiding: false, cell: ({ row: { original: r } }) => <span><span className="block font-medium">{r.employeeName}</span><span className="text-xs text-muted-foreground">{r.employeeCode}</span></span> },
  { accessorKey: "siteName", header: "Mục tiêu", meta: { label: "Mục tiêu" } },
  { accessorKey: "workDate", header: "Ngày", meta: { label: "Ngày" }, cell: ({ row: { original: r } }) => formatDate(r.workDate) },
  { accessorKey: "shiftLabel", header: "Ca", meta: { label: "Ca" }, cell: ({ row: { original: r } }) => r.shiftLabel ?? "Không gắn ca" },
  { id: "gio", header: "Vào – ra", meta: { label: "Vào – ra" }, cell: ({ row: { original: r } }) => <span className="tabular-nums">{formatTime(r.checkInAt)} – {r.checkOutAt ? formatTime(r.checkOutAt) : "…"}</span> },
  { accessorKey: "totalMinutes", header: "Giờ công", meta: { label: "Giờ công", numeric: true }, cell: ({ row: { original: r } }) => hoursLabel(r.totalMinutes) },
  { accessorKey: "method", header: "Cách chấm", meta: { label: "Cách chấm" }, cell: ({ row: { original: r } }) => METHOD_LABEL[r.method] },
  { id: "ngoai-le", header: "Ngoại lệ", meta: { label: "Ngoại lệ" }, cell: ({ row: { original: r } }) => (r.exceptions.length ? <span className="whitespace-normal text-status-late-fg">{r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ")}</span> : "—") },
  { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...ATTENDANCE_STATUS_META[r.status]} /> },
];

function ReasonButton({ label, title, field, run, onDone }: { label: string; title: string; field: string; run: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; onDone: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline">{label}</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Người chấm công sẽ thấy ghi chú này.</DialogDescription></DialogHeader>
        <Field label={field} htmlFor="ly-do-lo" required error={error}><Textarea id="ly-do-lo" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
          <Button disabled={pending} onClick={() => start(async () => {
            const res = await run({ reason });
            if (!res.ok) { setError(res.fieldErrors?.reason ?? res.error); return; }
            toast.success("Đã cập nhật"); setOpen(false); onDone(); router.refresh();
          })}>{label}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AttendanceTable({ rows, can }: { rows: AttendanceRow[]; can: { record: boolean; approveTime: boolean; approvePay: boolean } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const step = (run: () => Promise<ActionResult<{ count: number }>>, clear: () => void) => start(async () => {
    const res = await run();
    if (!res.ok) { toast.error(res.error, { duration: 10_000 }); return; }
    toast.success(`Đã cập nhật ${res.data.count} bản`); clear(); router.refresh();
  });
  const bulk = can.approveTime || can.approvePay;
  return (
    <DataTable<AttendanceRow> tableId="cham-cong" label="Bản chấm công" data={rows} columns={columns} getRowId={(r) => r.id} getSearchText={(r) => `${r.employeeName} ${r.employeeCode} ${r.siteName}`}
      searchPlaceholder="Tìm nhân viên, mục tiêu" previewTitle={(r) => `${r.employeeName} · ${formatDate(r.workDate)}`} renderPreview={(r) => <RecordSheet row={r} canEdit={can.record} />}
      facets={[{ columnId: "status", title: "Trạng thái", options: Object.entries(ATTENDANCE_STATUS_META).map(([value, m]) => ({ value, label: m.label })) }]}
      bulkActions={bulk ? (sel, clear) => {
        const ids = sel.map((r) => r.id);
        return (<>
          {can.approveTime && <Button size="sm" disabled={pending} onClick={() => step(() => approveTimeAction(ids), clear)}>Duyệt công</Button>}
          {can.approvePay && <Button size="sm" disabled={pending} onClick={() => step(() => approvePayAction(ids), clear)}>Duyệt lương</Button>}
          {can.approveTime && <ReasonButton label="Từ chối" title={`Từ chối ${ids.length} bản chấm công`} field="Lý do từ chối" run={(v) => rejectAction(ids, v)} onDone={clear} />}
          {can.approvePay && <ReasonButton label="Trả lại" title={`Trả lại ${ids.length} bản về bước duyệt công`} field="Chỗ cần kiểm lại" run={(v) => returnAction(ids, v)} onDone={clear} />}
        </>);
      } : undefined} />
  );
}
```

**Create** `src/app/(admin)/cham-cong/bang-cong/[employeeId]/page.tsx`:

```tsx
import Link from "next/link";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { EXCEPTION_LABEL, timesheet } from "@/lib/data/attendance";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { formatDate, formatTime } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL, MINUTE_GROUPS } from "../../attendance-status";

export const metadata = { title: "Bảng công" };

export default async function TimesheetPage({ params, searchParams }: { params: Promise<{ employeeId: string }>; searchParams: Promise<{ ky?: string }> }) {
  const [{ employeeId }, { ky }] = await Promise.all([params, searchParams]);
  const ctx = await getCtx("attendance.read");
  const code = ky ?? toVnDate(ctx.now).slice(0, 7);
  const t = guardPage(() => timesheet(ctx, decodeURIComponent(employeeId), code));
  const stateLabel = { none: "chưa mở kỳ lương", open: "kỳ lương đang mở", calculated: "kỳ lương đã tính", locked: "kỳ lương đã khóa" }[t.period.status];
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/cham-cong" className="text-accent-foreground hover:underline">Chấm công</Link><span className="text-muted-foreground"> / Bảng công</span></nav>
      <PageHeader title={`Bảng công ${t.employeeName}`} description={`${t.employeeCode} · ${formatDate(t.period.startDate)} – ${formatDate(t.period.endDate)} · ${stateLabel}`} />
      <UrlSelect param="ky" label="Kỳ" value={code} options={t.periods.map((p) => ({ value: p, label: `Tháng ${p.slice(5, 7)}/${p.slice(0, 4)}` }))} />
      <KpiStrip label="Tổng giờ trong kỳ (không tính bản bị từ chối)" items={[
        { id: "tong", label: "Tổng giờ", value: hoursLabel(t.totalMinutes), primary: true },
        ...MINUTE_GROUPS.map((g) => ({ id: g.key, label: `Giờ ${g.label.toLowerCase()}`, value: hoursLabel(t.totals[g.key]) })),
      ]} />
      <SimpleTable caption="Các lần chấm công trong kỳ" columns={["Ngày", "Mục tiêu", "Ca", "Vào – ra", "Thường", "Đêm", "Làm thêm", "Lễ", "Ngoại lệ", "Cách chấm", "Trạng thái"]} empty="Chưa có lần chấm công nào trong kỳ."
        rows={t.rows.map((r) => ({ key: r.id, cells: [
          formatDate(r.workDate), r.siteName, r.shiftLabel ?? "Không gắn ca", `${formatTime(r.checkInAt)} – ${r.checkOutAt ? formatTime(r.checkOutAt) : "…"}`,
          ...MINUTE_GROUPS.map((g) => hoursLabel(r.minutes[g.key])), r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ") || "—", METHOD_LABEL[r.method],
          <StatusChip key="s" {...ATTENDANCE_STATUS_META[r.status]} />,
        ] }))} />
    </>
  );
}
```

**Create** `src/app/(admin)/cham-cong/manual-dialog.tsx`:

```tsx
"use client";
import { ClipboardPen } from "lucide-react";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { recordManualAction } from "./actions";

export interface ManualOptions {
  employees: { value: string; label: string }[]; sites: { value: string; label: string }[]; shifts: { value: string; label: string }[]; today: string;
}

/** Chấm hộ (luật C7): chỉ huy ghi giờ vào/ra thay bảo vệ, bắt buộc lý do */
export function ManualDialog({ options }: { options: ManualOptions }) {
  return (
    <FormDialog title="Chấm hộ" description="Dùng khi bảo vệ không chấm được trên app. Bản chấm hộ ghi tên người chấm và lý do." size="sheet"
      trigger={<Button><ClipboardPen aria-hidden className="size-4" />Chấm hộ</Button>}>
      <SchemaForm schemaKey="attendanceManual" submitLabel="Lưu bản chấm công" successMessage="Đã chấm hộ" action={recordManualAction}
        defaults={{ employeeId: "", siteId: options.sites[0]?.value ?? "", shiftAssignmentId: "", checkInDate: options.today, checkInTime: "", checkOutDate: options.today, checkOutTime: "", reason: "" }}
        fields={[
          { name: "employeeId", label: "Nhân viên", type: "select", required: true, span: 6, options: [{ value: "", label: "Chọn nhân viên" }, ...options.employees] },
          { name: "siteId", label: "Mục tiêu", type: "select", required: true, span: 6, options: options.sites },
          { name: "shiftAssignmentId", label: "Ca", type: "select", span: 6, hint: "Bỏ trống nếu làm ngoài lịch.", options: [{ value: "", label: "Không gắn ca" }, ...options.shifts] },
          { name: "checkInDate", label: "Ngày vào", type: "date", required: true },
          { name: "checkInTime", label: "Giờ vào", type: "text", required: true, hint: "Dạng 18:05", inputMode: "numeric" },
          { name: "checkOutDate", label: "Ngày ra", type: "date", required: true },
          { name: "checkOutTime", label: "Giờ ra", type: "text", required: true, hint: "Dạng 06:10", inputMode: "numeric" },
          { name: "reason", label: "Lý do chấm hộ", type: "textarea", required: true },
        ]} />
    </FormDialog>
  );
}
```

**Create** `src/app/(admin)/cham-cong/page.tsx`:

```tsx
import { KpiStrip } from "@/components/patterns/kpi-card";
import { PageHeader } from "@/components/patterns/page-header";
import { UrlDate, UrlSelect } from "@/components/patterns/url-filters";
import { EXCEPTION_LABEL, listAttendance, type AttendanceFilter } from "@/lib/data/attendance";
import { getCtx } from "@/lib/data/context";
import { employeesInScope, sitesInScope } from "@/lib/data/scope";
import type { AttendanceException } from "@/lib/domain/attendance";
import { can } from "@/lib/domain/permissions";
import { addDays, isRealDate, toVnDate } from "@/lib/domain/time";
import type { AttendanceStatus } from "@/lib/domain/types";
import { AttendanceTable } from "./attendance-table";
import { ATTENDANCE_STATUS_META } from "./attendance-status";
import { ManualDialog } from "./manual-dialog";

export const metadata = { title: "Chấm công" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; mt?: string; tt?: string; nl?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("attendance.read");
  const today = toVnDate(ctx.now);
  const from = sp.tu && isRealDate(sp.tu) ? sp.tu : addDays(today, -6);
  const to = sp.den && isRealDate(sp.den) ? sp.den : today;
  const sites = sitesInScope(ctx.db, ctx.scope);
  const filter: AttendanceFilter = {
    from, to, siteId: sites.some((s) => s.id === sp.mt) ? sp.mt : undefined,
    status: sp.tt && sp.tt in ATTENDANCE_STATUS_META ? (sp.tt as AttendanceStatus) : undefined,
    exception: sp.nl && sp.nl in EXCEPTION_LABEL ? (sp.nl as AttendanceException) : undefined,
  };
  const rows = listAttendance(ctx, filter);
  const count = (s: AttendanceStatus) => rows.filter((r) => r.status === s).length;
  const canRecord = can(ctx.user, "attendance.record");
  const shifts = canRecord ? ctx.db.shiftAssignments.filter((a) => a.status === "planned" && a.shiftDate >= addDays(today, -3) && a.shiftDate <= today && sites.some((s) => s.id === a.siteId)
    && !ctx.db.attendance.some((r) => r.shiftAssignmentId === a.id && r.status !== "rejected")).map((a) => {
    const e = ctx.db.employees.find((x) => x.id === a.employeeId);
    const t = ctx.db.shiftTemplates.find((x) => x.id === a.shiftTemplateId);
    return { value: a.id, label: `${e?.fullName ?? ""} · ${a.shiftDate.slice(8, 10)}/${a.shiftDate.slice(5, 7)} · ${t?.code ?? ""} ${t?.startTime ?? ""}–${t?.endTime ?? ""}` };
  }) : [];
  return (
    <>
      <PageHeader title="Chấm công" description="Bảo vệ vào/ra ca trên app. Chỉ huy duyệt công, kế toán duyệt lương. Bấm một dòng để xem chi tiết."
        actions={canRecord ? <ManualDialog options={{
          today, shifts, sites: sites.map((s) => ({ value: s.id, label: s.name })),
          employees: employeesInScope(ctx.db, ctx.scope).filter((e) => e.status !== "terminated").map((e) => ({ value: e.id, label: `${e.fullName} (${e.code})` })),
        }} /> : undefined} />
      <div className="flex flex-wrap items-end gap-3">
        <UrlDate param="tu" label="Từ ngày" value={from} />
        <UrlDate param="den" label="Đến ngày" value={to} />
        <UrlSelect param="mt" label="Mục tiêu" value={filter.siteId ?? ""} allLabel="Mọi mục tiêu" options={sites.map((s) => ({ value: s.id, label: s.name }))} />
        <UrlSelect param="tt" label="Trạng thái" value={filter.status ?? ""} allLabel="Mọi trạng thái" options={Object.entries(ATTENDANCE_STATUS_META).map(([value, m]) => ({ value, label: m.label }))} />
        <UrlSelect param="nl" label="Ngoại lệ" value={filter.exception ?? ""} allLabel="Mọi bản" options={Object.entries(EXCEPTION_LABEL).map(([value, label]) => ({ value, label }))} />
      </div>
      <KpiStrip label="Bản chấm công trong khoảng" items={[
        { id: "cho-cong", label: "Chờ duyệt công", value: String(count("pending")), primary: true, tone: "pending-sync" },
        { id: "cho-luong", label: "Chờ duyệt lương", value: String(count("time_approved")), tone: "late" },
        { id: "trong-ca", label: "Đang trong ca", value: String(count("open")) },
        { id: "ngoai-le", label: "Có ngoại lệ", value: String(rows.filter((r) => r.exceptions.length > 0).length), tone: "missed" },
      ]} />
      <AttendanceTable rows={rows} can={{ record: canRecord, approveTime: can(ctx.user, "attendance.approve_time"), approvePay: can(ctx.user, "attendance.approve_pay") }} />
    </>
  );
}
```

**Create** `src/app/(admin)/cham-cong/record-sheet.tsx`:

```tsx
"use client";
import Link from "next/link";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { DefinitionList } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { EXCEPTION_LABEL, type AttendanceRow } from "@/lib/data/attendance";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import { editTimesAction } from "./actions";
import { ATTENDANCE_STATUS_META, hoursLabel, METHOD_LABEL, MINUTE_GROUPS } from "./attendance-status";

/** Xem nhanh một bản chấm công (mở từ bảng) và sửa giờ khi còn ở bước chờ duyệt công */
export function RecordSheet({ row, canEdit }: { row: AttendanceRow; canEdit: boolean }) {
  const editable = canEdit && !row.locked && (row.status === "open" || row.status === "pending");
  const ci = row.checkInAt, co = row.checkOutAt;
  return (
    <div className="space-y-5">
      <StatusChip {...ATTENDANCE_STATUS_META[row.status]} size="lg" />
      {row.locked && <p className="text-sm text-muted-foreground">Ngày này thuộc kỳ lương đã khóa. Mọi sửa đổi phải làm bằng điều chỉnh ở kỳ sau.</p>}
      <DefinitionList items={[
        { label: "Nhân viên", value: <Link className="text-accent-foreground hover:underline" href={`/cham-cong/bang-cong/${row.employeeId}?ky=${row.workDate.slice(0, 7)}`}>{row.employeeName} ({row.employeeCode})</Link> },
        { label: "Mục tiêu", value: row.siteName },
        { label: "Ngày công", value: formatDate(row.workDate) },
        { label: "Ca", value: row.shiftLabel ?? "Không gắn ca" },
        { label: "Giờ vào", value: formatDateTime(ci) },
        { label: "Giờ ra", value: co ? formatDateTime(co) : "Chưa ra ca" },
        { label: "Cách chấm", value: `${METHOD_LABEL[row.method]}${row.methodNote ? ` · ${row.methodNote}` : ""}` },
        { label: "Người ghi", value: row.recordedByName },
        ...MINUTE_GROUPS.map((g) => ({ label: `Giờ ${g.label.toLowerCase()}`, value: hoursLabel(row.minutes[g.key]) })),
        ...(row.exceptions.length ? [{ label: "Ngoại lệ", value: row.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ") }] : []),
        ...(row.returnNote ? [{ label: "Ghi chú trả lại", value: row.returnNote }] : []),
        ...(row.rejectReason ? [{ label: "Lý do từ chối", value: row.rejectReason }] : []),
        ...(row.timeApprovedByName ? [{ label: "Duyệt công", value: row.timeApprovedByName }] : []),
        ...(row.payApprovedByName ? [{ label: "Duyệt lương", value: row.payApprovedByName }] : []),
      ]} />
      {editable && (
        <FormDialog title="Sửa giờ vào ra" description="Phút công tính lại theo giờ mới. Nhật ký giữ giờ cũ." trigger={<Button variant="outline">Sửa giờ</Button>}>
          <SchemaForm schemaKey="attendanceEdit" submitLabel="Lưu giờ mới" successMessage="Đã sửa giờ" action={(v) => editTimesAction(row.id, v)}
            defaults={{ checkInDate: ci.slice(0, 10), checkInTime: ci.slice(11, 16), checkOutDate: (co ?? ci).slice(0, 10), checkOutTime: co ? co.slice(11, 16) : "", reason: "" }}
            fields={[
              { name: "checkInDate", label: "Ngày vào", type: "date", required: true }, { name: "checkInTime", label: "Giờ vào", type: "text", required: true, inputMode: "numeric" },
              { name: "checkOutDate", label: "Ngày ra", type: "date", required: true }, { name: "checkOutTime", label: "Giờ ra", type: "text", required: true, inputMode: "numeric" },
              { name: "reason", label: "Lý do sửa", type: "textarea", required: true },
            ]} />
        </FormDialog>
      )}
    </div>
  );
}
```

**Modify** `src/app/(admin)/nhan-su/[id]/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/[id]/page.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/[id]/page.tsx
@@ -4,7 +4,10 @@ import { RecordLayout } from "@/components/patterns/record-layout";
 import { getCtx } from "@/lib/data/context";
 import { getEmployeeDetail } from "@/lib/data/employees";
 import { guardPage } from "@/lib/data/page-guard";
-import { inScope } from "@/lib/domain/permissions";
+import { can, inScope } from "@/lib/domain/permissions";
+import { recentShiftsOf } from "@/lib/data/attendance";
+import { ShiftSection } from "@/components/employee/shift-section";
+import { toVnDate } from "@/lib/domain/time";
 import { EmployeeHeader } from "./employee-header";
 import { ComplianceTab, ConductTab, ContractTab, PersonalTab, TrainingTab, WorkTab } from "./tabs";
 
@@ -17,8 +20,10 @@ export default async function EmployeeDetailPage({ params, searchParams }: { par
   if (sp.tab === "hop-dong-luong" && !d.can.sensitive) redirect("/khong-co-quyen");
   const branches = ctx.db.branches.filter((b) => inScope(ctx.user.scope, { branchId: b.id, siteIds: [] })).map((b) => ({ value: b.id, label: b.name }));
   const sites = [...new Map(d.history.map((h) => [h.siteId, { value: h.siteId, label: h.siteName }])).values()];
+  const shifts = can(ctx.user, "attendance.read") ? recentShiftsOf(ctx, d.employee.id) : null;
+  const shiftSection = <ShiftSection employeeId={d.employee.id} data={shifts} period={toVnDate(ctx.now).slice(0, 7)} />;
   const tabs = [
-    { value: "cong-tac", label: "Công tác", content: <WorkTab d={d} branches={branches} /> },
+    { value: "cong-tac", label: "Công tác", content: <WorkTab d={d} branches={branches} shiftSection={shiftSection} /> },
     { value: "ca-nhan", label: "Cá nhân", content: <PersonalTab d={d} /> },
     { value: "dao-tao", label: "Đào tạo & chứng chỉ", content: <TrainingTab d={d} /> },
     { value: "khen-thuong-ky-luat", label: "Khen thưởng & kỷ luật", content: <ConductTab d={d} sites={sites} /> },
```

**Modify** `src/app/(admin)/nhan-su/[id]/tabs.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx
@@ -20,7 +20,7 @@ import { DeleteDocumentButton } from "./qualification-dialog";
 const current = <StatusChip size="sm" tone="on-time" icon={CircleCheck} label="Hiện hành" />;
 const s = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
 
-export function WorkTab({ d, branches }: { d: EmployeeDetail; branches: { value: string; label: string }[] }) {
+export function WorkTab({ d, branches, shiftSection }: { d: EmployeeDetail; branches: { value: string; label: string }[]; shiftSection?: React.ReactNode }) {
   const e = d.employee;
   return (
     <>
@@ -40,9 +40,7 @@ export function WorkTab({ d, branches }: { d: EmployeeDetail; branches: { value:
             <span key="p">{h.projectName}<span className="block text-xs text-muted-foreground">{h.customerName}</span></span>, h.role, h.current ? current : null,
           ] }))} />
       </SectionCard>
-      <SectionCard id="lich-ca" title="Lịch ca & chấm công gần đây" description="Đề xuất – có khi triển khai module Ca & công (đợt 3).">
-        <p className="text-sm text-muted-foreground">Chưa có dữ liệu ca trực.</p>
-      </SectionCard>
+      {shiftSection}
     </>
   );
 }
```

**Create** `src/components/employee/shift-section.tsx`:

```tsx
import Link from "next/link";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { ASSIGNMENT_STATUS_META, dayLabel } from "@/components/shift/shift-status";
import type { recentShiftsOf } from "@/lib/data/attendance";
import { formatDate, formatTime } from "@/lib/domain/format";
import { ATTENDANCE_STATUS_META, hoursLabel } from "@/app/(admin)/cham-cong/attendance-status";

/** Hồ sơ nhân viên, tab Công tác: 7 ca gần nhất và 7 lần chấm công gần nhất */
export function ShiftSection({ employeeId, data, period }: { employeeId: string; data: ReturnType<typeof recentShiftsOf> | null; period: string }) {
  if (!data) return null;
  return (
    <SectionCard id="lich-ca" title="Lịch ca & chấm công gần đây" action={<Link className="text-sm text-accent-foreground hover:underline" href={`/cham-cong/bang-cong/${employeeId}?ky=${period}`}>Xem bảng công</Link>}>
      <div className="grid gap-4 xl:grid-cols-2">
        <SimpleTable caption="7 ca gần nhất" columns={["Ngày", "Mục tiêu", "Ca", "Trạng thái"]} empty="Chưa có ca trực."
          rows={data.shifts.map((s) => ({ key: s.id, cells: [dayLabel(s.date), s.siteName, s.label, <StatusChip key="s" {...ASSIGNMENT_STATUS_META[s.status]} />] }))} />
        <SimpleTable caption="7 lần chấm công gần nhất" columns={["Ngày", "Vào – ra", "Giờ công", "Trạng thái"]} empty="Chưa có lần chấm công nào."
          rows={data.records.map((r) => ({ key: r.id, cells: [formatDate(r.workDate), `${formatTime(r.checkInAt)} – ${r.checkOutAt ? formatTime(r.checkOutAt) : "…"}`, hoursLabel(r.totalMinutes), <StatusChip key="s" {...ATTENDANCE_STATUS_META[r.status]} />] }))} />
      </div>
    </SectionCard>
  );
}
```

**Create** `src/lib/data/attendance.ts`:

```ts
import { attendanceExceptions, splitMinutes, sumMinutes, type AttendanceException } from "@/lib/domain/attendance";
import { attendanceEditSchema, attendanceManualSchema, attendanceRejectSchema } from "@/lib/domain/dot3-schemas";
import { formatDate, formatTime } from "@/lib/domain/format";
import { monthPeriod } from "@/lib/domain/payroll";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AttendanceMinutes, AttendanceRecord, AttendanceStatus, AuditEntry, ID, ISODate, ISODateTime, PayrollPeriod, ShiftAssignment } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { assertEmployeeInScope, assertSiteInScope, requirePerm } from "./guards";
import { holidaySet } from "./holidays";
import { assertPeriodOpen } from "./payroll-guard";
import { employeeTarget, siteTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

/** Vào ca sớm nhất trước giờ ca (luật C5) */
export const CHECK_IN_EARLY_MIN = 30;

export const EXCEPTION_LABEL: Record<AttendanceException, string> = {
  late: "Vào trễ", early_leave: "Về sớm", missing_checkout: "Quên chấm ra", no_shift: "Không có ca", overtime: "Làm thêm",
};

export interface AttendanceRow {
  id: ID; employeeId: ID; employeeName: string; employeeCode: string; siteId: ID; siteName: string; workDate: ISODate;
  shiftLabel: string | null; plannedStart: ISODateTime | null; plannedEnd: ISODateTime | null;
  checkInAt: ISODateTime; checkOutAt: ISODateTime | null; method: AttendanceRecord["method"]; methodNote: string; recordedByName: string;
  minutes: AttendanceMinutes; totalMinutes: number; lateMinutes: number; earlyLeaveMinutes: number; status: AttendanceStatus; exceptions: AttendanceException[];
  rejectReason: string; returnNote: string; timeApprovedByName: string | null; payApprovedByName: string | null; locked: boolean;
}
export interface AttendanceDetail extends AttendanceRow { activity: AuditEntry[]; userNames: Record<ID, string> }
export interface Timesheet {
  employeeId: ID; employeeName: string; employeeCode: string; period: { code: string; startDate: ISODate; endDate: ISODate; status: PayrollPeriod["status"] | "none" };
  rows: AttendanceRow[]; totals: AttendanceMinutes; totalMinutes: number; counts: Record<AttendanceStatus, number>; periods: string[];
}
export interface AttendanceFilter { from?: ISODate; to?: ISODate; siteId?: ID; status?: AttendanceStatus; exception?: AttendanceException; employeeId?: ID }

const total = (m: AttendanceMinutes) => m.regular + m.night + m.overtime + m.holiday;
const userName = (db: Db, id: ID | null) => db.users.find((u) => u.id === id)?.displayName ?? null;
const shiftOf = (db: Db, r: Pick<AttendanceRecord, "shiftAssignmentId">) => (r.shiftAssignmentId ? db.shiftAssignments.find((a) => a.id === r.shiftAssignmentId) ?? null : null);
const isLocked = (db: Db, date: ISODate) => db.payrollPeriods.some((p) => p.status === "locked" && p.startDate <= date && date <= p.endDate);

function toRow(db: Db, r: AttendanceRecord, now: Date): AttendanceRow {
  const e = db.employees.find((x) => x.id === r.employeeId);
  const a = shiftOf(db, r);
  const t = a ? db.shiftTemplates.find((x) => x.id === a.shiftTemplateId) : undefined;
  return {
    id: r.id, employeeId: r.employeeId, employeeName: e?.fullName ?? "", employeeCode: e?.code ?? "", siteId: r.siteId, siteName: db.sites.find((s) => s.id === r.siteId)?.name ?? "",
    workDate: r.workDate, shiftLabel: t ? `${t.code} ${t.startTime}–${t.endTime}` : null, plannedStart: a?.plannedStart ?? null, plannedEnd: a?.plannedEnd ?? null,
    checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, method: r.method, methodNote: r.methodNote, recordedByName: userName(db, r.recordedBy) ?? "",
    minutes: r.minutes, totalMinutes: total(r.minutes), lateMinutes: r.lateMinutes, earlyLeaveMinutes: r.earlyLeaveMinutes, status: r.status,
    exceptions: attendanceExceptions({ checkOutAt: r.checkOutAt ? new Date(r.checkOutAt) : null, hasShift: a !== null, plannedEnd: a ? new Date(a.plannedEnd) : null, lateMinutes: r.lateMinutes, earlyLeaveMinutes: r.earlyLeaveMinutes, overtimeMinutes: r.minutes.overtime }, now),
    rejectReason: r.rejectReason, returnNote: r.returnNote, timeApprovedByName: userName(db, r.timeApprovedBy), payApprovedByName: userName(db, r.payApprovedBy), locked: isLocked(db, r.workDate),
  };
}

/** Phạm vi đọc: người có attendance.read xem trong phạm vi; người chỉ có attendance.self xem của mình */
function readable(ctx: Ctx): (r: AttendanceRecord) => boolean {
  if (can(ctx.user, "attendance.read")) return (r) => inScope(ctx.scope, siteTarget(ctx.db, r.siteId)) || inScope(ctx.scope, employeeTarget(ctx.db, r.employeeId));
  requirePerm(ctx, "attendance.self");
  return (r) => r.employeeId === ctx.user.employeeId;
}

export function listAttendance(ctx: Ctx, filter: AttendanceFilter = {}): AttendanceRow[] {
  const ok = readable(ctx);
  const { db } = ctx;
  return db.attendance
    .filter((r) => ok(r) && (!filter.from || r.workDate >= filter.from) && (!filter.to || r.workDate <= filter.to) && (!filter.siteId || r.siteId === filter.siteId)
      && (!filter.status || r.status === filter.status) && (!filter.employeeId || r.employeeId === filter.employeeId))
    .sort((a, b) => b.checkInAt.localeCompare(a.checkInAt))
    .map((r) => toRow(db, r, ctx.now))
    .filter((r) => !filter.exception || r.exceptions.includes(filter.exception));
}

function findRecord(ctx: Ctx, id: ID): AttendanceRecord {
  const r = ctx.db.attendance.find((x) => x.id === id);
  if (!r || !readable(ctx)(r)) throw new NotFoundError("Không tìm thấy bản chấm công.");
  return r;
}

export function getAttendance(ctx: Ctx, id: ID): AttendanceDetail {
  const r = findRecord(ctx, id);
  const activity = auditFor(ctx.db, "attendance", id);
  return { ...toRow(ctx.db, r, ctx.now), activity, userNames: Object.fromEntries(ctx.db.users.map((u) => [u.id, u.displayName])) };
}

export function timesheet(ctx: Ctx, employeeId: ID, periodCode: string): Timesheet {
  if (can(ctx.user, "attendance.read")) assertEmployeeInScope(ctx, employeeId);
  else { requirePerm(ctx, "attendance.self"); if (employeeId !== ctx.user.employeeId) throw new ForbiddenError(); }
  const { db } = ctx;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periodCode)) throw new NotFoundError("Không tìm thấy kỳ.");
  const p = monthPeriod(periodCode);
  const e = db.employees.find((x) => x.id === employeeId)!;
  const rows = db.attendance.filter((r) => r.employeeId === employeeId && r.workDate >= p.startDate && r.workDate <= p.endDate)
    .sort((a, b) => a.checkInAt.localeCompare(b.checkInAt)).map((r) => toRow(db, r, ctx.now));
  const totals = sumMinutes(rows.filter((r) => r.status !== "rejected").map((r) => r.minutes));
  const counts = { open: 0, pending: 0, time_approved: 0, pay_approved: 0, rejected: 0 };
  for (const r of rows) counts[r.status]++;
  const periods = [...new Set([...db.payrollPeriods.map((x) => x.code), periodCode])].sort().reverse();
  return {
    employeeId, employeeName: e.fullName, employeeCode: e.code, period: { ...p, status: db.payrollPeriods.find((x) => x.code === periodCode)?.status ?? "none" },
    rows, totals, totalMinutes: total(totals), counts, periods,
  };
}

// ===== App bảo vệ: vào/ra ca =====

export interface CurrentShift {
  assignment: ShiftAssignment | null; record: AttendanceRecord | null; canCheckIn: boolean; canCheckOut: boolean; reason: string | null;
  siteName: string | null; shiftLabel: string | null;
}

function publishedShiftsOf(db: Db, employeeId: ID): ShiftAssignment[] {
  return db.shiftAssignments.filter((a) => a.employeeId === employeeId && a.status === "planned" && db.rosters.find((r) => r.id === a.rosterId)?.status === "published");
}

/** Ca đang chạy hoặc sắp vào của bảo vệ (luật C5, Q8): mở được vào ca từ 30 phút trước giờ ca tới hết ca */
export function currentShiftFor(ctx: Ctx): CurrentShift {
  requirePerm(ctx, "attendance.self");
  const me = ctx.user.employeeId;
  if (!me) throw new ForbiddenError();
  const { db } = ctx;
  const label = (a: ShiftAssignment) => { const t = db.shiftTemplates.find((x) => x.id === a.shiftTemplateId); return t ? `${t.code} ${t.startTime}–${t.endTime}` : ""; };
  const site = (a: ShiftAssignment | null) => (a ? db.sites.find((s) => s.id === a.siteId)?.name ?? null : null);
  const open = db.attendance.find((r) => r.employeeId === me && r.status === "open");
  if (open) {
    const a = shiftOf(db, open);
    return { assignment: a, record: open, canCheckIn: false, canCheckOut: true, reason: null, siteName: db.sites.find((s) => s.id === open.siteId)?.name ?? null, shiftLabel: a ? label(a) : null };
  }
  const t = ctx.now.getTime();
  const today = toVnDate(ctx.now);
  const done = new Set(db.attendance.filter((r) => r.employeeId === me && r.shiftAssignmentId).map((r) => r.shiftAssignmentId));
  const mine = publishedShiftsOf(db, me).filter((a) => !done.has(a.id) && Date.parse(a.plannedEnd) > t).sort((a, b) => a.plannedStart.localeCompare(b.plannedStart));
  const now = mine.find((a) => Date.parse(a.plannedStart) - CHECK_IN_EARLY_MIN * 60_000 <= t);
  if (now) return { assignment: now, record: null, canCheckIn: true, canCheckOut: false, reason: null, siteName: site(now), shiftLabel: label(now) };
  const next = mine.find((a) => toVnDate(new Date(a.plannedStart)) === today);
  if (next) return { assignment: next, record: null, canCheckIn: false, canCheckOut: false, reason: `Chưa tới giờ vào ca. Vào ca được từ ${formatTime(new Date(Date.parse(next.plannedStart) - CHECK_IN_EARLY_MIN * 60_000))}.`, siteName: site(next), shiftLabel: label(next) };
  return { assignment: mine[0] ?? null, record: null, canCheckIn: false, canCheckOut: false, reason: "Hôm nay bạn không có ca.", siteName: site(mine[0] ?? null), shiftLabel: mine[0] ? label(mine[0]) : null };
}

function compute(db: Db, r: Pick<AttendanceRecord, "shiftAssignmentId">, checkIn: Date, checkOut: Date) {
  const a = shiftOf(db, r);
  return splitMinutes({ checkIn, checkOut, plannedStart: a ? new Date(a.plannedStart) : null, plannedEnd: a ? new Date(a.plannedEnd) : null, breakMinutes: a?.breakMinutes ?? 0, holidays: holidaySet(db) });
}

/** Giờ vào lấy theo đồng hồ máy chủ, không nhận giờ từ máy bảo vệ */
export function checkIn(ctx: Ctx): ActionResult<AttendanceRecord> {
  const cur = currentShiftFor(ctx);
  if (cur.record) return { ok: false, error: "Bạn đã vào ca." };
  if (!cur.canCheckIn || !cur.assignment) return { ok: false, error: cur.reason ?? "Chưa tới giờ vào ca." };
  const a = cur.assignment;
  assertPeriodOpen(ctx.db, a.shiftDate);
  const late = Math.max(0, Math.floor((ctx.now.getTime() - Date.parse(a.plannedStart)) / 60_000));
  const r: AttendanceRecord = {
    id: nextId("att"), employeeId: a.employeeId, siteId: a.siteId, shiftAssignmentId: a.id, workDate: toVnDate(new Date(a.plannedStart)),
    checkInAt: toIsoVn(ctx.now), checkOutAt: null, method: "app", methodNote: "", recordedBy: ctx.user.id,
    minutes: { regular: 0, night: 0, overtime: 0, holiday: 0 }, lateMinutes: late, earlyLeaveMinutes: 0, status: "open",
    timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null, rejectReason: "", returnNote: "",
  };
  ctx.db.attendance.push(r);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "attendance.check_in", entityType: "attendance", entityId: r.id, summary: `Vào ca ${formatTime(ctx.now)}`, before: null, after: { checkInAt: r.checkInAt } });
  return { ok: true, data: r };
}

export function checkOut(ctx: Ctx): ActionResult<AttendanceRecord> {
  const cur = currentShiftFor(ctx);
  const r = cur.record;
  if (!r) return { ok: false, error: "Bạn chưa vào ca." };
  assertPeriodOpen(ctx.db, r.workDate);
  let split;
  try { split = compute(ctx.db, r, new Date(r.checkInAt), ctx.now); } catch (e) {
    if (e instanceof RangeError) return { ok: false, error: "Ca dài quá 16 giờ. Báo chỉ huy chấm hộ giờ ra." };
    throw e;
  }
  Object.assign(r, { checkOutAt: toIsoVn(ctx.now), minutes: split.minutes, lateMinutes: split.lateMinutes, earlyLeaveMinutes: split.earlyLeaveMinutes, status: "pending" });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "attendance.check_out", entityType: "attendance", entityId: r.id, summary: `Ra ca ${formatTime(ctx.now)}`, before: { status: "open" }, after: { checkOutAt: r.checkOutAt, minutes: r.minutes } });
  return { ok: true, data: r };
}

// ===== Web: chấm hộ, sửa, duyệt =====

const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

/** Chỉ huy chấm hộ khi bảo vệ không chấm được trên app (luật C7): bắt buộc ghi lý do */
export function recordManual(ctx: Ctx, raw: unknown): ActionResult<AttendanceRecord> {
  requirePerm(ctx, "attendance.record");
  const parsed = attendanceManualSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const { db } = ctx;
  assertSiteInScope(ctx, v.siteId);
  const emp = db.employees.find((e) => e.id === v.employeeId);
  if (!emp) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chọn nhân viên" } };
  let shift: ShiftAssignment | null = null;
  if (v.shiftAssignmentId) {
    shift = db.shiftAssignments.find((a) => a.id === v.shiftAssignmentId && a.employeeId === v.employeeId && a.siteId === v.siteId) ?? null;
    if (!shift) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { shiftAssignmentId: "Ca không thuộc nhân viên và mục tiêu đã chọn" } };
    if (db.attendance.some((r) => r.shiftAssignmentId === shift!.id && r.status !== "rejected")) return { ok: false, error: "Ca này đã có bản chấm công." };
  }
  const checkInAt = at(v.checkInDate, v.checkInTime), checkOutAt = at(v.checkOutDate, v.checkOutTime);
  if (checkOutAt > ctx.now) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checkOutTime: "Giờ ra chưa tới" } };
  const workDate = shift ? toVnDate(new Date(shift.plannedStart)) : v.checkInDate;
  assertPeriodOpen(db, workDate);
  const split = compute(db, { shiftAssignmentId: shift?.id ?? null }, checkInAt, checkOutAt);
  const r: AttendanceRecord = {
    id: nextId("att"), employeeId: v.employeeId, siteId: v.siteId, shiftAssignmentId: shift?.id ?? null, workDate,
    checkInAt: toIsoVn(checkInAt), checkOutAt: toIsoVn(checkOutAt), method: "commander", methodNote: v.reason, recordedBy: ctx.user.id,
    minutes: split.minutes, lateMinutes: split.lateMinutes, earlyLeaveMinutes: split.earlyLeaveMinutes, status: "pending",
    timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null, rejectReason: "", returnNote: "",
  };
  db.attendance.push(r);
  recordAudit(db, { userId: ctx.user.id, action: "attendance.record", entityType: "attendance", entityId: r.id, summary: `Chấm hộ ${emp.fullName} ngày ${formatDate(workDate)}`, before: null, after: { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, reason: v.reason } });
  return { ok: true, data: r };
}

function writable(ctx: Ctx, id: ID): AttendanceRecord {
  const r = ctx.db.attendance.find((x) => x.id === id);
  if (!r) throw new NotFoundError("Không tìm thấy bản chấm công.");
  if (!inScope(ctx.scope, siteTarget(ctx.db, r.siteId))) throw new ForbiddenError();
  assertPeriodOpen(ctx.db, r.workDate);
  return r;
}

/** Sửa giờ vào/ra (luật C8): chỉ khi chưa duyệt công; phút tính lại, nhật ký giữ giờ cũ */
export function editTimes(ctx: Ctx, id: ID, raw: unknown): ActionResult<AttendanceRecord> {
  requirePerm(ctx, "attendance.record");
  const r = writable(ctx, id);
  if (r.status === "time_approved" || r.status === "pay_approved") return { ok: false, error: "Bản ghi đã duyệt công. Trả lại trước khi sửa." };
  if (r.status === "rejected") return { ok: false, error: "Bản ghi đã bị từ chối. Chấm hộ bản mới nếu cần." };
  const parsed = attendanceEditSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const checkInAt = at(v.checkInDate, v.checkInTime), checkOutAt = at(v.checkOutDate, v.checkOutTime);
  if (checkOutAt > ctx.now) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { checkOutTime: "Giờ ra chưa tới" } };
  const split = compute(ctx.db, r, checkInAt, checkOutAt);
  const before = { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, minutes: r.minutes };
  Object.assign(r, { checkInAt: toIsoVn(checkInAt), checkOutAt: toIsoVn(checkOutAt), minutes: split.minutes, lateMinutes: split.lateMinutes, earlyLeaveMinutes: split.earlyLeaveMinutes, status: "pending", methodNote: r.methodNote || v.reason });
  recordAudit(ctx.db, { userId: ctx.user.id, action: "attendance.edit", entityType: "attendance", entityId: r.id, summary: `Sửa giờ: ${v.reason}`, before, after: { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt, minutes: r.minutes } });
  return { ok: true, data: r };
}

type Step = { perm: "attendance.approve_time" | "attendance.approve_pay"; check: (r: AttendanceRecord) => string | null; apply: (r: AttendanceRecord) => void; action: string; summary: string };

/** Chạy một bước trên cả lô: một bản lỗi thì cả lô không đổi (luật C9) */
function batch(ctx: Ctx, ids: ID[], step: Step): ActionResult<{ count: number }> {
  requirePerm(ctx, step.perm);
  if (ids.length === 0) return { ok: false, error: "Chọn ít nhất một bản chấm công." };
  const list = [...new Set(ids)].map((id) => writable(ctx, id));
  const problems = list.flatMap((r) => { const p = step.check(r); return p ? [`${toRow(ctx.db, r, ctx.now).employeeCode} ngày ${formatDate(r.workDate)}: ${p}`] : []; });
  if (problems.length > 0) return { ok: false, error: `Không bản nào được cập nhật. ${problems.join(" ")}` };
  for (const r of list) {
    const before = { status: r.status };
    step.apply(r);
    recordAudit(ctx.db, { userId: ctx.user.id, action: step.action, entityType: "attendance", entityId: r.id, summary: step.summary, before, after: { status: r.status } });
  }
  return { ok: true, data: { count: list.length } };
}

export function approveTime(ctx: Ctx, ids: ID[]): ActionResult<{ count: number }> {
  const nowIso = toIsoVn(ctx.now);
  return batch(ctx, ids, {
    perm: "attendance.approve_time", action: "attendance.approve_time", summary: "Duyệt công",
    check: (r) => (r.employeeId === ctx.user.employeeId ? "Không tự duyệt công của mình." : r.status === "open" ? "Chưa ra ca." : r.status !== "pending" ? "Không ở bước chờ duyệt công." : null),
    apply: (r) => Object.assign(r, { status: "time_approved", timeApprovedBy: ctx.user.id, timeApprovedAt: nowIso, returnNote: "" }),
  });
}

export function approvePay(ctx: Ctx, ids: ID[]): ActionResult<{ count: number }> {
  const nowIso = toIsoVn(ctx.now);
  return batch(ctx, ids, {
    perm: "attendance.approve_pay", action: "attendance.approve_pay", summary: "Duyệt lương",
    check: (r) => (r.status === "pending" || r.status === "open" ? "Cần duyệt công trước." : r.status !== "time_approved" ? "Không ở bước chờ duyệt lương." : null),
    apply: (r) => Object.assign(r, { status: "pay_approved", payApprovedBy: ctx.user.id, payApprovedAt: nowIso }),
  });
}

export function rejectRecords(ctx: Ctx, ids: ID[], raw: unknown): ActionResult<{ count: number }> {
  const parsed = attendanceRejectSchema.safeParse(raw);
  if (!parsed.success) { requirePerm(ctx, "attendance.approve_time"); return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) }; }
  return batch(ctx, ids, {
    perm: "attendance.approve_time", action: "attendance.reject", summary: `Từ chối: ${parsed.data.reason}`,
    check: (r) => (r.status === "pending" || r.status === "time_approved" ? null : "Chỉ từ chối bản đang chờ duyệt."),
    apply: (r) => Object.assign(r, { status: "rejected", rejectReason: parsed.data.reason }),
  });
}

/** Kế toán trả bản đã duyệt công về bước chờ duyệt công, kèm ghi chú */
export function returnToTime(ctx: Ctx, ids: ID[], raw: unknown): ActionResult<{ count: number }> {
  const parsed = attendanceRejectSchema.safeParse(raw);
  if (!parsed.success) { requirePerm(ctx, "attendance.approve_pay"); return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) }; }
  return batch(ctx, ids, {
    perm: "attendance.approve_pay", action: "attendance.return", summary: `Trả lại: ${parsed.data.reason}`,
    check: (r) => (r.status === "time_approved" || r.status === "pay_approved" ? null : "Chỉ trả lại bản đã duyệt công."),
    apply: (r) => Object.assign(r, { status: "pending", returnNote: parsed.data.reason, timeApprovedBy: null, timeApprovedAt: null, payApprovedBy: null, payApprovedAt: null }),
  });
}

// ===== Cho lương (Task 4) =====
export function listPayableRecords(db: Pick<Db, "attendance">, period: Pick<PayrollPeriod, "startDate" | "endDate">): AttendanceRecord[] {
  return db.attendance.filter((r) => r.status === "pay_approved" && r.workDate >= period.startDate && r.workDate <= period.endDate);
}
export function pendingInPeriod(db: Pick<Db, "attendance">, period: Pick<PayrollPeriod, "startDate" | "endDate">): AttendanceRecord[] {
  return db.attendance.filter((r) => (r.status === "open" || r.status === "pending" || r.status === "time_approved") && r.workDate >= period.startDate && r.workDate <= period.endDate);
}

/** Ca và chấm công gần nhất của một nhân viên (hồ sơ nhân viên) */
export function recentShiftsOf(ctx: Ctx, employeeId: ID): { shifts: { id: ID; date: ISODate; siteName: string; label: string; status: ShiftAssignment["status"] }[]; records: AttendanceRow[] } {
  requirePerm(ctx, "attendance.read");
  assertEmployeeInScope(ctx, employeeId);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const shifts = db.shiftAssignments.filter((a) => a.employeeId === employeeId && a.shiftDate <= today).sort((a, b) => b.plannedStart.localeCompare(a.plannedStart)).slice(0, 7)
    .map((a) => { const t = db.shiftTemplates.find((x) => x.id === a.shiftTemplateId); return { id: a.id, date: a.shiftDate, siteName: db.sites.find((s) => s.id === a.siteId)?.name ?? "", label: t ? `${t.code} ${t.startTime}–${t.endTime}` : "", status: a.status }; });
  return { shifts, records: listAttendance(ctx, { employeeId }).slice(0, 7) };
}
```

**Create** `tests/e2e/attendance.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("chấm hộ → duyệt công (chỉ huy) → duyệt lương (kế toán) → trả lại → duyệt lại; bảng công đổi tổng giờ", async ({ page }) => {
  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/cham-cong");
  await page.getByRole("button", { name: "Chấm hộ" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Nhân viên").selectOption({ label: /NV0005/ });
  await sheet.getByLabel("Ngày vào").fill("09/12/2026");
  await sheet.getByLabel("Giờ vào").fill("08:00");
  await sheet.getByLabel("Ngày ra").fill("09/12/2026");
  await sheet.getByLabel("Giờ ra").fill("16:00");
  await sheet.getByRole("button", { name: "Lưu bản chấm công" }).click();
  await expect(sheet.getByText("Ghi lý do")).toBeVisible();
  await sheet.getByLabel("Lý do chấm hộ").fill("Điện thoại hết pin");
  await sheet.getByRole("button", { name: "Lưu bản chấm công" }).click();
  await expect(page.getByText("Đã chấm hộ")).toBeVisible();

  const row = page.getByRole("row", { name: /NV0005.*09\/12\/2026/ });
  await expect(row).toContainText("Chờ duyệt công");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt công" }).click();
  await expect(row).toContainText("Chờ duyệt lương");

  await loginAs(page, IDS.users.accountant);
  await page.goto("/cham-cong?tu=2026-12-09&den=2026-12-09");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt lương" }).click();
  await expect(row).toContainText("Đã duyệt lương");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Trả lại" }).click();
  await page.getByRole("dialog").getByLabel("Chỗ cần kiểm lại").fill("Giờ ra không khớp sổ trực");
  await page.getByRole("dialog").getByRole("button", { name: "Trả lại" }).click();
  await expect(row).toContainText("Chờ duyệt công");

  await loginAs(page, IDS.users.commanderS1);
  await page.goto("/cham-cong/bang-cong/e-0005?ky=2026-12");
  const before = await page.getByTestId("kpi-tong").innerText();
  await page.goto("/cham-cong?tu=2026-12-09&den=2026-12-09");
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Từ chối" }).click();
  await page.getByRole("dialog").getByLabel("Lý do từ chối").fill("Trùng với bản trên app");
  await page.getByRole("dialog").getByRole("button", { name: "Từ chối" }).click();
  await page.goto("/cham-cong/bang-cong/e-0005?ky=2026-12");
  await expect(page.getByTestId("kpi-tong")).not.toHaveText(before);
});

test("bảo vệ không vào được trang Chấm công web", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/cham-cong");
  await expect(page).toHaveURL(/khong-co-quyen/);
});
```

**Create** `tests/unit/attendance-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { approvePay, approveTime, checkIn, checkOut, currentShiftFor, editTimes, listAttendance, recordManual, rejectRecords, returnToTime, timesheet } from "@/lib/data/attendance";
import { ForbiddenError } from "@/lib/data/errors";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import type { Ctx } from "@/lib/data/types";
import { sumMinutes } from "@/lib/domain/attendance";
import { addDays, toVnDate } from "@/lib/domain/time";
import type { AttendanceRecord } from "@/lib/domain/types";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, S = IDS.sites;
const today = toVnDate(new Date(DEMO_NOW));
const at = (iso: string) => new Date(iso);
const asOf = (userId: string, iso: string): Ctx => ({ ...ctxFor(userId), now: at(iso) });
const dropOpen = () => { const db = getDb(); db.attendance = db.attendance.filter((r) => !(r.employeeId === "e-0002" && r.status === "open")); };
const rec = (pred: (r: AttendanceRecord) => boolean) => getDb().attendance.find(pred)!;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("attendance (C5, Q8) vào ca trên app", () => {
  it("31 phút trước ca chưa vào được; 30 phút trước thì vào được; vào lại báo đã vào", () => {
    dropOpen();
    const early = checkIn(asOf(U.guardS1, "2026-12-13T05:29:00+07:00"));
    expect(early).toMatchObject({ ok: false, error: expect.stringContaining("Chưa tới giờ vào ca") });
    const ctx = asOf(U.guardS1, "2026-12-13T05:30:00+07:00");
    const res = checkIn(ctx);
    expect(res).toMatchObject({ ok: true, data: { status: "open", method: "app", workDate: "2026-12-13" } });
    expect(checkIn(ctx)).toEqual({ ok: false, error: "Bạn đã vào ca." });
  });

  it("không có ca hôm nay thì không vào ca được", () => {
    dropOpen();
    expect(currentShiftFor(asOf(U.guardS1, "2026-12-12T10:00:00+07:00"))).toMatchObject({ canCheckIn: false, reason: "Hôm nay bạn không có ca." });
  });

  it("(C1) ra ca sau ca đêm 18:07–06:30: tách phút thường, đêm, làm thêm", () => {
    dropOpen();
    expect(checkIn(asOf(U.guardS1, "2026-12-10T18:07:00+07:00")).ok).toBe(true);
    const res = checkOut(asOf(U.guardS1, "2026-12-11T06:30:00+07:00"));
    expect(res).toMatchObject({ ok: true, data: { minutes: { regular: 233, night: 480, overtime: 30, holiday: 0 }, lateMinutes: 7, status: "pending" } });
  });

  it("seed: bảo vệ S01 đang trong ca đêm nay và ra ca được", () => {
    const cur = currentShiftFor(ctxFor(U.guardS1));
    expect(cur).toMatchObject({ canCheckOut: true, canCheckIn: false });
    expect(cur.record?.status).toBe("open");
  });
});

describe("attendance (C7) chấm hộ", () => {
  const input = { employeeId: "e-0005", siteId: S.s1, shiftAssignmentId: "", checkInDate: addDays(today, -1), checkInTime: "08:00", checkOutDate: addDays(today, -1), checkOutTime: "16:00", reason: "Điện thoại hết pin" };
  it("thiếu lý do thì lỗi; đủ thì ghi người chấm là chỉ huy; ngoài phạm vi thì cấm", () => {
    expect(recordManual(ctxFor(U.commanderS1), { ...input, reason: "" })).toMatchObject({ ok: false, fieldErrors: { reason: expect.any(String) } });
    const res = recordManual(ctxFor(U.commanderS1), input);
    expect(res).toMatchObject({ ok: true, data: { method: "commander", recordedBy: U.commanderS1, status: "pending", methodNote: "Điện thoại hết pin" } });
    expect(() => recordManual(ctxFor(U.commanderS1), { ...input, employeeId: "e-0027", siteId: S.s4 })).toThrow(ForbiddenError);
  });
});

describe("attendance (C8, C9) sửa và duyệt", () => {
  it("sửa giờ: bản đã duyệt công thì lỗi; bản chờ thì tính lại và ghi nhật ký trước/sau", () => {
    const approved = rec((r) => r.status === "time_approved" && r.siteId === S.s1);
    const edit = { checkInDate: approved.workDate, checkInTime: "06:00", checkOutDate: approved.workDate, checkOutTime: "17:00", reason: "Sửa theo sổ trực" };
    expect(editTimes(ctxFor(U.commanderS1), approved.id, edit)).toMatchObject({ ok: false, error: expect.stringContaining("đã duyệt công") });
    const pending = rec((r) => r.status === "pending" && r.siteId === S.s1 && r.shiftAssignmentId !== null);
    const shift = getDb().shiftAssignments.find((a) => a.id === pending.shiftAssignmentId)!;
    const start = shift.plannedStart.slice(11, 16);
    const res = editTimes(ctxFor(U.commanderS1), pending.id, { checkInDate: shift.plannedStart.slice(0, 10), checkInTime: start, checkOutDate: shift.plannedEnd.slice(0, 10), checkOutTime: shift.plannedEnd.slice(11, 16), reason: "Sửa theo sổ trực" });
    expect(res.ok).toBe(true);
    expect(pending.lateMinutes).toBe(0);
    const log = getDb().audit.filter((a) => a.action === "attendance.edit" && a.entityId === pending.id);
    expect(log).toHaveLength(1);
    expect(log[0]!.before).toHaveProperty("checkInAt");
  });

  it("không tự duyệt công của mình; một bản lỗi thì cả lô không đổi", () => {
    const db = getDb();
    const other = rec((r) => r.status === "pending" && r.siteId === S.s1 && r.employeeId !== "e-0001");
    const own = { ...other, id: "att-own", employeeId: "e-0001", shiftAssignmentId: null };
    db.attendance.push(own);
    const res = approveTime(ctxFor(U.commanderS1), [other.id, own.id]);
    expect(res).toMatchObject({ ok: false, error: expect.stringContaining("Không tự duyệt công của mình") });
    expect(other.status).toBe("pending");
    expect(approveTime(ctxFor(U.commanderS1), [other.id])).toEqual({ ok: true, data: { count: 1 } });
    expect(other).toMatchObject({ status: "time_approved", timeApprovedBy: U.commanderS1 });
  });

  it("duyệt lương cần duyệt công trước; trả lại về chờ duyệt công kèm ghi chú", () => {
    const pending = rec((r) => r.status === "pending");
    expect(approvePay(ctxFor(U.accountant), [pending.id])).toMatchObject({ ok: false, error: expect.stringContaining("Cần duyệt công trước") });
    const approved = rec((r) => r.status === "time_approved");
    expect(returnToTime(ctxFor(U.accountant), [approved.id], { reason: "Giờ ra không khớp sổ" }).ok).toBe(true);
    expect(approved).toMatchObject({ status: "pending", returnNote: "Giờ ra không khớp sổ" });
    expect(rejectRecords(ctxFor(U.commanderS1), [pending.id], { reason: "x" })).toMatchObject({ ok: false, fieldErrors: { reason: expect.any(String) } });
  });

  it("(C10) mọi thao tác ghi trên bản thuộc kỳ đã khóa báo kỳ đã khóa", () => {
    const old = rec((r) => r.status === "pay_approved" && r.siteId === S.s1);
    expect(() => returnToTime(ctxFor(U.accountant), [old.id], { reason: "Kiểm tra lại giờ" })).toThrow(PayrollLockedError);
    expect(() => editTimes(ctxFor(U.commanderS1), old.id, { checkInDate: old.workDate, checkInTime: "06:00", checkOutDate: old.workDate, checkOutTime: "17:00", reason: "Sửa theo sổ" })).toThrow(PayrollLockedError);
    expect(() => recordManual(ctxFor(U.commanderS1), { employeeId: "e-0005", siteId: S.s1, shiftAssignmentId: "", checkInDate: old.workDate, checkInTime: "08:00", checkOutDate: old.workDate, checkOutTime: "16:00", reason: "Chấm bù tháng trước" })).toThrow(PayrollLockedError);
  });
});

describe("attendance danh sách và bảng công", () => {
  it("(C4) quên chấm ra hiện khi quá 2 giờ sau giờ hết ca", () => {
    expect(listAttendance(ctxFor(U.managerHn), { exception: "missing_checkout" })).toHaveLength(0);
    const later = asOf(U.managerHn, "2026-12-11T08:30:00+07:00");
    expect(listAttendance(later, { exception: "missing_checkout" }).map((r) => r.employeeId)).toContain("e-0002");
  });

  it("bảo vệ chỉ thấy bản của mình; quản lý HN không thấy HCM", () => {
    expect(listAttendance(ctxFor(U.guardS1)).every((r) => r.employeeId === "e-0002")).toBe(true);
    expect(listAttendance(ctxFor(U.managerHn)).some((r) => r.siteId === S.s4)).toBe(false);
  });

  it("bảng công: tổng 4 nhóm giờ bằng tổng các bản không bị từ chối", () => {
    const code = today.slice(0, 7);
    const t = timesheet(ctxFor(U.managerHn), "e-0002", code);
    const expected = sumMinutes(getDb().attendance.filter((r) => r.employeeId === "e-0002" && r.workDate.startsWith(code) && r.status !== "rejected").map((r) => r.minutes));
    expect(t.totals).toEqual(expected);
    expect(t.rows.length).toBeGreaterThan(0);
    expect(() => timesheet(ctxFor(U.guardS1), "e-0005", code)).toThrow(ForbiddenError);
  });
});
```

---

### Task 4: Lương web

**Model gợi ý:** Opus. **Cổng e2e:** 3154. **Worktree:** `.superpowers/wt/d3-4`.

**Files:**
- Modify (thay thân): `src/lib/data/{payroll,payroll-config,payslips}.ts`; `src/components/employee/pay-rate-section.tsx`
- Create: `src/components/payroll/{payslip-view.tsx,payroll-status.ts}`, `src/app/(admin)/luong/{page.tsx,actions.ts,[code]/page.tsx,cau-hinh/page.tsx,phieu/[id]/page.tsx}`, `src/app/api/xuat/bang-luong/route.ts`
- Test: `tests/unit/{payroll-data,payroll-config-data,payroll-csv}.test.ts`, `tests/component/payslip-view.test.tsx`, `tests/e2e/payroll.spec.ts`

**Interfaces:**
- Consumes: `calcPayslip`, `pickRate`, `overlappingRates`, `monthPeriod`, `parseFormula`, `evalFormula`, `FormulaError`, `DEFAULT_FORMULA`, `listPayableRecords`, `pendingInPeriod` (Task 3), `assertPeriodOpen`, `lockedThrough`.
- Produces:
  - `payroll.ts`: `listPeriods(ctx)`, `getPeriod(ctx, code): PeriodDetail` (bảng lương, tổng, điều chỉnh, kiểm tra trước khi khóa, audit), `createPeriod(ctx)`, `calculatePeriod(ctx, code): ActionResult<{ payslips: number } | { missingRates: { employeeId: ID; name: string; dates: ISODate[] }[] }>`, `lockPeriod(ctx, code)`, `addAdjustment(ctx, code, input)`, `removeAdjustment(ctx, id)`, `periodInputHash(db, period): string`, `payrollCsv(ctx, code): string`.
  - `payroll-config.ts`: `listPayRates(ctx, filter)`, `addPayRate(ctx, input)`, `listFormulas(ctx)`, `createFormulaDraft(ctx, input)`, `testFormula(expression, sample): { ok: true; value: number } | { ok: false; error: string; pos: number }`, `activateFormula(ctx, id)`, `listComponents(ctx)`, `addComponent(ctx, input)`, `setComponentActive(ctx, id, active)`, `ratesForEmployee(ctx, employeeId)` (cho hồ sơ).
  - `payslips.ts`: `getPayslip(ctx, id): PayslipDetail` (`payroll.read`, hoặc `payslip.self` + của mình + kỳ đã khóa), `myPayslips(ctx): PayslipRow[]` (chỉ kỳ khóa, L13).
  - `components/payroll/payslip-view.tsx`: `PayslipView({ detail, variant: "web" | "app" })` (Task 5 import).

- [x] **Step 1: Test data trượt**:
  1. (L7) xóa đơn giá chức danh "Chỉ huy mục tiêu" rồi `calculatePeriod` kỳ này → trả `missingRates` có đủ chỉ huy, **không** tạo phiếu nào.
  2. (L5) tính kỳ này: phiếu NV0002 có 2 dòng `LUONG_GIO` với đơn giá 30.000 và 32.000; tổng dòng bằng `calcPayslip` chạy độc lập.
  3. (L4) tạo công thức nháp có lỗi → lỗi với vị trí; kích hoạt bản v2 hợp lệ → v1 `retired`; tính kỳ này dùng v2, phiếu `formulaSnapshot.version = 2`.
  4. (L8, Q14) tính → duyệt lương thêm 1 bản chấm công → `lockPeriod` lỗi "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa."; còn bản `pending` → lỗi liệt kê số bản; tính lại + duyệt hết → khóa được; audit `payroll.lock`.
  5. (L9) sau khóa: `addAdjustment` vào kỳ đó → `PayrollLockedError`; `addPayRate` có `effectiveFrom` ≤ `lockedThrough` → lỗi; sửa chấm công trong kỳ (gọi `editTimes` của Task 3 nếu đã gộp, nếu chưa thì `assertPeriodOpen` trực tiếp) → lỗi.
  6. (L1) `addPayRate` chồng khoảng → lỗi nêu đơn giá bị chồng.
  7. (L6) `createPeriod` khi kỳ trước chưa khóa → lỗi.
  8. (L12) `payrollCsv` bắt đầu bằng `﻿`, dòng tiêu đề đúng thứ tự cột Mẫu 01-LĐTL (spec tổng 6.7), số tiền không dấu phân cách, ô có dấu phẩy được bọc ngoặc kép; audit `payroll.export`.
  9. (NFR-1) quản lý chi nhánh gọi `getPeriod` → `ForbiddenError`; bảo vệ `getPayslip` phiếu của người khác → `NotFoundError` (không lộ tồn tại); phiếu của mình ở kỳ chưa khóa → `NotFoundError`.
- [x] **Step 2: Cài đặt** ba file data. `periodInputHash` = sha256 (`node:crypto`) của JSON ổn định (sắp theo id) gồm: bản chấm công `pay_approved` trong kỳ (id, minutes, workDate), đơn giá có hiệu lực giao kỳ, điều chỉnh của kỳ, công thức đang dùng.
- [x] **Step 3: Trang** `/luong`, `/luong/[code]` (tab Bảng lương · Điều chỉnh · Kiểm tra trước khi khóa · Nhật ký; nút chính đổi theo trạng thái; khóa qua `ConfirmDialog` "Khóa kỳ không mở lại được. Mọi sửa đổi sau đó phải làm bằng điều chỉnh ở kỳ sau."), `/luong/cau-hinh` (ba tab; ô thử công thức gọi action `testFormula`, hiện con trỏ vị trí lỗi), `/luong/phieu/[id]` (+ CSS in). Route `GET /api/xuat/bang-luong?ky=yyyy-MM` (`text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="bang-luong-yyyy-MM.csv"`), kiểm quyền như trang. `pay-rate-section.tsx` trên hồ sơ: đơn giá hiện hành + lịch sử, liên kết "Sửa ở Cấu hình lương".
- [x] **Step 4: Component test** `payslip-view`: đủ 6 khối (spec 6.7), "Thực lĩnh" là số lớn nhất, căn cứ tính thu gọn mặc định.
- [x] **Step 5: E2E** `tests/e2e/payroll.spec.ts`: kịch bản "Lương" của spec Đợt 3 mục 10.2 (phần web + tải CSV kiểm BOM và cột).
- [x] **Step 6: Gate (3154), commit** `feat(dot-3): lương web`.

#### Đã dựng: chệch khỏi plan

- Đơn giá giữa kỳ: ngày tách ca rơi vào 04/12 và 05/12 theo dữ liệu seed (spec ví dụ ngày khác).
- `addPayRate` tự đóng đơn giá mở trước đó (đặt `effectiveTo` = ngày trước ngày áp đơn giá mới) thay vì báo lỗi chồng lấn.
- Mã công thức cố định `LUONG_GIO`; chỉ sửa được biểu thức, không thêm công thức mới.

#### Code đầy đủ Task 4

Commit `89ae5cb` trên nhánh `feat/dot-3`. 20 file mới, 7 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Modify** `src/app/(admin)/cham-cong/attendance-table.tsx`:

```diff
--- a/apps/web/src/app/(admin)/cham-cong/attendance-table.tsx
+++ b/apps/web/src/app/(admin)/cham-cong/attendance-table.tsx
@@ -24,7 +24,7 @@ const columns: ColumnDef<AttendanceRow, unknown>[] = [
   { id: "gio", header: "Vào – ra", meta: { label: "Vào – ra" }, cell: ({ row: { original: r } }) => <span className="tabular-nums">{formatTime(r.checkInAt)} – {r.checkOutAt ? formatTime(r.checkOutAt) : "…"}</span> },
   { accessorKey: "totalMinutes", header: "Giờ công", meta: { label: "Giờ công", numeric: true }, cell: ({ row: { original: r } }) => hoursLabel(r.totalMinutes) },
   { accessorKey: "method", header: "Cách chấm", meta: { label: "Cách chấm" }, cell: ({ row: { original: r } }) => METHOD_LABEL[r.method] },
-  { id: "ngoai-le", header: "Ngoại lệ", meta: { label: "Ngoại lệ" }, cell: ({ row: { original: r } }) => (r.exceptions.length ? <span className="whitespace-normal text-status-late-fg">{r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ")}</span> : "—") },
+  { id: "ngoai-le", header: "Ngoại lệ", meta: { label: "Ngoại lệ" }, cell: ({ row: { original: r } }) => (r.exceptions.length ? <span className="whitespace-normal text-warning-fg">{r.exceptions.map((e) => EXCEPTION_LABEL[e]).join(", ")}</span> : "—") },
   { accessorKey: "status", header: "Trạng thái", meta: { label: "Trạng thái" }, cell: ({ row: { original: r } }) => <StatusChip {...ATTENDANCE_STATUS_META[r.status]} /> },
 ];
```

**Create** `src/app/(admin)/luong/[code]/page.tsx`:

```tsx
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Download } from "lucide-react";
import { KpiStrip } from "@/components/patterns/kpi-card";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { COMPONENT_KIND_LABEL, hoursNumber, PAYROLL_STATUS_META, periodLabel } from "@/components/payroll/payroll-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPeriod, LOCK_CONFIRM, PERIOD_RANGE, type PeriodChecks } from "@/lib/data/payroll";
import { formatDate, formatDateTime, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { ATTENDANCE_STATUS_META } from "../../cham-cong/attendance-status";
import { AdjustmentDialog, CalculateButton, LockButton, RemoveAdjustmentButton } from "../period-actions";

export const metadata = { title: "Chi tiết kỳ lương" };

const TABS = { "": "Bảng lương", "dieu-chinh": "Điều chỉnh", "kiem-tra": "Kiểm tra trước khi khóa", "nhat-ky": "Nhật ký" } as const;
type Tab = keyof typeof TABS;
const money = (n: number) => <span className="tabular-nums whitespace-nowrap">{formatVnd(n)}</span>;

function lockReason(c: PeriodChecks): string {
  if (!c.calculated) return "Tính lương trước khi khóa kỳ.";
  if (c.pendingTotal > 0) return `Còn ${c.pendingTotal} bản chấm công chưa duyệt lương.`;
  if (c.stale) return "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa.";
  return "";
}

function CheckItem({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      {ok ? <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-status-on-time-mark" /> : <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-late-mark" />}
      <span><span className="sr-only">{ok ? "Đạt: " : "Chưa đạt: "}</span>{children}</span>
    </li>
  );
}

export default async function PeriodPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ code }, { tab: rawTab }] = await Promise.all([params, searchParams]);
  const ctx = await getCtx("payroll.read");
  const d = guardPage(() => getPeriod(ctx, decodeURIComponent(code)));
  const p = d.period, c = d.checks;
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : "";
  const manage = can(ctx.user, "payroll.manage");
  const open = p.status !== "locked";
  const reason = lockReason(c);
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/luong" className="text-accent-foreground hover:underline">Kỳ lương</Link><span className="text-muted-foreground"> / {p.code}</span></nav>
      <PageHeader title={`Kỳ lương ${periodLabel(p.code)}`}
        description={`${PERIOD_RANGE(p)} · chốt công ${formatDate(p.cutoffDate)}${p.calculatedAt ? ` · tính lúc ${formatDateTime(p.calculatedAt)}` : ""}${p.lockedAt ? ` · khóa lúc ${formatDateTime(p.lockedAt)}` : ""}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <StatusChip {...PAYROLL_STATUS_META[p.status]} />
          {d.rows.length > 0 && <Button asChild variant="outline"><a href={`/api/xuat/bang-luong?ky=${p.code}`} download><Download aria-hidden className="size-4" />Xuất CSV</a></Button>}
          {manage && open && <CalculateButton code={p.code} recalc={p.status === "calculated"} />}
          {manage && p.status === "calculated" && <LockButton code={p.code} canLock={c.canLock} reason={reason} description={LOCK_CONFIRM} />}
        </div>} />
      {c.stale && <p role="status" className="rounded-md border border-warning-border bg-warning-bg px-3 py-2 text-sm text-warning-fg">Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa.</p>}
      <KpiStrip label="Tổng của kỳ" items={[
        { id: "thuc-linh", label: "Tổng thực lĩnh", value: formatVnd(d.totals.netVnd), primary: true },
        { id: "so-nguoi", label: "Số người", value: String(d.totals.people) },
        { id: "thu-nhap", label: "Tổng thu nhập", value: formatVnd(d.totals.grossVnd) },
        { id: "khau-tru", label: "Tổng khấu trừ", value: formatVnd(d.totals.deductionVnd) },
      ]} />
      <LinkTabs label="Nội dung kỳ" tabs={(Object.keys(TABS) as Tab[]).map((t) => ({
        href: `/luong/${p.code}${t ? `?tab=${t}` : ""}`, label: TABS[t], active: tab === t,
        count: t === "dieu-chinh" ? d.adjustments.length : t === "kiem-tra" ? c.pendingTotal + c.missingRates.length + (c.stale ? 1 : 0) : undefined,
      }))} />

      {tab === "" && (
        <SimpleTable caption={`Bảng thanh toán tiền lương ${periodLabel(p.code)}`} empty={p.status === "open" ? "Chưa tính lương kỳ này." : "Kỳ này không có phiếu lương nào."}
          columns={["STT", "Mã NV", "Họ tên", "Giờ thường", "Giờ đêm", "Giờ làm thêm", "Giờ lễ", "Lương giờ công", "Phụ cấp", "Tổng thu nhập", "Khấu trừ", "Thực lĩnh"]}
          rows={d.rows.map((r, i) => ({ key: r.payslipId, cells: [
            String(i + 1), r.employeeCode,
            <Link key="n" href={`/luong/phieu/${r.payslipId}`} className="text-accent-foreground hover:underline">{r.employeeName}</Link>,
            hoursNumber(r.minutes.regular), hoursNumber(r.minutes.night), hoursNumber(r.minutes.overtime), hoursNumber(r.minutes.holiday),
            money(r.hourlyPayVnd), money(r.allowanceVnd), money(r.grossVnd), money(r.deductionVnd), <strong key="t">{money(r.netVnd)}</strong>,
          ] }))} />
      )}

      {tab === "dieu-chinh" && (
        <SectionCard id="dieu-chinh" title="Điều chỉnh của kỳ" description="Phụ cấp và khấu trừ nhập tay. BHXH, thuế là khoản do Công ty tự tạo, hệ thống không tính hộ."
          action={manage && open ? <AdjustmentDialog code={p.code} employees={d.employeeOptions} components={d.componentOptions} /> : undefined}>
          <SimpleTable caption="Điều chỉnh" columns={["Nhân viên", "Khoản", "Loại", "Số tiền", "Nội dung", "Người nhập", ""]} empty="Kỳ này chưa có điều chỉnh."
            rows={d.adjustments.map((a) => ({ key: a.id, cells: [
              <span key="n"><span className="block">{a.employeeName}</span><span className="text-xs text-muted-foreground">{a.employeeCode}</span></span>,
              a.componentName, COMPONENT_KIND_LABEL[a.kind], money(a.amountVnd),
              <span key="g" className="block min-w-[12rem] whitespace-normal">{a.note}{a.sourcePeriodCode && <span className="block text-xs text-muted-foreground">Sửa cho kỳ {a.sourcePeriodCode}</span>}</span>,
              <span key="u"><span className="block">{a.createdByName}</span><span className="text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</span></span>,
              manage && open ? <RemoveAdjustmentButton key="x" id={a.id} label={`${a.componentName} ${formatVnd(a.amountVnd)} của ${a.employeeName}`} /> : null,
            ] }))} />
        </SectionCard>
      )}

      {tab === "kiem-tra" && (
        <SectionCard id="kiem-tra" title="Kiểm tra trước khi khóa" description="Khóa kỳ khi cả ba mục đạt.">
          <ul className="space-y-3 text-sm" data-testid="kiem-tra">
            <CheckItem ok={c.pendingTotal === 0}>
              {c.pendingTotal === 0 ? "Mọi bản chấm công trong kỳ đã duyệt lương hoặc bị từ chối." : <>Còn {c.pendingTotal} bản chấm công chưa duyệt lương: {c.pending.map((x) => `${x.count} ${ATTENDANCE_STATUS_META[x.status].label.toLowerCase()}`).join(", ")}. <Link href={`/cham-cong?tu=${p.startDate}&den=${p.endDate}`} className="text-accent-foreground hover:underline">Mở chấm công</Link></>}
            </CheckItem>
            <CheckItem ok={c.missingRates.length === 0}>
              {c.missingRates.length === 0 ? "Mọi nhân viên có công đều có đơn giá." : <>
                {c.missingRates.length} nhân viên thiếu đơn giá: {c.missingRates.map((m) => `${m.code} ${m.name}`).join(", ")}. <Link href="/luong/cau-hinh" className="text-accent-foreground hover:underline">Thêm đơn giá</Link>
              </>}
            </CheckItem>
            <CheckItem ok={c.calculated && !c.stale}>
              {!c.calculated ? "Chưa tính lương." : c.stale ? "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa." : p.status === "locked" ? "Kỳ đã khóa." : "Dữ liệu không đổi từ lần tính gần nhất."}
            </CheckItem>
          </ul>
        </SectionCard>
      )}

      {tab === "nhat-ky" && (
        <SimpleTable caption="Nhật ký kỳ lương" columns={["Lúc", "Người làm", "Việc"]} empty="Chưa có thao tác nào."
          rows={d.activity.map((a) => ({ key: a.id, cells: [formatDateTime(a.occurredAt), a.userId ? d.userNames[a.userId] ?? "" : "Hệ thống", a.summary] }))} />
      )}
    </>
  );
}
```

**Create** `src/app/(admin)/luong/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { getCtx } from "@/lib/data/context";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { addAdjustment, calculatePeriod, createPeriod, lockPeriod, removeAdjustment } from "@/lib/data/payroll";
import { activateFormula, addComponent, addPayRate, createFormulaDraft, setComponentActive, testFormula, type FormulaSample, type FormulaTest } from "@/lib/data/payroll-config";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createPeriodAction() { return done(await withCtx((ctx) => createPeriod(ctx))); }
export async function calculatePeriodAction(code: string) { return done(await withCtx((ctx) => calculatePeriod(ctx, code))); }
export async function lockPeriodAction(code: string) { return done(await withCtx((ctx) => lockPeriod(ctx, code))); }
export async function addAdjustmentAction(code: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => addAdjustment(ctx, code, values))); }
export async function removeAdjustmentAction(id: string) { return done(await withCtx((ctx) => removeAdjustment(ctx, id))); }
export async function addPayRateAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => addPayRate(ctx, values))); }
export async function createFormulaDraftAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => createFormulaDraft(ctx, values))); }
export async function activateFormulaAction(id: string) { return done(await withCtx((ctx) => activateFormula(ctx, id))); }
export async function addComponentAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => addComponent(ctx, values))); }
export async function setComponentActiveAction(id: string, active: boolean) { return done(await withCtx((ctx) => setComponentActive(ctx, id, active))); }
/** Ô thử công thức: chỉ đọc, nhưng vẫn đòi quyền xem lương */
export async function testFormulaAction(expression: string, sample: FormulaSample): Promise<FormulaTest> {
  await getCtx("payroll.read");
  return testFormula(String(expression).slice(0, 600), sample);
}
```

**Create** `src/app/(admin)/luong/cau-hinh/page.tsx`:

```tsx
import Link from "next/link";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { COMPONENT_KIND_LABEL, FORMULA_STATUS_META } from "@/components/payroll/payroll-status";
import { getCtx } from "@/lib/data/context";
import { lockedThrough } from "@/lib/data/payroll-guard";
import { ASSUMPTION_NOTE, listComponents, listFormulas, listPayRates } from "@/lib/data/payroll-config";
import { formatDate, formatDateTime, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { addDays } from "@/lib/domain/time";
import { ActivateFormulaButton, ComponentDialog, ComponentToggle, FormulaDialog, FormulaTester, PayRateDialog } from "../config-actions";

export const metadata = { title: "Cấu hình lương" };

const TABS = { "": "Đơn giá", "cong-thuc": "Công thức", khoan: "Khoản lương" } as const;
type Tab = keyof typeof TABS;

export default async function PayrollConfigPage({ searchParams }: { searchParams: Promise<{ tab?: string; dt?: string }> }) {
  const { tab: rawTab, dt } = await searchParams;
  const ctx = await getCtx("payroll.read");
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : "";
  const manage = can(ctx.user, "payroll.manage");
  const target = dt === "employee" || dt === "job_title" ? dt : "";
  const through = lockedThrough(ctx.db);
  const formulas = tab === "cong-thuc" ? listFormulas(ctx) : [];
  const active = formulas.find((f) => f.status === "active");
  const firstOpen = ctx.db.payrollPeriods.filter((p) => p.status !== "locked").map((p) => p.startDate).sort()[0] ?? (through ? addDays(through, 1) : "");
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/luong" className="text-accent-foreground hover:underline">Kỳ lương</Link><span className="text-muted-foreground"> / Cấu hình</span></nav>
      <PageHeader title="Cấu hình lương" description={ASSUMPTION_NOTE} />
      <LinkTabs label="Cấu hình" tabs={(Object.keys(TABS) as Tab[]).map((t) => ({ href: `/luong/cau-hinh${t ? `?tab=${t}` : ""}`, label: TABS[t], active: tab === t }))} />

      {tab === "" && (() => {
        const rates = listPayRates(ctx, { target });
        const employees = ctx.db.employees.filter((e) => e.status !== "terminated").sort((a, b) => a.code.localeCompare(b.code)).map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` }));
        const jobTitles = [...new Set(ctx.db.employees.map((e) => e.jobTitle))].sort((a, b) => a.localeCompare(b, "vi"));
        return (
          <SectionCard id="don-gia" title="Đơn giá theo giờ" description="Mới nhất trước. Đơn giá bắt đầu trong kỳ đã khóa không sửa được."
            action={manage ? <PayRateDialog employees={employees} jobTitles={jobTitles} minDate={through} /> : undefined}>
            <div className="mb-3"><UrlSelect param="dt" label="Áp cho" value={target} allLabel="Tất cả" options={[{ value: "employee", label: "Riêng từng người" }, { value: "job_title", label: "Theo chức danh" }]} /></div>
            <SimpleTable caption="Đơn giá" columns={["Áp cho", "Đơn giá", "Hiệu lực", "Trạng thái", "Người nhập"]} empty="Chưa có đơn giá nào."
              rows={rates.map((r) => ({ key: r.id, cells: [
                <span key="a"><span className="block">{r.label}</span><span className="text-xs text-muted-foreground">{r.target === "employee" ? "Riêng nhân viên" : "Chức danh"}</span></span>,
                <span key="v" className="tabular-nums">{formatVnd(r.hourlyRateVnd)}/giờ</span>,
                `${formatDate(r.effectiveFrom)} – ${r.effectiveTo ? formatDate(r.effectiveTo) : "nay"}`,
                <span key="s" className="flex flex-wrap gap-1">{r.current && <StatusChip tone="on-time" label="Hiện hành" />}{r.locked && <StatusChip tone="upcoming" label="Đã vào kỳ khóa" />}</span>,
                r.createdByName,
              ] }))} />
          </SectionCard>
        );
      })()}

      {tab === "cong-thuc" && (
        <>
          <SectionCard id="phien-ban" title="Phiên bản công thức" description="Chỉ một phiên bản đang dùng. Tính kỳ nào dùng phiên bản đang dùng lúc tính; phiếu lưu lại phiên bản đã dùng."
            action={manage ? <FormulaDialog current={active?.expression ?? ""} /> : undefined}>
            <SimpleTable caption="Phiên bản" columns={["Phiên bản", "Tên", "Biểu thức", "Trạng thái", "Hiệu lực từ", "Người tạo", ""]} empty="Chưa có công thức."
              rows={formulas.map((f) => ({ key: f.id, cells: [
                `${f.code} v${f.version}`, f.name, <code key="e" className="block min-w-[16rem] whitespace-normal break-all text-xs">{f.expression}</code>,
                <StatusChip key="s" {...FORMULA_STATUS_META[f.status]} />, f.effectiveFrom ? formatDate(f.effectiveFrom) : "—",
                <span key="u"><span className="block">{f.createdByName}</span><span className="text-xs text-muted-foreground">{formatDateTime(f.createdAt)}</span></span>,
                manage && f.status === "draft" && firstOpen ? <ActivateFormulaButton key="k" id={f.id} version={f.version} from={firstOpen} /> : null,
              ] }))} />
          </SectionCard>
          <SectionCard id="thu" title="Thử công thức" description="Nhập số giờ và đơn giá để xem kết quả. Không lưu gì.">
            <FormulaTester initial={active?.expression ?? ""} />
          </SectionCard>
        </>
      )}

      {tab === "khoan" && (
        <SectionCard id="khoan" title="Khoản lương" description="Khoản dùng khi nhập điều chỉnh. Bảo hiểm và thuế là khoản Công ty tự tạo; hệ thống không tính hộ."
          action={manage ? <ComponentDialog /> : undefined}>
          <SimpleTable caption="Khoản lương" columns={["Mã", "Tên", "Loại", "Đã dùng", "Trạng thái", ""]} empty="Chưa có khoản nào."
            rows={listComponents(ctx).map((c) => ({ key: c.id, cells: [
              <code key="c" className="text-xs">{c.code}</code>, c.name, COMPONENT_KIND_LABEL[c.kind], `${c.usedCount} lần`,
              <StatusChip key="s" tone={c.active ? "on-time" : "missed"} label={c.active ? "Đang dùng" : "Ngừng dùng"} />,
              manage && c.kind !== "earning" ? <ComponentToggle key="t" id={c.id} name={c.name} active={c.active} /> : null,
            ] }))} />
        </SectionCard>
      )}
    </>
  );
}
```

**Create** `src/app/(admin)/luong/config-actions.tsx`:

```tsx
"use client";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical, Plus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { FORMULA_VARIABLES } from "@/lib/domain/formula";
import type { FormulaTest } from "@/lib/data/payroll-config";
import { activateFormulaAction, addComponentAction, addPayRateAction, createFormulaDraftAction, setComponentActiveAction, testFormulaAction } from "./actions";

export function PayRateDialog({ employees, jobTitles, minDate }: { employees: { value: string; label: string }[]; jobTitles: string[]; minDate: string | null }) {
  return (
    <FormDialog title="Thêm đơn giá" description={`Đơn giá theo giờ. Đơn giá riêng của nhân viên ưu tiên hơn đơn giá chức danh.${minDate ? ` Ngày bắt đầu phải sau ${formatDate(minDate)} (kỳ đã khóa).` : ""}`} size="sheet"
      trigger={<Button><Plus aria-hidden className="size-4" />Thêm đơn giá</Button>}>
      <SchemaForm schemaKey="payRate" submitLabel="Lưu đơn giá" successMessage="Đã thêm đơn giá" action={addPayRateAction}
        defaults={{ target: "job_title", employeeId: "", jobTitle: jobTitles[0] ?? "", hourlyRateVnd: "", effectiveFrom: "", effectiveTo: "" }}
        fields={[
          { name: "target", label: "Áp cho", type: "select", required: true, span: 6, options: [{ value: "job_title", label: "Mọi người cùng chức danh" }, { value: "employee", label: "Một nhân viên" }] },
          { name: "jobTitle", label: "Chức danh", type: "select", span: 6, hint: "Dùng khi áp theo chức danh.", options: jobTitles.map((t) => ({ value: t, label: t })) },
          { name: "employeeId", label: "Nhân viên", type: "select", span: 6, hint: "Dùng khi áp cho một nhân viên.", options: [{ value: "", label: "Chọn nhân viên" }, ...employees] },
          { name: "hourlyRateVnd", label: "Đơn giá (đồng/giờ)", type: "number", required: true, inputMode: "numeric", span: 6 },
          { name: "effectiveFrom", label: "Từ ngày", type: "date", required: true },
          { name: "effectiveTo", label: "Đến ngày", type: "date", hint: "Bỏ trống nếu chưa biết. Đơn giá cũ để ngỏ sẽ tự đóng vào hôm trước." },
        ]} />
    </FormDialog>
  );
}

export function FormulaDialog({ current }: { current: string }) {
  return (
    <FormDialog title="Tạo bản nháp công thức" description={`Biến dùng được: ${FORMULA_VARIABLES.join(", ")}. Hàm: min, max, round. Bản nháp chưa áp dụng cho tới khi kích hoạt.`} size="sheet"
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Tạo bản nháp</Button>}>
      <SchemaForm schemaKey="payFormula" submitLabel="Lưu bản nháp" successMessage="Đã lưu bản nháp" action={createFormulaDraftAction}
        defaults={{ name: "Lương giờ công", expression: current }}
        fields={[
          { name: "name", label: "Tên", type: "text", required: true, span: 6 },
          { name: "expression", label: "Công thức", type: "textarea", required: true },
        ]} />
    </FormDialog>
  );
}

export function ActivateFormulaButton({ id, version, from }: { id: string; version: number; from: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog title={`Kích hoạt phiên bản ${version}?`} description={`Áp dụng từ ${formatDate(from)} (đầu kỳ đang mở sớm nhất). Phiên bản đang dùng chuyển sang Ngừng dùng. Phiếu của kỳ đã khóa giữ nguyên.`}
      confirmLabel="Kích hoạt" trigger={<Button size="sm" disabled={pending}>Kích hoạt</Button>}
      onConfirm={() => start(async () => {
        const res = await activateFormulaAction(id);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success(`Đã kích hoạt phiên bản ${version}. Tính lại kỳ đang mở để áp dụng.`); router.refresh();
      })} />
  );
}

const SAMPLE_LABEL: Record<(typeof FORMULA_VARIABLES)[number], string> = { gio_thuong: "Giờ thường", gio_dem: "Giờ đêm", gio_them: "Giờ làm thêm", gio_le: "Giờ lễ", don_gia: "Đơn giá" };

/** Ô thử: nhập giờ và đơn giá → kết quả, hoặc lỗi kèm vị trí (L2). Không ghi gì. */
export function FormulaTester({ initial }: { initial: string }) {
  const id = useId();
  const [expr, setExpr] = useState(initial);
  const [sample, setSample] = useState<Record<string, string>>({ gio_thuong: "176", gio_dem: "40", gio_them: "8", gio_le: "0", don_gia: "28000" });
  const [result, setResult] = useState<FormulaTest | null>(null);
  const [pending, start] = useTransition();
  const run = () => start(async () => {
    setResult(await testFormulaAction(expr, Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, Number(v.replace(",", "."))]))));
  });
  return (
    <div className="space-y-3">
      <Field label="Công thức cần thử" htmlFor={`${id}-expr`} error={result && !result.ok ? `${result.error} (vị trí ${result.pos + 1})` : undefined}>
        <Textarea id={`${id}-expr`} value={expr} onChange={(e) => { setExpr(e.target.value); setResult(null); }} rows={3} className="font-mono" aria-invalid={result !== null && !result.ok} />
      </Field>
      {result && !result.ok && (
        <pre aria-hidden className="overflow-x-auto rounded bg-muted p-2 text-xs" data-testid="vi-tri-loi">{expr}{"\n"}{" ".repeat(Math.max(0, result.pos))}^</pre>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {FORMULA_VARIABLES.map((k) => (
          <Field key={k} label={SAMPLE_LABEL[k]} htmlFor={`${id}-${k}`}>
            <Input id={`${id}-${k}`} inputMode="decimal" value={sample[k] ?? ""} onChange={(e) => { setSample((s) => ({ ...s, [k]: e.target.value })); setResult(null); }} />
          </Field>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={run} disabled={pending}><FlaskConical aria-hidden className="size-4" />Thử công thức</Button>
        <p role="status" className="text-sm">{result?.ok ? <>Kết quả: <strong className="tabular-nums" data-testid="ket-qua-thu">{formatVnd(result.value)}</strong></> : ""}</p>
      </div>
    </div>
  );
}

export function ComponentDialog() {
  return (
    <FormDialog title="Thêm khoản lương" description="Phụ cấp cộng vào thu nhập, khấu trừ trừ vào thực lĩnh. Số tiền nhập ở Điều chỉnh của từng kỳ." size="dialog"
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm khoản</Button>}>
      <SchemaForm schemaKey="payComponent" submitLabel="Lưu khoản" successMessage="Đã thêm khoản" action={addComponentAction}
        defaults={{ code: "", name: "", kind: "allowance" }}
        fields={[
          { name: "code", label: "Mã", type: "text", required: true, hint: "Viết hoa không dấu, ví dụ PC_XANG" },
          { name: "kind", label: "Loại", type: "select", required: true, options: [{ value: "allowance", label: "Phụ cấp" }, { value: "deduction", label: "Khấu trừ" }] },
          { name: "name", label: "Tên khoản", type: "text", required: true, span: 6 },
        ]} />
    </FormDialog>
  );
}

export function ComponentToggle({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = () => start(async () => {
    const res = await setComponentActiveAction(id, !active);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(active ? `Đã ngừng dùng ${name}` : `Đã dùng lại ${name}`); router.refresh();
  });
  if (!active) return <Button size="sm" variant="outline" disabled={pending} onClick={go}>Dùng lại</Button>;
  return <ConfirmDialog title={`Ngừng dùng ${name}?`} description="Khoản không còn trong danh sách khi thêm điều chỉnh. Điều chỉnh đã nhập giữ nguyên." confirmLabel="Ngừng dùng"
    trigger={<Button size="sm" variant="outline" disabled={pending}>Ngừng dùng</Button>} onConfirm={go} />;
}
```

**Create** `src/app/(admin)/luong/page.tsx`:

```tsx
import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { PAYROLL_STATUS_META, periodLabel } from "@/components/payroll/payroll-status";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { listPeriods, PERIOD_RANGE } from "@/lib/data/payroll";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { CreatePeriodButton } from "./period-actions";

export const metadata = { title: "Lương" };

export default async function PayrollPage() {
  const ctx = await getCtx("payroll.read");
  const periods = listPeriods(ctx);
  const manage = can(ctx.user, "payroll.manage");
  return (
    <>
      <PageHeader title="Kỳ lương" description="Kỳ theo tháng, chốt công ngày 3 tháng sau. Tính lương lấy bản chấm công đã duyệt lương; khóa kỳ thì không sửa được nữa."
        actions={<div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/luong/cau-hinh">Cấu hình lương</Link></Button>
          {manage && <CreatePeriodButton />}
        </div>} />
      <SimpleTable caption="Các kỳ lương" columns={["Kỳ", "Từ – đến", "Ngày chốt công", "Trạng thái", "Số phiếu", "Tổng thực lĩnh"]} empty="Chưa có kỳ lương nào. Bấm Tạo kỳ để bắt đầu."
        rows={periods.map((p) => ({ key: p.id, cells: [
          <Link key="k" href={`/luong/${p.code}`} className="font-medium text-accent-foreground hover:underline">{periodLabel(p.code)}</Link>,
          PERIOD_RANGE(p), formatDate(p.cutoffDate), <StatusChip key="s" {...PAYROLL_STATUS_META[p.status]} />,
          String(p.payslipCount), <span key="t" className="tabular-nums">{p.payslipCount ? formatVnd(p.netTotalVnd) : "—"}</span>,
        ] }))} />
    </>
  );
}
```

**Create** `src/app/(admin)/luong/period-actions.tsx`:

```tsx
"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, CalendarPlus, Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/domain/format";
import type { MissingRate } from "@/lib/data/payroll";
import { addAdjustmentAction, calculatePeriodAction, createPeriodAction, lockPeriodAction, removeAdjustmentAction } from "./actions";

export function CreatePeriodButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button disabled={pending} onClick={() => start(async () => {
      const res = await createPeriodAction();
      if (!res.ok) { toast.error(res.error); return; }
      toast.success(`Đã tạo kỳ ${res.data.code}`);
      router.push(`/luong/${res.data.code}`);
    })}><CalendarPlus aria-hidden className="size-4" />Tạo kỳ</Button>
  );
}

/** Tính lương; thiếu đơn giá thì mở hộp liệt kê nhân viên và ngày thiếu (L7) */
export function CalculateButton({ code, recalc }: { code: string; recalc: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [missing, setMissing] = useState<MissingRate[] | null>(null);
  return (
    <>
      <Button variant={recalc ? "outline" : "default"} disabled={pending} onClick={() => start(async () => {
        const res = await calculatePeriodAction(code);
        if (!res.ok) { toast.error(res.error); return; }
        if ("missingRates" in res.data) { setMissing(res.data.missingRates); return; }
        toast.success(`Đã tính ${res.data.payslips} phiếu lương`); router.refresh();
      })}><Calculator aria-hidden className="size-4" />{recalc ? "Tính lại" : "Tính lương"}</Button>
      <Dialog open={missing !== null} onOpenChange={(o) => { if (!o) setMissing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chưa tính được: {missing?.length ?? 0} nhân viên thiếu đơn giá</DialogTitle>
            <DialogDescription>Chưa lưu phiếu nào. Thêm đơn giá ở Cấu hình lương rồi tính lại.</DialogDescription>
          </DialogHeader>
          <ul className="max-h-72 space-y-1 overflow-auto text-sm" data-testid="thieu-don-gia">
            {missing?.map((m) => <li key={m.employeeId}><span className="font-medium">{m.code} · {m.name}</span><span className="block text-xs text-muted-foreground">Ngày: {m.dates.map(formatDate).join(", ")}</span></li>)}
          </ul>
          <div className="flex justify-end"><Button asChild variant="outline"><Link href="/luong/cau-hinh">Mở Cấu hình lương</Link></Button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function LockButton({ code, canLock, reason, description }: { code: string; canLock: boolean; reason: string; description: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!canLock) return <Button disabled title={reason}><Lock aria-hidden className="size-4" />Khóa kỳ</Button>;
  return (
    <ConfirmDialog title={`Khóa kỳ ${code}?`} description={description} confirmLabel="Khóa kỳ" destructive
      trigger={<Button disabled={pending}><Lock aria-hidden className="size-4" />Khóa kỳ</Button>}
      onConfirm={() => start(async () => {
        const res = await lockPeriodAction(code);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success(`Đã khóa kỳ ${code}`); router.refresh();
      })} />
  );
}

export function AdjustmentDialog({ code, employees, components }: { code: string; employees: { value: string; label: string }[]; components: { value: string; label: string }[] }) {
  return (
    <FormDialog title="Thêm điều chỉnh" description="Phụ cấp hoặc khấu trừ của kỳ này. Sửa sai của kỳ đã khóa cũng ghi ở đây." size="sheet"
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm điều chỉnh</Button>}>
      <SchemaForm schemaKey="adjustment" submitLabel="Lưu điều chỉnh" successMessage="Đã thêm điều chỉnh. Tính lại để cập nhật phiếu."
        action={(v) => addAdjustmentAction(code, v)}
        defaults={{ employeeId: "", componentId: components[0]?.value ?? "", amountVnd: "", note: "" }}
        fields={[
          { name: "employeeId", label: "Nhân viên", type: "select", required: true, span: 6, options: [{ value: "", label: "Chọn nhân viên" }, ...employees] },
          { name: "componentId", label: "Khoản", type: "select", required: true, span: 6, options: components },
          { name: "amountVnd", label: "Số tiền (đồng)", type: "number", required: true, inputMode: "numeric", hint: "Số nguyên dương, không dấu chấm" },
          { name: "note", label: "Nội dung", type: "textarea", required: true },
        ]} />
    </FormDialog>
  );
}

export function RemoveAdjustmentButton({ id, label }: { id: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog title="Xóa điều chỉnh?" description={`${label}. Tính lại để cập nhật phiếu.`} confirmLabel="Xóa" destructive
      trigger={<Button variant="ghost" size="sm" disabled={pending} aria-label={`Xóa điều chỉnh ${label}`}><Trash2 aria-hidden className="size-4" /></Button>}
      onConfirm={() => start(async () => {
        const res = await removeAdjustmentAction(id);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success("Đã xóa điều chỉnh"); router.refresh();
      })} />
  );
}
```

**Create** `src/app/(admin)/luong/phieu/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { periodLabel } from "@/components/payroll/payroll-status";
import { PayslipView } from "@/components/payroll/payslip-view";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPayslip } from "@/lib/data/payslips";
import { PrintButton } from "./print-button";

export const metadata = { title: "Phiếu lương" };

export default async function PayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("payroll.read");
  const d = guardPage(() => getPayslip(ctx, decodeURIComponent(id)));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm print:hidden">
        <Link href="/luong" className="text-accent-foreground hover:underline">Kỳ lương</Link><span className="text-muted-foreground"> / </span>
        <Link href={`/luong/${d.periodCode}`} className="text-accent-foreground hover:underline">{d.periodCode}</Link><span className="text-muted-foreground"> / {d.employee.code}</span>
      </nav>
      <div className="print:hidden"><PageHeader title={`Phiếu lương ${d.employee.name}`} description={`${periodLabel(d.periodCode)}${d.periodStatus === "locked" ? "" : " · kỳ chưa khóa, số liệu còn có thể đổi"}`} actions={<PrintButton />} /></div>
      <PayslipView detail={d} variant="web" />
    </>
  );
}
```

**Create** `src/app/(admin)/luong/phieu/[id]/print-button.tsx`:

```tsx
"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden className="size-4" />In phiếu</Button>;
}
```

**Modify** `src/app/(admin)/nhan-su/[id]/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/[id]/page.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/[id]/page.tsx
@@ -9,6 +9,8 @@ import { recentShiftsOf } from "@/lib/data/attendance";
 import { ShiftSection } from "@/components/employee/shift-section";
 import { toVnDate } from "@/lib/domain/time";
 import { EmployeeHeader } from "./employee-header";
+import { PayRateSection } from "@/components/employee/pay-rate-section";
+import { ratesForEmployee } from "@/lib/data/payroll-config";
 import { ComplianceTab, ConductTab, ContractTab, PersonalTab, TrainingTab, WorkTab } from "./tabs";
 
 export const metadata: Metadata = { title: "Hồ sơ nhân viên" };
@@ -22,12 +24,13 @@ export default async function EmployeeDetailPage({ params, searchParams }: { par
   const sites = [...new Map(d.history.map((h) => [h.siteId, { value: h.siteId, label: h.siteName }])).values()];
   const shifts = can(ctx.user, "attendance.read") ? recentShiftsOf(ctx, d.employee.id) : null;
   const shiftSection = <ShiftSection employeeId={d.employee.id} data={shifts} period={toVnDate(ctx.now).slice(0, 7)} />;
+  const payRateSection = d.can.sensitive ? <PayRateSection data={can(ctx.user, "payroll.read") ? ratesForEmployee(ctx, d.employee.id) : null} /> : null;
   const tabs = [
     { value: "cong-tac", label: "Công tác", content: <WorkTab d={d} branches={branches} shiftSection={shiftSection} /> },
     { value: "ca-nhan", label: "Cá nhân", content: <PersonalTab d={d} /> },
     { value: "dao-tao", label: "Đào tạo & chứng chỉ", content: <TrainingTab d={d} /> },
     { value: "khen-thuong-ky-luat", label: "Khen thưởng & kỷ luật", content: <ConductTab d={d} sites={sites} /> },
-    ...(d.can.sensitive ? [{ value: "hop-dong-luong", label: "Hợp đồng & lương", content: <ContractTab d={d} /> }] : []),
+    ...(d.can.sensitive ? [{ value: "hop-dong-luong", label: "Hợp đồng & lương", content: <ContractTab d={d} payRateSection={payRateSection} /> }] : []),
     { value: "ho-so-tuan-thu", label: "Hồ sơ & tuân thủ", content: <ComplianceTab d={d} /> },
   ];
   return <RecordLayout header={<EmployeeHeader d={d} />} tabs={tabs} activity={d.activity} users={d.userNames} />;
```

**Modify** `src/app/(admin)/nhan-su/[id]/tabs.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx
@@ -163,7 +163,7 @@ export function ConductTab({ d, sites }: { d: EmployeeDetail; sites: { value: st
 const LABOR_TYPE = { indefinite: "Không xác định thời hạn", definite: "Xác định thời hạn", probation: "Thử việc" } as const;
 const CONTRACT_STATUS = { active: "Hiệu lực", expired: "Hết hạn", terminated: "Đã chấm dứt" } as const;
 
-export function ContractTab({ d }: { d: EmployeeDetail }) {
+export function ContractTab({ d, payRateSection }: { d: EmployeeDetail; payRateSection?: React.ReactNode }) {
   const contracts = d.contracts ?? [];
   return (
     <>
@@ -171,9 +171,7 @@ export function ContractTab({ d }: { d: EmployeeDetail }) {
         <SimpleTable caption="Hợp đồng lao động" columns={["Số HĐ", "Loại", "Ngày ký", "Từ", "Đến", "Trạng thái"]} empty="Chưa có hợp đồng."
           rows={contracts.map((c) => ({ key: c.id, cells: [<span key="n" className="font-mono">{c.contractNo}</span>, LABOR_TYPE[c.laborType], formatDate(c.signedDate), formatDate(c.effectiveFrom), c.effectiveTo ? formatDate(c.effectiveTo) : "—", c.status === "active" ? current : CONTRACT_STATUS[c.status]] }))} />
       </SectionCard>
-      <SectionCard id="don-gia" title="Đơn giá theo giờ" description="Đề xuất – có khi triển khai module Lương (đợt 3).">
-        <p className="text-sm text-muted-foreground">Chưa cấu hình đơn giá.</p>
-      </SectionCard>
+      {payRateSection}
       <SectionCard id="bao-hiem" title="Bảo hiểm">
         <DefinitionList items={[
           { label: "Mã số BHXH", value: d.employee.socialInsuranceNo, mono: true },
```

**Create** `src/app/api/xuat/bang-luong/route.ts`:

```ts
import { NextResponse } from "next/server";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { payrollCsv } from "@/lib/data/payroll";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

const deny = (status: number, msg: string) => new NextResponse(msg, { status, headers: { "Cache-Control": "no-store" } });

/** GET /api/xuat/bang-luong?ky=yyyy-MM: bảng lương CSV (L12), kiểm quyền như trang kỳ lương */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return deny(401, "Chưa đăng nhập");
  if (!can(user, "payroll.read")) return deny(403, "Không có quyền");
  const code = new URL(req.url).searchParams.get("ky") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(code)) return deny(400, "Mã kỳ phải có dạng yyyy-MM");
  try {
    const { csv, filename } = payrollCsv({ db: getDb(), user, scope: user.scope, now: getNow() }, code);
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ForbiddenError) return deny(403, "Không có quyền");
    if (e instanceof NotFoundError) return deny(404, "Không tìm thấy kỳ lương");
    throw e;
  }
}
```

**Create** `src/components/employee/pay-rate-section.tsx`:

```tsx
import Link from "next/link";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import type { ratesForEmployee } from "@/lib/data/payroll-config";
import { formatDate, formatVnd } from "@/lib/domain/format";

/** Hồ sơ nhân viên, tab Hợp đồng & lương: đơn giá hiện hành và lịch sử (riêng người và theo chức danh) */
export function PayRateSection({ data }: { data: ReturnType<typeof ratesForEmployee> | null }) {
  if (!data) {
    return (
      <SectionCard id="don-gia" title="Đơn giá theo giờ">
        <p className="text-sm text-muted-foreground">Kế toán quản lý đơn giá. Bạn không có quyền xem.</p>
      </SectionCard>
    );
  }
  const c = data.current;
  return (
    <SectionCard id="don-gia" title="Đơn giá theo giờ" action={<Link className="text-sm text-accent-foreground hover:underline" href="/luong/cau-hinh">Sửa ở Cấu hình lương</Link>}>
      <p className="mb-3 text-sm" data-testid="don-gia-hien-hanh">
        {c ? <>Hiện hành: <strong className="tabular-nums">{formatVnd(c.hourlyRateVnd)}/giờ</strong> từ {formatDate(c.effectiveFrom)} ({c.source === "employee" ? "riêng của nhân viên" : `theo chức danh ${c.label}`})</>
          : <span className="text-warning-fg">Chưa có đơn giá áp cho hôm nay. Tính lương sẽ báo thiếu.</span>}
      </p>
      <SimpleTable caption="Lịch sử đơn giá" columns={["Áp cho", "Đơn giá", "Hiệu lực", ""]} empty="Chưa có đơn giá."
        rows={data.history.map((r) => ({ key: r.id, cells: [
          r.target === "employee" ? "Riêng nhân viên" : `Chức danh ${r.label}`, <span key="v" className="tabular-nums">{formatVnd(r.hourlyRateVnd)}/giờ</span>,
          `${formatDate(r.effectiveFrom)} – ${r.effectiveTo ? formatDate(r.effectiveTo) : "nay"}`,
          r.id === c?.id ? <StatusChip key="s" tone="on-time" label="Hiện hành" /> : null,
        ] }))} />
    </SectionCard>
  );
}
```

**Create** `src/components/payroll/payroll-status.ts`:

```ts
import type { ChipMeta } from "@/components/patterns/business-status";
import type { ComponentKind, FormulaStatus, PayrollStatus } from "@/lib/domain/types";

export const PAYROLL_STATUS_META: Record<PayrollStatus, ChipMeta> = {
  open: { label: "Đang mở", tone: "upcoming" }, calculated: { label: "Đã tính", tone: "pending-sync" }, locked: { label: "Đã khóa", tone: "on-time" },
};
export const FORMULA_STATUS_META: Record<FormulaStatus, ChipMeta> = {
  draft: { label: "Bản nháp", tone: "pending-sync" }, active: { label: "Đang dùng", tone: "on-time" }, retired: { label: "Ngừng dùng", tone: "missed" },
};
export const COMPONENT_KIND_LABEL: Record<ComponentKind, string> = { earning: "Thu nhập theo giờ", allowance: "Phụ cấp", deduction: "Khấu trừ" };
/** "Tháng 12/2026" */
export const periodLabel = (code: string) => `Tháng ${code.slice(5, 7)}/${code.slice(0, 4)}`;
/** Giờ dạng số thập phân, tối đa 2 chữ số: 7,5 */
export const hoursNumber = (minutes: number) => (Math.round((minutes / 60) * 100) / 100).toLocaleString("vi-VN");
```

**Create** `src/components/payroll/payslip-view.tsx`:

```tsx
import { DefinitionList } from "@/components/patterns/section-card";
import { formatDate, formatDateTime, formatVnd } from "@/lib/domain/format";
import type { PayslipDetail } from "@/lib/data/payslips";
import type { PayslipLine } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { hoursNumber, periodLabel } from "./payroll-status";

function Block({ id, title, children, className }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={`${id}-title`} data-testid={`phieu-${id}`} className={cn("space-y-2 border-b border-border pb-4 last:border-0 print:break-inside-avoid", className)}>
      <h2 id={`${id}-title`} className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Lines({ lines, empty, total, totalLabel, negative }: { lines: PayslipLine[]; empty: string; total: number; totalLabel: string; negative?: boolean }) {
  if (lines.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <table className="w-full text-sm">
      <tbody>
        {lines.map((l, n) => (
          <tr key={n} className="align-top">
            <td className="py-1 pr-3">
              <span className="block">{l.description}</span>
              {l.quantity !== null && l.unitAmountVnd !== null && <span className="block text-xs text-muted-foreground">{l.quantity.toLocaleString("vi-VN")} giờ × {formatVnd(l.unitAmountVnd)}</span>}
            </td>
            <td className="py-1 text-right tabular-nums whitespace-nowrap">{negative ? "−" : ""}{formatVnd(l.amountVnd)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot><tr className="border-t border-border font-medium"><th scope="row" className="py-1 pr-3 text-left">{totalLabel}</th><td className="py-1 text-right tabular-nums">{negative ? "−" : ""}{formatVnd(total)}</td></tr></tfoot>
    </table>
  );
}

/**
 * Phiếu lương theo spec giao diện 6.7: đầu phiếu → giờ công → thu nhập → khấu trừ → thực lĩnh → căn cứ tính (thu gọn).
 * Dùng chung cho web (/luong/phieu/[id]) và app bảo vệ (/m/phieu-luong/[id]).
 */
export function PayslipView({ detail: d, variant }: { detail: PayslipDetail; variant: "web" | "app" }) {
  const gross = [...d.earnings, ...d.allowances];
  return (
    <article aria-label={`Phiếu lương ${periodLabel(d.periodCode)}`} className={cn("space-y-4 rounded-lg border border-border bg-card p-4 print:border-0 print:p-0", variant === "web" && "max-w-3xl sm:p-6")}>
      <Block id="dau-phieu" title="Phiếu lương">
        <p className="text-lg font-semibold">{d.employee.name}</p>
        <DefinitionList items={[
          { label: "Mã nhân viên", value: d.employee.code },
          { label: "Kỳ lương", value: `${periodLabel(d.periodCode)} (${formatDate(d.periodStart)} – ${formatDate(d.periodEnd)})` },
          { label: "Chức danh", value: d.employee.jobTitle },
          { label: "Mục tiêu", value: d.employee.siteNames.join(", ") || "—" },
        ]} />
      </Block>
      <Block id="gio-cong" title="Giờ công">
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {([["regular", "Giờ thường"], ["night", "Giờ đêm"], ["overtime", "Giờ làm thêm"], ["holiday", "Giờ lễ"]] as const).map(([k, label]) => (
            <div key={k} className="rounded-md bg-muted/50 p-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{hoursNumber(d.minutes[k])}</dd></div>
          ))}
        </dl>
      </Block>
      <Block id="thu-nhap" title="Thu nhập"><Lines lines={gross} empty="Không có khoản thu nhập." total={d.grossVnd} totalLabel="Tổng thu nhập" /></Block>
      <Block id="khau-tru" title="Khấu trừ"><Lines lines={d.deductions} empty="Không có khoản khấu trừ." total={d.deductionVnd} totalLabel="Tổng khấu trừ" negative /></Block>
      <Block id="thuc-linh" title="Thực lĩnh">
        <p className="text-3xl font-bold tabular-nums" data-testid="thuc-linh">{formatVnd(d.netVnd)}</p>
      </Block>
      <Block id="can-cu" title="Căn cứ tính">
        <details className="text-sm">
          <summary className="cursor-pointer text-accent-foreground">Xem đơn giá và công thức đã dùng</summary>
          <div className="mt-2 space-y-2">
            <ul className="list-disc space-y-1 pl-5">
              {d.rateSnapshot.map((r) => <li key={r.rateId}>Đơn giá {formatVnd(r.hourlyRateVnd)}/giờ từ {formatDate(r.effectiveFrom)} ({r.source === "employee" ? "riêng của nhân viên" : "theo chức danh"})</li>)}
              {d.rateSnapshot.length === 0 && <li>Không có giờ công trong kỳ.</li>}
            </ul>
            <p>Công thức {d.formulaSnapshot.code} phiên bản {d.formulaSnapshot.version}: <code className="break-all rounded bg-muted px-1">{d.formulaSnapshot.expression}</code></p>
            <p className="text-muted-foreground">Tính lúc {formatDateTime(d.calculatedAt)}.</p>
          </div>
        </details>
      </Block>
    </article>
  );
}
```

**Modify** `src/components/shift/roster-grid.tsx`:

```diff
--- a/apps/web/src/components/shift/roster-grid.tsx
+++ b/apps/web/src/components/shift/roster-grid.tsx
@@ -52,7 +52,7 @@ export function RosterGrid({ days, rows, gaps, issues, editable, today, onAdd, o
                         <button key={a.id} type="button" data-testid="chip-ca" onClick={() => onOpen?.(a)}
                           aria-label={`${row.name}, ${dayLabel(d)}, ca ${a.templateCode} ${a.timeLabel}${a.status === "absent" ? ", vắng" : a.status === "replaced" ? ", đã có người thay" : ""}${errs.length ? ", có lỗi" : ""}`}
                           className={cn("flex min-h-9 w-full items-center gap-1 rounded border bg-card px-2 py-1 text-left text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
-                            a.status === "absent" && "border-status-missed-mark text-status-missed-fg", a.status === "replaced" && "text-muted-foreground line-through")}>
+                            a.status === "absent" && "border-status-missed-mark text-danger-fg", a.status === "replaced" && "text-muted-foreground line-through")}>
                           {errs.length > 0 && <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-destructive" />}
                           <span className="font-semibold">{a.templateCode}</span>
                           <span className="tabular-nums text-muted-foreground">{a.timeLabel}</span>
@@ -75,7 +75,7 @@ export function RosterGrid({ days, rows, gaps, issues, editable, today, onAdd, o
             <th scope="row" className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">Ca trống</th>
             {days.map((d) => {
               const g = gaps.filter((x) => x.date === d);
-              return <td key={d} className="border-l px-2 py-2 align-top text-xs">{g.length === 0 ? <span className="text-muted-foreground">—</span> : g.map((x) => <span key={x.templateId} className="block font-medium text-status-missed-fg">{x.templateCode} thiếu {x.missing}</span>)}</td>;
+              return <td key={d} className="border-l px-2 py-2 align-top text-xs">{g.length === 0 ? <span className="text-muted-foreground">—</span> : g.map((x) => <span key={x.templateId} className="block font-medium text-danger-fg">{x.templateCode} thiếu {x.missing}</span>)}</td>;
             })}
           </tr>
         </tbody>
```

**Modify** `src/components/shift/roster-issues.tsx`:

```diff
--- a/apps/web/src/components/shift/roster-issues.tsx
+++ b/apps/web/src/components/shift/roster-issues.tsx
@@ -4,7 +4,7 @@ import { dayLabel, issueDomId } from "./shift-status";
 
 /** Danh sách lỗi (chặn công bố) và cảnh báo của lịch. Mỗi dòng có id để ô lịch trỏ tới bằng aria-describedby. */
 export function RosterIssues({ issues }: { issues: RosterIssue[] }) {
-  if (issues.length === 0) return <p className="flex items-center gap-2 text-sm text-status-on-time-fg"><CircleCheck aria-hidden className="size-4 text-status-on-time-mark" />Lịch không có lỗi hay cảnh báo.</p>;
+  if (issues.length === 0) return <p className="flex items-center gap-2 text-sm text-foreground"><CircleCheck aria-hidden className="size-4 text-status-on-time-mark" />Lịch không có lỗi hay cảnh báo.</p>;
   const order = issues.map((issue, index) => ({ issue, index })).sort((a, b) => Number(a.issue.severity !== "error") - Number(b.issue.severity !== "error"));
   return (
     <ul className="space-y-2" aria-label="Lỗi và cảnh báo của lịch">
```

**Create** `src/lib/data/payroll-config.ts`:

```ts
import { payComponentSchema, payFormulaSchema, payRateSchema } from "@/lib/domain/dot3-schemas";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { evalFormula, FORMULA_VARIABLES, FormulaError, parseFormula } from "@/lib/domain/formula";
import { overlappingRates, pickRate } from "@/lib/domain/payroll";
import { addDays, toIsoVn, toVnDate } from "@/lib/domain/time";
import type { ComponentKind, FormulaStatus, ID, ISODate, PayComponent, PayFormula, PayRateRecord } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { lockedThrough } from "./payroll-guard";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const ASSUMPTION_NOTE = "Số liệu giả định, chờ kế toán xác nhận.";

export interface PayRateRow {
  id: ID; target: "employee" | "job_title"; employeeId: ID | null; employeeCode: string | null; label: string;
  hourlyRateVnd: number; effectiveFrom: ISODate; effectiveTo: ISODate | null; current: boolean; locked: boolean; createdByName: string;
}
export interface FormulaRow extends PayFormula { createdByName: string }
export interface ComponentRow extends PayComponent { usedCount: number }

const covers = (r: { effectiveFrom: ISODate; effectiveTo: ISODate | null }, d: ISODate) => r.effectiveFrom <= d && (r.effectiveTo === null || d <= r.effectiveTo);
const userName = (db: Db, id: ID) => db.users.find((u) => u.id === id)?.displayName ?? "";

function rateRow(db: Db, r: PayRateRecord, today: ISODate, through: ISODate | null): PayRateRow {
  const e = r.employeeId ? db.employees.find((x) => x.id === r.employeeId) : undefined;
  return {
    id: r.id, target: r.employeeId ? "employee" : "job_title", employeeId: r.employeeId, employeeCode: e?.code ?? null,
    label: e ? `${e.code} · ${e.fullName}` : (r.jobTitle ?? ""), hourlyRateVnd: r.hourlyRateVnd, effectiveFrom: r.effectiveFrom, effectiveTo: r.effectiveTo,
    current: covers(r, today), locked: through !== null && r.effectiveFrom <= through, createdByName: userName(db, r.createdBy),
  };
}

/** Đơn giá, mới nhất trước (IA-8); lọc riêng người hoặc chức danh */
export function listPayRates(ctx: Ctx, filter: { target?: "employee" | "job_title" | "" } = {}): PayRateRow[] {
  requirePerm(ctx, "payroll.read");
  const today = toVnDate(ctx.now), through = lockedThrough(ctx.db);
  return ctx.db.payRates
    .filter((r) => !filter.target || (filter.target === "employee") === (r.employeeId !== null))
    .map((r) => rateRow(ctx.db, r, today, through))
    .sort((a, b) => a.label.localeCompare(b.label, "vi") || b.effectiveFrom.localeCompare(a.effectiveFrom));
}

/**
 * Thêm đơn giá (L1, L9). Không được chồng khoảng với đơn giá cùng đối tượng; riêng trường hợp đơn giá mới không có ngày kết thúc
 * và chỉ chồng lên một đơn giá đang để ngỏ bắt đầu sớm hơn thì đơn giá cũ tự đóng vào hôm trước ngày bắt đầu mới (đổi mốc).
 */
export function addPayRate(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; closed: ID | null }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const parsed = payRateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (v.target === "employee" && !db.employees.some((e) => e.id === v.employeeId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Không tìm thấy nhân viên" } };
  const through = lockedThrough(db);
  if (through !== null && v.effectiveFrom <= through) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { effectiveFrom: `Ngày bắt đầu phải sau ${formatDate(through)} (kỳ lương đã khóa)` } };
  }
  const cand = { employeeId: v.target === "employee" ? v.employeeId : null, jobTitle: v.target === "job_title" ? v.jobTitle : null, effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo };
  const overlaps = overlappingRates(db.payRates, cand);
  let closed: PayRateRecord | null = null;
  const only = overlaps[0];
  if (overlaps.length === 1 && only && v.effectiveTo === null && only.effectiveTo === null && only.effectiveFrom < v.effectiveFrom) {
    closed = db.payRates.find((r) => r.id === only.id) ?? null;
  } else if (overlaps.length) {
    const list = overlaps.map((r) => `${formatVnd(r.hourlyRateVnd)}/giờ từ ${formatDate(r.effectiveFrom)}${r.effectiveTo ? ` đến ${formatDate(r.effectiveTo)}` : ""}`).join("; ");
    return { ok: false, error: `Khoảng hiệu lực chồng với đơn giá: ${list}.`, fieldErrors: { effectiveFrom: "Khoảng hiệu lực chồng với đơn giá khác" } };
  }
  if (closed) {
    const before = { ...closed };
    closed.effectiveTo = addDays(v.effectiveFrom, -1);
    recordAudit(db, { userId: ctx.user.id, action: "pay_rate.close", entityType: "pay_rate", entityId: closed.id, summary: `Đóng đơn giá đến ${formatDate(closed.effectiveTo)}`, before, after: { ...closed } });
  }
  const rec: PayRateRecord = { id: nextId("pr"), ...cand, hourlyRateVnd: v.hourlyRateVnd, createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now) };
  db.payRates.push(rec);
  recordAudit(db, { userId: ctx.user.id, action: "pay_rate.create", entityType: "pay_rate", entityId: rec.id, summary: `Thêm đơn giá ${formatVnd(rec.hourlyRateVnd)}/giờ từ ${formatDate(rec.effectiveFrom)}`, before: null, after: rec });
  return { ok: true, data: { id: rec.id, closed: closed?.id ?? null } };
}

export function listFormulas(ctx: Ctx): FormulaRow[] {
  requirePerm(ctx, "payroll.read");
  const order: Record<FormulaStatus, number> = { active: 0, draft: 1, retired: 2 };
  return ctx.db.payFormulas.map((f) => ({ ...f, createdByName: userName(ctx.db, f.createdBy) }))
    .sort((a, b) => order[a.status] - order[b.status] || b.version - a.version);
}

/** Bản nháp mới của công thức LUONG_GIO, phiên bản kế tiếp (L4) */
export function createFormulaDraft(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; version: number }> {
  requirePerm(ctx, "payroll.manage");
  const parsed = payFormulaSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  const code = "LUONG_GIO";
  const version = Math.max(0, ...db.payFormulas.filter((f) => f.code === code).map((f) => f.version)) + 1;
  const f: PayFormula = { id: nextId("pf"), code, name: parsed.data.name, version, expression: parsed.data.expression, status: "draft", effectiveFrom: null, createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now) };
  db.payFormulas.push(f);
  recordAudit(db, { userId: ctx.user.id, action: "formula.create", entityType: "pay_formula", entityId: f.id, summary: `Tạo bản nháp ${code} v${version}`, before: null, after: f });
  return { ok: true, data: { id: f.id, version } };
}

export type FormulaSample = Partial<Record<(typeof FORMULA_VARIABLES)[number], number>>;
export type FormulaTest = { ok: true; value: number } | { ok: false; error: string; pos: number };

/** Ô thử công thức: không ghi gì, trả kết quả làm tròn tới đồng hoặc lỗi kèm vị trí */
export function testFormula(expression: string, sample: FormulaSample): FormulaTest {
  try {
    const vars = Object.fromEntries(FORMULA_VARIABLES.map((k) => [k, Number.isFinite(sample[k]) ? sample[k]! : 0]));
    return { ok: true, value: Math.round(evalFormula(parseFormula(expression), vars)) };
  } catch (e) {
    if (e instanceof FormulaError) return { ok: false, error: e.message, pos: e.pos };
    if (e instanceof Error) return { ok: false, error: e.message, pos: 0 };
    throw e;
  }
}

/** Kích hoạt bản nháp: hiệu lực từ ngày đầu kỳ đang mở sớm nhất, bản đang dùng thành Ngừng dùng (L4) */
export function activateFormula(ctx: Ctx, id: ID): ActionResult<{ effectiveFrom: ISODate }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const f = db.payFormulas.find((x) => x.id === id);
  if (!f) throw new NotFoundError();
  if (f.status !== "draft") return { ok: false, error: "Chỉ kích hoạt được bản nháp." };
  const firstOpen = db.payrollPeriods.filter((p) => p.status !== "locked").map((p) => p.startDate).sort()[0];
  const through = lockedThrough(db);
  const effectiveFrom = firstOpen ?? (through ? addDays(through, 1) : toVnDate(ctx.now));
  for (const old of db.payFormulas.filter((x) => x.code === f.code && x.status === "active")) {
    old.status = "retired";
    recordAudit(db, { userId: ctx.user.id, action: "formula.retire", entityType: "pay_formula", entityId: old.id, summary: `Ngừng dùng ${old.code} v${old.version}`, before: { status: "active" }, after: { status: "retired" } });
  }
  Object.assign(f, { status: "active", effectiveFrom });
  recordAudit(db, { userId: ctx.user.id, action: "formula.activate", entityType: "pay_formula", entityId: f.id, summary: `Kích hoạt ${f.code} v${f.version} từ ${formatDate(effectiveFrom)}`, before: { status: "draft" }, after: { status: "active", effectiveFrom } });
  return { ok: true, data: { effectiveFrom } };
}

export function listComponents(ctx: Ctx): ComponentRow[] {
  requirePerm(ctx, "payroll.read");
  const order: Record<ComponentKind, number> = { earning: 0, allowance: 1, deduction: 2 };
  return ctx.db.payComponents.map((c) => ({ ...c, usedCount: ctx.db.payrollAdjustments.filter((a) => a.componentId === c.id).length }))
    .sort((a, b) => Number(b.active) - Number(a.active) || order[a.kind] - order[b.kind] || a.code.localeCompare(b.code));
}

export function addComponent(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "payroll.manage");
  const parsed = payComponentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const { db } = ctx;
  if (db.payComponents.some((c) => c.code === parsed.data.code)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã khoản đã có" } };
  const c: PayComponent = { id: nextId("pc"), ...parsed.data, active: true };
  db.payComponents.push(c);
  recordAudit(db, { userId: ctx.user.id, action: "pay_component.create", entityType: "pay_component", entityId: c.id, summary: `Thêm khoản ${c.code}`, before: null, after: c });
  return { ok: true, data: { id: c.id } };
}

export function setComponentActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
  requirePerm(ctx, "payroll.manage");
  const c = ctx.db.payComponents.find((x) => x.id === id);
  if (!c) throw new NotFoundError();
  if (c.kind === "earning") return { ok: false, error: "Khoản lương giờ công luôn dùng, không ngừng được." };
  if (c.active === active) return { ok: true, data: undefined };
  c.active = active;
  recordAudit(ctx.db, { userId: ctx.user.id, action: active ? "pay_component.activate" : "pay_component.deactivate", entityType: "pay_component", entityId: c.id, summary: `${active ? "Dùng lại" : "Ngừng dùng"} khoản ${c.code}`, before: { active: !active }, after: { active } });
  return { ok: true, data: undefined };
}

/** Đơn giá hiện hành và lịch sử cho hồ sơ nhân viên (tab Hợp đồng & đơn giá) */
export function ratesForEmployee(ctx: Ctx, employeeId: ID): { current: (PayRateRow & { source: "employee" | "job_title" }) | null; history: PayRateRow[] } {
  requirePerm(ctx, "payroll.read");
  const { db } = ctx;
  const e = db.employees.find((x) => x.id === employeeId);
  if (!e) throw new NotFoundError();
  const today = toVnDate(ctx.now), through = lockedThrough(db);
  const picked = pickRate(db.payRates, e, today);
  const rec = picked ? db.payRates.find((r) => r.id === picked.id) : undefined;
  const history = db.payRates.filter((r) => r.employeeId === e.id || (r.employeeId === null && r.jobTitle === e.jobTitle))
    .map((r) => rateRow(db, r, today, through)).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || a.target.localeCompare(b.target));
  return { current: rec ? { ...rateRow(db, rec, today, through), source: rec.employeeId ? "employee" : "job_title" } : null, history };
}
```

**Create** `src/lib/data/payroll.ts`:

```ts
import { adjustmentSchema } from "@/lib/domain/dot3-schemas";
import { formatDate } from "@/lib/domain/format";
import { monthPeriod, pickRate } from "@/lib/domain/payroll";
import { toIsoVn } from "@/lib/domain/time";
import type { AttendanceMinutes, AttendanceStatus, AuditEntry, ID, ISODate, PayComponent, PayrollAdjustment, PayrollPeriod, PayrollStatus, Payslip } from "@/lib/domain/types";
import { payrollInputHash } from "@/lib/mock/payroll-input";
import { calcPayslips } from "@/lib/mock/seed-dot3";
import { nextId, type Db } from "@/lib/mock/store";
import { listPayableRecords, pendingInPeriod } from "./attendance";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { toCsv } from "./labor-book";
import { PayrollLockedError } from "./payroll-guard";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export const AUDIT_ENTITY = "payroll_period";
export const LOCK_CONFIRM = "Khóa kỳ không mở lại được. Mọi sửa đổi sau đó phải làm bằng điều chỉnh ở kỳ sau.";
export const STALE_MESSAGE = "Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa.";

export interface PeriodRow {
  id: ID; code: string; startDate: ISODate; endDate: ISODate; cutoffDate: ISODate; status: PayrollStatus;
  payslipCount: number; netTotalVnd: number; calculatedAt: string | null; lockedAt: string | null;
}
/** Một dòng bảng lương theo thứ tự cột Mẫu 01-LĐTL (spec giao diện 6.7) */
export interface PayrollSheetRow {
  payslipId: ID; employeeId: ID; employeeCode: string; employeeName: string; jobTitle: string;
  minutes: AttendanceMinutes; hourlyPayVnd: number; allowanceVnd: number; grossVnd: number; deductionVnd: number; netVnd: number;
}
export interface AdjustmentRow {
  id: ID; employeeId: ID; employeeCode: string; employeeName: string; componentCode: string; componentName: string;
  kind: PayComponent["kind"]; amountVnd: number; note: string; sourcePeriodCode: string | null; createdByName: string; createdAt: string;
}
export interface MissingRate { employeeId: ID; code: string; name: string; dates: ISODate[] }
export interface PeriodChecks {
  pending: { status: AttendanceStatus; count: number }[]; pendingTotal: number;
  missingRates: MissingRate[]; stale: boolean; calculated: boolean; canLock: boolean;
}
export interface PeriodDetail {
  period: PeriodRow; rows: PayrollSheetRow[];
  totals: { people: number; grossVnd: number; deductionVnd: number; netVnd: number };
  adjustments: AdjustmentRow[]; checks: PeriodChecks; activity: AuditEntry[]; userNames: Record<ID, string>;
  employeeOptions: { value: ID; label: string }[]; componentOptions: { value: ID; label: string }[];
}

const toRow = (db: Db, p: PayrollPeriod): PeriodRow => {
  const slips = db.payslips.filter((s) => s.periodId === p.id);
  return {
    id: p.id, code: p.code, startDate: p.startDate, endDate: p.endDate, cutoffDate: p.cutoffDate, status: p.status,
    payslipCount: slips.length, netTotalVnd: slips.reduce((s, x) => s + x.netVnd, 0), calculatedAt: p.calculatedAt, lockedAt: p.lockedAt,
  };
};

function findPeriod(db: Db, code: string): PayrollPeriod {
  const p = db.payrollPeriods.find((x) => x.code === code);
  if (!p) throw new NotFoundError("Không tìm thấy kỳ lương.");
  return p;
}

/** Dấu vân tay dữ liệu đầu vào của kỳ (Q14) */
export function periodInputHash(db: Db, period: Pick<PayrollPeriod, "id" | "startDate" | "endDate">): string {
  return payrollInputHash(db, period);
}

export function listPeriods(ctx: Ctx): PeriodRow[] {
  requirePerm(ctx, "payroll.read");
  return [...ctx.db.payrollPeriods].sort((a, b) => b.code.localeCompare(a.code)).map((p) => toRow(ctx.db, p));
}

/** Nhân viên có công đã duyệt lương nhưng thiếu đơn giá cho ngày làm (L7) */
export function missingRatesFor(db: Db, period: PayrollPeriod): MissingRate[] {
  const out = new Map<ID, MissingRate>();
  for (const r of listPayableRecords(db, period)) {
    const e = db.employees.find((x) => x.id === r.employeeId);
    if (!e || pickRate(db.payRates, e, r.workDate)) continue;
    const m = out.get(e.id) ?? { employeeId: e.id, code: e.code, name: e.fullName, dates: [] };
    if (!m.dates.includes(r.workDate)) m.dates.push(r.workDate);
    out.set(e.id, m);
  }
  return [...out.values()].map((m) => ({ ...m, dates: m.dates.sort() })).sort((a, b) => a.code.localeCompare(b.code));
}

function checksFor(db: Db, p: PayrollPeriod): PeriodChecks {
  const pendingRecs = pendingInPeriod(db, p);
  const order: AttendanceStatus[] = ["open", "pending", "time_approved"];
  const pending = order.map((status) => ({ status, count: pendingRecs.filter((r) => r.status === status).length })).filter((x) => x.count > 0);
  const calculated = p.status !== "open";
  const stale = p.status === "calculated" && p.inputHash !== periodInputHash(db, p);
  const missingRates = missingRatesFor(db, p);
  return { pending, pendingTotal: pendingRecs.length, missingRates, stale, calculated, canLock: p.status === "calculated" && !stale && pendingRecs.length === 0 };
}

const sheetRow = (db: Db, s: Payslip): PayrollSheetRow => {
  const e = db.employees.find((x) => x.id === s.employeeId)!;
  const sum = (pred: (k: string) => boolean) => s.lines.filter((l) => pred(l.kind)).reduce((t, l) => t + l.amountVnd, 0);
  return {
    payslipId: s.id, employeeId: e.id, employeeCode: e.code, employeeName: e.fullName, jobTitle: e.jobTitle, minutes: s.totalMinutes,
    hourlyPayVnd: sum((k) => k === "earning"), allowanceVnd: sum((k) => k === "allowance"), grossVnd: s.grossVnd, deductionVnd: s.deductionVnd, netVnd: s.netVnd,
  };
};

export function adjustmentRows(db: Db, periodId: ID): AdjustmentRow[] {
  return db.payrollAdjustments.filter((a) => a.periodId === periodId).map((a) => {
    const e = db.employees.find((x) => x.id === a.employeeId);
    const c = db.payComponents.find((x) => x.id === a.componentId);
    return {
      id: a.id, employeeId: a.employeeId, employeeCode: e?.code ?? "", employeeName: e?.fullName ?? "", componentCode: c?.code ?? "", componentName: c?.name ?? "",
      kind: c?.kind ?? "allowance", amountVnd: a.amountVnd, note: a.note, sourcePeriodCode: a.sourcePeriodCode,
      createdByName: db.users.find((u) => u.id === a.createdBy)?.displayName ?? "", createdAt: a.createdAt,
    };
  }).sort((a, b) => a.employeeCode.localeCompare(b.employeeCode) || a.createdAt.localeCompare(b.createdAt));
}

export function getPeriod(ctx: Ctx, code: string): PeriodDetail {
  requirePerm(ctx, "payroll.read");
  const { db } = ctx;
  const p = findPeriod(db, code);
  const rows = db.payslips.filter((s) => s.periodId === p.id).map((s) => sheetRow(db, s)).sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
  const activity = auditFor(db, AUDIT_ENTITY, p.id);
  const userNames = Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));
  return {
    period: toRow(db, p), rows,
    totals: { people: rows.length, grossVnd: rows.reduce((s, r) => s + r.grossVnd, 0), deductionVnd: rows.reduce((s, r) => s + r.deductionVnd, 0), netVnd: rows.reduce((s, r) => s + r.netVnd, 0) },
    adjustments: adjustmentRows(db, p.id), checks: checksFor(db, p), activity, userNames,
    employeeOptions: db.employees.filter((e) => e.status !== "terminated" || (e.terminationDate ?? "") >= p.startDate)
      .sort((a, b) => a.code.localeCompare(b.code)).map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` })),
    componentOptions: db.payComponents.filter((c) => c.active && c.kind !== "earning").map((c) => ({ value: c.id, label: `${c.name} (${c.kind === "deduction" ? "khấu trừ" : "phụ cấp"})` })),
  };
}

const nextCode = (code: string) => {
  const [y, m] = code.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

/** Tạo kỳ tháng kế tiếp; chỉ khi kỳ liền trước đã khóa hoặc chưa có kỳ nào (L6) */
export function createPeriod(ctx: Ctx): ActionResult<{ code: string }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const last = [...db.payrollPeriods].sort((a, b) => a.code.localeCompare(b.code)).at(-1);
  if (last && last.status !== "locked") return { ok: false, error: `Kỳ ${last.code} chưa khóa. Khóa kỳ đó trước khi tạo kỳ mới.` };
  const code = last ? nextCode(last.code) : toIsoVn(ctx.now).slice(0, 7);
  const p: PayrollPeriod = { id: `pp-${code}`, ...monthPeriod(code), status: "open", calculatedAt: null, calculatedBy: null, inputHash: null, lockedAt: null, lockedBy: null };
  db.payrollPeriods.push(p);
  recordAudit(db, { userId: ctx.user.id, action: "payroll.create", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Tạo kỳ lương ${code}`, before: null, after: { code } });
  return { ok: true, data: { code } };
}

/** Tính (hoặc tính lại) kỳ. Thiếu đơn giá thì trả danh sách và không lưu phiếu nào (L7). */
export function calculatePeriod(ctx: Ctx, code: string): ActionResult<{ payslips: number } | { missingRates: MissingRate[] }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const p = findPeriod(db, code);
  if (p.status === "locked") throw new PayrollLockedError();
  const missingRates = missingRatesFor(db, p);
  if (missingRates.length) return { ok: true, data: { missingRates } };
  const at = toIsoVn(ctx.now);
  const slips = calcPayslips(db, p.id, at);
  const before = { status: p.status, payslips: db.payslips.filter((s) => s.periodId === p.id).length };
  db.payslips = db.payslips.filter((s) => s.periodId !== p.id).concat(slips);
  Object.assign(p, { status: "calculated", calculatedAt: at, calculatedBy: ctx.user.id, inputHash: periodInputHash(db, p) });
  recordAudit(db, { userId: ctx.user.id, action: "payroll.calculate", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Tính lương: ${slips.length} phiếu`, before, after: { status: p.status, payslips: slips.length } });
  return { ok: true, data: { payslips: slips.length } };
}

/** Khóa kỳ (L8): đã tính, dữ liệu không đổi sau lần tính, không còn bản chấm công chưa duyệt lương */
export function lockPeriod(ctx: Ctx, code: string): ActionResult {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const p = findPeriod(db, code);
  if (p.status === "locked") return { ok: false, error: "Kỳ này đã khóa." };
  if (p.status !== "calculated") return { ok: false, error: "Tính lương trước khi khóa kỳ." };
  const pending = pendingInPeriod(db, p).length;
  if (pending > 0) return { ok: false, error: `Còn ${pending} bản chấm công trong kỳ chưa duyệt lương. Duyệt hoặc từ chối trước khi khóa.` };
  if (p.inputHash !== periodInputHash(db, p)) return { ok: false, error: STALE_MESSAGE };
  Object.assign(p, { status: "locked", lockedAt: toIsoVn(ctx.now), lockedBy: ctx.user.id });
  recordAudit(db, { userId: ctx.user.id, action: "payroll.lock", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Khóa kỳ lương ${p.code}`, before: { status: "calculated" }, after: { status: "locked" } });
  return { ok: true, data: undefined };
}

export function addAdjustment(ctx: Ctx, code: string, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const p = findPeriod(db, code);
  if (p.status === "locked") throw new PayrollLockedError();
  const parsed = adjustmentSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const e = db.employees.find((x) => x.id === v.employeeId);
  if (!e) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Không tìm thấy nhân viên" } };
  const c = db.payComponents.find((x) => x.id === v.componentId);
  if (!c || !c.active || c.kind === "earning") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { componentId: "Chọn khoản phụ cấp hoặc khấu trừ đang dùng" } };
  const a: PayrollAdjustment = { id: nextId("pa"), periodId: p.id, employeeId: e.id, componentId: c.id, amountVnd: v.amountVnd, note: v.note, sourcePeriodCode: null, createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now) };
  db.payrollAdjustments.push(a);
  recordAudit(db, { userId: ctx.user.id, action: "payroll.adjust", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Thêm ${c.name} cho ${e.code}: ${v.amountVnd.toLocaleString("vi-VN")} đ`, before: null, after: a });
  return { ok: true, data: { id: a.id } };
}

export function removeAdjustment(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "payroll.manage");
  const { db } = ctx;
  const a = db.payrollAdjustments.find((x) => x.id === id);
  if (!a) throw new NotFoundError();
  const p = db.payrollPeriods.find((x) => x.id === a.periodId)!;
  if (p.status === "locked") throw new PayrollLockedError();
  db.payrollAdjustments = db.payrollAdjustments.filter((x) => x.id !== id);
  recordAudit(db, { userId: ctx.user.id, action: "payroll.adjust_remove", entityType: AUDIT_ENTITY, entityId: p.id, summary: `Xóa điều chỉnh ${a.amountVnd.toLocaleString("vi-VN")} đ`, before: a, after: null });
  return { ok: true, data: undefined };
}

/** Cột theo Mẫu 01-LĐTL, lược cột không áp dụng (spec giao diện 6.7) */
export const PAYROLL_CSV_HEADER = [
  "STT", "Mã NV", "Họ tên", "Chức danh", "Giờ thường", "Giờ đêm", "Giờ làm thêm", "Giờ lễ",
  "Lương giờ công", "Phụ cấp", "Tổng thu nhập", "Khấu trừ", "Thực lĩnh",
] as const;

const hours = (m: number) => String(Math.round((m / 60) * 100) / 100);

/** CSV UTF-8 có BOM (L12), số tiền không dấu phân cách; ghi audit payroll.export */
export function payrollCsv(ctx: Ctx, code: string): { csv: string; filename: string } {
  const d = getPeriod(ctx, code);
  const rows = d.rows.map((r, i) => [
    String(i + 1), r.employeeCode, r.employeeName, r.jobTitle,
    hours(r.minutes.regular), hours(r.minutes.night), hours(r.minutes.overtime), hours(r.minutes.holiday),
    String(r.hourlyPayVnd), String(r.allowanceVnd), String(r.grossVnd), String(r.deductionVnd), String(r.netVnd),
  ]);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "payroll.export", entityType: AUDIT_ENTITY, entityId: d.period.id, summary: `Xuất bảng lương ${code} (${rows.length} dòng)`, before: null, after: null });
  return { csv: toCsv(PAYROLL_CSV_HEADER, rows), filename: `bang-luong-${code}.csv` };
}

export const PERIOD_RANGE = (p: Pick<PeriodRow, "startDate" | "endDate">) => `${formatDate(p.startDate)} – ${formatDate(p.endDate)}`;
```

**Create** `src/lib/data/payslips.ts`:

```ts
import { can } from "@/lib/domain/permissions";
import type { AttendanceMinutes, ID, ISODate, PayrollStatus, Payslip, PayslipLine } from "@/lib/domain/types";
import { toVnDate } from "@/lib/domain/time";
import type { Db } from "@/lib/mock/store";
import { ForbiddenError, NotFoundError } from "./errors";
import type { Ctx } from "./types";

export interface PayslipDetail {
  id: ID; periodCode: string; periodStart: ISODate; periodEnd: ISODate; periodStatus: PayrollStatus;
  employee: { id: ID; code: string; name: string; jobTitle: string; siteNames: string[] };
  minutes: AttendanceMinutes; earnings: PayslipLine[]; allowances: PayslipLine[]; deductions: PayslipLine[];
  grossVnd: number; deductionVnd: number; netVnd: number;
  rateSnapshot: Payslip["rateSnapshot"]; formulaSnapshot: Payslip["formulaSnapshot"]; calculatedAt: string;
}
export interface PayslipRow { id: ID; periodCode: string; periodStart: ISODate; periodEnd: ISODate; netVnd: number; lockedAt: string | null }

function toDetail(db: Db, s: Payslip, today: ISODate): PayslipDetail {
  const p = db.payrollPeriods.find((x) => x.id === s.periodId)!;
  const e = db.employees.find((x) => x.id === s.employeeId)!;
  // Mục tiêu đang làm trong kỳ (giao giữa phân công và kỳ), dùng cho đầu phiếu
  const until = p.endDate < today ? p.endDate : today;
  const siteIds = db.assignments.filter((a) => a.employeeId === e.id && a.startDate <= until && (a.endDate === null || a.endDate >= p.startDate)).map((a) => a.siteId);
  const siteNames = [...new Set(siteIds)].map((id) => db.sites.find((x) => x.id === id)?.name ?? "").filter(Boolean);
  return {
    id: s.id, periodCode: p.code, periodStart: p.startDate, periodEnd: p.endDate, periodStatus: p.status,
    employee: { id: e.id, code: e.code, name: e.fullName, jobTitle: e.jobTitle, siteNames },
    minutes: s.totalMinutes, earnings: s.lines.filter((l) => l.kind === "earning"), allowances: s.lines.filter((l) => l.kind === "allowance"),
    deductions: s.lines.filter((l) => l.kind === "deduction"), grossVnd: s.grossVnd, deductionVnd: s.deductionVnd, netVnd: s.netVnd,
    rateSnapshot: s.rateSnapshot, formulaSnapshot: s.formulaSnapshot, calculatedAt: s.calculatedAt,
  };
}

/**
 * Phiếu lương: kế toán/quản trị xem mọi phiếu (payroll.read); nhân viên chỉ xem phiếu của mình ở kỳ đã khóa (L13).
 * Phiếu người khác hoặc kỳ chưa khóa trả NotFound để không lộ phiếu có tồn tại (NFR-1).
 */
export function getPayslip(ctx: Ctx, id: ID): PayslipDetail {
  const { db, user } = ctx;
  const full = can(user, "payroll.read");
  if (!full && !can(user, "payslip.self")) throw new ForbiddenError();
  const s = db.payslips.find((x) => x.id === id);
  if (!s) throw new NotFoundError("Không tìm thấy phiếu lương.");
  if (!full) {
    const p = db.payrollPeriods.find((x) => x.id === s.periodId);
    if (s.employeeId !== user.employeeId || p?.status !== "locked") throw new NotFoundError("Không tìm thấy phiếu lương.");
  }
  return toDetail(db, s, toVnDate(ctx.now));
}

/** Phiếu lương của chính mình, chỉ kỳ đã khóa, mới nhất trước */
export function myPayslips(ctx: Ctx): PayslipRow[] {
  const { db, user } = ctx;
  if (!can(user, "payslip.self")) throw new ForbiddenError();
  if (!user.employeeId) return [];
  return db.payslips.filter((s) => s.employeeId === user.employeeId).flatMap((s) => {
    const p = db.payrollPeriods.find((x) => x.id === s.periodId);
    return p?.status === "locked" ? [{ id: s.id, periodCode: p.code, periodStart: p.startDate, periodEnd: p.endDate, netVnd: s.netVnd, lockedAt: p.lockedAt }] : [];
  }).sort((a, b) => b.periodCode.localeCompare(a.periodCode));
}
```

**Modify** `src/lib/mock/seed-dot3.ts`:

```diff
--- a/apps/web/src/lib/mock/seed-dot3.ts
+++ b/apps/web/src/lib/mock/seed-dot3.ts
@@ -236,8 +236,8 @@ function seedPayroll(db: Db, now: Date, today: ISODate): void {
   db.payRates.push(
     { id: "pr-bv", employeeId: null, jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: 28_000, effectiveFrom: "2026-01-01", effectiveTo: null, createdBy: IDS.users.accountant, createdAt },
     { id: "pr-ch", employeeId: null, jobTitle: "Chỉ huy mục tiêu", hourlyRateVnd: 35_000, effectiveFrom: "2026-01-01", effectiveTo: null, createdBy: IDS.users.accountant, createdAt },
-    { id: "pr-nv0002-a", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: `${lastMonth}-01`, effectiveTo: `${thisMonth}-15`, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -40 * 24 * 60)) },
-    { id: "pr-nv0002-b", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: `${thisMonth}-16`, effectiveTo: null, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -2 * 24 * 60)) },
+    { id: "pr-nv0002-a", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 30_000, effectiveFrom: `${lastMonth}-01`, effectiveTo: `${thisMonth}-04`, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -40 * 24 * 60)) },
+    { id: "pr-nv0002-b", employeeId: guardS1, jobTitle: null, hourlyRateVnd: 32_000, effectiveFrom: `${thisMonth}-05`, effectiveTo: null, createdBy: IDS.users.accountant, createdAt: at(addMinutes(now, -2 * 24 * 60)) },
   );
   db.payFormulas.push({ id: DOT3.formula, code: "LUONG_GIO", name: "Lương giờ công", version: 1, expression: DEFAULT_FORMULA, status: "active", effectiveFrom: "2026-01-01", createdBy: IDS.users.admin, createdAt });
   db.payComponents.push(
```

**Create** `tests/component/payslip-view.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PayslipView } from "@/components/payroll/payslip-view";
import type { PayslipDetail } from "@/lib/data/payslips";

const detail: PayslipDetail = {
  id: "ps-2026-11-NV0002", periodCode: "2026-11", periodStart: "2026-11-01", periodEnd: "2026-11-30", periodStatus: "locked",
  employee: { id: "e-0002", code: "NV0002", name: "Nguyễn Văn Demo", jobTitle: "Nhân viên bảo vệ", siteNames: ["Tòa nhà An Phú (demo)"] },
  minutes: { regular: 9600, night: 2400, overtime: 120, holiday: 0 },
  earnings: [
    { componentCode: "LUONG_GIO", kind: "earning", description: "Lương giờ công – đơn giá 30.000 ₫/giờ từ 01/11/2026", quantity: 120, unitAmountVnd: 30_000, amountVnd: 3_900_000 },
    { componentCode: "LUONG_GIO", kind: "earning", description: "Lương giờ công – đơn giá 32.000 ₫/giờ từ 16/11/2026", quantity: 82, unitAmountVnd: 32_000, amountVnd: 2_800_000 },
  ],
  allowances: [{ componentCode: "PC_XANG", kind: "allowance", description: "Phụ cấp xăng xe – Đi tuần khu vực xa", quantity: null, unitAmountVnd: null, amountVnd: 300_000 }],
  deductions: [{ componentCode: "KT_DONG_PHUC", kind: "deduction", description: "Khấu trừ đồng phục", quantity: null, unitAmountVnd: null, amountVnd: 150_000 }],
  grossVnd: 7_000_000, deductionVnd: 150_000, netVnd: 6_850_000,
  rateSnapshot: [{ rateId: "pr-a", hourlyRateVnd: 30_000, effectiveFrom: "2026-11-01", source: "employee" }, { rateId: "pr-b", hourlyRateVnd: 32_000, effectiveFrom: "2026-11-16", source: "employee" }],
  formulaSnapshot: { code: "LUONG_GIO", version: 1, expression: "gio_thuong * don_gia" }, calculatedAt: "2026-12-03T10:00:00+07:00",
};

describe("PayslipView", () => {
  it("đủ 6 khối theo đúng thứ tự spec 6.7", () => {
    const { container } = render(<PayslipView detail={detail} variant="web" />);
    const ids = [...container.querySelectorAll("[data-testid^='phieu-']")].map((el) => el.getAttribute("data-testid"));
    expect(ids).toEqual(["phieu-dau-phieu", "phieu-gio-cong", "phieu-thu-nhap", "phieu-khau-tru", "phieu-thuc-linh", "phieu-can-cu"]);
    expect(screen.getByText("NV0002")).toBeInTheDocument();
    expect(within(screen.getByTestId("phieu-gio-cong")).getByText("160")).toBeInTheDocument();
    expect(within(screen.getByTestId("phieu-thu-nhap")).getAllByText(/Lương giờ công/)).toHaveLength(2);
    expect(within(screen.getByTestId("phieu-khau-tru")).getByText("Khấu trừ đồng phục")).toBeInTheDocument();
  });

  it("thực lĩnh là số lớn nhất, căn cứ tính thu gọn mặc định", () => {
    render(<PayslipView detail={detail} variant="app" />);
    const net = screen.getByTestId("thuc-linh");
    expect(net.textContent?.replace(/\D/g, "")).toBe("6850000");
    expect(net.className).toContain("text-3xl");
    expect(document.querySelectorAll(".text-3xl, .text-4xl, .text-2xl")).toHaveLength(1);
    const details = screen.getByTestId("phieu-can-cu").querySelector("details")!;
    expect(details.open).toBe(false);
    expect(within(details).getByText(/phiên bản 1/)).toBeInTheDocument();
  });
});
```

**Modify** `tests/e2e/attendance.spec.ts`:

```diff
--- a/apps/web/tests/e2e/attendance.spec.ts
+++ b/apps/web/tests/e2e/attendance.spec.ts
@@ -12,7 +12,7 @@ test("chấm hộ → duyệt công (chỉ huy) → duyệt lương (kế toán)
   await page.goto("/cham-cong");
   await page.getByRole("button", { name: "Chấm hộ" }).click();
   const sheet = page.getByRole("dialog");
-  await sheet.getByLabel("Nhân viên").selectOption({ label: /NV0005/ });
+  await sheet.getByLabel("Nhân viên").selectOption("e-0005");
   await sheet.getByLabel("Ngày vào").fill("09/12/2026");
   await sheet.getByLabel("Giờ vào").fill("08:00");
   await sheet.getByLabel("Ngày ra").fill("09/12/2026");
```

**Create** `tests/e2e/payroll.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("đơn giá giữa kỳ → tính lương → phiếu 2 dòng → CSV có BOM và đúng cột", async ({ page }) => {
  await loginAs(page, IDS.users.accountant);
  // Đơn giá riêng mới cho NV0005 từ 05/12: công 01, 03/12 theo chức danh, 06, 08/12 theo đơn giá mới
  await page.goto("/luong/cau-hinh");
  await page.getByRole("button", { name: "Thêm đơn giá" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Áp cho").selectOption("employee");
  await sheet.getByLabel("Nhân viên").selectOption("e-0005");
  await sheet.getByLabel("Đơn giá (đồng/giờ)").fill("35000");
  await sheet.getByLabel("Từ ngày").fill("05/12/2026");
  await sheet.getByRole("button", { name: "Lưu đơn giá" }).click();
  await expect(page.getByText("Đã thêm đơn giá")).toBeVisible();

  await page.goto("/cham-cong?tu=2026-12-01&den=2026-12-10");
  for (const day of ["01", "03", "06", "08"]) await page.getByRole("row", { name: new RegExp(`NV0005.*${day}/12/2026`) }).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duyệt lương" }).click();
  await expect(page.getByRole("row", { name: /NV0005.*08\/12\/2026/ })).toContainText("Đã duyệt lương");

  await page.goto("/luong/2026-12");
  await page.getByRole("button", { name: "Tính lương" }).click();
  await expect(page.getByText(/Đã tính \d+ phiếu lương/)).toBeVisible();
  await page.getByRole("link", { name: /Nguyễn Quang Hải/ }).click();
  const income = page.getByTestId("phieu-thu-nhap");
  await expect(income.getByText(/Lương giờ công/)).toHaveCount(2);
  await expect(income).toContainText("28.000");
  await expect(income).toContainText("35.000");

  await page.goto("/luong/2026-12");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Xuất CSV" }).click();
  const file = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of file) chunks.push(c as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.slice(1).split("\r\n")[0]).toBe("STT,Mã NV,Họ tên,Chức danh,Giờ thường,Giờ đêm,Giờ làm thêm,Giờ lễ,Lương giờ công,Phụ cấp,Tổng thu nhập,Khấu trừ,Thực lĩnh");
  await page.goto("/luong/2026-12?tab=nhat-ky");
  await expect(page.getByRole("table")).toContainText("Xuất bảng lương 2026-12");
});

test("kỳ đã khóa: chấm công không sửa được, phiếu trên app khớp web", async ({ page }) => {
  await loginAs(page, IDS.users.admin);
  await page.goto("/cham-cong?tu=2026-11-03&den=2026-11-03");
  await page.getByRole("row", { name: /NV0002/ }).first().click();
  await expect(page.getByRole("dialog")).toContainText("Ngày này thuộc kỳ lương đã khóa");
  await expect(page.getByRole("dialog").getByRole("button", { name: "Sửa giờ" })).toHaveCount(0);

  await loginAs(page, IDS.users.accountant);
  await page.goto("/luong/phieu/ps-2026-11-NV0002");
  const web = await page.getByTestId("thuc-linh").innerText();
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/phieu-luong");
  await page.getByRole("link", { name: /Tháng 11\/2026/ }).click();
  await expect(page.getByTestId("thuc-linh")).toHaveText(web);
  await page.goto("/luong/phieu/ps-2026-11-NV0002");
  await expect(page).toHaveURL(/khong-co-quyen/);
});

test("quản lý chi nhánh không vào được Lương", async ({ page, request }) => {
  await loginAs(page, IDS.users.managerHn);
  await page.goto("/luong");
  await expect(page).toHaveURL(/khong-co-quyen/);
  const res = await request.get("/api/xuat/bang-luong?ky=2026-11");
  expect(res.status()).toBe(401);
});
```

**Create** `tests/unit/payroll-config-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { activateFormula, addComponent, addPayRate, createFormulaDraft, listComponents, listFormulas, listPayRates, ratesForEmployee, setComponentActive, testFormula } from "@/lib/data/payroll-config";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const acc = () => ctxFor(U.accountant);
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("đơn giá", () => {
  it("L1: chồng khoảng với đơn giá cùng người → lỗi nêu đơn giá bị chồng", () => {
    const res = addPayRate(acc(), { target: "employee", employeeId: "e-0002", jobTitle: "", hourlyRateVnd: "33000", effectiveFrom: "2026-12-20", effectiveTo: "2026-12-25" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe("Khoảng hiệu lực chồng với đơn giá: 32.000 ₫/giờ từ 05/12/2026.");
      expect(res.fieldErrors?.effectiveFrom).toBeTruthy();
    }
  });

  it("đổi mốc: đơn giá mới để ngỏ đóng đơn giá cũ vào hôm trước", () => {
    const res = addPayRate(acc(), { target: "job_title", employeeId: "", jobTitle: "Nhân viên bảo vệ", hourlyRateVnd: "29000", effectiveFrom: "2027-01-01", effectiveTo: "" });
    expect(res.ok && res.data.closed).toBe("pr-bv");
    expect(getDb().payRates.find((r) => r.id === "pr-bv")!.effectiveTo).toBe("2026-12-31");
    expect(getDb().audit.map((a) => a.action)).toEqual(expect.arrayContaining(["pay_rate.close", "pay_rate.create"]));
  });

  it("danh sách lọc theo đối tượng, đánh dấu hiện hành và đã khóa", () => {
    const own = listPayRates(acc(), { target: "employee" });
    expect(own.every((r) => r.target === "employee")).toBe(true);
    const a = own.find((r) => r.id === "pr-nv0002-a")!, b = own.find((r) => r.id === "pr-nv0002-b")!;
    expect([a.current, a.locked, b.current, b.locked]).toEqual([false, true, true, false]);
    expect(listPayRates(acc(), { target: "job_title" }).map((r) => r.label).sort()).toEqual(["Chỉ huy mục tiêu", "Nhân viên bảo vệ"]);
  });

  it("hồ sơ nhân viên: đơn giá hiện hành theo người trước, theo chức danh sau", () => {
    expect(ratesForEmployee(acc(), "e-0002").current).toMatchObject({ id: "pr-nv0002-b", source: "employee", hourlyRateVnd: 32_000 });
    expect(ratesForEmployee(acc(), "e-0005").current).toMatchObject({ id: "pr-bv", source: "job_title" });
    expect(ratesForEmployee(acc(), "e-0002").history.map((r) => r.id)).toEqual(["pr-nv0002-b", "pr-nv0002-a", "pr-bv"]);
    expect(() => ratesForEmployee(ctxFor(U.hr), "e-0002")).toThrow(ForbiddenError);
  });
});

describe("công thức", () => {
  it("ô thử trả kết quả hoặc lỗi kèm vị trí", () => {
    expect(testFormula("gio_thuong * don_gia", { gio_thuong: 8, don_gia: 30_000 })).toEqual({ ok: true, value: 240_000 });
    const bad = testFormula("gio_thuong * luong", { gio_thuong: 8 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.pos).toBe(13);
  });

  it("chỉ kích hoạt bản nháp; mỗi lúc một bản đang dùng", () => {
    const d = createFormulaDraft(acc(), { name: "Bản thử", expression: "gio_thuong * don_gia" });
    if (!d.ok) throw new Error("phải tạo được bản nháp");
    expect(listFormulas(acc()).map((f) => [f.version, f.status])).toEqual([[1, "active"], [2, "draft"]]);
    expect(activateFormula(acc(), d.data.id).ok).toBe(true);
    expect(activateFormula(acc(), d.data.id)).toEqual({ ok: false, error: "Chỉ kích hoạt được bản nháp." });
    expect(listFormulas(acc()).filter((f) => f.status === "active").map((f) => f.version)).toEqual([2]);
    expect(() => createFormulaDraft(ctxFor(U.hr), { name: "x", expression: "1" })).toThrow(ForbiddenError);
  });
});

describe("khoản lương", () => {
  it("thêm khoản, trùng mã báo lỗi, ngừng dùng được trừ lương giờ công", () => {
    expect(addComponent(acc(), { code: "PC_XANG", name: "Xăng", kind: "allowance" })).toMatchObject({ ok: false, fieldErrors: { code: "Mã khoản đã có" } });
    const res = addComponent(acc(), { code: "KT_BHXH", name: "Bảo hiểm xã hội phần người lao động", kind: "deduction" });
    expect(res.ok).toBe(true);
    const luong = getDb().payComponents.find((c) => c.code === "LUONG_GIO")!;
    expect(setComponentActive(acc(), luong.id, false).ok).toBe(false);
    if (res.ok) expect(setComponentActive(acc(), res.data.id, false).ok).toBe(true);
    const rows = listComponents(acc());
    expect(rows.at(-1)).toMatchObject({ code: "KT_BHXH", active: false });
    expect(rows.find((c) => c.code === "PC_XANG")!.usedCount).toBeGreaterThan(0);
  });
});
```

**Create** `tests/unit/payroll-csv.test.ts`:

```ts
import { beforeEach, expect, it } from "vitest";
import { approvePay } from "@/lib/data/attendance";
import { calculatePeriod, PAYROLL_CSV_HEADER, payrollCsv } from "@/lib/data/payroll";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

it("L12: CSV có BOM, cột Mẫu 01-LĐTL, số không dấu phân cách, ô có dấu phẩy được bọc, có audit", () => {
  const ctx = ctxFor(IDS.users.accountant);
  const db = getDb();
  approvePay(ctx, db.attendance.filter((r) => r.status === "time_approved" && r.workDate >= "2026-12-01").map((r) => r.id));
  calculatePeriod(ctx, "2026-12");
  db.employees.find((e) => e.id === "e-0002")!.fullName = "Trần, Văn Demo";

  const { csv, filename } = payrollCsv(ctx, "2026-12");
  expect(filename).toBe("bang-luong-2026-12.csv");
  expect(csv.startsWith("﻿")).toBe(true);
  const lines = csv.slice(1).trimEnd().split("\r\n");
  expect(lines[0]).toBe(PAYROLL_CSV_HEADER.join(","));
  expect(lines[0]).toBe("STT,Mã NV,Họ tên,Chức danh,Giờ thường,Giờ đêm,Giờ làm thêm,Giờ lễ,Lương giờ công,Phụ cấp,Tổng thu nhập,Khấu trừ,Thực lĩnh");
  const row = lines.find((l) => l.includes("NV0002"))!;
  expect(row).toContain(`"Trần, Văn Demo"`);
  const slip = db.payslips.find((s) => s.id === "ps-2026-12-NV0002")!;
  expect(row.endsWith(`,${slip.netVnd}`)).toBe(true);
  expect(lines.slice(1).every((l) => !/\d\.\d{3}/.test(l))).toBe(true);
  expect(lines.length - 1).toBe(db.payslips.filter((s) => s.periodId === "pp-2026-12").length);
  expect(db.audit.at(-1)).toMatchObject({ action: "payroll.export", userId: IDS.users.accountant });
});
```

**Create** `tests/unit/payroll-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { approvePay, approveTime, editTimes } from "@/lib/data/attendance";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { addAdjustment, calculatePeriod, createPeriod, getPeriod, listPeriods, lockPeriod, removeAdjustment, STALE_MESSAGE } from "@/lib/data/payroll";
import { activateFormula, addPayRate, createFormulaDraft } from "@/lib/data/payroll-config";
import { PayrollLockedError } from "@/lib/data/payroll-guard";
import { getPayslip, myPayslips } from "@/lib/data/payslips";
import { calcPayslip } from "@/lib/domain/payroll";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
const CUR = "2026-12", PREV = "2026-11";
const acc = () => ctxFor(U.accountant);
const inCur = (d: string) => d >= "2026-12-01" && d <= "2026-12-31";

/** Kế toán duyệt lương mọi bản đã duyệt công trong kỳ này */
function approveAllTimeApproved() {
  const ids = getDb().attendance.filter((r) => r.status === "time_approved" && inCur(r.workDate)).map((r) => r.id);
  const res = approvePay(acc(), ids);
  expect(res.ok).toBe(true);
  return ids.length;
}

beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("tính lương", () => {
  it("L7: thiếu đơn giá chức danh → trả danh sách, không tạo phiếu nào", () => {
    approveAllTimeApproved();
    const db = getDb();
    db.payRates = db.payRates.filter((r) => r.id !== "pr-bv");
    const res = calculatePeriod(acc(), CUR);
    expect(res.ok).toBe(true);
    if (!res.ok || !("missingRates" in res.data)) throw new Error("phải trả missingRates");
    // Bảo vệ có công đã duyệt lương mà không có đơn giá riêng (NV0002 có đơn giá riêng nên không thiếu)
    const expected = new Set(db.attendance.filter((r) => r.status === "pay_approved" && inCur(r.workDate))
      .map((r) => db.employees.find((e) => e.id === r.employeeId)!)
      .filter((e) => e.jobTitle === "Nhân viên bảo vệ" && !db.payRates.some((x) => x.employeeId === e.id)).map((e) => e.id));
    expect(expected.size).toBeGreaterThan(1);
    expect(new Set(res.data.missingRates.map((m) => m.employeeId))).toEqual(expected);
    expect(res.data.missingRates.every((m) => m.dates.length > 0)).toBe(true);
    expect(db.payslips.some((s) => s.periodId === "pp-2026-12")).toBe(false);
    expect(db.payrollPeriods.find((p) => p.code === CUR)!.status).toBe("open");
  });

  it("L5: đơn giá đổi giữa kỳ → 2 dòng lương giờ công, tổng khớp calcPayslip chạy độc lập", () => {
    approveAllTimeApproved();
    const res = calculatePeriod(acc(), CUR);
    expect(res.ok && "payslips" in res.data && res.data.payslips > 0).toBe(true);
    const db = getDb();
    const slip = db.payslips.find((s) => s.id === "ps-2026-12-NV0002")!;
    const hourly = slip.lines.filter((l) => l.componentCode === "LUONG_GIO");
    expect(hourly.map((l) => l.unitAmountVnd)).toEqual([30_000, 32_000]);
    const e = db.employees.find((x) => x.id === slip.employeeId)!;
    const records = db.attendance.filter((r) => r.employeeId === e.id && r.status === "pay_approved" && inCur(r.workDate));
    const alone = calcPayslip({ employee: e, records, rates: db.payRates, expression: slip.formulaSnapshot.expression, adjustments: [] });
    expect(hourly.reduce((s, l) => s + l.amountVnd, 0)).toBe(alone.grossVnd);
    expect(slip.rateSnapshot.map((r) => r.source)).toEqual(["employee", "employee"]);
    expect(db.audit.some((a) => a.action === "payroll.calculate")).toBe(true);
  });

  it("L4: kích hoạt công thức v2 → v1 ngừng dùng, phiếu lưu phiên bản 2", () => {
    const bad = createFormulaDraft(acc(), { name: "Lương thử", expression: "gio_thuong * (don_gia" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.fieldErrors?.expression).toMatch(/\S/);
    const good = createFormulaDraft(acc(), { name: "Lương giờ công 2027", expression: "gio_thuong * don_gia + gio_dem * don_gia * 1.35 + gio_them * don_gia * 1.5 + gio_le * don_gia * 3" });
    expect(good.ok && good.data.version).toBe(2);
    if (!good.ok) return;
    const act = activateFormula(acc(), good.data.id);
    expect(act.ok && act.data.effectiveFrom).toBe("2026-12-01");
    const db = getDb();
    expect(db.payFormulas.find((f) => f.version === 1)!.status).toBe("retired");
    approveAllTimeApproved();
    calculatePeriod(acc(), CUR);
    const slips = db.payslips.filter((s) => s.periodId === "pp-2026-12");
    expect(slips.length).toBeGreaterThan(0);
    expect(slips.every((s) => s.formulaSnapshot.version === 2)).toBe(true);
    // Phiếu kỳ đã khóa giữ nguyên snapshot cũ (L11)
    expect(db.payslips.filter((s) => s.periodId === "pp-2026-11").every((s) => s.formulaSnapshot.version === 1)).toBe(true);
  });
});

describe("khóa kỳ", () => {
  it("L8: dữ liệu đổi sau lần tính, còn bản chưa duyệt → không khóa; tính lại + duyệt hết → khóa được", () => {
    const db = getDb();
    expect(lockPeriod(acc(), CUR)).toEqual({ ok: false, error: "Tính lương trước khi khóa kỳ." });
    // Duyệt lương phần lớn, giữ lại một bản để duyệt sau lần tính
    const ready = db.attendance.filter((r) => r.status === "time_approved" && inCur(r.workDate));
    const held = ready.pop()!;
    approvePay(acc(), ready.map((r) => r.id));
    calculatePeriod(acc(), CUR);
    approvePay(acc(), [held.id]);
    const pendingCount = db.attendance.filter((r) => ["open", "pending", "time_approved"].includes(r.status) && inCur(r.workDate)).length;
    expect(pendingCount).toBeGreaterThan(0);
    const first = lockPeriod(acc(), CUR);
    expect(first.ok).toBe(false);
    if (!first.ok) expect(first.error).toBe(`Còn ${pendingCount} bản chấm công trong kỳ chưa duyệt lương. Duyệt hoặc từ chối trước khi khóa.`);

    // Xử lý hết bản còn lại: bản đang làm dở coi như bị từ chối, bản chờ duyệt công được duyệt cả hai bước
    for (const r of db.attendance.filter((x) => x.status === "open" && inCur(x.workDate))) r.status = "rejected";
    const pend = db.attendance.filter((r) => r.status === "pending" && inCur(r.workDate)).map((r) => r.id);
    expect(approveTime(ctxFor(U.admin), pend).ok).toBe(true);
    expect(approvePay(acc(), pend).ok).toBe(true);
    expect(lockPeriod(acc(), CUR)).toEqual({ ok: false, error: STALE_MESSAGE });
    expect(getPeriod(acc(), CUR).checks.stale).toBe(true);

    calculatePeriod(acc(), CUR);
    const detail = getPeriod(acc(), CUR);
    expect(detail.checks).toMatchObject({ stale: false, pendingTotal: 0, canLock: true });
    expect(lockPeriod(acc(), CUR)).toEqual({ ok: true, data: undefined });
    expect(db.payrollPeriods.find((p) => p.code === CUR)!.status).toBe("locked");
    expect(getPeriod(acc(), CUR).activity.map((a) => a.action)).toContain("payroll.lock");
  });

  it("L9: sau khóa chặn điều chỉnh, đơn giá lùi ngày và sửa chấm công của kỳ", () => {
    expect(() => addAdjustment(acc(), PREV, { employeeId: "e-0002", componentId: getDb().payComponents.find((c) => c.code === "PC_XANG")!.id, amountVnd: "100000", note: "Bù xăng tháng trước" }))
      .toThrow(PayrollLockedError);
    const rate = addPayRate(acc(), { target: "job_title", employeeId: "", jobTitle: "Lái xe", hourlyRateVnd: "30000", effectiveFrom: "2026-11-20", effectiveTo: "" });
    expect(rate.ok).toBe(false);
    if (!rate.ok) expect(rate.fieldErrors?.effectiveFrom).toBe("Ngày bắt đầu phải sau 30/11/2026 (kỳ lương đã khóa)");
    const novRec = getDb().attendance.find((r) => r.workDate >= "2026-11-01" && r.workDate <= "2026-11-30")!;
    expect(() => editTimes(ctxFor(U.admin), novRec.id, { checkInDate: novRec.workDate, checkInTime: "06:00", checkOutDate: novRec.workDate, checkOutTime: "12:00", reason: "Sửa giờ sau khóa" }))
      .toThrow(PayrollLockedError);
    const adj = getDb().payrollAdjustments.find((a) => a.periodId === "pp-2026-11")!;
    expect(() => removeAdjustment(acc(), adj.id)).toThrow(PayrollLockedError);
    expect(() => calculatePeriod(acc(), PREV)).toThrow(PayrollLockedError);
  });

  it("L10: thêm và xóa điều chỉnh ở kỳ đang mở, có audit", () => {
    const comp = getDb().payComponents.find((c) => c.code === "KT_DONG_PHUC")!;
    const invalid = addAdjustment(acc(), CUR, { employeeId: "e-0002", componentId: comp.id, amountVnd: "-5", note: "x" });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(Object.keys(invalid.fieldErrors ?? {}).sort()).toEqual(["amountVnd", "note"]);
    const res = addAdjustment(acc(), CUR, { employeeId: "e-0002", componentId: comp.id, amountVnd: "120000", note: "Mất thẻ ra vào" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(getPeriod(acc(), CUR).adjustments.find((a) => a.id === res.data.id)).toMatchObject({ employeeCode: "NV0002", componentName: comp.name, amountVnd: 120_000 });
    expect(removeAdjustment(acc(), res.data.id).ok).toBe(true);
    expect(getPeriod(acc(), CUR).activity.map((a) => a.action)).toEqual(expect.arrayContaining(["payroll.adjust", "payroll.adjust_remove"]));
  });

  it("L6: không tạo kỳ mới khi kỳ liền trước chưa khóa", () => {
    expect(createPeriod(acc())).toEqual({ ok: false, error: "Kỳ 2026-12 chưa khóa. Khóa kỳ đó trước khi tạo kỳ mới." });
    getDb().payrollPeriods.find((p) => p.code === CUR)!.status = "locked";
    expect(createPeriod(acc())).toEqual({ ok: true, data: { code: "2027-01" } });
    expect(listPeriods(acc()).map((p) => p.code)).toEqual(["2027-01", CUR, PREV]);
    expect(getPeriod(acc(), "2027-01").period).toMatchObject({ startDate: "2027-01-01", endDate: "2027-01-31", cutoffDate: "2027-02-03", status: "open" });
  });
});

describe("quyền xem (NFR-1, L13)", () => {
  it("quản lý chi nhánh không xem được kỳ lương", () => {
    expect(() => getPeriod(ctxFor(U.managerHn), CUR)).toThrow(ForbiddenError);
    expect(() => listPeriods(ctxFor(U.managerHn))).toThrow(ForbiddenError);
  });

  it("bảo vệ chỉ thấy phiếu của mình ở kỳ đã khóa", () => {
    const guard = ctxFor(U.guardS1);
    const other = getDb().payslips.find((s) => s.periodId === "pp-2026-11" && s.employeeId !== "e-0002")!;
    expect(() => getPayslip(guard, other.id)).toThrow(NotFoundError);
    expect(getPayslip(guard, "ps-2026-11-NV0002").employee.code).toBe("NV0002");
    approveAllTimeApproved();
    calculatePeriod(acc(), CUR);
    expect(getDb().payslips.some((s) => s.id === "ps-2026-12-NV0002")).toBe(true);
    expect(() => getPayslip(guard, "ps-2026-12-NV0002")).toThrow(NotFoundError);
    expect(myPayslips(guard).map((p) => p.periodCode)).toEqual([PREV]);
    expect(getPayslip(acc(), "ps-2026-12-NV0002").periodStatus).toBe("calculated");
    expect(() => getPayslip(ctxFor(U.hr), "ps-2026-11-NV0002")).toThrow(ForbiddenError);
  });
});
```

---

### Task 5: App `/m` – lịch ca, vào/ra ca, phiếu lương

**Model gợi ý:** Sonnet. **Cổng e2e:** 3155. **Worktree:** `.superpowers/wt/d3-5`.

**Files:**
- Create: `src/lib/data/guard-shift.ts`, `src/app/m/(app)/lich-ca/{actions.ts,xin-nghi/page.tsx,doi-ca/[assignmentId]/page.tsx}`, `src/app/m/(app)/phieu-luong/{page.tsx,[id]/page.tsx}`
- Modify: `src/app/m/(app)/lich-ca/page.tsx` (thay ComingSoon), `src/components/mobile/shift-now-card.tsx` (thay khung), `src/components/mobile/bottom-tabs.tsx` (không thêm tab; "Phiếu lương" vào từ trang Tài khoản và từ thẻ trên Hôm nay)
- Test: `tests/unit/guard-shift.test.ts`, `tests/e2e/m/shift-app.spec.ts`, `tests/e2e/m/check-in.spec.ts`, `tests/e2e/m/payslip-app.spec.ts`

**Interfaces:**
- Consumes: `myShifts`, `requestLeave`, `cancelLeave`, `requestSwap`, `respondSwap`, `listLeaveRequests`, `listSwapRequests` (Task 2); `currentShiftFor`, `checkIn`, `checkOut` (Task 3); `myPayslips`, `getPayslip`, `PayslipView` (Task 4).
- Produces (`guard-shift.ts`): `guardWeek(ctx, weekStart): GuardWeekView` (ca theo ngày, đơn của tôi, ca được nhường cho tôi, đồng nghiệp cùng mục tiêu để nhường). Không module khác import.

- [x] **Step 1: Test** `guard-shift.test.ts`: bảo vệ chỉ thấy ca của mình và chỉ lịch đã công bố (ca lịch nháp S01 tuần sau không xuất hiện); đồng nghiệp để nhường chỉ gồm người cùng mục tiêu, còn làm việc, trừ chính mình.
- [x] **Step 2: Trang Lịch ca** (spec Đợt 3 mục 5.2 "App – Lịch ca"): danh sách theo ngày, mỗi ca là thẻ ≥ 48px; "Xin nghỉ" là nút chính 56px; "Nhường ca" là nút outline trên thẻ ca (ẩn khi còn < 12 giờ, kèm dòng lý do). Form xin nghỉ một cột, `DateInput`.
- [x] **Step 3: Thẻ Ca hiện tại** trên Hôm nay: theo `currentShiftFor`; nút "Vào ca"/"Ra ca" 56px full-width, `ConfirmDialog` khi ra ca trước giờ hết ca ("Bạn ra ca sớm 45 phút. Vẫn ra ca?"); mất mạng (`navigator.onLine === false`) → nút tắt + thông báo C6.
- [x] **Step 4: Phiếu lương**: danh sách kỳ đã khóa → chi tiết `PayslipView variant="app"`. Liên kết từ trang Tài khoản.
- [x] **Step 5: E2E** (project `mobile`): xin nghỉ → thấy "Chờ duyệt"; nhận ca được nhường (seed có đơn `pending` cho người nhận); tua đồng hồ (`setClock`) tới 20 phút trước ca → "Vào ca" → tua qua giờ hết ca → "Ra ca" → bản ghi hiện "Chờ duyệt công" trên web (đăng nhập chỉ huy trong cùng test); phiếu lương kỳ trước khớp số trên web; kỳ này không có phiếu. Vùng chạm ≥ 48px.
- [x] **Step 6: Gate (3155), commit** `feat(dot-3): app lịch ca, vào ra ca, phiếu lương`.

#### Đã dựng: chệch khỏi plan

- `src/components/mobile/shift-now-card.tsx` tạo mới trong task này (Task 1 chưa tạo khung).
- E2E phiếu lương: người khác gõ URL phiếu nhận 404 (không lộ là phiếu có tồn tại).

#### Code đầy đủ Task 5

Commit `83565a8` trên nhánh `feat/dot-3`. 13 file mới, 3 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Create** `src/app/m/(app)/lich-ca/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { checkIn, checkOut } from "@/lib/data/attendance";
import type { ActionResult } from "@/lib/data/errors";
import { cancelLeave, requestLeave, requestSwap, respondSwap } from "@/lib/data/shift-requests";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function requestLeaveAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => requestLeave(ctx, values))); }
export async function cancelLeaveAction(id: string) { return done(await withCtx((ctx) => cancelLeave(ctx, id))); }
export async function requestSwapAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => requestSwap(ctx, values))); }
export async function respondSwapAction(id: string, accept: boolean) { return done(await withCtx((ctx) => respondSwap(ctx, id, accept))); }
/** Vào/ra ca: giờ lấy theo máy chủ (luật C4), không gửi giờ từ máy */
export async function checkInAction() { return done(await withCtx((ctx) => { const r = checkIn(ctx); return r.ok ? { ok: true as const, data: { at: r.data.checkInAt } } : r; })); }
export async function checkOutAction() { return done(await withCtx((ctx) => { const r = checkOut(ctx); return r.ok ? { ok: true as const, data: { at: r.data.checkOutAt ?? "" } } : r; })); }
```

**Create** `src/app/m/(app)/lich-ca/doi-ca/[assignmentId]/page.tsx`:

```tsx
import Link from "next/link";
import { dayLabel } from "@/components/shift/shift-status";
import { getCtx } from "@/lib/data/context";
import { shiftTimes, swapOptions } from "@/lib/data/guard-shift";
import { guardPage } from "@/lib/data/page-guard";
import { SWAP_MIN_LEAD_H } from "@/lib/data/shift-requests";
import { SwapForm } from "../../request-forms";

export const metadata = { title: "Nhường ca" };

export default async function SwapPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params;
  const ctx = await getCtx("shift.self");
  const { shift, colleagues } = guardPage(() => swapOptions(ctx, decodeURIComponent(assignmentId)));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/m/lich-ca" className="inline-flex min-h-12 items-center text-accent-foreground underline">Lịch ca</Link></nav>
      <h1 className="text-xl font-bold">Nhường ca</h1>
      <div className="surface-frame p-4"><p className="font-medium">{dayLabel(shift.date)} · {shift.label}</p><p className="text-sm text-muted-foreground">{shift.siteName} · {shiftTimes(shift)}</p></div>
      {shift.canSwap ? (
        colleagues.length ? <SwapForm assignmentId={shift.id} colleagues={colleagues} /> : <p className="surface-frame p-4">Mục tiêu này không còn đồng nghiệp nào để nhường. Báo chỉ huy nếu không đi được.</p>
      ) : (
        <p className="surface-frame p-4">{shift.swapHint ?? `Chỉ nhường ca trước giờ vào ca ít nhất ${SWAP_MIN_LEAD_H} giờ.`}</p>
      )}
    </>
  );
}
```

**Modify** `src/app/m/(app)/lich-ca/page.tsx`:

```diff
--- a/apps/web/src/app/m/(app)/lich-ca/page.tsx
+++ b/apps/web/src/app/m/(app)/lich-ca/page.tsx
@@ -1,5 +1,94 @@
-import { ComingSoon } from "@/components/mobile/coming-soon";
+import Link from "next/link";
+import { ChevronLeft, ChevronRight, CalendarOff } from "lucide-react";
+import { StatusChip } from "@/components/patterns/status-chip";
+import { ASSIGNMENT_STATUS_META, dayLabel, REQUEST_STATUS_META, SOURCE_LABEL, SWAP_STATUS_META, weekRangeLabel } from "@/components/shift/shift-status";
+import { getCtx } from "@/lib/data/context";
+import { guardWeek, shiftTimes } from "@/lib/data/guard-shift";
+import { guardPage } from "@/lib/data/page-guard";
+import { formatDate } from "@/lib/domain/format";
+import { isRealDate } from "@/lib/domain/time";
+import { cn } from "@/lib/utils";
+import { CancelLeaveButton, SwapResponse } from "./shift-buttons";
+
 export const metadata = { title: "Lịch ca" };
-export default function ShiftPage() {
-  return <ComingSoon title="Lịch ca" batch={3} description="Xem ca tuần này, xin nghỉ và đổi ca sẽ có khi triển khai module Ca, công, lương." />;
+
+const navLink = "grid size-12 place-items-center rounded-md border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
+
+export default async function GuardShiftsPage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
+  const { tuan } = await searchParams;
+  const ctx = await getCtx("shift.self");
+  const w = guardPage(() => guardWeek(ctx, tuan && isRealDate(tuan) ? tuan : undefined));
+  const total = w.days.reduce((n, d) => n + d.shifts.length, 0);
+  return (
+    <>
+      <div className="flex items-center justify-between gap-2">
+        <Link href={`/m/lich-ca?tuan=${w.prevWeek}`} aria-label="Tuần trước" className={navLink}><ChevronLeft aria-hidden className="size-5" /></Link>
+        <div className="text-center"><h1 className="text-xl font-bold">Lịch ca</h1><p className="text-sm text-muted-foreground">{weekRangeLabel(w.weekStart)} · {total} ca</p></div>
+        <Link href={`/m/lich-ca?tuan=${w.nextWeek}`} aria-label="Tuần sau" className={navLink}><ChevronRight aria-hidden className="size-5" /></Link>
+      </div>
+      <Link href="/m/lich-ca/xin-nghi" className="flex h-14 w-full items-center justify-center gap-2 rounded-md bg-primary text-base font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none">
+        <CalendarOff aria-hidden className="size-5" />Xin nghỉ
+      </Link>
+
+      {w.incoming.length > 0 && (
+        <section aria-labelledby="duoc-nhuong" className="space-y-2">
+          <h2 id="duoc-nhuong" className="text-base font-semibold">Ca được nhường cho bạn</h2>
+          {w.incoming.map((s) => (
+            <div key={s.id} className="surface-frame space-y-2 p-4" data-testid="ca-duoc-nhuong">
+              <p className="font-medium">{dayLabel(s.shiftDate)} · {s.shiftLabel}</p>
+              <p className="text-sm text-muted-foreground">{s.siteName} · từ {s.requesterName}. Lý do: {s.reason}</p>
+              <SwapResponse id={s.id} from={s.requesterName} />
+            </div>
+          ))}
+        </section>
+      )}
+
+      <section aria-labelledby="ca-tuan" className="space-y-3">
+        <h2 id="ca-tuan" className="sr-only">Ca trong tuần</h2>
+        {w.days.map((d) => (
+          <div key={d.date} className="space-y-2" data-testid="ngay-ca">
+            <h3 className={cn("text-sm font-semibold", d.date === w.today ? "text-primary" : "text-muted-foreground")}>{dayLabel(d.date)}{d.date === w.today ? " · Hôm nay" : ""}</h3>
+            {d.shifts.length === 0 ? <p className="text-sm text-muted-foreground">Nghỉ</p> : d.shifts.map((s) => (
+              <div key={s.id} className="surface-frame min-h-12 space-y-2 p-4" data-testid="the-ca">
+                <div className="flex items-start justify-between gap-2">
+                  <div>
+                    <p className="font-medium">{s.label}</p>
+                    <p className="text-sm text-muted-foreground">{s.siteName} · {shiftTimes(s)}{SOURCE_LABEL[s.source] ? ` · ${SOURCE_LABEL[s.source]}` : ""}</p>
+                  </div>
+                  {s.status !== "planned" && <StatusChip size="lg" {...ASSIGNMENT_STATUS_META[s.status]} />}
+                  {s.swapStatus && <StatusChip size="lg" {...SWAP_STATUS_META[s.swapStatus]} />}
+                </div>
+                {s.canSwap && <Link href={`/m/lich-ca/doi-ca/${s.id}`} className="flex h-12 items-center justify-center rounded-md border font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`Nhường ca ${dayLabel(s.date)}`}>Nhường ca</Link>}
+                {s.swapHint && !s.swapStatus && <p className="text-sm text-muted-foreground">{s.swapHint}</p>}
+              </div>
+            ))}
+          </div>
+        ))}
+      </section>
+
+      <section aria-labelledby="don-cua-toi" className="space-y-2">
+        <h2 id="don-cua-toi" className="text-base font-semibold">Đơn của tôi</h2>
+        {w.leaves.length === 0 && w.outgoing.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Chưa có đơn nào.</p> : (
+          <ul className="space-y-2">
+            {w.leaves.map((l) => (
+              <li key={l.id} className="surface-frame space-y-2 p-4" data-testid="don-nghi">
+                <div className="flex items-start justify-between gap-2">
+                  <div><p className="font-medium">{l.leaveTypeLabel}</p><p className="text-sm text-muted-foreground">{formatDate(l.startDate)} – {formatDate(l.endDate)}</p></div>
+                  <StatusChip size="lg" {...REQUEST_STATUS_META[l.status]} />
+                </div>
+                {l.decisionNote && <p className="text-sm">{l.decisionNote}</p>}
+                {l.canCancel && <CancelLeaveButton id={l.id} />}
+              </li>
+            ))}
+            {w.outgoing.map((s) => (
+              <li key={s.id} className="surface-frame flex items-start justify-between gap-2 p-4" data-testid="don-nhuong">
+                <div><p className="font-medium">Nhường ca {dayLabel(s.shiftDate)}</p><p className="text-sm text-muted-foreground">Cho {s.toEmployeeName} · {s.shiftLabel}</p></div>
+                <StatusChip size="lg" {...SWAP_STATUS_META[s.status]} />
+              </li>
+            ))}
+          </ul>
+        )}
+      </section>
+    </>
+  );
 }
```

**Create** `src/app/m/(app)/lich-ca/request-forms.tsx`:

```tsx
"use client";
import { useRouter } from "next/navigation";
import { FormHostContext } from "@/components/patterns/form-host";
import { SchemaForm } from "@/components/patterns/schema-form";
import { LEAVE_TYPE_LABEL } from "@/lib/domain/dot3-schemas";
import { requestLeaveAction, requestSwapAction } from "./actions";

/** Form một cột trên app; lưu xong hoặc Hủy thì về Lịch ca */
function BackToShifts({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return <FormHostContext.Provider value={{ close: () => router.push("/m/lich-ca") }}>{children}</FormHostContext.Provider>;
}

export function LeaveForm({ today }: { today: string }) {
  return (
    <BackToShifts>
      <SchemaForm schemaKey="leaveRequest" submitLabel="Gửi đơn" successMessage="Đã gửi đơn nghỉ. Chờ chỉ huy duyệt." action={requestLeaveAction}
        defaults={{ leaveType: "annual", startDate: today, endDate: today, reason: "" }}
        fields={[
          { name: "leaveType", label: "Loại nghỉ", type: "select", required: true, span: 6, options: Object.entries(LEAVE_TYPE_LABEL).map(([value, label]) => ({ value, label })) },
          { name: "startDate", label: "Từ ngày", type: "date", required: true, span: 6 },
          { name: "endDate", label: "Đến ngày", type: "date", required: true, span: 6, hint: "Nghỉ một ngày thì chọn trùng ngày bắt đầu." },
          { name: "reason", label: "Lý do", type: "textarea", required: true },
        ]} />
    </BackToShifts>
  );
}

export function SwapForm({ assignmentId, colleagues }: { assignmentId: string; colleagues: { value: string; label: string }[] }) {
  return (
    <BackToShifts>
      <SchemaForm schemaKey="swapRequest" submitLabel="Gửi đơn nhường ca" successMessage="Đã gửi. Chờ người nhận đồng ý và chỉ huy duyệt." action={requestSwapAction}
        defaults={{ fromAssignmentId: assignmentId, toEmployeeId: "", reason: "" }}
        fields={[
          { name: "toEmployeeId", label: "Nhường cho", type: "select", required: true, span: 6, options: [{ value: "", label: "Chọn đồng nghiệp" }, ...colleagues] },
          { name: "reason", label: "Lý do", type: "textarea", required: true },
        ]} />
    </BackToShifts>
  );
}
```

**Create** `src/app/m/(app)/lich-ca/shift-buttons.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Button } from "@/components/ui/button";
import { cancelLeaveAction, respondSwapAction } from "./actions";

/** Người nhận đồng ý hoặc từ chối ca được nhường */
export function SwapResponse({ id, from }: { id: string; from: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (accept: boolean) => start(async () => {
    const res = await respondSwapAction(id, accept);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(accept ? "Đã nhận ca. Chờ chỉ huy duyệt." : "Đã từ chối nhận ca."); router.refresh();
  });
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button className="h-12" disabled={pending} onClick={() => go(true)} aria-label={`Nhận ca của ${from}`}>Nhận ca</Button>
      <Button className="h-12" variant="outline" disabled={pending} onClick={() => go(false)} aria-label={`Không nhận ca của ${from}`}>Không nhận</Button>
    </div>
  );
}

export function CancelLeaveButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <ConfirmDialog title="Hủy đơn nghỉ?" description="Đơn chưa được duyệt sẽ bị hủy. Muốn nghỉ thì gửi đơn mới." confirmLabel="Hủy đơn" destructive
      trigger={<Button variant="outline" className="h-12" disabled={pending}>Hủy đơn</Button>}
      onConfirm={() => start(async () => {
        const res = await cancelLeaveAction(id);
        if (!res.ok) { toast.error(res.error); return; }
        toast.success("Đã hủy đơn nghỉ"); router.refresh();
      })} />
  );
}
```

**Create** `src/app/m/(app)/lich-ca/xin-nghi/page.tsx`:

```tsx
import Link from "next/link";
import { getCtx } from "@/lib/data/context";
import { toVnDate } from "@/lib/domain/time";
import { LeaveForm } from "../request-forms";

export const metadata = { title: "Xin nghỉ" };

export default async function LeavePage() {
  const ctx = await getCtx("shift.self");
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/m/lich-ca" className="inline-flex min-h-12 items-center text-accent-foreground underline">Lịch ca</Link></nav>
      <h1 className="text-xl font-bold">Xin nghỉ</h1>
      <p className="text-sm text-muted-foreground">Chỉ huy duyệt đơn. Ca trong những ngày nghỉ sẽ được xếp người thay.</p>
      <LeaveForm today={toVnDate(ctx.now)} />
    </>
  );
}
```

**Modify** `src/app/m/(app)/page.tsx`:

```diff
--- a/apps/web/src/app/m/(app)/page.tsx
+++ b/apps/web/src/app/m/(app)/page.tsx
@@ -1,13 +1,18 @@
 import Link from "next/link";
-import { Camera } from "lucide-react";
+import { Camera, ChevronRight } from "lucide-react";
 import { Countdown } from "@/components/mobile/countdown";
+import { ShiftNowCard } from "@/components/mobile/shift-now-card";
 import { TodoList } from "@/components/mobile/todo-list";
 import { StatusChip } from "@/components/patterns/status-chip";
+import { currentShiftFor } from "@/lib/data/attendance";
 import { getCtx } from "@/lib/data/context";
 import { guardToday } from "@/lib/data/guard";
 import { guardPage } from "@/lib/data/page-guard";
+import { myPayslips } from "@/lib/data/payslips";
 import { guardTodos } from "@/lib/data/todos";
 import { formatTime } from "@/lib/domain/format";
+import { can } from "@/lib/domain/permissions";
+import { checkInAction, checkOutAction } from "./lich-ca/actions";
 import { slotChip } from "./slot-chip";
 
 export const metadata = { title: "Hôm nay" };
@@ -22,6 +27,8 @@ export default async function TodayPage() {
   const first = t.open[0];
   // Đồng hồ phần đầu: tới hạn của ô đang mở sớm nhất, không có thì tới giờ mở ô kế tiếp
   const countdownTo = first?.dueAt ?? t.next?.opensAt;
+  const payslip = can(ctx.user, "payslip.self") ? myPayslips(ctx)[0] : undefined;
+  const cur = can(ctx.user, "attendance.self") ? currentShiftFor(ctx) : null;
   return (
     <>
       <div className="surface-frame space-y-1 p-4">
@@ -29,6 +36,12 @@ export default async function TodayPage() {
         <h1 className="text-xl font-bold">Hôm nay</h1>
         {countdownTo && <p className="text-base font-medium tabular-nums"><Countdown to={countdownTo} serverNow={serverNow} prefix="Còn" /></p>}
       </div>
+      {cur && (
+        <ShiftNowCard serverNow={serverNow} onCheckIn={checkInAction} onCheckOut={checkOutAction} shift={{
+          siteName: cur.siteName, shiftLabel: cur.shiftLabel, plannedStart: cur.assignment?.plannedStart ?? null, plannedEnd: cur.assignment?.plannedEnd ?? null,
+          checkInAt: cur.record?.checkInAt ?? null, canCheckIn: cur.canCheckIn, canCheckOut: cur.canCheckOut, reason: cur.reason,
+        }} />
+      )}
       {first && (
         <Link href={chupHref(first.slotId)}
           className="flex h-14 w-full items-center justify-center gap-2 rounded-md bg-primary text-base font-semibold text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none">
@@ -69,7 +82,7 @@ export default async function TodayPage() {
       <section aria-labelledby="viec-can-lam" className="space-y-2">
         <h2 id="viec-can-lam" className="text-base font-semibold">Việc cần làm</h2>
         <TodoList todos={todos} />
-        <p className="text-sm text-muted-foreground">Vào/ra ca có ở đợt 3.</p>
+        {payslip && <Link href={`/m/phieu-luong/${payslip.id}`} className="surface-frame flex min-h-12 items-center justify-between px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">Phiếu lương {payslip.periodCode.slice(5, 7)}/{payslip.periodCode.slice(0, 4)} đã có<ChevronRight aria-hidden className="size-4" /></Link>}
       </section>
     </>
   );
```

**Create** `src/app/m/(app)/phieu-luong/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { PayslipView } from "@/components/payroll/payslip-view";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getPayslip } from "@/lib/data/payslips";

export const metadata = { title: "Phiếu lương" };

export default async function MyPayslipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("payslip.self");
  const d = guardPage(() => getPayslip(ctx, decodeURIComponent(id)));
  return (
    <>
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/m/phieu-luong" className="inline-flex min-h-12 items-center text-accent-foreground underline">Phiếu lương</Link></nav>
      <PayslipView detail={d} variant="app" />
    </>
  );
}
```

**Create** `src/app/m/(app)/phieu-luong/page.tsx`:

```tsx
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { periodLabel } from "@/components/payroll/payroll-status";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { myPayslips } from "@/lib/data/payslips";
import { formatVnd } from "@/lib/domain/format";

export const metadata = { title: "Phiếu lương" };

export default async function MyPayslipsPage() {
  const ctx = await getCtx("payslip.self");
  const rows = guardPage(() => myPayslips(ctx));
  return (
    <>
      <h1 className="text-xl font-bold">Phiếu lương</h1>
      <p className="text-sm text-muted-foreground">Phiếu hiện khi kế toán đã khóa kỳ lương.</p>
      {rows.length === 0 ? <p className="surface-frame p-4 text-muted-foreground">Chưa có phiếu lương nào.</p> : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/m/phieu-luong/${r.id}`} className="surface-frame flex min-h-14 items-center justify-between gap-2 px-4 py-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                <span><span className="block font-medium">{periodLabel(r.periodCode)}</span><span className="text-sm tabular-nums text-muted-foreground">Thực lĩnh {formatVnd(r.netVnd)}</span></span>
                <ChevronRight aria-hidden className="size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
```

**Modify** `src/app/m/(app)/tai-khoan/page.tsx`:

```diff
--- a/apps/web/src/app/m/(app)/tai-khoan/page.tsx
+++ b/apps/web/src/app/m/(app)/tai-khoan/page.tsx
@@ -4,6 +4,7 @@ import { DefinitionList } from "@/components/patterns/section-card";
 import { getCtx } from "@/lib/data/context";
 import { guardToday } from "@/lib/data/guard";
 import { guardPage } from "@/lib/data/page-guard";
+import { can } from "@/lib/domain/permissions";
 import { mobileLogout } from "../../actions";
 import { LogoutForm } from "./logout-form";
 
@@ -16,6 +17,7 @@ export default async function AccountPage() {
     <>
       <h1 className="text-xl font-bold">Tài khoản</h1>
       <div className="surface-frame p-4"><DefinitionList items={[{ label: "Họ tên", value: t.userName }, { label: "Vai trò", value: t.roleLabel }, { label: "Mục tiêu", value: t.siteName }]} /></div>
+      {can(ctx.user, "payslip.self") && <Link href="/m/phieu-luong" className="surface-frame flex min-h-12 items-center justify-between px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">Phiếu lương<ChevronRight aria-hidden className="size-4" /></Link>}
       <Link href="/m/dong-bo" className="surface-frame flex min-h-12 items-center justify-between px-4 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">Hàng đợi đồng bộ<ChevronRight aria-hidden className="size-4" /></Link>
       <LogoutForm action={mobileLogout} />
     </>
```

**Create** `src/components/mobile/shift-now-card.tsx`:

```tsx
"use client";
import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogIn, LogOut, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import { formatTime } from "@/lib/domain/format";

export interface ShiftNow {
  siteName: string | null; shiftLabel: string | null; plannedStart: string | null; plannedEnd: string | null;
  checkInAt: string | null; canCheckIn: boolean; canCheckOut: boolean; reason: string | null;
}
type Act = () => Promise<ActionResult<{ at: string }>>;

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb); window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
};
export const OFFLINE_MESSAGE = "Cần có mạng để vào ca. Báo chỉ huy chấm hộ nếu mạng không ổn định.";

/** Thẻ "Ca hiện tại" trên Hôm nay: nút Vào ca / Ra ca 56px; ra sớm phải xác nhận; mất mạng thì tắt nút (luật C6) */
export function ShiftNowCard({ shift, serverNow, onCheckIn, onCheckOut }: { shift: ShiftNow; serverNow: number; onCheckIn: Act; onCheckOut: Act }) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [pending, start] = useTransition();
  const [early, setEarly] = useState<number | null>(null);
  // Giờ hiện tại theo máy chủ: lệch giữa máy chủ và máy bảo vệ đo lúc tải trang
  const offset = useRef<number | null>(null);
  const nowMs = () => { offset.current ??= serverNow - Date.now(); return Date.now() + offset.current; };
  const run = (act: Act, ok: string) => start(async () => {
    const res = await act();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(`${ok} lúc ${formatTime(res.data.at)}`); router.refresh();
  });
  const tryCheckOut = () => {
    const left = shift.plannedEnd ? Math.floor((Date.parse(shift.plannedEnd) - nowMs()) / 60_000) : 0;
    if (left > 0) setEarly(left); else run(onCheckOut, "Đã ra ca");
  };
  const big = "h-14 w-full text-base font-semibold";
  return (
    <section aria-labelledby="ca-hien-tai" className="surface-frame space-y-3 p-4" data-testid="ca-hien-tai">
      <div>
        <h2 id="ca-hien-tai" className="text-base font-semibold">Ca hiện tại</h2>
        {shift.shiftLabel ? (
          <p className="text-sm text-muted-foreground">{shift.siteName} · {shift.shiftLabel}{shift.plannedStart && shift.plannedEnd ? ` (${formatTime(shift.plannedStart)} – ${formatTime(shift.plannedEnd)})` : ""}</p>
        ) : <p className="text-sm text-muted-foreground">Không có ca sắp tới.</p>}
        {shift.checkInAt && <p className="font-medium">Đã vào ca lúc {formatTime(shift.checkInAt)}</p>}
      </div>
      {!online && (shift.canCheckIn || shift.canCheckOut) && (
        <p role="status" className="flex items-start gap-2 text-sm text-warning-fg"><WifiOff aria-hidden className="mt-0.5 size-4 shrink-0" />{OFFLINE_MESSAGE}</p>
      )}
      {shift.canCheckIn && <Button className={big} disabled={pending || !online} onClick={() => run(onCheckIn, "Đã vào ca")}><LogIn aria-hidden className="size-5" />Vào ca</Button>}
      {shift.canCheckOut && <Button className={big} variant="outline" disabled={pending || !online} onClick={tryCheckOut}><LogOut aria-hidden className="size-5" />Ra ca</Button>}
      {!shift.canCheckIn && !shift.canCheckOut && shift.reason && <p className="text-sm">{shift.reason}</p>}
      <AlertDialog open={early !== null} onOpenChange={(o) => { if (!o) setEarly(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ra ca sớm?</AlertDialogTitle>
            <AlertDialogDescription>Bạn ra ca sớm {early} phút. Vẫn ra ca?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-12">Ở lại</AlertDialogCancel>
            <AlertDialogAction className="h-12" onClick={() => run(onCheckOut, "Đã ra ca")}>Vẫn ra ca</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
```

**Create** `src/lib/data/guard-shift.ts`:

```ts
import { formatTime } from "@/lib/domain/format";
import { addDays, toVnDate, weekStartOf } from "@/lib/domain/time";
import type { AssignmentSource, AssignmentStatus, ID, ISODate, ISODateTime, SwapStatus } from "@/lib/domain/types";
import type { Db } from "@/lib/mock/store";
import { ForbiddenError, NotFoundError } from "./errors";
import { requirePerm } from "./guards";
import { listLeaveRequests, listSwapRequests, myShifts, SWAP_MIN_LEAD_H, type LeaveRow, type SwapRow } from "./shift-requests";
import type { Ctx } from "./types";

export interface GuardShiftCard {
  id: ID; date: ISODate; siteId: ID; siteName: string; label: string; plannedStart: ISODateTime; plannedEnd: ISODateTime;
  status: AssignmentStatus; source: AssignmentSource; swapStatus: SwapStatus | null; canSwap: boolean; swapHint: string | null;
}
export interface GuardWeekView {
  weekStart: ISODate; prevWeek: ISODate; nextWeek: ISODate; today: ISODate;
  days: { date: ISODate; shifts: GuardShiftCard[] }[];
  leaves: LeaveRow[]; incoming: SwapRow[]; outgoing: SwapRow[];
}

function me(ctx: Ctx): ID {
  requirePerm(ctx, "shift.self");
  if (!ctx.user.employeeId) throw new ForbiddenError();
  return ctx.user.employeeId;
}

const tplLabel = (db: Db, id: ID) => { const t = db.shiftTemplates.find((x) => x.id === id); return t ? `${t.code} ${t.startTime}–${t.endTime}` : ""; };

/** Lịch ca của chính mình theo tuần (chỉ lịch đã công bố), đơn của tôi và ca người khác nhường cho tôi */
export function guardWeek(ctx: Ctx, weekStart?: ISODate): GuardWeekView {
  const self = me(ctx);
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const ws = weekStartOf(weekStart ?? today);
  const swaps = listSwapRequests(ctx, { status: "all" });
  const openSwap = (id: ID) => db.swapRequests.find((s) => s.fromAssignmentId === id && (s.status === "pending" || s.status === "accepted"));
  const cards = myShifts(ctx, ws).map((a): GuardShiftCard => {
    const lead = (Date.parse(a.plannedStart) - ctx.now.getTime()) / 3_600_000;
    const pending = openSwap(a.id);
    const swapHint = a.status !== "planned" ? null : pending ? "Đã gửi đơn nhường ca." : lead < SWAP_MIN_LEAD_H
      ? (lead > 0 ? `Còn dưới ${SWAP_MIN_LEAD_H} giờ tới giờ vào ca. Báo chỉ huy nếu không đi được.` : null) : null;
    return {
      id: a.id, date: a.shiftDate, siteId: a.siteId, siteName: db.sites.find((s) => s.id === a.siteId)?.name ?? "", label: tplLabel(db, a.shiftTemplateId),
      plannedStart: a.plannedStart, plannedEnd: a.plannedEnd, status: a.status, source: a.source, swapStatus: pending?.status ?? null,
      canSwap: a.status === "planned" && !pending && lead >= SWAP_MIN_LEAD_H, swapHint,
    };
  });
  return {
    weekStart: ws, prevWeek: addDays(ws, -7), nextWeek: addDays(ws, 7), today,
    days: Array.from({ length: 7 }, (_, i) => addDays(ws, i)).map((date) => ({ date, shifts: cards.filter((c) => c.date === date) })),
    leaves: listLeaveRequests(ctx, { status: "all", employeeId: self }).slice(0, 10),
    incoming: swaps.filter((s) => s.toEmployeeId === self && s.status === "pending"),
    outgoing: swaps.filter((s) => s.requesterId === self).slice(0, 10),
  };
}

/** Ca muốn nhường và đồng nghiệp cùng mục tiêu còn làm việc (trừ chính mình) */
export function swapOptions(ctx: Ctx, assignmentId: ID): { shift: GuardShiftCard; colleagues: { value: ID; label: string }[] } {
  const self = me(ctx);
  const { db } = ctx;
  const a = db.shiftAssignments.find((x) => x.id === assignmentId && x.employeeId === self);
  const week = a ? guardWeek(ctx, a.shiftDate) : null;
  const shift = week?.days.flatMap((d) => d.shifts).find((s) => s.id === assignmentId);
  if (!a || !shift) throw new NotFoundError("Không tìm thấy ca.");
  const colleagues = db.assignments
    .filter((x) => x.siteId === a.siteId && x.endDate === null && x.employeeId !== self)
    .map((x) => db.employees.find((e) => e.id === x.employeeId)!)
    .filter((e, i, xs) => e && e.status === "active" && xs.findIndex((y) => y.id === e.id) === i)
    .sort((x, y) => x.fullName.localeCompare(y.fullName, "vi"))
    .map((e) => ({ value: e.id, label: `${e.fullName} (${e.code})` }));
  return { shift, colleagues };
}

/** "06:00 – 18:00" từ giờ kế hoạch */
export const shiftTimes = (c: Pick<GuardShiftCard, "plannedStart" | "plannedEnd">) => `${formatTime(c.plannedStart)} – ${formatTime(c.plannedEnd)}`;
```

**Create** `tests/e2e/m/check-in.spec.ts`:

```ts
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
```

**Create** `tests/e2e/m/payslip-app.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("phiếu lương: chỉ kỳ đã khóa, mở từ Tài khoản, đủ 6 khối", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/tai-khoan");
  await page.getByRole("link", { name: "Phiếu lương" }).click();
  const links = page.getByRole("main").getByRole("link", { name: /Tháng/ });
  await expect(links).toHaveCount(1);
  await expect(links.first()).toContainText("Tháng 11/2026");
  await links.first().click();
  for (const id of ["dau-phieu", "gio-cong", "thu-nhap", "khau-tru", "thuc-linh", "can-cu"]) await expect(page.getByTestId(`phieu-${id}`)).toBeVisible();
  // Phiếu người khác: 404, không lộ phiếu có tồn tại
  const res = await page.goto("/m/phieu-luong/ps-2026-11-NV0005");
  expect(res?.status()).toBe(404);
});
```

**Create** `tests/e2e/m/shift-app.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "../helpers";

test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("Lịch ca: thấy ca tuần này, xin nghỉ → đơn Chờ duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/lich-ca");
  await expect(page.getByTestId("the-ca")).toHaveCount(3);
  await page.getByRole("link", { name: "Xin nghỉ" }).click();
  await expect(page).toHaveURL(/\/m\/lich-ca\/xin-nghi$/);
  await page.getByLabel("Từ ngày").fill("12/12/2026");
  await page.getByLabel("Đến ngày").fill("12/12/2026");
  await page.getByLabel("Lý do").fill("Về quê có việc gia đình");
  await page.getByRole("button", { name: "Gửi đơn" }).click();
  await expect(page).toHaveURL(/\/m\/lich-ca$/);
  await expect(page.getByTestId("don-nghi").first()).toContainText("Chờ duyệt");
  // Tuần sau của S01 là lịch nháp: chưa hiện ca
  await page.getByRole("link", { name: "Tuần sau" }).click();
  await expect(page.getByTestId("the-ca")).toHaveCount(0);
});

test("Nhường ca: người nhận đồng ý trên app → đơn chuyển Chờ duyệt", async ({ page }) => {
  await loginAs(page, IDS.users.guardS4);
  await page.goto("/m/lich-ca");
  const card = page.getByTestId("ca-duoc-nhuong");
  await expect(card).toHaveCount(1);
  await card.getByRole("button", { name: /^Nhận ca/ }).click();
  await expect(page.getByText("Đã nhận ca. Chờ chỉ huy duyệt.")).toBeVisible();
  await expect(page.getByTestId("ca-duoc-nhuong")).toHaveCount(0);
});

test("vùng chạm trên Lịch ca ≥ 48px", async ({ page }) => {
  await loginAs(page, IDS.users.guardS1);
  await page.goto("/m/lich-ca");
  for (const el of await page.locator("main a, main button").all()) {
    const box = await el.boundingBox();
    if (box) expect(box.height, await el.innerText()).toBeGreaterThanOrEqual(48);
  }
});
```

**Create** `tests/unit/guard-shift.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, NotFoundError } from "@/lib/data/errors";
import { guardWeek, swapOptions } from "@/lib/data/guard-shift";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => { resetDb({ now: DEMO_NOW }); });

describe("lịch ca trên app", () => {
  it("bảo vệ chỉ thấy ca của mình ở lịch đã công bố", () => {
    const w0 = guardWeek(ctxFor(U.guardS1));
    expect(w0.weekStart).toBe("2026-12-07");
    const shifts = w0.days.flatMap((d) => d.shifts);
    expect(shifts.map((s) => s.date)).toEqual(["2026-12-08", "2026-12-10", "2026-12-13"]);
    expect(shifts.every((s) => getDb().shiftAssignments.find((a) => a.id === s.id)!.employeeId === "e-0002")).toBe(true);
    // Tuần sau của S01 còn là lịch nháp: không hiện ca nào
    const w1 = guardWeek(ctxFor(U.guardS1), "2026-12-14");
    expect(w1.days.flatMap((d) => d.shifts)).toEqual([]);
    expect(getDb().shiftAssignments.some((a) => a.employeeId === "e-0002" && a.shiftDate === "2026-12-15")).toBe(true);
  });

  it("nút nhường ca: ẩn khi ca đã có đơn hoặc đã qua giờ vào", () => {
    const shifts = guardWeek(ctxFor(U.guardS1)).days.flatMap((d) => d.shifts);
    const today = shifts.find((s) => s.date === "2026-12-10")!;
    expect(today.canSwap).toBe(false);
    const sun = shifts.find((s) => s.date === "2026-12-13")!;
    expect([sun.canSwap, sun.swapStatus, sun.swapHint]).toEqual([false, "accepted", "Đã gửi đơn nhường ca."]);
    getDb().swapRequests.find((s) => s.id === "sw-02")!.status = "cancelled";
    expect(guardWeek(ctxFor(U.guardS1)).days.flatMap((d) => d.shifts).find((s) => s.date === "2026-12-13")!.canSwap).toBe(true);
  });

  it("người nhận thấy ca được nhường đang chờ mình", () => {
    const w = guardWeek(ctxFor(U.guardS4));
    expect(w.incoming.map((s) => s.id)).toEqual(["sw-01"]);
    expect(w.incoming[0]!.canRespond).toBe(true);
  });

  it("đồng nghiệp để nhường: cùng mục tiêu, còn làm việc, trừ chính mình", () => {
    const db = getDb();
    const shift = db.shiftAssignments.find((a) => a.employeeId === "e-0002" && a.shiftDate === "2026-12-13")!;
    const { colleagues } = swapOptions(ctxFor(U.guardS1), shift.id);
    const ids = colleagues.map((c) => c.value);
    expect(ids).not.toContain("e-0002");
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(db.employees.find((e) => e.id === id)!.status).toBe("active");
      expect(db.assignments.some((a) => a.employeeId === id && a.siteId === "s-01" && a.endDate === null)).toBe(true);
    }
    const other = db.shiftAssignments.find((a) => a.employeeId !== "e-0002")!;
    expect(() => swapOptions(ctxFor(U.guardS1), other.id)).toThrow(NotFoundError);
    expect(() => guardWeek(ctxFor(U.accountant))).toThrow(ForbiddenError);
  });
});
```

---

### Task 6: Hợp đồng

**Model gợi ý:** Opus. **Cổng e2e:** 3156. **Worktree:** `.superpowers/wt/d3-6`.

**Files:**
- Create: `src/lib/data/{contracts,contract-templates,contract-reminders}.ts`, `src/components/contract/{markdown-view.tsx,contract-status.ts,document-list.tsx}`, `src/app/(admin)/hop-dong/{page.tsx,actions.ts,dich-vu/[id]/page.tsx,lao-dong/[id]/page.tsx,soan/page.tsx,soan/compose-wizard.tsx,van-ban/[id]/in/page.tsx,mau/[id]/page.tsx}`, `src/app/api/hop-dong/tai-len/route.ts`
- Modify: `src/components/employee/labor-contract-section.tsx`; tab "Hợp đồng dịch vụ" trong `src/app/(admin)/khach-hang/[id]/` (thay `EmptyState`)
- Test: `tests/unit/{contracts-data,contract-templates-data,contract-reminders}.test.ts`, `tests/component/markdown-view.test.tsx`, `tests/e2e/contracts.spec.ts`

**Interfaces:**
- Consumes: `docxToMarkdown`, `DocxError`, `DOCX_MAX_BYTES`, `parseMarkdown`, `searchKey`, `contractPhase`, `reminderDate`, `fillTemplate`, `placeholdersOf`, `LABOR_NOTICE_DAYS`, `sendOutbox`.
- Produces:
  - `contracts.ts`: `listContracts(ctx, { tab, q }): ContractRow[]` (gộp dịch vụ + lao động **chỉ khi có quyền**; `q` so `searchKey` với số HĐ, tên bên kia và `contentMarkdown`), `getServiceContract(ctx, id)`, `getLaborContract(ctx, id)`, `saveServiceContract(ctx, input)`, `uploadWord(ctx, target, file: { name: string; bytes: Buffer })`, `uploadScan(ctx, target, meta)`, `getDocument(ctx, id)`, `approveDocument(ctx, id)`, `contractsOfCustomer(ctx, customerId)`, `laborContractsOf(ctx, employeeId)`.
  - `contract-templates.ts`: `listTemplates(ctx)`, `getTemplate(ctx, id)`, `saveTemplateDraft(ctx, input)` (sửa mẫu đã duyệt → bản mới), `approveTemplate(ctx, id)` (`system.admin`), `prefillValues(ctx, templateId, target): { key: string; value: string; locked: boolean }[]`, `generateDocument(ctx, input)`.
  - `contract-reminders.ts`: `ensureContractReminders(ctx): number` (gọi ở trang Hợp đồng và Tổng quan; idempotent), `myReminders(ctx)`, `acknowledgeReminder(ctx, id)`.
- Upload đi qua route handler `POST /api/hop-dong/tai-len` (`multipart/form-data`, giới hạn 5 MB `.docx`, 10 MB scan, kiểm quyền), vì server action không nhận `Buffer` lớn ổn định.

- [x] **Step 1: Test data trượt**:
  1. (H1) upload `.docx` dựng bằng hàm `zip()` của `docx-markdown.test.ts` (chuyển hàm sang `tests/unit/docx-fixture.ts` để dùng chung) → văn bản `upload_word` v1, `contentMarkdown` có tiêu đề, `warnings` có ảnh; tệp > 5 MB hoặc không phải zip → lỗi tiếng Việt; lưu `file.sha256` đúng.
  2. (H2) upload scan chỉ lưu metadata, `contentMarkdown = null`.
  3. (H6) tìm "dieu khoan thanh toan" ra HĐ có "Điều khoản thanh toán" trong nội dung.
  4. (H8) kế toán: `listContracts` không có dòng lao động nào kể cả khi `q` khớp; `getLaborContract` → `ForbiddenError`.
  5. (H4) `saveTemplateDraft` trên mẫu `legal_approved` → tạo v2 `draft`, v1 giữ nguyên; `approveTemplate` bởi nhân sự → `ForbiddenError`; bởi quản trị → v2 `legal_approved`, v1 `retired`.
  6. (H5) `prefillValues` cho KH C01 khóa `ten_khach_hang` = tên KH, `locked = true`; `generateDocument` còn khóa trống → lưu được nháp nhưng `approveDocument` lỗi "Còn 1 chỗ chưa điền: {{gia_tri_hop_dong}}"; người soạn tự duyệt → lỗi.
  7. (H7) `ensureContractReminders` lần đầu tạo đúng 1 nhắc cho HĐ dịch vụ sắp hết hạn + 1 cho HĐ lao động sắp hết hạn, mỗi nhắc một `OutboxMessage` `contract_reminder`; gọi lần hai tạo 0.
  8. (H3) HĐ hết `effectiveTo` hôm qua hiện `expired` dù `status = active`.
- [x] **Step 2: Cài đặt** ba file data + route upload.
- [x] **Step 3: `MarkdownView`**: vẽ `MdBlock[]` thành `h2–h4`, `p`, `ul` lồng theo `level`, bảng bằng `SimpleTable` (hàng đầu là tiêu đề); in đậm/nghiêng bằng `strong`/`em`. Test component: không có `dangerouslySetInnerHTML` (kiểm chuỗi nguồn), chuỗi `<script>` trong nội dung hiện như chữ.
- [x] **Step 4: Trang** theo spec Đợt 3 mục 8.2; trang in văn bản dùng CSS in sẵn có (`print-sheet`), không còn `{{`; tab KH; `labor-contract-section`.
- [x] **Step 5: E2E** `tests/e2e/contracts.spec.ts`: kịch bản "Hợp đồng", "Soạn từ mẫu", "Nhắc hạn" của spec Đợt 3 mục 10.2. Tệp `.docx` cho upload dựng trong test bằng `docx-fixture.ts` rồi `setInputFiles({ name, mimeType, buffer })`.
- [x] **Step 6: Gate (3156), commit** `feat(dot-3): hợp đồng`.

#### Đã dựng: chệch khỏi plan

- Xem văn bản là trang riêng `/hop-dong/van-ban/[id]` (có bản in ở `/in`) thay cho sheet.
- Tệp tải lên (Word hoặc scan) duyệt luôn, người duyệt là người tải; chỉ văn bản soạn từ mẫu phải chờ người khác duyệt.
- Thêm `setServiceContractStatus` (đưa vào hiệu lực, chấm dứt). Đưa vào hiệu lực cần văn bản chính đã duyệt.
- HĐ dịch vụ để trống dự án nghĩa là áp cho mọi dự án của khách hàng.
- Bộ dựng `.docx` mẫu cho test chuyển sang `tests/unit/docx-fixture.ts` để e2e dùng chung.
- Nhắc hạn seed tạo 2 thư (1 HĐ dịch vụ, 1 HĐ lao động) thay cho "đúng 1" trong spec vì seed có cả hai loại sắp hết hạn.
- `visual-sweep.spec.ts` và `shell.spec.ts` cập nhật vì các route Đợt 3 không còn là trang "đang xây dựng".

#### Code đầy đủ Task 6

Commit `9d59969` trên nhánh `feat/dot-3`. 26 file mới, 7 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Create** `src/app/(admin)/hop-dong/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import { acknowledgeReminder } from "@/lib/data/contract-reminders";
import { approveTemplate, generateDocument, saveTemplateDraft } from "@/lib/data/contract-templates";
import { approveDocument, saveServiceContract, setServiceContractStatus } from "@/lib/data/contracts";
import type { ActionResult } from "@/lib/data/errors";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function saveServiceContractAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => saveServiceContract(ctx, values))); }
export async function updateServiceContractAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => saveServiceContract(ctx, values, String(id)))); }
export async function setServiceContractStatusAction(id: string, status: "active" | "terminated") {
  return done(await withCtx((ctx) => setServiceContractStatus(ctx, String(id), status === "terminated" ? "terminated" : "active")));
}
export async function approveDocumentAction(id: string) { return done(await withCtx((ctx) => approveDocument(ctx, String(id)))); }
export async function saveTemplateAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => saveTemplateDraft(ctx, values))); }
export async function editTemplateAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => saveTemplateDraft(ctx, values, String(id)))); }
export async function approveTemplateAction(id: string) { return done(await withCtx((ctx) => approveTemplate(ctx, String(id)))); }
export async function generateDocumentAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => generateDocument(ctx, values))); }
export async function acknowledgeReminderAction(id: string) { return done(await withCtx((ctx) => acknowledgeReminder(ctx, String(id)))); }
```

**Create** `src/app/(admin)/hop-dong/contract-actions.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import {
  acknowledgeReminderAction, approveDocumentAction, approveTemplateAction, editTemplateAction, saveServiceContractAction, saveTemplateAction,
  setServiceContractStatusAction, updateServiceContractAction,
} from "./actions";

type Opt = { value: string; label: string };

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, ok: string, after?: () => void) => start(async () => {
    const res = await fn();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(ok);
    if (after) after(); else router.refresh();
  });
  return { pending, run, router };
}

export interface ServiceContractDefaults {
  contractNo: string; title: string; customerId: string; signedDate: string; effectiveFrom: string; effectiveTo: string; valueVnd: string; autoRenew: "co" | "khong"; noticeDays: string;
}

/** Thêm hoặc sửa HĐ dịch vụ. Dự án áp dụng: mọi dự án của khách hàng (chọn từng dự án có ở đợt sau) */
export function ServiceContractDialog({ customers, defaults, id }: { customers: Opt[]; defaults?: ServiceContractDefaults; id?: string }) {
  const router = useRouter();
  const action = async (values: Record<string, unknown>) => {
    const res = id ? await updateServiceContractAction(id, values) : await saveServiceContractAction(values);
    if (res.ok && !id) router.push(`/hop-dong/dich-vu/${res.data.id}`);
    return res;
  };
  return (
    <FormDialog title={id ? "Sửa hợp đồng dịch vụ" : "Thêm hợp đồng dịch vụ"} description="Hợp đồng mới ở trạng thái Nháp. Đưa vào hiệu lực sau khi có văn bản chính đã duyệt." size="sheet"
      trigger={id ? <Button variant="outline"><Pencil aria-hidden className="size-4" />Sửa</Button> : <Button><Plus aria-hidden className="size-4" />Thêm HĐ dịch vụ</Button>}>
      <SchemaForm schemaKey="serviceContract" submitLabel={id ? "Lưu thay đổi" : "Thêm hợp đồng"} successMessage={id ? "Đã lưu hợp đồng" : "Đã thêm hợp đồng nháp"} action={action}
        defaults={{ ...(defaults ?? { contractNo: "", title: "", customerId: customers[0]?.value ?? "", signedDate: "", effectiveFrom: "", effectiveTo: "", valueVnd: "", autoRenew: "khong", noticeDays: "30" }), projectIds: [] }}
        fields={[
          { name: "contractNo", label: "Số hợp đồng", type: "text", required: true, hint: "Ví dụ 06/2026/HĐDV" },
          { name: "customerId", label: "Khách hàng", type: "select", required: true, options: customers },
          { name: "title", label: "Tên hợp đồng", type: "text", required: true, span: 6 },
          { name: "signedDate", label: "Ngày ký", type: "date" },
          { name: "valueVnd", label: "Giá trị (đồng)", type: "number", inputMode: "numeric" },
          { name: "effectiveFrom", label: "Hiệu lực từ", type: "date", required: true },
          { name: "effectiveTo", label: "Hết hạn", type: "date", hint: "Bỏ trống nếu không thời hạn." },
          { name: "noticeDays", label: "Báo trước (ngày)", type: "number", required: true, inputMode: "numeric", hint: "Nhắc hạn trước ngày hết hạn chừng này ngày." },
          { name: "autoRenew", label: "Tự gia hạn", type: "select", required: true, options: [{ value: "khong", label: "Không" }, { value: "co", label: "Có" }] },
        ]} />
    </FormDialog>
  );
}

export function ContractStatusButtons({ id, contractNo, activate, terminate }: { id: string; contractNo: string; activate: boolean; terminate: boolean }) {
  const { pending, run } = useRun();
  return (
    <>
      {activate && <ConfirmDialog title={`Đưa HĐ ${contractNo} vào hiệu lực?`} description="Hợp đồng sẽ hiện ở tab HĐ dịch vụ với trạng thái Hiệu lực và được nhắc hạn." confirmLabel="Đưa vào hiệu lực"
        trigger={<Button disabled={pending}>Đưa vào hiệu lực</Button>} onConfirm={() => run(() => setServiceContractStatusAction(id, "active"), "Hợp đồng đã có hiệu lực")} />}
      {terminate && <ConfirmDialog title={`Chấm dứt HĐ ${contractNo}?`} description="Không hoàn tác được trong bản demo. Hợp đồng không còn được nhắc hạn." confirmLabel="Chấm dứt" destructive
        trigger={<Button variant="outline" disabled={pending}>Chấm dứt</Button>} onConfirm={() => run(() => setServiceContractStatusAction(id, "terminated"), "Đã chấm dứt hợp đồng")} />}
    </>
  );
}

export function ApproveDocumentButton({ id, title }: { id: string; title: string }) {
  const { pending, run } = useRun();
  return (
    <ConfirmDialog title={`Duyệt "${title}"?`} description="Sau khi duyệt, văn bản in được và không sửa được nữa." confirmLabel="Duyệt"
      trigger={<Button disabled={pending}><Check aria-hidden className="size-4" />Duyệt văn bản</Button>} onConfirm={() => run(() => approveDocumentAction(id), "Đã duyệt văn bản")} />
  );
}

export function PrintButton({ label = "In văn bản" }: { label?: string }) {
  return <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden className="size-4" />{label}</Button>;
}

const TEMPLATE_FIELDS_HINT = "Chỗ điền viết {{ten_khoa}}: chữ thường không dấu, số, gạch dưới. Tiêu đề dùng #, danh sách dùng -, in đậm **chữ**.";

export function TemplateDialog({ edit }: { edit?: { id: string; code: string; name: string; body: string; status: "draft" | "legal_approved" | "retired" } }) {
  const router = useRouter();
  const action = async (values: Record<string, unknown>) => {
    const res = edit ? await editTemplateAction(edit.id, values) : await saveTemplateAction(values);
    if (res.ok && res.data.created) router.push(`/hop-dong/mau/${res.data.id}`);
    return res;
  };
  const newVersion = edit && edit.status !== "draft";
  return (
    <FormDialog title={edit ? (newVersion ? `Sửa mẫu ${edit.code} (tạo phiên bản mới)` : `Sửa bản nháp ${edit.code}`) : "Thêm mẫu hợp đồng"} size="sheet"
      description={newVersion ? "Mẫu đã duyệt giữ nguyên. Thay đổi lưu thành phiên bản mới ở trạng thái Nháp, chờ quản trị duyệt." : TEMPLATE_FIELDS_HINT}
      trigger={edit ? <Button variant="outline"><Pencil aria-hidden className="size-4" />{newVersion ? "Sửa thành bản mới" : "Sửa bản nháp"}</Button> : <Button><Plus aria-hidden className="size-4" />Thêm mẫu</Button>}>
      <SchemaForm schemaKey="template" submitLabel={newVersion ? "Lưu phiên bản mới" : "Lưu bản nháp"} successMessage="Đã lưu mẫu" action={action}
        defaults={edit ? { code: edit.code, contractType: "service", name: edit.name, body: edit.body } : { code: "", contractType: "service", name: "", body: "" }}
        fields={[
          ...(edit ? [] : [
            { name: "code", label: "Mã mẫu", type: "text" as const, required: true, hint: "Ví dụ TPL-PLDV" },
            { name: "contractType", label: "Loại hợp đồng", type: "select" as const, required: true, options: [{ value: "service", label: "HĐ dịch vụ" }, { value: "labor", label: "HĐ lao động" }] },
          ]),
          { name: "name", label: "Tên mẫu", type: "text", required: true, span: 6 },
          { name: "body", label: "Nội dung (Markdown)", type: "textarea", required: true, hint: TEMPLATE_FIELDS_HINT },
        ]} />
    </FormDialog>
  );
}

export function ApproveTemplateButton({ id, code, version }: { id: string; code: string; version: number }) {
  const { pending, run } = useRun();
  return (
    <ConfirmDialog title={`Duyệt mẫu ${code} v${version}?`} description="Thay pháp chế trong bản demo. Phiên bản đang dùng của mẫu này chuyển sang Ngừng dùng; văn bản đã soạn giữ nguyên." confirmLabel="Duyệt mẫu"
      trigger={<Button disabled={pending}><Check aria-hidden className="size-4" />Duyệt mẫu</Button>} onConfirm={() => run(() => approveTemplateAction(id), `Đã duyệt mẫu ${code} v${version}`)} />
  );
}

export function AcknowledgeButton({ id }: { id: string }) {
  const { pending, run } = useRun();
  return <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => acknowledgeReminderAction(id), "Đã tắt nhắc hạn")}>Đã xử lý</Button>;
}
```

**Create** `src/app/(admin)/hop-dong/dich-vu/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
import { DocumentList } from "@/components/contract/document-list";
import { UploadDialog } from "@/components/contract/upload-dialog";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { RecordHeader } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { customerOptions, getServiceContract } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { ContractStatusButtons, ServiceContractDialog } from "../../contract-actions";
import { ReminderList } from "../../reminder-list";

export const metadata = { title: "Hợp đồng dịch vụ" };
const link = "font-medium text-accent-foreground hover:underline";

export default async function ServiceContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.service.read");
  const d = guardPage(() => getServiceContract(ctx, decodeURIComponent(id)));
  const c = d.contract;
  const target = { type: "service" as const, id: c.id };
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong?tab=dich-vu" className="text-accent-foreground hover:underline">Hợp đồng</Link><span className="text-muted-foreground"> / {c.contractNo}</span></nav>
      <RecordHeader title={`HĐ ${c.contractNo}`} subtitle={<><Link className={link} href={`/khach-hang/${d.customer.id}`}>{d.customer.name}</Link> · {c.title}</>}
        chips={<><StatusChip {...CONTRACT_PHASE_META[d.phase]} />{c.autoRenew && <span className="text-[13px] text-muted-foreground">Tự gia hạn</span>}</>}
        stats={[
          { id: "gia-tri", label: "Giá trị", value: c.valueVnd !== null ? formatVnd(c.valueVnd) : "Chưa nhập" },
          { id: "hieu-luc", label: "Hiệu lực", value: `${formatDate(c.effectiveFrom)} – ${c.effectiveTo ? formatDate(c.effectiveTo) : "không thời hạn"}` },
        ]}
        actions={d.can.manage ? <>
          <ContractStatusButtons id={c.id} contractNo={c.contractNo} activate={d.can.activate} terminate={d.can.terminate} />
          <ServiceContractDialog id={c.id} customers={customerOptions(ctx)} defaults={{ contractNo: c.contractNo, title: c.title, customerId: c.customerId, signedDate: c.signedDate ?? "", effectiveFrom: c.effectiveFrom,
            effectiveTo: c.effectiveTo ?? "", valueVnd: c.valueVnd === null ? "" : String(c.valueVnd), autoRenew: c.autoRenew ? "co" : "khong", noticeDays: String(c.noticeDays) }} />
        </> : undefined} />
      <SectionCard id="tong-quan" title="Tổng quan">
        <div className="grid gap-6 md:grid-cols-3">
          <div><h3 className="text-group mb-2">Các bên</h3><DefinitionList items={[
            { label: "Bên A", value: d.customer.name }, { label: "Mã số thuế", value: d.customer.taxCode, mono: true }, { label: "Địa chỉ", value: d.customer.address },
            { label: "Bên B", value: d.companyName }, { label: "Chi nhánh phụ trách", value: d.branchName },
          ]} /></div>
          <div><h3 className="text-group mb-2">Thời hạn và báo trước</h3><DefinitionList items={[
            { label: "Ngày ký", value: c.signedDate ? formatDate(c.signedDate) : "Chưa ký" }, { label: "Hiệu lực từ", value: formatDate(c.effectiveFrom) },
            { label: "Hết hạn", value: c.effectiveTo ? formatDate(c.effectiveTo) : "Không thời hạn" }, { label: "Báo trước", value: `${c.noticeDays} ngày` },
            { label: "Tự gia hạn", value: c.autoRenew ? "Có" : "Không" },
          ]} /></div>
          <div><h3 className="text-group mb-2">Giá trị</h3><DefinitionList items={[{ label: "Giá trị hợp đồng", value: c.valueVnd !== null ? formatVnd(c.valueVnd) : "Chưa nhập" }]} /></div>
        </div>
      </SectionCard>
      <SectionCard id="du-an" title="Dự án và mục tiêu áp dụng">
        {d.projects.length === 0 ? <p className="text-sm text-muted-foreground">Chưa gắn dự án.</p> : (
          <ul className="space-y-2 text-sm">{d.projects.map((p) => (
            <li key={p.id}><span className="font-medium">{p.code} · {p.name}</span>
              {p.sites.length > 0 && <span className="block text-muted-foreground">{p.sites.map((s) => `${s.code} – ${s.name}`).join("; ")}</span>}</li>
          ))}</ul>
        )}
      </SectionCard>
      <SectionCard id="van-ban" title="Văn bản và phụ lục" action={d.can.manage ? <div className="flex flex-wrap gap-2">
        <UploadDialog target={target} mode="word" /><UploadDialog target={target} mode="scan" />
        <Button asChild size="sm" variant="outline"><Link href={`/hop-dong/soan?loai=service&hd=${c.id}`}>Soạn từ mẫu</Link></Button>
      </div> : undefined}>
        <DocumentList documents={d.documents} />
      </SectionCard>
      <SectionCard id="nhac-han" title="Nhắc hạn"><ReminderList reminders={d.reminders} remindOn={d.remindOn} /></SectionCard>
      <SectionCard id="hoat-dong" title="Hoạt động"><ActivityTimeline entries={d.activity} users={d.userNames} /></SectionCard>
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/lao-dong/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
import { DocumentList } from "@/components/contract/document-list";
import { UploadDialog } from "@/components/contract/upload-dialog";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { RecordHeader } from "@/components/patterns/record-layout";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getLaborContract, LABOR_TYPE_LABEL } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { formatDate } from "@/lib/domain/format";
import { ReminderList } from "../../reminder-list";

export const metadata = { title: "Hợp đồng lao động" };
const link = "font-medium text-accent-foreground hover:underline";

export default async function LaborContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.labor.read");
  const d = guardPage(() => getLaborContract(ctx, decodeURIComponent(id)));
  const c = d.contract;
  const target = { type: "labor" as const, id: c.id };
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong?tab=lao-dong" className="text-accent-foreground hover:underline">Hợp đồng</Link><span className="text-muted-foreground"> / {c.contractNo}</span></nav>
      <RecordHeader title={`HĐ ${c.contractNo}`} subtitle={<><Link className={link} href={`/nhan-su/${d.employee.id}?tab=hop-dong-luong`}>{d.employee.code} · {d.employee.name}</Link> · {LABOR_TYPE_LABEL[c.laborType]}</>}
        chips={<StatusChip {...CONTRACT_PHASE_META[d.phase]} />}
        stats={[{ id: "hieu-luc", label: "Hiệu lực", value: `${formatDate(c.effectiveFrom)} – ${c.effectiveTo ? formatDate(c.effectiveTo) : "không thời hạn"}` }]} />
      <SectionCard id="tong-quan" title="Tổng quan">
        <DefinitionList items={[
          { label: "Người lao động", value: `${d.employee.code} · ${d.employee.name}` }, { label: "Chức danh", value: d.employee.jobTitle }, { label: "Người sử dụng lao động", value: d.companyName },
          { label: "Loại hợp đồng", value: LABOR_TYPE_LABEL[c.laborType] }, { label: "Ngày ký", value: formatDate(c.signedDate) },
          { label: "Hiệu lực từ", value: formatDate(c.effectiveFrom) }, { label: "Hết hạn", value: c.effectiveTo ? formatDate(c.effectiveTo) : "Không thời hạn" },
          { label: "Báo trước", value: `${c.noticeDays} ngày` },
        ]} />
      </SectionCard>
      <SectionCard id="van-ban" title="Văn bản và phụ lục" action={d.can.manage ? <div className="flex flex-wrap gap-2">
        <UploadDialog target={target} mode="word" /><UploadDialog target={target} mode="scan" />
        <Button asChild size="sm" variant="outline"><Link href={`/hop-dong/soan?loai=labor&hd=${c.id}`}>Soạn từ mẫu</Link></Button>
      </div> : undefined}>
        <DocumentList documents={d.documents} />
      </SectionCard>
      <SectionCard id="nhac-han" title="Nhắc hạn"><ReminderList reminders={d.reminders} remindOn={d.remindOn} /></SectionCard>
      <SectionCard id="hoat-dong" title="Hoạt động"><ActivityTimeline entries={d.activity} users={d.userNames} /></SectionCard>
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/mau/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { CONTRACT_TYPE_LABEL, TEMPLATE_STATUS_META } from "@/components/contract/contract-status";
import { MarkdownView } from "@/components/contract/markdown-view";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getTemplate, placeholderLabel } from "@/lib/data/contract-templates";
import { guardPage } from "@/lib/data/page-guard";
import { formatDateTime } from "@/lib/domain/format";
import { ApproveTemplateButton, TemplateDialog } from "../../contract-actions";

export const metadata = { title: "Mẫu hợp đồng" };
const link = "font-medium text-accent-foreground hover:underline";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.read");
  const d = guardPage(() => getTemplate(ctx, decodeURIComponent(id)));
  const t = d.template;
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong?tab=mau" className="text-accent-foreground hover:underline">Mẫu hợp đồng</Link><span className="text-muted-foreground"> / {t.code} v{t.version}</span></nav>
      <PageHeader title={`${t.name} · v${t.version}`} description={`${t.code} · ${CONTRACT_TYPE_LABEL[t.contractType]}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <StatusChip {...TEMPLATE_STATUS_META[t.status]} />
          {d.can.compose && <Button asChild variant="outline"><Link href={`/hop-dong/soan?mau=${t.id}`}>Soạn từ mẫu này</Link></Button>}
          {d.can.edit && t.status !== "retired" && !d.draftOfCode && <TemplateDialog edit={{ id: t.id, code: t.code, name: t.name, body: t.body, status: t.status }} />}
          {d.can.approve && <ApproveTemplateButton id={t.id} code={t.code} version={t.version} />}
        </div>} />
      {d.can.edit && d.draftOfCode && t.status !== "draft" && (
        <p className="text-sm text-muted-foreground">Mẫu này đang có <Link className={link} href={`/hop-dong/mau/${d.draftOfCode}`}>bản nháp chờ duyệt</Link>. Sửa ở bản nháp đó.</p>
      )}
      <SectionCard id="cho-dien" title={`Chỗ điền (${t.placeholders.length})`}>
        <ul className="flex flex-wrap gap-2 text-sm">{t.placeholders.map((k) => <li key={k} className="rounded-md border px-2 py-1"><span className="font-mono text-xs">{`{{${k}}}`}</span> · {placeholderLabel(k)}</li>)}</ul>
      </SectionCard>
      <SectionCard id="noi-dung" title="Nội dung mẫu"><MarkdownView markdown={t.body} className="mx-auto max-w-3xl" /></SectionCard>
      <SectionCard id="phien-ban" title="Các phiên bản">
        <SimpleTable caption="Các phiên bản" columns={["Phiên bản", "Trạng thái", "Người tạo", "Ngày duyệt", "Đã dùng"]} empty="Chưa có."
          rows={d.versions.map((v) => ({ key: v.id, cells: [
            v.id === t.id ? `v${v.version} (đang xem)` : <Link key="v" className={link} href={`/hop-dong/mau/${v.id}`}>v{v.version}</Link>,
            <StatusChip key="s" {...TEMPLATE_STATUS_META[v.status]} />, `${v.createdByName} · ${formatDateTime(v.createdAt)}`, v.approvedAt ? formatDateTime(v.approvedAt) : "—", String(v.usedCount),
          ] }))} />
      </SectionCard>
      <SectionCard id="hoat-dong" title="Hoạt động"><ActivityTimeline entries={d.activity} users={d.userNames} /></SectionCard>
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/page.tsx`:

```tsx
import Link from "next/link";
import { Search } from "lucide-react";
import { CONTRACT_PHASE_META, CONTRACT_TYPE_LABEL, TEMPLATE_STATUS_META } from "@/components/contract/contract-status";
import { LinkTabs } from "@/components/patterns/link-tabs";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCtx } from "@/lib/data/context";
import { ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
import { listTemplates } from "@/lib/data/contract-templates";
import { customerOptions, listContracts, type ContractRow, type ContractTab } from "@/lib/data/contracts";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { AcknowledgeButton, ServiceContractDialog, TemplateDialog } from "./contract-actions";

export const metadata = { title: "Hợp đồng" };

type Tab = ContractTab | "mau";
const link = "font-medium text-accent-foreground hover:underline";

function ContractTable({ rows, showType, q }: { rows: ContractRow[]; showType: boolean; q: string }) {
  return (
    <SimpleTable caption="Danh sách hợp đồng" empty={q ? `Không có hợp đồng nào khớp "${q}".` : "Chưa có hợp đồng."}
      columns={[...(showType ? ["Loại"] : []), "Số HĐ", "Bên kia", "Hiệu lực", "Giá trị", "Trạng thái"]}
      rows={rows.map((r) => ({ key: `${r.type}-${r.id}`, cells: [
        ...(showType ? [CONTRACT_TYPE_LABEL[r.type]] : []),
        <span key="n" className="grid gap-0.5">
          <Link className={`${link} font-mono`} href={r.href}>{r.contractNo}</Link>
          <span className="text-[13px] text-muted-foreground">{r.title}</span>
          {r.match && <span data-testid="dong-khop" className="text-[13px] text-muted-foreground">Trong nội dung: “{r.match}”</span>}
        </span>,
        r.partyName,
        <span key="h" className="whitespace-nowrap tabular-nums">{formatDate(r.effectiveFrom)} – {r.effectiveTo ? formatDate(r.effectiveTo) : "không thời hạn"}</span>,
        <span key="v" className="tabular-nums">{r.valueVnd !== null ? formatVnd(r.valueVnd) : "—"}</span>,
        <span key="s" className="grid gap-0.5"><StatusChip {...CONTRACT_PHASE_META[r.phase]} />{r.phase === "expiring" && r.remindOn && <span className="text-[13px] text-muted-foreground">Nhắc từ {formatDate(r.remindOn)}</span>}</span>,
      ] }))} />
  );
}

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("contract.read");
  ensureContractReminders(ctx);
  const canService = can(ctx.user, "contract.service.read"), canLabor = can(ctx.user, "contract.labor.read");
  const allowed: Tab[] = [...(canService ? ["dich-vu" as const] : []), ...(canLabor ? ["lao-dong" as const] : []), "sap-het-han", "mau"];
  const tab: Tab = allowed.includes(sp.tab as Tab) ? (sp.tab as Tab) : allowed[0]!;
  const q = (sp.q ?? "").slice(0, 100);
  const reminders = myReminders(ctx);
  const qs = (t: Tab) => `/hop-dong?tab=${t}${q && t !== "mau" ? `&q=${encodeURIComponent(q)}` : ""}`;
  const labels: Record<Tab, string> = { "dich-vu": "HĐ dịch vụ", "lao-dong": "HĐ lao động", "sap-het-han": "Sắp hết hạn", mau: "Mẫu" };
  const expiringCount = listContracts(ctx, { tab: "sap-het-han" }).length;
  const actions = (
    <div className="flex flex-wrap gap-2">
      {(can(ctx.user, "contract.service.manage") || can(ctx.user, "contract.labor.manage")) && <Button asChild variant={tab === "dich-vu" ? "outline" : "default"}><Link href="/hop-dong/soan">Soạn từ mẫu</Link></Button>}
      {tab === "dich-vu" && can(ctx.user, "contract.service.manage") && <ServiceContractDialog customers={customerOptions(ctx)} />}
      {tab === "mau" && can(ctx.user, "contract.template.manage") && <TemplateDialog />}
    </div>
  );
  return (
    <>
      <PageHeader title="Hợp đồng" description="Kho hợp đồng dịch vụ và lao động: văn bản, phụ lục, nhắc hạn. Tìm được trong nội dung văn bản, không cần gõ dấu." actions={actions} />
      {reminders.length > 0 && (
        <SectionCard title={`Nhắc hạn cho bạn (${reminders.length})`} description="Gia hạn hoặc chấm dứt rồi bấm Đã xử lý để tắt nhắc.">
          <ul className="divide-y text-sm" data-testid="nhac-han">
            {reminders.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="min-w-0 flex-1"><Link className={`${link} font-mono`} href={r.href}>{r.contractNo}</Link> · {r.partyName}
                  <span className="block text-[13px] text-muted-foreground">{CONTRACT_TYPE_LABEL[r.contractType]} · hết hạn {r.effectiveTo ? formatDate(r.effectiveTo) : "—"}</span></span>
                <AcknowledgeButton id={r.id} />
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      <LinkTabs label="Nhóm hợp đồng" tabs={allowed.map((t) => ({ href: qs(t), label: labels[t], active: t === tab, count: t === "sap-het-han" ? expiringCount : undefined }))} />
      {tab === "mau" ? <TemplateTable ctx={ctx} /> : (
        <div className="space-y-3">
          <form role="search" action="/hop-dong" className="flex max-w-xl gap-2">
            <input type="hidden" name="tab" value={tab} />
            <label htmlFor="tim-hop-dong" className="sr-only">Tìm hợp đồng</label>
            <Input id="tim-hop-dong" name="q" defaultValue={q} placeholder="Số HĐ, tên bên kia hoặc chữ trong văn bản" maxLength={100} />
            <Button type="submit" variant="outline"><Search aria-hidden className="size-4" />Tìm</Button>
          </form>
          <ContractTable rows={listContracts(ctx, { tab, q })} showType={tab === "sap-het-han"} q={q} />
        </div>
      )}
    </>
  );
}

function TemplateTable({ ctx }: { ctx: Awaited<ReturnType<typeof getCtx>> }) {
  const rows = listTemplates(ctx);
  return (
    <SimpleTable caption="Mẫu hợp đồng" columns={["Mẫu", "Loại", "Phiên bản", "Trạng thái", "Chỗ điền", "Đã dùng"]} empty="Chưa có mẫu."
      rows={rows.map((t) => ({ key: t.id, cells: [
        <span key="n" className="grid"><Link className={link} href={`/hop-dong/mau/${t.id}`}>{t.name}</Link><span className="font-mono text-[13px] text-muted-foreground">{t.code}</span></span>,
        CONTRACT_TYPE_LABEL[t.contractType], `v${t.version}`, <StatusChip key="s" {...TEMPLATE_STATUS_META[t.status]} />, String(t.placeholderCount), String(t.usedCount),
      ] }))} />
  );
}
```

**Create** `src/app/(admin)/hop-dong/reminder-list.tsx`:

```tsx
import { SimpleTable } from "@/components/patterns/simple-table";
import { formatDate, formatDateTime } from "@/lib/domain/format";
import type { ReminderRow } from "@/lib/data/contracts";
import { AcknowledgeButton } from "./contract-actions";

/** Nhắc hạn đã gửi của một hợp đồng (H7) */
export function ReminderList({ reminders, remindOn }: { reminders: ReminderRow[]; remindOn: string | null }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">{remindOn ? `Ngày nhắc: ${formatDate(remindOn)}. Thư nhắc ghi vào hộp thư đi khi mở trang Hợp đồng hoặc Tổng quan từ ngày đó.` : "Hợp đồng không thời hạn nên không có nhắc hạn."}</p>
      <SimpleTable caption="Nhắc hạn" columns={["Ngày nhắc", "Người nhận", "Đã gửi thư", "Xử lý"]} empty="Chưa có nhắc nào."
        rows={reminders.map((r) => ({ key: r.id, cells: [
          formatDate(r.remindOn), r.recipientName, r.sentAt ? formatDateTime(r.sentAt) : "—",
          r.acknowledgedAt ? `Đã xử lý ${formatDateTime(r.acknowledgedAt)}` : r.mine ? <AcknowledgeButton key="a" id={r.id} /> : "Chưa xử lý",
        ] }))} />
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/soan/compose-wizard.tsx`:

```tsx
"use client";
import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Lock } from "lucide-react";
import { toast } from "sonner";
import { MarkdownView } from "@/components/contract/markdown-view";
import { Field } from "@/components/patterns/field";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fillTemplate } from "@/lib/domain/contract";
import type { PrefillValue } from "@/lib/data/contract-templates";
import { generateDocumentAction } from "../actions";

export interface ComposeProps {
  templateId: string; templateLabel: string; contractType: "service" | "labor"; contractId: string; contractLabel: string; body: string; fields: PrefillValue[];
}

const MULTILINE = new Set(["danh_sach_muc_tieu"]);

/** H5 bước 2–3: điền chỗ trống (khóa hệ thống chỉ đọc) → xem lại bản điền → lưu nháp. Duyệt ở trang văn bản */
export function ComposeWizard(p: ComposeProps) {
  const id = useId();
  const router = useRouter();
  const [step, setStep] = useState<2 | 3>(2);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(p.fields.map((f) => [f.key, f.value])));
  const [pending, start] = useTransition();
  const filled = fillTemplate(p.body, values);
  const locked = p.fields.filter((f) => f.locked), open = p.fields.filter((f) => !f.locked);

  const save = () => start(async () => {
    const res = await generateDocumentAction({ templateId: p.templateId, contractType: p.contractType, contractId: p.contractId, values });
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(res.data.missing.length ? `Đã lưu nháp. Còn ${res.data.missing.length} chỗ trống, điền đủ mới duyệt được.` : "Đã lưu nháp. Nhờ người khác duyệt văn bản.");
    router.push(`/hop-dong/van-ban/${res.data.id}`);
  });

  return (
    <div className="space-y-4">
      <ol aria-label="Các bước" className="flex flex-wrap gap-4 text-sm">
        <li className="text-muted-foreground">1. Chọn mẫu và hợp đồng ✓</li>
        <li aria-current={step === 2 ? "step" : undefined} className={step === 2 ? "font-semibold" : "text-muted-foreground"}>2. Điền thông tin</li>
        <li aria-current={step === 3 ? "step" : undefined} className={step === 3 ? "font-semibold" : "text-muted-foreground"}>3. Xem lại và lưu nháp</li>
      </ol>
      <p className="text-sm text-muted-foreground">{p.templateLabel} · {p.contractLabel}</p>
      {step === 2 ? (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setStep(3); }}>
          {open.length > 0 && (
            <SectionCard title="Cần điền" description="Bỏ trống thì vẫn lưu nháp được, nhưng chưa duyệt được.">
              <div className="grid gap-4 sm:grid-cols-2">
                {open.map((f) => (
                  <Field key={f.key} label={f.label} htmlFor={`${id}-${f.key}`} hint={`Chỗ điền {{${f.key}}}`} className={MULTILINE.has(f.key) ? "sm:col-span-2" : undefined}>
                    {MULTILINE.has(f.key)
                      ? <Textarea id={`${id}-${f.key}`} value={values[f.key] ?? ""} maxLength={2000} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                      : <Input id={`${id}-${f.key}`} value={values[f.key] ?? ""} maxLength={2000} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />}
                  </Field>
                ))}
              </div>
            </SectionCard>
          )}
          {locked.length > 0 && (
            <SectionCard title="Lấy từ hệ thống" description="Chỉ đọc. Sửa ở hồ sơ khách hàng, hợp đồng hoặc nhân viên nếu sai.">
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {locked.map((f) => (
                  <div key={f.key} data-testid={`khoa-${f.key}`}>
                    <dt className="flex items-center gap-1 text-[13px] text-muted-foreground"><Lock aria-hidden className="size-3" />{f.label}</dt>
                    <dd className="whitespace-pre-line">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </SectionCard>
          )}
          <Button type="submit">Xem lại</Button>
        </form>
      ) : (
        <div className="space-y-4">
          {filled.missing.length > 0 && (
            <p role="status" className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              Còn {filled.missing.length} chỗ trống: {filled.missing.map((k) => `{{${k}}}`).join(", ")}. Lưu nháp được nhưng chưa duyệt được.
            </p>
          )}
          <SectionCard title="Bản xem trước"><MarkdownView markdown={filled.text} className="mx-auto max-w-3xl" /></SectionCard>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setStep(2)} disabled={pending}>Quay lại sửa</Button>
            <Button onClick={save} disabled={pending}>{pending ? "Đang lưu…" : "Lưu nháp"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/soan/page.tsx`:

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/patterns/page-header";
import { selectClass } from "@/components/patterns/schema-form";
import { SectionCard } from "@/components/patterns/section-card";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { composeTemplates, prefillValues, templateBody } from "@/lib/data/contract-templates";
import { contractOptions } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { can } from "@/lib/domain/permissions";
import { ComposeWizard } from "./compose-wizard";

export const metadata = { title: "Soạn hợp đồng từ mẫu" };

export default async function ComposePage({ searchParams }: { searchParams: Promise<{ mau?: string; hd?: string; loai?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("contract.read");
  if (!can(ctx.user, "contract.service.manage") && !can(ctx.user, "contract.labor.manage")) redirect("/khong-co-quyen");
  const templates = composeTemplates(ctx);
  const service = contractOptions(ctx, "service"), labor = contractOptions(ctx, "labor");
  const tpl = templates.find((t) => t.value === sp.mau);
  const type = tpl?.contractType ?? (sp.loai === "labor" ? "labor" : sp.loai === "service" ? "service" : undefined);
  const contracts = type === "labor" ? labor : type === "service" ? service : [];
  const contract = contracts.find((c) => c.value === sp.hd);
  const mismatch = Boolean(sp.mau && sp.hd && tpl && !contract && (tpl.contractType === "service" ? labor : service).some((c) => c.value === sp.hd));
  const ready = tpl && contract;
  const groups = [{ label: "HĐ dịch vụ", type: "service" as const, items: service }, { label: "HĐ lao động", type: "labor" as const, items: labor }].filter((g) => g.items.length > 0);
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm"><Link href="/hop-dong" className="text-accent-foreground hover:underline">Hợp đồng</Link><span className="text-muted-foreground"> / Soạn từ mẫu</span></nav>
      <PageHeader title="Soạn từ mẫu" description="Chỉ dùng mẫu pháp chế đã duyệt. Thông tin có trong hệ thống tự điền và không sửa ở đây. Lưu nháp rồi nhờ người khác duyệt." />
      {ready ? (
        <ComposeWizard templateId={tpl.value} templateLabel={tpl.label} contractType={tpl.contractType} contractId={contract.value} contractLabel={contract.label}
          body={guardPage(() => templateBody(ctx, tpl.value))} fields={guardPage(() => prefillValues(ctx, tpl.value, { type: tpl.contractType, id: contract.value }))} />
      ) : (
        <SectionCard title="1. Chọn mẫu và hợp đồng">
          {templates.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có mẫu đã duyệt cho loại hợp đồng bạn được soạn.</p> : (
            <form action="/hop-dong/soan" className="grid max-w-xl gap-4">
              {mismatch && <p role="alert" className="text-sm text-destructive">Mẫu và hợp đồng phải cùng loại. Chọn lại.</p>}
              <div className="grid gap-1.5">
                <label htmlFor="chon-mau" className="text-sm font-medium">Mẫu</label>
                <select id="chon-mau" name="mau" className={selectClass} defaultValue={sp.mau ?? templates.find((t) => t.contractType === type)?.value ?? ""} required>
                  {templates.map((t) => <option key={t.value} value={t.value}>{t.contractType === "service" ? "HĐ dịch vụ" : "HĐ lao động"} · {t.label}</option>)}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="chon-hd" className="text-sm font-medium">Hợp đồng</label>
                <select id="chon-hd" name="hd" className={selectClass} defaultValue={sp.hd ?? ""} required>
                  <option value="">Chọn hợp đồng</option>
                  {groups.map((g) => <optgroup key={g.type} label={g.label}>{g.items.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</optgroup>)}
                </select>
                <p className="text-[13px] text-muted-foreground">Chưa có hợp đồng? Thêm HĐ dịch vụ ở trang Hợp đồng trước.</p>
              </div>
              <div><Button type="submit">Tiếp tục</Button></div>
            </form>
          )}
        </SectionCard>
      )}
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/van-ban/[id]/in/page.tsx`:

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownView } from "@/components/contract/markdown-view";
import { getCtx } from "@/lib/data/context";
import { getDocument } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { PrintButton } from "../../../contract-actions";

export const metadata = { title: "In văn bản hợp đồng" };

/** Bản in: chỉ khi văn bản có nội dung và không còn chỗ trống {{...}} */
export default async function PrintDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.read");
  const d = guardPage(() => getDocument(ctx, decodeURIComponent(id)));
  if (!d.can.print || d.doc.contentMarkdown === null) notFound();
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Link href={`/hop-dong/van-ban/${d.doc.id}`} className="text-sm text-accent-foreground hover:underline">Quay lại văn bản</Link>
        <PrintButton />
      </div>
      {d.doc.status !== "approved" && <p className="no-print text-sm text-muted-foreground">Văn bản chưa duyệt. Bản in chỉ để xem trước.</p>}
      <article className="mx-auto max-w-3xl bg-card p-8 print:p-0" aria-label={`${d.doc.title} ${d.contract.contractNo}`}>
        <MarkdownView markdown={d.doc.contentMarkdown} />
      </article>
    </div>
  );
}
```

**Create** `src/app/(admin)/hop-dong/van-ban/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { CONTRACT_TYPE_LABEL, DOC_KIND_LABEL, DOC_SOURCE_LABEL, DOC_STATUS_META, fileSize } from "@/components/contract/contract-status";
import { MarkdownView } from "@/components/contract/markdown-view";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PageHeader } from "@/components/patterns/page-header";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { Button } from "@/components/ui/button";
import { getCtx } from "@/lib/data/context";
import { getDocument } from "@/lib/data/contracts";
import { guardPage } from "@/lib/data/page-guard";
import { formatDateTime } from "@/lib/domain/format";
import { ApproveDocumentButton } from "../../contract-actions";

export const metadata = { title: "Văn bản hợp đồng" };

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("contract.read");
  const d = guardPage(() => getDocument(ctx, decodeURIComponent(id)));
  const doc = d.doc;
  return (
    <div className="space-y-6">
      <nav aria-label="Đường dẫn" className="text-sm">
        <Link href="/hop-dong" className="text-accent-foreground hover:underline">Hợp đồng</Link><span className="text-muted-foreground"> / </span>
        <Link href={d.contract.href} className="text-accent-foreground hover:underline">{d.contract.contractNo}</Link><span className="text-muted-foreground"> / {doc.title} v{doc.version}</span>
      </nav>
      <PageHeader title={`${doc.title} · v${doc.version}`} description={`${CONTRACT_TYPE_LABEL[d.contract.type]} ${d.contract.contractNo} · ${d.contract.partyName}`}
        actions={<div className="flex flex-wrap items-center gap-2">
          <StatusChip {...DOC_STATUS_META[doc.status]} />
          {d.can.print && <Button asChild variant="outline"><Link href={`/hop-dong/van-ban/${doc.id}/in`}>Bản in</Link></Button>}
          {d.can.approve && !d.can.approveBlock && <ApproveDocumentButton id={doc.id} title={doc.title} />}
        </div>} />
      {d.can.approve && d.can.approveBlock && (
        <p role="status" data-testid="chan-duyet" className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{d.can.approveBlock}
        </p>
      )}
      {doc.warnings.length > 0 && (
        <ul aria-label="Cảnh báo chuyển đổi" className="space-y-1 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-fg">
          {doc.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}
      <SectionCard id="noi-dung" title="Nội dung">
        {doc.contentMarkdown !== null
          ? <MarkdownView markdown={doc.contentMarkdown} className="mx-auto max-w-3xl" />
          : <p className="text-sm text-muted-foreground">Bản scan không có nội dung chữ. Xem tệp gốc ở hồ sơ giấy hoặc nơi lưu của công ty.</p>}
      </SectionCard>
      <SectionCard id="thong-tin" title="Thông tin văn bản">
        <DefinitionList items={[
          { label: "Loại", value: DOC_KIND_LABEL[doc.kind] }, { label: "Nguồn", value: DOC_SOURCE_LABEL[doc.source] },
          ...(d.templateName ? [{ label: "Mẫu", value: d.templateName }] : []),
          { label: "Người tạo", value: `${d.createdByName} · ${formatDateTime(doc.createdAt)}` },
          { label: "Người duyệt", value: d.approvedByName && doc.approvedAt ? `${d.approvedByName} · ${formatDateTime(doc.approvedAt)}` : "Chưa duyệt" },
          { label: "Tệp gốc", value: doc.file ? `${doc.file.name} (${fileSize(doc.file.sizeBytes)})` : "Không có (văn bản soạn trong hệ thống)" },
          ...(doc.file ? [{ label: "Mã kiểm tra SHA-256", value: doc.file.sha256, mono: true }] : []),
        ]} />
        {doc.file && <p className="mt-3 text-[13px] text-muted-foreground">Bản demo không lưu tệp gốc, chỉ lưu tên, cỡ và mã kiểm tra.</p>}
      </SectionCard>
      <SectionCard id="hoat-dong" title="Hoạt động"><ActivityTimeline entries={d.activity} users={d.userNames} /></SectionCard>
    </div>
  );
}
```

**Modify** `src/app/(admin)/khach-hang/[id]/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/khach-hang/[id]/page.tsx
+++ b/apps/web/src/app/(admin)/khach-hang/[id]/page.tsx
@@ -12,7 +12,9 @@ import { getCtx } from "@/lib/data/context";
 import { branchOptions, getCustomer } from "@/lib/data/customers";
 import { guardPage } from "@/lib/data/page-guard";
 import { freeSiteOptions } from "@/lib/data/projects";
-import { formatDate } from "@/lib/domain/format";
+import { formatDate, formatVnd } from "@/lib/domain/format";
+import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
+import { contractsOfCustomer } from "@/lib/data/contracts";
 import { toVnDate } from "@/lib/domain/time";
 import { addContactAction, createSiteAction, updateCustomerLegalAction } from "../actions";
 import { ContactFlag } from "../contact-flag";
@@ -77,7 +79,19 @@ export default async function CustomerPage({ params }: { params: Promise<{ id: s
       <SimpleTable caption="Mục tiêu của khách hàng" columns={["Mã", "Mục tiêu", "Địa chỉ"]} empty="Chưa có mục tiêu." rows={d.sites.map((s) => ({ key: s.id, cells: [<span key="m" className="font-mono text-xs">{s.code}</span>, <Link key="t" className={link} href={`/muc-tieu/${s.id}`}>{s.name}</Link>, s.address] }))} />
     </SectionCard>
   );
-  const contracts = <EmptyState title="Hợp đồng dịch vụ sắp triển khai" description="Thời hạn từng dịch vụ hiện xem ở tab Dự án." />;
+  const contractRows = contractsOfCustomer(ctx, c.id);
+  const contracts = contractRows === null
+    ? <EmptyState title="Bạn chưa có quyền xem hợp đồng dịch vụ" description="Thời hạn từng dịch vụ xem ở tab Dự án." />
+    : (
+      <SectionCard title="Hợp đồng dịch vụ" action={<Link className={link} href={`/hop-dong?tab=dich-vu&q=${encodeURIComponent(c.name)}`}>Mở kho hợp đồng</Link>}>
+        <SimpleTable caption="Hợp đồng dịch vụ" columns={["Số HĐ", "Tên", "Hiệu lực", "Giá trị", "Trạng thái"]} empty="Khách hàng chưa có hợp đồng dịch vụ."
+          rows={contractRows.map((r) => ({ key: r.id, cells: [
+            <Link key="n" className={`${link} font-mono`} href={r.href}>{r.contractNo}</Link>, r.title,
+            `${formatDate(r.effectiveFrom)} – ${r.effectiveTo ? formatDate(r.effectiveTo) : "không thời hạn"}`, r.valueVnd !== null ? formatVnd(r.valueVnd) : "—",
+            <StatusChip key="s" {...CONTRACT_PHASE_META[r.phase]} />,
+          ] }))} />
+      </SectionCard>
+    );
   const surveys = (
     <SectionCard id="khao-sat" title="Khảo sát và phản hồi">
       <SimpleTable caption="Khảo sát của khách hàng" columns={["Kỳ", "Dự án", "Người nhận", "Gửi ngày", "Kết quả", "Ý kiến chung"]} empty="Chưa gửi khảo sát nào." rows={(d.surveys ?? []).map((s) => ({ key: s.invitationId, cells: [
```

**Modify** `src/app/(admin)/nhan-su/[id]/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/[id]/page.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/[id]/page.tsx
@@ -11,6 +11,8 @@ import { toVnDate } from "@/lib/domain/time";
 import { EmployeeHeader } from "./employee-header";
 import { PayRateSection } from "@/components/employee/pay-rate-section";
 import { ratesForEmployee } from "@/lib/data/payroll-config";
+import { LaborContractSection } from "@/components/employee/labor-contract-section";
+import { laborContractsOf } from "@/lib/data/contracts";
 import { ComplianceTab, ConductTab, ContractTab, PersonalTab, TrainingTab, WorkTab } from "./tabs";
 
 export const metadata: Metadata = { title: "Hồ sơ nhân viên" };
@@ -25,12 +27,13 @@ export default async function EmployeeDetailPage({ params, searchParams }: { par
   const shifts = can(ctx.user, "attendance.read") ? recentShiftsOf(ctx, d.employee.id) : null;
   const shiftSection = <ShiftSection employeeId={d.employee.id} data={shifts} period={toVnDate(ctx.now).slice(0, 7)} />;
   const payRateSection = d.can.sensitive ? <PayRateSection data={can(ctx.user, "payroll.read") ? ratesForEmployee(ctx, d.employee.id) : null} /> : null;
+  const laborSection = d.can.sensitive ? <LaborContractSection data={laborContractsOf(ctx, d.employee.id)} /> : null;
   const tabs = [
     { value: "cong-tac", label: "Công tác", content: <WorkTab d={d} branches={branches} shiftSection={shiftSection} /> },
     { value: "ca-nhan", label: "Cá nhân", content: <PersonalTab d={d} /> },
     { value: "dao-tao", label: "Đào tạo & chứng chỉ", content: <TrainingTab d={d} /> },
     { value: "khen-thuong-ky-luat", label: "Khen thưởng & kỷ luật", content: <ConductTab d={d} sites={sites} /> },
-    ...(d.can.sensitive ? [{ value: "hop-dong-luong", label: "Hợp đồng & lương", content: <ContractTab d={d} payRateSection={payRateSection} /> }] : []),
+    ...(d.can.sensitive ? [{ value: "hop-dong-luong", label: "Hợp đồng & lương", content: <ContractTab d={d} laborSection={laborSection} payRateSection={payRateSection} /> }] : []),
     { value: "ho-so-tuan-thu", label: "Hồ sơ & tuân thủ", content: <ComplianceTab d={d} /> },
   ];
   return <RecordLayout header={<EmployeeHeader d={d} />} tabs={tabs} activity={d.activity} users={d.userNames} />;
```

**Modify** `src/app/(admin)/nhan-su/[id]/tabs.tsx`:

```diff
--- a/apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx
+++ b/apps/web/src/app/(admin)/nhan-su/[id]/tabs.tsx
@@ -160,17 +160,11 @@ export function ConductTab({ d, sites }: { d: EmployeeDetail; sites: { value: st
   );
 }
 
-const LABOR_TYPE = { indefinite: "Không xác định thời hạn", definite: "Xác định thời hạn", probation: "Thử việc" } as const;
-const CONTRACT_STATUS = { active: "Hiệu lực", expired: "Hết hạn", terminated: "Đã chấm dứt" } as const;
 
-export function ContractTab({ d, payRateSection }: { d: EmployeeDetail; payRateSection?: React.ReactNode }) {
-  const contracts = d.contracts ?? [];
+export function ContractTab({ d, laborSection, payRateSection }: { d: EmployeeDetail; laborSection?: React.ReactNode; payRateSection?: React.ReactNode }) {
   return (
     <>
-      <SectionCard id="hdld" title="Hợp đồng lao động">
-        <SimpleTable caption="Hợp đồng lao động" columns={["Số HĐ", "Loại", "Ngày ký", "Từ", "Đến", "Trạng thái"]} empty="Chưa có hợp đồng."
-          rows={contracts.map((c) => ({ key: c.id, cells: [<span key="n" className="font-mono">{c.contractNo}</span>, LABOR_TYPE[c.laborType], formatDate(c.signedDate), formatDate(c.effectiveFrom), c.effectiveTo ? formatDate(c.effectiveTo) : "—", c.status === "active" ? current : CONTRACT_STATUS[c.status]] }))} />
-      </SectionCard>
+      {laborSection}
       {payRateSection}
       <SectionCard id="bao-hiem" title="Bảo hiểm">
         <DefinitionList items={[
```

**Modify** `src/app/(admin)/tong-quan/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/tong-quan/page.tsx
+++ b/apps/web/src/app/(admin)/tong-quan/page.tsx
@@ -5,6 +5,11 @@ import { PanelBoundary } from "@/components/patterns/panel-boundary";
 import { getCtx } from "@/lib/data/context";
 import { DASHBOARD_RANGES, DEFAULT_DASHBOARD_RANGE } from "@/lib/domain/dashboard-range";
 import { can } from "@/lib/domain/permissions";
+import Link from "next/link";
+import { CONTRACT_TYPE_LABEL } from "@/components/contract/contract-status";
+import { SectionCard } from "@/components/patterns/section-card";
+import { ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
+import { formatDate } from "@/lib/domain/format";
 import { CertsPanel, CompliancePanel, ExceptionsPanel, KpiPanel, PanelSkeleton } from "./panels";
 
 export const metadata = { title: "Tổng quan" };
@@ -15,9 +20,19 @@ export default async function DashboardPage({ searchParams }: { searchParams: Pr
   const ctx = await getCtx("dashboard.read");
   const { khoang } = loadParams(await searchParams);
   const patrol = can(ctx.user, "patrol.read");
+  if (can(ctx.user, "contract.read")) ensureContractReminders(ctx);
+  const reminders = myReminders(ctx);
   return (
     <>
       <PageHeader title="Tổng quan" description="Tình hình vận hành theo phạm vi đang chọn." />
+      {reminders.length > 0 && (
+        <SectionCard title={`Hợp đồng sắp hết hạn cần bạn xử lý (${reminders.length})`}>
+          <ul className="divide-y text-sm">{reminders.map((r) => (
+            <li key={r.id} className="py-2"><Link className="font-mono font-medium text-accent-foreground hover:underline" href={r.href}>{r.contractNo}</Link> · {r.partyName}
+              <span className="block text-[13px] text-muted-foreground">{CONTRACT_TYPE_LABEL[r.contractType]} · hết hạn {r.effectiveTo ? formatDate(r.effectiveTo) : "—"}</span></li>
+          ))}</ul>
+        </SectionCard>
+      )}
       <PanelBoundary title="Chỉ số chính">
         <Suspense fallback={<PanelSkeleton label="chỉ số chính" className="h-28" />}><KpiPanel ctx={ctx} /></Suspense>
       </PanelBoundary>
```

**Create** `src/app/api/hop-dong/tai-len/route.ts`:

```ts
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { contractHref, SCAN_MAX_BYTES, uploadScan, uploadWord, type ContractTarget } from "@/lib/data/contracts";
import { ForbiddenError, NotFoundError, type ActionResult } from "@/lib/data/errors";
import { getCurrentUser } from "@/lib/data/session";
import { can } from "@/lib/domain/permissions";
import { getDb, getNow } from "@/lib/mock/store";

export const dynamic = "force-dynamic";

const json = (body: ActionResult<unknown>, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => json({ ok: false, error }, status);

/**
 * POST /api/hop-dong/tai-len (multipart/form-data): type=service|labor, id, mode=word|scan, title, kind=main|annex, file.
 * Route handler thay server action vì tệp tới 10 MB. Tệp không được lưu, chỉ đọc nội dung (Word) và tính SHA-256.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail(401, "Chưa đăng nhập");
  if (!can(user, "contract.service.manage") && !can(user, "contract.labor.manage")) return fail(403, "Không có quyền");
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "Yêu cầu không hợp lệ");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > SCAN_MAX_BYTES + 64 * 1024) return fail(413, "Tệp quá lớn. Word tối đa 5 MB, bản scan tối đa 10 MB.");
  let form: FormData;
  try { form = await req.formData(); } catch { return fail(400, "Không đọc được dữ liệu gửi lên."); }
  const type = form.get("type"), id = form.get("id"), mode = form.get("mode"), file = form.get("file");
  if ((type !== "service" && type !== "labor") || typeof id !== "string" || (mode !== "word" && mode !== "scan")) return fail(400, "Thiếu thông tin hợp đồng.");
  if (!(file instanceof File) || file.size === 0) return fail(400, "Chọn tệp để tải lên.");
  const kind = form.get("kind") === "annex" ? "annex" : "main";
  const title = String(form.get("title") ?? "");
  const target: ContractTarget = { type, id };
  const ctx = { db: getDb(), user, scope: user.scope, now: getNow() };
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const res = mode === "word" ? uploadWord(ctx, target, { name: file.name, bytes }, { title, kind }) : uploadScan(ctx, target, { name: file.name, bytes }, { title, kind });
    if (res.ok) revalidatePath(contractHref(target));
    return json(res, res.ok ? 200 : 422);
  } catch (e) {
    if (e instanceof ForbiddenError) return fail(403, "Không có quyền");
    if (e instanceof NotFoundError) return fail(404, e.message);
    throw e;
  }
}
```

**Create** `src/components/contract/contract-status.ts`:

```ts
import type { ChipMeta } from "@/components/patterns/business-status";
import type { ContractPhase } from "@/lib/domain/contract";
import type { ContractDocSource, ContractDocStatus, TemplateStatus } from "@/lib/domain/types";

export const CONTRACT_PHASE_META: Record<ContractPhase, ChipMeta> = {
  draft: { label: "Nháp", tone: "pending-sync" }, active: { label: "Hiệu lực", tone: "on-time" }, expiring: { label: "Sắp hết hạn", tone: "late" },
  expired: { label: "Hết hạn", tone: "missed" }, terminated: { label: "Đã chấm dứt", tone: "missed" },
};
export const DOC_STATUS_META: Record<ContractDocStatus, ChipMeta> = { draft: { label: "Chờ duyệt", tone: "pending-sync" }, approved: { label: "Đã duyệt", tone: "on-time" } };
export const TEMPLATE_STATUS_META: Record<TemplateStatus, ChipMeta> = {
  draft: { label: "Bản nháp", tone: "pending-sync" }, legal_approved: { label: "Pháp chế đã duyệt", tone: "on-time" }, retired: { label: "Ngừng dùng", tone: "missed" },
};
export const DOC_SOURCE_LABEL: Record<ContractDocSource, string> = { upload_word: "Tải lên Word", upload_scan: "Bản scan", generated: "Soạn từ mẫu" };
export const CONTRACT_TYPE_LABEL = { service: "HĐ dịch vụ", labor: "HĐ lao động" } as const;
export const DOC_KIND_LABEL = { main: "Hợp đồng chính", annex: "Phụ lục" } as const;

/** 2.480.000 byte → "2,4 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("vi-VN")} KB`;
  return `${(Math.round((bytes / 1024 / 1024) * 10) / 10).toLocaleString("vi-VN")} MB`;
}
```

**Create** `src/components/contract/document-list.tsx`:

```tsx
import Link from "next/link";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { formatDateTime } from "@/lib/domain/format";
import type { DocumentRow } from "@/lib/data/contracts";
import { DOC_KIND_LABEL, DOC_SOURCE_LABEL, DOC_STATUS_META, fileSize } from "./contract-status";

const link = "font-medium text-accent-foreground hover:underline";

/** Văn bản & phụ lục của một hợp đồng: phiên bản, nguồn, tệp gốc, trạng thái duyệt */
export function DocumentList({ documents }: { documents: DocumentRow[] }) {
  return (
    <SimpleTable caption="Văn bản và phụ lục" columns={["Văn bản", "Loại", "Nguồn", "Tệp gốc", "Trạng thái", "Người tạo"]} empty="Chưa có văn bản. Tải Word, bản scan hoặc soạn từ mẫu."
      rows={documents.map((d) => ({
        key: d.id, cells: [
          <span key="t" className="grid">
            <Link className={link} href={`/hop-dong/van-ban/${d.id}`}>{d.title} · v{d.version}</Link>
            {!d.hasContent && <span className="text-[13px] text-muted-foreground">Chỉ có thông tin tệp</span>}
            {d.warningCount > 0 && <span className="text-[13px] text-warning-fg">{d.warningCount} cảnh báo chuyển đổi</span>}
          </span>,
          DOC_KIND_LABEL[d.kind], DOC_SOURCE_LABEL[d.source],
          d.file ? <span key="f" className="grid text-xs"><span className="font-mono break-all">{d.file.name}</span><span className="text-muted-foreground">{fileSize(d.file.sizeBytes)}</span></span> : "—",
          <StatusChip key="s" size="sm" {...DOC_STATUS_META[d.status]} />,
          <span key="c" className="grid text-xs"><span>{d.createdByName}</span><span className="text-muted-foreground">{formatDateTime(d.createdAt)}</span></span>,
        ],
      }))} />
  );
}
```

**Create** `src/components/contract/markdown-view.tsx`:

```tsx
import { Fragment } from "react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { parseMarkdown, type Inline, type MdBlock } from "@/lib/domain/markdown";
import { cn } from "@/lib/utils";

/** Vẽ chữ trong khối: React tự thoát ký tự, nên "<script>" trong văn bản chỉ hiện như chữ */
function InlineView({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((x, k) => {
        if ("br" in x) return <br key={k} />;
        let node: React.ReactNode = x.text;
        if (x.i) node = <em>{node}</em>;
        if (x.b) node = <strong className="font-semibold">{node}</strong>;
        return <Fragment key={k}>{node}</Fragment>;
      })}
    </>
  );
}
const plain = (items: Inline[]) => items.map((x) => ("br" in x ? " " : x.text)).join("").trim();

/** Danh sách lồng theo cấp lùi: gom các mục liền sau có cấp lớn hơn thành danh sách con */
function ListView({ items, level = 0 }: { items: { level: number; content: Inline[] }[]; level?: number }) {
  const out: React.ReactNode[] = [];
  for (let k = 0; k < items.length; k++) {
    const it = items[k]!;
    const children: typeof items = [];
    while (k + 1 < items.length && items[k + 1]!.level > it.level) children.push(items[++k]!);
    out.push(<li key={k}><InlineView items={it.content} />{children.length > 0 && <ListView items={children} level={level + 1} />}</li>);
  }
  return <ul className={cn("list-disc space-y-1 pl-6", level > 0 && "mt-1 list-[circle]")}>{out}</ul>;
}

function Block({ b, index }: { b: MdBlock; index: number }) {
  switch (b.t) {
    case "h": {
      if (b.level === 1) return <h2 className="text-center text-lg font-semibold uppercase">{<InlineView items={b.content} />}</h2>;
      if (b.level === 2) return <h3 className="pt-2 text-base font-semibold">{<InlineView items={b.content} />}</h3>;
      return <h4 className="font-semibold">{<InlineView items={b.content} />}</h4>;
    }
    case "p": return <p className="leading-relaxed"><InlineView items={b.content} /></p>;
    case "ul": return <ListView items={b.items} />;
    case "table": return (
      <div className="surface-frame overflow-x-auto">
        <Table>
          <TableCaption className="sr-only">{`Bảng ${index + 1}: ${b.head.map(plain).join(", ")}`}</TableCaption>
          <TableHeader><TableRow>{b.head.map((c, k) => <TableHead key={k} className="whitespace-nowrap"><InlineView items={c} /></TableHead>)}</TableRow></TableHeader>
          <TableBody>{b.rows.map((r, i) => <TableRow key={i}>{r.map((c, k) => <TableCell key={k} className="align-top"><InlineView items={c} /></TableCell>)}</TableRow>)}</TableBody>
        </Table>
      </div>
    );
  }
}

/** Văn bản hợp đồng dạng Markdown (H1, H5). Không dùng HTML thô: mọi khối vẽ bằng component */
export function MarkdownView({ markdown, className }: { markdown: string; className?: string }) {
  const blocks = parseMarkdown(markdown);
  if (blocks.length === 0) return <p className="text-sm text-muted-foreground">Văn bản trống.</p>;
  return (
    <div data-testid="van-ban" className={cn("space-y-3 text-sm", className)}>
      {blocks.map((b, k) => <Block key={k} b={b} index={k} />)}
    </div>
  );
}
```

**Create** `src/components/contract/upload-dialog.tsx`:

```tsx
"use client";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { selectClass } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Target = { type: "service" | "labor"; id: string };

function UploadForm({ target, mode }: { target: Target; mode: "word" | "scan" }) {
  const id = useId();
  const router = useRouter();
  const { close } = useFormHost();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("type", target.type); fd.set("id", target.id); fd.set("mode", mode);
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/hop-dong/tai-len", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({ ok: false, error: "Tải lên không thành công. Thử lại." }))) as { ok: boolean; error?: string; data?: { warnings?: string[] } };
      if (!body.ok) { setError(body.error ?? "Tải lên không thành công. Thử lại."); return; }
      const warn = body.data?.warnings ?? [];
      toast.success(mode === "word" ? `Đã tải lên và chuyển nội dung.${warn.length ? ` ${warn.join(" ")}` : ""}` : "Đã lưu thông tin bản scan.");
      close(); router.refresh();
    } catch { setError("Mất kết nối. Kiểm tra mạng rồi thử lại."); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label="Tên văn bản" htmlFor={`${id}-t`} required><Input id={`${id}-t`} name="title" required minLength={3} maxLength={150} defaultValue={mode === "scan" ? "Bản scan có chữ ký" : "Hợp đồng chính"} /></Field>
      <Field label="Loại" htmlFor={`${id}-k`} required>
        <select id={`${id}-k`} name="kind" className={selectClass} defaultValue="main"><option value="main">Hợp đồng chính</option><option value="annex">Phụ lục</option></select>
      </Field>
      <Field label={mode === "word" ? "Tệp Word (.docx, tối đa 5 MB)" : "Tệp scan (PDF, JPG, PNG, tối đa 10 MB)"} htmlFor={`${id}-f`} required error={error ?? undefined}>
        <Input id={`${id}-f`} name="file" type="file" required aria-invalid={error ? true : undefined} accept={mode === "word" ? ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" : ".pdf,.jpg,.jpeg,.png"} />
      </Field>
      <p className="text-[13px] text-muted-foreground">{mode === "word" ? "Nội dung được chuyển sang dạng xem và tìm kiếm. Hình ảnh, chú thích, đầu trang và chân trang bị bỏ qua." : "Bản demo chỉ lưu tên, cỡ và mã kiểm tra của tệp; không đọc chữ trong bản scan."}</p>
      <Button type="submit" disabled={busy}>{busy ? "Đang tải lên…" : "Tải lên"}</Button>
    </form>
  );
}

export function UploadDialog({ target, mode }: { target: Target; mode: "word" | "scan" }) {
  return (
    <FormDialog title={mode === "word" ? "Tải lên văn bản Word" : "Tải lên bản scan"} size="sheet"
      trigger={<Button variant={mode === "word" ? "default" : "outline"} size="sm"><Upload aria-hidden className="size-4" />{mode === "word" ? "Tải Word" : "Tải bản scan"}</Button>}>
      <UploadForm target={target} mode={mode} />
    </FormDialog>
  );
}
```

**Create** `src/components/employee/labor-contract-section.tsx`:

```tsx
import Link from "next/link";
import { CONTRACT_PHASE_META } from "@/components/contract/contract-status";
import { SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { LABOR_TYPE_LABEL, type LaborContractRow } from "@/lib/data/contracts";
import { formatDate } from "@/lib/domain/format";

/** Hợp đồng lao động trong hồ sơ: trạng thái tính theo ngày (H3); có quyền HĐ lao động thì mở được chi tiết và văn bản */
export function LaborContractSection({ data }: { data: { rows: LaborContractRow[]; linkable: boolean } }) {
  return (
    <SectionCard id="hdld" title="Hợp đồng lao động" action={data.linkable ? <Link className="text-sm text-accent-foreground hover:underline" href="/hop-dong?tab=lao-dong">Mở kho hợp đồng</Link> : undefined}>
      <SimpleTable caption="Hợp đồng lao động" columns={["Số HĐ", "Loại", "Ngày ký", "Từ", "Đến", "Trạng thái", "Văn bản"]} empty="Chưa có hợp đồng."
        rows={data.rows.map((c) => ({ key: c.id, cells: [
          data.linkable ? <Link key="n" className="font-mono font-medium text-accent-foreground hover:underline" href={`/hop-dong/lao-dong/${c.id}`}>{c.contractNo}</Link> : <span key="n" className="font-mono">{c.contractNo}</span>,
          LABOR_TYPE_LABEL[c.laborType], formatDate(c.signedDate), formatDate(c.effectiveFrom), c.effectiveTo ? formatDate(c.effectiveTo) : "—",
          <StatusChip key="s" {...CONTRACT_PHASE_META[c.phase]} />, String(c.documentCount),
        ] }))} />
    </SectionCard>
  );
}
```

**Create** `src/lib/data/contract-reminders.ts`:

```ts
import { LABOR_NOTICE_DAYS, reminderDate } from "@/lib/domain/contract";
import { formatDate } from "@/lib/domain/format";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AppUser, ContractReminder, ID, ISODate } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { recordAudit } from "./audit";
import { contractHref, laborPhase, servicePhase, type ContractType } from "./contracts";
import { NotFoundError, type ActionResult } from "./errors";
import { sendOutbox } from "./outbox";
import type { Ctx } from "./types";

export interface MyReminder { id: ID; contractType: ContractType; contractNo: string; partyName: string; effectiveTo: ISODate | null; remindOn: ISODate; href: string }

const activeUser = (db: Db, pred: (u: AppUser) => boolean) => db.users.find((u) => u.status === "active" && pred(u));

/** Người nhận nhắc: HĐ dịch vụ → quản lý chi nhánh của khách hàng; HĐ lao động → tài khoản Nhân sự. Không có thì quản trị */
function recipientFor(db: Db, type: ContractType, branchId: ID | null): AppUser | undefined {
  const u = type === "service"
    ? activeUser(db, (x) => x.role === "branch_manager" && x.scope.type === "branch" && x.scope.branchId === branchId)
    : activeUser(db, (x) => x.role === "hr");
  return u ?? activeUser(db, (x) => x.role === "admin");
}

/**
 * H7: mọi HĐ đang hiệu lực có ngày nhắc ≤ hôm nay mà chưa có nhắc → tạo nhắc + một thư trong hộp thư đi.
 * Một nhắc cho mỗi (HĐ, ngày nhắc). Gọi khi mở trang Hợp đồng hoặc Tổng quan; gọi lại không tạo thêm.
 * Việc hệ thống: không kiểm quyền người mở trang, chỉ ghi nhắc theo người nhận cố định.
 */
export function ensureContractReminders(ctx: Ctx): number {
  const { db } = ctx;
  const today = toVnDate(ctx.now);
  const candidates: { type: ContractType; id: ID; contractNo: string; partyName: string; effectiveTo: ISODate; remindOn: ISODate; branchId: ID | null }[] = [];
  for (const c of db.serviceContracts) {
    const r = reminderDate(c.effectiveTo, c.noticeDays);
    if (!r || r > today || servicePhase(c, today) !== "expiring") continue;
    const k = db.customers.find((x) => x.id === c.customerId);
    candidates.push({ type: "service", id: c.id, contractNo: c.contractNo, partyName: k?.name ?? "", effectiveTo: c.effectiveTo!, remindOn: r, branchId: k?.branchId ?? null });
  }
  for (const c of db.laborContracts) {
    const r = reminderDate(c.effectiveTo, c.noticeDays || LABOR_NOTICE_DAYS);
    if (!r || r > today || laborPhase(c, today) !== "expiring") continue;
    const e = db.employees.find((x) => x.id === c.employeeId);
    candidates.push({ type: "labor", id: c.id, contractNo: c.contractNo, partyName: e ? `${e.code} · ${e.fullName}` : "", effectiveTo: c.effectiveTo!, remindOn: r, branchId: e?.branchId ?? null });
  }
  let created = 0;
  for (const c of candidates) {
    if (db.contractReminders.some((r) => r.contractType === c.type && r.contractId === c.id && r.remindOn === c.remindOn)) continue;
    const to = recipientFor(db, c.type, c.branchId);
    if (!to) continue;
    const href = contractHref({ type: c.type, id: c.id });
    const kind = c.type === "service" ? "dịch vụ" : "lao động";
    const msg = sendOutbox(db, {
      kind: "contract_reminder", toName: to.displayName, toAddress: `${to.username}@example.com`,
      subject: `Nhắc hạn hợp đồng ${kind} ${c.contractNo} – hết hạn ${formatDate(c.effectiveTo)}`,
      body: `Hợp đồng ${kind} ${c.contractNo} (${c.partyName}) hết hạn ngày ${formatDate(c.effectiveTo)}.\nXem hợp đồng và quyết định gia hạn hoặc chấm dứt trong hệ thống.`,
      linkPath: href, relatedType: c.type === "service" ? "service_contract" : "labor_contract", relatedId: c.id,
    }, ctx.now);
    const rem: ContractReminder = { id: nextId("cr"), contractType: c.type, contractId: c.id, remindOn: c.remindOn, recipientUserId: to.id, outboxId: msg.id, acknowledgedAt: null };
    db.contractReminders.push(rem);
    recordAudit(db, { userId: null, action: "contract.reminder.create", entityType: c.type === "service" ? "service_contract" : "labor_contract", entityId: c.id,
      summary: `Nhắc hạn HĐ ${c.contractNo} gửi ${to.displayName}`, before: null, after: { remindOn: c.remindOn, outboxId: msg.id } });
    created++;
  }
  return created;
}

/** Nhắc chưa xử lý của người đang đăng nhập (hiện ở trang Hợp đồng và Tổng quan) */
export function myReminders(ctx: Ctx): MyReminder[] {
  const { db } = ctx;
  return db.contractReminders.filter((r) => r.recipientUserId === ctx.user.id && r.acknowledgedAt === null).map((r) => {
    const s = r.contractType === "service" ? db.serviceContracts.find((c) => c.id === r.contractId) : undefined;
    const l = r.contractType === "labor" ? db.laborContracts.find((c) => c.id === r.contractId) : undefined;
    const e = l ? db.employees.find((x) => x.id === l.employeeId) : undefined;
    return {
      id: r.id, contractType: r.contractType, contractNo: s?.contractNo ?? l?.contractNo ?? "", effectiveTo: s?.effectiveTo ?? l?.effectiveTo ?? null, remindOn: r.remindOn,
      partyName: s ? db.customers.find((k) => k.id === s.customerId)?.name ?? "" : e ? `${e.code} · ${e.fullName}` : "", href: contractHref({ type: r.contractType, id: r.contractId }),
    };
  }).sort((a, b) => (a.effectiveTo ?? "").localeCompare(b.effectiveTo ?? ""));
}

/** "Đã xử lý": chỉ người nhận tắt được nhắc của mình */
export function acknowledgeReminder(ctx: Ctx, id: ID): ActionResult {
  const r = ctx.db.contractReminders.find((x) => x.id === id && x.recipientUserId === ctx.user.id);
  if (!r) throw new NotFoundError("Không tìm thấy nhắc hạn.");
  if (r.acknowledgedAt) return { ok: true, data: undefined };
  r.acknowledgedAt = toIsoVn(ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contract.reminder.acknowledge", entityType: r.contractType === "service" ? "service_contract" : "labor_contract", entityId: r.contractId,
    summary: "Đánh dấu đã xử lý nhắc hạn", before: { acknowledgedAt: null }, after: { acknowledgedAt: r.acknowledgedAt } });
  return { ok: true, data: undefined };
}
```

**Create** `src/lib/data/contract-templates.ts`:

```ts
import { fillTemplate, placeholdersOf } from "@/lib/domain/contract";
import { generateDocSchema, templateSchema } from "@/lib/domain/dot3-schemas";
import { formatDate, formatVnd } from "@/lib/domain/format";
import { can } from "@/lib/domain/permissions";
import { toIsoVn } from "@/lib/domain/time";
import type { AuditEntry, ContractDocument, ContractTemplate, ID, ISODateTime } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { contractDocuments, contractTargetInfo, LABOR_TYPE_LABEL, type ContractTarget, type ContractType } from "./contracts";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface TemplateRow {
  id: ID; code: string; name: string; contractType: ContractType; version: number; status: ContractTemplate["status"];
  placeholderCount: number; createdByName: string; createdAt: ISODateTime; approvedAt: ISODateTime | null; usedCount: number;
}
export interface TemplateDetail {
  template: ContractTemplate; versions: TemplateRow[]; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { edit: boolean; approve: boolean; compose: boolean }; draftOfCode: ID | null;
}
export interface PrefillValue { key: string; label: string; value: string; locked: boolean }

/** Nhãn tiếng Việt cho các khóa hệ thống biết; khóa lạ hiện nguyên tên */
export const PLACEHOLDER_LABEL: Record<string, string> = {
  so_hop_dong: "Số hợp đồng", ngay_ky: "Ngày ký", ten_khach_hang: "Tên khách hàng", dia_chi_khach_hang: "Địa chỉ khách hàng", ma_so_thue: "Mã số thuế",
  ten_cong_ty: "Tên công ty", danh_sach_muc_tieu: "Danh sách mục tiêu", gia_tri_hop_dong: "Giá trị hợp đồng", ngay_hieu_luc: "Ngày hiệu lực", ngay_het_han: "Ngày hết hạn",
  ten_nhan_vien: "Tên nhân viên", ma_nhan_vien: "Mã nhân viên", chuc_danh: "Chức danh", loai_hop_dong: "Loại hợp đồng",
};
export const placeholderLabel = (k: string) => PLACEHOLDER_LABEL[k] ?? k;

const userName = (db: Db, id: ID | null) => (id ? db.users.find((u) => u.id === id)?.displayName ?? "" : "");
const canManage = (ctx: Ctx) => can(ctx.user, "contract.template.manage");

function row(db: Db, t: ContractTemplate): TemplateRow {
  return {
    id: t.id, code: t.code, name: t.name, contractType: t.contractType, version: t.version, status: t.status, placeholderCount: t.placeholders.length,
    createdByName: userName(db, t.createdBy), createdAt: t.createdAt, approvedAt: t.approvedAt, usedCount: db.contractDocuments.filter((d) => d.templateId === t.id).length,
  };
}

/** Tab Mẫu. Người không quản lý mẫu chỉ thấy mẫu đã duyệt (dùng để soạn) */
export function listTemplates(ctx: Ctx): TemplateRow[] {
  requirePerm(ctx, "contract.read");
  const all = canManage(ctx) || can(ctx.user, "system.admin");
  return ctx.db.contractTemplates.filter((t) => all || t.status === "legal_approved")
    .sort((a, b) => a.code.localeCompare(b.code) || b.version - a.version).map((t) => row(ctx.db, t));
}

export function getTemplate(ctx: Ctx, id: ID): TemplateDetail {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const t = db.contractTemplates.find((x) => x.id === id);
  const all = canManage(ctx) || can(ctx.user, "system.admin");
  if (!t || (!all && t.status !== "legal_approved")) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  const versions = db.contractTemplates.filter((x) => x.code === t.code && (all || x.status === "legal_approved")).sort((a, b) => b.version - a.version);
  return {
    template: t, versions: versions.map((v) => row(db, v)), activity: auditFor(db, "contract_template", id), userNames: Object.fromEntries(db.users.map((u) => [u.id, u.displayName])),
    can: { edit: canManage(ctx), approve: can(ctx.user, "system.admin") && t.status === "draft", compose: t.status === "legal_approved" && can(ctx.user, t.contractType === "service" ? "contract.service.manage" : "contract.labor.manage") },
    draftOfCode: versions.find((v) => v.status === "draft" && v.id !== t.id)?.id ?? null,
  };
}

/**
 * H4: lưu mẫu. Không có id → mẫu mới v1 (mã chưa dùng). Sửa bản nháp → sửa tại chỗ.
 * Sửa mẫu đã duyệt hoặc đã ngừng → tạo phiên bản mới ở trạng thái nháp, bản cũ giữ nguyên.
 */
export function saveTemplateDraft(ctx: Ctx, raw: unknown, id?: ID): ActionResult<{ id: ID; version: number; created: boolean }> {
  requirePerm(ctx, "contract.template.manage");
  const { db } = ctx;
  const base = id ? db.contractTemplates.find((x) => x.id === id) : undefined;
  if (id && !base) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  const parsed = templateSchema.safeParse(base ? { ...(raw as object), code: base.code, contractType: base.contractType } : raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const now = toIsoVn(ctx.now);
  if (base && base.status === "draft") {
    const before = { name: base.name, body: base.body };
    Object.assign(base, { name: v.name, body: v.body, placeholders: placeholdersOf(v.body) });
    recordAudit(db, { userId: ctx.user.id, action: "contract.template.update", entityType: "contract_template", entityId: base.id, summary: `Sửa bản nháp mẫu ${base.code} v${base.version}`, before, after: { name: v.name, body: v.body } });
    return { ok: true, data: { id: base.id, version: base.version, created: false } };
  }
  const sameCode = db.contractTemplates.filter((x) => x.code === v.code);
  if (!base && sameCode.length) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã mẫu đã có. Mở mẫu đó để sửa." } };
  const draft = sameCode.find((x) => x.status === "draft");
  if (draft) return { ok: false, error: `Mẫu ${v.code} đang có bản nháp v${draft.version}. Sửa bản nháp đó.` };
  const t: ContractTemplate = {
    id: nextId("tpl"), code: v.code, contractType: v.contractType, name: v.name, version: Math.max(0, ...sameCode.map((x) => x.version)) + 1, body: v.body,
    placeholders: placeholdersOf(v.body), status: "draft", createdBy: ctx.user.id, createdAt: now, approvedBy: null, approvedAt: null,
  };
  db.contractTemplates.push(t);
  recordAudit(db, { userId: ctx.user.id, action: "contract.template.create", entityType: "contract_template", entityId: t.id,
    summary: base ? `Tạo bản nháp v${t.version} từ mẫu ${t.code} v${base.version}` : `Thêm mẫu ${t.code} v1`, before: null, after: { code: t.code, version: t.version, name: t.name } });
  return { ok: true, data: { id: t.id, version: t.version, created: true } };
}

/** H4: duyệt pháp chế (demo: quản trị). Bản đã duyệt trước đó của cùng mã chuyển sang Ngừng dùng */
export function approveTemplate(ctx: Ctx, id: ID): ActionResult {
  requirePerm(ctx, "system.admin");
  const { db } = ctx;
  const t = db.contractTemplates.find((x) => x.id === id);
  if (!t) throw new NotFoundError("Không tìm thấy mẫu hợp đồng.");
  if (t.status !== "draft") return { ok: false, error: "Chỉ duyệt được bản nháp." };
  const retired: ID[] = [];
  for (const old of db.contractTemplates) {
    if (old.code === t.code && old.status === "legal_approved") { old.status = "retired"; retired.push(old.id); }
  }
  t.status = "legal_approved"; t.approvedBy = ctx.user.id; t.approvedAt = toIsoVn(ctx.now);
  recordAudit(db, { userId: ctx.user.id, action: "contract.template.approve", entityType: "contract_template", entityId: id, summary: `Duyệt mẫu ${t.code} v${t.version}`, before: { status: "draft" }, after: { status: "legal_approved", retired } });
  return { ok: true, data: undefined };
}

function approvedTemplate(ctx: Ctx, id: ID): ContractTemplate {
  const t = ctx.db.contractTemplates.find((x) => x.id === id && x.status === "legal_approved");
  if (!t) throw new NotFoundError("Chỉ soạn được từ mẫu đã duyệt pháp chế.");
  return t;
}

/** Giá trị hệ thống biết cho đối tượng; khóa chỉ đọc khi có giá trị */
function systemValues(ctx: Ctx, t: ContractTarget): Record<string, string> {
  const { db } = ctx;
  const company = db.settings.company.name;
  if (t.type === "service") {
    const c = db.serviceContracts.find((x) => x.id === t.id)!;
    const k = db.customers.find((x) => x.id === c.customerId)!;
    return {
      so_hop_dong: c.contractNo, ngay_ky: c.signedDate ? formatDate(c.signedDate) : "", ten_khach_hang: k.name, dia_chi_khach_hang: k.address, ma_so_thue: k.taxCode, ten_cong_ty: company,
      danh_sach_muc_tieu: db.sites.filter((s) => s.customerId === k.id && s.status === "active").map((s) => `- ${s.code} – ${s.name}`).join("\n"),
      gia_tri_hop_dong: c.valueVnd !== null ? formatVnd(c.valueVnd) : "", ngay_hieu_luc: formatDate(c.effectiveFrom), ngay_het_han: c.effectiveTo ? formatDate(c.effectiveTo) : "",
    };
  }
  const c = db.laborContracts.find((x) => x.id === t.id)!;
  const e = db.employees.find((x) => x.id === c.employeeId)!;
  return {
    so_hop_dong: c.contractNo, ngay_ky: formatDate(c.signedDate), ten_nhan_vien: e.fullName, ma_nhan_vien: e.code, chuc_danh: e.jobTitle, ten_cong_ty: company,
    loai_hop_dong: LABOR_TYPE_LABEL[c.laborType], ngay_hieu_luc: formatDate(c.effectiveFrom), ngay_het_han: c.effectiveTo ? formatDate(c.effectiveTo) : "",
  };
}

/** H5 bước 2: khóa của mẫu, điền sẵn từ hệ thống (chỉ đọc) hoặc để trống cho người soạn nhập */
export function prefillValues(ctx: Ctx, templateId: ID, target: ContractTarget): PrefillValue[] {
  requirePerm(ctx, "contract.read");
  const t = approvedTemplate(ctx, templateId);
  if (t.contractType !== target.type) throw new NotFoundError("Mẫu không dùng cho loại hợp đồng này.");
  contractTargetInfo(ctx, target);
  const sys = systemValues(ctx, target);
  return t.placeholders.map((key) => {
    const value = sys[key] ?? "";
    return { key, label: placeholderLabel(key), value, locked: value !== "" };
  });
}

/** H5: lưu nháp văn bản soạn từ mẫu. Được lưu khi còn chỗ trống; chỉ chặn ở bước duyệt */
export function generateDocument(ctx: Ctx, raw: unknown): ActionResult<{ id: ID; missing: string[] }> {
  const parsed = generateDocSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  requirePerm(ctx, v.contractType === "service" ? "contract.service.manage" : "contract.labor.manage");
  const target: ContractTarget = { type: v.contractType, id: v.contractId };
  const prefill = prefillValues(ctx, v.templateId, target);
  const t = approvedTemplate(ctx, v.templateId);
  const values: Record<string, string> = {};
  for (const p of prefill) values[p.key] = p.locked ? p.value : (v.values[p.key] ?? "").trim();
  const filled = fillTemplate(t.body, values);
  const { db } = ctx;
  const info = contractTargetInfo(ctx, target);
  const doc: ContractDocument = {
    id: nextId("cd"), contractType: target.type, contractId: target.id, kind: contractDocuments(db, target).some((d) => d.kind === "main") ? "annex" : "main", source: "generated",
    version: Math.max(0, ...contractDocuments(db, target).filter((d) => d.title === t.name).map((d) => d.version)) + 1, title: t.name, file: null,
    contentMarkdown: filled.text, warnings: [], templateId: t.id, filledValues: values, status: "draft", createdBy: ctx.user.id, createdAt: toIsoVn(ctx.now), approvedBy: null, approvedAt: null,
  };
  db.contractDocuments.push(doc);
  recordAudit(db, { userId: ctx.user.id, action: "contract.document.generate", entityType: "contract_document", entityId: doc.id,
    summary: `Soạn "${doc.title}" v${doc.version} cho HĐ ${info.contractNo} từ mẫu ${t.code} v${t.version}${filled.missing.length ? `, còn ${filled.missing.length} chỗ trống` : ""}`, before: null, after: { templateId: t.id, missing: filled.missing } });
  return { ok: true, data: { id: doc.id, missing: filled.missing } };
}

/** Bước 1 của trang soạn: mẫu đã duyệt theo loại HĐ người dùng được soạn */
export function composeTemplates(ctx: Ctx): { value: ID; label: string; contractType: ContractType }[] {
  requirePerm(ctx, "contract.read");
  return ctx.db.contractTemplates
    .filter((t) => t.status === "legal_approved" && can(ctx.user, t.contractType === "service" ? "contract.service.manage" : "contract.labor.manage"))
    .map((t) => ({ value: t.id, label: `${t.name} (v${t.version})`, contractType: t.contractType }));
}
export function templateBody(ctx: Ctx, id: ID): string {
  requirePerm(ctx, "contract.read");
  return approvedTemplate(ctx, id).body;
}
```

**Create** `src/lib/data/contracts.ts`:

```ts
import { contractPhase, LABOR_NOTICE_DAYS, reminderDate, type ContractPhase } from "@/lib/domain/contract";
import { serviceContractSchema } from "@/lib/domain/dot3-schemas";
import { docxToMarkdown, DocxError, DOCX_MAX_BYTES } from "@/lib/domain/docx-markdown";
import { searchKey } from "@/lib/domain/markdown";
import { can, inScope } from "@/lib/domain/permissions";
import { toIsoVn, toVnDate } from "@/lib/domain/time";
import type { AuditEntry, ContractDocKind, ContractDocument, ContractFileMeta, ID, ISODate, ISODateTime, LaborContract, ServiceContract } from "@/lib/domain/types";
import { sha256Hex } from "@/lib/mock/photo";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { ForbiddenError, NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import { customerTarget, employeeTarget } from "./scope";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export type ContractType = "service" | "labor";
export type ContractTab = "dich-vu" | "lao-dong" | "sap-het-han";
export interface ContractTarget { type: ContractType; id: ID }

export const SCAN_MAX_BYTES = 10 * 1024 * 1024;
export const SCAN_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"] as const;
export const LABOR_TYPE_LABEL: Record<LaborContract["laborType"], string> = { indefinite: "Không xác định thời hạn", definite: "Xác định thời hạn", probation: "Thử việc" };
export const SELF_APPROVE_MESSAGE = "Người soạn không tự duyệt được. Nhờ người khác duyệt.";

export interface ContractRow {
  id: ID; type: ContractType; contractNo: string; title: string; partyName: string; effectiveFrom: ISODate; effectiveTo: ISODate | null;
  valueVnd: number | null; phase: ContractPhase; remindOn: ISODate | null; href: string; match: string | null;
}
export interface DocumentRow {
  id: ID; kind: ContractDocKind; source: ContractDocument["source"]; version: number; title: string; file: ContractFileMeta | null; status: ContractDocument["status"];
  hasContent: boolean; warningCount: number; createdByName: string; createdAt: ISODateTime; approvedByName: string | null; approvedAt: ISODateTime | null;
}
export interface ReminderRow { id: ID; remindOn: ISODate; recipientName: string; sentAt: ISODateTime | null; acknowledgedAt: ISODateTime | null; mine: boolean }
export interface ServiceContractDetail {
  contract: ServiceContract; phase: ContractPhase; remindOn: ISODate | null;
  customer: { id: ID; code: string; name: string; address: string; taxCode: string }; branchName: string; companyName: string;
  projects: { id: ID; code: string; name: string; sites: { id: ID; code: string; name: string }[] }[];
  documents: DocumentRow[]; reminders: ReminderRow[]; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { manage: boolean; activate: boolean; terminate: boolean };
}
export interface LaborContractDetail {
  contract: LaborContract; phase: ContractPhase; remindOn: ISODate | null;
  employee: { id: ID; code: string; name: string; jobTitle: string; status: string }; companyName: string;
  documents: DocumentRow[]; reminders: ReminderRow[]; activity: AuditEntry[]; userNames: Record<ID, string>; can: { manage: boolean };
}
export interface DocumentDetail {
  doc: ContractDocument; contract: { type: ContractType; id: ID; contractNo: string; partyName: string; href: string };
  templateName: string | null; missing: string[]; createdByName: string; approvedByName: string | null; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { approve: boolean; approveBlock: string | null; print: boolean };
}
export interface LaborContractRow { id: ID; contractNo: string; laborType: LaborContract["laborType"]; signedDate: ISODate; effectiveFrom: ISODate; effectiveTo: ISODate | null; phase: ContractPhase; documentCount: number }

const userName = (db: Db, id: ID | null) => (id ? db.users.find((u) => u.id === id)?.displayName ?? "" : "");
const userNames = (db: Db) => Object.fromEntries(db.users.map((u) => [u.id, u.displayName]));

/** Trạng thái hiển thị của HĐ lao động: kho dùng "expired" cũ, quy về luật Q-H3 tính theo ngày */
export function laborPhase(c: LaborContract, today: ISODate): ContractPhase {
  return contractPhase({ status: c.status === "terminated" ? "terminated" : "active", effectiveTo: c.effectiveTo, noticeDays: c.noticeDays || LABOR_NOTICE_DAYS }, today);
}
export const servicePhase = (c: ServiceContract, today: ISODate) => contractPhase(c, today);
export const contractHref = (t: ContractTarget) => `/hop-dong/${t.type === "service" ? "dich-vu" : "lao-dong"}/${t.id}`;
const managePerm = (t: ContractType): "contract.service.manage" | "contract.labor.manage" => (t === "service" ? "contract.service.manage" : "contract.labor.manage");

function serviceVisible(ctx: Ctx, c: ServiceContract): boolean {
  return inScope(ctx.user.scope, customerTarget(ctx.db, c.customerId));
}
function laborVisible(ctx: Ctx, c: LaborContract): boolean {
  return inScope(ctx.user.scope, employeeTarget(ctx.db, c.employeeId));
}

function findService(ctx: Ctx, id: ID): ServiceContract {
  requirePerm(ctx, "contract.service.read");
  const c = ctx.db.serviceContracts.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy hợp đồng dịch vụ.");
  if (!serviceVisible(ctx, c)) throw new ForbiddenError();
  return c;
}
function findLabor(ctx: Ctx, id: ID): LaborContract {
  requirePerm(ctx, "contract.labor.read");
  const c = ctx.db.laborContracts.find((x) => x.id === id);
  if (!c) throw new NotFoundError("Không tìm thấy hợp đồng lao động.");
  if (!laborVisible(ctx, c)) throw new ForbiddenError();
  return c;
}
/** Kiểm quyền đọc đối tượng của văn bản; trả số HĐ và tên bên kia */
function targetInfo(ctx: Ctx, t: ContractTarget): { contractNo: string; partyName: string } {
  if (t.type === "service") {
    const c = findService(ctx, t.id);
    return { contractNo: c.contractNo, partyName: ctx.db.customers.find((x) => x.id === c.customerId)?.name ?? "" };
  }
  const c = findLabor(ctx, t.id);
  const e = ctx.db.employees.find((x) => x.id === c.employeeId);
  return { contractNo: c.contractNo, partyName: e ? `${e.code} · ${e.fullName}` : "" };
}

function docsOf(db: Db, t: ContractTarget): ContractDocument[] {
  return db.contractDocuments.filter((d) => d.contractType === t.type && d.contractId === t.id);
}
function documentRow(db: Db, d: ContractDocument): DocumentRow {
  return {
    id: d.id, kind: d.kind, source: d.source, version: d.version, title: d.title, file: d.file, status: d.status, hasContent: d.contentMarkdown !== null,
    warningCount: d.warnings.length, createdByName: userName(db, d.createdBy), createdAt: d.createdAt, approvedByName: d.approvedBy ? userName(db, d.approvedBy) : null, approvedAt: d.approvedAt,
  };
}
function documentRows(db: Db, t: ContractTarget): DocumentRow[] {
  return docsOf(db, t).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "main" ? -1 : 1) || a.title.localeCompare(b.title, "vi") || b.version - a.version).map((d) => documentRow(db, d));
}
function reminderRows(ctx: Ctx, t: ContractTarget): ReminderRow[] {
  const { db } = ctx;
  return db.contractReminders.filter((r) => r.contractType === t.type && r.contractId === t.id).sort((a, b) => b.remindOn.localeCompare(a.remindOn)).map((r) => ({
    id: r.id, remindOn: r.remindOn, recipientName: userName(db, r.recipientUserId), sentAt: db.outbox.find((m) => m.id === r.outboxId)?.createdAt ?? null,
    acknowledgedAt: r.acknowledgedAt, mine: r.recipientUserId === ctx.user.id,
  }));
}

/** Dòng trùng câu tìm trong nội dung (đã bỏ ký hiệu Markdown) để hiện ngữ cảnh */
function matchLine(content: string, key: string): string | null {
  for (const raw of content.split("\n")) {
    const line = raw.replace(/^[#>\s-]*|\*|\\|\|/g, " ").replace(/\s+/g, " ").trim();
    if (line && searchKey(line).includes(key)) return line.length > 140 ? `${line.slice(0, 137)}…` : line;
  }
  return null;
}
function search(db: Db, t: ContractTarget, haystack: string[], key: string): { hit: boolean; match: string | null } {
  if (!key) return { hit: true, match: null };
  if (haystack.some((s) => searchKey(s).includes(key))) return { hit: true, match: null };
  for (const d of docsOf(db, t)) {
    if (!d.contentMarkdown) continue;
    const m = matchLine(d.contentMarkdown, key);
    if (m) return { hit: true, match: m };
  }
  return { hit: false, match: null };
}

/**
 * Kho hợp đồng (H6, H8). Dòng HĐ lao động chỉ có khi người dùng có contract.labor.read, kể cả khi tìm kiếm.
 * Tìm không phân biệt dấu theo số HĐ, tên bên kia và nội dung Markdown của văn bản.
 */
export function listContracts(ctx: Ctx, { tab, q = "" }: { tab: ContractTab; q?: string }): ContractRow[] {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const today = toVnDate(ctx.now), key = searchKey(q.trim()).replace(/\s+/g, " ");
  const canService = can(ctx.user, "contract.service.read"), canLabor = can(ctx.user, "contract.labor.read");
  if (tab === "lao-dong" && !canLabor) throw new ForbiddenError();
  if (tab === "dich-vu" && !canService) throw new ForbiddenError();
  const rows: ContractRow[] = [];
  if (canService && tab !== "lao-dong") {
    for (const c of db.serviceContracts) {
      if (!serviceVisible(ctx, c)) continue;
      const customer = db.customers.find((x) => x.id === c.customerId);
      const t: ContractTarget = { type: "service", id: c.id };
      const s = search(db, t, [c.contractNo, c.title, customer?.name ?? "", customer?.code ?? ""], key);
      if (!s.hit) continue;
      rows.push({ id: c.id, type: "service", contractNo: c.contractNo, title: c.title, partyName: customer?.name ?? "", effectiveFrom: c.effectiveFrom, effectiveTo: c.effectiveTo,
        valueVnd: c.valueVnd, phase: servicePhase(c, today), remindOn: reminderDate(c.effectiveTo, c.noticeDays), href: contractHref(t), match: s.match });
    }
  }
  if (canLabor && tab !== "dich-vu") {
    for (const c of db.laborContracts) {
      if (!laborVisible(ctx, c)) continue;
      const e = db.employees.find((x) => x.id === c.employeeId);
      const t: ContractTarget = { type: "labor", id: c.id };
      const s = search(db, t, [c.contractNo, e?.fullName ?? "", e?.code ?? ""], key);
      if (!s.hit) continue;
      rows.push({ id: c.id, type: "labor", contractNo: c.contractNo, title: `HĐLĐ ${LABOR_TYPE_LABEL[c.laborType].toLowerCase()}`, partyName: e ? `${e.code} · ${e.fullName}` : "",
        effectiveFrom: c.effectiveFrom, effectiveTo: c.effectiveTo, valueVnd: null, phase: laborPhase(c, today), remindOn: reminderDate(c.effectiveTo, c.noticeDays || LABOR_NOTICE_DAYS), href: contractHref(t), match: s.match });
    }
  }
  const out = tab === "sap-het-han" ? rows.filter((r) => r.phase === "expiring") : rows;
  return tab === "sap-het-han"
    ? out.sort((a, b) => (a.effectiveTo ?? "").localeCompare(b.effectiveTo ?? ""))
    : out.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || a.contractNo.localeCompare(b.contractNo));
}

export function getServiceContract(ctx: Ctx, id: ID): ServiceContractDetail {
  const c = findService(ctx, id);
  const { db } = ctx;
  const customer = db.customers.find((x) => x.id === c.customerId)!;
  const t: ContractTarget = { type: "service", id };
  const manage = can(ctx.user, "contract.service.manage");
  const hasApprovedMain = docsOf(db, t).some((d) => d.kind === "main" && d.status === "approved");
  return {
    contract: c, phase: servicePhase(c, toVnDate(ctx.now)), remindOn: reminderDate(c.effectiveTo, c.noticeDays),
    customer: { id: customer.id, code: customer.code, name: customer.name, address: customer.address, taxCode: customer.taxCode },
    branchName: db.branches.find((b) => b.id === customer.branchId)?.name ?? "", companyName: db.settings.company.name,
    projects: db.projects.filter((p) => c.projectIds.includes(p.id)).map((p) => ({
      id: p.id, code: p.code, name: p.name, sites: db.sites.filter((s) => s.customerId === customer.id && db.assignments.some((a) => a.siteId === s.id && a.projectId === p.id)).map((s) => ({ id: s.id, code: s.code, name: s.name })),
    })),
    documents: documentRows(db, t), reminders: reminderRows(ctx, t), activity: auditFor(db, "service_contract", id), userNames: userNames(db),
    can: { manage, activate: manage && c.status === "draft" && hasApprovedMain, terminate: manage && c.status === "active" },
  };
}

export function getLaborContract(ctx: Ctx, id: ID): LaborContractDetail {
  const c = findLabor(ctx, id);
  const { db } = ctx;
  const e = db.employees.find((x) => x.id === c.employeeId)!;
  const t: ContractTarget = { type: "labor", id };
  return {
    contract: c, phase: laborPhase(c, toVnDate(ctx.now)), remindOn: reminderDate(c.effectiveTo, c.noticeDays || LABOR_NOTICE_DAYS),
    employee: { id: e.id, code: e.code, name: e.fullName, jobTitle: e.jobTitle, status: e.status }, companyName: db.settings.company.name,
    documents: documentRows(db, t), reminders: reminderRows(ctx, t), activity: auditFor(db, "labor_contract", id), userNames: userNames(db),
    can: { manage: can(ctx.user, "contract.labor.manage") },
  };
}

/** Thêm hoặc sửa HĐ dịch vụ. HĐ mới ở trạng thái Nháp; bỏ trống dự án thì gắn mọi dự án của khách hàng */
export function saveServiceContract(ctx: Ctx, raw: unknown, id?: ID): ActionResult<{ id: ID }> {
  requirePerm(ctx, "contract.service.manage");
  const { db } = ctx;
  const existing = id ? findService(ctx, id) : null;
  const parsed = serviceContractSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const customer = db.customers.find((x) => x.id === v.customerId);
  if (!customer || !inScope(ctx.user.scope, customerTarget(db, customer.id))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { customerId: "Chọn khách hàng trong phạm vi của bạn" } };
  if (existing && existing.customerId !== v.customerId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { customerId: "Không đổi khách hàng của hợp đồng đã tạo" } };
  if (db.serviceContracts.some((c) => c.contractNo.toLowerCase() === v.contractNo.toLowerCase() && c.id !== existing?.id)) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { contractNo: "Số hợp đồng đã có" } };
  }
  const own = db.projects.filter((p) => p.customerId === customer.id).map((p) => p.id);
  if (v.projectIds.some((p) => !own.includes(p))) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { projectIds: "Dự án không thuộc khách hàng này" } };
  const fields = { contractNo: v.contractNo, title: v.title, customerId: v.customerId, projectIds: v.projectIds.length ? v.projectIds : own, signedDate: v.signedDate,
    effectiveFrom: v.effectiveFrom, effectiveTo: v.effectiveTo, valueVnd: v.valueVnd, autoRenew: v.autoRenew, noticeDays: v.noticeDays };
  if (existing) {
    const before = { ...existing };
    Object.assign(existing, fields);
    recordAudit(db, { userId: ctx.user.id, action: "contract.service.update", entityType: "service_contract", entityId: existing.id, summary: `Sửa HĐ dịch vụ ${existing.contractNo}`, before, after: { ...existing } });
    return { ok: true, data: { id: existing.id } };
  }
  const sc: ServiceContract = { id: nextId("sc"), status: "draft", ...fields };
  db.serviceContracts.push(sc);
  recordAudit(db, { userId: ctx.user.id, action: "contract.service.create", entityType: "service_contract", entityId: sc.id, summary: `Thêm HĐ dịch vụ ${sc.contractNo} (nháp)`, before: null, after: sc });
  return { ok: true, data: { id: sc.id } };
}

/** Đưa HĐ nháp vào hiệu lực (cần văn bản chính đã duyệt) hoặc chấm dứt HĐ đang hiệu lực */
export function setServiceContractStatus(ctx: Ctx, id: ID, status: "active" | "terminated"): ActionResult {
  requirePerm(ctx, "contract.service.manage");
  const c = findService(ctx, id);
  if (status === "active") {
    if (c.status !== "draft") return { ok: false, error: "Chỉ hợp đồng nháp mới đưa vào hiệu lực." };
    if (!docsOf(ctx.db, { type: "service", id }).some((d) => d.kind === "main" && d.status === "approved")) return { ok: false, error: "Cần văn bản hợp đồng chính đã duyệt trước khi đưa vào hiệu lực." };
  } else if (c.status !== "active") return { ok: false, error: "Chỉ chấm dứt được hợp đồng đang hiệu lực." };
  const before = c.status;
  c.status = status;
  recordAudit(ctx.db, { userId: ctx.user.id, action: status === "active" ? "contract.service.activate" : "contract.service.terminate", entityType: "service_contract", entityId: id,
    summary: `${status === "active" ? "Đưa vào hiệu lực" : "Chấm dứt"} HĐ ${c.contractNo}`, before: { status: before }, after: { status } });
  return { ok: true, data: undefined };
}

export interface UploadMeta { title: string; kind: ContractDocKind }
function checkMeta(meta: UploadMeta): string | null {
  const t = meta.title.trim();
  if (t.length < 3 || t.length > 150) return "Tên văn bản từ 3 đến 150 ký tự.";
  if (meta.kind !== "main" && meta.kind !== "annex") return "Chọn loại văn bản.";
  return null;
}
function nextVersion(db: Db, t: ContractTarget, title: string): number {
  return Math.max(0, ...docsOf(db, t).filter((d) => d.title === title).map((d) => d.version)) + 1;
}
function pushUpload(ctx: Ctx, t: ContractTarget, info: { contractNo: string }, d: Omit<ContractDocument, "id" | "contractType" | "contractId" | "version" | "createdBy" | "createdAt" | "approvedBy" | "approvedAt" | "status" | "templateId" | "filledValues">): ContractDocument {
  const now = toIsoVn(ctx.now);
  const doc: ContractDocument = { ...d, id: nextId("cd"), contractType: t.type, contractId: t.id, version: nextVersion(ctx.db, t, d.title), templateId: null, filledValues: {},
    status: "approved", createdBy: ctx.user.id, createdAt: now, approvedBy: ctx.user.id, approvedAt: now };
  ctx.db.contractDocuments.push(doc);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contract.document.upload", entityType: t.type === "service" ? "service_contract" : "labor_contract", entityId: t.id,
    summary: `Tải lên "${doc.title}" v${doc.version} cho HĐ ${info.contractNo}`, before: null, after: { id: doc.id, source: doc.source, file: doc.file } });
  return doc;
}
const lowerExt = (name: string) => { const i = name.lastIndexOf("."); return i < 0 ? "" : name.slice(i).toLowerCase(); };

/** H1: tải Word lên → chuyển sang Markdown để xem và tìm. Văn bản tải lên là bản đã ký nên ghi nhận ngay. */
export function uploadWord(ctx: Ctx, t: ContractTarget, file: { name: string; bytes: Buffer }, meta: UploadMeta): ActionResult<{ id: ID; warnings: string[] }> {
  requirePerm(ctx, managePerm(t.type));
  const info = targetInfo(ctx, t);
  const bad = checkMeta(meta);
  if (bad) return { ok: false, error: bad };
  if (lowerExt(file.name) !== ".docx") return { ok: false, error: "Chỉ nhận tệp Word dạng .docx. Tệp .doc cũ cần lưu lại thành .docx trước." };
  if (file.bytes.length > DOCX_MAX_BYTES) return { ok: false, error: "Tệp Word tối đa 5 MB." };
  let converted: { markdown: string; warnings: string[] };
  try { converted = docxToMarkdown(file.bytes); } catch (e) {
    if (e instanceof DocxError) return { ok: false, error: e.message };
    return { ok: false, error: "Không đọc được tệp Word. Kiểm tra tệp có mở được trong Word không." };
  }
  const doc = pushUpload(ctx, t, info, { kind: meta.kind, source: "upload_word", title: meta.title.trim(), file: { name: file.name, sizeBytes: file.bytes.length, sha256: sha256Hex(file.bytes) },
    contentMarkdown: converted.markdown, warnings: converted.warnings });
  return { ok: true, data: { id: doc.id, warnings: doc.warnings } };
}

/** H2: bản scan chỉ lưu tên, cỡ, SHA-256; không đọc nội dung */
export function uploadScan(ctx: Ctx, t: ContractTarget, file: { name: string; bytes: Buffer }, meta: UploadMeta): ActionResult<{ id: ID }> {
  requirePerm(ctx, managePerm(t.type));
  const info = targetInfo(ctx, t);
  const bad = checkMeta(meta);
  if (bad) return { ok: false, error: bad };
  if (!(SCAN_EXTENSIONS as readonly string[]).includes(lowerExt(file.name))) return { ok: false, error: "Bản scan nhận PDF, JPG hoặc PNG." };
  if (file.bytes.length === 0) return { ok: false, error: "Tệp rỗng." };
  if (file.bytes.length > SCAN_MAX_BYTES) return { ok: false, error: "Bản scan tối đa 10 MB." };
  const doc = pushUpload(ctx, t, info, { kind: meta.kind, source: "upload_scan", title: meta.title.trim(), file: { name: file.name, sizeBytes: file.bytes.length, sha256: sha256Hex(file.bytes) },
    contentMarkdown: null, warnings: [] });
  return { ok: true, data: { id: doc.id } };
}

/** Chỗ điền còn trống trong nội dung đã điền */
export function missingPlaceholders(content: string | null): string[] {
  return content ? [...new Set([...content.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/g)].map((m) => m[1]!))] : [];
}

export function getDocument(ctx: Ctx, id: ID): DocumentDetail {
  requirePerm(ctx, "contract.read");
  const { db } = ctx;
  const doc = db.contractDocuments.find((d) => d.id === id);
  if (!doc) throw new NotFoundError("Không tìm thấy văn bản.");
  const t: ContractTarget = { type: doc.contractType, id: doc.contractId };
  const info = targetInfo(ctx, t);
  const missing = missingPlaceholders(doc.contentMarkdown);
  const manage = can(ctx.user, managePerm(t.type));
  const approveBlock = doc.status !== "draft" ? null
    : !manage ? "Bạn không có quyền duyệt văn bản này."
    : doc.createdBy === ctx.user.id ? SELF_APPROVE_MESSAGE
    : missing.length ? missingMessage(missing) : null;
  const tpl = doc.templateId ? db.contractTemplates.find((x) => x.id === doc.templateId) : undefined;
  return {
    doc, contract: { type: t.type, id: t.id, ...info, href: contractHref(t) }, templateName: tpl ? `${tpl.name} (v${tpl.version})` : null, missing,
    createdByName: userName(db, doc.createdBy), approvedByName: doc.approvedBy ? userName(db, doc.approvedBy) : null,
    activity: auditFor(db, "contract_document", id), userNames: userNames(db),
    can: { approve: doc.status === "draft" && manage, approveBlock, print: doc.contentMarkdown !== null && missing.length === 0 },
  };
}

export const missingMessage = (keys: string[]) => `Còn ${keys.length} chỗ chưa điền: ${keys.map((k) => `{{${k}}}`).join(", ")}`;

/** H5: duyệt văn bản soạn từ mẫu. Người duyệt khác người soạn, không còn chỗ trống */
export function approveDocument(ctx: Ctx, id: ID): ActionResult {
  const d = getDocument(ctx, id);
  requirePerm(ctx, managePerm(d.contract.type));
  if (d.doc.status !== "draft") return { ok: false, error: "Văn bản đã duyệt." };
  if (d.doc.createdBy === ctx.user.id) return { ok: false, error: SELF_APPROVE_MESSAGE };
  if (d.missing.length) return { ok: false, error: missingMessage(d.missing) };
  const doc = d.doc;
  doc.status = "approved"; doc.approvedBy = ctx.user.id; doc.approvedAt = toIsoVn(ctx.now);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "contract.document.approve", entityType: "contract_document", entityId: id, summary: `Duyệt "${doc.title}" v${doc.version} của HĐ ${d.contract.contractNo}`, before: { status: "draft" }, after: { status: "approved" } });
  return { ok: true, data: undefined };
}

/** Tab "Hợp đồng dịch vụ" của trang khách hàng (H9). null khi không có quyền xem HĐ dịch vụ */
export function contractsOfCustomer(ctx: Ctx, customerId: ID): ContractRow[] | null {
  if (!can(ctx.user, "contract.service.read")) return null;
  return listContracts(ctx, { tab: "dich-vu" }).filter((r) => ctx.db.serviceContracts.find((c) => c.id === r.id)?.customerId === customerId);
}

/** Phần Hợp đồng lao động trong hồ sơ nhân viên. Cần quyền xem thông tin nhạy cảm hoặc HĐ lao động */
export function laborContractsOf(ctx: Ctx, employeeId: ID): { rows: LaborContractRow[]; linkable: boolean } {
  if (!can(ctx.user, "employee.read_sensitive") && !can(ctx.user, "contract.labor.read")) throw new ForbiddenError();
  const today = toVnDate(ctx.now);
  return {
    linkable: can(ctx.user, "contract.labor.read"),
    rows: ctx.db.laborContracts.filter((c) => c.employeeId === employeeId).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)).map((c) => ({
      id: c.id, contractNo: c.contractNo, laborType: c.laborType, signedDate: c.signedDate, effectiveFrom: c.effectiveFrom, effectiveTo: c.effectiveTo,
      phase: laborPhase(c, today), documentCount: docsOf(ctx.db, { type: "labor", id: c.id }).length,
    })),
  };
}

/** Lựa chọn HĐ cho trang soạn từ mẫu: chỉ HĐ trong phạm vi và quyền */
export function contractOptions(ctx: Ctx, type: ContractType): { value: ID; label: string }[] {
  if (!can(ctx.user, managePerm(type))) return [];
  const rows = listContracts(ctx, { tab: type === "service" ? "dich-vu" : "lao-dong" }).filter((r) => r.phase !== "terminated" && r.phase !== "expired");
  return rows.map((r) => ({ value: r.id, label: `${r.contractNo} · ${r.partyName}` }));
}

/** Khách hàng trong phạm vi để gắn HĐ dịch vụ */
export function customerOptions(ctx: Ctx): { value: ID; label: string }[] {
  requirePerm(ctx, "contract.service.manage");
  return ctx.db.customers.filter((c) => c.status === "active" && inScope(ctx.user.scope, customerTarget(ctx.db, c.id))).map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }));
}

export { targetInfo as contractTargetInfo, docsOf as contractDocuments };
```

**Create** `tests/component/markdown-view.test.tsx`:

```tsx
// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownView } from "@/components/contract/markdown-view";

const MD = [
  "# HỢP ĐỒNG DỊCH VỤ",
  "## Điều 1. Nội dung",
  "Bên B cung cấp **02 bảo vệ** mỗi ca, *24/24*.",
  "- Mục tiêu A\n  - Cổng chính\n- Mục tiêu B",
  "| Hạng mục | Đơn giá |\n| --- | --- |\n| Ca ngày | 7.500.000 |",
  "<script>alert(1)</script>",
].join("\n\n");

describe("MarkdownView", () => {
  it("vẽ tiêu đề, đậm, nghiêng, danh sách lồng, bảng", () => {
    render(<MarkdownView markdown={MD} />);
    expect(screen.getByRole("heading", { level: 2, name: "HỢP ĐỒNG DỊCH VỤ" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Điều 1. Nội dung" })).toBeTruthy();
    expect(screen.getByText("02 bảo vệ").tagName).toBe("STRONG");
    expect(screen.getByText("24/24").tagName).toBe("EM");
    const lists = screen.getAllByRole("list");
    expect(lists).toHaveLength(2);
    expect(lists[0]!.contains(lists[1]!)).toBe(true);
    expect(screen.getByRole("columnheader", { name: "Đơn giá" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "7.500.000" })).toBeTruthy();
  });

  it("thẻ <script> trong nội dung hiện như chữ, không có dangerouslySetInnerHTML", () => {
    const { container } = render(<MarkdownView markdown={MD} />);
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getByText("<script>alert(1)</script>")).toBeTruthy();
    const src = readFileSync("src/components/contract/markdown-view.tsx", "utf8");
    expect(src).not.toContain("dangerouslySetInnerHTML");
  });
});
```

**Create** `tests/e2e/contracts.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { DOT3, IDS } from "@/lib/mock/fixtures";
import { sampleDocx } from "../unit/docx-fixture";
import { loginAs, resetData } from "./helpers";

const U = IDS.users;
test.beforeEach(async ({ request, page }) => {
  await resetData(request);
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
});

test("nhân sự tải .docx cho HĐ lao động → xem Markdown → tìm không dấu; kế toán gõ URL bị chặn", async ({ page }) => {
  await loginAs(page, U.hr);
  await page.goto("/hop-dong?tab=lao-dong");
  const first = page.getByRole("row").nth(1).getByRole("link").first();
  const contractNo = (await first.textContent())!.trim();
  await first.click();
  const url = page.url();
  await page.getByRole("button", { name: "Tải Word" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Tên văn bản").fill("Hợp đồng đã ký");
  await sheet.getByLabel(/Tệp Word/).setInputFiles({ name: "hdld-da-ky.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: sampleDocx() });
  await sheet.getByRole("button", { name: "Tải lên" }).click();
  await expect(page.getByText(/Đã tải lên và chuyển nội dung/)).toBeVisible();
  await page.getByRole("link", { name: "Hợp đồng đã ký · v1" }).click();
  await expect(page.getByLabel("Cảnh báo chuyển đổi")).toContainText("Bỏ qua 1 hình ảnh");
  const body = page.getByTestId("van-ban");
  await expect(body.getByRole("heading", { name: "HỢP ĐỒNG DỊCH VỤ BẢO VỆ" })).toBeVisible();
  await expect(body.getByRole("columnheader", { name: "Đơn giá" })).toBeVisible();

  await page.goto("/hop-dong?tab=lao-dong");
  await page.getByLabel("Tìm hợp đồng").fill("cong chinh");
  await page.getByRole("button", { name: "Tìm" }).click();
  await expect(page.getByRole("link", { name: contractNo })).toBeVisible();
  await expect(page.getByTestId("dong-khop").first()).toContainText("Cổng chính");

  await loginAs(page, U.accountant);
  await page.goto(url);
  await expect(page).toHaveURL(/\/khong-co-quyen/);
  await page.goto("/hop-dong");
  await expect(page.getByRole("link", { name: "HĐ lao động" })).toHaveCount(0);
});

test("quản lý soạn HĐ dịch vụ từ mẫu → để trống thì không duyệt được → điền → quản trị duyệt → in", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto(`/hop-dong/soan?mau=${DOT3.templates.service}&hd=${DOT3.serviceContracts.draft}`);
  await expect(page.getByTestId("khoa-ten_khach_hang")).toBeVisible();
  await page.getByLabel("Ngày ký").fill("20/12/2026");
  await page.getByRole("button", { name: "Xem lại" }).click();
  await expect(page.getByRole("status")).toContainText("{{gia_tri_hop_dong}}");
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page).toHaveURL(/\/hop-dong\/van-ban\//);
  await expect(page.getByTestId("chan-duyet")).toContainText("Người soạn không tự duyệt được");
  const draftUrl = page.url();

  await loginAs(page, U.admin);
  await page.goto(draftUrl);
  await expect(page.getByTestId("chan-duyet")).toContainText("Còn 1 chỗ chưa điền: {{gia_tri_hop_dong}}");
  await expect(page.getByRole("button", { name: "Duyệt văn bản" })).toHaveCount(0);

  await loginAs(page, U.managerHn);
  await page.goto(`/hop-dong/soan?mau=${DOT3.templates.service}&hd=${DOT3.serviceContracts.draft}`);
  await page.getByLabel("Ngày ký").fill("20/12/2026");
  await page.getByLabel("Giá trị hợp đồng").fill("540.000.000 ₫");
  await page.getByRole("button", { name: "Xem lại" }).click();
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await expect(page).toHaveURL(/\/hop-dong\/van-ban\//);
  const okUrl = page.url();

  await loginAs(page, U.admin);
  await page.goto(okUrl);
  await page.getByRole("button", { name: "Duyệt văn bản" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Duyệt" }).click();
  await expect(page.getByText("Đã duyệt văn bản")).toBeVisible();
  await page.getByRole("link", { name: "Bản in" }).click();
  await expect(page.getByTestId("van-ban")).toContainText("540.000.000");
  expect(await page.locator("article").innerText()).not.toContain("{{");
});

test("mở trang Hợp đồng khi có HĐ sắp hết hạn: tab Sắp hết hạn, đúng 1 thư nhắc mỗi HĐ, mở lại không sinh thêm", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto("/hop-dong");
  await expect(page.getByTestId("nhac-han")).toBeVisible();
  await page.getByRole("link", { name: /Sắp hết hạn/ }).click();
  const row = page.getByRole("row", { name: /HĐ dịch vụ/ });
  await expect(row).toHaveCount(1);
  await row.getByRole("link").first().click();
  const reminders = page.locator("#nhac-han").getByRole("row");
  await expect(reminders).toHaveCount(2);
  await page.goto("/hop-dong");
  await page.goto(`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}`);
  await expect(page.locator("#nhac-han").getByRole("row")).toHaveCount(2);
  await page.locator("#nhac-han").getByRole("button", { name: "Đã xử lý" }).click();
  await expect(page.getByText("Đã tắt nhắc hạn")).toBeVisible();
});

test("tab Hợp đồng dịch vụ của khách hàng liên kết sang Hợp đồng", async ({ page }) => {
  await loginAs(page, U.managerHn);
  await page.goto(`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}`);
  const contractNo = (await page.locator("h1").first().textContent())!.replace("HĐ ", "").trim();
  await page.locator("h1").first().locator("..").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/khach-hang\//);
  await page.getByRole("tab", { name: "Hợp đồng dịch vụ" }).click();
  await page.getByRole("link", { name: contractNo }).click();
  await expect(page).toHaveURL(new RegExp(`/hop-dong/dich-vu/${DOT3.serviceContracts.c1}$`));
});
```

**Modify** `tests/e2e/shell.spec.ts`:

```diff
--- a/apps/web/tests/e2e/shell.spec.ts
+++ b/apps/web/tests/e2e/shell.spec.ts
@@ -42,11 +42,13 @@ test("Ctrl+K mở tìm nhanh và điều hướng", async ({ page }) => {
   await expect(page).toHaveURL(/\/nhan-su$/);
 });
 
-test("trang module chưa làm hiển thị đợt dự kiến", async ({ page }) => {
+test("module Đợt 3 đã có màn, không còn trang đang xây dựng", async ({ page }) => {
   await loginAs(page, IDS.users.admin);
-  await page.goto("/phan-ca");
-  await expect(page.getByRole("heading", { name: "Phân ca" })).toBeVisible();
-  await expect(page.getByText("Màn này thuộc đợt 3")).toBeVisible();
+  for (const path of ["/phan-ca", "/luong", "/hop-dong"]) {
+    await page.goto(path);
+    await expect(page.locator("h1").first()).toBeVisible();
+    await expect(page.getByText(/Màn này thuộc đợt/)).toHaveCount(0);
+  }
 });
 
 test("chuyển giao diện tối", async ({ page }) => {
```

**Modify** `tests/e2e/visual-sweep.spec.ts`:

```diff
--- a/apps/web/tests/e2e/visual-sweep.spec.ts
+++ b/apps/web/tests/e2e/visual-sweep.spec.ts
@@ -1,7 +1,7 @@
 import AxeBuilder from "@axe-core/playwright";
 import { expect, test } from "@playwright/test";
 import { can } from "@/lib/domain/permissions";
-import { DEMO_TOKENS, DOT2, IDS } from "@/lib/mock/fixtures";
+import { DEMO_TOKENS, DOT2, DOT3, IDS } from "@/lib/mock/fixtures";
 import { loginAs, resetData } from "./helpers";
 import { seedNow } from "./seed-expect";
 
@@ -62,7 +62,16 @@ const ROUTES: { name: string; path: string; user: string | null; status?: number
   { name: "kh-khao-sat", path: `/s/${DEMO_TOKENS.surveyOpen}`, user: null, heading: /Đánh giá dịch vụ bảo vệ/ },
   { name: "kh-khao-sat-da-tra-loi", path: `/s/${DEMO_TOKENS.surveyAnswered}`, user: null, heading: /Cảm ơn Quý khách/ },
   { name: "kh-khao-sat-sai-link", path: "/s/link-khao-sat-khong-dung", user: null, status: 404, heading: /^Link không còn hiệu lực$/ },
-  { name: "dang-xay-dung", path: "/hop-dong", user: IDS.users.admin },
+  { name: "phan-ca", path: "/phan-ca", user: IDS.users.managerHn },
+  { name: "cham-cong", path: "/cham-cong", user: IDS.users.commanderS1 },
+  { name: "luong", path: "/luong", user: IDS.users.accountant },
+  { name: "luong-ky", path: "/luong/2026-11", user: IDS.users.accountant },
+  { name: "luong-cau-hinh", path: "/luong/cau-hinh", user: IDS.users.accountant },
+  { name: "hop-dong", path: "/hop-dong", user: IDS.users.admin },
+  { name: "hop-dong-dich-vu", path: `/hop-dong/dich-vu/${DOT3.serviceContracts.c2}`, user: IDS.users.managerHn },
+  { name: "hop-dong-soan", path: "/hop-dong/soan", user: IDS.users.managerHn },
+  { name: "hop-dong-mau", path: `/hop-dong/mau/${DOT3.templates.service}`, user: IDS.users.admin },
+  { name: "m-phieu-luong", path: "/m/phieu-luong", user: IDS.users.guardS1 },
   { name: "m-dang-nhap", path: "/m/dang-nhap", user: null, heading: /App tuần tra/ },
   { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
   { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
```

**Create** `tests/unit/contract-reminders.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { acknowledgeReminder, ensureContractReminders, myReminders } from "@/lib/data/contract-reminders";
import { NotFoundError } from "@/lib/data/errors";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Nhắc hạn hợp đồng (H7)", () => {
  it("lần đầu tạo 1 nhắc HĐ dịch vụ cho quản lý chi nhánh và 1 nhắc HĐ lao động cho nhân sự, mỗi nhắc một thư; lần hai không tạo thêm", () => {
    const db = getDb();
    expect(ensureContractReminders(ctxFor(U.admin))).toBe(2);
    expect(db.contractReminders.map((r) => [r.contractType, r.recipientUserId]).sort()).toEqual([["labor", U.hr], ["service", U.managerHn]]);
    const mails = db.outbox.filter((m) => m.kind === "contract_reminder");
    expect(mails).toHaveLength(2);
    expect(mails.map((m) => m.id).sort()).toEqual(db.contractReminders.map((r) => r.outboxId).sort());
    expect(ensureContractReminders(ctxFor(U.managerHn))).toBe(0);
    expect(db.outbox.filter((m) => m.kind === "contract_reminder")).toHaveLength(2);
  });

  it("người nhận thấy nhắc và bấm Đã xử lý; người khác không tắt được", () => {
    ensureContractReminders(ctxFor(U.admin));
    const mine = myReminders(ctxFor(U.hr));
    expect(mine).toHaveLength(1);
    expect(mine[0]!.href).toMatch(/^\/hop-dong\/lao-dong\//);
    expect(() => acknowledgeReminder(ctxFor(U.managerHn), mine[0]!.id)).toThrow(NotFoundError);
    expect(acknowledgeReminder(ctxFor(U.hr), mine[0]!.id).ok).toBe(true);
    expect(myReminders(ctxFor(U.hr))).toEqual([]);
    expect(ensureContractReminders(ctxFor(U.admin))).toBe(0);
  });
});
```

**Create** `tests/unit/contract-templates-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { approveTemplate, generateDocument, prefillValues, saveTemplateDraft } from "@/lib/data/contract-templates";
import { approveDocument, getDocument } from "@/lib/data/contracts";
import { ForbiddenError } from "@/lib/data/errors";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users, TP = DOT3.templates, SC = DOT3.serviceContracts;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Mẫu hợp đồng và soạn từ mẫu", () => {
  it("H4: sửa mẫu đã duyệt tạo v2 nháp; chỉ quản trị duyệt; v1 chuyển Ngừng dùng", () => {
    const db = getDb();
    const v1 = db.contractTemplates.find((t) => t.id === TP.labor)!;
    const body = `${v1.body}\nĐiều bổ sung: {{dieu_bo_sung}}\n`;
    const res = saveTemplateDraft(ctxFor(U.hr), { name: v1.name, body }, v1.id);
    expect(res).toMatchObject({ ok: true, data: { version: 2, created: true } });
    const v2 = db.contractTemplates.find((t) => res.ok && t.id === res.data.id)!;
    expect(v2).toMatchObject({ code: "TPL-HDLD", status: "draft" });
    expect(v2.placeholders).toContain("dieu_bo_sung");
    expect(v1.status).toBe("legal_approved");
    expect(v1.body).not.toContain("dieu_bo_sung");
    expect(saveTemplateDraft(ctxFor(U.hr), { name: v1.name, body }, v1.id)).toEqual({ ok: false, error: "Mẫu TPL-HDLD đang có bản nháp v2. Sửa bản nháp đó." });

    expect(() => approveTemplate(ctxFor(U.hr), v2.id)).toThrow(ForbiddenError);
    expect(approveTemplate(ctxFor(U.admin), v2.id).ok).toBe(true);
    expect(v2.status).toBe("legal_approved");
    expect(v1.status).toBe("retired");
  });

  it("H5: điền sẵn khóa hệ thống chỉ đọc; còn chỗ trống thì lưu nháp được nhưng không duyệt; người soạn không tự duyệt", () => {
    const mgr = ctxFor(U.managerHn);
    const pre = prefillValues(mgr, TP.service, { type: "service", id: SC.draft });
    const c01 = getDb().customers[0]!;
    expect(pre.find((p) => p.key === "ten_khach_hang")).toMatchObject({ value: c01.name, locked: true });
    expect(pre.find((p) => p.key === "gia_tri_hop_dong")).toMatchObject({ value: "", locked: false });

    const values = Object.fromEntries(pre.map((p) => [p.key, p.locked ? "ghi đè không được" : ""]));
    values.ngay_ky = "20/12/2026";
    const res = generateDocument(mgr, { templateId: TP.service, contractType: "service", contractId: SC.draft, values });
    expect(res).toMatchObject({ ok: true, data: { missing: ["gia_tri_hop_dong"] } });
    const id = res.ok ? res.data.id : "";
    const doc = getDb().contractDocuments.find((d) => d.id === id)!;
    expect(doc).toMatchObject({ source: "generated", status: "draft", kind: "main", templateId: TP.service });
    expect(doc.contentMarkdown).toContain(c01.name);
    expect(doc.contentMarkdown).not.toContain("ghi đè không được");

    expect(approveDocument(ctxFor(U.admin), id)).toEqual({ ok: false, error: "Còn 1 chỗ chưa điền: {{gia_tri_hop_dong}}" });
    expect(getDocument(ctxFor(U.admin), id).can.print).toBe(false);

    const ok = generateDocument(mgr, { templateId: TP.service, contractType: "service", contractId: SC.draft, values: { ...values, gia_tri_hop_dong: "500.000.000 ₫" } });
    const id2 = ok.ok ? ok.data.id : "";
    expect(ok.ok && ok.data.missing).toEqual([]);
    expect(approveDocument(mgr, id2)).toEqual({ ok: false, error: "Người soạn không tự duyệt được. Nhờ người khác duyệt." });
    expect(approveDocument(ctxFor(U.admin), id2).ok).toBe(true);
    const d2 = getDocument(ctxFor(U.admin), id2);
    expect(d2.doc.status).toBe("approved");
    expect(d2.can.print).toBe(true);
    expect(d2.doc.contentMarkdown).not.toContain("{{");
  });

  it("chỉ soạn được từ mẫu đã duyệt, đúng loại hợp đồng", () => {
    const mgr = ctxFor(U.managerHn);
    expect(() => prefillValues(mgr, TP.serviceDraft, { type: "service", id: SC.c1 })).toThrow("Chỉ soạn được từ mẫu đã duyệt pháp chế.");
    expect(() => prefillValues(mgr, TP.labor, { type: "service", id: SC.c1 })).toThrow("Mẫu không dùng cho loại hợp đồng này.");
    expect(() => generateDocument(ctxFor(U.accountant), { templateId: TP.service, contractType: "service", contractId: SC.c1, values: {} })).toThrow(ForbiddenError);
  });
});
```

**Create** `tests/unit/contracts-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { getLaborContract, getServiceContract, listContracts, setServiceContractStatus, uploadScan, uploadWord } from "@/lib/data/contracts";
import { ForbiddenError } from "@/lib/data/errors";
import { sha256Hex } from "@/lib/mock/photo";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { sampleDocx } from "./docx-fixture";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Hợp đồng: kho, tải lên, quyền", () => {
  it("H1: tải .docx → văn bản upload_word v1 có Markdown, cảnh báo ảnh, SHA-256 đúng; tệp sai bị chặn", () => {
    const ctx = ctxFor(U.hr);
    const lc = getDb().laborContracts.find((c) => c.status === "active")!;
    const bytes = sampleDocx();
    const res = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "hdld-ky.docx", bytes }, { title: "Hợp đồng đã ký", kind: "main" });
    expect(res.ok).toBe(true);
    const doc = getDb().contractDocuments.find((d) => res.ok && d.id === res.data.id)!;
    expect(doc).toMatchObject({ source: "upload_word", version: 1, status: "approved", contractType: "labor" });
    expect(doc.contentMarkdown).toContain("# HỢP ĐỒNG DỊCH VỤ BẢO VỆ");
    expect(doc.warnings).toEqual(["Bỏ qua 1 hình ảnh (xem ở tệp gốc)."]);
    expect(doc.file).toEqual({ name: "hdld-ky.docx", sizeBytes: bytes.length, sha256: sha256Hex(bytes) });

    const again = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "hdld-ky.docx", bytes }, { title: "Hợp đồng đã ký", kind: "main" });
    expect(again.ok && getDb().contractDocuments.find((d) => d.id === again.data.id)!.version).toBe(2);

    const big = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "lon.docx", bytes: Buffer.alloc(5 * 1024 * 1024 + 1) }, { title: "Tệp lớn", kind: "annex" });
    expect(big).toEqual({ ok: false, error: "Tệp Word tối đa 5 MB." });
    const notZip = uploadWord(ctx, { type: "labor", id: lc.id }, { name: "hong.docx", bytes: Buffer.from("không phải zip") }, { title: "Tệp hỏng", kind: "annex" });
    expect(notZip.ok).toBe(false);
    expect(!notZip.ok && notZip.error).toMatch(/tệp|Word/i);
    expect(uploadWord(ctx, { type: "labor", id: lc.id }, { name: "cu.doc", bytes }, { title: "Tệp cũ", kind: "annex" }).ok).toBe(false);
  });

  it("H2: bản scan chỉ lưu thông tin tệp, không có nội dung", () => {
    const ctx = ctxFor(U.managerHn);
    const bytes = Buffer.from("%PDF-1.4 demo");
    const res = uploadScan(ctx, { type: "service", id: DOT3.serviceContracts.c1 }, { name: "hd-ky.pdf", bytes }, { title: "Bản scan có chữ ký", kind: "main" });
    expect(res.ok).toBe(true);
    const doc = getDb().contractDocuments.find((d) => res.ok && d.id === res.data.id)!;
    expect(doc).toMatchObject({ source: "upload_scan", contentMarkdown: null, file: { name: "hd-ky.pdf", sizeBytes: bytes.length, sha256: sha256Hex(bytes) } });
    expect(uploadScan(ctx, { type: "service", id: DOT3.serviceContracts.c1 }, { name: "a.exe", bytes }, { title: "Tệp lạ", kind: "annex" })).toEqual({ ok: false, error: "Bản scan nhận PDF, JPG hoặc PNG." });
  });

  it("H6: tìm không dấu trong nội dung Markdown, có dòng ngữ cảnh", () => {
    const rows = listContracts(ctxFor(U.managerHn), { tab: "dich-vu", q: "dieu khoan thanh toan" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]!.match).toContain("điều khoản thanh toán");
    expect(listContracts(ctxFor(U.managerHn), { tab: "dich-vu", q: "khong co cum nay" })).toEqual([]);
  });

  it("H8: kế toán không thấy HĐ lao động ở danh sách, tìm kiếm hay chi tiết", () => {
    const ctx = ctxFor(U.accountant);
    const lc = getDb().laborContracts[0]!;
    expect(listContracts(ctx, { tab: "sap-het-han" }).some((r) => r.type === "labor")).toBe(false);
    expect(listContracts(ctx, { tab: "dich-vu", q: lc.contractNo }).some((r) => r.type === "labor")).toBe(false);
    expect(() => listContracts(ctx, { tab: "lao-dong" })).toThrow(ForbiddenError);
    expect(() => getLaborContract(ctx, lc.id)).toThrow(ForbiddenError);
    expect(listContracts(ctxFor(U.hr), { tab: "lao-dong", q: lc.contractNo }).map((r) => r.id)).toContain(lc.id);
    expect(() => getServiceContract(ctxFor(U.hr), DOT3.serviceContracts.c1)).toThrow(ForbiddenError);
  });

  it("H3: hết effectiveTo hôm qua thì hiện Hết hạn dù status còn active; sắp hết hạn tính từ ngày nhắc", () => {
    const db = getDb();
    const sc = db.serviceContracts.find((c) => c.id === DOT3.serviceContracts.c2)!;
    sc.effectiveTo = "2026-12-09";
    const ctx = ctxFor(U.admin);
    expect(getServiceContract(ctx, sc.id).phase).toBe("expired");
    expect(sc.status).toBe("active");
    expect(getServiceContract(ctx, DOT3.serviceContracts.c1).phase).toBe("expiring");
    const tab = listContracts(ctx, { tab: "sap-het-han" });
    expect(tab.map((r) => r.type).sort()).toEqual(["labor", "service"]);
  });

  it("đưa HĐ nháp vào hiệu lực cần văn bản chính đã duyệt", () => {
    const ctx = ctxFor(U.managerHn);
    expect(setServiceContractStatus(ctx, DOT3.serviceContracts.draft, "active")).toEqual({ ok: false, error: "Cần văn bản hợp đồng chính đã duyệt trước khi đưa vào hiệu lực." });
    uploadScan(ctx, { type: "service", id: DOT3.serviceContracts.draft }, { name: "ky.pdf", bytes: Buffer.from("x") }, { title: "Hợp đồng đã ký", kind: "main" });
    expect(setServiceContractStatus(ctx, DOT3.serviceContracts.draft, "active").ok).toBe(true);
    expect(getDb().audit.at(-1)!.action).toBe("contract.service.activate");
  });
});
```

**Create** `tests/unit/docx-fixture.ts`:

```ts
import { deflateRawSync } from "node:zlib";

/** Gói zip tối thiểu (không CRC, bộ đọc không kiểm CRC) để test không cần tệp mẫu */
export function zip(files: Record<string, string>, method: 0 | 8 = 8): Buffer {
  const locals: Buffer[] = [], centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text, "utf8"), data = method === 8 ? deflateRawSync(raw) : raw, fn = Buffer.from(name, "utf8");
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(fn.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(fn.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, fn, data); centrals.push(ch, fn);
    offset += 30 + fn.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
export const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
export const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
export const r = (text: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
export const STYLES = `<w:styles ${W}><w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="u2"><w:name w:val="heading 2"/></w:style></w:styles>`;
export const DOC = `<w:document ${W}><w:body>
${p(r("HỢP ĐỒNG DỊCH VỤ BẢO VỆ"), '<w:pStyle w:val="u1"/>')}
${p(r("Điều 1. Nội dung"), '<w:pStyle w:val="u2"/>')}
${p(r("Bên B cung cấp ") + r("02 bảo vệ", "<w:b/>") + r(" mỗi ca, ") + r("24/24", "<w:i/>") + r(" &amp; trực *liên tục*."))}
${p(r("Mục tiêu A"), "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>")}
${p(r("Cổng chính"), "<w:numPr><w:ilvl w:val=\"1\"/><w:numId w:val=\"1\"/></w:numPr>")}
<w:tbl><w:tr><w:tc>${p(r("Hạng mục"))}</w:tc><w:tc>${p(r("Đơn giá"))}</w:tc></w:tr><w:tr><w:tc>${p(r("Ca ngày"))}</w:tc><w:tc>${p(r("7.500.000 | tháng"))}</w:tc></w:tr></w:tbl>
${p("<w:r><w:drawing/></w:r>" + r("Ký tên"))}
<w:p/>
</w:body></w:document>`;

/** Tệp .docx mẫu đầy đủ (tiêu đề, đậm, danh sách, bảng, một ảnh) */
export function sampleDocx(): Buffer {
  return zip({ "word/document.xml": DOC, "word/styles.xml": STYLES });
}
```

**Modify** `tests/unit/docx-markdown.test.ts`:

```diff
--- a/apps/web/tests/unit/docx-markdown.test.ts
+++ b/apps/web/tests/unit/docx-markdown.test.ts
@@ -1,37 +1,7 @@
-import { deflateRawSync } from "node:zlib";
 import { describe, expect, it } from "vitest";
 import { DocxError, docxToMarkdown } from "@/lib/domain/docx-markdown";
 import { parseMarkdown, searchKey } from "@/lib/domain/markdown";
-
-/** Gói zip tối thiểu (không CRC, bộ đọc không kiểm CRC) để test không cần tệp mẫu */
-function zip(files: Record<string, string>, method: 0 | 8 = 8): Buffer {
-  const locals: Buffer[] = [], centrals: Buffer[] = [];
-  let offset = 0;
-  for (const [name, text] of Object.entries(files)) {
-    const raw = Buffer.from(text, "utf8"), data = method === 8 ? deflateRawSync(raw) : raw, fn = Buffer.from(name, "utf8");
-    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(fn.length, 26);
-    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(method, 10); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(fn.length, 28); ch.writeUInt32LE(offset, 42);
-    locals.push(lh, fn, data); centrals.push(ch, fn);
-    offset += 30 + fn.length + data.length;
-  }
-  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
-  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
-  return Buffer.concat([...locals, cd, end]);
-}
-const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
-const p = (inner: string, ppr = "") => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${inner}</w:p>`;
-const r = (text: string, rpr = "") => `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
-const STYLES = `<w:styles ${W}><w:style w:type="paragraph" w:styleId="u1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="u2"><w:name w:val="heading 2"/></w:style></w:styles>`;
-const DOC = `<w:document ${W}><w:body>
-${p(r("HỢP ĐỒNG DỊCH VỤ BẢO VỆ"), '<w:pStyle w:val="u1"/>')}
-${p(r("Điều 1. Nội dung"), '<w:pStyle w:val="u2"/>')}
-${p(r("Bên B cung cấp ") + r("02 bảo vệ", "<w:b/>") + r(" mỗi ca, ") + r("24/24", "<w:i/>") + r(" &amp; trực *liên tục*."))}
-${p(r("Mục tiêu A"), "<w:numPr><w:ilvl w:val=\"0\"/><w:numId w:val=\"1\"/></w:numPr>")}
-${p(r("Cổng chính"), "<w:numPr><w:ilvl w:val=\"1\"/><w:numId w:val=\"1\"/></w:numPr>")}
-<w:tbl><w:tr><w:tc>${p(r("Hạng mục"))}</w:tc><w:tc>${p(r("Đơn giá"))}</w:tc></w:tr><w:tr><w:tc>${p(r("Ca ngày"))}</w:tc><w:tc>${p(r("7.500.000 | tháng"))}</w:tc></w:tr></w:tbl>
-${p("<w:r><w:drawing/></w:r>" + r("Ký tên"))}
-<w:p/>
-</w:body></w:document>`;
+import { DOC, STYLES, zip } from "./docx-fixture";
 
 describe("docx → Markdown (Q-H1)", () => {
   it("giữ tiêu đề theo tên kiểu, đậm/nghiêng, danh sách, bảng; báo bỏ ảnh", () => {
```

---

### Task 7: Hệ thống

**Model gợi ý:** Sonnet. **Cổng e2e:** 3157. **Worktree:** `.superpowers/wt/d3-7`.

**Files:**
- Create: `src/lib/data/{users,audit-log}.ts`, `src/app/(admin)/he-thong/{nguoi-dung/page.tsx,nguoi-dung/[id]/page.tsx,nguoi-dung/actions.ts,vai-tro/page.tsx,audit-log/page.tsx,audit-log/diff-sheet.tsx,cai-dat/page.tsx,cai-dat/actions.ts}`
- Modify: giá trị mặc định ân hạn trong form lịch tuần tra (`src/components/patrol/schedule-form*.tsx`) đọc `getCompany(db).defaultGraceMinutes` qua prop từ trang
- Test: `tests/unit/{users-data,audit-log-data,settings-data}.test.ts`, `tests/e2e/system.spec.ts`

**Interfaces:**
- Consumes: `ROLE_LABEL`, `ROLE_PERMISSIONS`, `scopeOptions`, `getCompany`, `listHolidays`, schema `userSchema`, `companySchema`, `holidaySchema`, `shiftTemplateSchema`.
- Produces: `listUsers(ctx)`, `getUser(ctx, id)`, `createUser(ctx, input)`, `updateUser(ctx, id, input)`, `setUserLocked(ctx, id, locked)`, `roleMatrix(): { module: string; actions: { perm: Permission; label: string }[] }[]`, `listAudit(ctx, filter, page)`, `auditDiff(entry): { field: string; before: string; after: string; changed: boolean }[]`, `updateCompany(ctx, input)`, `saveBranch(ctx, id, input)`, `addHoliday`, `removeHoliday`, `saveShiftTemplate`, `setShiftTemplateActive`. Không module khác import.

- [x] **Step 1: Test data trượt**:
  1. (H-1) `createUser` trùng tên đăng nhập → lỗi; vai trò bảo vệ không gắn nhân viên → lỗi; nhân viên đã có tài khoản → lỗi.
  2. (H-2) đổi phạm vi `quanly.hn` sang chi nhánh HCM → `ctxFor` mới thấy mục tiêu HCM; audit `user.update` có `before.scope`/`after.scope`.
  3. (H-3) tự khóa mình → lỗi; khóa quản trị cuối cùng → lỗi; khóa `baove.s04` → `status = locked`.
  4. (H-6) `listAudit` lọc module `payroll` chỉ trả `action` bắt đầu `payroll.`; người không có `audit.read` → `ForbiddenError`; không có hàm sửa/xóa audit (kiểm `Object.keys` của module).
  5. (H-7) `updateCompany` đổi tên → `getCompany` trả tên mới; `removeHoliday` ngày đã qua → lỗi; `saveShiftTemplate` sửa giờ ca mẫu đã có ca dùng → lỗi "Ca mẫu đã dùng. Ngừng dùng và tạo ca mẫu mới."
  6. `auditDiff` đánh dấu đúng trường đổi với `before`/`after` lồng một cấp.
- [x] **Step 2: Cài đặt** hai file data + action cài đặt.
- [x] **Step 3: Trang** theo spec Đợt 3 mục 9 và spec tổng 6.9. Ma trận vai trò: bảng module × hành động, ô là dấu ✓ (`aria-label` "Có"/"Không"), chú thích "Quyền cố định trong bản demo." Audit log dùng `DataTable` phân trang 50 dòng, lọc qua nuqs.
- [x] **Step 4: E2E** `tests/e2e/system.spec.ts`: kịch bản "Phân quyền", "Khóa tài khoản", "Audit log", "Cài đặt" của spec Đợt 3 mục 10.2.
- [x] **Step 5: Gate (3157), commit** `feat(dot-3): hệ thống`.

#### Đã dựng: chệch khỏi plan

- Thêm `branchSchema` và `setBranchActive` (tắt chi nhánh, không xóa; chặn khi còn mục tiêu đang hoạt động).
- Hàm cài đặt nằm cả trong `src/lib/data/settings.ts`; không tách file mới.
- Chặn đăng nhập của tài khoản khóa đã có từ Task 1 (`userForSession`, `signIn`); Task 7 chỉ thêm màn khóa/mở khóa.
- Form người dùng là form riêng (không dùng `SchemaForm`) vì danh sách phạm vi đổi theo vai trò.
- Ma trận quyền chỉ đọc (đề xuất Q22, chờ duyệt). Audit log mở so sánh trước/sau bằng `?o=<id>`, trang bằng `?trang=`.
- Form lịch tuần tra lấy ân hạn mặc định từ Cài đặt (`defaultGraceMinutes`).

#### Code đầy đủ Task 7

Commit `0b97e9e` trên nhánh `feat/dot-3`. 18 file mới, 5 file sửa. File mới chép nguyên văn; file sửa ghi bằng diff so với trước task.

**Create** `src/app/(admin)/he-thong/actions.ts`:

```ts
"use server";
import { revalidatePath } from "next/cache";
import { withCtx } from "@/lib/data/action";
import type { ActionResult } from "@/lib/data/errors";
import { addHoliday, removeHoliday, saveBranch, saveShiftTemplate, setBranchActive, setShiftTemplateActive, updateCompany } from "@/lib/data/settings";
import { createUser, setUserLocked, updateUser } from "@/lib/data/users";

function done<T>(res: ActionResult<T>): ActionResult<T> {
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
export async function createUserAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => createUser(ctx, values))); }
export async function updateUserAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => updateUser(ctx, String(id), values))); }
export async function setUserLockedAction(id: string, locked: boolean) { return done(await withCtx((ctx) => setUserLocked(ctx, String(id), locked === true))); }

export async function updateCompanyAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => updateCompany(ctx, values))); }
export async function saveBranchAction(id: string, values: Record<string, unknown>) { return done(await withCtx((ctx) => saveBranch(ctx, String(id), values))); }
export async function setBranchActiveAction(id: string, active: boolean) { return done(await withCtx((ctx) => setBranchActive(ctx, String(id), active === true))); }
export async function addHolidayAction(values: Record<string, unknown>) { return done(await withCtx((ctx) => addHoliday(ctx, values))); }
export async function removeHolidayAction(date: string) { return done(await withCtx((ctx) => removeHoliday(ctx, String(date)))); }
export async function saveShiftTemplateAction(values: Record<string, unknown>, id?: string) { return done(await withCtx((ctx) => saveShiftTemplate(ctx, values, id ? String(id) : undefined))); }
export async function setShiftTemplateActiveAction(id: string, active: boolean) { return done(await withCtx((ctx) => setShiftTemplateActive(ctx, String(id), active === true))); }
```

**Create** `src/app/(admin)/he-thong/audit-log/diff-sheet.tsx`:

```tsx
"use client";
import { useLayoutEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { DiffRow } from "@/lib/data/audit-log";

/** Trước/sau theo từng trường của một dòng audit; trường đổi được đánh dấu. Mở bằng ?o=<id> */
export function AuditDiffSheet({ title, meta, rows }: { title: string; meta: string; rows: DiffRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }, []);
  const close = () => { const next = new URLSearchParams(sp.toString()); next.delete("o"); router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }); };
  return (
    <Sheet open onOpenChange={(o) => { if (!o) close(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(e) => { const el = opener.current; if (el?.isConnected) { e.preventDefault(); el.focus(); } }}>
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{meta}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">Thao tác này không ghi giá trị trước và sau.</p> : (
            <table className="w-full text-sm" data-testid="so-sanh">
              <caption className="sr-only">Giá trị trước và sau theo trường</caption>
              <thead><tr className="border-b text-left text-muted-foreground"><th scope="col" className="py-2 pr-2 font-medium">Trường</th><th scope="col" className="py-2 pr-2 font-medium">Trước</th><th scope="col" className="py-2 font-medium">Sau</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.field} className={`border-b align-top ${r.changed ? "bg-warning-bg" : ""}`} data-changed={r.changed || undefined}>
                    <th scope="row" className="py-2 pr-2 text-left font-mono text-[13px] font-normal">{r.field}{r.changed && <span className="ml-1 text-warning-fg">(đổi)</span>}</th>
                    <td className={`break-all py-2 pr-2 ${r.changed ? "text-muted-foreground line-through" : ""}`}>{r.before}</td>
                    <td className="break-all py-2">{r.after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

**Create** `src/app/(admin)/he-thong/audit-log/page.tsx`:

```tsx
import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { UrlDate, UrlSelect } from "@/components/patterns/url-filters";
import { Button } from "@/components/ui/button";
import { AUDIT_PAGE_SIZE, auditDiff, getAuditEntry, listAudit, type AuditFilter } from "@/lib/data/audit-log";
import { getCtx } from "@/lib/data/context";
import { formatDateTime } from "@/lib/domain/format";
import { AuditDiffSheet } from "./diff-sheet";

export const metadata = { title: "Audit log" };
type SP = { tu?: string; den?: string; nguoi?: string; module?: string; doi_tuong?: string; trang?: string; o?: string };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** H-6: chỉ đọc. Không có nút sửa hay xóa ở đâu cả */
export default async function AuditLogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = await getCtx("audit.read");
  const filter: AuditFilter = {
    from: sp.tu && ISO.test(sp.tu) ? sp.tu : "", to: sp.den && ISO.test(sp.den) ? sp.den : "",
    userId: sp.nguoi ?? "", module: sp.module ?? "", entityType: sp.doi_tuong ?? "",
  };
  const res = listAudit(ctx, filter, Number(sp.trang ?? 1));
  const entry = sp.o ? getAuditEntry(ctx, sp.o) : null;
  const base = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "o" && v) as [string, string][]);
  const hrefWith = (k: string, v: string) => { const q = new URLSearchParams(base); q.set(k, v); return `/he-thong/audit-log?${q}`; };
  const users = Object.fromEntries(res.options.users.map((u) => [u.value, u.label]));
  const first = res.total === 0 ? 0 : (res.page - 1) * AUDIT_PAGE_SIZE + 1;
  return (
    <>
      <PageHeader title="Audit log" description="Mọi thao tác thay đổi dữ liệu, mới nhất trước. Chỉ xem; không ai sửa hay xóa được." />
      <div className="flex flex-wrap items-end gap-3">
        <UrlDate param="tu" label="Từ ngày" value={filter.from ?? ""} />
        <UrlDate param="den" label="Đến ngày" value={filter.to ?? ""} />
        <UrlSelect param="nguoi" label="Người thao tác" value={filter.userId ?? ""} allLabel="Mọi người" options={res.options.users} />
        <UrlSelect param="module" label="Module" value={filter.module ?? ""} allLabel="Mọi module" options={res.options.modules} />
        <UrlSelect param="doi_tuong" label="Đối tượng" value={filter.entityType ?? ""} allLabel="Mọi đối tượng" options={res.options.entityTypes} />
        {base.size > 0 && <Button asChild variant="ghost"><Link href="/he-thong/audit-log">Xóa bộ lọc</Link></Button>}
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="dem-audit">
        {res.total === 0 ? "Không có dòng nào." : `Dòng ${first}–${first + res.rows.length - 1} trên ${res.total}`}
      </p>
      <SimpleTable caption="Nhật ký thao tác" empty="Không có thao tác nào khớp bộ lọc."
        columns={["Thời điểm", "Người", "Thao tác", "Đối tượng", "Nội dung"]}
        rows={res.rows.map((r) => ({ key: r.id, cells: [
          <span key="t" className="whitespace-nowrap tabular-nums">{formatDateTime(r.occurredAt)}</span>,
          r.userName,
          <span key="a" className="font-mono text-[13px]">{r.action}</span>,
          <span key="e" className="font-mono text-[13px]">{r.entityType}:{r.entityId}</span>,
          r.hasDiff ? <Link key="s" scroll={false} className="text-accent-foreground hover:underline" href={hrefWith("o", r.id)}>{r.summary}</Link> : r.summary,
        ] }))} />
      {res.pages > 1 && (
        <nav aria-label="Trang audit log" className="flex items-center justify-between gap-2 text-sm">
          {res.page > 1 ? <Button asChild variant="outline" size="sm"><Link href={hrefWith("trang", String(res.page - 1))}>Trang trước</Link></Button> : <span />}
          <span>Trang {res.page}/{res.pages}</span>
          {res.page < res.pages ? <Button asChild variant="outline" size="sm"><Link href={hrefWith("trang", String(res.page + 1))}>Trang sau</Link></Button> : <span />}
        </nav>
      )}
      {entry && <AuditDiffSheet title={entry.summary} rows={auditDiff(entry)}
        meta={`${formatDateTime(entry.occurredAt)} · ${entry.userId ? users[entry.userId] ?? entry.userId : "Hệ thống"} · ${entry.action}`} />}
    </>
  );
}
```

**Create** `src/app/(admin)/he-thong/cai-dat/page.tsx`:

```tsx
import { PageHeader } from "@/components/patterns/page-header";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { DOC_KIND_LABEL } from "@/components/contract/contract-status";
import { getCtx } from "@/lib/data/context";
import { SCAN_EXTENSIONS } from "@/lib/data/contracts";
import { settingsView } from "@/lib/data/settings";
import { formatDate } from "@/lib/domain/format";
import { INCIDENT_TYPES } from "@/lib/domain/incident";
import {
  BranchActiveButton, BranchDialog, CompanyDialog, HolidayDialog, RemoveHolidayButton, ShiftTemplateActiveButton, ShiftTemplateDialog,
} from "./settings-actions";

export const metadata = { title: "Cài đặt" };

/** H-7: cài đặt chung. Không xóa chi nhánh hay ca mẫu, chỉ tắt */
export default async function SettingsPage() {
  const ctx = await getCtx("system.admin");
  const v = settingsView(ctx);
  return (
    <>
      <PageHeader title="Cài đặt" description="Thông tin công ty, chi nhánh, ca mẫu, ngày lễ và các danh mục dùng chung. Mọi thay đổi ghi vào Audit log." />
      <SectionCard id="cong-ty" title="Thông tin công ty" action={<CompanyDialog defaults={v.company} />}>
        <DefinitionList items={[
          { label: "Tên công ty", value: v.company.name },
          { label: "Hotline", value: v.company.hotline },
          { label: "Ân hạn tuần tra mặc định", value: `${v.company.defaultGraceMinutes} phút` },
        ]} />
      </SectionCard>
      <SectionCard id="chi-nhanh" title="Chi nhánh">
        <SimpleTable caption="Chi nhánh" empty="Chưa có chi nhánh." columns={["Mã", "Tên", "Địa chỉ", "Điện thoại", "Mục tiêu", "Trạng thái", ""]}
          rows={v.branches.map((b) => ({ key: b.id, cells: [
            <span key="c" className="font-mono">{b.code}</span>, b.name, b.address, b.phone, String(b.siteCount),
            <StatusChip key="s" tone={b.active ? "on-time" : "missed"} label={b.active ? "Đang dùng" : "Đã tắt"} />,
            <span key="a" className="flex justify-end gap-1"><BranchDialog branch={b} /><BranchActiveButton id={b.id} name={b.name} active={b.active} /></span>,
          ] }))} />
      </SectionCard>
      <SectionCard id="ca-mau" title="Ca mẫu" description="Dùng khi xếp lịch và đặt định mức. Ca đã dùng chỉ đổi được tên." action={<ShiftTemplateDialog />}>
        <SimpleTable caption="Ca mẫu" empty="Chưa có ca mẫu." columns={["Mã", "Tên", "Giờ", "Nghỉ", "Đang dùng ở", "Trạng thái", ""]}
          rows={v.shiftTemplates.map((t) => ({ key: t.id, cells: [
            <span key="c" className="font-mono">{t.code}</span>, t.name,
            <span key="g" className="whitespace-nowrap tabular-nums">{t.startTime}–{t.endTime}{t.isOvernight ? " (qua đêm)" : ""}</span>,
            `${t.breakMinutes} phút`, t.usedCount ? `${t.usedCount} ca và định mức` : "Chưa dùng",
            <StatusChip key="s" tone={t.active ? "on-time" : "missed"} label={t.active ? "Đang dùng" : "Ngừng dùng"} />,
            <span key="a" className="flex justify-end gap-1">
              <ShiftTemplateDialog edit={{ id: t.id, code: t.code, name: t.name, startTime: t.startTime, endTime: t.endTime, breakMinutes: t.breakMinutes, used: t.usedCount > 0 }} />
              <ShiftTemplateActiveButton id={t.id} code={t.code} active={t.active} />
            </span>,
          ] }))} />
      </SectionCard>
      <SectionCard id="ngay-le" title="Ngày lễ" description="Giờ làm vào ngày lễ tính hệ số lễ. Ngày đã qua không xóa được vì công đã tính theo ngày đó." action={<HolidayDialog />}>
        <SimpleTable caption="Ngày lễ" empty="Chưa có ngày lễ." columns={["Ngày", "Tên", ""]}
          rows={v.holidays.map((h) => ({ key: h.date, cells: [
            <span key="d" className="tabular-nums">{formatDate(h.date)}</span>, h.name,
            h.past ? <span key="a" className="text-[13px] text-muted-foreground">Đã qua</span> : <span key="a" className="flex justify-end"><RemoveHolidayButton date={h.date} label={formatDate(h.date)} /></span>,
          ] }))} />
      </SectionCard>
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Loại sự cố" description="Cố định trong bản demo.">
          <ul className="list-disc space-y-1 pl-5 text-sm">{INCIDENT_TYPES.map((t) => <li key={t}>{t}</li>)}</ul>
        </SectionCard>
        <SectionCard title="Loại văn bản hợp đồng" description="Cố định trong bản demo.">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {Object.values(DOC_KIND_LABEL).map((l) => <li key={l}>{l}</li>)}
            <li>Bản scan: {SCAN_EXTENSIONS.map((e) => e.slice(1).toUpperCase()).join(", ")}</li>
          </ul>
        </SectionCard>
        <SectionCard title="Loại thư gửi đi" description="Thư mô phỏng, không gửi thật.">
          <ul className="space-y-1 text-sm">{v.outboxKinds.map((k) => <li key={k.kind} className="flex justify-between gap-2"><span>{k.label}</span><span className="tabular-nums text-muted-foreground">{k.count} thư</span></li>)}</ul>
        </SectionCard>
      </div>
    </>
  );
}
```

**Create** `src/app/(admin)/he-thong/cai-dat/settings-actions.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { FormDialog } from "@/components/patterns/form-dialog";
import { SchemaForm } from "@/components/patterns/schema-form";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/data/errors";
import {
  addHolidayAction, removeHolidayAction, saveBranchAction, saveShiftTemplateAction, setBranchActiveAction, setShiftTemplateActiveAction, updateCompanyAction,
} from "../actions";

function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, ok: string) => start(async () => {
    const res = await fn();
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(ok);
    router.refresh();
  });
  return { pending, run };
}

export function CompanyDialog({ defaults }: { defaults: { name: string; hotline: string; defaultGraceMinutes: number } }) {
  return (
    <FormDialog title="Sửa thông tin công ty" description="Tên và hotline hiện trên báo cáo gửi khách, phiếu lương và thư mời khảo sát."
      trigger={<Button variant="outline"><Pencil aria-hidden className="size-4" />Sửa</Button>}>
      <SchemaForm schemaKey="company" submitLabel="Lưu" successMessage="Đã lưu thông tin công ty" action={(v) => updateCompanyAction(v)}
        defaults={{ ...defaults, defaultGraceMinutes: String(defaults.defaultGraceMinutes) }}
        fields={[
          { name: "name", label: "Tên công ty", type: "text", required: true, span: 6 },
          { name: "hotline", label: "Hotline", type: "tel", required: true, inputMode: "tel" },
          { name: "defaultGraceMinutes", label: "Ân hạn tuần tra mặc định (phút)", type: "number", required: true, inputMode: "numeric", hint: "Điền sẵn khi thêm lịch tuần tra mới. Lịch đã có giữ nguyên." },
        ]} />
    </FormDialog>
  );
}

export function BranchDialog({ branch }: { branch: { id: string; code: string; name: string; address: string; phone: string } }) {
  return (
    <FormDialog title={`Sửa chi nhánh ${branch.code}`} trigger={<Button size="sm" variant="ghost" aria-label={`Sửa chi nhánh ${branch.name}`}><Pencil aria-hidden className="size-4" />Sửa</Button>}>
      <SchemaForm schemaKey="branch" submitLabel="Lưu" successMessage="Đã lưu chi nhánh" action={(v) => saveBranchAction(branch.id, v)}
        defaults={{ name: branch.name, address: branch.address, phone: branch.phone }}
        fields={[
          { name: "name", label: "Tên chi nhánh", type: "text", required: true, span: 6 },
          { name: "address", label: "Địa chỉ", type: "text", required: true, span: 6 },
          { name: "phone", label: "Điện thoại", type: "tel", required: true, inputMode: "tel" },
        ]} />
    </FormDialog>
  );
}

export function BranchActiveButton({ id, name, active }: { id: string; name: string; active: boolean }) {
  const { pending, run } = useRun();
  if (active) return (
    <ConfirmDialog title={`Tắt chi nhánh ${name}?`} description="Chi nhánh tắt không chọn được cho tài khoản và khách hàng mới. Dữ liệu cũ giữ nguyên." confirmLabel="Tắt chi nhánh"
      trigger={<Button size="sm" variant="ghost" disabled={pending}>Tắt</Button>} onConfirm={() => run(() => setBranchActiveAction(id, false), `Đã tắt ${name}`)} />
  );
  return <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setBranchActiveAction(id, true), `Đã bật ${name}`)}>Bật lại</Button>;
}

export function ShiftTemplateDialog({ edit }: { edit?: { id: string; code: string; name: string; startTime: string; endTime: string; breakMinutes: number; used: boolean } }) {
  return (
    <FormDialog title={edit ? `Sửa ca mẫu ${edit.code}` : "Thêm ca mẫu"}
      description={edit?.used ? "Ca mẫu đã dùng trong lịch hoặc định mức: chỉ đổi được tên. Muốn đổi giờ thì ngừng dùng ca này và tạo ca mẫu mới." : "Giờ kết thúc nhỏ hơn giờ bắt đầu là ca qua đêm."}
      trigger={edit ? <Button size="sm" variant="ghost" aria-label={`Sửa ca mẫu ${edit.code}`}><Pencil aria-hidden className="size-4" />Sửa</Button> : <Button variant="outline"><Plus aria-hidden className="size-4" />Thêm ca mẫu</Button>}>
      <SchemaForm schemaKey="shiftTemplate" submitLabel={edit ? "Lưu" : "Thêm ca mẫu"} successMessage={edit ? "Đã lưu ca mẫu" : "Đã thêm ca mẫu"}
        action={(v) => saveShiftTemplateAction(v, edit?.id)}
        defaults={edit ? { code: edit.code, name: edit.name, startTime: edit.startTime, endTime: edit.endTime, breakMinutes: String(edit.breakMinutes) } : { code: "", name: "", startTime: "", endTime: "", breakMinutes: "0" }}
        fields={[
          ...(edit ? [] : [{ name: "code", label: "Mã ca", type: "text" as const, required: true, hint: "Ví dụ CA-N12" }]),
          { name: "name", label: "Tên ca", type: "text", required: true, span: edit ? 6 : 3 },
          { name: "startTime", label: "Giờ bắt đầu", type: "text", required: true, inputMode: "numeric", hint: "HH:mm", span: 2 },
          { name: "endTime", label: "Giờ kết thúc", type: "text", required: true, inputMode: "numeric", hint: "HH:mm", span: 2 },
          { name: "breakMinutes", label: "Nghỉ giữa ca (phút)", type: "number", required: true, inputMode: "numeric", span: 2 },
        ]} />
    </FormDialog>
  );
}

export function ShiftTemplateActiveButton({ id, code, active }: { id: string; code: string; active: boolean }) {
  const { pending, run } = useRun();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setShiftTemplateActiveAction(id, !active), active ? `Đã ngừng dùng ${code}` : `Đã dùng lại ${code}`)}>
      {active ? "Ngừng dùng" : "Dùng lại"}
    </Button>
  );
}

export function HolidayDialog() {
  return (
    <FormDialog title="Thêm ngày lễ" description="Chỉ thêm ngày trong tương lai. Giờ làm ngày lễ được tính hệ số lễ."
      trigger={<Button variant="outline"><Plus aria-hidden className="size-4" />Thêm ngày lễ</Button>}>
      <SchemaForm schemaKey="holiday" submitLabel="Thêm" successMessage="Đã thêm ngày lễ" action={(v) => addHolidayAction(v)} defaults={{ date: "", name: "" }}
        fields={[{ name: "date", label: "Ngày", type: "date", required: true }, { name: "name", label: "Tên ngày lễ", type: "text", required: true }]} />
    </FormDialog>
  );
}

export function RemoveHolidayButton({ date, label }: { date: string; label: string }) {
  const { pending, run } = useRun();
  return (
    <ConfirmDialog title={`Xóa ngày lễ ${label}?`} description="Ngày này sẽ tính công như ngày thường." confirmLabel="Xóa" destructive
      trigger={<Button size="sm" variant="ghost" disabled={pending} aria-label={`Xóa ngày lễ ${label}`}><Trash2 aria-hidden className="size-4" />Xóa</Button>}
      onConfirm={() => run(() => removeHolidayAction(date), "Đã xóa ngày lễ")} />
  );
}
```

**Create** `src/app/(admin)/he-thong/nguoi-dung/[id]/page.tsx`:

```tsx
import Link from "next/link";
import { ActivityTimeline } from "@/components/patterns/activity-timeline";
import { PageHeader } from "@/components/patterns/page-header";
import { DefinitionList, SectionCard } from "@/components/patterns/section-card";
import { StatusChip } from "@/components/patterns/status-chip";
import { getCtx } from "@/lib/data/context";
import { guardPage } from "@/lib/data/page-guard";
import { getUser, userFormOptions } from "@/lib/data/users";
import { formatDateTime } from "@/lib/domain/format";
import { scopeKey } from "@/lib/domain/permissions";
import { USER_STATUS_META, userFormProps } from "../../user-options";
import { LockButton, UserDialog } from "../user-actions";

export const metadata = { title: "Tài khoản" };

export default async function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCtx("system.admin");
  const d = guardPage(() => getUser(ctx, id));
  const u = d.user, r = d.row;
  return (
    <>
      <PageHeader title={r.displayName} description={`Tài khoản ${r.username}`}
        actions={<div className="flex flex-wrap items-start gap-2">
          <UserDialog id={u.id} opts={userFormProps(userFormOptions(ctx, u.id))}
            defaults={{ username: u.username, displayName: u.displayName, role: u.role, scopeKey: scopeKey(u.scope), employeeId: u.employeeId ?? "" }} />
          <LockButton id={u.id} username={u.username} locked={u.status === "locked"} block={d.can.lockBlock} />
        </div>} />
      <p><Link className="text-sm text-accent-foreground hover:underline" href="/he-thong/nguoi-dung">← Danh sách người dùng</Link></p>
      <SectionCard title="Thông tin tài khoản">
        <DefinitionList items={[
          { label: "Trạng thái", value: <StatusChip {...USER_STATUS_META[r.status]} /> },
          { label: "Tên đăng nhập", value: r.username, mono: true },
          { label: "Vai trò", value: <Link className="text-accent-foreground hover:underline" href={`/he-thong/vai-tro#${u.role}`}>{r.roleLabel}</Link> },
          { label: "Phạm vi", value: r.scopeLabel },
          { label: "Nhân viên", value: r.employee ? <Link className="text-accent-foreground hover:underline" href={`/nhan-su/${r.employee.id}`}>{r.employee.code} · {r.employee.name}</Link> : "Không gắn" },
          { label: "Đăng nhập gần nhất", value: r.lastLoginAt ? formatDateTime(r.lastLoginAt) : "Chưa đăng nhập" },
        ]} />
      </SectionCard>
      <SectionCard title="Nhật ký tài khoản" description="Tạo, sửa, khóa và mở khóa. Xem đủ ở Audit log.">
        <ActivityTimeline entries={d.activity} users={d.userNames} />
      </SectionCard>
    </>
  );
}
```

**Create** `src/app/(admin)/he-thong/nguoi-dung/page.tsx`:

```tsx
import Link from "next/link";
import { PageHeader } from "@/components/patterns/page-header";
import { SimpleTable } from "@/components/patterns/simple-table";
import { StatusChip } from "@/components/patterns/status-chip";
import { UrlSelect } from "@/components/patterns/url-filters";
import { getCtx } from "@/lib/data/context";
import { listUsers, ROLE_ORDER, userFormOptions } from "@/lib/data/users";
import { formatDateTime } from "@/lib/domain/format";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { UserRoleTabs } from "../system-tabs";
import { USER_STATUS_META, userFormProps } from "../user-options";
import { UserDialog } from "./user-actions";

export const metadata = { title: "Người dùng" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ vai?: string; tt?: string }> }) {
  const sp = await searchParams;
  const ctx = await getCtx("system.admin");
  const role = ROLE_ORDER.includes(sp.vai as never) ? sp.vai! : "";
  const status = sp.tt === "active" || sp.tt === "locked" ? sp.tt : "";
  const rows = listUsers(ctx, { role, status });
  return (
    <>
      <PageHeader title="Người dùng & phân quyền" description="Tài khoản đăng nhập, vai trò và phạm vi dữ liệu. Không xóa tài khoản: khóa để chặn đăng nhập."
        actions={<UserDialog opts={userFormProps(userFormOptions(ctx))} />} />
      <UserRoleTabs active="nguoi-dung" />
      <div className="flex flex-wrap gap-3">
        <UrlSelect param="vai" label="Vai trò" value={role} allLabel="Mọi vai trò" options={ROLE_ORDER.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
        <UrlSelect param="tt" label="Trạng thái" value={status} allLabel="Mọi trạng thái" options={[{ value: "active", label: "Hoạt động" }, { value: "locked", label: "Đã khóa" }]} />
      </div>
      <SimpleTable caption="Danh sách người dùng" empty="Không có tài khoản nào khớp bộ lọc."
        columns={["Tài khoản", "Vai trò", "Phạm vi", "Nhân viên", "Đăng nhập gần nhất", "Trạng thái"]}
        rows={rows.map((u) => ({ key: u.id, cells: [
          <span key="u" className="grid gap-0.5">
            <Link className="font-medium text-accent-foreground hover:underline" href={`/he-thong/nguoi-dung/${u.id}`}>{u.displayName}</Link>
            <span className="font-mono text-[13px] text-muted-foreground">{u.username}</span>
          </span>,
          u.roleLabel, u.scopeLabel,
          u.employee ? <Link key="e" className="text-accent-foreground hover:underline" href={`/nhan-su/${u.employee.id}`}>{u.employee.code} · {u.employee.name}</Link> : "—",
          <span key="l" className="whitespace-nowrap tabular-nums">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Chưa đăng nhập"}</span>,
          <StatusChip key="s" {...USER_STATUS_META[u.status]} />,
        ] }))} />
    </>
  );
}
```

**Create** `src/app/(admin)/he-thong/nguoi-dung/user-actions.tsx`:

```tsx
"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Lock, LockOpen, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/patterns/confirm-dialog";
import { Field } from "@/components/patterns/field";
import { FormDialog } from "@/components/patterns/form-dialog";
import { useFormHost } from "@/components/patterns/form-host";
import { applyServerErrors, selectClass } from "@/components/patterns/schema-form";
import { useUnsavedWarning } from "@/components/patterns/use-unsaved-warning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { userSchema } from "@/lib/domain/dot3-schemas";
import type { RoleCode } from "@/lib/domain/types";
import { createUserAction, setUserLockedAction, updateUserAction } from "../actions";

type Opt = { value: string; label: string };
export interface UserFormProps {
  roles: { value: RoleCode; label: string; scopeType: "company" | "branch" | "site" }[];
  scopes: { company: Opt[]; branch: Opt[]; site: Opt[] };
  employees: Opt[];
}
export interface UserDefaults { username: string; displayName: string; role: RoleCode | ""; scopeKey: string; employeeId: string }
const ORDER = ["username", "displayName", "role", "scopeKey", "employeeId"];

/** Form người dùng: danh sách phạm vi đổi theo vai trò (H-1). Đăng nhập demo không dùng mật khẩu */
function UserForm({ id, defaults, opts }: { id?: string; defaults: UserDefaults; opts: UserFormProps }) {
  const router = useRouter();
  const { close } = useFormHost();
  const [pending, start] = useTransition();
  const form = useForm<FieldValues>({ resolver: zodResolver(userSchema as never) as unknown as Resolver<FieldValues>, defaultValues: defaults });
  useUnsavedWarning(form.formState.isDirty && !pending);
  const role = useWatch({ control: form.control, name: "role" }) as RoleCode | "";
  const scopeType = opts.roles.find((r) => r.value === role)?.scopeType;
  const scopeOptions = scopeType ? opts.scopes[scopeType] : [];
  const err = (k: string) => form.formState.errors[k]?.message as string | undefined;
  const aria = (k: string) => ({ "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-loi` : undefined });
  const roleField = form.register("role", {
    onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
      const t = opts.roles.find((r) => r.value === e.target.value)?.scopeType;
      const list = t ? opts.scopes[t] : [];
      const cur = form.getValues("scopeKey") as string;
      if (!list.some((o) => o.value === cur)) form.setValue("scopeKey", list.length === 1 ? list[0]!.value : "", { shouldDirty: true });
    },
  });
  const onSubmit = form.handleSubmit(() => start(async () => {
    const values = form.getValues();
    const res = id ? await updateUserAction(id, values) : await createUserAction(values);
    if (!res.ok) { if (res.fieldErrors) applyServerErrors(form, res.fieldErrors, ORDER); else toast.error(res.error); return; }
    toast.success(id ? "Đã lưu tài khoản. Quyền mới có hiệu lực ở lần tải trang kế tiếp." : "Đã tạo tài khoản");
    form.reset(values);
    close();
    if (!id && res.data && typeof res.data === "object" && "id" in res.data) router.push(`/he-thong/nguoi-dung/${(res.data as { id: string }).id}`);
    else router.refresh();
  }));
  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-6 gap-4">
      <div className="col-span-6 sm:col-span-3"><Field label="Tên đăng nhập" htmlFor="username" required error={err("username")} hint={id ? "Không đổi được tên đăng nhập." : "Chữ thường không dấu, số, dấu chấm."}>
        <Input id="username" autoComplete="off" readOnly={!!id} {...aria("username")} {...form.register("username")} />
      </Field></div>
      <div className="col-span-6 sm:col-span-3"><Field label="Tên hiển thị" htmlFor="displayName" required error={err("displayName")}>
        <Input id="displayName" autoComplete="off" {...aria("displayName")} {...form.register("displayName")} />
      </Field></div>
      <div className="col-span-6 sm:col-span-3"><Field label="Vai trò" htmlFor="role" required error={err("role")}>
        <select id="role" className={selectClass} {...aria("role")} {...roleField}>
          <option value="">Chọn…</option>
          {opts.roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </Field></div>
      <div className="col-span-6 sm:col-span-3"><Field label="Phạm vi" htmlFor="scopeKey" required error={err("scopeKey")} hint={role ? undefined : "Chọn vai trò trước."}>
        <select id="scopeKey" className={selectClass} disabled={!role} {...aria("scopeKey")} {...form.register("scopeKey")}>
          <option value="">Chọn…</option>
          {scopeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field></div>
      <div className="col-span-6"><Field label="Hồ sơ nhân viên" htmlFor="employeeId" required={role === "guard" || role === "site_commander"} error={err("employeeId")}
        hint="Bắt buộc với chỉ huy và bảo vệ. Chỉ hiện nhân viên đang làm việc chưa có tài khoản.">
        <select id="employeeId" className={selectClass} {...aria("employeeId")} {...form.register("employeeId")}>
          <option value="">Không gắn</option>
          {opts.employees.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field></div>
      <div className="col-span-6 flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" disabled={pending} onClick={() => { form.reset(defaults); close(); }}>Hủy</Button>
        <Button type="submit" disabled={pending}>{pending && <Loader2 aria-hidden className="size-4 animate-spin" />}{id ? "Lưu thay đổi" : "Tạo tài khoản"}</Button>
      </div>
    </form>
  );
}

export function UserDialog({ id, defaults, opts }: { id?: string; defaults?: UserDefaults; opts: UserFormProps }) {
  return (
    <FormDialog title={id ? "Sửa tài khoản" : "Thêm người dùng"} size="sheet"
      description={id ? "Đổi vai trò hoặc phạm vi có hiệu lực ở lần tải trang kế tiếp của người đó." : "Bản demo đăng nhập bằng cách chọn tài khoản, không có mật khẩu."}
      trigger={id ? <Button variant="outline"><Pencil aria-hidden className="size-4" />Sửa</Button> : <Button><Plus aria-hidden className="size-4" />Thêm người dùng</Button>}>
      <UserForm id={id} opts={opts} defaults={defaults ?? { username: "", displayName: "", role: "", scopeKey: "", employeeId: "" }} />
    </FormDialog>
  );
}

export function LockButton({ id, username, locked, block }: { id: string; username: string; locked: boolean; block: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (lock: boolean) => start(async () => {
    const res = await setUserLockedAction(id, lock);
    if (!res.ok) { toast.error(res.error); return; }
    toast.success(lock ? `Đã khóa ${username}` : `Đã mở khóa ${username}`);
    router.refresh();
  });
  if (locked) return <Button variant="outline" disabled={pending} onClick={() => run(false)}><LockOpen aria-hidden className="size-4" />Mở khóa</Button>;
  if (block) return (
    <span className="grid gap-1">
      <Button variant="outline" disabled aria-describedby="khoa-ly-do"><Lock aria-hidden className="size-4" />Khóa tài khoản</Button>
      <span id="khoa-ly-do" className="text-[13px] text-muted-foreground">{block}</span>
    </span>
  );
  return (
    <ConfirmDialog title={`Khóa tài khoản ${username}?`} description="Người này bị đưa về trang đăng nhập ở thao tác kế tiếp và không đăng nhập lại được cho tới khi mở khóa." confirmLabel="Khóa" destructive
      trigger={<Button variant="outline" disabled={pending}><Lock aria-hidden className="size-4" />Khóa tài khoản</Button>} onConfirm={() => run(true)} />
  );
}
```

**Create** `src/app/(admin)/he-thong/page.tsx`:

```tsx
import { redirect } from "next/navigation";

export default function SystemIndex() {
  redirect("/he-thong/nguoi-dung");
}
```

**Create** `src/app/(admin)/he-thong/system-tabs.tsx`:

```tsx
import { LinkTabs } from "@/components/patterns/link-tabs";

/** Hai màn cùng mục "Người dùng & phân quyền" */
export function UserRoleTabs({ active }: { active: "nguoi-dung" | "vai-tro" }) {
  return (
    <LinkTabs label="Người dùng và phân quyền" tabs={[
      { href: "/he-thong/nguoi-dung", label: "Người dùng", active: active === "nguoi-dung" },
      { href: "/he-thong/vai-tro", label: "Vai trò", active: active === "vai-tro" },
    ]} />
  );
}
```

**Create** `src/app/(admin)/he-thong/user-options.ts`:

```ts
import { ROLE_LABEL } from "@/lib/domain/permissions";
import type { UserFormProps } from "./nguoi-dung/user-actions";
import { ROLE_ORDER, ROLE_SCOPE_TYPE, type UserFormOptions } from "@/lib/data/users";

export function userFormProps(o: UserFormOptions): UserFormProps {
  return { roles: ROLE_ORDER.map((r) => ({ value: r, label: ROLE_LABEL[r], scopeType: ROLE_SCOPE_TYPE[r] })), scopes: o.scopes, employees: o.employees };
}
export const USER_STATUS_META = {
  active: { tone: "on-time", label: "Hoạt động" },
  locked: { tone: "missed", label: "Đã khóa" },
} as const;
```

**Create** `src/app/(admin)/he-thong/vai-tro/page.tsx`:

```tsx
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { PageHeader } from "@/components/patterns/page-header";
import { SectionCard } from "@/components/patterns/section-card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCtx } from "@/lib/data/context";
import { roleMatrix, roleMembers, ROLE_ORDER } from "@/lib/data/users";
import { ROLE_LABEL } from "@/lib/domain/permissions";
import { UserRoleTabs } from "../system-tabs";

export const metadata = { title: "Vai trò" };

/** H-5: ma trận quyền chỉ đọc. Bản demo không cho sửa quyền theo vai trò (đề xuất, chờ duyệt) */
export default async function RolesPage() {
  const ctx = await getCtx("system.admin");
  const groups = roleMembers(ctx);
  const matrix = roleMatrix();
  return (
    <>
      <PageHeader title="Người dùng & phân quyền" description="Sáu vai trò cố định. Mỗi người dùng có đúng một vai trò và một phạm vi." />
      <UserRoleTabs active="vai-tro" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <SectionCard key={g.role} id={g.role} title={`${g.label} (${g.members.length})`}>
            {g.members.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có ai.</p> : (
              <ul className="space-y-1 text-sm">
                {g.members.map((m) => (
                  <li key={m.id}><Link className="text-accent-foreground hover:underline" href={`/he-thong/nguoi-dung/${m.id}`}>{m.displayName}</Link>
                    <span className="text-muted-foreground"> · {m.scopeLabel}{m.status === "locked" ? " · đã khóa" : ""}</span></li>
                ))}
              </ul>
            )}
          </SectionCard>
        ))}
      </div>
      <SectionCard title="Ma trận quyền" description="Quyền cố định trong bản demo.">
          <Table data-testid="ma-tran-quyen" regionLabel="Ma trận quyền">
            <TableCaption className="sr-only">Quyền của từng vai trò theo module</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Module</TableHead>
                <TableHead scope="col">Quyền</TableHead>
                {ROLE_ORDER.map((r) => <TableHead key={r} scope="col" className="text-center">{ROLE_LABEL[r]}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {matrix.flatMap((m) => m.actions.map((a, i) => (
                <TableRow key={a.perm}>
                  {i === 0 && <TableCell rowSpan={m.actions.length} className="align-top font-medium">{m.label}</TableCell>}
                  <TableCell>{a.label}</TableCell>
                  {ROLE_ORDER.map((r) => (
                    <TableCell key={r} className="text-center">
                      {a.roles[r]
                        ? <Check role="img" aria-label="Có" className="mx-auto size-4 text-foreground" />
                        : <Minus role="img" aria-label="Không" className="mx-auto size-4 text-muted-foreground/50" />}
                    </TableCell>
                  ))}
                </TableRow>
              )))}
            </TableBody>
          </Table>
      </SectionCard>
    </>
  );
}
```

**Modify** `src/app/(admin)/muc-tieu/[id]/page.tsx`:

```diff
--- a/apps/web/src/app/(admin)/muc-tieu/[id]/page.tsx
+++ b/apps/web/src/app/(admin)/muc-tieu/[id]/page.tsx
@@ -9,6 +9,7 @@ import { DefinitionList, SectionCard } from "@/components/patterns/section-card"
 import { SimpleTable } from "@/components/patterns/simple-table";
 import { StatusChip } from "@/components/patterns/status-chip";
 import { getCtx } from "@/lib/data/context";
+import { getCompany } from "@/lib/data/settings";
 import { guardPage } from "@/lib/data/page-guard";
 import { getSiteDetail } from "@/lib/data/sites";
 import { formatDate, formatDateTime } from "@/lib/domain/format";
@@ -58,7 +59,7 @@ export default async function SiteDetailPage({ params }: { params: Promise<{ id:
       </SectionCard>
       <SectionCard id="lich-tuan-tra" title="Lịch tuần tra" action={d.can.configure ? (
         <FormDialog title="Thêm lịch tuần tra" size="sheet" trigger={<Button variant="link" size="sm" className="h-7 px-0"><Plus aria-hidden className="size-3.5" />Thêm lịch tuần tra</Button>}>
-          <ScheduleForm siteId={d.site.id} tomorrow={tomorrow} points={d.points.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))} checklists={d.checklists.map((c) => ({ value: c.id, label: c.name }))} />
+          <ScheduleForm siteId={d.site.id} tomorrow={tomorrow} defaultGrace={getCompany(ctx.db).defaultGraceMinutes} points={d.points.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))} checklists={d.checklists.map((c) => ({ value: c.id, label: c.name }))} />
         </FormDialog>) : undefined}>
         <SimpleTable caption="Lịch tuần tra" columns={["Điểm", "Ngày", "Cửa sổ giờ", "Chu kỳ", "Ân hạn", "Ảnh tối thiểu", "Checklist", "Hiệu lực"]} empty="Chưa có lịch tuần tra."
           rows={d.schedules.map((s) => ({ key: s.id, cells: [s.pointName, s.daysOfWeek.length === 7 ? "Mọi ngày" : s.daysOfWeek.map((x) => DAY_LABEL[x]).join(", "), `${s.windowStart}–${s.windowEnd}`, `${s.intervalMinutes} phút`, `${s.graceMinutes} phút`, String(s.minPhotos), s.checklistName, `${formatDate(s.effectiveFrom)} – ${s.effectiveTo ? formatDate(s.effectiveTo) : "…"}`] }))} />
```

**Modify** `src/app/(admin)/muc-tieu/[id]/schedule-form.tsx`:

```diff
--- a/apps/web/src/app/(admin)/muc-tieu/[id]/schedule-form.tsx
+++ b/apps/web/src/app/(admin)/muc-tieu/[id]/schedule-form.tsx
@@ -18,13 +18,13 @@ import { addPatrolScheduleAction } from "../actions";
 const SCHEDULE_FIELD_ORDER = ["patrolPointId", "daysOfWeek", "windowStart", "windowEnd", "intervalMinutes", "graceMinutes", "minPhotos", "checklistTemplateId", "effectiveFrom", "effectiveTo"];
 const DAYS = [{ v: "1", l: "T2" }, { v: "2", l: "T3" }, { v: "3", l: "T4" }, { v: "4", l: "T5" }, { v: "5", l: "T6" }, { v: "6", l: "T7" }, { v: "0", l: "CN" }];
 
-export function ScheduleForm({ siteId, points, checklists, tomorrow }: { siteId: string; points: { value: string; label: string }[]; checklists: { value: string; label: string }[]; tomorrow: string }) {
+export function ScheduleForm({ siteId, points, checklists, tomorrow, defaultGrace = 10 }: { siteId: string; points: { value: string; label: string }[]; checklists: { value: string; label: string }[]; tomorrow: string; defaultGrace?: number }) {
   const router = useRouter();
   const { close } = useFormHost();
   const [pending, start] = useTransition();
   const form = useForm<FieldValues>({
     resolver: zodResolver(patrolScheduleSchema as never) as unknown as Resolver<FieldValues>,
-    defaultValues: { patrolPointId: "", daysOfWeek: [], windowStart: "", windowEnd: "", intervalMinutes: "60", graceMinutes: "10", minPhotos: "1", checklistTemplateId: "", effectiveFrom: tomorrow, effectiveTo: "" },
+    defaultValues: { patrolPointId: "", daysOfWeek: [], windowStart: "", windowEnd: "", intervalMinutes: "60", graceMinutes: String(defaultGrace), minPhotos: "1", checklistTemplateId: "", effectiveFrom: tomorrow, effectiveTo: "" },
   });
   const v = useWatch({ control: form.control });
   const dates = useDateErrorGate();
```

**Create** `src/lib/data/audit-log.ts`:

```ts
import { formatDateTime } from "@/lib/domain/format";
import { toVnDate } from "@/lib/domain/time";
import type { AuditEntry, ID, ISODate } from "@/lib/domain/types";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";

/** Audit log chỉ đọc (H-6). Module này cố ý không có hàm sửa hay xóa */
export const AUDIT_PAGE_SIZE = 50;

export interface AuditFilter { from?: ISODate | ""; to?: ISODate | ""; userId?: ID | ""; module?: string; entityType?: string }
export interface AuditRow { id: ID; occurredAt: string; userName: string; action: string; module: string; entityType: string; entityId: ID; summary: string; hasDiff: boolean }
export interface AuditPage {
  rows: AuditRow[]; total: number; page: number; pages: number;
  options: { users: { value: string; label: string }[]; modules: { value: string; label: string }[]; entityTypes: { value: string; label: string }[] };
}
export interface DiffRow { field: string; before: string; after: string; changed: boolean }

export const moduleOf = (action: string) => action.split(".")[0] ?? action;
const MODULE_LABEL: Record<string, string> = {
  auth: "Đăng nhập", user: "Người dùng", settings: "Cài đặt", employee: "Nhân sự", customer: "Khách hàng", site: "Mục tiêu", patrol: "Tuần tra", report: "Báo cáo ngày",
  incident: "Sự cố", action: "Việc cần xử lý", weekly_report: "Báo cáo tuần", training: "Đào tạo", survey: "Khảo sát", roster: "Phân ca", shift: "Phân ca",
  leave: "Đơn nghỉ", swap: "Nhường ca", attendance: "Chấm công", payroll: "Lương", pay_rate: "Đơn giá", formula: "Công thức lương", contract: "Hợp đồng",
};
const moduleLabel = (m: string) => (MODULE_LABEL[m] ? `${MODULE_LABEL[m]} (${m})` : m);

export function listAudit(ctx: Ctx, filter: AuditFilter = {}, page = 1): AuditPage {
  requirePerm(ctx, "audit.read");
  const { db } = ctx;
  const names = new Map(db.users.map((u) => [u.id, u.displayName]));
  const matched = db.audit.filter((e) => {
    const day = toVnDate(new Date(e.occurredAt));
    return (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to) && (!filter.userId || e.userId === filter.userId)
      && (!filter.module || moduleOf(e.action) === filter.module) && (!filter.entityType || e.entityType === filter.entityType);
  }).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const pages = Math.max(1, Math.ceil(matched.length / AUDIT_PAGE_SIZE));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const uniq = (xs: string[]) => [...new Set(xs)].sort();
  return {
    total: matched.length, page: p, pages,
    rows: matched.slice((p - 1) * AUDIT_PAGE_SIZE, p * AUDIT_PAGE_SIZE).map((e) => ({
      id: e.id, occurredAt: e.occurredAt, userName: e.userId ? names.get(e.userId) ?? e.userId : "Hệ thống", action: e.action, module: moduleOf(e.action),
      entityType: e.entityType, entityId: e.entityId, summary: e.summary, hasDiff: e.before !== null || e.after !== null,
    })),
    options: {
      users: db.users.map((u) => ({ value: u.id, label: `${u.displayName} (${u.username})` })),
      modules: uniq(db.audit.map((e) => moduleOf(e.action))).map((m) => ({ value: m, label: moduleLabel(m) })),
      entityTypes: uniq(db.audit.map((e) => e.entityType)).map((t) => ({ value: t, label: t })),
    },
  };
}

export function getAuditEntry(ctx: Ctx, id: ID): AuditEntry | null {
  requirePerm(ctx, "audit.read");
  return ctx.db.audit.find((e) => e.id === id) ?? null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") return /^\d{4}-\d{2}-\d{2}T/.test(v) ? formatDateTime(v) : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

/** So sánh trước/sau theo từng trường (một cấp). Giá trị không phải object hiện thành một dòng "Giá trị" */
export function auditDiff(entry: Pick<AuditEntry, "before" | "after">): DiffRow[] {
  const { before, after } = entry;
  if (!isRecord(before) && !isRecord(after)) {
    if (before === null && after === null) return [];
    return [{ field: "Giá trị", before: show(before), after: show(after), changed: JSON.stringify(before) !== JSON.stringify(after) }];
  }
  const b = isRecord(before) ? before : {}, a = isRecord(after) ? after : {};
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  return keys.map((field) => ({ field, before: show(b[field]), after: show(a[field]), changed: JSON.stringify(b[field]) !== JSON.stringify(a[field]) }));
}
```

**Modify** `src/lib/data/settings.ts`:

```diff
--- a/apps/web/src/lib/data/settings.ts
+++ b/apps/web/src/lib/data/settings.ts
@@ -1,7 +1,134 @@
 import type { CompanySettings } from "@/lib/domain/types";
 import type { Db } from "@/lib/mock/store";
+import { branchSchema, companySchema, holidaySchema, shiftTemplateSchema } from "@/lib/domain/dot3-schemas";
+import { formatDate } from "@/lib/domain/format";
+import { toVnDate } from "@/lib/domain/time";
+import type { Branch, Holiday, ID, ShiftTemplate } from "@/lib/domain/types";
+import { nextId } from "@/lib/mock/store";
+import { recordAudit } from "./audit";
+import { NotFoundError, type ActionResult } from "./errors";
+import { requirePerm } from "./guards";
+import type { Ctx } from "./types";
+import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";
 
 /** Thông tin công ty đang dùng (Q26). `COMPANY` trong domain chỉ còn là giá trị seed. */
 export function getCompany(db: Pick<Db, "settings">): CompanySettings {
   return db.settings.company;
 }
+
+// ===== Cài đặt (H-7) =====
+export const SHIFT_TEMPLATE_USED_MESSAGE = "Ca mẫu đã dùng. Ngừng dùng và tạo ca mẫu mới.";
+
+export interface ShiftTemplateRow extends ShiftTemplate { usedCount: number }
+export interface SettingsView {
+  company: CompanySettings; branches: (Branch & { siteCount: number })[]; shiftTemplates: ShiftTemplateRow[]; holidays: (Holiday & { past: boolean })[];
+  outboxKinds: { kind: string; label: string; count: number }[];
+}
+
+const OUTBOX_LABEL: Record<string, string> = { survey_invitation: "Mời khảo sát khách hàng", weekly_report_reminder: "Nhắc nộp báo cáo tuần", contract_reminder: "Nhắc hạn hợp đồng" };
+
+const usedCount = (db: Db, id: ID) => db.shiftAssignments.filter((a) => a.shiftTemplateId === id).length + db.staffing.filter((s) => s.shiftTemplateId === id).length;
+
+export function settingsView(ctx: Ctx): SettingsView {
+  requirePerm(ctx, "system.admin");
+  const { db } = ctx;
+  const today = toVnDate(ctx.now);
+  return {
+    company: getCompany(db),
+    branches: db.branches.map((b) => ({ ...b, siteCount: db.sites.filter((s) => s.branchId === b.id).length })),
+    shiftTemplates: db.shiftTemplates.map((t) => ({ ...t, usedCount: usedCount(db, t.id) })).sort((a, b) => Number(b.active) - Number(a.active) || a.startTime.localeCompare(b.startTime)),
+    holidays: [...db.holidays].sort((a, b) => a.date.localeCompare(b.date)).map((h) => ({ ...h, past: h.date <= today })),
+    outboxKinds: Object.entries(OUTBOX_LABEL).map(([kind, label]) => ({ kind, label, count: db.outbox.filter((m) => m.kind === kind).length })),
+  };
+}
+
+export function updateCompany(ctx: Ctx, raw: unknown): ActionResult {
+  requirePerm(ctx, "system.admin");
+  const parsed = companySchema.safeParse(raw);
+  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
+  const before = { ...ctx.db.settings.company };
+  ctx.db.settings.company = { ...parsed.data };
+  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.company", entityType: "settings", entityId: "company", summary: "Sửa thông tin công ty", before, after: { ...ctx.db.settings.company } });
+  return { ok: true, data: undefined };
+}
+
+export function saveBranch(ctx: Ctx, id: ID, raw: unknown): ActionResult {
+  requirePerm(ctx, "system.admin");
+  const b = ctx.db.branches.find((x) => x.id === id);
+  if (!b) throw new NotFoundError("Không tìm thấy chi nhánh.");
+  const parsed = branchSchema.safeParse(raw);
+  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
+  const before = { name: b.name, address: b.address, phone: b.phone };
+  Object.assign(b, parsed.data);
+  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.branch", entityType: "branch", entityId: id, summary: `Sửa chi nhánh ${b.code}`, before, after: { ...parsed.data } });
+  return { ok: true, data: undefined };
+}
+
+/** Bật/tắt chi nhánh; không xóa. Không tắt chi nhánh còn mục tiêu đang hoạt động */
+export function setBranchActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
+  requirePerm(ctx, "system.admin");
+  const b = ctx.db.branches.find((x) => x.id === id);
+  if (!b) throw new NotFoundError("Không tìm thấy chi nhánh.");
+  if (!active && ctx.db.sites.some((s) => s.branchId === id && s.status === "active")) return { ok: false, error: "Chi nhánh còn mục tiêu đang hoạt động. Chuyển hoặc ngừng các mục tiêu trước." };
+  if (b.active === active) return { ok: true, data: undefined };
+  b.active = active;
+  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.branch", entityType: "branch", entityId: id, summary: `${active ? "Bật" : "Tắt"} chi nhánh ${b.code}`, before: { active: !active }, after: { active } });
+  return { ok: true, data: undefined };
+}
+
+export function addHoliday(ctx: Ctx, raw: unknown): ActionResult {
+  requirePerm(ctx, "system.admin");
+  const parsed = holidaySchema.safeParse(raw);
+  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
+  const v = parsed.data;
+  if (v.date <= toVnDate(ctx.now)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { date: "Chỉ thêm ngày lễ trong tương lai" } };
+  if (ctx.db.holidays.some((h) => h.date === v.date)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { date: `Ngày ${formatDate(v.date)} đã là ngày lễ` } };
+  ctx.db.holidays.push({ date: v.date, name: v.name });
+  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.holiday_add", entityType: "holiday", entityId: v.date, summary: `Thêm ngày lễ ${formatDate(v.date)}: ${v.name}`, before: null, after: v });
+  return { ok: true, data: undefined };
+}
+
+export function removeHoliday(ctx: Ctx, date: string): ActionResult {
+  requirePerm(ctx, "system.admin");
+  const i = ctx.db.holidays.findIndex((h) => h.date === date);
+  if (i < 0) throw new NotFoundError("Không tìm thấy ngày lễ.");
+  if (date <= toVnDate(ctx.now)) return { ok: false, error: "Không xóa ngày lễ đã qua: công đã tính theo ngày này." };
+  const [h] = ctx.db.holidays.splice(i, 1);
+  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.holiday_remove", entityType: "holiday", entityId: date, summary: `Xóa ngày lễ ${formatDate(date)}`, before: h, after: null });
+  return { ok: true, data: undefined };
+}
+
+/** Thêm ca mẫu, hoặc sửa: đổi giờ/nghỉ chỉ khi chưa có ca hay định mức nào dùng; đổi tên luôn được */
+export function saveShiftTemplate(ctx: Ctx, raw: unknown, id?: ID): ActionResult<{ id: ID }> {
+  requirePerm(ctx, "system.admin");
+  const { db } = ctx;
+  const existing = id ? db.shiftTemplates.find((t) => t.id === id) : undefined;
+  if (id && !existing) throw new NotFoundError("Không tìm thấy ca mẫu.");
+  const parsed = shiftTemplateSchema.safeParse(existing ? { ...(raw as object), code: existing.code } : raw);
+  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
+  const v = parsed.data;
+  if (!existing && db.shiftTemplates.some((t) => t.code === v.code)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { code: "Mã ca đã có" } };
+  const fields = { name: v.name, startTime: v.startTime, endTime: v.endTime, breakMinutes: v.breakMinutes, isOvernight: v.endTime <= v.startTime };
+  if (existing) {
+    const timeChanged = existing.startTime !== v.startTime || existing.endTime !== v.endTime || existing.breakMinutes !== v.breakMinutes;
+    if (timeChanged && usedCount(db, existing.id) > 0) return { ok: false, error: SHIFT_TEMPLATE_USED_MESSAGE };
+    const before = { ...existing };
+    Object.assign(existing, fields);
+    recordAudit(db, { userId: ctx.user.id, action: "settings.shift_template", entityType: "shift_template", entityId: existing.id, summary: `Sửa ca mẫu ${existing.code}`, before, after: { ...existing } });
+    return { ok: true, data: { id: existing.id } };
+  }
+  const t: ShiftTemplate = { id: nextId("st"), code: v.code, active: true, ...fields };
+  db.shiftTemplates.push(t);
+  recordAudit(db, { userId: ctx.user.id, action: "settings.shift_template", entityType: "shift_template", entityId: t.id, summary: `Thêm ca mẫu ${t.code}`, before: null, after: t });
+  return { ok: true, data: { id: t.id } };
+}
+
+export function setShiftTemplateActive(ctx: Ctx, id: ID, active: boolean): ActionResult {
+  requirePerm(ctx, "system.admin");
+  const t = ctx.db.shiftTemplates.find((x) => x.id === id);
+  if (!t) throw new NotFoundError("Không tìm thấy ca mẫu.");
+  if (t.active === active) return { ok: true, data: undefined };
+  t.active = active;
+  recordAudit(ctx.db, { userId: ctx.user.id, action: "settings.shift_template", entityType: "shift_template", entityId: id, summary: `${active ? "Dùng lại" : "Ngừng dùng"} ca mẫu ${t.code}`, before: { active: !active }, after: { active } });
+  return { ok: true, data: undefined };
+}
```

**Create** `src/lib/data/users.ts`:

```ts
import { userSchema } from "@/lib/domain/dot3-schemas";
import { parseScopeKey, ROLE_LABEL, ROLE_PERMISSIONS, scopeKey, type Permission } from "@/lib/domain/permissions";
import type { AppUser, AuditEntry, ID, ISODateTime, RoleCode, Scope } from "@/lib/domain/types";
import { nextId, type Db } from "@/lib/mock/store";
import { auditFor, recordAudit } from "./audit";
import { NotFoundError, type ActionResult } from "./errors";
import { requirePerm } from "./guards";
import type { Ctx } from "./types";
import { fieldErrorsOf, INVALID_MESSAGE } from "./validation";

export interface UserRow {
  id: ID; username: string; displayName: string; role: RoleCode; roleLabel: string; scopeLabel: string; status: AppUser["status"];
  employee: { id: ID; code: string; name: string } | null; lastLoginAt: ISODateTime | null;
}
export interface UserDetail {
  user: AppUser; row: UserRow; activity: AuditEntry[]; userNames: Record<ID, string>;
  can: { lock: boolean; lockBlock: string | null; unlock: boolean };
}
export interface Option { value: string; label: string }
export interface UserFormOptions { scopes: { company: Option[]; branch: Option[]; site: Option[] }; employees: Option[] }

/** Phạm vi theo vai trò (H-1) */
export const ROLE_SCOPE_TYPE: Record<RoleCode, Scope["type"]> = {
  admin: "company", hr: "company", accountant: "company", branch_manager: "branch", site_commander: "site", guard: "site",
};
const SCOPE_TYPE_LABEL: Record<Scope["type"], string> = { company: "toàn công ty", branch: "một chi nhánh", site: "một mục tiêu" };
const FIELD_ROLES: RoleCode[] = ["site_commander", "guard"];

/** Nhãn module và hành động cho ma trận quyền (H-5) */
const MODULE_LABEL: Record<string, string> = {
  dashboard: "Tổng quan", employee: "Nhân sự", profile: "Lý lịch", labor_book: "Sổ lao động", site: "Mục tiêu", patrol: "Tuần tra", report: "Báo cáo ngày",
  incident: "Sự cố", action: "Việc cần xử lý", weekly_report: "Báo cáo tuần", training: "Đào tạo", customer: "Khách hàng", survey: "Khảo sát",
  shift: "Phân ca", attendance: "Chấm công", payroll: "Lương", payslip: "Phiếu lương", contract: "Hợp đồng", audit: "Audit log", system: "Hệ thống",
};
export const PERMISSION_LABEL: Record<Permission, string> = {
  "dashboard.read": "Xem", "employee.read": "Xem", "employee.write": "Thêm, sửa", "employee.read_sensitive": "Xem thông tin nhạy cảm", "profile.export": "Xuất",
  "labor_book.read": "Xem, xuất", "site.read": "Xem", "patrol.read": "Xem giám sát", "patrol.configure": "Cấu hình", "patrol.submit": "Tuần tra trên app",
  "report.read": "Xem", "report.approve": "Duyệt, gửi khách", "system.admin": "Quản trị", "incident.read": "Xem", "incident.write": "Báo, xử lý",
  "action.read": "Xem", "action.manage": "Giao, đóng", "action.update": "Cập nhật", "weekly_report.read": "Xem", "weekly_report.submit": "Nộp",
  "weekly_report.review": "Duyệt", "weekly_report.configure": "Cấu hình mẫu", "training.read": "Xem", "training.manage": "Quản lý khóa học", "training.learn": "Học trên app",
  "customer.write": "Thêm, sửa", "survey.read": "Xem", "survey.manage": "Quản lý", "shift.read": "Xem", "shift.manage": "Xếp lịch", "shift.approve": "Duyệt đơn",
  "shift.self": "Lịch của mình", "attendance.read": "Xem", "attendance.self": "Vào, ra ca", "attendance.record": "Ghi tay", "attendance.approve_time": "Duyệt công",
  "attendance.approve_pay": "Duyệt lương", "payroll.read": "Xem", "payroll.manage": "Tính, khóa kỳ", "payslip.self": "Phiếu của mình", "contract.read": "Xem kho",
  "contract.service.read": "Xem HĐ dịch vụ", "contract.service.manage": "Quản lý HĐ dịch vụ", "contract.labor.read": "Xem HĐ lao động",
  "contract.labor.manage": "Quản lý HĐ lao động", "contract.template.manage": "Quản lý mẫu", "audit.read": "Xem",
};
export const ROLE_ORDER: RoleCode[] = ["admin", "branch_manager", "hr", "accountant", "site_commander", "guard"];

export function roleMatrix(): { module: string; label: string; actions: { perm: Permission; label: string; roles: Record<RoleCode, boolean> }[] }[] {
  const groups = new Map<string, Permission[]>();
  for (const perm of Object.keys(PERMISSION_LABEL) as Permission[]) {
    const m = perm.split(".")[0]!;
    groups.set(m, [...(groups.get(m) ?? []), perm]);
  }
  return [...groups].map(([module, perms]) => ({
    module, label: MODULE_LABEL[module] ?? module,
    actions: perms.map((perm) => ({ perm, label: PERMISSION_LABEL[perm], roles: Object.fromEntries(ROLE_ORDER.map((r) => [r, ROLE_PERMISSIONS[r].includes(perm)])) as Record<RoleCode, boolean> })),
  }));
}

export function scopeLabel(db: Db, scope: Scope): string {
  if (scope.type === "company") return "Toàn công ty";
  if (scope.type === "branch") return db.branches.find((b) => b.id === scope.branchId)?.name ?? "Chi nhánh";
  const s = db.sites.find((x) => x.id === scope.siteId);
  return s ? `${s.code} – ${s.name}` : "Mục tiêu";
}

function row(db: Db, u: AppUser): UserRow {
  const e = u.employeeId ? db.employees.find((x) => x.id === u.employeeId) : undefined;
  return {
    id: u.id, username: u.username, displayName: u.displayName, role: u.role, roleLabel: ROLE_LABEL[u.role], scopeLabel: scopeLabel(db, u.scope), status: u.status,
    employee: e ? { id: e.id, code: e.code, name: e.fullName } : null, lastLoginAt: u.lastLoginAt,
  };
}

export function listUsers(ctx: Ctx, filter: { role?: string; status?: string } = {}): UserRow[] {
  requirePerm(ctx, "system.admin");
  return ctx.db.users
    .filter((u) => (!filter.role || u.role === filter.role) && (!filter.status || u.status === filter.status))
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.username.localeCompare(b.username))
    .map((u) => row(ctx.db, u));
}

const activeAdmins = (db: Db) => db.users.filter((u) => u.role === "admin" && u.status === "active");

function lockBlock(ctx: Ctx, u: AppUser): string | null {
  if (u.id === ctx.user.id) return "Không tự khóa tài khoản của mình.";
  if (u.role === "admin" && u.status === "active" && activeAdmins(ctx.db).length <= 1) return "Không khóa quản trị viên còn hoạt động cuối cùng.";
  return null;
}

export function getUser(ctx: Ctx, id: ID): UserDetail {
  requirePerm(ctx, "system.admin");
  const u = ctx.db.users.find((x) => x.id === id);
  if (!u) throw new NotFoundError("Không tìm thấy người dùng.");
  const block = u.status === "active" ? lockBlock(ctx, u) : null;
  return {
    user: u, row: row(ctx.db, u), activity: auditFor(ctx.db, "user", id), userNames: Object.fromEntries(ctx.db.users.map((x) => [x.id, x.displayName])),
    can: { lock: u.status === "active" && block === null, lockBlock: block, unlock: u.status === "locked" },
  };
}

/** Lựa chọn cho form người dùng: phạm vi theo loại, nhân viên đang làm việc chưa có tài khoản (cộng nhân viên của chính tài khoản đang sửa) */
export function userFormOptions(ctx: Ctx, editingId?: ID): UserFormOptions {
  requirePerm(ctx, "system.admin");
  const { db } = ctx;
  const linked = new Set(db.users.filter((u) => u.employeeId && u.id !== editingId).map((u) => u.employeeId!));
  return {
    scopes: {
      company: [{ value: "company", label: "Toàn công ty" }],
      branch: db.branches.map((b) => ({ value: scopeKey({ type: "branch", branchId: b.id }), label: b.name })),
      site: db.sites.filter((s) => s.status === "active").map((s) => ({ value: scopeKey({ type: "site", siteId: s.id }), label: `${s.code} – ${s.name}` })),
    },
    employees: db.employees.filter((e) => e.status !== "terminated" && !linked.has(e.id)).map((e) => ({ value: e.id, label: `${e.code} · ${e.fullName}` })),
  };
}

type Parsed = { username: string; displayName: string; role: RoleCode; scope: Scope; employeeId: ID | null };

function parseUser(ctx: Ctx, raw: unknown, editing: AppUser | null): ActionResult<Parsed> {
  const { db } = ctx;
  const parsed = userSchema.safeParse(editing ? { ...(raw as object), username: editing.username } : raw);
  if (!parsed.success) return { ok: false, error: INVALID_MESSAGE, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (!editing && db.users.some((u) => u.username === v.username)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { username: "Tên đăng nhập đã có" } };
  const scope = parseScopeKey(v.scopeKey);
  const want = ROLE_SCOPE_TYPE[v.role];
  if (!scope || scope.type !== want) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: `Vai trò ${ROLE_LABEL[v.role]} dùng phạm vi ${SCOPE_TYPE_LABEL[want]}` } };
  if (scope.type === "branch" && !db.branches.some((b) => b.id === scope.branchId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: "Không tìm thấy chi nhánh" } };
  if (scope.type === "site" && !db.sites.some((s) => s.id === scope.siteId)) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { scopeKey: "Không tìm thấy mục tiêu" } };
  let employeeId: ID | null = null;
  if (v.employeeId) {
    const e = db.employees.find((x) => x.id === v.employeeId);
    if (!e || e.status === "terminated") return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chọn nhân viên đang làm việc" } };
    const other = db.users.find((u) => u.employeeId === e.id && u.id !== editing?.id);
    if (other) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: `Nhân viên này đã có tài khoản ${other.username}` } };
    employeeId = e.id;
  }
  if (FIELD_ROLES.includes(v.role) && !employeeId) return { ok: false, error: INVALID_MESSAGE, fieldErrors: { employeeId: "Chỉ huy và bảo vệ phải gắn với hồ sơ nhân viên" } };
  return { ok: true, data: { username: v.username, displayName: v.displayName, role: v.role, scope, employeeId } };
}

function linkEmployee(db: Db, userId: ID, from: ID | null, to: ID | null) {
  if (from === to) return;
  const old = from ? db.employees.find((e) => e.id === from) : undefined;
  if (old && old.userId === userId) old.userId = null;
  const now = to ? db.employees.find((e) => e.id === to) : undefined;
  if (now) now.userId = userId;
}
const snapshot = (u: AppUser) => ({ displayName: u.displayName, role: u.role, scope: scopeKey(u.scope), employeeId: u.employeeId, status: u.status });

/** H-1: tạo người dùng. Đăng nhập demo không có mật khẩu */
export function createUser(ctx: Ctx, raw: unknown): ActionResult<{ id: ID }> {
  requirePerm(ctx, "system.admin");
  const p = parseUser(ctx, raw, null);
  if (!p.ok) return p;
  const u: AppUser = { id: nextId("u"), username: p.data.username, displayName: p.data.displayName, role: p.data.role, scope: p.data.scope, employeeId: p.data.employeeId, status: "active", lastLoginAt: null };
  ctx.db.users.push(u);
  linkEmployee(ctx.db, u.id, null, u.employeeId);
  recordAudit(ctx.db, { userId: ctx.user.id, action: "user.create", entityType: "user", entityId: u.id, summary: `Tạo tài khoản ${u.username} (${ROLE_LABEL[u.role]})`, before: null, after: snapshot(u) });
  return { ok: true, data: { id: u.id } };
}

/** H-2: đổi tên hiển thị, vai trò, phạm vi, nhân viên. Có hiệu lực ở lần tải trang kế tiếp; audit ghi trước/sau */
export function updateUser(ctx: Ctx, id: ID, raw: unknown): ActionResult {
  requirePerm(ctx, "system.admin");
  const u = ctx.db.users.find((x) => x.id === id);
  if (!u) throw new NotFoundError("Không tìm thấy người dùng.");
  const p = parseUser(ctx, raw, u);
  if (!p.ok) return p;
  if (u.role === "admin" && p.data.role !== "admin" && u.status === "active" && activeAdmins(ctx.db).length <= 1) {
    return { ok: false, error: INVALID_MESSAGE, fieldErrors: { role: "Không đổi vai trò của quản trị viên còn hoạt động cuối cùng" } };
  }
  const before = snapshot(u);
  linkEmployee(ctx.db, u.id, u.employeeId, p.data.employeeId);
  Object.assign(u, { displayName: p.data.displayName, role: p.data.role, scope: p.data.scope, employeeId: p.data.employeeId });
  const after = snapshot(u);
  if (JSON.stringify(before) === JSON.stringify(after)) return { ok: true, data: undefined };
  recordAudit(ctx.db, { userId: ctx.user.id, action: "user.update", entityType: "user", entityId: u.id, summary: `Sửa tài khoản ${u.username}`, before, after });
  return { ok: true, data: undefined };
}

/** H-3: khóa hoặc mở khóa. Phiên đang mở của tài khoản khóa về trang đăng nhập ở request kế tiếp */
export function setUserLocked(ctx: Ctx, id: ID, locked: boolean): ActionResult {
  requirePerm(ctx, "system.admin");
  const u = ctx.db.users.find((x) => x.id === id);
  if (!u) throw new NotFoundError("Không tìm thấy người dùng.");
  if (locked) {
    const block = lockBlock(ctx, u);
    if (block) return { ok: false, error: block };
  }
  const status = locked ? "locked" : "active";
  if (u.status === status) return { ok: true, data: undefined };
  const before = u.status;
  u.status = status;
  recordAudit(ctx.db, { userId: ctx.user.id, action: locked ? "user.lock" : "user.unlock", entityType: "user", entityId: u.id, summary: `${locked ? "Khóa" : "Mở khóa"} tài khoản ${u.username}`, before: { status: before }, after: { status } });
  return { ok: true, data: undefined };
}

/** Vai trò và số thành viên cho trang Vai trò */
export function roleMembers(ctx: Ctx): { role: RoleCode; label: string; members: UserRow[] }[] {
  const all = listUsers(ctx);
  return ROLE_ORDER.map((role) => ({ role, label: ROLE_LABEL[role], members: all.filter((u) => u.role === role) }));
}
```

**Modify** `src/lib/domain/dot3-schemas.ts`:

```diff
--- a/apps/web/src/lib/domain/dot3-schemas.ts
+++ b/apps/web/src/lib/domain/dot3-schemas.ts
@@ -132,6 +132,11 @@ export const companySchema = z.object({
   hotline: z.string().trim().regex(/^(0\d{9,10}|1[89]00 ?\d{4}( \(demo\))?)$/, "Số điện thoại gồm 10–11 số bắt đầu bằng 0, hoặc dạng 1900 xxxx"),
   defaultGraceMinutes: intIn(0, 60, "Ân hạn từ 0 đến 60 phút"),
 });
+export const branchSchema = z.object({
+  name: text(3, 100, "Nhập tên chi nhánh"),
+  address: text(5, 200, "Nhập địa chỉ"),
+  phone: z.string().trim().refine((v) => /^0\d{9,10}$/.test(v.replace(/\s/g, "")), "Số điện thoại gồm 10–11 số, bắt đầu bằng 0"),
+});
 export const holidaySchema = z.object({ date: requiredDate("Chọn ngày lễ"), name: text(3, 100, "Nhập tên ngày lễ") });
 export const shiftTemplateSchema = z.object({
   code: z.string().trim().regex(/^[A-Z][A-Z0-9-]{1,14}$/, "Mã viết hoa không dấu, ví dụ CA-N12"),
@@ -145,5 +150,5 @@ export const DOT3_FORM_SCHEMAS = {
   shiftAssignment: shiftAssignmentSchema, staffing: staffingSchema, leaveRequest: leaveRequestSchema, swapRequest: swapRequestSchema, decision: decisionSchema,
   attendanceManual: attendanceManualSchema, attendanceEdit: attendanceEditSchema, attendanceReject: attendanceRejectSchema,
   payRate: payRateSchema, payFormula: payFormulaSchema, payComponent: payComponentSchema, adjustment: adjustmentSchema,
-  serviceContract: serviceContractSchema, template: templateSchema, user: userSchema, company: companySchema, holiday: holidaySchema, shiftTemplate: shiftTemplateSchema,
+  serviceContract: serviceContractSchema, template: templateSchema, user: userSchema, company: companySchema, branch: branchSchema, holiday: holidaySchema, shiftTemplate: shiftTemplateSchema,
 } as const;
```

**Create** `tests/e2e/system.spec.ts`:

```ts
import { expect, test } from "@playwright/test";
import { DEMO_TOKENS, IDS } from "@/lib/mock/fixtures";
import { loginAs, resetData } from "./helpers";

const U = IDS.users;
test.beforeEach(async ({ request }) => { await resetData(request); });

test("phân quyền: admin đổi kế toán thành nhân sự, quyền mới có ở lần tải kế tiếp; ma trận chỉ đọc", async ({ page, browser }) => {
  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.accountant}`);
  await page.getByRole("button", { name: "Sửa" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Vai trò").selectOption({ label: "Nhân sự" });
  await expect(sheet.getByLabel("Phạm vi")).toHaveValue("company");
  await sheet.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByText(/Đã lưu tài khoản/)).toBeVisible();

  const other = await browser.newPage();
  await loginAs(other, U.accountant);
  await other.goto("/nhan-su");
  await expect(other).toHaveURL(/\/nhan-su$/);

  await page.getByRole("link", { name: "Vai trò" }).click();
  const matrix = page.getByTestId("ma-tran-quyen");
  await expect(matrix.getByRole("img", { name: "Có" }).first()).toBeVisible();
  await expect(page.getByText("Quyền cố định trong bản demo.")).toBeVisible();
  await expect(matrix.getByRole("checkbox")).toHaveCount(0);
});

test("khóa tài khoản: bảo vệ bị đưa về đăng nhập; admin không tự khóa mình", async ({ page, browser }) => {
  const guard = await browser.newPage();
  await loginAs(guard, U.guardS1);
  await guard.goto("/m");

  await loginAs(page, U.admin);
  await page.goto(`/he-thong/nguoi-dung/${U.guardS1}`);
  await page.getByRole("button", { name: "Khóa tài khoản" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Khóa" }).click();
  await expect(page.getByText(/Đã khóa/).first()).toBeVisible();

  await guard.reload();
  await expect(guard).toHaveURL(/\/dang-nhap/);

  await page.goto(`/he-thong/nguoi-dung/${U.admin}`);
  await expect(page.getByRole("button", { name: "Khóa tài khoản" })).toBeDisabled();
  await expect(page.getByText("Không tự khóa tài khoản của mình.")).toBeVisible();
});

test("audit log: lọc module lương, mở so sánh trước/sau, không có nút sửa hay xóa", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T21:32:00+07:00"));
  await loginAs(page, U.accountant);
  await page.goto("/luong/2026-12");
  await page.getByRole("button", { name: "Tính lương" }).click();
  await expect(page.getByText(/Đã tính \d+ phiếu lương/)).toBeVisible();

  await loginAs(page, U.admin);
  await page.goto("/he-thong/cai-dat");
  await page.locator("#cong-ty").getByRole("button", { name: "Sửa" }).click();
  await page.getByRole("dialog").getByLabel(/Ân hạn tuần tra/).fill("15");
  await page.getByRole("dialog").getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Đã lưu thông tin công ty")).toBeVisible();

  await page.goto("/he-thong/audit-log?module=settings");
  await page.getByRole("link", { name: "Sửa thông tin công ty" }).first().click();
  const diff = page.getByTestId("so-sanh");
  await expect(diff.locator("[data-changed]")).toContainText("defaultGraceMinutes");
  await page.keyboard.press("Escape");

  await page.goto("/he-thong/audit-log");
  await page.getByLabel("Module").selectOption("payroll");
  await expect(page).toHaveURL(/module=payroll/);
  await expect(page.getByRole("row").nth(1)).toContainText("payroll.calculate");
  await expect(page.getByRole("row", { name: /settings\./ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Xóa|Sửa/ })).toHaveCount(0);

  await loginAs(page, U.accountant);
  await page.goto("/he-thong/audit-log");
  await expect(page).toHaveURL(/\/khong-co-quyen/);
});

test("cài đặt: đổi tên công ty hiện ngay trên trang báo cáo khách; ân hạn mặc định điền sẵn ở lịch tuần tra", async ({ page }) => {
  await loginAs(page, U.admin);
  await page.goto("/he-thong/cai-dat");
  await page.locator("#cong-ty").getByRole("button", { name: "Sửa" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tên công ty").fill("Công ty Bảo vệ Demo Mới");
  await dialog.getByLabel(/Ân hạn tuần tra/).fill("12");
  await dialog.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Đã lưu thông tin công ty")).toBeVisible();

  await page.goto(`/r/${DEMO_TOKENS.s1Yesterday}`);
  await expect(page.getByText("Công ty Bảo vệ Demo Mới").first()).toBeVisible();

  await page.goto("/muc-tieu/s-01");
  await page.getByRole("button", { name: /Thêm lịch/ }).click();
  await expect(page.getByRole("dialog").getByLabel("Ân hạn (phút)")).toHaveValue("12");

  await page.goto("/he-thong/cai-dat");
  await page.locator("#ngay-le").getByRole("button", { name: "Thêm ngày lễ" }).click();
  await page.getByRole("dialog").getByLabel("Ngày").fill("01/12/2026");
  await page.getByRole("dialog").getByLabel("Tên ngày lễ").fill("Ngày thử");
  await page.getByRole("dialog").getByRole("button", { name: "Thêm" }).click();
  await expect(page.getByText("Chỉ thêm ngày lễ trong tương lai")).toBeVisible();
});
```

**Modify** `tests/e2e/visual-sweep.spec.ts`:

```diff
--- a/apps/web/tests/e2e/visual-sweep.spec.ts
+++ b/apps/web/tests/e2e/visual-sweep.spec.ts
@@ -72,6 +72,11 @@ const ROUTES: { name: string; path: string; user: string | null; status?: number
   { name: "hop-dong-soan", path: "/hop-dong/soan", user: IDS.users.managerHn },
   { name: "hop-dong-mau", path: `/hop-dong/mau/${DOT3.templates.service}`, user: IDS.users.admin },
   { name: "m-phieu-luong", path: "/m/phieu-luong", user: IDS.users.guardS1 },
+  { name: "nguoi-dung", path: "/he-thong/nguoi-dung", user: IDS.users.admin },
+  { name: "nguoi-dung-chi-tiet", path: `/he-thong/nguoi-dung/${IDS.users.guardS1}`, user: IDS.users.admin },
+  { name: "vai-tro", path: "/he-thong/vai-tro", user: IDS.users.admin },
+  { name: "audit-log", path: "/he-thong/audit-log", user: IDS.users.admin },
+  { name: "cai-dat", path: "/he-thong/cai-dat", user: IDS.users.admin },
   { name: "m-dang-nhap", path: "/m/dang-nhap", user: null, heading: /App tuần tra/ },
   { name: "m-hom-nay", path: "/m", user: IDS.users.guardS1 },
   { name: "m-tuan-tra", path: "/m/tuan-tra", user: IDS.users.guardS1 },
```

**Create** `tests/unit/audit-log-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import * as auditLog from "@/lib/data/audit-log";
import { auditDiff, listAudit } from "@/lib/data/audit-log";
import { calculatePeriod } from "@/lib/data/payroll";
import { ForbiddenError } from "@/lib/data/errors";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Audit log (H-6)", () => {
  it("lọc module payroll chỉ trả hành động payroll.*; người không có quyền bị chặn; không có hàm sửa/xóa", () => {
    calculatePeriod(ctxFor(U.accountant), "2026-12");
    const page = listAudit(ctxFor(U.admin), { module: "payroll" });
    expect(page.total).toBeGreaterThan(0);
    expect(page.rows.every((r) => r.action.startsWith("payroll."))).toBe(true);
    expect(page.rows[0]!.action).toBe("payroll.calculate");
    expect(page.options.modules.map((m) => m.value)).toContain("payroll");
    expect(() => listAudit(ctxFor(U.hr))).toThrow(ForbiddenError);
    expect(Object.keys(auditLog).filter((k) => /update|delete|remove|edit|set/i.test(k))).toEqual([]);
  });

  it("phân trang 50 dòng, lọc theo ngày", () => {
    const all = listAudit(ctxFor(U.admin));
    expect(all.rows.length).toBeLessThanOrEqual(50);
    expect(all.pages).toBe(Math.max(1, Math.ceil(all.total / 50)));
    expect(listAudit(ctxFor(U.admin), { from: "2099-01-01" }).total).toBe(0);
  });

  it("auditDiff đánh dấu trường đổi, hiện object lồng một cấp dạng chuỗi", () => {
    const d = auditDiff({ before: { name: "A", scope: { type: "branch" }, phone: "1" }, after: { name: "B", scope: { type: "branch" }, extra: true } });
    expect(d).toEqual([
      { field: "name", before: "A", after: "B", changed: true },
      { field: "scope", before: '{"type":"branch"}', after: '{"type":"branch"}', changed: false },
      { field: "phone", before: "1", after: "—", changed: true },
      { field: "extra", before: "—", after: "true", changed: true },
    ]);
    expect(auditDiff({ before: null, after: null })).toEqual([]);
    expect(auditDiff({ before: null, after: { status: "locked" } })).toEqual([{ field: "status", before: "—", after: "locked", changed: true }]);
  });
});
```

**Create** `tests/unit/settings-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { addHoliday, getCompany, removeHoliday, saveBranch, saveShiftTemplate, setBranchActive, setShiftTemplateActive, SHIFT_TEMPLATE_USED_MESSAGE, updateCompany } from "@/lib/data/settings";
import { DEMO_NOW, DOT3, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

describe("Cài đặt (H-7)", () => {
  it("đổi tên công ty thì getCompany trả tên mới; chỉ quản trị sửa được", () => {
    const res = updateCompany(ctxFor(U.admin), { name: "Công ty Bảo vệ Mới", hotline: "1900 1234", defaultGraceMinutes: "15" });
    expect(res.ok).toBe(true);
    expect(getCompany(getDb())).toEqual({ name: "Công ty Bảo vệ Mới", hotline: "1900 1234", defaultGraceMinutes: 15 });
    expect(() => updateCompany(ctxFor(U.hr), { name: "X", hotline: "", defaultGraceMinutes: "1" })).toThrow(ForbiddenError);
  });

  it("ngày lễ: thêm ngày tương lai, không thêm trùng, không xóa ngày đã qua", () => {
    const ctx = ctxFor(U.admin);
    expect(addHoliday(ctx, { date: "2026-12-01", name: "Ngày đã qua" })).toMatchObject({ ok: false, fieldErrors: { date: "Chỉ thêm ngày lễ trong tương lai" } });
    expect(addHoliday(ctx, { date: "2026-12-24", name: "Nghỉ cuối năm" }).ok).toBe(true);
    expect(addHoliday(ctx, { date: "2026-12-24", name: "Lần hai" }).ok).toBe(false);
    expect(removeHoliday(ctx, "2026-12-24").ok).toBe(true);
    getDb().holidays.push({ date: "2026-09-02", name: "Quốc khánh" });
    expect(removeHoliday(ctx, "2026-09-02")).toEqual({ ok: false, error: "Không xóa ngày lễ đã qua: công đã tính theo ngày này." });
  });

  it("ca mẫu đã dùng không đổi giờ được, đổi tên được; ca mới thêm được; ngừng dùng", () => {
    const ctx = ctxFor(U.admin);
    const t = getDb().shiftTemplates.find((x) => x.id === DOT3.shiftTemplates.d12)!;
    expect(saveShiftTemplate(ctx, { name: t.name, startTime: "07:00", endTime: t.endTime, breakMinutes: String(t.breakMinutes) }, t.id)).toEqual({ ok: false, error: SHIFT_TEMPLATE_USED_MESSAGE });
    expect(saveShiftTemplate(ctx, { name: "Ca ngày 12 giờ", startTime: t.startTime, endTime: t.endTime, breakMinutes: String(t.breakMinutes) }, t.id).ok).toBe(true);
    const added = saveShiftTemplate(ctx, { code: "CA-T10", name: "Ca trưa", startTime: "10:00", endTime: "18:00", breakMinutes: "30" });
    expect(added.ok).toBe(true);
    const n = getDb().shiftTemplates.find((x) => added.ok && x.id === added.data.id)!;
    expect(n).toMatchObject({ isOvernight: false, active: true });
    expect(saveShiftTemplate(ctx, { name: "Ca trưa", startTime: "22:00", endTime: "06:00", breakMinutes: "0" }, n.id).ok).toBe(true);
    expect(n.isOvernight).toBe(true);
    expect(setShiftTemplateActive(ctx, n.id, false).ok).toBe(true);
    expect(n.active).toBe(false);
  });

  it("chi nhánh: sửa thông tin; không tắt chi nhánh còn mục tiêu hoạt động", () => {
    const ctx = ctxFor(U.admin);
    expect(saveBranch(ctx, IDS.branches.hn, { name: "Chi nhánh Hà Nội 1", address: "Cầu Giấy, Hà Nội", phone: "024 0000 0001" }).ok).toBe(true);
    expect(getDb().branches.find((b) => b.id === IDS.branches.hn)!.name).toBe("Chi nhánh Hà Nội 1");
    expect(setBranchActive(ctx, IDS.branches.hn, false).ok).toBe(false);
  });
});
```

**Create** `tests/unit/users-data.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError } from "@/lib/data/errors";
import { sitesInScope } from "@/lib/data/scope";
import { createUser, getUser, listUsers, roleMatrix, setUserLocked, updateUser } from "@/lib/data/users";
import { userForSession } from "@/lib/data/auth";
import { scopeKey } from "@/lib/domain/permissions";
import { DEMO_NOW, IDS } from "@/lib/mock/fixtures";
import { getDb, resetDb } from "@/lib/mock/store";
import { ctxFor } from "./helpers";

const U = IDS.users;
beforeEach(() => resetDb({ now: DEMO_NOW }));

const freeEmployee = () => {
  const db = getDb();
  return db.employees.find((e) => e.status !== "terminated" && !db.users.some((u) => u.employeeId === e.id))!;
};

describe("Người dùng (H-1 → H-3, H-5)", () => {
  it("H-1: tạo tài khoản; trùng tên đăng nhập, bảo vệ không gắn nhân viên, nhân viên đã có tài khoản đều bị chặn", () => {
    const ctx = ctxFor(U.admin);
    const site = `site:${IDS.sites.s2}`;
    expect(createUser(ctx, { username: "admin", displayName: "Trùng tên", role: "hr", scopeKey: "company", employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { username: "Tên đăng nhập đã có" } });
    expect(createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: site, employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { employeeId: "Chỉ huy và bảo vệ phải gắn với hồ sơ nhân viên" } });
    const taken = getDb().users.find((u) => u.id === U.guardS1)!.employeeId!;
    expect(createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: site, employeeId: taken }))
      .toMatchObject({ ok: false, fieldErrors: { employeeId: "Nhân viên này đã có tài khoản baove.s01" } });
    expect(createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: "company", employeeId: freeEmployee().id }))
      .toMatchObject({ ok: false, fieldErrors: { scopeKey: "Vai trò Nhân viên bảo vệ dùng phạm vi một mục tiêu" } });
    const e = freeEmployee();
    const ok = createUser(ctx, { username: "baove.moi", displayName: "Bảo vệ mới", role: "guard", scopeKey: site, employeeId: e.id });
    expect(ok.ok).toBe(true);
    expect(e.userId).toBe(ok.ok ? ok.data.id : "");
    expect(getDb().audit.at(-1)).toMatchObject({ action: "user.create" });
    expect(() => listUsers(ctxFor(U.hr))).toThrow(ForbiddenError);
  });

  it("H-2: đổi quanly.hn sang chi nhánh HCM thì lần đọc sau thấy mục tiêu HCM; audit có trước/sau", () => {
    const db = getDb();
    const res = updateUser(ctxFor(U.admin), U.managerHn, { displayName: "Quản lý CN Hà Nội", role: "branch_manager", scopeKey: scopeKey({ type: "branch", branchId: IDS.branches.hcm }), employeeId: "" });
    expect(res.ok).toBe(true);
    const ctx = ctxFor(U.managerHn);
    const sites = sitesInScope(db, ctx.user.scope);
    expect(sites.length).toBeGreaterThan(0);
    expect(sites.every((s) => s.branchId === IDS.branches.hcm)).toBe(true);
    const a = db.audit.at(-1)!;
    expect(a.action).toBe("user.update");
    expect(a.before).toMatchObject({ scope: `branch:${IDS.branches.hn}` });
    expect(a.after).toMatchObject({ scope: `branch:${IDS.branches.hcm}` });
  });

  it("H-3: không tự khóa, không khóa quản trị cuối; khóa baove.s04 thì phiên coi như đăng xuất", () => {
    const admin = ctxFor(U.admin);
    expect(setUserLocked(admin, U.admin, true)).toEqual({ ok: false, error: "Không tự khóa tài khoản của mình." });
    const db = getDb();
    db.users.push({ ...db.users.find((u) => u.id === U.admin)!, id: "u-admin-2", username: "admin2" });
    expect(setUserLocked(ctxFor("u-admin-2"), U.admin, true).ok).toBe(true);
    // Phiên cũ của tài khoản vừa bị khóa không khóa được quản trị còn hoạt động cuối cùng
    expect(setUserLocked(admin, "u-admin-2", true)).toEqual({ ok: false, error: "Không khóa quản trị viên còn hoạt động cuối cùng." });
    expect(updateUser(ctxFor("u-admin-2"), "u-admin-2", { displayName: "Quản trị 2", role: "hr", scopeKey: "company", employeeId: "" }))
      .toMatchObject({ ok: false, fieldErrors: { role: "Không đổi vai trò của quản trị viên còn hoạt động cuối cùng" } });
    expect(setUserLocked(ctxFor("u-admin-2"), U.admin, false).ok).toBe(true);
    expect(getUser(admin, U.admin).can.lockBlock).toBe("Không tự khóa tài khoản của mình.");

    expect(setUserLocked(admin, U.guardS4, true).ok).toBe(true);
    expect(db.users.find((u) => u.id === U.guardS4)!.status).toBe("locked");
    expect(userForSession(db, U.guardS4)).toBeNull();
    expect(setUserLocked(admin, U.guardS4, false).ok).toBe(true);
    expect(userForSession(db, U.guardS4)?.id).toBe(U.guardS4);
  });

  it("H-5: ma trận quyền chỉ đọc đúng với ROLE_PERMISSIONS", () => {
    const m = roleMatrix();
    const payroll = m.find((g) => g.module === "payroll")!;
    expect(payroll.actions.find((a) => a.perm === "payroll.manage")!.roles).toMatchObject({ accountant: true, hr: false, admin: true });
    expect(m.flatMap((g) => g.actions).length).toBe(Object.keys(m.flatMap((g) => g.actions).reduce((o, a) => ({ ...o, [a.perm]: 1 }), {})).length);
  });
});
```

---

### Task 8: Quét giao diện, luồng xuyên module, gate cuối (chạy một mình, sau khi gộp Task 2–7)

**Model gợi ý:** Sonnet. **Cổng e2e:** 3158. **Worktree:** `.superpowers/wt/d3-8`.

**Files:** Modify `tests/e2e/visual-sweep.spec.ts`, `tests/e2e/m/visual-sweep-m.spec.ts`; Create `tests/e2e/m/dot3-flows.spec.ts`.

- [ ] **Step 1: Thêm route Đợt 3 vào hai bộ quét** (mọi route ở spec Đợt 3 mục 1, mỗi route với tài khoản có quyền: quản lý cho Phân ca/Chấm công, kế toán cho Lương, nhân sự cho HĐ lao động, quản trị cho Hệ thống; app với `baove.s01`). Ảnh 1440 sáng/tối, 390 sáng; axe không lỗi `serious`/`critical`; không cuộn ngang ở 390.
- [ ] **Step 2: Luồng xuyên module** `tests/e2e/m/dot3-flows.spec.ts` (một test dài, đúng chuỗi spec tổng 8.2 Đợt 3):
  1. Quản lý công bố lịch nháp S01 tuần sau (sửa lỗi seed trước) → bảo vệ S01 thấy ca trên app.
  2. Tua tới ca → bảo vệ vào ca, tua qua 22:00 tới hết ca → ra ca → chỉ huy duyệt công → kế toán duyệt lương.
  3. Kế toán thêm đơn giá mới giữa kỳ cho bảo vệ đó → tính kỳ → duyệt hết bản còn chờ (chỉ huy, kế toán) → tính lại → khóa.
  4. Chỉ huy thử sửa giờ bản vừa duyệt trong kỳ khóa → thông báo kỳ đã khóa.
  5. Bảo vệ mở Phiếu lương kỳ đó trên app → thực lĩnh khớp số ở `/luong/[code]`.
  6. Kế toán gõ URL một HĐ lao động → "Không có quyền"; nhân sự mở được.
  7. Quản trị mở Audit log lọc `payroll` → có `payroll.calculate`, `payroll.lock`.
- [ ] **Step 3: Kiểm ranh giới** – mọi route Đợt 3 gõ thẳng bằng tài khoản không có quyền → `/khong-co-quyen` (lặp trên bảng route × vai trò lấy từ `NAV`).
- [ ] **Step 4: Đối chiếu ảnh** theo danh sách điểm của spec tổng 8.3 (một nút chính mỗi màn, `StatusChip`, chip "Đề xuất", bảng không xuống dòng sai, app chữ ≥ 16px), ghi "đạt" hoặc lỗi kèm tên ảnh.
- [ ] **Step 5: Gate (3158) và gate tích hợp (3159)** *(phần không cần e2e đã đạt: lint, typecheck, Vitest, build)*; tìm `TODO`, `Chưa làm – Task`, `Đang dựng trong Đợt 3` trong `src/` → phải rỗng. Commit `test(dot-3): quét giao diện và luồng xuyên module`.

---

## Tự rà soát (writing-plans self-review)

**1. Độ phủ spec**

| Yêu cầu | Task | Kiểm bằng |
|---|---|---|
| Spec tổng 7: Phân ca (roster) | 2 | `rosters-data`, `roster-grid`, `roster.spec.ts` |
| Spec tổng 7: Chấm công (bảng công, duyệt) | 3 | `attendance-data`, `attendance.spec.ts` |
| Spec tổng 7: Lương (kỳ lương, đơn giá/công thức), Phiếu lương | 4 | `payroll-data`, `payroll-config-data`, `payroll.spec.ts` |
| Spec tổng 7: Hợp đồng (kho, Markdown + tệp gốc, soạn từ mẫu) | 6 | `contracts-data`, `contracts.spec.ts` |
| Spec tổng 7: Người dùng & phân quyền, Audit log, Cài đặt | 7 | `users-data`, `audit-log-data`, `system.spec.ts` |
| Spec tổng 7: App Lịch ca + xin nghỉ/đổi ca, Vào/ra ca, Phiếu lương | 5 | `m/shift-app`, `m/check-in`, `m/payslip-app` |
| 8.2 Phân ca: nháp → xung đột → công bố → bảo vệ thấy; đổi ca cần duyệt | 2, 5, 8 | `roster.spec.ts`, `m/dot3-flows.spec.ts` |
| 8.2 Chấm công: vào/ra → tách giờ đêm → duyệt → khóa | 3, 5, 8 | `attendance.test.ts`, `m/dot3-flows.spec.ts` |
| 8.2 Lương: đổi đơn giá giữa kỳ → tính → khóa → không sửa được → phiếu app khớp | 4, 8 | `payroll.test.ts`, `payroll-data`, `m/dot3-flows.spec.ts` |
| 8.2 Hợp đồng: upload .docx → Markdown; nhắc hạn; HĐ lao động ẩn ngoài nhân sự | 6, 8 | `docx-markdown.test.ts`, `contracts.spec.ts` |
| 8.2 Phân quyền: gán phạm vi chi nhánh → đăng nhập lại đúng phạm vi | 7 | `system.spec.ts` |
| R10: công thức an toàn, không eval | 1 | `formula.test.ts` (chặn `process`, `constructor`, `[]`) |
| NFR-1, NFR-4 (gồm log đăng nhập), NFR-11 | 1, 4, 6, 7 | `permissions-dot3`, `session-lock`, `payroll-data` ca 5 |

Phần **không** làm có chủ ý: engine OR-Tools (Q1), AI điền mẫu, `.docx`/`.xlsx` thật (Q15, Q19), lưu tệp thật (Q18), ảnh vào ca (Q6), vào ca offline (Q7), sửa ma trận quyền (Q22), đổi ca hai chiều (Q5).

**2. Quét chỗ trống.** Đã tìm `TBD`, `TODO`, "tương tự Task", "điền sau": không có. Trang tạm và chữ ký hàm của Task 1 là bước có chủ ý; Task 8 Step 5 kiểm không còn sót.

**3. Nhất quán kiểu.** Code logic thuần (7 file) và test của nó (6 file, 35 ca) chép từ bản nháp đã chạy đạt bằng Node 22 với TypeScript strict + `noUncheckedIndexedAccess`; khối kiểu Đợt 3 và diff quyền đã typecheck/chạy test riêng. Tên hàm trong cột "Produces" của Task 2–4 là hợp đồng giữa các task; Task 1 tạo chữ ký từ chính các dòng đó.

**4. Đã kiểm gì (v0.2).** Cài gói theo lockfile trong sandbox (`pnpm install --frozen-lockfile`). Trên nhánh `feat/dot-3`: `tsc --noEmit` sạch, `eslint .` sạch, Vitest 107 file / 819 test đạt, `next build` đạt (đủ route Đợt 3 gồm `/he-thong/{nguoi-dung,vai-tro,audit-log,cai-dat}`).

**5. Chưa làm.** E2E chưa chạy vì chưa tải trình duyệt Playwright: `roster`, `attendance`, `payroll`, `contracts`, `system`, `m/*` và `visual-sweep` đã viết nhưng có thể cần sửa bộ chọn khi chạy lần đầu. Task 8 Step 1 mới thêm route web vào `visual-sweep.spec.ts` (chưa thêm vào `m/visual-sweep-m.spec.ts`); Step 2 (`m/dot3-flows.spec.ts`), Step 3, Step 4 chưa làm vì cần chạy e2e.
