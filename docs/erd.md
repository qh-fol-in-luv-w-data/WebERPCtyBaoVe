# Mô hình dữ liệu (ERD) – WebERP công ty dịch vụ bảo vệ

> **Trạng thái:** bản nháp v0.1 – 2026-12-10. Dựa trên [requirements.md](requirements.md) v0.2.
> Chưa chốt: các trường chi tiết sẽ điều chỉnh khi khách trả lời phiếu hỏi (nhóm B, D, H, K).

## 0. Quy ước

- CSDL: PostgreSQL. Tên bảng/cột dạng `snake_case`, tiếng Anh; nghĩa tiếng Việt ở bảng mô tả.
- Mọi bảng có `id uuid PK` (trừ bảng nối dùng khóa ghép) và các cột kỹ thuật **không vẽ trong sơ đồ**:
  `created_at`, `updated_at`, `created_by`, `updated_by`. Bảng danh mục có thêm `deleted_at` (xóa mềm).
- Thời điểm dùng `timestamptz`; ngày dùng `date`. Tiền dùng `bigint` đơn vị **đồng** (VND, không số lẻ).
- Giá trị liệt kê (enum) ghi trong chú thích cột, phân tách bằng `/`. Triển khai bằng `CHECK` hoặc enum của PostgreSQL.
- `FK` có chú thích "nullable" là quan hệ tùy chọn.
- Ký hiệu Mermaid: `||--o{` một–nhiều, `|o--o{` không/một–nhiều, `||--||` một–một.

## 1. Sơ đồ tổng – các entity lõi

Chỉ gồm entity lõi và quan hệ chính, không có thuộc tính. Chi tiết ở các sơ đồ module bên dưới.

```mermaid
erDiagram
    branch ||--o{ employee : "quản lý"
    branch ||--o{ customer : "phụ trách"
    customer ||--o{ customer_contact : "có"
    customer ||--o{ project : "thuê"
    customer ||--o{ site : "sở hữu"
    project ||--o{ project_site : "gồm"
    site ||--o{ project_site : "thuộc"
    service_contract ||--o{ project : "căn cứ"
    employee ||--o{ site_assignment : "được điều động"
    site ||--o{ site_assignment : "nhận"
    employee ||--o{ course_enrollment : "học"
    employee ||--o{ shift_assignment : "trực"
    employee ||--o{ attendance_record : "chấm công"
    employee ||--o{ payslip : "nhận lương"
    employee ||--o{ labor_contract : "ký"
    site ||--o{ patrol_slot : "có ô tuần tra"
    patrol_slot ||--o{ patrol_submission : "được nộp"
    employee ||--o{ patrol_submission : "chụp"
    site ||--o{ daily_report : "có"
    project ||--o{ survey_invitation : "được khảo sát"
    customer_contact ||--o{ survey_invitation : "nhận"
    site ||--o{ action_item : "có việc cần xử lý"
    customer_contact ||--o{ access_link : "nhận link"
    app_user |o--o| employee : "là tài khoản của"
```

## 2. Tổ chức, phân quyền, hệ thống

