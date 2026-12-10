# Yêu cầu hệ thống – WebERP công ty dịch vụ bảo vệ

> **Trạng thái tài liệu:** bản nháp v0.2 – 2026-12-10. **Chưa được khách hàng xác nhận.**
> **Nguồn:** buổi trao đổi giữa dev và khách hàng (biên bản lưu riêng, **không** đưa vào repo) và các
> quyết định của dev ngày 2026-12-10. Trích dẫn ở đây là trích ngắn, đã lược bớt từ lặp lại.
> **Phiếu hỏi gửi khách:** [khach-hang/phieu-xac-nhan-yeu-cau.docx](khach-hang/phieu-xac-nhan-yeu-cau.docx).

## 0. Bối cảnh

Theo thông tin công ty tự công bố trên website (chưa kiểm chứng độc lập): khoảng 1.500 bảo vệ,
8 chi nhánh, hơn 1.000 khách hàng. Dịch vụ: bảo vệ VIP, nhà riêng, sự kiện, tòa nhà/căn hộ/trường
học, công ty/công trình, ngân hàng/siêu thị, tư vấn. Website nêu cam kết thay nhân viên trong
24 giờ và có trung tâm điều động khẩn cấp.

Mục tiêu khách hàng nêu: chuyển đổi số để cấp quản lý *"nắm được, kiểm soát được"* hoạt động ở
các mục tiêu, và chứng minh tính chuyên nghiệp với khách hàng thuê dịch vụ.

**Thuật ngữ**

| Thuật ngữ | Nghĩa trong tài liệu |
|---|---|
| Công ty | Công ty dịch vụ bảo vệ – khách hàng của dự án phần mềm này |
| Khách hàng (KH) | Bên thuê dịch vụ bảo vệ của Công ty |
| Dự án | Một đợt/hợp đồng dịch vụ với **một** KH, có ngày bắt đầu–kết thúc, gồm **một hoặc nhiều** mục tiêu (dev chốt 2026-12-10, chờ khách xác nhận – câu A3 trong phiếu hỏi) |
| Mục tiêu / site | Địa điểm Công ty bố trí bảo vệ |
| Điểm tuần tra | Vị trí trong mục tiêu bảo vệ phải đến kiểm tra (cổng, kho, bãi xe…) |
| Khung giờ tuần tra | Mốc thời gian bảo vệ phải có mặt tại điểm tuần tra (ví dụ 1 tiếng/lần ca đêm) |
| Chỉ huy mục tiêu | Người phụ trách đội bảo vệ tại một mục tiêu |
| Lý lịch nhân sự | Phiếu lý lịch trích ngang của một bảo vệ, xuất ra file để gửi KH |

## 1. Phân loại nguồn

| Ký hiệu | Ý nghĩa |
|---|---|
| **[KH]** | Khách hàng nêu trong buổi trao đổi |
| **[KH→ĐX]** | Khách hàng nêu, dev đề xuất điều chỉnh cách làm – **khách chưa xác nhận điều chỉnh** |
| **[ĐX]** | Đề xuất bổ sung từ phía dev, **khách chưa xác nhận** |
| **[NFR]** | Yêu cầu phi chức năng do dev đề xuất (bảo mật, pháp lý, vận hành), khách chưa xác nhận |

## 2. Yêu cầu chức năng

### R1 – Hồ sơ nhân sự đầy đủ · [KH]

- Lưu đầy đủ thông tin nhân sự, cập nhật suốt vòng đời từ lúc vào đến lúc nghỉ việc.
  Trích: *"mình cập nhật từ đầu vào đầu ra là ok rồi"*.
- Nhập liệu trực tiếp trên hệ thống: *"nhập trực tiếp vào là là sẽ được đúng không?"* – dev xác nhận được.
- Bao gồm (suy ra từ R2): thông tin cá nhân, bằng cấp/chứng chỉ, quá trình đào tạo, quá trình công tác
  tại các mục tiêu, khen thưởng, kỷ luật.

