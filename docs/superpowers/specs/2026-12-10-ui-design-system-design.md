# Thiết kế UI/UX và design system – WebERP công ty dịch vụ bảo vệ

> **Trạng thái:** bản nháp v0.1 – 2026-12-10. Đã duyệt 3 phần thiết kế với dev trong phiên làm việc
> 2026-12-10; **chờ dev duyệt bản viết**. Khách hàng chưa xem.
> **Đầu vào:** [requirements.md](../../requirements.md) v0.2, [erd.md](../../erd.md) v0.1,
> [plan.md](../../plan.md) v0.1, [ui-ux/research.md](../../ui-ux/research.md),
> [ui-ux/ia-research.md](../../ui-ux/ia-research.md).
> **Nhánh:** `feat/ui-design-system`.

## 1. Mục tiêu và phạm vi

**Mục tiêu:** dựng giao diện thật bằng Next.js cho cả 3 bề mặt của WebERP, phủ R1–R10, đủ đẹp và nhất quán
để demo với khách, và làm nền cho MVP (dùng đúng kiến trúc, sau này chỉ thay lớp dữ liệu giả bằng API).

**Bề mặt:**

| Bề mặt | Route | Người dùng |
|---|---|---|
| Web quản trị | `/(admin)/…` | Admin, quản lý chi nhánh, nhân sự, kế toán, chỉ huy mục tiêu |
| App bảo vệ (mobile-web) | `/m/…` | Bảo vệ, chỉ huy mục tiêu |
| Trang khách hàng | `/r/[token]` báo cáo ngày, `/s/[token]` khảo sát | Người liên hệ của KH (không tài khoản) |

**Ngoài phạm vi:** API và đăng nhập thật (chỉ đăng nhập giả + chuyển vai trò); xuất PDF/DOCX thật (chỉ xem
trước + CSS in; xuất thật làm sau bằng docxtemplater theo `plan.md`); app Expo; đa ngôn ngữ (chỉ tiếng Việt).
App bảo vệ ở đây là mobile-web để chốt UX; app thật sẽ viết lại bằng Expo theo đúng thiết kế này.

**Module R8, R9, R10** khách **chưa yêu cầu** (xem `requirements.md`). Màn của các module này vẫn được làm,
nhưng trong menu và trên màn hiển thị nhãn **"Đề xuất"** để không bị hiểu là phạm vi đã chốt.

## 2. Kiến trúc code

- **Repo:** pnpm workspace; ứng dụng duy nhất lúc này là `apps/web`. Chưa dựng Turborepo, API, Expo.
- **Stack:** Next.js 16 (App Router) · TypeScript strict · Tailwind CSS v4 · shadcn/ui (component copy vào
  repo, MIT) · TanStack Table · nuqs (trạng thái lọc/sort/phân trang trên URL) · Recharts (qua shadcn charts) ·
  lucide-react · date-fns (locale `vi`) · react-hook-form + zod (form và validate).
- **Lớp dữ liệu:**
  - `src/lib/domain/` – kiểu dữ liệu (bám theo `erd.md`) và **logic nghiệp vụ thuần** (tính trạng thái ô tuần
    tra, thâm niên, giờ công, lương theo đơn giá/công thức…). Không phụ thuộc React, test được độc lập.
  - `src/lib/mock/` – bộ sinh dữ liệu giả có **seed cố định** (tên Việt, CCCD giả có tiền tố dễ nhận biết, 1–2
    chi nhánh, 3 KH, 5 mục tiêu, 30–60 bảo vệ) và một **kho dữ liệu trong bộ nhớ** phía server.
  - `src/lib/data/` – hàm truy vấn async và **server action** đọc/ghi kho trong bộ nhớ. Đây là ranh giới sẽ thay
    bằng API thật; UI chỉ gọi lớp này.
  - Mỗi thao tác ghi tạo một bản ghi audit giả (người, hành động, trước/sau) để hiển thị dòng thời gian.
  - Endpoint `POST /api/test/reset` khôi phục kho về seed. **Chỉ bật khi biến môi trường `E2E=1`**, trả 404 ở
    mọi chế độ khác.
- **Đăng nhập giả:** chọn tài khoản demo theo vai trò; vai trò + phạm vi lưu trong cookie. Có **bộ chuyển vai
  trò** trên topbar ở chế độ demo. Menu và dữ liệu lọc theo vai trò/phạm vi ngay trong lớp `data` (mô phỏng
  việc server chặn quyền), không chỉ ẩn trên giao diện.
- **Cấu trúc thư mục chính:**

```
apps/web/
  src/app/(admin)/…        # web quản trị
  src/app/m/…              # app bảo vệ
  src/app/r/[token]/       # báo cáo ngày cho KH
  src/app/s/[token]/       # khảo sát KH
  src/app/api/test/reset/  # chỉ khi E2E=1
  src/components/ui/       # shadcn (MIT)
  src/components/patterns/ # DataTable, PatrolGrid, StatusChip, RecordLayout, FormSection…
  src/lib/{domain,mock,data}/
  tests/unit/  tests/e2e/
```

## 3. Hệ thị giác

### 3.1 Định hướng

Kết hợp **A – Tĩnh lặng chuyên nghiệp** (bố cục gọn, mật độ dữ liệu cao, màu chỉ dành cho trạng thái) và
**C – Doanh nghiệp ấm áp** (nền xám đá ấm, thương hiệu xanh rêu đậm, nhấn vàng đồng tiết chế).

### 3.2 Token

Token là CSS variable theo đúng tên của shadcn (`--background`, `--foreground`, `--primary`, `--muted`,
`--border`, `--ring`, `--sidebar-*`, `--chart-*`…), khai báo cho chế độ sáng và tối, đưa vào Tailwind v4 qua
`@theme`. Giá trị cụ thể (OKLCH) chốt khi dựng và phải qua script kiểm tra tương phản (mục 8.4).

