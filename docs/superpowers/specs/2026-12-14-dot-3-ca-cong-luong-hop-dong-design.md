# Đợt 3 — Ca, công, lương, hợp đồng, hệ thống – Spec nghiệp vụ và giao diện

> **Trạng thái:** bản nháp v0.1 – 2026-12-14. **Chờ dev duyệt.** Khách hàng chưa xem.
> **Đầu vào:** [ui-design-system-design.md](2026-12-10-ui-design-system-design.md) mục 5, 6.1, 6.7–6.10, 7 ("Đợt 3"), 8;
> [ui-redesign-design.md](2026-12-10-ui-redesign-design.md) (ngôn ngữ hình ảnh 1.5);
> [requirements.md](../../requirements.md) R8, R9, R10, NFR-1…NFR-11; [erd.md](../../erd.md) mục 2, 9, 10, 11, 12;
> [plan.md](../../plan.md) Giai đoạn 3, 4, 5.
> **Nền code:** `main` tại `aec5423` (Đợt 2 đã gộp, trùng `feat/dot-2`).
> **Kế hoạch triển khai:** [2026-12-14-dot-3-ca-cong-luong-hop-dong-he-thong.md](../plans/2026-12-14-dot-3-ca-cong-luong-hop-dong-he-thong.md).

Spec tổng (ui-design-system) đã chốt **bố cục** các màn Đợt 3 nhưng chưa chốt **luật nghiệp vụ**: giờ đêm, làm
thêm, ngày lễ, đơn giá đổi giữa kỳ, cú pháp công thức, xung đột lịch trực, chuyển Word sang Markdown khi không
được thêm gói. Tài liệu này chốt các luật đó để viết plan và test. Mọi luật lao động dẫn ở đây là **tham khảo
của dev, chưa được pháp chế xác nhận** (NFR-3).

---

## 1. Mục tiêu và phạm vi

**Mục tiêu:** dựng 11 màn Đợt 3 trên dữ liệu giả, đủ để demo trọn chuỗi **xếp ca → vào/ra ca → duyệt công →
tính lương → khóa kỳ → phiếu lương trên app**, kho hợp đồng có xem Markdown và soạn từ mẫu, và ba màn quản trị
hệ thống. Kiến trúc giữ nguyên ba lớp `domain` / `mock` / `data` của Đợt 1–2.

| # | Bề mặt | Màn | Route |
|---|---|---|---|
| 1 | Web | Phân ca (roster tuần + đơn nghỉ, đổi ca, thay người) | `/phan-ca`, `/phan-ca/[siteId]/[weekStart]`, `/phan-ca/don` |
| 2 | Web | Chấm công (danh sách bản ghi, bảng công theo người, duyệt 2 bước) | `/cham-cong`, `/cham-cong/bang-cong/[employeeId]` |
| 3 | Web | Lương (kỳ lương, bảng lương, điều chỉnh, tính, khóa, xuất) | `/luong`, `/luong/[code]` |
| 4 | Web | Cấu hình lương (đơn giá, công thức, khoản lương) | `/luong/cau-hinh` |
| 5 | Web | Phiếu lương (xem + in) | `/luong/phieu/[id]` |
| 6 | Web | Hợp đồng (kho, chi tiết, xem Markdown + tệp gốc, soạn từ mẫu, nhắc hạn) | `/hop-dong`, `/hop-dong/dich-vu/[id]`, `/hop-dong/lao-dong/[id]`, `/hop-dong/soan` |
| 7 | Web | Người dùng & phân quyền (người dùng, vai trò) | `/he-thong/nguoi-dung`, `/he-thong/nguoi-dung/[id]`, `/he-thong/vai-tro` |
| 8 | Web | Audit log | `/he-thong/audit-log` |
| 9 | Web | Cài đặt | `/he-thong/cai-dat` |
| 10 | App | Lịch ca + xin nghỉ / đổi ca | `/m/lich-ca`, `/m/lich-ca/xin-nghi`, `/m/lich-ca/doi-ca/[assignmentId]` |
| 11 | App | Vào/ra ca (trên Hôm nay) + Phiếu lương | `/m` (khối "Ca hiện tại"), `/m/phieu-luong`, `/m/phieu-luong/[id]` |

Spec 7 đếm 11 màn theo nhóm; bảng trên tách route để dễ giao việc. "Cấu hình lương" thuộc màn Lương trong spec 7.

**Ngoài phạm vi Đợt 3** (có chủ ý, ghi lại để không bị hiểu là sót):

| Hạng mục | Lý do | Khi nào làm |
|---|---|---|
| Engine xếp ca tự động OR-Tools (R8) | Cần service Python riêng (plan.md mục 3); khách chưa đồng ý R8 (H1) | Giai đoạn 4 |
| AI trích giá trị điền mẫu hợp đồng (R9) | Gửi nội dung HĐ cho bên thứ ba cần khách và pháp chế duyệt nhà cung cấp (plan.md rủi ro 10) | Sau khi có quyết định I-nhóm |
| Xuất `.docx`/`.xlsx`/PDF thật | Spec tổng mục 1 "chỉ xem trước + CSS in"; không thêm gói | Khi có API (docxtemplater, Gotenberg) |
| Lưu tệp thật (hợp đồng, ảnh vào ca) | NFR-10 hoãn như Đợt 2 | Khi có object storage |
| OCR bản scan | requirements mục 4 | Không có kế hoạch |
| Sửa ma trận quyền của vai trò | Quyền đang là hằng số trong code, mọi màn gọi `can()` đồng bộ (Q-H7) | Khi có API + bảng `role_permission` |
| Vào/ra ca khi mất mạng | Hàng đợi offline của Đợt 1 chỉ dành cho ảnh tuần tra (Q-C6) | App Expo thật |
| Khai báo BHXH, thuế TNCN, chi lương qua ngân hàng | requirements mục 4 | Không có kế hoạch |

## 2. Nguyên tắc chung (bổ sung cho spec tổng)