**Tiêu chí chấp nhận (dự kiến):** tạo, sửa, tra cứu, lọc hồ sơ; ghi ngày vào làm và ngày nghỉ việc;
nhập hàng loạt từ Excel (chờ câu B2); mọi thay đổi có audit log.

### R2 – Xuất "lý lịch nhân sự" gửi khách hàng · [KH]

Phiếu lý lịch trích ngang của từng bảo vệ, xuất ra file để gửi KH, gồm:

- thông tin cá nhân;
- bằng cấp đào tạo (*"sơ cấp, trung cấp, quản lý"*);
- các khóa đào tạo đã tham gia, kèm ngày (*"tham gia các khóa ngày nào, ngày nào"*);
- thâm niên;
- các mục tiêu đã từng làm, ở đâu (*"làm các mục tiêu nào ở đâu ở đâu"*);
- thành tích, khen thưởng;
- kỷ luật, vi phạm.

**Mục đích:** chứng minh tính chuyên nghiệp, để KH *"không phải hỏi vặn"*.

**Tiêu chí chấp nhận (dự kiến):** chọn 1 hoặc nhiều nhân viên → xuất file (PDF/DOCX – chờ câu B3);
dữ liệu đào tạo tự lấy từ R3; quá trình công tác tự lấy từ lịch sử điều động; mỗi lần xuất lưu lại
bản file đã sinh và ghi log (ai xuất, cho KH/dự án nào, lúc nào).

### R3 – Đào tạo trực tuyến trên app · [KH]

- Nhân viên mới tải app, đọc tài liệu theo lộ trình: *"về công ty, về văn hóa, về kỷ luật, về chuyên môn"*.
- Làm bài kiểm tra hoặc checklist ngay trên app; hệ thống chấm điểm và đánh giá.
- Nội dung và bộ câu hỏi do Công ty tự cung cấp và upload; hệ thống chỉ là công cụ:
  *"bên anh chỉ đạo, anh up lên, đẩy lên, làm cái hệ thống thôi"*.
- Kết quả đào tạo đổ vào hồ sơ nhân sự để dùng cho R2.
- Lý do KH nêu: hiện đào tạo *"chạy bằng cơm"*, truyền đạt từ trên xuống *"không được thông suốt"*.

**Tiêu chí chấp nhận (dự kiến):** admin tạo lộ trình → khóa học → bài học (PDF/ảnh/video/văn bản) → đề
kiểm tra (trắc nghiệm, checklist); nhân viên học và làm bài trên app; điểm, đạt/không đạt, ngày hoàn
thành hiện trong hồ sơ và trên phiếu R2.

### R4 – Tuần tra bằng ảnh chụp theo khung giờ · [KH→ĐX]

**Khách nêu:** đặt mã QR tại các điểm trong mục tiêu, quy định *"một tiếng, hai tiếng phải đến một lần"*,
nhất là ca đêm để *"tránh trường hợp ngủ"*; bảo vệ quét QR, tích an toàn/không an toàn theo checklist,
chụp 1–2 ảnh; Công ty biết được *"có đi hay không đi"*.

**Dev điều chỉnh (2026-12-10, chờ khách xác nhận – câu D1): bỏ mã QR**, thay bằng:

- Mỗi **dự án** → mỗi **mục tiêu** có danh sách **điểm tuần tra** và **khung giờ** tuần tra theo ngày.
- Mỗi điểm × khung giờ là một "ô" trên app: bảo vệ chụp 1–2 ảnh trực tiếp bằng camera trong app và
  tích checklist an toàn/không an toàn.
