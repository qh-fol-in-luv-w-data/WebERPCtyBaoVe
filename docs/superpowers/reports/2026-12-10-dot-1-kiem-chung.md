# Báo cáo kiểm chứng đợt 1

Ngày chạy: 10/12/2026. Nhánh `feat/ui-par-c7`, nền `f23c7cf` (gồm 1a, 1b Task 1–12, 1c Task 1–6).

**Commit lúc chạy cổng: `d2c6e2f`** (working tree sạch khi chạy). Các lệnh ở mục 2 chạy trên commit này. Commit sau đó chỉ đổi tài liệu (báo cáo này), không đổi mã.

Quy ước: "đã chạy" = có output trong phiên này. Nội dung ghi "nguồn: sổ 1b/1c, chưa kiểm lại" là chép lại từ sổ theo dõi của controller, tôi không tự xác minh.

## 1. Phạm vi 17 màn đợt 1 (spec mục 7)

Cột "Trạng thái" chỉ nói màn có route và các test liên quan đã pass; chưa đối chiếu từng yêu cầu của màn với spec. Cột "Quét giao diện" = route đã được `visual-sweep.spec.ts` mở ở 1440 và 390px, sáng và tối (URL cuối đúng route, có `main` và `h1`, axe serious/critical = 0, không cuộn ngang ở 390px, không lỗi console).

| # | Màn | Route | Trạng thái | Quét giao diện | Test E2E liên quan (theo tên file, đã pass) |
|---|---|---|---|---|---|
| 1 | Đăng nhập | `/dang-nhap` | xong (có route + test pass) | pass | `auth.spec.ts` |
| 2 | Tổng quan | `/tong-quan` | xong (có route + test pass) | pass | `dashboard-scope.spec.ts` |
| 3 | Giám sát tuần tra | `/tuan-tra` | xong (có route + test pass) | pass | `patrol-monitor.spec.ts` |
| 4 | Xem ô tuần tra | `/tuan-tra?ngay=…&o=…` | xong (có route + test pass) | pass | `patrol-monitor.spec.ts` (sheet ô) |
| 5 | Cấu hình mục tiêu | `/muc-tieu`, `/muc-tieu/[id]` | xong (có route + test pass) | pass | `site-config.spec.ts` |
| 6 | Nhân sự – danh sách | `/nhan-su` | xong (có route + test pass) | pass | `employees-list.spec.ts` |
| 7 | Nhân sự – chi tiết | `/nhan-su/[id]` (+ `?tab=dao-tao`) | xong (có route + test pass) | pass | `employee-detail.spec.ts`, `employee-records.spec.ts` |
| 8 | Nhân sự – tạo/sửa | `/nhan-su/moi`, sửa theo section trong chi tiết | xong: tạo; sửa theo section trong chi tiết (test sửa nơi ở) | pass (trang tạo) | `employee-create.spec.ts`, `employee-detail.spec.ts` (sửa) |
| 9 | Xuất lý lịch | `/nhan-su/ly-lich?ids=…` | xong (có route + test pass) | pass | `profile-export.spec.ts` |
| 10 | Báo cáo ngày | `/bao-cao-ngay`, `/bao-cao-ngay/[id]` | xong (có route + test pass) | pass | `daily-report.spec.ts` |
| 11 | App – Đăng nhập | `/m/dang-nhap` | xong (có route + test pass) | pass | `m/guard-today.spec.ts` |
| 12 | App – Hôm nay | `/m` | xong (có route + test pass) | pass | `m/guard-today.spec.ts` |
| 13 | App – Danh sách ô | `/m/tuan-tra` | xong (có route + test pass) | pass | `m/guard-today.spec.ts` |
| 14 | App – Chụp ảnh + checklist | sheet trong `/m/tuan-tra` và `/m` | xong (hộp thoại, test mobile pass) | không quét riêng (là hộp thoại) | `m/patrol-capture.spec.ts` |
| 15 | App – Hàng đợi đồng bộ | `/m/dong-bo` | xong (có route + test pass) | pass | `m/offline-sync.spec.ts` |
| 16 | KH – Báo cáo ngày | `/r/[token]` | xong (có route + test pass) | pass | `client-report.spec.ts` |
| 17 | KH – Link hết hạn/thu hồi | `/r/[token]` (404) | xong (có route + test pass) | pass | `client-report.spec.ts` |

Route phụ cũng được quét: `/khong-co-quyen`, `/nhan-su/so-quan-ly-lao-dong`, `/hop-dong` (trang "đang xây dựng"), `/m/lich-ca`, `/m/hoc-tap`, `/m/tai-khoan`.

