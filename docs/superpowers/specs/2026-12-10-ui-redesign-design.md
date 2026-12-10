# Làm lại giao diện WebERP Bảo vệ — Hướng A "Điều phối"

- Ngày: 2026-12-10
- Trạng thái: chủ sản phẩm đã duyệt từng phần trong phiên thiết kế. Spec chờ duyệt bản viết.
- Spec trước: `2026-12-10-ui-design-system-design.md` (đợt 1). Spec này thay phần **trình bày** của spec trước. Chức năng, route, dữ liệu và quyền giữ nguyên.

## 1. Bối cảnh và mục tiêu

Chủ sản phẩm nhận xét giao diện đợt 1 "nhìn như AI làm, một màu, nhìn là biết". Ba mẫu bị chê cụ thể:

1. Form tạo mới chia hai cột: mục lục bên trái, các thẻ ô nhập bên phải.
2. Trang chi tiết dạng "nhãn trái – giá trị phải" kẻ ngang từng dòng.
3. Sidebar nền xanh rêu đậm cố định.

Chủ sản phẩm cho tự do chọn màu, vì công ty chưa có bộ nhận diện bắt buộc.

**Mục tiêu:**
- Giao diện trung tính, có thứ bậc rõ. Màu chỉ mang nghĩa trạng thái và hành động.
- Các khối có trọng lượng khác nhau tùy mức quan trọng.
- Không còn ba mẫu bị chê.

**Ngoài mục tiêu:** không thêm chức năng. Không đổi route, server action, dữ liệu mock, phân quyền hay nội dung chữ trên màn. Ngoại lệ là nhãn mới do spec này định nghĩa, ví dụ "(không bắt buộc)" và "Sắp triển khai".

**Phạm vi:** toàn bộ web quản trị, app bảo vệ `/m`, trang báo cáo khách hàng `/r/[token]`, các trang đăng nhập và "Không có quyền".