- **Chống ảnh trùng:** hệ thống tính hash ảnh và từ chối ảnh đã từng upload.
  - Hash chính xác (SHA-256) chỉ bắt được **file giống hệt**; cắt, nén lại hoặc chụp lại ảnh cũ sẽ ra
    hash khác. Vì vậy đề xuất thêm **perceptual hash** (pHash) để cảnh báo ảnh gần giống trong cùng
    điểm tuần tra, và **chỉ cho chụp từ camera trong app** (không chọn từ thư viện).
- **Log thời gian:** lưu giờ chụp trên thiết bị, giờ server nhận, khung giờ được gán, trạng thái
  đúng giờ / trễ / bỏ sót – để xuất báo cáo (R5) về sau.
- Điểm "không an toàn" tạo **sự cố** cần xử lý.

**Rủi ro đã nêu với dev:** không có QR thì bằng chứng "có mặt tại đúng điểm" chỉ dựa vào ảnh. Có thể
bổ sung GPS lúc chụp (chỉ ghi khi chụp, không theo dõi liên tục) nếu khách muốn – để ngỏ.

**Tiêu chí chấp nhận (dự kiến):** cấu hình điểm tuần tra, khung giờ, checklist theo mục tiêu; app hiển
thị các ô cần chụp trong ca; ảnh trùng hash bị từ chối, ảnh gần giống bị đánh dấu; dashboard thấy ô bị
trễ/bỏ sót theo ngày, dự án, mục tiêu.

### R5 – Báo cáo hoạt động hằng ngày tự động · [KH]

Dev gợi ý trong buổi trao đổi, khách đồng ý (*"đúng rồi đúng rồi đấy"*).

- Tự tổng hợp từ dữ liệu tuần tra (R4) thành báo cáo ngày, theo dự án và mục tiêu.
- KH được xem, để chứng minh nhân viên có làm việc kể cả khi có sự cố: *"khách hàng biết à nhân viên
  có hoạt động, có làm việc"*.

**Tiêu chí chấp nhận (dự kiến):** mỗi mục tiêu có 1 báo cáo/ngày (số ô đúng giờ/trễ/bỏ sót, sự cố, ảnh
tiêu biểu); KH nhận qua **email + link có token** (không có tài khoản), chỉ xem được dự án/mục tiêu của mình.

### R6 – Khảo sát chất lượng dịch vụ · [KH→ĐX]

**Khách nêu:** vào ngày cố định (*"mùng 1, mùng 5"*) tự động gửi email đánh giá chất lượng; KH đánh giá
đạt/không đạt và nêu vấn đề; kết quả theo từng mục tiêu, sinh danh sách việc giao xuống cấp dưới; tránh
cấp dưới *"ém, giấu"* phản hồi.

**Dev bổ sung (2026-12-10, chờ khách xác nhận – câu F1):** lịch gửi **cấu hình được**, gồm:

- gửi **khi dự án kết thúc**;
- gửi **định kỳ** (ví dụ mùng 1 hằng tháng) cho dự án đang chạy – giữ đúng ý khách.

**Tiêu chí chấp nhận (dự kiến):** email chứa link có token, có hạn; KH trả lời không cần tài khoản; câu
"không đạt" tạo hành động khắc phục có người phụ trách, hạn, trạng thái; quản lý xem tổng hợp theo dự án,
mục tiêu, chi nhánh.

### R7 – Báo cáo tuần của chỉ huy mục tiêu · [KH]

- Chỉ huy tại mỗi site gửi báo cáo tuần dạng form/checklist về Công ty.
- Có phần tồn đọng: *"có vấn đề gì cần tồn đọng vấn đề trong đấy để xử lý"*.

**Tiêu chí chấp nhận (dự kiến):** mẫu báo cáo tuần cấu hình được; chỉ huy nộp trên app; nhắc khi quá hạn;
mục tồn đọng được theo dõi tới khi đóng, có thể chuyển sang tuần sau.

### R8 – Phân ca tự động và chấm công · [ĐX]

> Khách **chưa** nêu. Dev đề xuất vì liên quan tới cam kết "thay nhân viên trong 24 giờ" trên website của
> Công ty, và vì R10 (tính lương) cần dữ liệu chấm công.

