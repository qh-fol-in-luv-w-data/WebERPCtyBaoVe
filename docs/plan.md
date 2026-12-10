# Kế hoạch triển khai – WebERP công ty dịch vụ bảo vệ

> **Trạng thái:** bản nháp v0.1 – 2026-12-10. **Chờ dev duyệt**; chưa gửi khách.
> Mọi ước lượng man-day trong tài liệu là **giả định** của dev, chưa có dữ liệu thực tế để kiểm chứng.

**Mục tiêu:** chia R1–R10 thành các giai đoạn giao được và nghiệm thu được, bắt đầu bằng bản demo đã hứa với khách.

**Kiến trúc:** monorepo TypeScript gồm 1 backend API, 1 web app (quản trị và các trang KH mở bằng link
có token), 1 app di động cho bảo vệ. PostgreSQL là nguồn dữ liệu chính, file lưu ở object storage. Engine
xếp ca (R8) là service riêng.

**Tech stack:** xem mục 3 – **đề xuất, chưa chốt**.

**Spec:** [requirements.md](requirements.md) v0.2, [erd.md](erd.md) v0.1.

## Ràng buộc chung (áp dụng cho mọi giai đoạn)

- Demo và môi trường dev/test **chỉ dùng dữ liệu giả** (NFR-9).
- KH chỉ xem dữ liệu của dự án/mục tiêu của mình, qua link có token, có hạn dùng, thu hồi được (NFR-5).
- Luôn có phân quyền theo phạm vi và audit log (NFR-1, NFR-4), kể cả ở bản demo nếu demo dùng chung code nền.
- Dữ liệu cá nhân lưu đầy đủ, không che (quyết định dev). Việc chia sẻ cho KH chờ pháp chế xác nhận (NFR-2, NFR-3).
- Không đưa biên bản trao đổi với khách và dữ liệu thật vào repo.
- Engine xếp ca dùng thuật toán tối ưu, **không** dùng LLM. AI soạn hợp đồng **chỉ điền** vào mẫu đã duyệt.
- Mọi thay đổi đi qua: nhánh tính năng → merge request → review → CI xanh → staging → UAT → release
  (mục 6). Không deploy production khi chưa có người có thẩm quyền phía khách duyệt.

---

## 1. Rủi ro ngân sách – cần dev quyết định trước khi báo khách

| Hạng mục | Số liệu | Nguồn |
|---|---|---|
| Khoảng giá đã nói với khách | 80–120 triệu VND cho "full hết module" | Buổi trao đổi; đơn vị và phạm vi do dev xác nhận ngày 2026-12-10 |
| Ước lượng sơ bộ trước đây (phiên khác) | Phân ca + CSDL nhân sự: 180–265 man-day; hợp đồng + kho lưu: 95–140 man-day | Ước lượng trước; giả định phạm vi của ước lượng đó chưa được ghi lại (lúc đó R9 còn OCR) – cần dev đối chiếu |
| Ước lượng trong plan này | **192–291 man-day** cho Giai đoạn 0–5 (mục 2) | Ước lượng từng phần của dev, **giả định** |
| Đơn giá ngầm định nếu giữ 80–120 triệu | 80.000.000 ÷ 291 ≈ **275.000 đ/man-day**; 120.000.000 ÷ 192 = **625.000 đ/man-day** | Phép chia, chưa tính chi phí hạ tầng |

**Nhận định:** với phạm vi R1–R10, khoảng giá đã nói chỉ tương ứng mức **275.000–625.000 đ/man-day**,
chưa tính hạ tầng, tài khoản App Store/Google Play, email, lưu trữ ảnh và bảo hành. Ở buổi trao đổi, dev đã
nói *"có thể xê dịch"* và cần *"ước tính được cái công việc đã"* trước khi báo chính xác. Vì vậy vẫn còn dư
địa để trao đổi lại với khách. Ngoài ra, R10 (lương) được thêm sau buổi trao đổi, khách chưa nghe tới.

**Phương án để dev chọn** (người quyết định: dev, sau đó thống nhất với khách):