## 2. Kết quả kiểm thử (đã chạy)

Chạy trong `apps/web`, `E2E_PORT=3123`, E2E ngoài sandbox với Chromium có sẵn.

| Lệnh | Kết quả |
|---|---|
| `corepack pnpm lint` | sạch, không cảnh báo |
| `corepack pnpm typecheck` | sạch |
| `corepack pnpm test` (Vitest: `tests/unit/**` + `tests/component/**`; `include` trong `vitest.config.ts` nên gồm cả `contrast.test.ts`, `contrast-tokens.test.ts`) | 34 file, 312 test pass, 0 fail |
| `corepack pnpm build` | thành công |
| `corepack pnpm e2e` (cả hai project) | 104 pass; dòng tổng kết của Playwright không có mục fail/skipped/flaky |

Tách theo project (từ `playwright test --list`, lần trước khi thêm test): `desktop` 82 test (25 là quét giao diện), `mobile` 22 test (`tests/e2e/m/`). Test mới của vòng sửa là test component (`tests/component/scroll-region.test.tsx`, 3 test) nên số E2E không đổi.

### 2.1 Quét giao diện

`apps/web/tests/e2e/visual-sweep.spec.ts`: 25 route x 2 viewport (1440, 390) x 2 theme (sáng, tối) = 100 ảnh, lưu ở `apps/web/tests/e2e/__screenshots__/` (không commit, đã thêm vào `.gitignore`). Mỗi tổ hợp kiểm: HTTP status; URL cuối cùng (pathname + query) đúng route đã mở (bắt chuyển hướng); có `main` và `h1` trong DOM (route `?o=` mở sheet modal nên h1 chỉ kiểm có trong DOM và kiểm thêm dialog hiển thị); tiêu đề cho 5 route đặc trưng; axe (wcag2a, wcag2aa, wcag21aa) không còn lỗi serious/critical; ở 390px `scrollWidth - innerWidth <= 1`. Trang `khong-co-quyen` kiểm câu thông báo; hai trang đăng nhập kiểm mỗi tài khoản demo là một nút gửi có chữ (không có ô nhập chữ nên không có nhãn trường để kiểm); trang 404 của link thu hồi kiểm câu "Link đã hết hạn, đã bị thu hồi hoặc không đúng" và không có KPI, bảng, tên mục tiêu. Console: chỉ bỏ qua đúng lỗi "Failed to load resource … 404" có URL là chính route `/r/…` đang kiểm. Kết quả lần chạy cuối: 25/25 pass.

Lưu ý phạm vi: quét chạy trong project `desktop` (Desktop Chrome, đổi viewport), kể cả các route `/m`, nên không phải thiết bị Pixel 7 thật; kiểm cảm ứng/camera nằm ở 22 test project `mobile`.

### 2.2 Duyệt ảnh bằng mắt (chỉ một phần)

Đã xem trực tiếp: `tong-quan` (390 sáng, 1440 tối), `m-hom-nay` 390 tối, `nhan-su-chi-tiet` 390 tối, `bao-cao-chi-tiet` 390 sáng, `m-tuan-tra` 390 sáng. Chưa xem 94 ảnh còn lại. Quan sát (chỉ trên các ảnh đã xem):
- Chip trạng thái (Bỏ sót, Không an toàn, Đã hết hạn, Sắp hết hạn, Đang làm, Đã duyệt…) đều có icon và chữ.
- Trong ảnh tổng quan 1440 tối, vàng đồng thấy ở vạch mục đang chọn của sidebar; ảnh tĩnh không có trạng thái focus nên không phản ánh vòng focus (xem dưới).
- Không thấy chữ tràn hay đè nhau trong các ảnh đã xem; chế độ tối đọc được.
- Ảnh chụp `fullPage` làm thanh điều hướng đáy của `/m` (cố định) hiện giữa trang và sidebar web dừng ở chiều cao 900px: đây là hệ quả của cách chụp, không phải lỗi bố cục.
- Focus ring: ảnh tĩnh không thể hiện. Đã đo bằng script tạm (đã xóa) sau 6 lần Tab ở `/tong-quan` và `/m/dang-nhap`: phần tử focus có `:focus-visible` đúng và vòng 2px (box-shadow). Vòng focus trong sidebar lấy màu `--sidebar-ring`, trong `globals.css` đặt cùng giá trị với `--brass` (vàng đồng); ở `/tong-quan` màu đo được của vòng khác với `/m/dang-nhap`, khớp với điều này (xem mục 5).