1. **Nhãn "Đề xuất".** R8, R9, R10 khách chưa yêu cầu. Các mục menu Phân ca, Chấm công, Lương, Hợp đồng giữ cờ
   `proposed` và hiện chip "Đề xuất" cạnh tên; header mỗi màn có dòng mô tả "Module đề xuất – khách hàng chưa
   yêu cầu." Nhóm gập "Sắp triển khai" của sidebar **bỏ đi** vì sau Đợt 3 không còn màn nào chưa dựng.
2. **Chỉ dữ liệu giả** (NFR-9). Đơn giá, hệ số, phụ cấp trong seed là số giả định, ghi rõ trên màn cấu hình.
3. **Không thêm gói npm.** Bộ đánh giá công thức, bộ đọc `.docx`, bộ đọc Markdown đều tự viết, có test.
4. **Một nguồn sự thật (IA-5).** Giờ công trên phiếu lương lấy từ chấm công đã duyệt; đơn giá trên hồ sơ nhân sự
   chỉ đọc, có liên kết về Cấu hình lương; hợp đồng lao động trên hồ sơ chỉ đọc, liên kết về Hợp đồng.
5. **Tính khi đọc, không có job nền** (như Đợt 2 Q2, Q17): trạng thái "sắp hết hạn" của hợp đồng, nhắc hạn, ca
   quá hạn thay người, ngoại lệ "thiếu giờ ra" đều tính lúc mở trang.
6. **Bất biến sau khóa kỳ** (NFR-11): bản chấm công thuộc kỳ đã khóa, phiếu lương và điều chỉnh của kỳ đó không
   sửa được ở lớp `data` (không chỉ ẩn nút). Sửa sai bằng điều chỉnh ở kỳ đang mở.
7. **Quyền kiểm ở lớp `data`**, phạm vi theo chi nhánh/mục tiêu như Đợt 1–2. Dữ liệu lương và hợp đồng lao động
   **ẩn hẳn** với người không có quyền (IA-9).

## 3. Mô hình dữ liệu Đợt 3

Kiểu bám ERD mục 9–11, lệch ở các chỗ ghi trong cột "Khác ERD" (cập nhật ERD sau khi dev duyệt, như spec tổng 6.11).

| Kiểu | Trường chính | Khác ERD |
|---|---|---|
| `ShiftTemplate` | `code`, `name`, `startTime`, `endTime` (HH:mm), `breakMinutes`, `isOvernight`, `active` | Thêm `active` để ẩn ca mẫu đã dùng thay vì xóa |
| `StaffingRequirement` | `siteId`, `shiftTemplateId`, `daysOfWeek[]`, `headcount`, `effectiveFrom/To` | **Mới.** ERD R8 nói "yêu cầu quân số theo ca" nhưng chưa có bảng |
| `Roster` | `siteId`, `weekStart` (thứ Hai), `status` draft/published, `publishedBy/At` | Kỳ cố định 1 tuần thay cho `period_start/end` tự do; bỏ `solver_run_id` (chưa có engine) |
| `ShiftAssignment` | `rosterId`, `siteId`, `employeeId`, `shiftTemplateId`, `shiftDate`, `plannedStart/End`, `breakMinutes`, `source` manual/copied/replacement/swap, `status` planned/absent/replaced, `replacesAssignmentId`, `absentAt`, `note` | Bỏ trạng thái `confirmed` (chấm công là xác nhận); thêm `absentAt` để đo cam kết 24 giờ |
| `LeaveRequest` | như ERD + `createdAt`, `decisionNote`, `status` thêm `cancelled` | |
| `ShiftSwapRequest` | `fromAssignmentId`, `requesterId`, `toEmployeeId`, `reason`, `status` pending/accepted/approved/rejected/cancelled, `acceptedAt`, `decidedBy/At`, `decisionNote` | Bỏ `to_assignment_id`: Đợt 3 chỉ **nhường ca một chiều** (Q-P5) |
| `AttendanceRecord` | `employeeId`, `siteId`, `shiftAssignmentId`, `checkInAt`, `checkOutAt`, `method` app/commander, `methodNote`, `minutes {regular, night, overtime, holiday}`, `lateMinutes`, `earlyLeaveMinutes`, `status` open/pending/time_approved/pay_approved/rejected, `timeApprovedBy/At`, `payApprovedBy/At`, `rejectReason` | Duyệt 2 bước tách trường (spec 6.11); bỏ `import`; ảnh vào ca chưa làm (Q-C5) |
| `Holiday` | `date`, `name` | **Mới.** Cần để tách giờ lễ |
| `PayRate` | như ERD + `createdBy/At` | |
| `PayFormula` | như ERD; `variables` cố định trong code (Q-L2) | |
| `PayComponent` | `code`, `name`, `kind` earning/allowance/deduction, `active` | Bỏ `formula_id`: chỉ khoản `LUONG_GIO` tính bằng công thức |
| `PayrollPeriod` | như ERD + `calculatedAt/By`, `inputHash` | `inputHash` để biết dữ liệu đổi sau lần tính (Q-L7) |
| `PayrollAdjustment` | như ERD + `createdBy/At`, `sourcePeriodCode` (khi điều chỉnh cho kỳ đã khóa) | |
| `Payslip` | như ERD; `lines[]` nhúng trong phiếu | `payslip_line` nhúng, không bảng riêng (kho trong bộ nhớ) |
| `ServiceContract` | như ERD + `projectIds[]`, `noticeDays`, `title` | Liên kết dự án nhiều-nhiều nhúng trong HĐ |
| `LaborContract` | giữ kiểu Đợt 1 + `noticeDays` | |
| `ContractTemplate` | `contractType`, `name`, `version`, `body` (Markdown có `{{khoa}}`), `placeholders[]`, `status` draft/legal_approved/retired, `approvedBy/At` | Mẫu là Markdown, không phải `.docx` (Q-H4) |
| `ContractDocument` | như ERD; `file {name, sizeBytes, sha256}` thay `file_id` | Không lưu tệp thật (NFR-10 hoãn) |
| `ContractReminder` | như ERD | |
| `AppUser` | thêm `status` active/locked, `lastLoginAt` | Một vai trò + một phạm vi mỗi người (Q-H6) |
| `CompanySettings` | `name`, `hotline`, `defaultGraceMinutes` | **Mới**, thay hằng `COMPANY` |

