# Research UI/UX – template ERP/admin và phần mềm quản lý bảo vệ

> **Ngày research:** 2026-12-10. **Phương pháp:** web research (trang vendor, README/GitHub API, app store,
> tóm tắt review G2/Capterra). Nhiều trang vendor trả 403 nên một phần dựa trên trích đoạn tìm kiếm.
> **Không** mở được demo tương tác, **không** xem trực tiếp screenshot.
>
> Ký hiệu độ tin cậy: **[V]** vendor/tài liệu chính thức xác nhận · **[R]** từ review người dùng ·
> **[U]** chưa xác minh / suy luận / kiến thức nền.
>
> **Không phải tư vấn pháp lý** – cần pháp chế xác nhận license trước khi copy code.

## 1. Template admin/ERP (ưu tiên React + shadcn/ui + Tailwind)

| # | Template | Link | License | Stack | Push gần nhất | Điểm đáng học |
|---|---|---|---|---|---|---|
| 1 | shadcn/ui blocks | ui.shadcn.com/blocks | MIT | React, Radix/Base UI | 2026-12-08 | Sidebar collapsible (offcanvas/icon), Cmd+B, Sheet trên mobile; dashboard-01: section cards + area chart + data table; token CSS variable |
| 2 | satnaing/shadcn-admin | shadcn-admin.netlify.app | MIT | Vite + TanStack Router | 2026-12-04 | Bộ data-table: faceted filter, view options, bulk actions; global search; dark mode |
| 3 | Kiranism next-shadcn-dashboard-starter | github.com/Kiranism/next-shadcn-dashboard-starter | MIT | Next 16, Tailwind v4, nuqs, React Query, TanStack Form | 2026-12-08 | Trạng thái bảng trên URL (nuqs); mỗi panel dashboard có loading/error riêng; Cmd+K; menu lọc theo vai trò |
| 4 | Studio admin (arhamkhnz) | studio-admin.arhamkhnz.com | MIT | Next 16, Tailwind v4 | 2026-12-07 | Nhiều biến thể dashboard (HR, Logistics, Finance); theme preset; màn users/roles |
| 5 | tablecn (sadmann7) | tablecn.com | MIT | Next, shadcn, TanStack Table, Drizzle | 2026-12-10 | Phân trang/lọc/sort phía server; bộ lọc nâng cao kiểu Notion/Linear; action bar khi chọn dòng; virtualized |
| 6 | openstatus data-table-filters | data-table.openstatus.dev | MIT | shadcn, nuqs, Drizzle | 2026-12-03 | Facet count tính trong SQL; **sheet xem chi tiết dòng**; live polling; cell renderer badge/heatmap/timestamp |
| 7 | Refine + shadcn | refine.dev | MIT (core); template "Enterprise" thương mại | React | 2026-09-10 | DataTable nối data hooks, filter phía server |
| 8 | TailAdmin | tailadmin.com | MIT bản free; Pro thương mại | Next + Tailwind | 2026-11-17 | KPI card màu sắc; mật độ thấp hơn shadcn |
| 9 | Tremor / Tremor Blocks | tremor.so | Apache-2.0 / MIT | Tailwind, Recharts | 2025-10 / 2025-01 | Chart, KPI đẹp; **bảo trì chậm** từ 01/2025 |
| 10 | Untitled UI React | untitledui.com/react | MIT phần base; PRO thương mại | React Aria, Tailwind | 2026-12-04 | Token chỉn chu; page example chủ yếu PRO |
| 11 | Catalyst (Tailwind Plus) | tailwindcss.com/plus | **Thương mại** | Headless UI | – | Typography, sidebar rất sạch – chỉ tham khảo thị giác |
| 12 | coss ui (Origin UI cũ) | coss.com/ui | MIT (repo) | Base UI | 2026-12-04 | Thư viện component/particle |
| 13 | Ant Design Pro | pro.ant.design | MIT | antd | 2026-12-09 | ProTable: form truy vấn trên bảng, đổi mật độ, cài đặt cột |
| 14 | Twenty CRM | twenty.com | **AGPLv3 + Enterprise** | React | 2026-12-10 | Named views, chip "Thêm bộ lọc", Cmd+K action |
| 15 | Plane | plane.so | **AGPL-3.0** | React | 2026-12-10 | 5 layout trên cùng dữ liệu: List/Board/Calendar/Table/Timeline |
| 16 | Odoo | odoo.com | **LGPLv3** / Enterprise độc quyền | OWL | 2026-12-10 | [U] Search panel Filters/Group By/Favorites; status bar workflow; chatter (log hoạt động) |
| 17 | ERPNext / Frappe UI | erpnext.com | **GPL-3.0** / Frappe UI MIT (Vue) | Python/Vue | 2026-12-10 | [U] Sidebar lọc có đếm; workspace number cards |