- Dữ liệu đầu vào: yêu cầu quân số theo ca của từng mục tiêu, ca mẫu, lịch trực.
- Ràng buộc: giờ làm và nghỉ theo luật lao động; khoảng cách từ nhà đến mục tiêu; chứng chỉ, kinh nghiệm.
- App cho bảo vệ: xem lịch, đăng ký nghỉ, xin đổi ca.
- Gợi ý người thay thế khi có người vắng.
- **Chấm công** (vào/ra ca trên app hoặc chỉ huy xác nhận – chờ câu H3), xuất timesheet.
- Engine xếp ca dùng thuật toán tối ưu (ví dụ OR-Tools), **không** dùng LLM.

> Ghi chú phụ thuộc: **chấm công** là đầu vào bắt buộc của R10, nên tách thành phần riêng và làm trước
> engine xếp ca tự động. Xem `plan.md`.

### R9 – Số hóa hợp đồng · [ĐX]

> Khách **chưa** nêu. Phạm vi gồm **hợp đồng dịch vụ với KH** và **hợp đồng lao động** của nhân viên
> (dev chốt 2026-12-10).

- Kho hợp đồng: metadata, phụ lục, giá trị, hiệu lực, gia hạn, cảnh báo hết hạn.
- **Hợp đồng cũ dạng Word:** upload `.docx`, hệ thống chuyển sang Markdown để xem, tìm kiếm; giữ file gốc.
- **Hợp đồng cũ dạng giấy/scan:** có chỗ upload bản scan (PDF/ảnh), lưu trên hệ thống kèm metadata
  nhập tay. **Không OCR** trong phạm vi hiện tại (có thể bổ sung sau).
- Soạn hợp đồng mới từ mẫu chuẩn: AI **chỉ điền** dữ liệu vào mẫu đã được pháp chế duyệt, không tự viết
  điều khoản; người dùng duyệt trước khi xuất.
- Hợp đồng lao động gắn với hồ sơ nhân sự (R1); quyền xem giới hạn cho bộ phận nhân sự.

### R10 – Tính lương theo giờ công · [ĐX]

> Khách **chưa** nêu. Dev bổ sung ngày 2026-12-10.

- **Đơn giá theo giờ của từng người theo từng mốc hiệu lực** (ví dụ từ 01/01 là X đ/giờ, từ 01/07 là Y đ/giờ);
  có thể có đơn giá mặc định theo chức danh.
- **Hoặc áp công thức** cấu hình được (ví dụ giờ thường × đơn giá + giờ đêm × đơn giá × hệ số + phụ cấp − khấu trừ).
  Công thức được tính bằng bộ đánh giá biểu thức an toàn (không `eval` mã tùy ý), có phiên bản và ngày hiệu lực.
- Đầu vào: giờ công từ chấm công (R8) đã được duyệt; phụ cấp/khấu trừ nhập tay hoặc theo công thức.
- Đầu ra: bảng lương theo kỳ, phiếu lương từng người, xuất Excel.
- **Phạm vi:** tính **lương gộp và các khoản cấu hình**. BHXH, thuế TNCN chỉ là một khoản trong công thức nếu
  Công ty tự định nghĩa; **không** làm nghiệp vụ khai báo BHXH/thuế.
- Kỳ lương đã chốt thì khóa, không sửa; điều chỉnh bằng bút toán điều chỉnh ở kỳ sau.

## 3. Yêu cầu phi chức năng · [NFR]