### 2.3 Lỗi tìm thấy khi quét và đã sửa trong app

Lần quét đầu: 6/25 route fail. Không tắt rule, không thêm ngoại lệ trong test.

| Lỗi | Sửa | File |
|---|---|---|
| axe `color-contrast` ở tab chưa chọn (nền sáng): chữ `text-foreground/60` trên nền muted | đổi thành `text-muted-foreground` | `apps/web/src/components/ui/tabs.tsx` |
| axe `scrollable-region-focusable`: khung bảng cuộn ngang không focus được bằng bàn phím | Vòng 1 thêm `tabIndex={0}` cho từng khung; review chỉ ra lỗi (hai điểm dừng lồng nhau, không có tên). Vòng 2: một thành phần dùng chung `ScrollRegion` — lúc SSR không có role/tabIndex; sau khi mount, chỉ khi `scrollWidth > clientWidth` (đo bằng ResizeObserver) mới thành `role="region"` có tên (từ `label` hoặc `<caption>`) và `tabIndex=0`. Bỏ các khung bọc trùng | `apps/web/src/components/ui/scroll-region.tsx` (mới), `ui/table.tsx` (thêm prop `regionLabel`, `containerClassName`), `patterns/simple-table.tsx`, `patterns/data-table/data-table.tsx` (thêm prop `label`), `patrol/patrol-grid.tsx`, `nhan-su/so-quan-ly-lao-dong/page.tsx`, ba nơi gọi DataTable: `bao-cao-ngay/report-table.tsx`, `muc-tieu/site-table.tsx`, `nhan-su/employee-table.tsx` |
| Cuộn ngang ở 390px (`/bao-cao-ngay/[id]` lệch 427px; trang KH): chip "Đã duyệt bởi … lúc …" là `whitespace-nowrap` | chip cho phép xuống dòng (`max-w-full whitespace-normal`) | `apps/web/src/components/reports/daily-report-view.tsx` |
| Phòng ngừa | `grid-cols-1` cho bố cục báo cáo ngày; không đo riêng tác dụng, nguyên nhân cuộn ngang đã đo là chip trên | `apps/web/src/app/(admin)/bao-cao-ngay/[id]/page.tsx` |

Test của `ScrollRegion` (`apps/web/tests/component/scroll-region.test.tsx`, jsdom, giả lập `scrollWidth`/`clientWidth`): bảng tràn có đúng một phần tử `tabindex` và là region có tên; tên lấy từ caption khi không có nhãn; bảng vừa khung không có `tabindex` và không có region. Chưa chụp RED trước khi viết component.

Giới hạn: kiểm "một điểm dừng Tab" ở E2E thật chưa có; chỉ có test component và axe trong quét.

Khác: `.gitignore` gốc (không có `apps/web/.gitignore`) thêm `apps/web/tests/e2e/__screenshots__/`, thay cho dòng cũ chỉ bỏ qua `*-actual*`.

Ghi chú locale ảnh chụp: `playwright.config.ts` đã đặt `locale: "vi-VN"` và `timezoneId: "Asia/Ho_Chi_Minh"` từ trước. Ô ngày gốc của Chromium vẫn hiện `mm/dd/yyyy` trong ảnh (xem `nhan-su-moi-390-light.png`); thử thêm `--lang=vi-VN` cho Chromium không đổi kết quả nên đã bỏ. Ô ngày hiển thị theo ngôn ngữ giao diện của trình duyệt/hệ điều hành máy chạy test; chưa có cách đã xác minh để ép trong Playwright.

## 3. Đối chiếu kịch bản spec 8.2 (đợt 1, 19 dòng)

Cột kết quả chỉ nói test liên quan (chọn theo tên test) đã pass trong lần chạy E2E đầy đủ. **Chưa đối chiếu assertion của test với cột "Kiểm tra kết quả" của spec**, nên chưa kết luận kịch bản "đạt".