| Nhóm | Quy định |
|---|---|
| Font | **Be Vietnam Pro** (giao diện) · số dùng `tabular-nums` · **JetBrains Mono** cho mã NV, CCCD, số hợp đồng |
| Nền, chữ, viền | Thang xám đá ấm (stone) |
| Thương hiệu – chính | Xanh rêu đậm: nút chính, mục menu đang chọn, focus ring, liên kết |
| Thương hiệu – nhấn | Vàng đồng: **chỉ** logo, vạch chỉ báo menu đang chọn, điểm nhấn hiếm. **Không** dùng cho trạng thái |
| Bo góc | 8px cho control · 12px cho card |
| Mật độ bảng | Gọn: dòng 36px · Thoáng: dòng 44px (người dùng chọn, nhớ theo trình duyệt) |
| Chế độ tối | Suy ra từ cùng bộ token. App bảo vệ tự tối 18:00–06:00, có nút đổi tay. Trang KH luôn sáng |

### 3.3 Trạng thái

Dùng chung cho cả 3 bề mặt, khai báo thành token `--status-*`. Trạng thái **luôn có icon + nhãn**, không chỉ
dựa vào màu.

| Trạng thái | Màu | Dấu hiệu kèm |
|---|---|---|
| Đúng giờ | Xanh lục tươi (khác xanh rêu thương hiệu) | Icon ✓ |
| Trễ | Hổ phách | Icon đồng hồ |
| Bỏ sót | Đỏ | Icon ✕ |
| Không an toàn | Đỏ thẫm | Icon ! + nền gạch chéo |
| Chưa tới giờ | Viền xám | – |
| Chờ đồng bộ | Xanh dương | Viền chấm |

Màu thương hiệu chỉ xuất hiện trên khung giao diện, không trong ô dữ liệu, nên không lẫn với "Đúng giờ".
Các trạng thái nghiệp vụ khác (hợp đồng sắp hết hạn, kỳ lương đã khóa, đơn chờ duyệt…) dùng cùng component
`StatusChip` với bảng ánh xạ riêng.

## 4. App shell

### 4.1 Web quản trị

- **Sidebar** (shadcn sidebar): thu gọn về icon (Cmd/Ctrl+B), thành ngăn kéo trên mobile. Nhóm menu:

| Nhóm | Mục |
|---|---|
| – | Tổng quan |
| Vận hành | Giám sát tuần tra · Sự cố & việc cần xử lý · Báo cáo ngày · Báo cáo tuần |
| Nhân sự | Hồ sơ nhân sự · Lý lịch · Sổ quản lý lao động · Đào tạo |
| Ca & công *(Đề xuất)* | Phân ca · Chấm công · Lương |
| Khách hàng | Khách hàng · Dự án & mục tiêu · Khảo sát · Hợp đồng *(Đề xuất)* |
| Hệ thống | Người dùng & phân quyền · Audit log · Cài đặt |

- **Topbar:** breadcrumb · **bộ chọn phạm vi** (Toàn công ty / Chi nhánh / Mục tiêu, NFR-1; mọi số liệu lọc theo
  phạm vi) · **Cmd+K** (tìm nhân viên, mục tiêu, KH, hợp đồng; chạy lệnh như "Xuất lý lịch…", "Tạo hồ sơ") ·
  chuông cảnh báo · menu người dùng · (chế độ demo) bộ chuyển vai trò.
- Menu ẩn mục theo quyền; quyền thật được kiểm ở lớp `data`.

### 4.2 App bảo vệ (`/m`)

- Thanh tab dưới: **Hôm nay · Tuần tra · Lịch ca · Học tập**. Chỉ huy có thêm mục **Báo cáo tuần** trong Hôm nay.
- Nút chính đặt ở vùng ngón cái, cao ≥ 56px. Đăng xuất nằm trong trang Tài khoản, xa các nút chính.
- Banner trạng thái mạng + số mục chờ đồng bộ luôn hiển thị khi có mục chưa gửi.

### 4.3 Trang KH

Header: logo Công ty, tên KH, mục tiêu, ngày, hạn hiệu lực link. Bố cục một cột, in được (CSS `@media print`).
Không có điều hướng sang dữ liệu khác ngoài phạm vi của token (NFR-5).

## 5. Pattern dùng chung

| Pattern | Mô tả | Dùng ở |
|---|---|---|
| `DataTable` | Lọc phân loại có đếm số, tìm kiếm, ẩn/hiện cột, mật độ, **chế độ xem đã lưu**, thanh thao tác hàng loạt khi chọn dòng, phân trang. Trạng thái trên URL. Bấm dòng mở **sheet xem nhanh** bên phải | Mọi danh sách |
| `PatrolGrid` | Hàng = điểm tuần tra, cột = khung giờ, ô = chip trạng thái. Bấm ô mở ảnh + metadata (giờ thiết bị/giờ server, người chụp, checklist, cờ ảnh trùng/gần giống). 3 kích thước: admin, KH, mobile | Giám sát tuần tra, báo cáo ngày, app |
| `StatusChip` / `StatusDot` | Trạng thái mục 3.3 + trạng thái nghiệp vụ | Toàn hệ thống |
| `RecordLayout` | Header (avatar/tên, chip tóm tắt, thao tác chính) · tab · cột phải **dòng thời gian hoạt động** từ audit | Trang chi tiết |
| `FormSection` | Section có tiêu đề + mô tả ngắn; trường xếp **một cột** (chỉ ghép 2–3 trường ngắn cùng cụm trên một dòng, ví dụ Số CCCD · Ngày cấp · Nơi cấp); **thanh Lưu dính dưới** khi có thay đổi; lỗi tại trường; cảnh báo rời trang khi chưa lưu | Mọi form |
| `KpiCard`, `ChartPanel`, `ExceptionList` | KPI kèm chênh lệch; biểu đồ có bộ chọn khoảng thời gian; danh sách ngoại lệ ưu tiên. Mỗi panel có loading/lỗi riêng | Dashboard |
| `RosterGrid` | Nhân viên × ngày, hàng "ca trống", chuyển sang dạng danh sách, bước Nháp → Công bố | Phân ca |
| `EmptyState`, skeleton, `ErrorState` | Skeleton đúng hình bố cục; màn rỗng có lời mời + nút hành động | Toàn hệ thống |
| `ConfirmDialog`, toast hoàn tác | Thao tác nguy hiểm (xóa, khóa kỳ lương, thu hồi link) mở dialog nêu hậu quả; thao tác hoàn tác được dùng toast "Hoàn tác" | Toàn hệ thống |