Loại: Horizon UI (không cập nhật từ 01/2025).

### 1.1 Top 6 tham chiếu

1. **shadcn/ui blocks** – lớp nền: shell sidebar, token, chart.
2. **tablecn** – bảng server-side cho 1.500 bảo vệ / 1.000+ mục tiêu.
3. **openstatus data-table-filters** – facet count, sheet chi tiết dòng, cell heatmap → hợp log tuần tra/chấm công.
4. **Kiranism starter** – gần kiến trúc dự kiến nhất (Next App Router, nuqs, RBAC nav).
5. **satnaing/shadcn-admin** – tham chiếu thị giác gọn gàng.
6. **Odoo + Twenty + Plane** – chỉ học **pattern** (saved views, group-by, nhiều layout, activity log), **không copy code**.

### 1.2 Cảnh báo license

- **Không copy code:** Twenty (AGPL + Enterprise), Plane (AGPL), ERPNext/Frappe (GPL), Odoo (LGPL/độc quyền),
  Cal.com trước v6.4 (AGPL).
- **Thương mại, cần mua, cấm phân phối lại:** Catalyst/Tailwind Plus, TailAdmin Pro, Untitled UI PRO, template
  Enterprise của Refine.
- **Dùng được, giữ thông báo bản quyền:** các dự án MIT; Tremor (Apache-2.0: giữ LICENSE + NOTICE, đánh dấu file sửa).

## 2. Phần mềm quản lý bảo vệ / tuần tra (chuyên ngành)

| Sản phẩm | Điểm chính | Phàn nàn [R] |
|---|---|---|
| TrackTik (Trackforce) | Live feed vào/ra ca, quét điểm, báo cáo, thiết bị không hoạt động [V]; cổng duyệt báo cáo trước khi KH thấy, cờ "chỉ nội bộ" [V] | App tuần tra 2,6/5 iOS, mất ảnh; phải dùng 2 app; không lưu nháp báo cáo; lịch không có list view |
| Silvertrac | Báo cáo hoạt động ngày (DAR) tự sinh, bản đầy đủ + bản gọn, màu xanh/vàng/đỏ theo mức độ, tự email KH [V] | DAR đến trễ 45 phút; email không có nội dung, phải mở PDF; không sửa được loại sự cố sau khi gửi |
| QR-Patrol | Báo cáo tuyến: điểm đã quét/bỏ sót, thời lượng; cảnh báo email khi bỏ sót; xuất PDF/Excel [V] | – |
| GuardsPro | Phát lại lộ trình theo khung giờ; cổng KH có bản đồ, tiến độ tuần tra [V]; cấu hình cho/không cho upload ảnh từ thư viện [V] | Cấu hình ẩn chặn tính năng |
| Belfry | Dashboard tiến độ tuần tra realtime; cảnh báo bỏ điểm, không vào ca, ra khỏi geofence; ca trống bảo vệ tự nhận; xác nhận cuối ca [V] | – |
| OfficerReports | Nhiều loại báo cáo, sổ giao ca | Crash mất dữ liệu tuần tra; sổ giao ca chồng chất; đổi mục tiêu phải đăng xuất; muốn có bước duyệt DAR trước khi gửi KH |
| Connecteam / Deputy | Lưới tuần kéo-thả; ca trống; bước Publish lịch [V/U] | Deputy: khó đổi người sau khi duyệt; app mobile yếu hơn web |
| SafetyCulture | Vẽ chú thích lên ảnh; chạy offline [V] | Được khen ghi nhận sự cố nhanh |
| MISA AMIS Chấm công | Chấm công GPS/Wifi/QR/khuôn mặt, có chuỗi dự phòng → xác nhận của quản lý [V] | Base: nhiều đơn "quên chấm công" cần duyệt [R] |
| App bảo vệ VN (P2MS, SmartGuard, mTracker) | Điểm QR/GPS + ảnh, cảnh báo bỏ điểm/trễ/sai tuyến, vẽ tuần tra trên sơ đồ mặt bằng [V] | – |