## 4. Quyền và vai trò

Bám ERD mục 12. Quyền mới (dạng `module.action`):

| Quyền | Ý nghĩa |
|---|---|
| `shift.read` | Xem lịch trực, đơn nghỉ, đơn đổi ca trong phạm vi |
| `shift.manage` | Xếp lịch nháp, sao chép tuần, công bố, đánh vắng, chọn người thay |
| `shift.approve` | Duyệt/từ chối đơn nghỉ và đơn đổi ca |
| `shift.self` | App: xem lịch của mình, xin nghỉ, nhường ca, nhận ca được nhường |
| `attendance.read` | Xem bản chấm công, bảng công trong phạm vi |
| `attendance.self` | App: vào/ra ca của mình |
| `attendance.record` | Chấm hộ, sửa giờ trước khi duyệt (kèm lý do) |
| `attendance.approve_time` | Duyệt công (bước 1) |
| `attendance.approve_pay` | Duyệt lương (bước 2), trả lại bước 1 |
| `payroll.read` | Xem kỳ lương, bảng lương, phiếu lương mọi người |
| `payroll.manage` | Đơn giá, công thức, khoản lương, điều chỉnh, tính, khóa, xuất |
| `payslip.self` | App: xem phiếu lương của mình (kỳ đã khóa) |
| `contract.read` | Thấy mục Hợp đồng (mục menu) |
| `contract.service.read` / `contract.service.manage` | HĐ dịch vụ |
| `contract.labor.read` / `contract.labor.manage` | HĐ lao động (NFR-1: chỉ nhân sự) |
| `contract.template.manage` | Tạo/sửa mẫu nháp; **duyệt mẫu** cần thêm `system.admin` (thay pháp chế trong demo) |
| `audit.read` | Xem Audit log |
| `system.admin` | (đã có) Người dùng, vai trò, cài đặt |

| Vai trò | Quyền Đợt 3 |
|---|---|
| Quản trị | Tất cả |
| Quản lý chi nhánh | `shift.read`, `shift.manage`, `shift.approve`, `attendance.read`, `attendance.record`, `attendance.approve_time`, `contract.read`, `contract.service.read`, `contract.service.manage` |
| Nhân sự | `shift.read`, `attendance.read`, `contract.read`, `contract.labor.read`, `contract.labor.manage`, `contract.template.manage` |
| Kế toán | `attendance.read`, `attendance.approve_pay`, `payroll.read`, `payroll.manage`, `contract.read`, `contract.service.read` |
| Chỉ huy mục tiêu | `shift.read`, `shift.approve`, `shift.self`, `attendance.read`, `attendance.self`, `attendance.record`, `attendance.approve_time`, `payslip.self` |
| Bảo vệ | `shift.self`, `attendance.self`, `payslip.self` |

Menu: Phân ca → `shift.read`, Chấm công → `attendance.read`, Lương → `payroll.read`, Hợp đồng → `contract.read`,
Người dùng & phân quyền và Cài đặt → `system.admin`, Audit log → `audit.read`. Hiện menu đang tạm dùng
`employee.read` / `employee.read_sensitive` cho các mục này; Đợt 3 thay.

Hồ sơ nhân sự, tab "Hợp đồng & lương": đang ẩn theo `employee.read_sensitive` (nhân sự, kế toán, quản trị). Đợt 3
giữ điều kiện đó cho cả tab, và **trong tab** section Hợp đồng lao động cần thêm `contract.labor.read`, section
Đơn giá cần thêm `payroll.read`. Kế toán vì thế thấy đơn giá nhưng không thấy hợp đồng lao động; nhân sự ngược lại.

## 5. Phân ca (R8 – phần lịch trực)

### 5.1 Luật

| # | Luật | Căn cứ / ghi chú |
|---|---|---|
| P1 | Lịch trực lập **theo tuần** (thứ Hai → Chủ nhật, giờ VN) cho từng mục tiêu. Mỗi (mục tiêu, tuần) có tối đa một `Roster` | Giống tuần báo cáo Đợt 2 (Q1) |
| P2 | Trạng thái: **Nháp → Đã công bố**. Chỉ bản đã công bố hiện trên app bảo vệ và được dùng để chấm công. Đã công bố thì **không mở lại nháp**; thay đổi sau đó chỉ qua đánh vắng + thay người, đơn nghỉ, đơn đổi ca (đều có audit) | Spec 5 `RosterGrid` "Nháp → Công bố" |
| P3 | Kiểm lịch khi sửa và trước khi công bố. **Lỗi (chặn công bố):** trùng giờ của cùng người ở bất kỳ mục tiêu nào; nghỉ giữa hai ca < 12 giờ; không có 24 giờ nghỉ liền trong tuần; chứng chỉ NVBV thiếu hoặc hết hạn trước ngày trực; trùng đơn nghỉ đã duyệt. **Cảnh báo (công bố được, phải xác nhận):** quá 48 giờ/tuần; thiếu quân số so với định biên; người chưa được điều động tới mục tiêu | BLLĐ 2019 Điều 105, 109 khoản 2, 111 – tham khảo; chứng chỉ theo spec tổng 6.11 |
| P4 | "Sao chép tuần trước": chỉ cho tuần nháp đang trống; chép ca của tuần trước (đã công bố) cùng mục tiêu, cùng thứ, cùng người, `source = copied`; bỏ ca của người đã nghỉ việc | |
| P5 | Đổi ca = **nhường ca một chiều**: người A chọn một ca của mình (đã công bố, còn ≥ 12 giờ mới bắt đầu) và một đồng nghiệp B cùng mục tiêu → B nhận trên app → chỉ huy/quản lý duyệt. Khi duyệt, kiểm P3 cho B với ca đó; có lỗi thì không duyệt được. Duyệt xong ca đổi người, `source = swap` | ERD có `to_assignment_id` (đổi chéo) – để sau |
| P6 | Đơn nghỉ: từ ngày ≥ hôm nay, tối đa 60 ngày, lý do ≥ 5 ký tự. Duyệt thì mọi ca đã công bố của người đó trong khoảng nghỉ chuyển **Vắng** (`absentAt = lúc duyệt`). Từ chối bắt buộc ghi lý do. Người xin hủy được khi còn chờ duyệt | |
| P7 | Thay người: ca **Vắng** có nút "Tìm người thay". Ứng viên = nhân viên cùng chi nhánh còn làm việc, có chứng chỉ còn hạn, **không phát sinh lỗi P3** khi nhận ca. Xếp hạng: người đang điều động tại mục tiêu trước, rồi ít giờ trong tuần hơn, rồi tên. Chọn người → tạo ca mới `source = replacement`, ca cũ thành **Đã thay** | Cam kết "thay nhân viên trong 24 giờ" (requirements R8) |
| P8 | Cam kết 24 giờ: ca vắng mà sau 24 giờ kể từ `absentAt` chưa có người thay → chip "Quá 24 giờ" (tone cảnh báo) ở Phân ca và Tổng quan | Chỉ tính, không lưu |
| P9 | Định biên (`StaffingRequirement`) nhập ở Cài đặt → không; nhập ngay trên màn Phân ca của mục tiêu (section "Định biên") vì gắn với mục tiêu | Tab "Định biên" của mục tiêu (Đợt 2 Q26) vẫn là `EmptyState`, thêm liên kết sang Phân ca |