**Văn phong giao diện:** tiếng Việt, câu ngắn, nút bắt đầu bằng động từ ("Lưu hồ sơ", "Xuất lý lịch"), không
dùng "Vui lòng…", lỗi nói rõ chuyện gì xảy ra và cần làm gì.

## 6. Kiến trúc thông tin – nhóm tab, section, trường

Mục tiêu: mỗi tab, section, trường đều có **lý do đặt ở đó** – theo biểu mẫu chuẩn Việt Nam khi có, nếu không
thì theo cấu trúc phổ biến của ERP/HRIS lớn. Nguồn và mức độ xác minh ở
[ui-ux/ia-research.md](../../ui-ux/ia-research.md). Ký hiệu cột "Căn cứ": **[VN-n]** = mục n bảng 1 của file đó;
**[ERP]** = bảng 2; **[F-n]** = nguyên tắc n bảng 3.

### 6.1 Quy tắc chung (áp dụng cho mọi màn)

| # | Quy tắc | Căn cứ |
|---|---|---|
| IA-1 | Trang chi tiết luôn theo khuôn: **header** (danh tính, trạng thái, số liệu chính, thao tác chính) → **tab** → **section** → trường; **panel Hoạt động** bên phải (dưới 1280px chuyển thành tab "Hoạt động" cuối cùng) | [F-7], [F-9] |
| IA-2 | Tối đa 7 tab, nhãn 1–3 từ, **tab dùng nhiều nhất đặt đầu** và mở mặc định | [F-5] |
| IA-3 | Thứ tự section trong một tab **theo biểu mẫu chuẩn VN** nếu có (TT06/2023, Điều 21 BLLĐ, Điều 95, Mẫu 01-LĐTL, Mẫu 1.9); không có thì theo mẫu số chung của ERP | [VN], [ERP] |
| IA-4 | Form một cột; mỗi section ≤ 9 trường (quy ước nội bộ), quá thì tách section | [F-1], [F-11] |
| IA-5 | **Một nguồn sự thật:** dữ liệu sinh ra ở module khác hiển thị **chỉ đọc kèm liên kết về nơi sửa** (ví dụ kết quả đào tạo trên hồ sơ lấy từ R3; quá trình công tác lấy từ lịch sử điều động) – để không ai hỏi "sửa cái này ở đâu" | [F-4] |
| IA-6 | **Tạo mới** = một trang dài, section theo thứ tự biểu mẫu, có mục lục neo bên trái. **Sửa** = sửa tại từng section (nút "Sửa" trên section), không mở lại cả form | [F-3], [F-6] |
| IA-7 | Luồng dài có hướng dẫn (báo sự cố, nhận việc nhân viên mới) = các bước + trang **Xem lại** trước khi gửi | [F-8] |
| IA-8 | Lịch sử có ngày hiệu lực (quá trình công tác, đơn giá, hợp đồng) hiển thị **mới nhất trước**, dòng đang áp dụng có chip "Hiện hành" | [ERP] SAP |
| IA-9 | Tab/section nhạy cảm (Hợp đồng & lương) **ẩn hẳn** với người không có quyền, không hiển thị dạng khóa | NFR-1 |
| IA-10 | **Tối thiểu hóa dữ liệu:** không thu trường không có mục đích nghiệp vụ. Không dùng các mục chỉ dành cho cán bộ công chức trong TT06/2023 (tôn giáo, thành phần xuất thân, Đảng/đoàn thể, quân hàm). Dân tộc, quốc tịch giữ vì TK1-TS cần | [F-4], [VN-6], NFR-3 |

### 6.2 Hồ sơ nhân sự (R1)

**Header:** ảnh · mã NV · họ tên · chức danh · chi nhánh · mục tiêu đang trực · trạng thái · thâm niên · SĐT ·
chip cảnh báo (chứng chỉ NVBV sắp/đã hết hạn, thiếu giấy tờ tuân thủ). **Thao tác:** Sửa · Xuất lý lịch ·
Điều động.

