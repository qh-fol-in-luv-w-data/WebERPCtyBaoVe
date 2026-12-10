# Báo cáo kiểm chứng đợt 1

Ngày chạy: 10/12/2026. Nhánh `feat/ui-par-c7`, nền là commit `f23c7cf` (gồm 1a, 1b Task 1–12, 1c Task 1–6). Các lệnh dưới đây chạy trên `f23c7cf` cộng các sửa của Task 7 (mục 2.3); SHA của commit chứa các sửa này ghi ở báo cáo bàn giao, không ghi ở đây vì chưa tồn tại lúc chạy.

Phân biệt: "đã chạy" = có output trong phiên này; "chưa kiểm" = không chạy được hoặc nằm ngoài phạm vi.

## 1. Phạm vi 17 màn đợt 1 (spec mục 7)

Cột "Quét giao diện" = route đã được `visual-sweep.spec.ts` mở ở 1440 và 390px, sáng và tối (axe serious/critical = 0, không cuộn ngang ở 390px, không lỗi console).

| # | Màn | Route | Quét giao diện | Test E2E chức năng (theo tên test) |
|---|---|---|---|---|
| 1 | Đăng nhập | `/dang-nhap` | pass | `auth.spec.ts` |
| 2 | Tổng quan | `/tong-quan` | pass | `dashboard-scope.spec.ts` |
| 3 | Giám sát tuần tra | `/tuan-tra` | pass | `patrol-monitor.spec.ts` |
| 4 | Xem ô tuần tra | `/tuan-tra?ngay=…&o=…` | pass | `patrol-monitor.spec.ts` (sheet ô) |
| 5 | Cấu hình mục tiêu | `/muc-tieu`, `/muc-tieu/[id]` | pass | `site-config.spec.ts` |
| 6 | Nhân sự – danh sách | `/nhan-su` | pass | `employees-list.spec.ts` |
| 7 | Nhân sự – chi tiết | `/nhan-su/[id]` (+ `?tab=dao-tao`) | pass | `employee-detail.spec.ts`, `employee-records.spec.ts` |
| 8 | Nhân sự – tạo/sửa | `/nhan-su/moi`, sửa theo section trong chi tiết | pass (trang tạo) | `employee-create.spec.ts`, `employee-detail.spec.ts` (sửa) |
| 9 | Xuất lý lịch | `/nhan-su/ly-lich?ids=…` | pass | `profile-export.spec.ts` |
| 10 | Báo cáo ngày | `/bao-cao-ngay`, `/bao-cao-ngay/[id]` | pass | `daily-report.spec.ts` |
| 11 | App – Đăng nhập | `/m/dang-nhap` | pass | `m/guard-today.spec.ts` |
| 12 | App – Hôm nay | `/m` | pass | `m/guard-today.spec.ts` |
| 13 | App – Danh sách ô | `/m/tuan-tra` | pass | `m/guard-today.spec.ts` |
| 14 | App – Chụp ảnh + checklist | sheet trong `/m/tuan-tra` và `/m` | không quét riêng (là hộp thoại) | `m/patrol-capture.spec.ts` |
| 15 | App – Hàng đợi đồng bộ | `/m/dong-bo` | pass | `m/offline-sync.spec.ts` |
| 16 | KH – Báo cáo ngày | `/r/[token]` | pass | `client-report.spec.ts` |
| 17 | KH – Link hết hạn/thu hồi | `/r/[token]` (404) | pass | `client-report.spec.ts` |

Route phụ cũng được quét: `/khong-co-quyen`, `/nhan-su/so-quan-ly-lao-dong`, `/hop-dong` (trang "đang xây dựng"), `/m/lich-ca`, `/m/hoc-tap`, `/m/tai-khoan`.

## 2. Kết quả kiểm thử (đã chạy)

Chạy trong `apps/web`, `E2E_PORT=3123`, E2E ngoài sandbox với Chromium có sẵn.

| Lệnh | Kết quả |
|---|---|
| `corepack pnpm lint` | sạch, không cảnh báo |
| `corepack pnpm typecheck` | sạch |
| `corepack pnpm test` (Vitest: unit + component, gồm test tương phản token `contrast*.test.ts`) | 33 file, 309 test pass, 0 fail |
| `corepack pnpm build` | thành công |
| `corepack pnpm e2e` (cả hai project) | 104 pass, 0 fail, 0 bỏ qua, 0 flaky |