| Phương án | Nội dung | Ưu | Nhược |
|---|---|---|---|
| **A – Chia giai đoạn, báo giá từng giai đoạn** (đề xuất) | Khoảng 80–120 triệu dùng cho Giai đoạn 0 + 1 (MVP: nhân sự, lý lịch, tuần tra, báo cáo ngày) và có thể Giai đoạn 2. Các giai đoạn sau báo giá riêng, sau khi khách dùng thử MVP | Khớp lời đã nói ("theo từng mục"), khách thấy giá trị sớm, giảm rủi ro cho cả hai bên | Cần trình bày lại với khách: "full module" trong khoảng giá cũ không đủ |
| B – Giữ giá, cắt phạm vi | Chỉ làm R1–R7, bỏ R8, R9, R10 (các mục khách chưa yêu cầu) | Giữ đúng con số đã nói | R1–R7 ước khoảng 108–162 man-day (Giai đoạn 0–2) → đơn giá ngầm định 80–120 triệu ÷ 108–162 ≈ 494.000–1.111.000 đ/man-day; dev tự đánh giá có chấp nhận được không. Khách vẫn có thể muốn lương/phân ca sau này |
| C – Báo giá lại toàn bộ | Gửi khách bảng man-day đầy đủ R1–R10 | Minh bạch | Lệch nhiều so với khoảng đã nói, dễ mất khách |

---

## 2. Các giai đoạn

Giả định chung cho ước lượng: **1 dev full-stack**, đã quen stack, man-day = 8 giờ, đã gồm test và sửa
lỗi trong giai đoạn. **Không** gồm thời gian chờ khách trả lời, thiết kế UI chuyên nghiệp và nhập liệu thật.

### Giai đoạn 0 – Demo (khi khách đi công tác về)

**Mục tiêu:** cho khách thấy 3 luồng gây ấn tượng nhất, chạy thật trên điện thoại và web, dữ liệu giả.

**Phạm vi:**

| Luồng | Nội dung demo | Man-day (giả định) |
|---|---|---|
| Nền tảng tối thiểu | Monorepo, đăng nhập, 3 vai trò (admin, chỉ huy, bảo vệ), seed dữ liệu giả (tên Việt, CCCD giả, 1 chi nhánh, 3 KH, 5 mục tiêu, 30 bảo vệ) | 3–4 |
| Lý lịch nhân sự | Danh sách + chi tiết hồ sơ (cá nhân, bằng cấp, khóa đào tạo kèm ngày, thâm niên, mục tiêu đã làm, khen thưởng/kỷ luật) → **xuất PDF** lý lịch trích ngang | 4–6 |
| Tuần tra bằng ảnh | App: danh sách ô (điểm × khung giờ) trong ngày → chụp ảnh bằng camera → checklist → gửi. Server: **SHA-256 chặn ảnh trùng**, ghi giờ thiết bị/giờ server, đánh trạng thái đúng giờ/trễ/bỏ sót. Web: xem lưới ô theo mục tiêu | 5–7 |
| Báo cáo ngày | Trang báo cáo ngày theo mục tiêu (thống kê + ảnh), mở bằng **link có token** như KH sẽ nhận | 2–3 |
| Triển khai demo | Deploy staging, cài app qua Expo Go/bản build nội bộ, kịch bản demo | 1–2 |
| **Tổng** | | **15–22** |

**Ngoài phạm vi demo:** pHash, offline, import Excel, email thật, đào tạo, khảo sát, lương, hợp đồng.

**Tiêu chí nghiệm thu demo:**
1. Trên điện thoại, đăng nhập tài khoản bảo vệ, chụp ảnh cho 1 ô tuần tra, ô chuyển sang "đúng giờ" trên web trong ≤ 10 giây (mạng ổn định).
2. Gửi lại đúng file ảnh đó cho ô khác → bị từ chối với thông báo "ảnh đã được sử dụng".
3. Ô quá hạn không có ảnh hiện "bỏ sót" sau khi job chạy.
4. Xuất PDF lý lịch của 1 bảo vệ có đủ 7 nhóm thông tin R2.
5. Mở link báo cáo ngày của mục tiêu A **không** thấy dữ liệu mục tiêu B; link hết hạn/thu hồi trả 404/410.
6. Toàn bộ dữ liệu là dữ liệu giả (có script seed để tái tạo).

