# language: vi
# Feature ID: TRUST · Module: M8 + M9 · Personas: Hải, Vy, Linh
# Trace: REQ-M8-001..005, REQ-M9-001..005, MP-801..808

@M8 @must
Tính năng: Kiểm duyệt có bằng chứng và có thể giải trình

  Bối cảnh:
    Cho moderator "Hải" đang trực

  Tình huống: TRUST-01 Hàng đợi hợp nhất
    Khi tôi mở hàng đợi moderation
    Thì tôi thấy case từ 4 nguồn: game mới, version mới, review bị report, tranh chấp payout
    Và mỗi case có mức ưu tiên và SLA còn lại
    Và tôi lọc được theo loại, tuổi case, mức rủi ro

  Tình huống: TRUST-02 Quyết định kèm evidence pack
    Cho một case "rating_burst" với 200 đánh giá bị nghi
    Khi tôi mở case
    Thì tôi thấy evidence pack: phân bố trọng số, tuổi ví, ASN cluster, mẫu 10 đánh giá, biểu đồ thời gian
    Khi tôi quyết định "discount_batch"
    Thì quyết định được ghi với lý do bắt buộc (>= 20 ký tự)
    Và evidence pack được hash và lưu vĩnh viễn
    Và tôi có thể export PDF giải trình sau này

  Tình huống: TRUST-03 Takedown tức thời
    Cho một game chứa nội dung vi phạm bản quyền
    Khi tôi thực hiện takedown
    Thì game bị ẩn khỏi portal trong dưới 60 giây
    Và player đang chơi nhận thông báo lịch sự
    Và studio nhận email + lý do + kênh appeal
    Và audit log ghi actor, thời điểm, lý do, hash của bằng chứng

  Tình huống: TRUST-04 Audit log toàn vẹn
    Cho 10,000 bản ghi audit
    Khi job kiểm tra hash chain chạy
    Thì toàn bộ chain verify được
    Và nếu một bản ghi bị sửa ở DB, job fail và alert on-call

  Tình huống: TRUST-05 Khiếu nại số liệu VPH
    Cho studio "Linh Games" cho rằng 4,000 phút chơi của họ bị loại oan
    Khi họ mở dispute với danh sách session
    Thì hệ thống sinh báo cáo từng session: lý do loại, tín hiệu vi phạm
    Và SLA phản hồi là 5 ngày làm việc
    Và kết quả được công bố ẩn danh trong transparency report
    Và nếu studio đúng, phút chơi được phục hồi và payout điều chỉnh ở kỳ sau

  Tình huống: TRUST-06 Payout phải qua KYC theo ngưỡng
    Cho creator có payout kỳ này là 1,200 USDC
    Và ngưỡng KYC là 500 USDC
    Khi creator yêu cầu payout
    Thì hệ thống yêu cầu hoàn tất KYC trước
    Và payout bị giữ ở trạng thái "pending_kyc", không bị mất

  Tình huống: TRUST-07 Đối soát sổ cái kép
    Cho 1,000 giao dịch payout trong ngày
    Khi job đối soát chạy
    Thì tổng debit bằng tổng credit ở mọi tài khoản
    Và tổng off-chain khớp với tổng on-chain đã finalize
    Và nếu lệch, alert on-call và chặn payout mới cho tới khi xử lý

  Tình huống: TRUST-08 Không lưu private key
    Khi kiểm tra toàn bộ schema database và log
    Thì không có trường nào chứa private key hay seed phrase
    Và session key on-chain có TTL <= 1 giờ và scope hẹp
