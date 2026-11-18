# language: vi
# Feature ID: AUTH · Module: M0 (Platform Core) · Personas: Khoa, Trang, Vy
# Trace: REQ-M0-001..006, MP-101..108

@M0 @must
Tính năng: Xác thực bằng chữ ký ví và phiên an toàn

  Bối cảnh:
    Cho hệ thống có cửa sổ nonce hợp lệ 5 phút

  Tình huống: AUTH-01 Đăng nhập bằng SIWS
    Khi tôi yêu cầu một auth challenge cho ví "7xKX...abcd"
    Thì tôi nhận được một message chứa domain, nonce, thời điểm phát hành và hết hạn
    Khi tôi ký message đó bằng ví và gửi chữ ký lại
    Thì tôi nhận được access token 15 phút và refresh token 30 ngày
    Và phiên đăng nhập được gắn với ví của tôi

  Tình huống: AUTH-02 Nonce bị dùng lại
    Cho tôi đã dùng nonce "n-123" để đăng nhập thành công
    Khi một request khác gửi cùng nonce "n-123"
    Thì server trả 401 "nonce_already_used"
    Và không có phiên mới nào được tạo

  Tình huống: AUTH-03 Nonce hết hạn
    Cho một challenge được tạo cách đây 6 phút
    Khi tôi gửi chữ ký cho challenge đó
    Thì server trả 401 "challenge_expired"

  Tình huống: AUTH-04 Refresh token bị thu hồi khi dùng lại
    Cho một refresh token đã được dùng một lần
    Khi refresh token đó được dùng lại
    Thì toàn bộ phiên của ví đó bị thu hồi
    Và sự kiện "refresh_reuse_detected" được ghi vào audit log

  Tình huống: AUTH-05 Idempotency cho mutation tiền tệ
    Cho một yêu cầu claim với header "Idempotency-Key: k-1"
    Khi yêu cầu đó thành công
    Và tôi gửi lại yêu cầu tương tự với cùng key trong 24 giờ
    Thì server trả lại đúng response đầu tiên
    Và không có giao dịch on-chain thứ hai nào được tạo
    Nhưng khi tôi gửi cùng key với payload khác
    Thì server trả 422 "idempotency_key_payload_mismatch"

  Tình huống: AUTH-06 Audit log không thể sửa
    Cho một hành động takedown đã được moderator thực hiện
    Khi tôi cố xoá bản ghi audit đó
    Thì hệ thống từ chối ở tầng database (không có quyền DELETE)
    Và bản ghi có "hash_chain_prev" liên kết với bản ghi trước
    Và job kiểm tra hash chain chạy hàng ngày phải pass