### 5.2 Màn

| Màn | Bố cục |
|---|---|
| **Phân ca – tổng** (`/phan-ca`) | Thanh lọc (tuần, chi nhánh qua ô phạm vi) → KPI (tuần này: số ca, ca trống, ca vắng chưa thay, đơn chờ duyệt) → bảng mục tiêu × trạng thái lịch tuần (Chưa lập / Nháp / Đã công bố, số lỗi, số cảnh báo) → nút "Mở lịch" |
| **Lịch tuần của mục tiêu** (`/phan-ca/[siteId]/[weekStart]`) | Header (mục tiêu, tuần, trạng thái, nút chính: "Công bố lịch" khi nháp) → `RosterGrid` (hàng = nhân viên, cột = 7 ngày, ô = chip ca; hàng "Ca trống" theo định biên) → chuyển dạng danh sách (`DataTable`) → panel "Kiểm lịch" (lỗi trước, cảnh báo sau, bấm để nhảy tới ô) → section Định biên |
| **Ca (sheet)** | Mục tiêu → Nhân viên (trống = ca trống) → Ngày, ca mẫu, giờ, nghỉ → Ghi chú → Trạng thái. Đã công bố: chỉ có "Đánh vắng" và "Tìm người thay" |
| **Đơn** (`/phan-ca/don`) | Hai tab: Đơn nghỉ · Đơn đổi ca; `DataTable` lọc trạng thái; sheet duyệt/từ chối |
| **App – Lịch ca** | Tuần hiện tại (chọn tuần trước/sau) → danh sách ca theo ngày (ca của mình) → "Xin nghỉ" (nút chính) và "Nhường ca" trên từng ca → "Đơn của tôi" (trạng thái) → "Ca được nhường cho bạn" (Nhận / Không nhận) |

## 6. Chấm công (R8 – phần chấm công)

### 6.1 Luật

| # | Luật | Căn cứ / ghi chú |
|---|---|---|
| C1 | Tách phút công: mỗi phút thuộc **đúng một nhóm** theo thứ tự ưu tiên **lễ → làm thêm → đêm → thường**. Giờ đêm 22:00–06:00. Ngày lễ theo danh mục ở Cài đặt, xét theo ngày lịch VN của từng phút (ca qua đêm sang ngày lễ được tách đúng) | BLLĐ 2019 Điều 106 (giờ đêm). Đây là **giản lược**: luật cộng dồn "làm thêm vào ban đêm" (Điều 98 khoản 3) chưa tách riêng – chờ K2 |
| C2 | Làm thêm = phút sau `plannedEnd` của ca. Không gắn ca: phút sau 8 giờ làm (cộng giờ nghỉ ca) | |
| C3 | Vào sớm hơn giờ bắt đầu ca không được tính. Giờ nghỉ giữa ca (`breakMinutes` của ca mẫu, seed = 0) trừ vào giờ thường rồi giờ đêm, không trừ vào làm thêm/lễ | Điều 109 khoản 1 tính nghỉ giữa giờ vào giờ làm; Công ty tự cấu hình nếu có nghỉ không hưởng lương |
| C4 | Ngoại lệ: **Trễ** khi vào sau giờ ca > 5 phút; **Về sớm** khi ra trước giờ hết ca > 5 phút; **Thiếu giờ ra** khi quá 2 giờ sau giờ hết ca chưa ra ca; **Không có ca**; **Làm thêm** khi có phút làm thêm. Một lần chấm công dài quá 16 giờ bị từ chối khi nhập | |
| C5 | App: vào ca được từ 30 phút trước giờ ca tới giờ hết ca, **chỉ khi có ca đã công bố** hôm đó; ra ca bất kỳ lúc nào sau vào ca. Không chụp ảnh khi vào/ra ca trong Đợt 3 | H3 chưa trả lời; tránh thu dữ liệu khuôn mặt khi chưa có căn cứ |
| C6 | Vào/ra ca cần mạng. Mất mạng → thông báo "Cần có mạng để vào ca. Báo chỉ huy chấm hộ nếu mạng không ổn định." | Hàng đợi offline chỉ cho tuần tra |
| C7 | Chấm hộ (chỉ huy/quản lý): chọn nhân viên, mục tiêu, ca (nếu có), giờ vào, giờ ra, lý do bắt buộc. `method = commander` | ERD `method = chi_huy` |
| C8 | Trạng thái: **Đang làm** (chưa ra) → **Chờ duyệt công** → **Đã duyệt công** → **Đã duyệt lương**; Từ chối ở bước 1 hoặc 2 (lý do bắt buộc) → **Từ chối**, không tính lương. Kế toán "Trả lại" ở bước 2 → về Chờ duyệt công kèm ghi chú. Sửa giờ chỉ khi **Chờ duyệt công**, bắt buộc lý do, audit ghi trước/sau | Duyệt 2 bước theo spec 6.7 |
| C9 | Người duyệt công không được duyệt bản chấm công của **chính mình**. Duyệt hàng loạt được (chọn dòng) | Tránh tự duyệt |
| C10 | Bản chấm công có ngày vào ca thuộc kỳ lương **đã khóa** thì không sửa, không duyệt, không từ chối được nữa | NFR-11 |