| # | Kịch bản | Test liên quan | Kết quả chạy (chưa đối chiếu assertion với spec) |
|---|---|---|---|
| 1 | Đăng nhập & phân quyền | `employees-list.spec.ts` (chỉ huy), `patrol-monitor.spec.ts` (URL mục tiêu khác), `auth.spec.ts` | test liên quan pass |
| 2 | Phạm vi | `dashboard-scope.spec.ts` | test liên quan pass |
| 3 | Hồ sơ – danh sách | `employees-list.spec.ts` | test liên quan pass |
| 4 | Hồ sơ – tạo | `employee-create.spec.ts` | test liên quan pass |
| 5 | Hồ sơ – sửa (cảnh báo rời trang, audit trước/sau) | `employee-detail.spec.ts` | test liên quan pass |
| 6 | Thêm bằng cấp/khen thưởng | `employee-records.spec.ts`, `profile-export.spec.ts` | test liên quan pass |
| 7 | Tuân thủ | `employee-records.spec.ts`, `employees-list.spec.ts` | test liên quan pass |
| 8 | Quyền xem tab (IA-9) | `employee-detail.spec.ts` | test liên quan pass |
| 9 | Một nguồn sự thật (IA-5) | `employee-detail.spec.ts` | test liên quan pass |
| 10 | Sổ quản lý lao động (15 cột) | `labor-book.spec.ts` | test liên quan pass |
| 11 | Xuất lý lịch (7 nhóm, lịch sử xuất) | `profile-export.spec.ts` | test liên quan pass |
| 12 | Cấu hình mục tiêu (8 ô ngày mai) | `site-config.spec.ts` | test liên quan pass |
| 13 | App – chụp ảnh | `m/patrol-capture.spec.ts` | test liên quan pass |
| 14 | App – ảnh trùng | `m/patrol-capture.spec.ts` | test liên quan pass |
| 15 | App – không an toàn | `m/patrol-capture.spec.ts` | test liên quan pass |
| 16 | App – offline | `m/offline-sync.spec.ts` | test liên quan pass |
| 17 | Bỏ sót | `m/missed-slot.spec.ts` | test liên quan pass |
| 18 | Báo cáo ngày | `daily-report.spec.ts`, `client-report.spec.ts` | test liên quan pass |
| 19 | Cách ly KH | `client-report.spec.ts` | test liên quan pass |

## 4. Lệch so với spec/plan

Ghi chú nguồn: mỗi mục ghi rõ nguồn. "Quan sát" = thấy trong lần chạy/đọc mã của vòng này. "Nguồn: sổ 1b/1c, chưa kiểm lại" = chép từ sổ theo dõi của controller, không tự xác minh.

- Link KH sai/hết hạn/thu hồi trả 404 qua `notFound()` thay vì 410; spec 8.2 đã ghi 404. Quan sát: quét 25/25 pass, `kh-het-hieu-luc` trả 404 với trang "Link không còn hiệu lực".
- Sổ quản lý lao động xuất CSV, nhãn nút "Xuất Excel (CSV)", không phải .xlsx. Quan sát: đọc `so-quan-ly-lao-dong/page.tsx`. Tiền tố `'` cho ô bắt đầu bằng `= + - @` (Ruling 23): nguồn: sổ 1b/1c, chưa kiểm lại.
- Xuất lý lịch/PDF dùng hộp thoại in của trình duyệt; PDF/DOCX phía server chờ câu B3. Nguồn: brief Task 7, chưa kiểm lại.
- Ảnh tuần tra lưu dạng data URL trong bộ nhớ, chưa có kho tệp thật; khi có phải phục vụ qua route theo token cho trang KH. Nguồn: sổ 1b/1c, chưa kiểm lại.
- Dashboard: spec dòng 145 yêu cầu bộ chọn khoảng thời gian và loading/lỗi riêng từng panel; brief chỉ làm "hôm qua theo mục tiêu" (Ruling 30, 1b). Đã xử lý phần logic ở vòng sửa sau review cuối (I5, Ruling F-2); giao diện tối giản, đợt 2 tạo kiểu lại.
- Hàng đợi offline giữ giờ chụp của thiết bị, và trạng thái ô (đúng giờ/trễ/bỏ sót) được tính theo giờ chụp trên thiết bị (`capturedAtDevice`), không theo giờ server nhận; giờ server chỉ được lưu kèm và độ lệch hiện ở sheet ô cho giám sát (Ruling 1c-2). Vì giờ thiết bị chỉnh được, sau review cuối (I1, Ruling F-1) server chặn thêm: không nhận bài nộp khi báo cáo ngày của ô đã duyệt/đã gửi KH (409 `REPORT_LOCKED`) và khi giờ server đã quá hạn ân hạn của ô + 12 giờ (409 `TOO_LATE`); số liệu báo cáo được chốt lúc duyệt.
- Cờ ảnh "gần giống" dùng aHash ở client, tín hiệu yếu; chặn trùng tuyệt đối bằng SHA-256 ở server (Ruling 1c-3). Nguồn: sổ 1c, chưa kiểm lại.
- KPI "Sự cố đang mở" liên kết tới `/su-co`: route này là trang chờ đợt 2 (đi qua catch-all `[...dangXayDung]`), không phải 404. Trước đây người thiếu `patrol.read` thấy KPI và bị dẫn sang `/khong-co-quyen`; sau review cuối (I5) KPI và link chỉ hiện khi có quyền xem trang đích.
- Mục tiêu: thiếu trạng thái mục tiêu ở header/danh sách và định biên ở tab Nhân sự (spec 6.4); chỉ có thêm điểm/lịch, chưa sửa/ngưng. Nguồn: sổ 1b (Task 10), chưa kiểm lại.