| Mã | Yêu cầu |
|---|---|
| NFR-1 Phân quyền | RBAC theo vai trò + phạm vi dữ liệu (toàn công ty / chi nhánh / mục tiêu). Bảo vệ chỉ thấy dữ liệu của mình. Bảng lương, hợp đồng lao động chỉ bộ phận nhân sự/kế toán được xem. |
| NFR-2 Dữ liệu cá nhân | **Quyết định của dev (2026-12-10):** lưu đầy đủ CCCD, địa chỉ, ảnh… trên hệ thống, **không che** khi hiển thị hay xuất, vì đây là dữ liệu phục vụ công việc và nhân viên đã chấp hành. Vẫn **giữ** phân quyền (NFR-1) và audit log (NFR-4). Việc đưa CCCD, kỷ luật lên phiếu gửi bên thứ ba (KH) **cần pháp chế xác nhận căn cứ** – xem câu B4, B5. |
| NFR-3 Tuân thủ pháp luật | Cần **pháp chế xác nhận** văn bản áp dụng. Dev chỉ liệt kê để tham khảo, **chưa xác minh hiệu lực hiện hành**: Luật Bảo vệ dữ liệu cá nhân 2025 và văn bản hướng dẫn; Nghị định 13/2023/NĐ-CP (có thể đã được thay thế); Bộ luật Lao động 2019 và văn bản hướng dẫn về giờ làm, làm thêm giờ (cho R8, R10); quy định về điều kiện kinh doanh dịch vụ bảo vệ và chứng chỉ nghiệp vụ bảo vệ (cho R2, R8). |
| NFR-4 Audit log | Ghi log mọi thao tác tạo/sửa/xóa, xuất lý lịch, xuất bảng lương, đăng nhập. Ứng dụng không sửa/xóa được log. |
| NFR-5 Cách ly dữ liệu KH | KH chỉ xem dữ liệu dự án/mục tiêu của mình. Link gửi KH có token ngẫu nhiên, gắn với phạm vi cụ thể, có hạn dùng, thu hồi được. |
| NFR-6 Offline | App bảo vệ chụp ảnh tuần tra khi mất mạng, xếp hàng chờ đồng bộ; giữ cả giờ thiết bị và giờ server. |
| NFR-7 Chống gian lận ảnh | SHA-256 chặn file trùng; pHash cảnh báo ảnh gần giống; chỉ chụp từ camera trong app; so giờ thiết bị với giờ server. |
| NFR-8 Quy mô | Thiết kế cho khoảng 1.500 bảo vệ, 8 chi nhánh, hơn 1.000 khách hàng (số công bố trên website, chưa xác minh). Ảnh tuần tra là khối dữ liệu lớn nhất – cần chính sách lưu trữ/nén/xóa theo thời hạn (chờ khách quyết định thời hạn). |
| NFR-9 Dữ liệu demo | Demo và môi trường dev/test chỉ dùng dữ liệu giả. |
| NFR-10 Lưu file | Ảnh và tài liệu lưu trong object storage, truy cập qua URL ký có hạn. |
| NFR-11 Toàn vẹn bảng lương | Kỳ lương đã chốt là bất biến; lưu snapshot đơn giá/công thức đã dùng để tính lại được và giải trình được. |

## 4. Ngoài phạm vi (đến khi có quyết định khác)

- Khai báo BHXH, quyết toán thuế TNCN, chi trả lương qua ngân hàng.
- Kế toán, công nợ, hóa đơn với KH.
- OCR hợp đồng scan.
- Theo dõi vị trí liên tục (live tracking) của bảo vệ.
- Cổng KH có tài khoản đăng nhập (dùng email + link có token).

## 5. Quyết định đã chốt phía dev (2026-12-10, khách chưa xác nhận)

