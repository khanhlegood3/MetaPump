# language: vi
# Feature ID: FUND · Module: M5 + M10 (Version Bond Launchpad) · Personas: Khoa, Minh, Linh, Vy
# Trace: REQ-M5-001..010, MP-601..611

@M5 @must
Tính năng: Huy động vốn cho một phiên bản, có bảo vệ người chơi thật

  Bối cảnh:
    Cho studio "Linh Games" tier Silver, version "1.5.0" đã approved
    Và ví "Khoa" có tier 3 vì đã chơi 640 phút verified
    Và ví "Bot" vừa được tạo, 0 phút chơi

  Tình huống: FUND-01 Tạo launch với milestone bắt buộc
    Khi studio tạo launch cho "1.5.0" với 3 milestone (M0 build live 14 ngày, M1 traction 30 ngày, M2 retention 60 ngày)
    Thì launch được tạo ở trạng thái "pending_review"
    Và cam kết escrow được hiển thị cho nhà đầu tư bằng ngôn ngữ thường
    Nhưng khi studio chưa verify (tier Guest)
    Thì hệ thống từ chối với "studio_tier_insufficient"

  Tình huống: FUND-02 Quote trước khi mua, có minh bạch phí
    Cho curve đã bán 120 triệu token, real SOL = 18
    Khi tôi yêu cầu quote mua 1 SOL
    Thì tôi nhận được: token nhận được, giá trung bình, price impact, fee (1%), và tổng SOL phải trả
    Và tổng SOL phải trả bằng 1 SOL đã bao gồm fee (không có phụ phí ẩn)
    Và quote hết hạn sau 30 giây

  Tình huống: FUND-03 Quote bán hiển thị exit fee
    Cho tôi mua trong 72 giờ đầu của launch
    Khi tôi yêu cầu quote bán toàn bộ
    Thì tôi thấy exit fee 4% được hiển thị riêng
    Và tôi thấy số SOL thực nhận sau fee
    Và tôi thấy dòng "4% này chuyển vào quỹ thưởng người chơi của bản cập nhật này"

  Tình huống: FUND-04 Play gate 24 giờ đầu (chặn bot)
    Cho launch mới mở cách đây 2 giờ
    Khi ví "Bot" (0 phút play verified) cố mua
    Thì giao dịch bị từ chối với lỗi on-chain "PlayGateNotSatisfied"
    Và API trả 403 kèm hướng dẫn "chơi game 10 phút để mở khoá"
    Nhưng khi ví "Khoa" (tier 3, 640 phút) mua
    Thì giao dịch thành công
    Và ví "Khoa" còn có early access window mở trước 30 phút so với tier 0

  Tình huống: FUND-04b Epoch cap chặn một ví hút hết curve
    Cho ví "Khoa" đã mua 2.2 triệu token trong epoch hiện tại (cap = 2.25 triệu = 0.5% của 450 triệu)
    Khi ví "Khoa" mua thêm
    Thì giao dịch bị từ chối với lỗi on-chain "EpochCapExceeded"
    Và ví có thể mua tiếp ở epoch kế tiếp (10 phút sau)

  Tình huống: FUND-05 Escrow không cho creator rút tự do
    Cho launch đã huy động 40 SOL, đang ở milestone M0
    Khi studio gọi rút tiền
    Thì không có instruction nào cho phép creator rút toàn bộ
    Và chỉ có thể "claim_milestone" khi milestone M0 được đánh dấu verified bởi oracle/verifier
    Và số giải ngân tối đa cho M0 là 30% tổng escrow

  Tình huống: FUND-06 Graduation khi curve hoàn tất
    Cho curve đã đạt 85 SOL real và bán hết 450 triệu token
    Khi instruction "graduate" được gọi
    Thì 85 SOL được chuyển vào pool AMM cùng lượng token giữ lại
    Và LP token được lock 12 tháng (hoặc burn)
    Và trạng thái launch chuyển "graduated"
    Và trading trên curve bị đóng, mọi quote trả "curve_closed"

  Tình huống: FUND-07 Refund khi fail Milestone 0
    Cho launch đã huy động 40 SOL
    Và 14 ngày trôi qua, studio không chứng minh được build live
    Khi bất kỳ holder nào gọi "request_refund"
    Thì holder nhận lại SOL theo giá mua trung bình của mình, trừ phí protocol 1%
    Và token bị đốt khi refund
    Và escrow còn lại được chuyển về treasury sau khi hết cửa sổ refund 30 ngày
    Và mọi giao dịch refund được hiển thị công khai

  Tình huống: FUND-08 Snipe risk warning
    Cho launch có 65% volume đến từ ví tier thấp (tier 0-1)
    Khi tôi mở trang launch
    Thì UI hiển thị cảnh báo "Rủi ro: phần lớn người mua chưa có lịch sử chơi"
    Và hiển thị phân bố holder theo tier
    Và top 10 holder chiếm bao nhiêu % supply

  Tình huống: FUND-09 Không cho fiat on-ramp giai đoạn 1
    Khi tôi cố mua bond bằng thẻ tín dụng
    Thì tuỳ chọn đó không tồn tại trong UI
    Và API không có endpoint tương ứng

  Tình huống: FUND-10 Indexer xử lý reorg
    Cho indexer đã xử lý trade ở slot 1000 với commitment "processed"
    Khi slot 1000 bị reorg và trade không còn tồn tại ở "confirmed"
    Thì read model hoàn tác trade đó
    Và số liệu curve được tính lại từ event đã confirmed
    Và không có trade "ma" nào hiển thị cho người dùng