**Quyết định cần chốt:** code demo là **nền của MVP** (đề xuất – dùng đúng kiến trúc, chỉ cắt tính năng)
hay **làm nhanh rồi bỏ**. Đề xuất làm nền để không tốn công hai lần.

**Rủi ro:** chưa biết ngày khách về (câu A1); khách đồng ý bỏ QR chưa (D1) – demo vẫn làm theo ảnh như dev
đã chốt, nhưng cần nói rõ đây là đề xuất; mẫu lý lịch chưa có (B3) → dùng mẫu tự thiết kế.

**Dependency:** dev duyệt plan và chốt stack; tài khoản hosting staging; tài khoản Apple Developer nếu
demo trên iPhone bằng bản build (Expo Go thì không cần).

### Giai đoạn 1 – MVP: nhân sự, tuần tra, báo cáo ngày (R1, R2, R4, R5)

**Phạm vi:**

| Hạng mục | Nội dung | Man-day (giả định) |
|---|---|---|
| Nền tảng | RBAC theo phạm vi + PostgreSQL RLS, audit log, file storage + URL ký, email outbox, job scheduler, CI/CD, môi trường staging/production, backup | 10–15 |
| Danh mục | Chi nhánh, KH, người liên hệ, dự án, mục tiêu, `project_site` | 4–6 |
| R1 Hồ sơ nhân sự | CRUD đầy đủ, giấy tờ, bằng cấp, quá trình công tác, khen thưởng/kỷ luật, **import Excel**, tìm kiếm/lọc | 8–12 |
| R2 Lý lịch | Mẫu theo khách (B3), PDF/DOCX, chọn nhiều người, snapshot + log xuất | 4–6 |
| R4 Tuần tra | Cấu hình điểm/khung giờ/checklist, sinh ô hằng ngày, **offline queue** trên app, **pHash** cảnh báo ảnh gần giống, sự cố, cảnh báo "không an toàn" (kênh theo D4), dashboard theo dự án/mục tiêu | 15–22 |
| R5 Báo cáo ngày | Sinh tự động, PDF, gửi email người liên hệ, link token | 5–8 |
| App bảo vệ | Đăng nhập, phát hành nội bộ TestFlight / Google Play internal testing, cập nhật OTA | 5–8 |
| Kiểm thử, UAT, go-live | Test E2E các luồng chính, UAT với 1 chi nhánh thí điểm, sửa lỗi, hướng dẫn sử dụng | 8–12 |
| **Tổng** | | **59–89** |

**Tiêu chí nghiệm thu:**
1. Nhập/import hồ sơ cho chi nhánh thí điểm; xuất lý lịch đúng mẫu khách duyệt.
2. Thí điểm tuần tra tại ít nhất 1 dự án trong 2 tuần: tỷ lệ ô có trạng thái đúng (đối chiếu chỉ huy) ≥ 95%.
3. Ảnh trùng SHA-256 bị chặn 100% trong bộ test; ảnh gần giống (crop/nén) được gắn cờ trong bộ test ảnh mẫu.
4. App hoạt động khi tắt mạng: chụp, lưu hàng đợi, tự đồng bộ khi có mạng, giữ đúng giờ chụp.
5. KH nhận email báo cáo ngày đúng giờ cấu hình; link chỉ hiện mục tiêu của KH đó (test cách ly tự động).
6. Mọi thao tác sửa hồ sơ, xuất lý lịch có trong audit log.
7. Kiểm thử bảo mật cơ bản (OWASP Top 10 cho API, kiểm tra phân quyền chéo chi nhánh/mục tiêu) không còn lỗi mức cao.

**Rủi ro:** offline sync trên điện thoại cấu hình thấp; bảo vệ ngại dùng app (cần đào tạo, UI tối giản);
chi phí lưu ảnh tăng nhanh (công thức: ảnh/ngày = Σ điểm × số khung giờ × số ảnh; ví dụ **giả định**
300 mục tiêu × 4 điểm × 8 khung × 1 ảnh × 300 KB ≈ 2,9 GB/ngày) → cần chính sách nén/xóa (N2).