| Tab (thứ tự) | Section (thứ tự) | Trường chính | Căn cứ |
|---|---|---|---|
| **1. Công tác** (mặc định – vận hành dùng nhiều nhất) | Vị trí hiện tại | Chi nhánh, chức danh, mục tiêu đang trực, chỉ huy trực tiếp, ngày vào làm, thâm niên | [ERP] mẫu số chung: công việc đứng đầu |
| | Quá trình công tác | Bảng: từ–đến, mục tiêu, dự án/KH, vai trò (chỉ đọc, từ điều động) | [VN-1] mục 33; IA-5 |
| | Lịch ca & chấm công gần đây *(Đề xuất, R8)* | 7 ngày gần nhất: ca, giờ vào/ra | IA-5 |
| **2. Cá nhân** | Nhận dạng | Họ tên, giới tính, ngày sinh, nơi sinh, quê quán, dân tộc, quốc tịch | [VN-1] mục I; [VN-6] |
| | Giấy tờ tùy thân | Số CCCD · ngày cấp · nơi cấp; mã số BHXH | [VN-1], [VN-6] |
| | Liên hệ và địa chỉ | SĐT, email, địa chỉ thường trú, nơi ở hiện tại (+ vị trí trên bản đồ cho R8) | [VN-6]; [ERP] Odoo Private |
| | Liên hệ khẩn cấp | Họ tên, quan hệ, SĐT | [ERP] Odoo, SAP |
| | Quan hệ gia đình | Bảng: quan hệ, họ tên, năm sinh, nghề nghiệp, nơi ở | [VN-1] mục 36 |
| | Sức khỏe | Chiều cao, cân nặng, nhóm máu, ngày khám sức khỏe gần nhất | [VN-1]; [VN-7] |
| **3. Đào tạo & chứng chỉ** | Chứng chỉ nghiệp vụ bảo vệ | Số, ngày cấp, cơ quan cấp, ngày hết hạn, trạng thái (còn hạn / sắp hết / hết hạn) | [VN-7] |
| | Trình độ | Học vấn phổ thông, trình độ chuyên môn | [VN-1], [VN-5], [VN-7] (yêu cầu THCS) |
| | Bằng cấp, chứng chỉ khác | Bảng: loại, tên, nơi cấp, ngày cấp, hết hạn, tệp | [VN-1] mục 32 |
| | Khóa đào tạo nội bộ | Bảng (chỉ đọc, từ R3): khóa, ngày hoàn thành, điểm, đạt | [VN-1] mục 32; IA-5 |
| **4. Khen thưởng & kỷ luật** | Khen thưởng | Bảng: ngày, hình thức, nội dung, số quyết định, mục tiêu | [VN-1] mục 35 |
| | Kỷ luật | Bảng: ngày, hình thức, hành vi, số quyết định, mục tiêu | [VN-1] mục 35 |
| **5. Hợp đồng & lương** (chỉ nhân sự/kế toán) | Hợp đồng lao động | Bảng hiệu lực: số HĐ, loại, ngày ký, từ–đến, trạng thái → mở chi tiết HĐ | [VN-2]; IA-8 |
| | Đơn giá theo giờ *(Đề xuất, R10)* | Bảng hiệu lực: đơn giá, từ–đến | IA-8 |
| | Bảo hiểm | Mã số BHXH (liên kết tab Cá nhân), ngày tham gia | [VN-5] (g) |
| **6. Hồ sơ & tuân thủ** | Kiểm tra điều kiện bảo vệ | Checklist tự tính: đủ 18 tuổi · THCS · giấy khám sức khỏe · lý lịch tư pháp/bản khai lý lịch · chứng chỉ NVBV còn hạn · HĐLĐ đã ký | [VN-7] |
| | Giấy tờ đính kèm | Bảng: loại, số, ngày cấp, hết hạn, tệp (CCCD, giấy khám, lý lịch tư pháp, bằng cấp scan…) | [ERP] BambooHR Documents |
| | Lịch sử xuất lý lịch | Bảng: thời điểm, người xuất, KH/dự án, tệp | R2 |
| | Tài khoản app | Tên đăng nhập, trạng thái, lần đăng nhập cuối | [ERP] Odoo Settings (cuối) |

**Form tạo hồ sơ** (IA-6): Nhận dạng → Giấy tờ tùy thân → Liên hệ và địa chỉ → Liên hệ khẩn cấp → Quan hệ gia
đình → Trình độ → Chứng chỉ NVBV → Vào làm (chi nhánh, chức danh, ngày vào làm) – theo thứ tự sơ yếu lý lịch [VN-1],
vì người nhập thường chép từ bản giấy. Thứ tự **tab** khi xem khác thứ tự **form** khi tạo là có chủ ý: xem theo
tần suất dùng (IA-2), nhập theo thứ tự giấy tờ (IA-3, [F-3]).

**Sổ quản lý lao động** (NĐ 145/2020, [VN-5]) **không** là một tab – vì mọi trường đã có ở các tab trên. Làm thành
**báo cáo** trong Nhân sự → "Sổ quản lý lao động": bảng 15 cột theo thứ tự Điều 3, lọc theo chi nhánh/kỳ, xuất Excel.

### 6.3 Phiếu lý lịch xuất cho KH (R2)

Thứ tự theo sơ yếu lý lịch [VN-1]: Thông tin cá nhân (ảnh) → Trình độ & đào tạo (học vấn, chứng chỉ NVBV, khóa
đào tạo kèm ngày) → Thâm niên & các mục tiêu đã làm → Khen thưởng → Kỷ luật → Xác nhận của Công ty (người lập,
ngày). Đủ 7 nhóm thông tin của R2. Việc hiển thị CCCD và kỷ luật trên phiếu **chờ pháp chế** (câu B4, B5) – màn
xem trước có công tắc ẩn/hiện từng nhóm.

### 6.4 Khách hàng, dự án, mục tiêu

| Hồ sơ | Header | Tab (thứ tự) → section | Căn cứ |
|---|---|---|---|
| **Khách hàng** | Tên, MST, chi nhánh phụ trách, trạng thái; số dự án đang chạy, số mục tiêu, kết quả khảo sát gần nhất | **Tổng quan** (Thông tin pháp lý · Phụ trách) → **Người liên hệ** (cờ nhận báo cáo ngày / khảo sát) → **Dự án** → **Mục tiêu** → **Hợp đồng dịch vụ** → **Khảo sát & phản hồi** | [ERP] Client → Site; Ironclad/Juro (hợp đồng tách tab) |
| **Dự án** | Mã, KH, HĐ căn cứ, thời gian, trạng thái, quân số | **Tổng quan** (Phạm vi dịch vụ · Thời hạn · Căn cứ hợp đồng) → **Mục tiêu** → **Định biên** (quân số theo ca) → **Báo cáo** (tuân thủ tuần tra, báo cáo ngày/tuần) → **Khảo sát** | [VN-8] (HĐ dịch vụ nêu mục tiêu, số ca, quân số/ca) |
| **Mục tiêu** | Mã, tên, KH, dự án hiệu lực, địa chỉ, chỉ huy, trạng thái, % tuân thủ 7 ngày | **Tổng quan** (Vị trí · Liên hệ tại chỗ · Dự án áp dụng) → **Tuần tra** (Điểm tuần tra · Lịch tuần tra · Checklist) → **Nhân sự** (đang điều động · định biên) → **Báo cáo** (ngày · tuần · sự cố) | [ERP] TrackTik Site → Checkpoint → Tour |