**Nguồn tham khảo** (research 2026-12-10):
- Đã đọc trực tiếp: bài thiết kế lại giao diện của Linear (https://linear.app/now/how-we-redesigned-the-linear-ui) và Stripe Apps design (https://docs.stripe.com/stripe-apps/design).
- Chưa xác minh trong phiên: mẫu của BambooHR, Attio, Odoo… Đây chỉ là gợi ý, không sao chép thương hiệu hay mã của sản phẩm nào.

## 2. Màu, chữ, bề mặt

### 2.1 Token màu

Giá trị gốc ghi bằng hex. Khi đưa vào `globals.css` được đổi sang oklch như cách đang làm, sai số làm tròn không quá ΔE 1.

**Không còn token xanh rêu (`--sidebar` cũ, `--primary` hue 165) và `--brass` vàng đồng.**

| Vai trò | Sáng | Tối |
|---|---|---|
| Nền trang `--background` | #F7F8FA | #0F1115 |
| Bề mặt `--card`, `--popover` | #FFFFFF | #171A20 |
| Viền `--border` | #E3E6EB | #2A2F38 |
| Viền ô nhập `--input` | #CBD1DA | #3A404B |
| Chữ `--foreground` | #14161B | #E8EAEE |
| Chữ phụ `--muted-foreground` | #5B6270 | #9AA1AD |
| Nền phụ `--muted`, `--secondary` | #F1F3F6 | #1D2129 |
| Nhấn `--primary` (nút chính, mục chọn) | #2453A6, chữ trên nền là #FFFFFF | #3D6BC4, chữ trên nền là #FFFFFF |
| Chữ nhấn / link `--accent-foreground` | #1B3F80 | #9DBDF5 |
| Nền nhấn nhạt `--accent` | #E6EDF9 | #1C2740 |
| Viền focus `--ring` | #2453A6 | #7EA6F0 |
| Sidebar `--sidebar` | bằng `--background` | bằng `--background` |
| Mục sidebar đang chọn | nền #FFFFFF, viền #E3E6EB, chữ #1B3F80 | nền #1D2129, viền #2A2F38, chữ #9DBDF5 |
| `--sidebar-ring` | bằng `--ring` | bằng `--ring` |

**Dấu trạng thái** (`status-chip`). Bỏ kiểu chip viên thuốc nền pastel kèm icon. Mỗi trạng thái hiển thị bằng **dấu hình + chữ**:
- Dấu hình là SVG 9×9px, `aria-hidden`, đứng trước chữ, cách 6px.
- Chữ 13px (14px ở `/m`), màu chữ thường. Có thể kèm chi tiết đã có sẵn trong dữ liệu, ví dụ "Trễ 12 phút".
- Hình khác nhau cho từng trạng thái, nên không chỉ dựa vào màu. Chữ luôn hiện, nên đạt WCAG 1.4.1.

Bộ token `--status-*` giữ nguyên tên, đổi giá trị theo bảng.

| Trạng thái | Dấu hình | Màu dấu (sáng / tối) | Kiểu chữ | Ô lưới tuần tra (nền đặc / icon) |
|---|---|---|---|---|
| on-time · Đúng giờ | chấm tròn đặc | #15803D / #4ADE80 | thường | #15803D / #FFFFFF |
| late · Trễ | nửa tròn đặc trong vòng tròn | #D97706 / #FBBF24 | thường | #F59E0B / #422006 |
| missed · Bỏ sót | dấu X nét 2px | #DC2626 / #F87171 | đậm 600, màu #991B1B / #FCA5A5 | #DC2626 / #FFFFFF |
| unsafe · Không an toàn | tam giác đặc | — | **nhãn đặc duy nhất:** nền #9F1239 (tối #BE123C), chữ và tam giác #FFFFFF, bo 4px, padding 2px 7px, đậm 600 | #9F1239 / #FFFFFF, giữ họa tiết sọc |
| pending-sync · Chờ đồng bộ | vòng tròn nét đứt | #6D28D9 / #A78BFA | màu chữ phụ | #6D28D9 / #FFFFFF |
| upcoming · Chưa tới giờ | vòng tròn rỗng nét 1.5px | #8A909C / #6B7280 | màu chữ phụ | chấm tròn #CBD1DA (tối: #3A404B) trên nền trong suốt |

Quy tắc dùng:
- "Chờ đồng bộ" chuyển từ xanh dương sang tím để không trùng màu nhấn.
- Dấu trạng thái dùng trong bảng, danh sách, trang chi tiết, cột ngoại lệ, chú thích lưới và app `/m`.
- Ô lưới tuần tra vẫn dùng nền đặc như cột cuối bảng, để quét nhanh.
- Các chip không thuộc trạng thái tuần tra (ví dụ "Đang làm", "Chứng chỉ sắp hết hạn") dùng cùng cách dấu hình + chữ:

  | Chip | Dấu hình | Màu |
  |---|---|---|
  | Đang làm | chấm tròn | xanh `on-time` |
  | Sắp hết hạn | nửa tròn | `late` |
  | Đã hết hạn / nghỉ việc | X | `missed` |

**Mức nhấn cảnh báo** (ô số liệu và khối "cần xử lý") dùng một trong hai bộ:
- Vàng: nền #FFFBEB, viền #FCD34D, chữ #92400E. Tối: #2A2108 / #6B5410 / #FCD34D.
- Đỏ: nền #FEF2F2, viền #FCA5A5, chữ #991B1B. Tối: #2A1212 / #7F1D1D / #FCA5A5.

**Biểu đồ** `--chart-1..5`:

| Token | Sáng | Ghi chú |
|---|---|---|
| `--chart-1` | #2453A6 | |
| `--chart-2` | #0E9F8E | teal |
| `--chart-3` | #F59E0B | |
| `--chart-4` | #DC2626 | |
| `--chart-5` | #8A909C | |

Bản tối tăng độ sáng cho đến khi đạt tương phản 3:1 với `--card`.

**Ràng buộc tương phản.** Kiểm bằng `tests/unit/contrast*.test.ts`, cập nhật theo bảng trên.
- Mọi cặp chữ/nền ở trên đạt WCAG AA: 4.5:1 cho chữ thường, 3:1 cho chữ ≥ 18.66px đậm, icon và viền ô nhập so với nền.
- Viền focus đạt 3:1 so với cả nền trang và bề mặt.
- Nếu một giá trị không đạt, người làm được chỉnh độ sáng (L trong oklch) và giữ nguyên hue. Phải ghi lại giá trị đã chỉnh trong báo cáo task.

### 2.2 Chữ

Font giữ **Be Vietnam Pro**, thêm subset 700 (vietnamese và latin). Mã nhân viên và mã điểm dùng JetBrains Mono. Mọi số liệu trong bảng, KPI và ô số liệu dùng `font-variant-numeric: tabular-nums`.

| Cấp | Cỡ / độ đậm / letter-spacing | Dùng cho |
|---|---|---|
| Tiêu đề trang | 26px / 700 / -0.02em, line-height 1.25 | `h1` mỗi trang (app `/m`: 20px / 700) |
| Tiêu đề nhóm | 17px / 650 / -0.01em | Nhóm form, nhóm thuộc tính, tiêu đề bảng con |
| Thân | 14px / 400, line-height 1.5 | Nội dung chung |
| Bảng | 13px / 400, tiêu đề cột 12px / 500 màu chữ phụ | Danh sách |
| Nhãn thuộc tính | 12px / 400, màu chữ phụ | Nhãn nằm trên giá trị |
| Giá trị thuộc tính | 14px / 500 | |
| Số ô số liệu | 18px / 700 | |
| App bảo vệ | Tối thiểu 16px cho thân và nút | |

### 2.3 Bề mặt, bo góc, bóng

Có ba mức bề mặt. Không dùng thẻ trắng làm mặc định cho mọi khối.

- **Phẳng:** nội dung nằm trực tiếp trên `--background`, không viền. Dùng cho đầu hồ sơ, nhóm thuộc tính, nhóm form, mô tả.
- **Khung:** nền `--card`, viền 1px `--border`, bo 8px, **không bóng**. Dùng cho bảng, biểu đồ, cột ngoại lệ, thanh lọc.
- **Nhấn:** nền và viền theo bộ cảnh báo ở 2.1. Chỉ dùng cho việc cần xử lý.

Quy tắc chung:
- Bo góc: ô nhập và nút 6px, khung 8px, chip 999px.
- Bóng chỉ dùng cho popover, menu, dialog và sheet.
- `--radius` đổi từ 0.5rem sang 0.375rem.

## 3. Điều hướng

### 3.1 Web quản trị

**Sidebar sáng:**
- Rộng 240px, nền `--sidebar` (bằng nền trang), viền phải 1px.
- Thu gọn thành thanh icon bằng nút hiện có.
- Dưới 1024px, sidebar thành sheet trượt từ trái như hiện nay.

**Thứ tự từ trên xuống:**
1. Logo: icon khiên màu `--primary` và chữ "WebERP Bảo vệ" 15px/700.
2. Bộ chọn phạm vi xem (`scope-switcher`, chuyển từ topbar vào đây), dạng khung trắng.
3. "Tổng quan".
4. Các nhóm theo `nav-config.ts`. Tên nhóm viết hoa 10.5px, letter-spacing 0.05em, màu chữ phụ.
5. Cuối menu là nhóm gập **"Sắp triển khai (n)"**. Nhóm này chứa mọi mục `proposed: true`, mặc định đóng, bỏ nhãn "Đề xuất" rải rác. Route của các mục này giữ nguyên.

**Mục menu:**
- Cao 32px, icon 16px.
- Mục đang chọn có nền, viền và chữ theo bảng 2.1, chữ đậm 600, `aria-current="page"`. Không còn vạch màu bên trái.

**Topbar:**
- Cao 52px, nền trong suốt bằng nền trang, viền dưới 1px.
- Bên trái là breadcrumb.
- Bên phải là nút tìm "Tìm hoặc chuyển trang" kèm phím tắt Ctrl K, rồi avatar mở `user-menu`. Nút đổi sáng/tối chuyển vào trong `user-menu`.
- Chức năng `command-menu` giữ nguyên.

**Đầu trang** (`page-header`):
- Bên trái là `h1` theo 2.2 và mô tả 14px màu chữ phụ.
- Bên phải là các nút. Mỗi màn có **tối đa một** nút chính `--primary`, các nút còn lại dạng viền.

**Số đếm trên mục menu:** tùy chọn. Chỉ làm khi số đã có sẵn trong dữ liệu trả về cho layout, không thêm truy vấn mới. Nếu làm, số hiện dạng chip nhỏ màu theo trạng thái.

### 3.2 App bảo vệ `/m`

- Giữ 4 tab hiện có: Hôm nay, Tuần tra, Lịch ca, Học tập.
- Thanh tab trắng (tối: `--card`), viền trên 1px, mỗi tab cao ít nhất 56px.
- Tab đang chọn có icon và chữ `--accent-foreground` đậm 600. Không dùng nền viên thuốc.

## 4. Form

### 4.1 Form dài

Áp dụng cho form tạo hồ sơ nhân sự, `nhan-su/moi`, và mọi form có từ 3 nhóm trở lên.

- **Bỏ cột mục lục.** Form một cột, rộng tối đa 720px, căn giữa vùng nội dung.
- **Thanh nhóm dính** ngay dưới đầu trang (`position: sticky`, nền `--card`, viền trên và dưới):
  - Mỗi nhóm một nút; nhiều nhóm thì cuộn ngang.
  - Bấm vào nút thì cuộn tới nhóm và đặt focus vào tiêu đề nhóm.
  - Mỗi nút có ba trạng thái:

    | Trạng thái | Màu nút | Điều kiện |
    |---|---|---|
    | Xong | xanh, có icon ✓ | Mọi trường bắt buộc của nhóm đã có giá trị và không lỗi |
    | Đang xem | `--accent` / `--accent-foreground` | Theo vị trí cuộn |
    | Có lỗi | đỏ, có icon, kèm "· n lỗi" | Nhóm đang có lỗi kiểm tra |

  - Thanh là `nav` có `aria-label="Các nhóm thông tin"`. Mỗi nút có tên đọc được đầy đủ, ví dụ "Liên hệ và địa chỉ, 2 lỗi".
  - Sau khi bấm lưu mà còn lỗi, focus chuyển tới nút nhóm lỗi đầu tiên.
  - Thanh nhóm thay `error-summary` trên form dài.
- **Nhóm không bọc thẻ:** tiêu đề nhóm 17px, mô tả 12–13px màu chữ phụ, đường kẻ 1px phía trên các nhóm từ nhóm thứ hai trở đi.
- **Lưới 6 cột**, mỗi ô chiếm số cột theo độ dài nội dung:

  | Số cột | Trường |
  |---|---|
  | 6 | địa chỉ, nơi cấp, ghi chú |
  | 3 | họ tên, CCCD, điện thoại, email, ngày, chọn |
  | 2 | năm sinh, mã ngắn |

  Dưới 640px mọi ô chiếm 6 cột. `FieldSpec.row` hiện có ánh xạ sang số cột, không đổi schema dữ liệu.
- **Nhóm lặp** (quan hệ gia đình): mỗi người là một hàng kiểu bảng, gồm các ô nhập, nút xóa icon-only ở cuối hàng có `aria-label="Bỏ người thứ n"`, và link "Thêm người" màu nhấn bên dưới.
- **Thanh lưu dính đáy** (`sticky-save-bar`): bên trái ghi "Còn n trường bắt buộc · m lỗi", tự cập nhật; bên phải là nút "Hủy" (viền) và nút chính.

### 4.2 Quy tắc chung mọi form

- Nhãn luôn nằm trên ô.
- Gợi ý nằm **dưới** ô. Khi có lỗi, lỗi thay chỗ gợi ý, có icon, màu `--destructive`, liên kết qua `aria-describedby` như hiện nay.
- Đánh dấu **"(không bắt buộc)"** sau nhãn trường không bắt buộc. Bỏ dấu `*` đỏ. Thuộc tính `required` và `aria-required` giữ nguyên.
- Ô nhập cao 40px, nền `--card`, viền `--input`. Focus: viền `--ring` cùng vòng 2px `--ring` với độ mờ 30%.
- **Ô ngày `DateInput`** thay mọi `<input type="date">`:
  - Gõ trực tiếp `dd/mm/yyyy`. Dấu `/` tự chèn; chấp nhận cả `d/m/yyyy`.
  - Nút icon lịch (`aria-label="Chọn ngày"`) mở popover lịch, tuần bắt đầu thứ Hai, tên tháng tiếng Việt.
  - Giá trị đưa vào form vẫn là chuỗi ISO `yyyy-mm-dd`, giống `<input type="date">` hiện nay. Schema zod và server không đổi.
  - Ngày không tồn tại (ví dụ 31/02/2026) báo lỗi "Ngày không hợp lệ" khi rời ô, không tự sửa.
  - Hỗ trợ `min` và `max` như input cũ.
- Ô chọn từ 15 lựa chọn trở xuống dùng native select đã tạo kiểu. Danh sách dài hơn dùng combobox có ô tìm, xây trên `command` sẵn có.

### 4.3 Form ngắn

- Dưới 8 trường: `form-dialog` giữa màn hình.
- Từ 8 trường trở lên: `sheet` bên phải, rộng 480px.
- Logic `schema-form`, `form-host` và `use-unsaved-warning` giữ nguyên.

## 5. Trang chi tiết, danh sách, tổng quan

### 5.1 Trang chi tiết

Áp dụng cho `record-layout`: hồ sơ nhân sự, mục tiêu, khách hàng, báo cáo ngày.

**Đầu hồ sơ** (`RecordHeader`, mức Phẳng):
- Avatar 48px, `h1` 26px, dòng phụ (chức danh · mã mono), chip trạng thái.
- Nút thao tác bên phải.
- Bỏ khung thẻ và dải `meta` 6 cột.

**Ô số liệu bấm được** (prop mới `stats` thay `meta`):
- 2–4 ô, lưới 4 cột (2 cột dưới 768px). Mức Khung, hoặc mức Nhấn khi `tone` là `warning` hay `danger`.
- Mỗi ô là một `Link` tới một tab (`?tab=`) hoặc trang liên quan, có icon mũi tên. Tên đọc được gồm cả nhãn và giá trị.
- Chỉ dùng dữ liệu trang đã nạp; không thêm truy vấn. Ô nào không có dữ liệu thì không render.
- Ô cho hồ sơ nhân sự:

  | Ô | Hiện khi | Dẫn tới | Tone |
  |---|---|---|---|
  | Đang trực tại | có phân công | trang mục tiêu | thường |
  | Thâm niên | luôn | không bấm được, không mũi tên | thường |
  | Chứng chỉ NVBV | có chứng chỉ | tab Đào tạo và chứng chỉ | `warning` khi còn ≤ 30 ngày, `danger` khi đã hết hạn; ngưỡng lấy từ hàm domain hiện có |
  | Khen thưởng · kỷ luật | luôn | tab tương ứng | thường |

  Ô cho mục tiêu, khách hàng và báo cáo ngày được chọn theo cùng quy tắc trong plan, mỗi trang tối đa 4 ô.

**Tab:**
- Kiểu gạch chân: chữ chữ phụ, tab chọn có chữ `--accent-foreground` 600 và gạch 2px `--primary`.
- Cuộn ngang khi hẹp.
- Hành vi URL hiện có giữ nguyên.

**Nhóm thuộc tính** (mới `PropertyGrid`, thay bảng nhãn trái trong `section-card`/`editable-section`):
- Dạng `dl`, lưới 3 cột (2 cột dưới 1024px, 1 cột dưới 640px), khoảng cách 12px dọc và 16px ngang.
- Nhãn 12px nằm trên giá trị 14px/500. Không kẻ dòng.
- Giá trị trống hiện "Chưa có" màu chữ phụ, đậm 400.
- Giá trị che (dữ liệu nhạy cảm) giữ cách hiện tại.

**Sửa tại chỗ:** `EditableSection` giữ hành vi chuyển nhóm sang form tại chỗ. Form dùng cùng lưới 6 cột, nút Lưu/Hủy ở cuối nhóm. Nút "Sửa" dạng chữ màu nhấn kèm icon bút.

**Bảng con:** mức Khung, chữ 13px.

**Cột "Hoạt động":**
- Từ 1280px trở lên là cột phải 320px, tách bằng viền trái 1px, không thẻ.
- Dòng thời gian gồm tiêu đề 13px, thời gian · người 12px màu chữ phụ.
- Dưới 1280px giữ tab "Hoạt động" như hiện tại.

### 5.2 Danh sách và bảng

Áp dụng cho `data-table`, `simple-table` và `url-filters`.

**Thanh công cụ:**
- Bên trái là ô tìm (rộng 280px) và các nút lọc dạng viền nhỏ. Bộ lọc đang bật hiện thành chip có nút "Bỏ lọc …".
- Bên phải là nút chính, nếu có.

**Bảng:**
- Mức Khung. Hàng cao 40px, chữ 13px, tiêu đề cột dính khi cuộn dọc trong trang.
- Hover cả hàng nền `--muted`.
- Cột số và ngày dùng tabular-nums; cột tiền và số lượng căn phải.
- Cột trạng thái dùng chip.

**Hành vi:**
- Bấm hàng mở chi tiết, giữ link hiện có trong ô đầu cho bàn phím.
- Chọn nhiều hàng thì hiện thanh thao tác hàng loạt (giữ chức năng hiện có).
- Trạng thái trống dùng `empty-state` theo mẫu mới: tiêu đề nêu không gian, một câu giải thích, một nút hành động khi có quyền.
- Logic phân trang, lọc URL, kẹp trang (Ruling 31) và `ScrollRegion` giữ nguyên.

### 5.3 Tổng quan và Giám sát tuần tra

**KPI: dải số liệu** (`kpi-row`, `kpi-card`). Bỏ kiểu nhiều thẻ rời giống nhau có icon ở góc.

- **Bố cục:**
  - Một khung duy nhất (mức Khung), các ô xếp ngang, ngăn bằng viền dọc 1px.
  - Không icon trang trí.
  - Dưới 768px, dải xếp thành lưới 2 cột với viền ngang/dọc; ô chính chiếm hết hàng đầu.
- **Ô chính:**
  - Mỗi dải có đúng một ô chính, ví dụ "Tuân thủ" trên tuần tra và tổng quan. Ô chính rộng 1.6 phần.
  - Số 34px/700. Dòng phụ 12px ghi bối cảnh từ dữ liệu đã có, ví dụ "Tuân thủ hôm qua · 140 lượt".
- **Ô thường:** số 24px/700, tabular-nums. Nhãn 12px màu chữ phụ, đứng sau dấu trạng thái tương ứng ở 2.1 nếu là số đếm theo trạng thái.
- **Ô cần xử lý** (Bỏ sót, Không an toàn) **khi giá trị > 0:**
  - Nền đỏ nhạt (bộ cảnh báo đỏ ở 2.1), số và nhãn màu chữ đỏ.
  - Nhãn thêm "· xem" và cả ô là link tới danh sách ngoại lệ (neo `#ngoai-le` hoặc bộ lọc URL hiện có).
  - Khi giá trị = 0 thì là ô thường, không link.
- **Thanh phân bổ:**
  - Ở đáy dải có thanh cao 6px, chia theo tỉ lệ số lượt đúng giờ / trễ / bỏ sót / không an toàn / chờ đồng bộ của chính dải. Màu lấy theo cột "ô lưới" ở 2.1.
  - Thanh có `role="img"` và `aria-label` liệt kê số từng phần.
  - Chỉ hiện khi dải có các số đếm theo trạng thái và tổng > 0.
- **Test và áp dụng:**
  - Giữ `data-testid` `kpi-*` cho từng ô; logic tính số không đổi.
  - Áp dụng cho Giám sát tuần tra, Tổng quan và trang báo cáo khách hàng. Ô số liệu của trang chi tiết dùng `stat-tile` ở 5.1, không dùng dải này.

**Biểu đồ:** mức Khung, màu theo `--chart-*`.

**Lưới tuần tra** (`patrol-grid`):
- Ô 28px, bo 4px, màu theo bảng 2.1. Icon trong ô giữ nguyên, họa tiết sọc "Không an toàn" giữ nguyên.
- Ô "Chưa tới giờ" là chấm tròn 6px.
- Cột tên điểm dính khi cuộn ngang. Chú thích màu giữ ở cuối.

**Cột ngoại lệ** (`exception-list`): mức Khung, các hàng phân cách bằng viền 1px, chip trạng thái bên phải.

**Ruling 30** (bộ chọn khoảng thời gian cho biểu đồ) **không thuộc spec này**. Nó nằm trong danh sách sửa của review cuối đợt 1.

## 6. App bảo vệ, trang khách hàng, đăng nhập

### 6.1 App bảo vệ `/m`

**Hôm nay:**
- Phần đầu (mức Khung, full-width) ghi ca và mục tiêu 12px, `h1` "Hôm nay" 20px/700, đồng hồ đếm ngược tới khung kế tiếp.
- Bên dưới là **một** nút chính full-width cao 56px "Chụp điểm …" cho lượt sắp đến hạn. Nếu không có lượt nào đến hạn thì không hiện nút chính.
- Các lượt trong ngày hiện dạng dòng thời gian dọc, mỗi lượt có chip trạng thái.

**Băng trạng thái** (`network-banner`, hàng đợi) dính dưới phần đầu:
- Mất mạng: bộ cảnh báo vàng.
- Chờ đồng bộ n: dấu vòng nét đứt tím `pending-sync` kèm chữ.
- Hàng đợi của người khác: giữ chữ hiện có, bộ cảnh báo vàng.

**Màn chụp** (`capture-sheet`):
- Sheet toàn màn hình, khung ảnh xem trước rộng hết chiều ngang.
- Kết quả chọn bằng hai nút lớn cao 56px: "An toàn" (viền xanh khi chọn) và "Không an toàn" (viền và chữ đỏ khi chọn). Đây là radio group có `aria`.
- Mỗi mục kiểm tra là một hàng cao ít nhất 48px.
- Nút "Gửi" dính đáy.
- Toàn bộ logic chụp, aHash, clientId, hàng đợi và thông báo SLOT_DONE giữ nguyên.

**Quy tắc chung:**
- Vùng chạm ≥ 48px, chữ thân ≥ 16px.
- Chữ chính trên nền chính đạt tối thiểu 7:1 ở cả sáng và tối.
- Chế độ tối theo `prefers-color-scheme` khi người dùng chưa chọn.

### 6.2 Trang báo cáo khách hàng `/r/[token]`

- Không có điều hướng. Đầu trang gồm tên công ty (demo) 12px viết hoa, tiêu đề "Báo cáo hoạt động ngày dd/mm/yyyy" 26px/700, dòng mục tiêu và hạn hiệu lực link, nút "Tải PDF" dạng viền.
- KPI theo 5.3. Lưới theo 5.3. Ảnh xếp lưới 2 cột (390px) và 3 cột (≥ 768px).
- Dấu "Đã duyệt bởi … lúc …" là khung viền xanh `on-time` kèm icon, cho phép xuống dòng (giữ bản sửa cuộn ngang của đợt 1).
- **In A4** (`@media print`):
  - Nền trắng, bỏ mọi nền màu trừ ô lưới trạng thái và chip (`print-color-adjust: exact`).
  - Ẩn nút. Không cắt ngang một hàng lưới hay một ảnh qua trang (`break-inside: avoid`).
  - Lề 12mm.
- Trang 404 "Link không còn hiệu lực" dùng cùng kiểu đầu trang, không lộ dữ liệu như hiện tại.

### 6.3 Đăng nhập và Không có quyền

- `/dang-nhap` và `/m/dang-nhap`: khung rộng tối đa 400px căn giữa trên nền trang, mức Khung, logo khiên nhỏ, `h1` "Đăng nhập".
- Danh sách tài khoản demo dạng các hàng bấm được cao ít nhất 48px: tên vai trò 14px/600 và một dòng mô tả quyền 12px. Mỗi hàng vẫn là nút submit như hiện tại.
- Không dùng bố cục ảnh lớn kèm form hai bên.
- `/khong-co-quyen` dùng cùng khung, chữ hiện có và một nút về trang chủ.

## 7. Kiến trúc thay đổi

Thay đổi tập trung ở bốn lớp. Lớp dữ liệu và nghiệp vụ không đổi.

1. **Token** `src/app/globals.css`: giá trị màu, bo góc, font 700, `@media print` dùng chung.
2. **Primitive** `src/components/ui/*`:
   - Chỉnh kiểu cho `button`, `input`, `textarea`, `select`, `badge`, `tabs`, `card`, `table`, `sheet`, `dialog`, `sidebar`.
   - Thêm `date-input.tsx` (kèm `calendar` dựng trên `popover`, không thêm thư viện lịch nếu tự viết được dưới khoảng 200 dòng; nếu dùng thư viện, chỉ chọn giấy phép MIT).
3. **Pattern** `src/components/patterns/*`:
   - `page-header`, `record-layout` (thêm `stats`, `PropertyGrid`), `section-card`, `editable-section`, `field`, `schema-form`, `sticky-save-bar`, `kpi-card`, `empty-state`, `status-chip`/`status-config`, `data-table`, `url-filters`.
   - Thêm `form-section-nav.tsx` (thanh nhóm dính) và `stat-tile.tsx`.
4. **Màn hình:**
   - `shell/*` (sidebar, topbar, nav-config: nhóm "Sắp triển khai").
   - `patrol/*`, `reports/*`, `mobile/*`.
   - Các page trong `src/app/(admin)`, `src/app/m`, `src/app/r`, đăng nhập.

**Không đổi:** `src/lib/**`, `src/app/api/**`, các file `actions.ts`, route, schema zod, seed, `data-testid` hiện có, chữ trên màn (trừ nhãn mới ở mục 1).

## 8. Kiểm chứng

**Gate mỗi task và cuối nhánh** (chạy thật, ghi số liệu):
- lint, typecheck, Vitest, build.
- Playwright desktop và mobile. Toàn bộ test hiện có phải qua mà không sửa assertion nghiệp vụ.
- Test chỉ được sửa khi selector bám vào cấu trúc trình bày đã bị bỏ, ví dụ mục lục form. Mọi lần sửa phải ghi lý do trong báo cáo task.

**Test mới bắt buộc:**
- `DateInput` (component test):
  - gõ `05/03/2026` cho ra `2026-03-05`;
  - gõ `5/3/2026` được chấp nhận;
  - `31/02/2026` báo "Ngày không hợp lệ";
  - giá trị ISO ban đầu hiển thị dạng dd/mm/yyyy;
  - nút lịch có tên và mở popover; chọn ngày bằng bàn phím cập nhật giá trị;
  - `min`/`max` báo lỗi khi vượt.
- `form-section-nav`: nhóm đủ trường chuyển "xong"; sau submit lỗi, nhóm có lỗi hiển thị số lỗi và nhận focus.
- `stat-tile`: link tới đúng `?tab=`; không render khi thiếu dữ liệu; tone `warning`/`danger` theo ngưỡng chứng chỉ.
- `status-chip`: mỗi trạng thái render đúng dấu hình (kiểm qua `data-shape`) và luôn có chữ; chỉ `unsafe` là nhãn đặc.
- `kpi-row`: ô Bỏ sót / Không an toàn là link và có nền cảnh báo khi > 0, là ô thường khi = 0; thanh phân bổ có `aria-label` đúng số từng phần và ẩn khi tổng = 0.
- `contrast*.test.ts`: phủ toàn bộ cặp ở bảng 2.1 cho sáng và tối, gồm cả quy tắc 7:1 của app `/m` (mục 6.1).
- Chặn màu cũ: một test hoặc lệnh trong gate xác nhận `src/` không còn `--brass`, `sidebar-primary` màu vàng hay hue 165 cũ, và không còn `<input type="date">` ngoài `DateInput`.

**Quét giao diện** (`tests/e2e/visual-sweep.spec.ts`, có sẵn):
- 25 route × 1440/390 × sáng/tối.
- Axe 0 lỗi serious/critical, không cuộn ngang ở 390px, không lỗi console. Assertion URL và nội dung giữ nguyên.
- Thêm một lần chạy các route `/m` trong project `mobile` (Pixel 7).
- Thêm một kiểm tra in: `page.emulateMedia({ media: "print" })` trên `/r/[token]` hợp lệ, chụp ảnh, xác nhận nút "Tải PDF" bị ẩn.

**Duyệt bằng mắt:** controller tự xem ảnh sau của ít nhất các màn sau, rồi gửi bộ ảnh trước/sau cho chủ sản phẩm duyệt:
- tổng quan, tuần tra, danh sách nhân sự, tạo hồ sơ, chi tiết hồ sơ;
- báo cáo ngày chi tiết, trang khách hàng (gồm bản in);
- `/m` hôm nay, màn chụp, đăng nhập.

## 9. Triển khai

- Làm trên nhánh `feat/ui-redesign`, tách từ `feat/ui-design-system` **sau khi** sửa xong review cuối đợt 1, để lỗi nghiệp vụ được sửa trước.
- Không merge vào `main`, không push và không deploy khi chưa có phê duyệt.

**Thứ tự task:**
1. Token, chữ, primitive và các test tương phản. Bước này phải xong trước, các task khác dựa vào nó.
2. Song song, mỗi task một worktree, gộp sau khi review sạch:
   - (a) khung và điều hướng;
   - (b) form, `DateInput`, thanh nhóm, form tạo hồ sơ;
   - (c) trang chi tiết: `RecordHeader`, `stat-tile`, `PropertyGrid`, các trang chi tiết;
   - (d) danh sách, tổng quan, tuần tra;
   - (e) app `/m`;
   - (f) trang khách hàng, in, đăng nhập, không có quyền.
3. Quét giao diện, duyệt ảnh, sửa, rồi review toàn nhánh.

**Rủi ro:**
- **Chạm cùng file khi làm song song** (`page-header`, `status-config`). Cách xử lý: task 1 chốt API của pattern dùng chung; các task sau chỉ dùng, không đổi chữ ký.
- **Test e2e bám cấu trúc cũ.** Cách xử lý: theo quy tắc sửa test ở mục 8.
- **`DateInput` khó dùng hơn input gốc trên điện thoại.** Cách xử lý: bàn phím số (`inputMode="numeric"`), kiểm trên project mobile.