**Dependency:** câu trả lời nhóm A, B, D, E; mẫu lý lịch; quyết định hạ tầng (A7); pháp chế xác nhận B4–B5
trước khi gửi lý lịch thật cho KH; tài khoản store của Công ty.

### Giai đoạn 2 – Đào tạo, khảo sát, báo cáo tuần (R3, R6, R7)

| Hạng mục | Nội dung | Man-day (giả định) |
|---|---|---|
| R3 Đào tạo | Lộ trình, khóa, bài học (PDF/video/ảnh), đề kiểm tra/checklist, chấm điểm, giao bài cho nhân viên mới, kết quả vào hồ sơ và phiếu R2 | 15–22 |
| R6 Khảo sát | Mẫu, lịch gửi (định kỳ + kết thúc dự án), email + link, tổng hợp theo mục tiêu, tạo việc khắc phục | 8–12 |
| R7 + việc cần xử lý | Mẫu báo cáo tuần, nộp trên app, nhắc quá hạn, `action_item` dùng chung (tồn đọng, khắc phục, sự cố) | 6–9 |
| Kiểm thử, UAT | | 5–8 |
| **Tổng** | | **34–51** |

**Tiêu chí nghiệm thu:** nhân viên mới hoàn thành lộ trình trên app, điểm hiện trong hồ sơ và phiếu lý lịch;
khảo sát gửi đúng lịch, câu "không đạt" sinh việc có người nhận và hạn; báo cáo tuần quá hạn có nhắc;
quản lý xem được danh sách việc mở theo chi nhánh/mục tiêu.

**Rủi ro:** khách chưa có nội dung đào tạo và bộ câu hỏi (hệ thống chỉ là công cụ) → giai đoạn xong nhưng
không có gì để dùng; video nặng → cần giới hạn dung lượng/nén.

**Dependency:** Giai đoạn 1 (hồ sơ, dự án, email, link token); nội dung đào tạo, mẫu khảo sát, mẫu báo cáo tuần
từ khách (C, F, G).

### Giai đoạn 3 – Chấm công và tính lương (phần chấm công của R8, R10)

| Hạng mục | Nội dung | Man-day (giả định) |
|---|---|---|
| Chấm công | Vào/ra ca trên app (có ảnh) hoặc chỉ huy chấm hộ, tách phút thường/đêm/thêm giờ/lễ, duyệt, khóa công | 8–12 |
| Lương | Đơn giá theo mốc hiệu lực (người/chức danh), công thức có version (bộ đánh giá biểu thức an toàn), phụ cấp/khấu trừ, kỳ lương, khóa kỳ, phiếu lương trên app, xuất Excel | 15–22 |
| Chạy song song, đối chiếu | Tính song song với cách tính hiện tại của Công ty 1–2 kỳ, sửa chênh lệch | 5–8 |
| **Tổng** | | **28–42** |

**Tiêu chí nghiệm thu:** với bộ dữ liệu test do kế toán khách cung cấp, kết quả lệch **0 đồng** so với bảng
tính của khách; kỳ đã khóa không sửa được (test tự động); đổi đơn giá giữa kỳ áp đúng theo ngày hiệu lực.

**Rủi ro:** **trách nhiệm sai lương** – phải có điều khoản nghiệm thu rõ (khách đối chiếu và duyệt); luật lao
động về giờ đêm/thêm giờ/lễ phải được kế toán/pháp chế khách xác nhận hệ số; chấm công bằng app phụ thuộc
điện thoại của bảo vệ (A4).

**Dependency:** Giai đoạn 1 (hồ sơ, mục tiêu, app); công thức và dữ liệu lương mẫu (K1–K5, H3).

### Giai đoạn 4 – Phân ca tự động (phần còn lại của R8)