### 6.2 Màn

| Màn | Bố cục |
|---|---|
| **Chấm công** (`/cham-cong`) | Thanh lọc (khoảng ngày, mục tiêu, trạng thái, ngoại lệ) → KPI (chờ duyệt công, chờ duyệt lương, thiếu giờ ra, trễ trong kỳ) → `DataTable` (ngày, nhân viên, mục tiêu, ca kế hoạch, vào–ra thực tế, giờ thường/đêm/thêm/lễ, ngoại lệ, trạng thái) có chọn dòng → thanh thao tác hàng loạt (Duyệt công / Duyệt lương / Từ chối) → nút "Chấm hộ" |
| **Bản ghi (sheet)** | Kế hoạch vs thực tế → phút tách → ngoại lệ → phương thức → lịch sử (audit) → thao tác theo trạng thái |
| **Bảng công theo người** (`/cham-cong/bang-cong/[employeeId]?ky=yyyy-MM`) | Header (nhân viên, kỳ, trạng thái kỳ) → tổng giờ 4 nhóm (`StatTile`) → dòng công theo ngày → ngoại lệ → liên kết "Phiếu lương kỳ này" (khi kỳ đã tính) |
| **App – Hôm nay** | Khối "Ca hiện tại": tên ca, giờ, mục tiêu, nút cao 56px "Vào ca" / "Ra ca" (một nút chính), giờ vào đã ghi; nếu không có ca: "Hôm nay bạn không có ca." |

## 7. Lương (R10)

### 7.1 Luật

| # | Luật | Căn cứ / ghi chú |
|---|---|---|
| L1 | Đơn giá theo giờ theo **mốc hiệu lực**; riêng từng người ưu tiên hơn đơn giá chức danh. Cùng đối tượng không được chồng khoảng hiệu lực | ERD 10 |
| L2 | Công thức dùng ngôn ngữ biểu thức tự viết: số, 5 biến `gio_thuong`, `gio_dem`, `gio_them`, `gio_le` (giờ, số thập phân), `don_gia` (đ/giờ); phép `+ - * /`, ngoặc, dấu âm; hàm `min`, `max`, `round`. Không chuỗi, không thuộc tính, không gọi hàm khác, tối đa 500 ký tự, lồng tối đa 20 cấp. Lỗi báo vị trí bằng tiếng Việt | R10 "không eval mã tùy ý"; plan.md cho phép "tự viết parser nhỏ" |
| L3 | Công thức mặc định (seed): `gio_thuong * don_gia + gio_dem * don_gia * 1.3 + gio_them * don_gia * 1.5 + gio_le * don_gia * 3` | Hệ số theo Điều 98 (đêm ≥ 30%, thêm giờ ngày thường ≥ 150%, ngày lễ ≥ 300%) – **giả định, chờ K2** |
| L4 | Công thức có phiên bản. Chỉ một phiên bản **Đang dùng** mỗi mã. Kích hoạt phiên bản mới: hiệu lực từ ngày đầu kỳ đang mở sớm nhất trở đi; phiên bản cũ thành **Ngừng dùng**. Tính kỳ nào dùng phiên bản đang dùng tại ngày đầu kỳ đó | |
| L5 | Đơn giá đổi giữa kỳ: chấm công được **nhóm theo đơn giá áp cho ngày vào ca**; mỗi nhóm tính công thức một lần, thành một dòng "Lương giờ công – đơn giá X/giờ từ dd/MM/yyyy". Mỗi dòng làm tròn tới đồng | |
| L6 | Kỳ lương theo tháng, mã `yyyy-MM`, ngày chốt công = ngày 3 tháng sau (hiển thị, không chặn). Trạng thái **Đang mở → Đã tính → Đã khóa**. Chỉ tạo kỳ mới khi kỳ liền trước đã khóa hoặc chưa có kỳ nào | K4 chưa trả lời |
| L7 | Tính lương: chỉ lấy bản chấm công **Đã duyệt lương** có ngày vào ca trong kỳ, cộng điều chỉnh của kỳ. Nhân viên thiếu đơn giá → danh sách lỗi, **không lưu phiếu nào** cho tới khi sửa xong. Tính lại được khi chưa khóa (ghi đè). Lúc tính lưu `inputHash` (băm dữ liệu đầu vào) | |
| L8 | Khóa kỳ: cần trạng thái Đã tính, `inputHash` khớp dữ liệu hiện tại ("Dữ liệu đã đổi sau lần tính. Tính lại trước khi khóa."), và **không còn** bản chấm công trong kỳ ở trạng thái Đang làm / Chờ duyệt công / Đã duyệt công. Khóa không mở lại được (ConfirmDialog nêu hậu quả) | NFR-11 |
| L9 | Sau khóa: chặn sửa chấm công của kỳ (C10), chặn điều chỉnh của kỳ, chặn tạo/sửa đơn giá có `effectiveFrom` ≤ ngày cuối kỳ đã khóa gần nhất. Sửa sai = điều chỉnh ở kỳ đang mở, ghi `sourcePeriodCode` | requirements R10 "bút toán điều chỉnh ở kỳ sau" |
| L10 | Điều chỉnh: chọn nhân viên, khoản (phụ cấp hoặc khấu trừ), số tiền nguyên dương, ghi chú. BHXH/thuế chỉ là khoản do Công ty tự tạo, hệ thống không tính hộ | requirements mục 4 |
| L11 | Phiếu lương lưu **snapshot** đơn giá (id, số tiền, hiệu lực, nguồn riêng/chức danh) và công thức (mã, phiên bản, biểu thức) | NFR-11 |
| L12 | Xuất bảng lương: **CSV UTF-8 có BOM** (Excel mở được), cột theo Mẫu 01-LĐTL như spec 6.7; ghi audit `payroll.export`. `.xlsx` thật để sau (không thêm gói) | Cùng cách với Sổ quản lý lao động Đợt 1 |
| L13 | Phiếu lương hiện trên app bảo vệ **chỉ khi kỳ đã khóa** | Tránh nhân viên thấy số chưa chốt |