### 2.1 Pattern chuyên ngành nên áp dụng

1. **Lưới điểm × khung giờ** (đúng giờ / trễ / bỏ sót / không an toàn / chờ), bấm ô mở ảnh – khớp mô hình "ô" của R4.
   Chưa thấy vendor nào công bố đúng dạng lưới này [U] → **điểm khác biệt của sản phẩm mình**.
2. Live feed hoạt động (TrackTik).
3. **Ưu tiên ngoại lệ:** cảnh báo bỏ điểm, chưa vào ca, mất kết nối (Belfry, QR-Patrol).
4. Duyệt trước khi KH thấy + cờ "chỉ nội bộ" (TrackTik).
5. 3 mức màu mức độ cho hoạt động/sự cố (Silvertrac).
6. Báo cáo bản đầy đủ + bản gọn (Silvertrac).
7. Ca trống – nhận ca – duyệt (Connecteam, Belfry); lịch có bước nháp → công bố (Deputy).
8. Lịch có **cả** dạng calendar **và** list (khắc phục điểm yếu TrackTik).
9. Chuỗi dự phòng chấm công → quản lý xác nhận (MISA).
10. Chú thích nhanh lên ảnh "không an toàn" (SafetyCulture).
11. Sổ giao ca: ca sau phải đọc và xác nhận (Belfry; khắc phục OfficerReports).

### 2.2 Nguyên tắc app bảo vệ

- **Một app duy nhất** (ca, tuần tra, chấm công, đào tạo).
- Màn chính = **"việc cần làm bây giờ"**: ca hiện tại, ô tuần tra kế tiếp + đếm ngược. Đăng xuất để xa nút chính.
- Nút lớn (≥ 56 dp – khuyến nghị của mình, không từ vendor), nút chính ở dưới, dùng được một tay/đeo găng.
- Chụp 2 bước: bấm chụp → chọn An toàn / Không an toàn. Chỉ nhập chữ khi Không an toàn.
- Chỉ camera trong app; mặc định tắt chọn từ thư viện.
- Offline-first: lưu máy trước khi gửi, trạng thái từng mục (Chờ / Đang gửi / Đã gửi), tự thử lại, **không mất dữ liệu khi crash**.
- Cho sửa trong khoảng ngắn sau khi gửi.
- Giao diện tối khi ca đêm, tương phản cao, nút đèn pin ở màn chụp, nhắc trước mỗi khung giờ.
- Tiếng Việt đơn giản + icon + màu, ít gõ.

### 2.3 Trang báo cáo ngày cho KH

Header (KH, mục tiêu, ngày, ca, logo Công ty, hạn link) → hàng KPI (% tuân thủ, đúng giờ/trễ/bỏ sót/không an toàn)
→ lưới điểm × khung giờ cùng màu với web quản trị → danh sách sự cố → ảnh tiêu biểu có giờ chụp → bảo vệ trực
ca, giờ vào/ra → ghi chú chỉ huy + dấu "đã duyệt bởi / lúc" → tải PDF. **Email phải tự đủ thông tin** (số liệu
chính trong thân email). Ghi rõ mục đang chờ đồng bộ và giờ cập nhật dữ liệu để upload trễ không bị hiểu là bỏ sót.

### 2.4 Lỗi cần tránh

Crash/mất dữ liệu; báo cáo đến KH trễ; nhiều app; không có nháp/không sửa được; mobile yếu hơn web; chấm công
GPS hỏng không có dự phòng; khó đổi người sau khi duyệt lịch; báo cáo xấu, thiếu chuyên nghiệp; cấu hình ẩn.

## 3. Nguồn

connecteam.com/reviews/tracktik · support.tracktik.com (trích đoạn, 403) · capterra.com Silvertrac (trích đoạn) ·
issuu.com/silvertracsoftware · qrpatrol.com/features · belfrysoftware.com · blog.guardspro.com ·
apps.apple.com (OfficerReports, P2MS) · amis.misa.vn/amis-cham-cong · viblo.asia (Base checkin) ·
help.safetyculture.com · capterra.com Lighthouse · GitHub API các repo ở mục 1 · ui.shadcn.com · refine.dev ·
tailadmin.com/pricing · untitledui.com · tailwindcss.com/plus · vercel.com/blog (Tremor) · twenty.com · docs.plane.so.
