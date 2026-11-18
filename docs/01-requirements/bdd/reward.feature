# language: vi
# Feature ID: REWARD · Module: M6 (Proof-of-Play Rewards) · Personas: Khoa, Trang, Linh
# Trace: REQ-M6-001..008, MP-701..707

@M6 @must
Tính năng: Thưởng theo mùa, chỉ mở khi có tăng trưởng thật

  Bối cảnh:
    Cho season "S3" có ngân sách 500,000 điểm
    Và version "1.5.0" của "Neon Drift"

  Tình huống: REWARD-01 Quest của mùa
    Khi tôi mở tab "Mùa S3"
    Thì tôi thấy danh sách quest kèm tiến độ và phần thưởng
    Và mỗi quest ghi rõ điều kiện kiểm được (VD "chơi 15 phút version 1.5.0")
    Và không có quest dạng "bấm nút liên tục"

  Tình huống: REWARD-02 Quest "thử version mới" tự động hoàn thành
    Cho tôi đã chơi "1.5.0" 16 phút verified trong mùa này
    Khi worker chạy tính quest
    Thì quest "Thử bản mới: Neon Drift 1.5.0" chuyển "completed"
    Và tôi không cần bấm "claim" thủ công cho quest đó
    Và điểm được cộng vào tổng mùa của tôi

  Tình huống: REWARD-03 Breakdown minh bạch
    Cho tôi có 3,420 điểm trong mùa
    Khi tôi mở chi tiết
    Thì tôi thấy từng dòng: quest, số điểm, version liên quan, thời điểm
    Và tôi thấy hệ số tier của mình (x1.5) và lý do
    Và tổng các dòng bằng đúng 3,420

  Tình huống: REWARD-04 Claim gộp nhiều tuần
    Cho tôi có phần thưởng chưa claim của tuần 1, 2, 3
    Khi tôi claim một lần
    Thì một giao dịch duy nhất chứa cả 3 tuần (merkle proof gộp)
    Và phí được protocol trả cho lần claim đầu tiên
    Và trạng thái claim hiển thị "confirmed" sau khi finalize

  Tình huống: REWARD-05 Emission bị chặn khi version chưa đạt milestone
    Cho version "1.5.1" chỉ có 400 VPH và 12 rating verified trong 14 ngày
    Khi season tính emission weight
    Thì emission weight của "1.5.1" bằng 0
    Và ngân sách không dùng được chuyển lại treasury cuối mùa
    Và studio thấy thông báo lý do trong console

  Tình huống: REWARD-06 Cap theo (player, version)
    Cho tôi đã nhận 100% điểm tối đa cho version "1.5.0" trong mùa này
    Khi tôi chơi thêm "1.5.0"
    Thì điểm quest cho version đó không tăng
    Và UI gợi ý "thử version khác để tiếp tục nhận điểm"

  Tình huống: REWARD-07 Multi-account bị gộp
    Cho 5 ví được tạo cùng ngày trên cùng một thiết bị
    Và cả 5 cùng chơi một version trong cùng khung giờ
    Khi hệ thống chấm điểm sybil
    Thì 5 ví được gộp thành 1 identity cho mục đích thưởng
    Và tổng điểm trả không vượt quá cap của 1 identity
    Và 1 case được tạo cho moderation review

  Tình huống: REWARD-08 Không có tap-to-earn vô hạn
    Khi tôi tìm trong UI bất kỳ cơ chế "tap liên tục để nhận điểm"
    Thì không tồn tại
    Và mọi nguồn điểm đều truy vết được về một quest có nội dung

  Tình huống: REWARD-09 Claim hết hạn
    Cho phần thưởng mùa S2 đã quá hạn 90 ngày
    Khi tôi cố claim
    Thì hệ thống trả 410 "claim_window_expired"
    Và số điểm đó đã được trả về treasury theo lịch công bố