## 5. Ngoài phạm vi, để đợt sau

Theo brief và ràng buộc chung của đợt 1 (không làm trong đợt này): tải tệp thật lên kho tệp; gửi email; điều động nhân sự; sửa quan hệ gia đình sau khi tạo; vào/ra ca và lịch ca; học tập (đào tạo); báo cáo tuần của chỉ huy; service worker; xuất PDF/DOCX phía server (chờ câu B3). Các trang tương ứng hiện báo "thuộc đợt N" hoặc "đang xây dựng" (quan sát: route `/hop-dong`, `/m/lich-ca`, `/m/hoc-tap` được quét và mở được).

## 6. Rủi ro mở và việc chờ người khác

Mọi mục dưới đây (trừ mục "Quan sát") nguồn: sổ 1b/1c, chưa kiểm lại.

Bảo mật và dữ liệu:
- Cookie phiên chưa có cờ `secure` (demo); trước production cần che `/r/*` trong access log hạ tầng vì token nằm trên URL.
- API nộp tuần tra: hàng đợi không backoff/giới hạn thử lại 5xx (M2, để sau); mục hàng đợi cũ không có `ownerId` sẽ mồ côi. (Replay theo `clientId` nay so ô + hash ảnh – S1.)
- Phiếu lý lịch: payload còn chứa địa chỉ khi nhóm ẩn (phiếu vẫn che); chờ quyết định B4/B5. (Audit ghi CCCD "hiện" khi thiếu `employee.read_sensitive` đã sửa – S6.)
- Sự cố gửi KH chưa lọc loại nội bộ (cần quyết định nghiệp vụ); `getDailyReport` trả danh sách link có tên người nhận.
- `userNames` trả mọi user; route CSV sổ lao động dùng `user.scope` thay `getViewScope`; cột bậc nghề ánh xạ từ chứng chỉ NVBV chờ pháp chế.

Sản phẩm/UX:
- Quan sát: `--sidebar-ring` trong `globals.css` bằng `--brass` nên vòng focus trong sidebar là vàng đồng, trong khi quy tắc là vàng đồng chỉ dùng cho vạch mục chọn. Cần chủ sản phẩm quyết định cho phép hay đổi màu vòng focus.
- Hộp thoại chụp: camera vẫn bật sau khi gửi; một số chỗ chọn An toàn/Không an toàn chỉ phân biệt bằng màu. Nguồn: sổ 1c. (Đóng sheet khi đang gửi đã chặn – S7.)
- Chặn `/m` chỉ ở layout; điều hướng client có thể không chạy lại layout. Nguồn: sổ 1c.
- Biểu đồ tổng quan: trục tên mục tiêu rộng 150px, hẹp ở 390px. Nguồn: sổ 1b (Task 11); ảnh `tong-quan-390` đã xem vẫn đọc được.

Chưa kiểm / chờ người khác:
- Camera và offline mới kiểm ở mức trình duyệt (camera giả Chromium, offline của Playwright); app di động thật cần test riêng. Chưa kiểm Safari/iOS (sổ 1b ghi Safari không trả focus về ô sau khi đóng sheet).
- ERD bổ sung (spec 6.11) chờ dev duyệt; pháp chế xác nhận NĐ 145/2020 và câu B3–B5. Nguồn: brief Task 7.
- Quét giao diện chạy trong project `desktop`; không phải thiết bị Pixel 7.
- Chưa kiểm trang in của trang KH (`emulateMedia print`).
- Chưa duyệt bằng mắt 94/100 ảnh (mục 2.2); thư mục `apps/web/tests/e2e/__screenshots__/`, tạo lại bằng `corepack pnpm e2e --project=desktop tests/e2e/visual-sweep.spec.ts`.
- Chưa có E2E kiểm số điểm dừng Tab của bảng cuộn ở trình duyệt thật.
- Đã chạy review cuối toàn đợt và vòng sửa (mục 8); còn nhiều minor deferred trong sổ từng task, không liệt kê hết.