Tách theo project (từ `playwright test --list`): `desktop` 82 test (trong đó 25 là quét giao diện), `mobile` 22 test (`tests/e2e/m/`). Lần chạy trước có test fail đã được sửa ở 2.3 (không có test nào bị sửa kỳ vọng).

### 2.1 Quét giao diện

`apps/web/tests/e2e/visual-sweep.spec.ts`: 25 route x 2 viewport (1440, 390) x 2 theme (sáng, tối) = 100 ảnh, lưu ở `apps/web/tests/e2e/__screenshots__/` (không commit, đã thêm vào `.gitignore`). Mỗi tổ hợp kiểm axe (wcag2a, wcag2aa, wcag21aa) không còn lỗi serious/critical; ở 390px kiểm `scrollWidth - innerWidth <= 1`; cuối mỗi route kiểm không lỗi console (trừ dòng 404 của trang "Link không còn hiệu lực"). Kết quả lần chạy cuối: 25/25 pass.

Lưu ý phạm vi: quét chạy trong project `desktop` (Desktop Chrome, đổi viewport), kể cả các route `/m`, nên không phải thiết bị Pixel 7 thật; kiểm cảm ứng/camera nằm ở 22 test project `mobile`.

### 2.2 Duyệt ảnh bằng mắt (chỉ một phần)

Đã xem trực tiếp: `tong-quan` (390 sáng, 1440 tối), `m-hom-nay` 390 tối, `nhan-su-chi-tiet` 390 tối, `bao-cao-chi-tiet` 390 sáng, `m-tuan-tra` 390 sáng. Chưa xem 94 ảnh còn lại. Quan sát:
- Chip trạng thái (Bỏ sót, Không an toàn, Đã hết hạn, Sắp hết hạn, Đang làm, Đã duyệt…) đều có icon và chữ.
- Vàng đồng chỉ thấy ở vạch mục đang chọn của sidebar (ảnh tổng quan 1440 tối).
- Không thấy chữ tràn hay đè nhau trong các ảnh đã xem; chế độ tối đọc được.
- Ảnh chụp `fullPage` làm thanh điều hướng đáy của `/m` (cố định) hiện giữa trang và sidebar web dừng ở chiều cao 900px: đây là hệ quả của cách chụp, không phải lỗi bố cục.
- Focus ring: ảnh tĩnh không thể hiện. Đã đo bằng script tạm (đã xóa) sau 6 lần Tab ở `/tong-quan` và `/m/dang-nhap`: phần tử focus có `:focus-visible` đúng và vòng 2px (box-shadow). Ở sidebar vòng focus dùng màu `--sidebar-ring` = vàng đồng (xem mục 5).

### 2.3 Lỗi tìm thấy khi quét và đã sửa trong app

Lần quét đầu: 6/25 route fail. Mọi sửa nhỏ, không tắt rule, không thêm ngoại lệ trong test.

| Lỗi | Sửa | File |
|---|---|---|
| axe `color-contrast` ở tab chưa chọn (nhân sự chi tiết, mục tiêu chi tiết, nền sáng): chữ `text-foreground/60` trên nền muted | đổi thành `text-muted-foreground` (token đã có test tương phản) | `apps/web/src/components/ui/tabs.tsx` |
| axe `scrollable-region-focusable`: vùng bảng cuộn ngang không focus được bằng bàn phím | thêm `tabIndex={0}` + outline khi focus cho các khung `overflow-x-auto` | `apps/web/src/components/ui/table.tsx`, `apps/web/src/components/patterns/simple-table.tsx`, `apps/web/src/components/patterns/data-table/data-table.tsx`, `apps/web/src/components/patrol/patrol-grid.tsx`, `apps/web/src/app/(admin)/nhan-su/so-quan-ly-lao-dong/page.tsx` |
| Cuộn ngang ở 390px (báo cáo ngày chi tiết 427px; trang KH): chip "Đã duyệt bởi … lúc …" là `whitespace-nowrap` | chip này cho phép xuống dòng (`max-w-full whitespace-normal`) | `apps/web/src/components/reports/daily-report-view.tsx` |
| Phòng ngừa cho cùng lỗi trên (cột lưới ngầm có thể bị nội dung kéo rộng) | `grid-cols-1` cho bố cục báo cáo ngày. Không đo riêng tác dụng của thay đổi này; nguyên nhân cuộn ngang đã đo là chip nói trên | `apps/web/src/app/(admin)/bao-cao-ngay/[id]/page.tsx` |

