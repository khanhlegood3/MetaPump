# language: vi
# Feature ID: PLAY · Module: M3 (Play Runtime & Telemetry) · Personas: Trang, Khoa
# Trace: REQ-M0-002, REQ-M3-001..007, MP-101, MP-301..309

@M3 @must
Tính năng: Chơi game trong runtime an toàn và đo lường trung thực
  Là một người chơi, tôi muốn chơi được ngay và được ghi nhận đúng thời gian thật,
  để phần thưởng và đánh giá của tôi phản ánh đúng công sức.

  Bối cảnh:
    Cho một game "Neon Drift" đang có version live "1.4.2"
    Và một người chơi khách chưa đăng nhập

  # ---------- happy path ----------
  Tình huống: PLAY-01 Người chơi khách chơi được không cần đăng ký
    Khi tôi mở trang game "Neon Drift"
    Và tôi bấm "Chơi ngay"
    Thì game được tải trong iframe với sandbox "allow-scripts allow-pointer-lock"
    Và không có cửa sổ đăng ký nào xuất hiện
    Và một play session mới ở trạng thái "active" được tạo
    Và tôi nhận được một "session key" hết hạn sau 2 giờ để ký telemetry

  Tình huống: PLAY-02 Nâng cấp lên ví giữ nguyên tiến trình
    Cho tôi đã chơi 12 phút với tư cách khách trên "Neon Drift" "1.4.2"
    Khi tôi kết nối ví và hoàn tất chữ ký SIWS
    Thì play session hiện tại được gắn vào địa chỉ ví của tôi
    Và tổng thời gian chơi verified của tôi không bị reset
    Và điểm quest đã tích luỹ được giữ nguyên

  Tình huống: PLAY-03 Runtime phải tải nhanh
    Khi tôi mở trang game trên mạng 4G mô phỏng 4 Mbps
    Thì thời gian từ bấm "Chơi ngay" tới gameplay đầu tiên nhỏ hơn 3 giây ở p95
    Và nếu bundle lớn hơn 8 MB thì studio đã bị chặn ở bước SDK compliance check

  Tình huống: PLAY-04 SDK tương thích Poki
    Cho một build gọi "PokiSDK.gameLoadingFinished()", "gameplayStart()", "gameplayStop()"
    Khi build được kiểm tra SDK compliance
    Thì check "poki-compat" trả về "pass" mà không cần sửa code
    Và file SDK nặng không quá 12 KB gzip

  # ---------- đo lường ----------
  Tình huống: PLAY-05 Telemetry batch có chữ ký và idempotent
    Cho session key hợp lệ của session hiện tại
    Khi tôi gửi một batch telemetry đã ký với "batch_id" là "b-001"
    Thì server trả 202 và ghi nhận batch đó
    Khi tôi gửi lại chính batch "b-001"
    Thì server trả 200 với "already_processed": true
    Và tổng số phút verified không tăng thêm

  Tình huống: PLAY-06 Không tính thời gian khi tab bị ẩn
    Cho tôi đang ở trong gameplay
    Khi tab trình duyệt bị ẩn trong 4 phút (Page Visibility = hidden)
    Thì 4 phút đó không được tính vào thời gian verified
    Và batch telemetry có đánh dấu "visibility": "hidden" cho khoảng thời gian đó

  Tình huống: PLAY-07 Không tính thời gian không có tương tác
    Cho game được khai báo là "không phải idle game"
    Khi không có input nào trong 3 phút liên tiếp
    Thì khoảng thời gian đó bị đánh dấu "idle_excluded"
    Và không được cộng vào VPH

  # ---------- chống gian lận ----------
  Tình huống: PLAY-08 Session có dấu hiệu bot bị giảm trọng số
    Cho một session gửi 120 sự kiện gameplay trong 20 giây
    Và không có sự kiện input nào (không chạm, không phím)
    Khi Risk Engine chấm điểm session đó
    Thì session bị gắn cờ "too_fast" và "impossible_input"
    Và "verified_minutes" của session bị đặt về 0
    Và ví đó không nhận được reward weight cho session này

  Tình huống: PLAY-09 Batch gửi muộn quá hạn bị loại
    Cho một batch telemetry có "captured_at" cách thời điểm nhận 15 phút
    Khi server nhận batch đó
    Thì batch bị loại với lỗi "stale_batch"
    Và phút chơi trong batch không được cộng

  Tình huống: PLAY-10 Chống replay giữa các session
    Cho session A đã kết thúc và session key của A đã bị thu hồi
    Khi một request telemetry dùng session key của A được gửi lại
    Thì server trả 401 "session_revoked"
    Và không có phút nào được cộng

  # ---------- ads ----------
  Tình huống: PLAY-11 Rewarded ad trao thưởng chỉ khi xem xong
    Cho tôi bấm "xem quảng cáo để nhận 2x điểm trong 10 phút"
    Khi ad kết thúc với kết quả "completed"
    Thì tôi nhận được boost và UI hiển thị thời gian còn lại
    Nhưng khi ad kết thúc với kết quả "skipped"
    Thì không có boost nào được áp dụng
    Và tôi được thông báo "chưa xem xong, chưa có thưởng"