```mermaid
erDiagram
    branch ||--o{ app_user : "thuộc"
    app_user ||--o{ user_role : "có"
    role ||--o{ user_role : "được gán"
    role ||--o{ role_permission : "gồm"
    permission ||--o{ role_permission : "nằm trong"
    branch |o--o{ user_role : "phạm vi chi nhánh"
    site |o--o{ user_role : "phạm vi mục tiêu"
    app_user ||--o{ audit_log : "thực hiện"
    app_user |o--o{ file_object : "tải lên"

    branch {
        uuid id PK
        string code UK
        string name
        string address
        string phone
        bool active
    }
    app_user {
        uuid id PK
        string username UK
        string password_hash
        string email
        string phone
        uuid branch_id FK "nullable"
        string status "active/locked/disabled"
        timestamptz last_login_at
    }
    role {
        uuid id PK
        string code UK
        string name
    }
    permission {
        uuid id PK
        string code UK "vd employee.read"
        string module
    }
    role_permission {
        uuid role_id PK, FK
        uuid permission_id PK, FK
    }
    user_role {
        uuid id PK
        uuid user_id FK
        uuid role_id FK
        string scope_type "company/branch/site"
        uuid branch_id FK "nullable"
        uuid site_id FK "nullable"
    }
    audit_log {
        bigint id PK
        timestamptz occurred_at
        uuid user_id FK "nullable"
        string action
        string entity_type
        uuid entity_id
        jsonb before_data
        jsonb after_data
        string ip
        string user_agent
    }
    file_object {
        uuid id PK
        string storage_key UK
        string original_name
        string mime_type
        bigint size_bytes
        string sha256
        string phash "nullable, chỉ cho ảnh"
        string purpose "patrol_photo/avatar/document/contract/report/lesson"
        timestamptz captured_at_device "nullable"
        uuid uploaded_by FK
        timestamptz uploaded_at
    }
    email_outbox {
        uuid id PK
        string to_email
        string template_code
        jsonb payload
        string status "queued/sent/failed"
        int attempts
        timestamptz sent_at
        string last_error
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `branch` | Chi nhánh (8 chi nhánh theo website) | `code` duy nhất |
| `app_user` | Tài khoản đăng nhập nội bộ: admin, quản lý, chỉ huy, bảo vệ | Bảo vệ đăng nhập app bằng tài khoản gắn với `employee.user_id`. KH **không** có tài khoản |
| `role`, `permission`, `role_permission` | RBAC: vai trò gồm nhiều quyền | Quyền dạng `module.action` |
| `user_role` | Gán vai trò cho user **kèm phạm vi** dữ liệu | `scope_type=company` → `branch_id`, `site_id` null; `branch` → có `branch_id`; `site` → có `site_id`. `CHECK` theo cặp |
| `audit_log` | Nhật ký thao tác (NFR-4) | Chỉ `INSERT`; user DB của ứng dụng không có quyền `UPDATE/DELETE`. Phân vùng theo tháng |
| `file_object` | Siêu dữ liệu mọi file trong object storage | **Chống ảnh trùng:** partial unique index `UNIQUE(sha256) WHERE purpose='patrol_photo'`. `phash` để tìm ảnh gần giống (Hamming distance) |
| `email_outbox` | Hàng đợi email (báo cáo ngày, khảo sát, nhắc hạn) | Gửi bất đồng bộ, retry |

## 3. Khách hàng, dự án, mục tiêu

```mermaid
erDiagram
    branch ||--o{ customer : "phụ trách"
    customer ||--o{ customer_contact : "có"
    customer ||--o{ project : "thuê"
    customer ||--o{ site : "sở hữu"
    branch ||--o{ project : "thực hiện"
    branch ||--o{ site : "quản lý"
    service_contract |o--o{ project : "căn cứ"
    project ||--o{ project_site : "gồm"
    site ||--o{ project_site : "thuộc"
    site ||--o{ staffing_requirement : "yêu cầu quân số"
    shift_template ||--o{ staffing_requirement : "theo ca"
    customer_contact ||--o{ access_link : "nhận"
    project |o--o{ access_link : "phạm vi"
    site |o--o{ access_link : "phạm vi"

    customer {
        uuid id PK
        string code UK
        string name
        string tax_code
        string address
        uuid branch_id FK
        string status "active/inactive"
    }
    customer_contact {
        uuid id PK
        uuid customer_id FK
        string full_name
        string job_title
        string email
        string phone
        bool receive_daily_report
        bool receive_survey
    }
    project {
        uuid id PK
        string code UK
        uuid customer_id FK
        uuid branch_id FK
        uuid service_contract_id FK "nullable"
        string name
        string service_type "toa_nha/su_kien/vip/nha_rieng/cong_trinh/ngan_hang/khac"
        date start_date
        date end_date "nullable nếu chưa xác định"
        string status "planned/active/ended/cancelled"
    }
    site {
        uuid id PK
        string code UK
        uuid customer_id FK
        uuid branch_id FK
        string name
        string address
        decimal lat
        decimal lng
        string status "active/inactive"
    }
    project_site {
        uuid project_id PK, FK
        uuid site_id PK, FK
        date from_date
        date to_date "nullable"
    }
    staffing_requirement {
        uuid id PK
        uuid site_id FK
        uuid shift_template_id FK
        string days_of_week "vd 1111100"
        int headcount
        string required_qualification "nullable"
        date effective_from
        date effective_to "nullable"
    }
    access_link {
        uuid id PK
        string token_hash UK
        string purpose "daily_report/survey"
        uuid customer_contact_id FK
        uuid project_id FK "nullable"
        uuid site_id FK "nullable"
        timestamptz expires_at
        timestamptz revoked_at "nullable"
        timestamptz last_used_at
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `customer` | Khách hàng thuê dịch vụ | Thuộc 1 chi nhánh phụ trách |
| `customer_contact` | Người liên hệ phía KH, nhận email báo cáo/khảo sát | KH không có tài khoản đăng nhập |
| `project` | **Dự án** = 1 đợt/hợp đồng dịch vụ với 1 KH, có ngày bắt đầu–kết thúc | `end_date` + `status=ended` kích hoạt khảo sát cuối dự án (R6) |
| `site` | **Mục tiêu** – địa điểm bảo vệ | `lat/lng` dùng tính khoảng cách nhà–mục tiêu (R8) |
| `project_site` | Dự án gồm những mục tiêu nào, trong khoảng thời gian nào | Một mục tiêu có thể thuộc nhiều dự án nối tiếp (gia hạn) |
| `staffing_requirement` | Quân số yêu cầu theo ca, theo ngày trong tuần (R8) | Đầu vào engine xếp ca |
| `access_link` | Link có token gửi KH (NFR-5) | Chỉ lưu **hash** của token. Kiểm tra `expires_at`, `revoked_at`; phạm vi dữ liệu = `project_id`/`site_id` của link **và** phải thuộc `customer_id` của contact |

## 4. Nhân sự và lý lịch (R1, R2)

```mermaid
erDiagram
    branch ||--o{ employee : "quản lý"
    app_user |o--o| employee : "tài khoản"
    employee ||--o{ employee_document : "có giấy tờ"
    employee ||--o{ qualification : "có bằng cấp"
    employee ||--o{ site_assignment : "được điều động"
    site ||--o{ site_assignment : "nhận"
    project |o--o{ site_assignment : "trong dự án"
    employee ||--o{ conduct_record : "khen thưởng/kỷ luật"
    profile_export ||--|{ profile_export_item : "gồm"
    employee ||--o{ profile_export_item : "được xuất"
    customer |o--o{ profile_export : "gửi cho"
    file_object ||--o{ profile_export : "file đã sinh"

    employee {
        uuid id PK
        string code UK
        uuid user_id FK "nullable, UK"
        uuid branch_id FK
        string full_name
        date dob
        string gender
        string id_number UK "CCCD"
        date id_issue_date
        string id_issue_place
        string permanent_address
        string current_address
        decimal home_lat "nullable, cho R8"
        decimal home_lng "nullable, cho R8"
        string phone
        uuid photo_file_id FK "nullable"
        string job_title "bao_ve/chi_huy/giam_sat/..."
        date hire_date
        date termination_date "nullable"
        string termination_reason "nullable"
        string status "probation/active/on_leave/terminated"
    }
    employee_document {
        uuid id PK
        uuid employee_id FK
        string doc_type "cccd/so_yeu_ly_lich/giay_kham_suc_khoe/..."
        string doc_no
        date issue_date
        date expiry_date "nullable"
        uuid file_id FK
    }
    qualification {
        uuid id PK
        uuid employee_id FK
        string qual_type "so_cap/trung_cap/quan_ly/chung_chi_nghiep_vu/khac"
        string name
        string issuer
        date issue_date
        date expiry_date "nullable"
        uuid file_id FK "nullable"
    }
    site_assignment {
        uuid id PK
        uuid employee_id FK
        uuid site_id FK
        uuid project_id FK "nullable"
        string assignment_role "bao_ve/chi_huy"
        date start_date
        date end_date "nullable nếu đang làm"
        string note
    }
    conduct_record {
        uuid id PK
        uuid employee_id FK
        string kind "reward/discipline"
        date event_date
        string title
        text description
        string decision_no
        uuid site_id FK "nullable"
        uuid file_id FK "nullable"
    }
    profile_export {
        uuid id PK
        uuid exported_by FK
        uuid customer_id FK "nullable"
        uuid project_id FK "nullable"
        string format "pdf/docx"
        string template_version
        uuid file_id FK
        timestamptz exported_at
    }
    profile_export_item {
        uuid profile_export_id PK, FK
        uuid employee_id PK, FK
        jsonb data_snapshot
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `employee` | Hồ sơ nhân sự (R1) | Lưu đủ CCCD, địa chỉ, **không che** (quyết định dev, NFR-2); quyền xem theo NFR-1; mọi sửa đổi ghi `audit_log`. **Thâm niên** = tính từ `hire_date` (hoặc cộng dồn `site_assignment` – chờ câu B6), không lưu cứng |
| `employee_document` | Giấy tờ đính kèm hồ sơ | File trong `file_object` |
| `qualification` | Bằng cấp/chứng chỉ: sơ cấp, trung cấp, quản lý, chứng chỉ nghiệp vụ bảo vệ | `expiry_date` để cảnh báo hết hạn và lọc khi xếp ca (R8) |
| `site_assignment` | **Quá trình công tác** tại mục tiêu – nguồn cho mục "đã làm ở đâu" trên phiếu R2 | Khác `shift_assignment` (từng ca cụ thể, R8). Có từ MVP, không phụ thuộc module phân ca |
| `conduct_record` | Khen thưởng, kỷ luật, vi phạm | Có số quyết định, file đính kèm |
| `profile_export` | Một lần xuất phiếu lý lịch | Lưu file đã sinh, người xuất, gửi cho KH/dự án nào – để truy vết |
| `profile_export_item` | Nhân viên trong lần xuất + **snapshot dữ liệu** tại thời điểm xuất | Giải trình được "đã gửi KH thông tin gì" kể cả khi hồ sơ thay đổi sau đó |

## 5. Đào tạo (R3)

```mermaid
erDiagram
    training_path ||--o{ path_course : "gồm"
    training_course ||--o{ path_course : "nằm trong"
    training_course ||--o{ lesson : "có bài học"
    training_course ||--o{ quiz : "có bài kiểm tra"
    quiz ||--o{ quiz_question : "gồm"
    quiz_question ||--o{ quiz_option : "có lựa chọn"
    employee ||--o{ course_enrollment : "ghi danh"
    training_course ||--o{ course_enrollment : "được học"
    training_path |o--o{ course_enrollment : "theo lộ trình"
    course_enrollment ||--o{ lesson_progress : "tiến độ"
    lesson ||--o{ lesson_progress : "được đọc"
    course_enrollment ||--o{ quiz_attempt : "làm bài"
    quiz ||--o{ quiz_attempt : "được làm"
    quiz_attempt ||--o{ quiz_answer : "gồm"
    quiz_question ||--o{ quiz_answer : "được trả lời"

    training_path {
        uuid id PK
        string name
        text description
        string target "nhan_vien_moi/dinh_ky/chi_huy"
        bool active
    }
    training_course {
        uuid id PK
        string code UK
        string name
        string category "cong_ty/van_hoa/ky_luat/chuyen_mon"
        int version
        string status "draft/published/archived"
    }
    path_course {
        uuid path_id PK, FK
        uuid course_id PK, FK
        int seq
        bool required
    }
    lesson {
        uuid id PK
        uuid course_id FK
        int seq
        string title
        string content_type "text/pdf/video/image"
        text body "nullable"
        uuid file_id FK "nullable"
        int min_read_seconds
    }
    quiz {
        uuid id PK
        uuid course_id FK
        string title
        string quiz_type "test/checklist"
        int pass_score
        int max_attempts
        int time_limit_min "nullable"
        bool shuffle_questions
    }
    quiz_question {
        uuid id PK
        uuid quiz_id FK
        int seq
        string question_type "single/multi/true_false/checklist/text"
        text content
        int points
    }
    quiz_option {
        uuid id PK
        uuid question_id FK
        int seq
        text content
        bool is_correct
    }
    course_enrollment {
        uuid id PK
        uuid employee_id FK
        uuid course_id FK
        uuid path_id FK "nullable"
        string source "app/offline"
        timestamptz assigned_at
        date due_date "nullable"
        timestamptz completed_at "nullable"
        int best_score "nullable"
        bool passed
        string status "assigned/in_progress/passed/failed/expired"
    }
    lesson_progress {
        uuid enrollment_id PK, FK
        uuid lesson_id PK, FK
        timestamptz completed_at
    }
    quiz_attempt {
        uuid id PK
        uuid enrollment_id FK
        uuid quiz_id FK
        int attempt_no
        timestamptz started_at
        timestamptz submitted_at "nullable"
        int score
        bool passed
        uuid graded_by FK "nullable, chấm tay câu tự luận"
    }
    quiz_answer {
        uuid id PK
        uuid attempt_id FK
        uuid question_id FK
        jsonb selected_option_ids
        text text_answer "nullable"
        bool is_correct "nullable"
        int points_awarded
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `training_path`, `path_course` | Lộ trình đào tạo (công ty → văn hóa → kỷ luật → chuyên môn) | `seq` xác định thứ tự |
| `training_course` | Khóa học; nội dung do Công ty upload | Có `version`; sửa nội dung khóa đã publish → tạo version mới |
| `lesson` | Bài học: văn bản, PDF, video, ảnh | `min_read_seconds` chống bấm qua |
| `quiz`, `quiz_question`, `quiz_option` | Bài kiểm tra hoặc checklist, bộ câu hỏi do Công ty cung cấp | Chấm tự động trừ câu `text` |
| `course_enrollment` | Nhân viên học khóa nào, kết quả cuối | **Nguồn cho mục "khóa đào tạo kèm ngày" của R2** (`completed_at`, `passed`). `source=offline` cho khóa học trực tiếp nhập tay |
| `lesson_progress` | Đã đọc bài nào, lúc nào | |
| `quiz_attempt`, `quiz_answer` | Từng lượt làm bài và câu trả lời | `UNIQUE(enrollment_id, quiz_id, attempt_no)`; số lượt ≤ `max_attempts` |

## 6. Tuần tra bằng ảnh (R4)

```mermaid
erDiagram
    site ||--o{ patrol_point : "có điểm tuần tra"
    patrol_point ||--o{ patrol_schedule : "có lịch"
    project ||--o{ patrol_schedule : "áp dụng cho"
    checklist_template ||--o{ checklist_item : "gồm"
    checklist_template ||--o{ patrol_schedule : "dùng"
    patrol_schedule ||--o{ patrol_slot : "sinh ô theo ngày"
    patrol_slot ||--o{ patrol_submission : "được nộp"
    employee ||--o{ patrol_submission : "thực hiện"
    patrol_submission ||--|{ patrol_photo : "kèm ảnh"
    file_object ||--o{ patrol_photo : "là file"
    patrol_submission ||--o{ patrol_checklist_answer : "trả lời"
    checklist_item ||--o{ patrol_checklist_answer : "được kiểm"
    patrol_submission |o--o{ incident : "phát sinh"
    site ||--o{ incident : "xảy ra tại"

    patrol_point {
        uuid id PK
        uuid site_id FK
        string code
        string name "vd Cổng chính, Kho B"
        text instruction
        uuid reference_photo_id FK "nullable, ảnh mẫu"
        decimal lat "nullable"
        decimal lng "nullable"
        bool active
    }
    checklist_template {
        uuid id PK
        string name
        int version
        bool active
    }
    checklist_item {
        uuid id PK
        uuid template_id FK
        int seq
        string content
        bool required
    }
    patrol_schedule {
        uuid id PK
        uuid project_id FK
        uuid patrol_point_id FK
        uuid checklist_template_id FK
        string days_of_week "vd 1111111"
        time window_start "vd 22:00"
        time window_end "vd 06:00"
        int interval_minutes "vd 60"
        int grace_minutes "ngưỡng trễ"
        int min_photos "1-2"
        date effective_from
        date effective_to "nullable"
    }
    patrol_slot {
        uuid id PK
        uuid schedule_id FK
        uuid patrol_point_id FK
        uuid site_id FK
        uuid project_id FK
        date slot_date
        timestamptz due_at
        timestamptz grace_until
        string status "pending/on_time/late/missed"
    }
    patrol_submission {
        uuid id PK
        uuid slot_id FK
        uuid employee_id FK
        timestamptz captured_at_device
        timestamptz received_at_server
        string overall_result "safe/unsafe"
        text note
        decimal lat "nullable"
        decimal lng "nullable"
        string device_id
        bool accepted
    }
    patrol_photo {
        uuid submission_id PK, FK
        uuid file_id PK, FK
        bool near_duplicate_flag
        uuid similar_to_file_id FK "nullable"
    }
    patrol_checklist_answer {
        uuid submission_id PK, FK
        uuid checklist_item_id PK, FK
        string result "safe/unsafe/na"
        text note
    }
    incident {
        uuid id PK
        uuid site_id FK
        uuid project_id FK
        uuid submission_id FK "nullable"
        uuid reported_by FK
        timestamptz occurred_at
        string severity "low/medium/high"
        text description
        string status "open/in_progress/resolved"
        timestamptz resolved_at "nullable"
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `patrol_point` | Điểm tuần tra trong mục tiêu (thay vị trí dán QR) | Ảnh mẫu giúp bảo vệ mới chụp đúng chỗ, giúp người duyệt so sánh |
| `checklist_template`, `checklist_item` | Checklist an toàn/không an toàn | Có version; sửa → version mới, submission cũ giữ nguyên tham chiếu |
| `patrol_schedule` | Lịch tuần tra: điểm × khung giờ × tần suất, gắn **dự án** | Khung giờ có thể qua nửa đêm (`window_end < window_start`) |
| `patrol_slot` | **"Ô" cần chụp** – sinh tự động mỗi ngày từ lịch | `UNIQUE(schedule_id, due_at)`. Job định kỳ chuyển `pending` → `missed` khi quá `grace_until`. `site_id`, `project_id` lưu lặp để truy vấn báo cáo nhanh |
| `patrol_submission` | Một lần bảo vệ nộp ảnh + checklist cho một ô | Giữ **cả** giờ thiết bị và giờ server (offline, NFR-6). `accepted=false` nếu bị từ chối (ảnh trùng, quá lệch giờ). Mỗi ô tính theo submission `accepted` đầu tiên |
| `patrol_photo` | Ảnh của submission | **Chống trùng hai lớp:** (1) `file_object.sha256` unique → từ chối file trùng; (2) `phash` so với ảnh cùng `patrol_point` → gắn `near_duplicate_flag` để người duyệt xem |
| `patrol_checklist_answer` | Kết quả từng mục checklist | |
| `incident` | Sự cố – tạo khi có mục "không an toàn" hoặc báo thủ công | Sinh `action_item` để xử lý |

## 7. Báo cáo, việc cần xử lý (R5, R7)

```mermaid
erDiagram
    site ||--o{ daily_report : "có"
    project ||--o{ daily_report : "thuộc"
    file_object |o--o{ daily_report : "file PDF"
    weekly_report_template ||--o{ weekly_report_template_item : "gồm"
    weekly_report_template ||--o{ weekly_report : "dùng mẫu"
    site ||--o{ weekly_report : "có"
    employee ||--o{ weekly_report : "chỉ huy nộp"
    weekly_report ||--o{ weekly_report_answer : "gồm"
    weekly_report_template_item ||--o{ weekly_report_answer : "được trả lời"
    weekly_report |o--o{ action_item : "tồn đọng"
    incident |o--o{ action_item : "khắc phục"
    survey_answer |o--o{ action_item : "khắc phục"
    action_item |o--o{ action_item : "chuyển tiếp từ"
    app_user ||--o{ action_item : "được giao"

    daily_report {
        uuid id PK
        uuid site_id FK
        uuid project_id FK
        date report_date
        jsonb stats "số ô đúng giờ/trễ/bỏ sót, sự cố"
        uuid pdf_file_id FK "nullable"
        timestamptz generated_at
        timestamptz emailed_at "nullable"
        string status "generated/sent/failed"
    }
    weekly_report_template {
        uuid id PK
        string name
        int version
        bool active
    }
    weekly_report_template_item {
        uuid id PK
        uuid template_id FK
        int seq
        string item_type "checkbox/text/number/rating"
        string content
        bool required
    }
    weekly_report {
        uuid id PK
        uuid site_id FK
        uuid template_id FK
        uuid commander_id FK
        date week_start
        timestamptz submitted_at "nullable"
        string status "draft/submitted/reviewed/overdue"
        uuid reviewed_by FK "nullable"
        text review_note
    }
    weekly_report_answer {
        uuid report_id PK, FK
        uuid item_id PK, FK
        text value
        text note
    }
    action_item {
        uuid id PK
        string source_type "weekly_report/survey/incident/manual"
        uuid weekly_report_id FK "nullable"
        uuid survey_answer_id FK "nullable"
        uuid incident_id FK "nullable"
        uuid site_id FK
        uuid project_id FK "nullable"
        string title
        text description
        uuid assignee_user_id FK
        date due_date
        string status "open/in_progress/done/cancelled"
        timestamptz closed_at "nullable"
        uuid carried_from_id FK "nullable"
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `daily_report` | Báo cáo ngày của 1 mục tiêu, sinh tự động từ `patrol_slot`/`patrol_submission`/`incident` (R5) | `UNIQUE(site_id, report_date)`. KH xem qua `access_link`; ảnh hiển thị qua URL ký có hạn |
| `weekly_report_template`, `..._item` | Mẫu báo cáo tuần cấu hình được (R7) | Có version |
| `weekly_report`, `weekly_report_answer` | Báo cáo tuần chỉ huy nộp | `UNIQUE(site_id, week_start)`. Job đánh `overdue` khi quá hạn |
| `action_item` | **Danh sách việc cần xử lý dùng chung**: tồn đọng báo cáo tuần (R7), khắc phục khảo sát (R6), xử lý sự cố (R4) | `CHECK`: đúng 1 trong 3 FK nguồn khác null khi `source_type` ≠ `manual`. `carried_from_id` để chuyển tồn đọng sang tuần sau |

## 8. Khảo sát chất lượng (R6)

```mermaid
erDiagram
    survey_template ||--o{ survey_question : "gồm"
    survey_template ||--o{ survey_schedule : "dùng"
    customer |o--o{ survey_schedule : "phạm vi"
    project |o--o{ survey_schedule : "phạm vi"
    survey_schedule ||--o{ survey_invitation : "sinh"
    project ||--o{ survey_invitation : "đánh giá"
    customer_contact ||--o{ survey_invitation : "nhận"
    access_link ||--o| survey_invitation : "link"
    survey_invitation ||--o| survey_response : "được trả lời"
    survey_response ||--o{ survey_answer : "gồm"
    survey_question ||--o{ survey_answer : "được trả lời"
    site |o--o{ survey_answer : "đánh giá mục tiêu"

    survey_template {
        uuid id PK
        string name
        int version
        bool active
    }
    survey_question {
        uuid id PK
        uuid template_id FK
        int seq
        string question_type "pass_fail/rating/text"
        string content
        bool per_site "hỏi riêng từng mục tiêu"
    }
    survey_schedule {
        uuid id PK
        uuid template_id FK
        string trigger_type "periodic/project_end"
        int day_of_month "nullable, cho periodic"
        string scope "all/customer/project"
        uuid customer_id FK "nullable"
        uuid project_id FK "nullable"
        bool active
    }
    survey_invitation {
        uuid id PK
        uuid schedule_id FK
        uuid project_id FK
        uuid customer_contact_id FK
        uuid access_link_id FK
        string period_label "vd 2027-01 hoặc END"
        timestamptz sent_at
        timestamptz expires_at
        string status "queued/sent/answered/expired"
    }
    survey_response {
        uuid id PK
        uuid invitation_id FK "UK"
        timestamptz submitted_at
        bool overall_pass
        text general_comment
    }
    survey_answer {
        uuid id PK
        uuid response_id FK
        uuid question_id FK
        uuid site_id FK "nullable"
        bool pass "nullable"
        int rating "nullable"
        text comment
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `survey_template`, `survey_question` | Mẫu khảo sát; câu `per_site` hỏi riêng cho từng mục tiêu của dự án | Có version |
| `survey_schedule` | Lịch gửi: **định kỳ** (`day_of_month`) hoặc **khi kết thúc dự án** | Cấu hình được theo toàn bộ / KH / dự án (R6 – đã chốt "cả hai") |
| `survey_invitation` | Một lần gửi cho một người liên hệ | `UNIQUE(schedule_id, project_id, customer_contact_id, period_label)` chống gửi trùng |
| `survey_response`, `survey_answer` | Câu trả lời của KH | Câu `pass=false` → tạo `action_item` giao cấp dưới. Kết quả tổng hợp theo `site_id` |

## 9. Phân ca, chấm công (R8)

```mermaid
erDiagram
    site ||--o{ roster : "có lịch trực"
    roster ||--o{ shift_assignment : "gồm"
    employee ||--o{ shift_assignment : "được xếp"
    shift_template ||--o{ shift_assignment : "theo ca"
    shift_assignment |o--o| shift_assignment : "thay cho"
    employee ||--o{ leave_request : "xin nghỉ"
    shift_assignment ||--o{ shift_swap_request : "xin đổi"
    employee ||--o{ shift_swap_request : "nhận đổi"
    employee ||--o{ attendance_record : "chấm công"
    site ||--o{ attendance_record : "tại"
    shift_assignment |o--o{ attendance_record : "theo ca"

    shift_template {
        uuid id PK
        string code UK
        string name
        time start_time
        time end_time
        int break_minutes
        bool is_overnight
    }
    roster {
        uuid id PK
        uuid site_id FK
        date period_start
        date period_end
        string status "draft/published"
        string solver_run_id "nullable"
        uuid published_by FK "nullable"
        timestamptz published_at "nullable"
    }
    shift_assignment {
        uuid id PK
        uuid roster_id FK
        uuid site_id FK
        uuid employee_id FK
        uuid shift_template_id FK
        date shift_date
        timestamptz planned_start
        timestamptz planned_end
        string source "auto/manual/replacement"
        string status "planned/confirmed/absent/replaced"
        uuid replaces_assignment_id FK "nullable"
    }
    leave_request {
        uuid id PK
        uuid employee_id FK
        date from_date
        date to_date
        string leave_type
        text reason
        string status "pending/approved/rejected"
        uuid decided_by FK "nullable"
        timestamptz decided_at "nullable"
    }
    shift_swap_request {
        uuid id PK
        uuid from_assignment_id FK
        uuid to_employee_id FK
        uuid to_assignment_id FK "nullable"
        string status "pending/accepted/approved/rejected"
        uuid approved_by FK "nullable"
    }
    attendance_record {
        uuid id PK
        uuid employee_id FK
        uuid site_id FK
        uuid shift_assignment_id FK "nullable"
        timestamptz check_in_at
        timestamptz check_out_at "nullable"
        string method "app/chi_huy/import"
        uuid check_in_photo_id FK "nullable"
        int regular_minutes
        int night_minutes
        int overtime_minutes
        int holiday_minutes
        string status "pending/approved/rejected"
        uuid approved_by FK "nullable"
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `shift_template` | Ca mẫu (vd 06–14, 14–22, 22–06, ca 12 tiếng) | `is_overnight` khi qua nửa đêm |
| `roster` | Lịch trực của 1 mục tiêu trong 1 kỳ; bản nháp do engine sinh, người duyệt publish | `solver_run_id` truy vết lần chạy OR-Tools |
| `shift_assignment` | Một người – một ca – một ngày | `replaces_assignment_id` khi thay người (cam kết 24 giờ). Không trùng giờ của cùng 1 nhân viên: exclusion constraint trên `tstzrange(planned_start, planned_end)` |
| `leave_request`, `shift_swap_request` | Đơn nghỉ, đổi ca từ app | Duyệt bởi chỉ huy/quản lý chi nhánh |
| `attendance_record` | **Chấm công** – đầu vào bắt buộc của R10 | Có thể có **không** cần `shift_assignment` (chấm công làm trước engine xếp ca). Phút công tách thường/đêm/thêm giờ/lễ khi duyệt. Chỉ bản `approved` được tính lương |

## 10. Tính lương theo giờ công (R10)

```mermaid
erDiagram
    employee |o--o{ pay_rate : "đơn giá riêng"
    pay_formula |o--o{ pay_component : "tính bằng"
    payroll_period ||--o{ payslip : "gồm"
    employee ||--o{ payslip : "nhận"
    payslip ||--o{ payslip_line : "gồm dòng"
    pay_component ||--o{ payslip_line : "loại khoản"
    payroll_period ||--o{ payroll_adjustment : "điều chỉnh"
    employee ||--o{ payroll_adjustment : "được điều chỉnh"
    pay_component ||--o{ payroll_adjustment : "loại khoản"
    attendance_record }o--o| payroll_period : "tính vào kỳ"

    pay_rate {
        uuid id PK
        uuid employee_id FK "nullable"
        string job_title "nullable, đơn giá mặc định theo chức danh"
        bigint hourly_rate_vnd
        date effective_from
        date effective_to "nullable"
    }
    pay_formula {
        uuid id PK
        string code
        int version
        string name
        text expression "biểu thức an toàn, không eval"
        jsonb variables
        date effective_from
        string status "draft/active/retired"
        uuid approved_by FK "nullable"
    }
    pay_component {
        uuid id PK
        string code UK
        string name
        string kind "earning/allowance/deduction"
        uuid formula_id FK "nullable"
    }
    payroll_period {
        uuid id PK
        string code UK "vd 2027-01"
        date start_date
        date end_date
        date cutoff_date
        string status "open/calculated/locked"
        uuid locked_by FK "nullable"
        timestamptz locked_at "nullable"
    }
    payroll_adjustment {
        uuid id PK
        uuid period_id FK
        uuid employee_id FK
        uuid component_id FK
        bigint amount_vnd
        text note
    }
    payslip {
        uuid id PK
        uuid period_id FK
        uuid employee_id FK
        int regular_minutes
        int night_minutes
        int overtime_minutes
        int holiday_minutes
        bigint gross_vnd
        bigint deduction_vnd
        bigint net_vnd
        jsonb rate_snapshot
        jsonb formula_snapshot
        timestamptz calculated_at
    }
    payslip_line {
        uuid id PK
        uuid payslip_id FK
        uuid component_id FK
        string description
        decimal quantity
        bigint unit_amount_vnd
        bigint amount_vnd
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `pay_rate` | **Đơn giá theo giờ theo mốc hiệu lực**, riêng từng người hoặc mặc định theo chức danh | Đúng 1 trong `employee_id`/`job_title` khác null. Không chồng lấn khoảng hiệu lực cho cùng đối tượng (exclusion constraint `daterange`). Ưu tiên: riêng người > chức danh |
| `pay_formula` | Công thức lương cấu hình được, có version | Đánh giá bằng thư viện biểu thức giới hạn (chỉ số học, biến khai báo trước) |
| `pay_component` | Khoản lương: lương giờ, phụ cấp, khấu trừ | BHXH/thuế chỉ là khoản do Công ty tự định nghĩa, không khai báo |
| `payroll_period` | Kỳ lương | `locked` → bất biến (NFR-11); trigger chặn sửa `payslip` của kỳ đã khóa |
| `payroll_adjustment` | Phụ cấp/khấu trừ nhập tay theo kỳ | |
| `payslip`, `payslip_line` | Phiếu lương và chi tiết | `UNIQUE(period_id, employee_id)`. Lưu **snapshot** đơn giá và công thức đã dùng để giải trình. Quan hệ `attendance_record` → kỳ xác định theo ngày `check_in_at` thuộc `[start_date, end_date]`, không cần FK cứng |

## 11. Hợp đồng (R9)

```mermaid
erDiagram
    customer ||--o{ service_contract : "ký"
    employee ||--o{ labor_contract : "ký"
    service_contract |o--o{ contract_document : "có tài liệu"
    labor_contract |o--o{ contract_document : "có tài liệu"
    contract_template |o--o{ contract_document : "sinh từ mẫu"
    file_object ||--o{ contract_document : "file"
    service_contract |o--o{ contract_reminder : "nhắc hạn"
    labor_contract |o--o{ contract_reminder : "nhắc hạn"
    app_user ||--o{ contract_reminder : "nhận nhắc"

    contract_template {
        uuid id PK
        string contract_type "service/labor"
        string name
        int version
        uuid docx_file_id FK
        jsonb placeholders
        string status "draft/legal_approved/retired"
        uuid approved_by FK "nullable"
        timestamptz approved_at "nullable"
    }
    service_contract {
        uuid id PK
        uuid customer_id FK
        string contract_no UK
        date signed_date
        date effective_from
        date effective_to "nullable"
        bigint value_vnd
        bool auto_renew
        int notice_days
        string status "draft/active/expired/terminated"
    }
    labor_contract {
        uuid id PK
        uuid employee_id FK
        string contract_no UK
        string labor_type "thu_viec/xac_dinh_thoi_han/khong_xac_dinh_thoi_han"
        date signed_date
        date effective_from
        date effective_to "nullable"
        string status "draft/active/expired/terminated"
    }
    contract_document {
        uuid id PK
        uuid service_contract_id FK "nullable"
        uuid labor_contract_id FK "nullable"
        string kind "main/annex"
        string annex_no "nullable"
        int version_no
        string source "upload_word/upload_scan/generated"
        uuid file_id FK
        text markdown_content "nullable, từ Word hoặc bản sinh"
        uuid template_id FK "nullable"
        jsonb filled_values "nullable"
        uuid reviewed_by FK "nullable"
    }
    contract_reminder {
        uuid id PK
        uuid service_contract_id FK "nullable"
        uuid labor_contract_id FK "nullable"
        date remind_on
        uuid recipient_user_id FK
        timestamptz sent_at "nullable"
        string status "scheduled/sent/dismissed"
    }
```

| Entity | Mô tả | Khóa, ràng buộc, ghi chú |
|---|---|---|
| `contract_template` | Mẫu hợp đồng `.docx` có placeholder | Chỉ mẫu `legal_approved` được dùng để soạn. AI chỉ điền `placeholders`, không sinh điều khoản |
| `service_contract` | Hợp đồng dịch vụ với KH | Căn cứ cho `project` |
| `labor_contract` | Hợp đồng lao động của nhân viên | Quyền xem chỉ nhân sự (NFR-1) |
| `contract_document` | File hợp đồng/phụ lục theo phiên bản | `CHECK`: đúng 1 trong `service_contract_id`/`labor_contract_id`. `upload_word` → chuyển `.docx` sang Markdown lưu `markdown_content`, giữ file gốc. `upload_scan` → chỉ lưu file (không OCR). `generated` → có `template_id`, `filled_values`, bắt buộc `reviewed_by` trước khi xuất |
| `contract_reminder` | Lịch nhắc hết hạn/gia hạn | Sinh từ `effective_to − notice_days`; gửi qua `email_outbox` |

## 12. Phân quyền và cách ly dữ liệu

| Vai trò (đề xuất) | Phạm vi | Được làm |
|---|---|---|
| Quản trị hệ thống | company | Cấu hình, user, phân quyền. Xem `audit_log` |
| Ban giám đốc | company | Xem toàn bộ, dashboard |
| Nhân sự | company/branch | Hồ sơ, giấy tờ, hợp đồng lao động, xuất lý lịch |
| Kế toán lương | company | Đơn giá, công thức, kỳ lương, phiếu lương |
| Quản lý chi nhánh | branch | KH, dự án, mục tiêu, lịch tuần tra, duyệt chấm công, action item của chi nhánh |
| Chỉ huy mục tiêu | site | Báo cáo tuần, xem tuần tra, duyệt đơn nghỉ/đổi ca, chấm công hộ |
| Bảo vệ | bản thân | App: học, làm bài, chụp tuần tra, chấm công, xin nghỉ/đổi ca, xem phiếu lương của mình |
| KH (không tài khoản) | `access_link` | Xem báo cáo ngày, trả lời khảo sát trong phạm vi link |

Kiểm tra phạm vi ở tầng service **và** bật PostgreSQL Row-Level Security cho các bảng chứa dữ liệu theo
chi nhánh/mục tiêu, để lỗi ở tầng ứng dụng không làm lộ dữ liệu chéo.

## 13. Lưu trữ dữ liệu cá nhân (đề xuất – cần pháp chế và khách xác nhận)

| Dữ liệu | Đề xuất thời hạn | Ghi chú |
|---|---|---|
| Hồ sơ nhân sự, hợp đồng lao động | Theo quy định về lưu trữ hồ sơ lao động | Pháp chế xác nhận thời hạn |
| Ảnh tuần tra | Ví dụ 12 tháng, sau đó xóa ảnh, giữ metadata + hash | **Giả định**, chờ khách quyết định (N2). Ảnh dính sự cố giữ lâu hơn |
| GPS lúc chụp (nếu bật) | Cùng thời hạn ảnh | Chỉ ghi lúc chụp, không theo dõi liên tục |
| Phiếu lương | Theo quy định kế toán | Pháp chế/kế toán xác nhận |
| `audit_log` | Ví dụ 2 năm | **Giả định** |
| `profile_export` | Như hồ sơ nhân sự | Truy vết dữ liệu đã chia sẻ cho bên thứ ba |

> Pháp chế cần xác nhận căn cứ xử lý dữ liệu cá nhân (đặc biệt việc gửi CCCD, kỷ luật cho KH) theo
> văn bản pháp luật về bảo vệ dữ liệu cá nhân hiện hành. Xem `requirements.md` NFR-2, NFR-3.

## 14. Kiểm tra sơ đồ

Ngày 2026-12-10: cả **11 khối Mermaid** trong file này đã được render thành SVG bằng
`@mermaid-js/mermaid-cli` 11.17.1 (Chrome headless), không có lỗi cú pháp. Lệnh đã chạy:

```bash
npx -p @mermaid-js/mermaid-cli mmdc -i docs/erd.md -o /tmp/erd-out/erd.md
```

Sửa sơ đồ xong cần chạy lại lệnh trên trước khi commit.