## 7. Kết luận trạng thái

Các cổng lint, typecheck, unit/component, build, E2E desktop+mobile và quét (URL, main/h1, axe, cuộn ngang, console) đã chạy và đạt như mục 2 trên commit `d2c6e2f`. Chưa đủ điều kiện nói "xong đợt 1" theo spec 8.5 vì: ảnh chưa được dev duyệt, chưa kiểm trang in KH, chưa đối chiếu assertion với kịch bản spec 8.2, và khoảng hở Ruling 30 chưa xử lý. Quyết định chấp nhận các khoảng hở thuộc người có thẩm quyền của dự án.

## 8. Sửa sau review cuối

Danh sách sửa: `.superpowers/sdd/2026-12-10-dot-1c-app-bao-ve-va-trang-kh/final-review-findings.md` (controller phân xử, Ruling F-1, F-2, F-3) và quyết định của chủ sản phẩm về M8 (S13). Nhánh `feat/ui-par-final1`, gốc `b7a32ba`. Bằng chứng RED/GREEN và kết quả cổng ở `final-fix-report.md` cùng thư mục.

Bắt buộc sửa:
- I1: báo cáo đã duyệt/đã gửi KH không đổi số liệu nữa: API nộp trả 409 `REPORT_LOCKED` khi báo cáo ngày của ô đã duyệt/gửi, 409 `TOO_LATE` khi giờ server quá `graceUntil` + 12 giờ; duyệt lưu bản chốt số liệu, trang quản trị và `/r` dùng bản chốt; chỉ cho duyệt khi ô cuối cùng của ngày đã hết ân hạn; danh sách bảo vệ theo phân công hiệu lực vào ngày báo cáo.
- I2: hàng đợi offline chỉ bỏ ảnh khi API của app trả mã lỗi nghiệp vụ; 200 HTML, 413/404 không JSON, 408, 429 giữ `pending`.
- I3: chặn lịch chồng khoảng ngày + khung giờ với lịch đang hiệu lực của cùng điểm và điểm đã ngưng; lưới dựng ô theo từng slot, hai ô cùng nhãn giờ đều hiện.
- I4: chặn `effectiveFrom` trước hôm nay; lịch lưu `createdAt`, không sinh ô cho ngày/ô trước lúc tạo.
- I5: Tổng quan có tham số `khoang` (hôm qua/7 ngày/30 ngày), mỗi phần có Suspense + vùng lỗi riêng có nút Thử lại; phần tuần tra/ngoại lệ/sự cố cần `patrol.read`, chứng chỉ cần `employee.read`, báo cáo chờ duyệt cần `report.read`.

Nên sửa:
- S1: replay `clientId` khác ô hoặc khác ảnh → 409 `CLIENT_ID_CONFLICT`.
- S2: hợp đồng quá `effectiveTo` không còn tính hiệu lực.
- S3: `generateSlots` không lặp khi chu kỳ ≤ 0.
- S4: Enter trên checkbox/nút trong dòng bảng không mở xem nhanh.
- S5: lưu phần hồ sơ chỉ nhận section có thật.
- S6: audit xuất lý lịch ghi `id_number` bị ẩn khi người xuất thiếu `employee.read_sensitive`.
- S7: hộp chụp không đóng khi đang gửi, hỏi trước khi bỏ ảnh chưa gửi, không vượt 2 ảnh.
- S8: vùng cuộn bảng thiếu nhãn và caption dùng tên chung "Vùng cuộn bảng".
- S9: lỗi server focus vào trường lỗi đầu tiên.
- S10: sau thu hồi link và xóa giấy tờ, focus về tiêu đề nhóm.
- S11: API đặt giờ thử nghiệm trả 400 với ngày không hợp lệ.
- S12: sửa mục 4 và 6 của báo cáo này, thêm mục 8.
- S13 (chủ sản phẩm quyết M8): mã số BHXH và số HĐLĐ ẩn với người thiếu `employee.read_sensitive` trên chi tiết hồ sơ, tab tuân thủ, sổ lao động và CSV, audit; số CCCD trên giấy tờ đính kèm cũng được che.

Không sửa vòng này (Ruling F-3): M2 backoff hàng đợi, M3 phiên giả, M4 token trong access log, khoảng hở màn mục tiêu, `req.text()` không giới hạn, lọc sự cố gửi KH.