Thay đổi khác: `.gitignore` gốc (không có `apps/web/.gitignore`) thêm `apps/web/tests/e2e/__screenshots__/`, thay cho dòng cũ chỉ bỏ qua `*-actual*`.

Hệ quả của `tabIndex={0}` trên mọi khung bảng cuộn: thêm một điểm dừng Tab cho mỗi bảng, kể cả bảng chưa tràn. Chấp nhận để giữ sửa nhỏ.

## 3. Đối chiếu kịch bản spec 8.2 (đợt 1, 19 dòng)

Đối chiếu theo tên test và kết quả pass của lần chạy E2E đầy đủ (104/104). Tôi chưa đọc lại từng assertion để xác nhận khớp từng ý "Kiểm tra kết quả" của spec.

| # | Kịch bản | File test | Kết quả |
|---|---|---|---|
| 1 | Đăng nhập & phân quyền | `employees-list.spec.ts` (chỉ huy), `patrol-monitor.spec.ts` (URL mục tiêu khác), `auth.spec.ts` | pass |
| 2 | Phạm vi | `dashboard-scope.spec.ts` | pass |
| 3 | Hồ sơ – danh sách | `employees-list.spec.ts` | pass |
| 4 | Hồ sơ – tạo | `employee-create.spec.ts` | pass |
| 5 | Hồ sơ – sửa (cảnh báo rời trang, audit trước/sau) | `employee-detail.spec.ts` | pass |
| 6 | Thêm bằng cấp/khen thưởng | `employee-records.spec.ts`, `profile-export.spec.ts` | pass |
| 7 | Tuân thủ | `employee-records.spec.ts`, `employees-list.spec.ts` | pass |
| 8 | Quyền xem tab (IA-9) | `employee-detail.spec.ts` | pass |
| 9 | Một nguồn sự thật (IA-5) | `employee-detail.spec.ts` | pass |
| 10 | Sổ quản lý lao động (15 cột) | `labor-book.spec.ts` | pass |
| 11 | Xuất lý lịch (7 nhóm, lịch sử xuất) | `profile-export.spec.ts` | pass |
| 12 | Cấu hình mục tiêu (8 ô ngày mai) | `site-config.spec.ts` | pass |
| 13 | App – chụp ảnh | `m/patrol-capture.spec.ts` | pass |
| 14 | App – ảnh trùng | `m/patrol-capture.spec.ts` | pass |
| 15 | App – không an toàn | `m/patrol-capture.spec.ts` | pass |
| 16 | App – offline | `m/offline-sync.spec.ts` | pass |
| 17 | Bỏ sót | `m/missed-slot.spec.ts` | pass |
| 18 | Báo cáo ngày | `daily-report.spec.ts`, `client-report.spec.ts` | pass |
| 19 | Cách ly KH | `client-report.spec.ts` | pass |

## 4. Lệch so với spec/plan

- Link KH sai/hết hạn/thu hồi trả 404 qua `notFound()` (không phải 410); spec 8.2 đã cập nhật theo.
- Sổ quản lý lao động xuất CSV (nhãn "Xuất Excel (CSV)"), không phải .xlsx; ô bắt đầu bằng `= + - @` được thêm tiền tố `'` để tránh chèn công thức khi mở bằng Excel (Ruling 23, 1b).
- Xuất lý lịch/PDF dùng hộp thoại in của trình duyệt; xuất PDF/DOCX phía server chờ câu B3.
- Ảnh tuần tra lưu dạng data URL trong bộ nhớ, không có kho tệp thật. Khi có kho tệp phải phục vụ qua route theo token cho trang KH.
- Dashboard (spec dòng 145): biểu đồ chỉ có "tuân thủ hôm qua theo mục tiêu"; chưa có bộ chọn khoảng thời gian và loading/lỗi riêng từng panel (Ruling 30, 1b: khoảng hở spec chưa xử lý).
- Hàng đợi offline giữ giờ chụp của thiết bị (đúng spec); độ lệch giờ thiết bị/server hiện ở sheet ô cho người giám sát (Ruling 1c-2). Giờ thiết bị do người dùng đặt được, nên giờ chụp chỉ là tín hiệu, giờ server mới là bằng chứng.
- Cờ ảnh "gần giống" dùng aHash tính ở client, chỉ là tín hiệu yếu; chặn trùng tuyệt đối dựa SHA-256 tính ở server (Ruling 1c-3).
- Mục KPI "Sự cố đang mở" liên kết tới `/su-co` chưa có route (route đợt sau).
- Mục tiêu: thiếu trạng thái mục tiêu ở header/danh sách và định biên ở tab Nhân sự (spec 6.4); chỉ có thêm điểm/lịch, chưa sửa/ngưng (1b Task 10, chưa xử lý).