### 7.2 Màn

| Màn | Bố cục |
|---|---|
| **Kỳ lương** (`/luong`) | `DataTable` kỳ (mã, từ–đến, ngày chốt, trạng thái, số phiếu, tổng thực lĩnh) → nút "Tạo kỳ" |
| **Chi tiết kỳ** (`/luong/[code]`) | Header (mã kỳ, từ–đến, ngày chốt, trạng thái; nút chính theo trạng thái: "Tính lương" / "Khóa kỳ") + `StatTile` (số người, tổng thu nhập, tổng khấu trừ, tổng thực lĩnh) → tab **Bảng lương** (cột Mẫu 01-LĐTL) · **Điều chỉnh** · **Kiểm tra trước khi khóa** (bản chấm công chưa duyệt, NV thiếu đơn giá, dữ liệu đổi sau lần tính) · **Nhật ký** (audit kỳ) → "Xuất CSV" (outline) |
| **Phiếu lương** (`/luong/phieu/[id]`, app `/m/phieu-luong/[id]`) | Theo spec 6.7: Header (NV, kỳ, chức danh, mục tiêu) → Giờ công → Thu nhập → Khấu trừ → **Thực lĩnh** → Căn cứ tính (đơn giá, phiên bản công thức – thu gọn). Web có "In phiếu" |
| **Cấu hình lương** (`/luong/cau-hinh`) | Tab **Đơn giá** (lọc riêng người / chức danh; mới nhất trước, chip "Hiện hành" – IA-8; thêm đơn giá) · **Công thức** (phiên bản; tạo bản nháp; ô thử: nhập giờ + đơn giá → kết quả hoặc lỗi kèm vị trí; kích hoạt) · **Khoản lương** (thêm, ngừng dùng). Dòng chú thích: "Số liệu giả định, chờ kế toán xác nhận." |

## 8. Hợp đồng (R9)

### 8.1 Luật

| # | Luật | Căn cứ / ghi chú |
|---|---|---|
| H1 | Upload `.docx` (≤ 5 MB): server đọc gói zip bằng `node:zlib`, lấy `word/document.xml` + `word/styles.xml`, chuyển sang Markdown: tiêu đề (theo **tên** kiểu "heading 1–3"/"Title", nên đúng cả Word tiếng Việt), đậm, nghiêng, danh sách (mọi danh sách thành gạch đầu dòng, giữ cấp lùi), bảng (GFM; ô gộp thành một dòng). Bỏ ảnh, chú thích, header/footer – hiện cảnh báo "Bỏ qua n hình ảnh (xem ở tệp gốc)". Tệp hỏng/sai định dạng → lỗi tiếng Việt | requirements R9; mammoth là BSD-2 (không phải MIT) nên không thêm |
| H2 | Upload bản scan (PDF/JPG/PNG ≤ 10 MB): chỉ lưu tên, cỡ, SHA-256 + metadata nhập tay. Không OCR | requirements mục 4 |
| H3 | Trạng thái hiển thị tính khi đọc: Nháp / Hiệu lực / **Sắp hết hạn** (từ `effectiveTo − noticeDays`) / Hết hạn / Đã chấm dứt. `noticeDays` HĐ dịch vụ nhập tay (mặc định 30); HĐ lao động mặc định 30 | ERD `contract_reminder` |
| H4 | Mẫu hợp đồng là **Markdown có chỗ điền `{{khoa}}`** (chữ thường, số, `_`). Chỉ mẫu **Pháp chế đã duyệt** dùng được để soạn; sửa mẫu đã duyệt → tạo phiên bản mới ở trạng thái Nháp. Duyệt mẫu cần `system.admin` (thay pháp chế trong demo) | ERD `contract_template`; `.docx` + docxtemplater khi có API |
| H5 | Soạn từ mẫu: chọn mẫu + đối tượng (KH/dự án hoặc nhân viên) → các khóa có trong hệ thống **điền sẵn, chỉ đọc** (IA-5); khóa còn lại nhập tay → Xem trước → Lưu nháp → **Duyệt bởi người khác người soạn** → In. Còn khóa trống thì không duyệt được. Không có AI trong Đợt 3 | R9 "AI chỉ điền… người dùng duyệt trước khi xuất" |
| H6 | Tìm kiếm trong kho: theo số HĐ, tên bên kia, **nội dung Markdown**, không phân biệt dấu (bỏ dấu cả câu tìm và nội dung) | R9 "để xem, tìm kiếm" |
| H7 | Nhắc hạn: khi mở trang Hợp đồng hoặc Tổng quan, mọi HĐ đang hiệu lực có ngày nhắc ≤ hôm nay mà chưa có nhắc → tạo `ContractReminder` + một `OutboxMessage` gửi người nhận (HĐ dịch vụ: quản lý chi nhánh của KH; HĐ lao động: tài khoản Nhân sự). Một nhắc cho mỗi (HĐ, ngày nhắc). Người nhận bấm "Đã xử lý" để tắt nhắc | Giống Đợt 2 Q17 |
| H8 | HĐ lao động không hiện với tài khoản không có `contract.labor.read`: không ở danh sách, không ở tìm kiếm, gõ URL → "Không có quyền" | NFR-1, IA-9 |
| H9 | Tab "Hợp đồng dịch vụ" của trang Khách hàng (đang là `EmptyState`, Đợt 2 Q23) hiện danh sách HĐ của KH, liên kết sang Hợp đồng | IA-5 |