Thứ tự section trong **Lịch tuần tra** theo đúng các trường `patrol_schedule`: điểm áp dụng → ngày trong tuần →
cửa sổ giờ → chu kỳ (phút) → thời gian ân hạn → số ảnh tối thiểu → checklist → hiệu lực từ–đến. Có phần **xem
trước số ô** sẽ sinh ra cho ngày mai.

### 6.5 Vận hành: tuần tra, sự cố, báo cáo

| Màn | Bố cục (thứ tự) | Căn cứ |
|---|---|---|
| **Giám sát tuần tra** | Thanh lọc (ngày, dự án, mục tiêu) → hàng KPI (tuân thủ %, đúng giờ, trễ, bỏ sót, không an toàn, chờ đồng bộ) → `PatrolGrid` → cột phải: ngoại lệ ưu tiên | [ERP] TrackTik live feed, Belfry |
| **Ô tuần tra (sheet)** | Ảnh → kết quả checklist → thời gian (khung giờ, giờ thiết bị, giờ server, trạng thái) → người chụp, thiết bị, vị trí → cờ chống gian lận (trùng/gần giống) → sự cố liên quan | R4, NFR-7 |
| **Báo sự cố** (bước) | 1 Thông tin chung (loại, mức độ, thời gian, mục tiêu/điểm, người báo) → 2 Diễn biến → 3 Người liên quan & nhân chứng → 4 Thiệt hại & biện pháp đã xử lý, cơ quan đã báo → 5 Ảnh/tệp → 6 Xem lại & gửi. Trên app: bước 1 điền sẵn khi đi từ ô "Không an toàn"; bước 3–4 tùy chọn | [ERP] ASIS; [VN-9]; IA-7 |
| **Chi tiết sự cố** | Header (mã, loại, mức độ, trạng thái) → section theo đúng thứ tự các bước trên → **Theo dõi khắc phục** (việc cần xử lý) → panel Hoạt động. **In** theo bố cục Biên bản Mẫu 1.9 NĐ 30/2020 | [VN-9] |
| **Báo cáo ngày (web + trang KH)** | Header (KH, mục tiêu, ngày, ca, hạn link) → KPI → lưới tuần tra → sự cố → ảnh tiêu biểu → bảo vệ trực ca, giờ vào/ra → ghi chú chỉ huy + "Đã duyệt bởi/lúc" → tải PDF | research.md mục 2.3; [ERP] DAR |
| **Báo cáo tuần (R7)** | Header (mục tiêu, tuần, chỉ huy, trạng thái) → Tổng hợp tuần (tự tính) → Nội dung theo mẫu → Sự cố trong tuần (tự lấy) → Tồn đọng (việc chuyển từ tuần trước) → Kiến nghị → Duyệt | [ERP] weekly commander report; R7 |

### 6.6 Đào tạo, khảo sát (R3, R6)

| Màn | Bố cục | Căn cứ |
|---|---|---|
| **Lộ trình** | Thông tin chung → Khóa học (thứ tự, bắt buộc/tùy chọn) → Đối tượng áp dụng → Tiến độ học viên | [ERP] Docebo |
| **Khóa học** | Tab: Thông tin chung → Nội dung (bài học theo thứ tự) → Bài kiểm tra → Học viên & kết quả | [ERP] Moodle, Docebo |
| **Cài đặt bài kiểm tra** | Chung (tên, loại: trắc nghiệm/checklist) → Thời gian (giới hạn phút) → Chấm điểm (điểm đạt, số lần làm tối đa) → Hiển thị (xáo trộn câu hỏi) | [ERP] Moodle 4.5 |
| **Mẫu khảo sát** | Thông tin → Câu hỏi (theo dự án / theo từng mục tiêu) | R6 |
| **Lịch gửi khảo sát** | Kích hoạt (khi kết thúc dự án / định kỳ ngày …) → Phạm vi (KH, dự án) → Người nhận → Hạn trả lời | R6 (F1) |
| **Kết quả khảo sát** | KPI đạt/không đạt → theo dự án/mục tiêu → câu trả lời → việc khắc phục đã sinh | R6 |

### 6.7 Ca, công, lương (R8, R10 – Đề xuất)

| Màn | Bố cục | Căn cứ |
|---|---|---|
| **Ca (sheet trong roster)** | Mục tiêu/vị trí → Nhân viên (trống = ca trống) → Ngày, giờ, nghỉ → Lặp lại → Ghi chú → Trạng thái (nháp/đã công bố) | [ERP] Odoo Planning, Deputy |
| **Bảng công** | Header (NV, kỳ, trạng thái) → dòng công: kế hoạch vs thực tế, phương thức chấm → ngoại lệ (trễ, thiếu giờ ra, làm thêm) → **Duyệt 2 bước: duyệt công (chỉ huy) → duyệt lương (kế toán)** | [ERP] Deputy |
| **Kỳ lương** | Header (mã kỳ, từ–đến, ngày chốt, trạng thái Nháp/Đã tính/Đã khóa) → Bảng lương → Điều chỉnh → Nhật ký tính/khóa | [ERP] Odoo batch |
| **Cột bảng lương** | STT · Mã NV · Họ tên · Giờ thường · Giờ đêm · Giờ làm thêm · Giờ lễ · Lương giờ công · Phụ cấp · Tổng thu nhập · Khấu trừ · Thực lĩnh – theo thứ tự Mẫu 01-LĐTL, lược cột không áp dụng | [VN-4] |
| **Phiếu lương** | Header (NV, kỳ, chức danh, mục tiêu) → Giờ công → **Thu nhập** (lương, làm thêm, làm đêm, phụ cấp) → **Khấu trừ** (nội dung + số tiền) → **Thực lĩnh** → Căn cứ tính (đơn giá, phiên bản công thức – thu gọn) | [VN-3] Điều 95 khoản 3 |
| **Cấu hình lương** | Đơn giá (theo NV/chức danh, mốc hiệu lực) · Công thức (biểu thức, biến, phiên bản, hiệu lực, người duyệt) · Khoản lương | [ERP] Odoo salary rules |

### 6.8 Hợp đồng (R9 – Đề xuất)

