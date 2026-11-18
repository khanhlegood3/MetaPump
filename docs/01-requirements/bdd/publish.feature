# language: vi
# Feature ID: PUBLISH · Module: M1 + M7 · Personas: Linh, Minh
# Trace: REQ-M1-001..008, REQ-M7-001..006, MP-201..211

@M1 @M7 @must
Tính năng: Studio publish phiên bản mới với kiểm tra tự động

  Bối cảnh:
    Cho studio "Linh Games" đã được verify (tier Silver)
    Và có game "Neon Drift"

  Tình huống: PUBLISH-01 Tạo version hợp lệ
    Khi tôi tạo version "1.5.0" với bundle hash "sha256:9f..." và kích thước 4.2 MB
    Thì version được tạo ở trạng thái "draft"
    Và semver hợp lệ so với "1.4.2" (tăng minor)
    Và changelog player-facing là bắt buộc (không rỗng)

  Tình huống: PUBLISH-02 SDK compliance check thất bại vì quá nặng
    Cho bundle có initial download 11.4 MB
    Khi tôi chạy SDK compliance check
    Thì kết quả trả "fail" với mã "ASSET_TOO_LARGE"
    Và hệ thống gợi ý: chia nhỏ theo level, lazy load
    Và nút "Submit for review" bị disabled kèm lý do hiển thị

  Tình huống: PUBLISH-03 SDK compliance check thất bại vì thiếu event
    Cho build không gọi "gameplayStart()" và "gameplayStop()"
    Khi tôi chạy SDK compliance check
    Thì kết quả trả "fail" với mã "SDK_EVENTS_MISSING"
    Và log cho biết chính xác hàm nào thiếu và ở file nào
    Và không được submit cho tới khi pass

  Tình huống: PUBLISH-04 External request bị chặn
    Cho build gọi tới "https://fonts.googleapis.com/css"
    Khi tôi chạy SDK compliance check
    Thì kết quả trả "fail" với mã "EXTERNAL_REQUEST_FORBIDDEN"
    Và danh sách domain vi phạm được liệt kê

  Tình huống: PUBLISH-05 Submit và publish
    Cho version "1.5.0" đã pass mọi check
    Khi tôi submit lên review và moderator approve
    Thì version chuyển "approved"
    Khi tôi publish với canary 5%
    Thì 5% traffic được route sang "1.5.0"
    Và dashboard hiển thị error rate + rating của canary tách biệt
    Và sau 48 giờ không có sự cố, tôi có thể tăng lên 100%
    Và version trước "1.4.2" vẫn ở trạng thái "live" cho phần còn lại (nếu tôi chọn)

  Tình huống: PUBLISH-06 Auto rollback khi canary lỗi
    Cho canary "1.5.0" chiếm 5% traffic
    Và error rate của canary vượt 3% trong 10 phút
    Thì hệ thống tự động rollback về "1.4.2" cho toàn bộ traffic
    Và tôi nhận được thông báo kèm số liệu trước/sau
    Và sự kiện được ghi vào audit log

  Tình huống: PUBLISH-07 A/B hai version
    Cho tôi tạo A/B test "1.4.2" (50%) so với "1.5.0" (50%)
    Khi đã có ít nhất 5000 session mỗi nhánh
    Thì dashboard hiển thị delta retention D1 kèm khoảng tin cậy 95%
    Và hiển thị "chưa đủ ý nghĩa thống kê" nếu |CI| vượt qua 0
    Và tôi không thể publish kết luận lên cộng đồng bằng một cú click

  Tình huống: PUBLISH-08 Không được publish version chưa approved
    Cho version "1.5.1" ở trạng thái "in_review"
    Khi tôi gọi publish
    Thì hệ thống trả 409 "invalid_state_transition"
    Và gợi ý trạng thái hợp lệ tiếp theo