### 8.2 Màn

| Màn | Bố cục |
|---|---|
| **Hợp đồng** (`/hop-dong`) | `LinkTabs`: **HĐ dịch vụ** · **HĐ lao động** (chỉ khi có quyền) · **Sắp hết hạn** · **Mẫu** → ô tìm (H6) → `DataTable` → nút chính theo tab ("Thêm HĐ dịch vụ" / "Soạn từ mẫu") |
| **HĐ dịch vụ** | Theo spec 6.8: Header (số HĐ, KH, giá trị, hiệu lực, trạng thái, tự gia hạn) → Tổng quan (Các bên · Thời hạn & báo trước · Giá trị) → Dự án & mục tiêu áp dụng → Văn bản & phụ lục (phiên bản, tệp gốc, nút "Xem nội dung" mở Markdown) → Nhắc hạn |
| **HĐ lao động** | Header (số HĐ, NV, loại, hiệu lực, trạng thái) → Tổng quan → Văn bản & phụ lục → Nhắc hạn |
| **Xem văn bản** (sheet rộng) | Cảnh báo chuyển đổi (nếu có) → Markdown vẽ bằng component (không `dangerouslySetInnerHTML`) → thông tin tệp gốc: "Bản demo không lưu tệp gốc" |
| **Soạn từ mẫu** (`/hop-dong/soan`) | Bước (IA-7): 1 Chọn mẫu + đối tượng → 2 Điền (section theo nhóm khóa của mẫu; trường hệ thống chỉ đọc) → 3 Xem lại (bản điền xong) → Lưu nháp. Duyệt ở trang chi tiết văn bản |

## 9. Hệ thống

| # | Luật | Ghi chú |
|---|---|---|
| H-1 | Người dùng: tạo (tên đăng nhập duy nhất, chữ thường, số, dấu chấm; tên hiển thị; vai trò; phạm vi theo vai trò: quản trị/nhân sự/kế toán = công ty; quản lý = chi nhánh; chỉ huy, bảo vệ = mục tiêu và **bắt buộc** gắn nhân viên đang làm việc chưa có tài khoản) | Đăng nhập vẫn là chọn tài khoản demo, không mật khẩu |
| H-2 | Đổi vai trò/phạm vi có hiệu lực ở **lần tải trang kế tiếp** (session đọc user từ kho mỗi request); ghi audit trước/sau | Spec 8.2 "đăng nhập lại thấy đúng phạm vi" |
| H-3 | Khóa tài khoản: tài khoản khóa không đăng nhập được, phiên đang mở bị đưa về trang đăng nhập ở request kế tiếp. Không tự khóa mình; không khóa quản trị viên còn hoạt động cuối cùng | |
| H-4 | Đăng nhập ghi audit `auth.login`, cập nhật `lastLoginAt` (NFR-4 yêu cầu log đăng nhập – Đợt 1–2 chưa ghi) | |
| H-5 | Vai trò: danh sách 6 vai trò → ma trận quyền (module × hành động) **chỉ đọc** → thành viên | Q-H7 |
| H-6 | Audit log: `DataTable` (thời điểm, người, hành động, đối tượng, tóm tắt); lọc theo khoảng ngày, người, module (tiền tố `action`), loại đối tượng; sheet so sánh trước/sau theo từng trường (trường đổi đánh dấu). Chỉ đọc; không có thao tác sửa/xóa ở bất kỳ lớp nào | NFR-4 |
| H-7 | Cài đặt: Công ty (tên, hotline – dùng ở trang KH, phiếu lý lịch, phiếu lương) → Chi nhánh (sửa tên, địa chỉ, điện thoại, bật/tắt; không xóa) → Danh mục: Ca mẫu (thêm, sửa khi chưa dùng, ngừng dùng), Ngày lễ (thêm/xóa ngày trong tương lai), Loại sự cố và Loại giấy tờ (chỉ xem – đang là enum trong code) → Ngưỡng tuần tra mặc định (ân hạn mặc định cho lịch tuần tra mới) → Mẫu email (chỉ xem, liệt kê các loại thư trong hộp thư đi) | Spec 6.9 |

## 10. Kiểm thử

Giữ chuẩn spec tổng mục 8: test theo nghiệp vụ, kiểm kết quả, mỗi E2E bắt đầu bằng `resetData`.

### 10.1 Unit (Vitest) – tối thiểu

| Nhóm | Ca |
|---|---|
| Tách phút công | Ca ngày đúng giờ, vào sớm không tính; ca đêm; ca 12 tiếng vào trễ ra muộn; ca qua đêm sang ngày lễ; không gắn ca quá 8 giờ; giờ nghỉ; về sớm; giờ ra trước giờ vào; quá 16 giờ; thiếu giờ ra sau 2 giờ |
| Công thức | Công thức mặc định; ưu tiên phép tính, ngoặc, dấu âm, hàm; chặn biến/hàm/ký tự lạ (`process.exit()`, `constructor`, `x[0]`); lỗi cú pháp có thông điệp; chia 0; độ dài, độ sâu |
| Đơn giá, phiếu lương | Riêng người > chức danh; đổi giữa kỳ ra 2 dòng; thiếu đơn giá thì dừng; điều chỉnh âm bị chặn; kỳ tháng (tháng 2, tháng 12) |
| Kỳ lương (data) | Không tính khi thiếu đơn giá; `inputHash` đổi khi duyệt thêm chấm công; khóa bị chặn khi còn bản chưa duyệt; sau khóa: sửa chấm công, thêm điều chỉnh, thêm đơn giá lùi ngày đều bị chặn |
| Lịch trực | Trùng giờ khác mục tiêu; nghỉ < 12 giờ; 7 ngày liền; 5 ca 12 tiếng chỉ cảnh báo; chứng chỉ hết hạn; đơn nghỉ; chưa điều động; thiếu quân số; xếp hạng người thay; quá 24 giờ |
| Hợp đồng | Trạng thái tính khi đọc; ngày nhắc; điền mẫu báo khóa thiếu; `.docx` → Markdown (tiêu đề theo tên kiểu, đậm/nghiêng, danh sách lồng, bảng có `|`, ảnh bị bỏ, tệp không nén, tệp hỏng); đọc Markdown thành khối; tìm không dấu |
| Phân quyền | Ma trận Đợt 3 theo bảng mục 4; kế toán thấy đơn giá không thấy HĐ lao động; nhân sự ngược lại |