| Màn | Bố cục | Căn cứ |
|---|---|---|
| **HĐ dịch vụ** | Header (số HĐ, KH, giá trị, hiệu lực, trạng thái, tự gia hạn) → **Tổng quan** (Các bên · Thời hạn & gia hạn/báo trước · Giá trị) → **Dự án & mục tiêu áp dụng** → **Văn bản & phụ lục** (phiên bản, file gốc, bản Markdown) → **Nhắc hạn** | [ERP] Ironclad, Juro; [VN-8] |
| **HĐ lao động** | Header (số HĐ, NV, loại, hiệu lực, trạng thái) → **Tổng quan** → **Văn bản & phụ lục** → **Nhắc hạn** | [VN-2] |
| **Soạn HĐ từ mẫu** | Form điền placeholder, section theo đúng thứ tự nội dung bắt buộc: HĐLĐ theo 10 nhóm Điều 21 / TT 10/2020 [VN-2] (nhóm Lương tách: mức lương · phụ cấp · khoản bổ sung · hình thức và kỳ trả); HĐ dịch vụ theo mẫu thông dụng [VN-8]: Các bên → Nội dung dịch vụ (mục tiêu, số ca, quân số/ca, nhiệm vụ, tiêu chuẩn NV, trang bị) → Thời hạn → Phí & thanh toán → Trách nhiệm & bồi thường → Chấm dứt. Trường đã có trong hệ thống (thông tin NV, KH) điền sẵn, chỉ đọc (IA-5) → Xem trước → Duyệt | [VN-2], [VN-8] |

### 6.9 Hệ thống

| Màn | Bố cục | Căn cứ |
|---|---|---|
| **Người dùng** | Tài khoản → Vai trò & phạm vi (công ty/chi nhánh/mục tiêu) → Phiên đăng nhập → Hoạt động (audit, chỉ đọc) | [ERP]; NFR-1 |
| **Vai trò** | Thông tin → Ma trận quyền (module × hành động) → Thành viên | [ERP] |
| **Audit log** | `DataTable` (thời điểm, người, hành động, đối tượng) → sheet: dữ liệu trước/sau dạng so sánh | NFR-4 |
| **Cài đặt** | Công ty (tên, logo – dùng cho trang KH và phiếu) → Chi nhánh → Danh mục (ca mẫu, loại giấy tờ, loại sự cố) → Ngưỡng tuần tra mặc định → Mẫu email | – |

### 6.10 App bảo vệ

| Màn | Bố cục (trên xuống) |
|---|---|
| **Hôm nay** | Banner mạng/chờ đồng bộ → Ca hiện tại + nút Vào/Ra ca → Ô tuần tra kế tiếp (đếm ngược, nút Chụp) → Việc cần làm (bài học bắt buộc, báo cáo tuần nếu là chỉ huy) |
| **Tuần tra** | Danh sách ô của ca, nhóm theo khung giờ, ô quá hạn lên đầu |
| **Chụp** | Khung camera + đèn pin → ảnh đã chụp (1–2) → An toàn / Không an toàn → (nếu không an toàn) mô tả → Gửi |
| **Lịch ca** | Tuần hiện tại → ca sắp tới → nút Xin nghỉ / Đổi ca |
| **Học tập** | Khóa được giao (hạn, tiến độ) → bài học → bài kiểm tra |

### 6.11 Trường cần bổ sung vào ERD (chờ dev duyệt)

IA trên dùng một số trường **chưa có trong `erd.md` v0.1**. Dữ liệu giả sẽ có các trường này để UI đủ, nhưng
**ERD chỉ cập nhật sau khi dev duyệt** danh sách dưới đây.

| Thực thể | Trường / bảng đề xuất | Lý do |
|---|---|---|
| `employee` | `birth_place`, `hometown`, `ethnicity`, `nationality`, `social_insurance_no`, `email`, `education_level`, `professional_level`, `height_cm`, `weight_kg`, `blood_type` | [VN-1], [VN-6], [VN-7] |
| Mới `employee_contact` | Liên hệ khẩn cấp + quan hệ gia đình (`kind` = emergency/family) | [VN-1] mục 36; [ERP] |
| `qualification` | Phân biệt loại `security_guard_cert` để cảnh báo hạn 5 năm | [VN-7] |
| `incident` | `incident_type`, `persons_involved`, `witnesses`, `damage`, `actions_taken`, `authorities_notified` | [ERP] ASIS; [VN-9] |
| `attendance_record` | Tách `time_approved_by/at` và `pay_approved_by/at` | [ERP] Deputy |

**Không đưa vào phạm vi** (ghi lại để dev cân nhắc riêng, vì ngoài `requirements.md`): quy định trực/post orders có
xác nhận đã đọc, sổ giao ca, thông báo Công an khi triển khai ngoài tỉnh (NĐ 96, [VN-7]).

## 7. Danh sách màn hình và chia đợt

### Đợt 1 – Nền + luồng demo (17 màn)

| # | Bề mặt | Màn |
|---|---|---|
| 1 | Web | Đăng nhập (chọn tài khoản demo) |
| 2 | Web | Tổng quan |
| 3 | Web | Giám sát tuần tra (lưới theo mục tiêu/ngày + ngoại lệ) |
| 4 | Web | Xem ô tuần tra (ảnh + metadata) |
| 5 | Web | Cấu hình mục tiêu: điểm tuần tra, lịch tuần tra, checklist |
| 6 | Web | Hồ sơ nhân sự – danh sách |
| 7 | Web | Hồ sơ nhân sự – chi tiết |
| 8 | Web | Hồ sơ nhân sự – tạo/sửa |
| 9 | Web | Xuất lý lịch (chọn người → xem trước phiếu) |
| 10 | Web | Báo cáo ngày (danh sách + duyệt trước khi gửi) |
| 11 | App | Đăng nhập |
| 12 | App | Hôm nay |
| 13 | App | Danh sách ô tuần tra |
| 14 | App | Chụp ảnh + checklist |
| 15 | App | Hàng đợi đồng bộ |
| 16 | KH | Báo cáo ngày `/r/[token]` |
| 17 | KH | Link hết hạn / đã thu hồi |