## 5. Rủi ro mở và việc để sau

Bảo mật và dữ liệu:
- Cookie phiên chưa có cờ `secure` (chấp nhận cho demo); trước production cần che đường dẫn `/r/*` trong access log hạ tầng vì token nằm trên URL.
- API nộp tuần tra: replay theo `clientId` không so sánh nội dung/hash payload; không backoff/giới hạn thử lại 5xx ở hàng đợi; mục hàng đợi cũ không có `ownerId` sẽ mồ côi (chưa có dữ liệu thật nên chưa xảy ra).
- Phiếu lý lịch/audit: ghi nhận quyền CCCD "hiện" khi người dùng thiếu `employee.read_sensitive` và payload còn chứa CCCD/địa chỉ khi nhóm ẩn (phiếu vẫn che) — chờ quyết định B4/B5.
- Sự cố gửi KH không lọc loại nội bộ (cần quyết định nghiệp vụ); `getDailyReport` trả danh sách link (có tên người nhận) — ledger 1b ghi nhận, chưa đánh giá lại trong lần này.
- Một số thông tin vẫn lộ theo phạm vi rộng: `userNames` trả mọi user; `duplicateIdError` có thể nêu mã NV (đã xử lý một phần ở Ruling 21).
- Sổ lao động: route CSV dùng `user.scope` thay `getViewScope`, thiếu `Cache-Control: no-store` ở một số đường (đã có no-store ở route kiểm bởi test), cột bậc nghề ánh xạ từ chứng chỉ NVBV chờ pháp chế.

Sản phẩm/UX:
- Vàng đồng: spec và test chỉ cho vạch mục chọn sidebar, nhưng `--sidebar-ring` (vòng focus trong sidebar) cũng là vàng đồng. Không phải trạng thái; cần chủ sản phẩm xác nhận cho phép hay đổi.
- Hộp thoại chụp: camera vẫn bật sau khi gửi; chọn An toàn/Không an toàn khác biệt chủ yếu bằng màu ở một số chỗ (đã có icon + chữ ở chip, chưa soát hết); đóng sheet được khi đang gửi.
- Chặn `/m` chỉ ở layout; điều hướng phía client có thể không chạy lại layout.
- Biểu đồ tổng quan: trục tên mục tiêu rộng 150px, hẹp ở 390px (ảnh đã xem vẫn đọc được).

Chưa kiểm / chờ người khác:
- Camera và offline mới được kiểm ở mức trình duyệt (camera giả của Chromium, chế độ offline của Playwright); app di động thật cần test riêng. Chưa kiểm trên Safari/iOS (đã ghi nhận Safari không trả focus về ô sau khi đóng sheet).
- Chưa có service worker (ngoài phạm vi); hàng đợi chỉ hoạt động khi trang đang mở.
- ERD bổ sung (spec 6.11) chờ dev duyệt; pháp chế xác nhận NĐ 145/2020 (15 cột sổ lao động) và câu B3–B5.
- Chưa chạy bộ kiểm trang in (`emulateMedia print`) cho trang KH trong lần quét này; chỉ có hộp thoại in được dùng thủ công ở các task trước.
- Chưa duyệt bằng mắt 94/100 ảnh (mục 2.2); đề nghị dev duyệt thư mục `apps/web/tests/e2e/__screenshots__/` (tạo lại bằng `corepack pnpm e2e --project=desktop tests/e2e/visual-sweep.spec.ts`).
- Chưa chạy review cuối toàn đợt; còn các minor deferred trong sổ theo dõi của từng task (không liệt kê hết ở đây).

## 6. Kết luận trạng thái

Các cổng lint, typecheck, unit/component, build, E2E desktop+mobile và quét axe/cuộn ngang/console đã chạy và đạt như số liệu ở mục 2. Chưa đủ điều kiện nói "xong đợt 1" theo spec 8.5 vì: ảnh chưa được dev duyệt, kiểm tra in trang KH chưa chạy, và khoảng hở spec Ruling 30 chưa xử lý. Quyết định chấp nhận các khoảng hở này thuộc người có thẩm quyền của dự án.