### 10.2 E2E (Playwright)

| Module | Kịch bản | Kiểm tra kết quả |
|---|---|---|
| Phân ca | Quản lý mở lịch nháp tuần sau của S01 → thấy lỗi "nghỉ dưới 12 giờ" có sẵn trong seed → sửa ca → còn cảnh báo thiếu quân số → công bố (xác nhận) | Trạng thái "Đã công bố"; bảo vệ S01 đăng nhập app thấy ca tuần sau trên Lịch ca |
| Đơn nghỉ → thay người | Bảo vệ xin nghỉ 1 ngày có ca → chỉ huy duyệt → ca thành Vắng → quản lý "Tìm người thay" → chọn người đầu danh sách | Ca cũ "Đã thay", ca mới thuộc người được chọn; người đó thấy ca trên app; audit có 3 bản ghi |
| Nhường ca | Bảo vệ A nhường ca cho B → B nhận trên app → chỉ huy duyệt | Ca đổi người, `source` hiện "Đổi ca"; A không còn thấy ca |
| Chấm công | Tua đồng hồ tới giờ ca → bảo vệ "Vào ca" trên app → tua qua 22:00 → "Ra ca" → chỉ huy duyệt công → kế toán duyệt lương | Bảng công có giờ đêm đúng phút; trạng thái qua đủ 2 bước; chỉ huy không duyệt được bản của chính mình |
| Lương | Kế toán thêm đơn giá mới hiệu lực giữa kỳ đang mở → tính lương → phiếu có 2 dòng lương giờ công → khóa kỳ → thử sửa chấm công trong kỳ | Sửa bị chặn với thông báo; phiếu lương trên app bảo vệ khớp số trên web; xuất CSV có BOM và đúng thứ tự cột |
| Hợp đồng | Nhân sự upload `.docx` mẫu (tạo trong test) cho HĐ lao động → xem Markdown → tìm bằng từ không dấu trong nội dung | Văn bản hiện tiêu đề, bảng; tìm ra HĐ; kế toán gõ URL HĐ lao động → "Không có quyền" |
| Soạn từ mẫu | Quản lý soạn HĐ dịch vụ từ mẫu cho KH C01 → để trống một khóa → không duyệt được → điền → quản trị duyệt → in | Bản in không còn `{{`; người soạn không tự duyệt được |
| Nhắc hạn | Mở Hợp đồng khi seed có HĐ sắp hết hạn | Tab "Sắp hết hạn" có HĐ; hộp thư đi có đúng 1 thư nhắc; mở lại trang không sinh thư thứ hai |
| Phân quyền | Quản trị đổi `quanly.hn` sang chi nhánh HCM → đăng nhập lại bằng `quanly.hn` | Chỉ thấy mục tiêu HCM; audit ghi trước/sau |
| Khóa tài khoản | Quản trị khóa `baove.s04` → đăng nhập bằng tài khoản đó | Không vào được; thông báo "Tài khoản đã bị khóa" |
| Audit log | Sau các bước trên, lọc module `payroll` | Có `payroll.calculate`, `payroll.lock`, `payroll.export`; sheet so sánh hiện trường đổi |
| Cài đặt | Đổi tên công ty → mở trang KH `/r/[token]` | Tên mới hiện ở đầu trang KH |

Quét giao diện (8.3) và axe (8.4) thêm mọi route mới; app `/m` thêm kiểm vùng chạm ≥ 48px cho Lịch ca, Hôm nay (Vào/Ra ca), Phiếu lương.

## 11. Câu hỏi còn mở

**Gửi khách (đã có trong phiếu, ảnh hưởng trực tiếp Đợt 3):** H1 (có muốn R8), H2 (ca mẫu), H3 (cách chấm công,
có cần ảnh), H4 (quy trình thay người 24 giờ); I1–I4 (số HĐ cũ, mẫu chuẩn, quyền xem, nhắc hạn); K1–K5 (đơn giá
theo người/chức danh/dự án, hệ số, phụ cấp/khấu trừ, kỳ lương, xác nhận không làm BHXH/thuế).

**Dev cần quyết trước khi code:**

| # | Câu hỏi | Đề xuất trong spec này |
|---|---|---|
| D3-1 | Có làm màn R8–R10 trước khi khách trả lời H1, K1–K5 không? | Có, gắn nhãn "Đề xuất" như spec tổng mục 1 |
| D3-2 | Đơn giá theo **dự án/mục tiêu** (K1 có hỏi) | Chưa làm; nếu khách cần thì thêm `siteId` vào `PayRate` và một bậc ưu tiên |
| D3-3 | Tách "làm thêm vào ban đêm" và "làm thêm ngày nghỉ hằng tuần" theo Điều 98 | Chưa tách (giản lược C1); thêm nhóm phút khi K2 có câu trả lời |
| D3-4 | Đổi chéo ca (A↔B) | Chưa làm (P5) |
| D3-5 | Người duyệt mẫu HĐ thay pháp chế | Quản trị (H4) |