### Đợt 2 – Vận hành, đào tạo, khách hàng (10 màn)

Web: Sự cố & việc cần xử lý (bảng + board) · Báo cáo tuần (kèm tồn đọng) · Đào tạo: lộ trình/khóa/bài ·
Đề kiểm tra + kết quả · Khách hàng · Dự án & mục tiêu · Khảo sát (mẫu, lịch gửi, tổng hợp).
App: Học tập (học bài + làm bài) · Báo cáo tuần của chỉ huy. KH: Khảo sát `/s/[token]`.

### Đợt 3 – Ca, công, lương, hợp đồng, hệ thống (11 màn)

Web: Phân ca (roster) · Chấm công (bảng công, duyệt) · Lương (kỳ lương, đơn giá/công thức) · Phiếu lương ·
Hợp đồng (kho, xem Markdown + file gốc, soạn từ mẫu) · Người dùng & phân quyền · Audit log · Cài đặt.
App: Lịch ca + xin nghỉ/đổi ca · Vào/ra ca · Phiếu lương.

Mỗi đợt có kế hoạch triển khai riêng (viết bằng skill writing-plans) trước khi code.

## 8. Kiểm thử

Nguyên tắc: **test theo nghiệp vụ thật**, không test tượng trưng. Mỗi module có kịch bản E2E đi trọn một việc
người dùng thật sẽ làm, kiểm tra **kết quả** (dữ liệu đổi, trạng thái đổi, màn khác phản ánh đúng), không chỉ
kiểm tra trang mở được. Mỗi test E2E bắt đầu bằng gọi `/api/test/reset`.

### 8.1 Unit test (Vitest) – logic trong `src/lib/domain`

| Nhóm | Ca kiểm tra tối thiểu |
|---|---|
| Trạng thái ô tuần tra | Nộp trong cửa sổ → đúng giờ; sau `due_at` nhưng trước `grace_until` → trễ; quá `grace_until` không có ảnh → bỏ sót; checklist có mục không an toàn → không an toàn; chưa tới giờ → chưa tới giờ; có bản nộp chưa đồng bộ → chờ đồng bộ; ca qua đêm (khung 23:00–01:00) |
| Sinh ô tuần tra | Lịch theo `days_of_week`, `interval_minutes`, `effective_from/to` sinh đúng số ô và giờ |
| Chống ảnh trùng | Cùng SHA-256 → từ chối; khác byte → chấp nhận |
| Thâm niên | Tính từ `hire_date` đến hôm nay hoặc `termination_date`; định dạng "x năm y tháng" |
| Giờ công | Tách phút thường/đêm/thêm giờ/lễ từ giờ vào–ra, ca qua đêm |
| Lương | Chọn đơn giá theo mốc hiệu lực (đổi giữa kỳ); công thức tính đúng; kỳ đã khóa không tính lại |
| Định dạng | VND (`1.250.000 ₫`), ngày `dd/MM/yyyy`, giờ 24h, số âm |
| Phân quyền | Vai trò + phạm vi chi nhánh/mục tiêu lọc đúng tập dữ liệu |
| Dữ liệu giả | Cùng seed → cùng dữ liệu; mọi CCCD giả có tiền tố nhận biết |

### 8.2 E2E (Playwright) – kịch bản theo module

**Đợt 1**

| Module | Kịch bản (rút gọn) | Kiểm tra kết quả |
|---|---|---|
| Đăng nhập & phân quyền | Đăng nhập chỉ huy mục tiêu A → mở hồ sơ, giám sát tuần tra | Chỉ thấy NV và ô của mục tiêu A; gõ URL mục tiêu B → trang "không có quyền" |
| Phạm vi | Admin đổi phạm vi Toàn công ty → Chi nhánh 2 | KPI, danh sách, lưới đổi theo; phạm vi giữ khi tải lại (lưu trong cookie `weberp_scope`) |
| Hồ sơ – danh sách | Lọc chi nhánh + trạng thái "Đang làm", tìm theo tên, ẩn cột, lưu chế độ xem | Số dòng khớp dữ liệu seed; tải lại trang giữ bộ lọc; chế độ xem đã lưu mở lại đúng |
| Hồ sơ – tạo | Tạo hồ sơ thiếu trường bắt buộc → sửa → lưu | Lỗi hiện tại đúng trường; sau lưu xuất hiện trong danh sách; dòng thời gian có "Tạo hồ sơ" |
| Hồ sơ – sửa | Sửa địa chỉ, rời trang chưa lưu → cảnh báo; lưu | Cảnh báo hiện; dữ liệu mới hiện ở chi tiết; audit ghi trước/sau |
| Hồ sơ – thêm bằng cấp/kỷ luật | Thêm 1 chứng chỉ nghiệp vụ, 1 khen thưởng | Hiện đúng tab; xuất hiện trên phiếu lý lịch xem trước |
| Hồ sơ – tuân thủ | Đặt ngày hết hạn chứng chỉ NVBV còn 20 ngày; xóa giấy khám sức khỏe | Header hiện chip "Sắp hết hạn"; checklist tab Hồ sơ & tuân thủ báo thiếu giấy khám; danh sách lọc "Chứng chỉ sắp hết hạn" có NV này |
| Hồ sơ – quyền xem tab | Đăng nhập chỉ huy mục tiêu, mở hồ sơ NV thuộc mục tiêu mình | **Không có** tab Hợp đồng & lương trong DOM; gõ URL tab đó → "không có quyền" (IA-9) |
| Hồ sơ – một nguồn sự thật | Mở tab Đào tạo & chứng chỉ, mục Khóa đào tạo nội bộ | Không có ô sửa; liên kết dẫn tới module Đào tạo (IA-5) |
| Sổ quản lý lao động | Lọc chi nhánh 1 → xuất | Bảng có đủ 15 cột theo thứ tự NĐ 145/2020 Điều 3; số dòng = số NV của chi nhánh |
| Xuất lý lịch | Chọn 3 NV từ danh sách → Xuất lý lịch → chọn KH/dự án | Phiếu xem trước có đủ 7 nhóm R2 cho từng người; lịch sử xuất ghi người, KH, thời điểm |
| Cấu hình mục tiêu | Thêm điểm tuần tra, lịch 22:00–06:00 mỗi 60 phút, ân hạn 10 phút, gắn checklist | Lưới ngày mai có đúng 8 cột khung giờ cho điểm mới |
| App – chụp ảnh | Bảo vệ đăng nhập app → Hôm nay → ô kế tiếp → chụp (camera giả của Chromium) → An toàn → gửi | Ô trên app chuyển "Đúng giờ"; mở web giám sát thấy ô đó đúng giờ, có ảnh, giờ thiết bị/giờ server |
| App – ảnh trùng | Gửi lại đúng file ảnh đó cho ô khác | Báo "Ảnh đã được sử dụng", ô không đổi trạng thái |
| App – không an toàn | Chụp → Không an toàn → bỏ trống mô tả → gửi; nhập mô tả → gửi | Bị chặn khi thiếu mô tả; sau gửi: ô "Không an toàn", có sự cố mới ở web |
| App – offline | Bật chế độ offline của trình duyệt → chụp 2 ô → bật mạng | Hàng đợi hiện "Chờ" → "Đã gửi"; giờ chụp giữ nguyên giờ lúc offline |
| Bỏ sót | Tua đồng hồ quá `grace_until` (server: `/api/test/clock`; trình duyệt: Playwright `page.clock`) | Ô chưa nộp chuyển "Bỏ sót" ở web và app |
| Báo cáo ngày | Quản lý mở báo cáo ngày mục tiêu A → duyệt → mở link KH | Trang KH khớp số liệu lưới; có dấu "Đã duyệt bởi" |
| Cách ly KH | Mở link của mục tiêu A; sửa token sang link mục tiêu B đã thu hồi | Không thấy dữ liệu B; link thu hồi/hết hạn/sai → trang "Link không còn hiệu lực" (HTTP 404 qua `notFound()`; không phân biệt ba trường hợp để không lộ link nào từng tồn tại) |