| Chủ đề | Quyết định |
|---|---|
| Khoảng giá đã báo khách | "80 đến 120" hiểu là **triệu VND**, cho **toàn bộ module**. Khi đó R10 chưa có; sau khi thêm R10, phạm vi ngân sách cần trao đổi lại – xem `plan.md` |
| Dự án | Dự án ⊃ mục tiêu: 1 dự án = 1 KH, nhiều mục tiêu, có ngày bắt đầu–kết thúc |
| R4 | Bỏ QR; ảnh theo điểm tuần tra × khung giờ; hash chống trùng; log thời gian |
| R6 | Gửi khi kết thúc dự án + định kỳ, cấu hình được |
| R9 | Gồm cả HĐ dịch vụ và HĐ lao động; Word → Markdown; scan lưu file, không OCR |
| R10 | Thêm tính lương gộp theo giờ công, đơn giá theo mốc hoặc công thức; không khai báo BHXH/thuế |
| Dữ liệu nhạy cảm | Không che; vẫn phân quyền + audit log |
| Kênh cho KH | Chỉ email + link có token |
| Tech stack | Định hướng TypeScript toàn bộ (chi tiết ở `plan.md`, chưa chốt) |

## 6. Câu hỏi mở

### 6.1 Đã gửi khách (qua phiếu docx)

Danh sách đầy đủ 40 câu ở [phieu-xac-nhan-yeu-cau.docx](khach-hang/phieu-xac-nhan-yeu-cau.docx),
chia theo nhóm:

| Nhóm | Nội dung chính |
|---|---|
| A. Chung (A1–A8) | Ngày demo; thứ tự ưu tiên R1–R10; định nghĩa "dự án"; điện thoại cá nhân hay công ty, Android/iOS; vùng mất sóng; chi nhánh tự quản dữ liệu hay tập trung; đặt dữ liệu tại VN, tài khoản store, tên miền; đầu mối nghiệp vụ/nhân sự/pháp chế |
| B. Nhân sự (B1–B6) | Mẫu hồ sơ hiện dùng; số hồ sơ, nhập Excel; mẫu lý lịch, định dạng, logo/dấu; hiển thị CCCD/địa chỉ/kỷ luật trên phiếu; văn bản đồng ý của nhân viên; cách tính thâm niên |
| C. Đào tạo (C1–C3) | Dạng tài liệu; loại câu hỏi, điểm đạt, số lần làm lại; đào tạo định kỳ |
| D. Tuần tra (D1–D4) | Đồng ý thay QR bằng ảnh; số điểm/khung giờ; ngưỡng trễ; ai nhận cảnh báo "không an toàn", kênh nào |
| E. Báo cáo KH (E1–E2) | Tần suất, giờ gửi; số người nhận, xem lịch sử |
| F. Khảo sát (F1–F3) | Lịch gửi; mẫu câu hỏi; quy trình khắc phục |
| G. Báo cáo tuần (G1) | Mẫu, ngày nộp, người duyệt |
| H. Phân ca, chấm công (H1–H4) | Có muốn xếp ca; ca mẫu; cách chấm công; quy trình thay người 24 giờ |
| I. Hợp đồng (I1–I4) | Số HĐ cũ Word/scan; mẫu chuẩn; quyền xem; nhắc hạn |
| K. Lương (K1–K5) | Đơn giá theo người/chức danh/dự án; hệ số đêm/thêm giờ/lễ; phụ cấp, khấu trừ; kỳ lương; xác nhận phạm vi không khai BHXH/thuế |

### 6.2 Nội bộ – dev cần tự quyết hoặc trao đổi trực tiếp (không đưa vào phiếu)

| # | Câu hỏi |
|---|---|
| N1 | Ngân sách 80–120 triệu VND so với ước lượng khối lượng: chọn chia giai đoạn hay cắt phạm vi? Thông báo cho khách thế nào? (xem `plan.md` – Rủi ro ngân sách). Phiếu gửi khách **cố ý không** nhắc tới ngân sách. |
| N2 | Thời hạn lưu ảnh tuần tra (ảnh hưởng chi phí lưu trữ) – đề xuất cho khách một mức mặc định. |
| N3 | Ai chịu chi phí hạ tầng (server, storage, email, tài khoản store) – tách khỏi phí phát triển. |
| N4 | Hình thức bảo hành, bảo trì sau nghiệm thu. |