| Hạng mục | Nội dung | Man-day (giả định) |
|---|---|---|
| Dữ liệu xếp ca | Ca mẫu, yêu cầu quân số, đơn nghỉ, đổi ca trên app, duyệt | 8–12 |
| Engine | Service OR-Tools CP-SAT: ràng buộc giờ làm/nghỉ, chứng chỉ, khoảng cách nhà–mục tiêu, công bằng; chạy theo kỳ, kết quả là bản nháp cho người duyệt | 15–25 |
| Thay người | Gợi ý người thay thế khi vắng (xếp hạng theo khoảng cách, chứng chỉ, giờ đã làm), theo dõi cam kết 24 giờ | 6–10 |
| Kiểm thử, thí điểm | Thí điểm 1 chi nhánh, so sánh với lịch xếp tay | 6–8 |
| **Tổng** | | **35–55** |

**Tiêu chí nghiệm thu:** với dữ liệu thí điểm, lịch sinh ra không vi phạm ràng buộc cứng nào (kiểm bằng bộ
kiểm tra độc lập); đủ quân số ≥ 98% ca khi nguồn lực đủ; thời gian giải ≤ 5 phút/chi nhánh/tháng (giả định).

**Rủi ro:** ràng buộc thực tế phức tạp hơn mô tả (khách chưa xác nhận muốn R8 – câu H1); OR-Tools không có
binding Node chính thức → cần service Python riêng (ngoại lệ với "TypeScript toàn bộ"); địa chỉ nhà cần
geocoding (chi phí API, độ chính xác địa chỉ VN).

**Dependency:** Giai đoạn 3 (chấm công); khách đồng ý R8; dữ liệu ca mẫu và quy tắc (H2, H4).

### Giai đoạn 5 – Hợp đồng (R9)

| Hạng mục | Nội dung | Man-day (giả định) |
|---|---|---|
| Kho hợp đồng | HĐ dịch vụ + HĐ lao động, phụ lục, metadata, phân quyền, nhắc hạn | 6–9 |
| Upload Word / scan | `.docx` → Markdown (mammoth + turndown) để xem/tìm kiếm, giữ file gốc; upload scan PDF/ảnh, nhập metadata tay | 4–6 |
| Soạn từ mẫu | Mẫu `.docx` có placeholder (docxtemplater), AI trích giá trị điền placeholder, người dùng duyệt trước khi xuất | 8–12 |
| Kiểm thử, UAT | | 3–5 |
| **Tổng** | | **21–32** |

Ước lượng thấp hơn nhiều so với con số 95–140 man-day trước đây vì đã **bỏ OCR** và chỉ chuyển Word → Markdown.

**Tiêu chí nghiệm thu:** upload 20 file Word mẫu của khách, Markdown hiển thị đủ nội dung chữ và bảng (định dạng
phức tạp có thể mất – ghi rõ); nhắc hạn gửi đúng ngày; HĐ sinh từ mẫu chỉ khác mẫu ở các placeholder (so
sánh tự động); HĐ lao động không xem được bằng tài khoản ngoài bộ phận nhân sự.

**Rủi ro:** gửi nội dung hợp đồng ra dịch vụ AI bên ngoài là **chuyển dữ liệu cho bên thứ ba** → cần khách và
pháp chế duyệt nhà cung cấp, hoặc tắt tính năng AI và điền form thủ công; chưa có mẫu đã duyệt (I2).

**Dependency:** Giai đoạn 1; mẫu hợp đồng đã duyệt; quyết định về nhà cung cấp AI.

### Tổng hợp

| Giai đoạn | Yêu cầu | Man-day (giả định) | Ghi chú |
|---|---|---|---|
| 0 – Demo | R2, R4, R5 (rút gọn) | 15–22 | Đã hứa với khách |
| 1 – MVP | R1, R2, R4, R5 | 59–89 | |
| 2 | R3, R6, R7 | 34–51 | |
| 3 | R8 (chấm công), R10 | 28–42 | R10 khách chưa biết |
| 4 | R8 (phân ca tự động) | 35–55 | Khách chưa yêu cầu |
| 5 | R9 | 21–32 | Khách chưa yêu cầu |
| **Tổng** | | **192–291** | Chưa gồm bảo hành, vận hành |

Có thể đổi thứ tự Giai đoạn 2–5 theo ưu tiên khách trả lời ở câu A2. Ràng buộc cứng duy nhất là Giai đoạn 3
phải đi trước Giai đoạn 4.