**Đợt 2 và 3** – mỗi module có kịch bản cùng tiêu chuẩn, viết chi tiết trong kế hoạch của đợt đó. Tối thiểu:
sự cố (tạo → giao → đóng, việc tồn đọng chuyển tuần); báo cáo tuần (nộp trên app, quá hạn có nhắc, quản lý
duyệt); đào tạo (giao khóa → học hết bài → làm bài trượt → làm lại đạt → điểm hiện trên hồ sơ và lý lịch);
khảo sát (gửi theo lịch → KH trả lời "không đạt" → sinh việc khắc phục); phân ca (xếp nháp → xung đột giờ
nghỉ bị báo → công bố → bảo vệ thấy trên app; đổi ca cần duyệt); chấm công (vào/ra ca → tách giờ đêm → duyệt →
khóa); lương (đổi đơn giá giữa kỳ → tính → khóa kỳ → không sửa được → phiếu lương trên app khớp); hợp đồng
(upload `.docx` → xem Markdown; nhắc hạn; HĐ lao động không xem được bằng tài khoản ngoài nhân sự); phân quyền
(gán vai trò phạm vi chi nhánh → đăng nhập lại thấy đúng phạm vi); audit log (mọi thao tác ở trên có bản ghi).

### 8.3 Kiểm tra hiển thị

- Playwright chụp màn mọi route ở **1440px và 390px**, **sáng và tối**; lưu vào `tests/e2e/__screenshots__/`
  để dev duyệt. Không lỗi console, không cuộn ngang ở 390px.
- Dev (Claude) tự mở từng màn trên trình duyệt để kiểm tra trực quan trước khi báo xong đợt.

### 8.4 Accessibility

- axe-core (qua Playwright) trên các màn chính: **không còn lỗi mức serious/critical**.
- Script kiểm tra tương phản các cặp token chữ/nền (sáng và tối): chữ thường ≥ 4.5:1, chữ lớn và icon ≥ 3:1.
- Điều hướng được bằng bàn phím trên DataTable, dialog, sheet, Cmd+K; focus ring luôn thấy.

### 8.5 Cổng hoàn thành mỗi đợt

Một đợt chỉ được báo "xong" khi: `lint`, `typecheck`, `build`, unit test, E2E, axe, kiểm tra tương phản **đều
qua**, có screenshot cho dev duyệt, và báo cáo kèm commit SHA + số test đã chạy/đạt. Test thất bại phải báo
nguyên văn, không bỏ qua.

## 9. Quy trình

- Commit theo từng phần việc trên nhánh `feat/ui-design-system`, message theo Conventional Commits
  (`feat(web): …`, `test(e2e): …`, `docs: …`).
- **Không merge vào `main`** khi dev chưa duyệt; khi dev muốn sẽ mở PR.
- Chỉ dùng dữ liệu giả (NFR-9). Code lấy từ dự án MIT giữ thông báo bản quyền; **không** copy code từ nguồn
  AGPL/GPL/thương mại (xem `ui-ux/research.md` mục 1.2).

## 10. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| ~38 màn là khối lượng lớn cho 1 dev | Chia 3 đợt, mỗi đợt có cổng hoàn thành; đợt 1 khớp demo Giai đoạn 0 |
| Mobile-web khác app Expo thật (camera, offline nền) | Ghi rõ đây là bản chốt UX; test offline/camera ở mức trình duyệt; app thật có test riêng |
| Màn R8–R10 làm trước khi khách yêu cầu | Gắn nhãn "Đề xuất"; ưu tiên đợt 1–2 trước |
| Bố cục trường lệch mẫu biểu thật của Công ty | IA mục 6 theo biểu mẫu chuẩn; điều chỉnh khi khách gửi mẫu (câu B1, B3 trong phiếu hỏi) |
| Kho dữ liệu trong bộ nhớ mất khi restart | Chấp nhận cho demo; seed tái tạo được; API thật thay sau |