---

## 3. Tech stack đề xuất (TypeScript) – **chờ dev duyệt**

| Thành phần | Đề xuất | Lý do | Phương án khác |
|---|---|---|---|
| Repo | pnpm workspace + Turborepo; `apps/api`, `apps/web`, `apps/mobile`, `packages/shared` (kiểu dữ liệu, schema zod) | Chia sẻ kiểu giữa web/app/API | Nx |
| Backend | **NestJS** + REST (OpenAPI) | Cấu trúc module rõ, guard phân quyền, phổ biến | Fastify thuần, tRPC |
| ORM / migration | **Drizzle ORM** + migration SQL | Cần partial unique index, exclusion constraint, RLS – viết SQL thuần dễ hơn | Prisma (khó với RLS, exclusion constraint) |
| CSDL | **PostgreSQL 16** (managed, có backup tự động) | Ràng buộc mạnh, RLS, jsonb, range types | |
| Job nền | **pg-boss** (hàng đợi trên PostgreSQL) | Bớt một thành phần hạ tầng (không cần Redis) | BullMQ + Redis |
| Web (quản trị + trang KH qua link) | **Next.js** (App Router) + shadcn/ui + TanStack Table | Một web app cho cả quản trị và trang báo cáo/khảo sát public | React + Vite (SPA) |
| App bảo vệ | **React Native + Expo** (expo-camera, expo-sqlite cho hàng đợi offline, EAS Build, cập nhật OTA) | Cùng ngôn ngữ, ra cả Android/iOS | Flutter |
| Lưu file | Object storage chuẩn S3 (AWS S3, Cloudflare R2 hoặc nhà cung cấp trong nước nếu cần đặt dữ liệu tại VN – câu A7) | URL ký có hạn | MinIO tự host |
| Xử lý ảnh | sharp (nén, bỏ EXIF thừa) + thư viện perceptual hash | SHA-256 + pHash cho R4 | |
| Xuất PDF/DOCX | docxtemplater (mẫu Word do khách sửa được) + Gotenberg (DOCX → PDF) | Khách tự chỉnh mẫu lý lịch, hợp đồng bằng Word | HTML + Playwright → PDF |
| Word → Markdown | mammoth + turndown | R9 | pandoc (cần binary) |
| Công thức lương | Thư viện đánh giá biểu thức có giới hạn (vd mathjs với scope giới hạn); rà CVE khi chọn | Không chạy mã tùy ý | Tự viết parser nhỏ |
| Engine xếp ca | **Python + OR-Tools CP-SAT**, service nội bộ gọi qua HTTP/hàng đợi | OR-Tools không có binding Node chính thức | Thư viện JS (kém mạnh hơn) |
| Email | SMTP qua nhà cung cấp email giao dịch | Báo cáo ngày, khảo sát, nhắc hạn | |
| Xác thực | JWT access + refresh token, mật khẩu băm argon2 | | |
| Giám sát | Sentry (lỗi), uptime check, log tập trung | | |
| Hạ tầng MVP | Docker Compose trên 1 VPS/cloud VM + PostgreSQL managed; staging tách riêng | Chi phí thấp cho quy mô hiện tại | Kubernetes (thừa ở giai đoạn này) |
| CI/CD | GitLab CI hoặc GitHub Actions, theo nơi đặt repo | lint, typecheck, test, build, deploy staging | |

**Cần dev quyết:** (1) chấp nhận service Python riêng cho engine xếp ca; (2) Drizzle hay Prisma; (3) nhà cung
cấp hạ tầng (phụ thuộc câu A7).

---

## 4. Rủi ro tổng thể

| # | Rủi ro | Mức | Giảm thiểu | Người chịu trách nhiệm |
|---|---|---|---|---|
| 1 | Ngân sách lệch xa khối lượng (mục 1) | Cao | Chọn phương án A/B/C trước khi gửi khách bất kỳ con số nào mới | Dev |
| 2 | Một người làm (bus factor = 1) | Cao | Tài liệu, test tự động, repo do khách sở hữu hoặc được bàn giao | Dev |
| 3 | Khách chưa xác nhận đổi QR → ảnh | Trung bình | Demo làm rõ cơ chế chống trùng; giữ khả năng thêm GPS | Dev + khách |
| 4 | Pháp lý dữ liệu cá nhân (CCCD, kỷ luật gửi KH; GPS; ảnh) | Cao | Pháp chế khách xác nhận trước go-live Giai đoạn 1 | Khách (pháp chế) |
| 5 | Sai lương gây tranh chấp | Cao | Chạy song song, khách đối chiếu và ký nghiệm thu từng kỳ thử | Khách (kế toán) + dev |
| 6 | Phạm vi phình (feedback sau demo) | Trung bình | Mọi yêu cầu mới ghi vào `requirements.md`, ước lượng, khách duyệt trước khi làm | Dev |
| 7 | App store duyệt chậm / từ chối | Thấp–TB | Phát hành nội bộ trước (TestFlight, Play internal), dự phòng 1–2 tuần | Dev |
| 8 | Chi phí lưu ảnh | Trung bình | Nén ảnh, thời hạn lưu (N2), tách chi phí hạ tầng khỏi phí phát triển | Dev + khách |
| 9 | Khách chậm cung cấp nội dung (mẫu, câu hỏi, công thức) | Trung bình | Phiếu hỏi đã gửi; ghi phụ thuộc vào tiến độ từng giai đoạn | Khách |
| 10 | Chia sẻ dữ liệu cho dịch vụ AI bên ngoài (R9) | Trung bình | Khách duyệt nhà cung cấp, hoặc tắt AI | Khách |

---

## 5. Phụ thuộc bên ngoài (từ phía khách)

| Cần có | Cho giai đoạn | Câu hỏi liên quan |
|---|---|---|
| Ngày demo | 0 | A1 |
| Xác nhận đổi QR sang ảnh | 0–1 | D1 |
| Mẫu hồ sơ, mẫu lý lịch, danh sách nhân sự (đã làm sạch) | 1 | B1–B3 |
| Pháp chế xác nhận dữ liệu cá nhân | 1 (trước go-live) | B4, B5, A8 |
| Hạ tầng, tài khoản store, tên miền | 1 | A7 |
| Nội dung đào tạo, mẫu khảo sát, mẫu báo cáo tuần | 2 | C, F, G |
| Công thức lương, dữ liệu đối chiếu | 3 | K1–K5 |
| Quy tắc xếp ca, đồng ý làm R8 | 4 | H1–H4 |
| Mẫu hợp đồng đã duyệt, nhà cung cấp AI | 5 | I1–I4 |

---

## 6. Quy trình phát triển và phát hành

- **Nhánh:** `main` được bảo vệ; mỗi tính năng một nhánh `feat/...`; merge qua MR/PR có review (ít nhất tự
  review theo checklist + review bằng công cụ nếu làm một mình) và CI xanh.
- **CI:** lint, typecheck, unit test, test tích hợp với PostgreSQL thật (container), test cách ly dữ liệu
  KH/chi nhánh, build app.
- **Môi trường:** `local` → `staging` (dữ liệu giả, khách dùng thử) → `production` (chỉ deploy khi khách duyệt UAT).
- **Nghiệm thu:** mỗi giai đoạn có biên bản UAT theo tiêu chí ở mục 2; ghi commit SHA, pipeline ID của bản phát hành.
- **Dữ liệu thật:** chỉ nhập vào production sau khi pháp chế xác nhận (rủi ro #4).

---

## 7. Bước tiếp theo

1. Dev duyệt plan này, chọn phương án ngân sách (mục 1) và chốt tech stack (mục 3).
2. Gửi khách [phiếu xác nhận yêu cầu](khach-hang/phieu-xac-nhan-yeu-cau.docx).
3. Viết kế hoạch task chi tiết theo TDD cho **Giai đoạn 0** tại
   `docs/superpowers/plans/2026-12-10-giai-doan-0-demo.md` (cấu trúc file, test, từng bước) – **chỉ sau khi bước 1 xong**.
4. Bắt đầu code Giai đoạn 0.
