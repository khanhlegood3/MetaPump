# language: vi
# Feature ID: RATE · Module: M4 (Version Arena) · Personas: Khoa, Hải, Linh
# Trace: REQ-M4-001..010, MP-401..408

@M4 @must
Tính năng: Đánh giá theo phiên bản với trọng số uy tín
  Là một người chơi, tôi muốn đánh giá đúng bản tôi vừa chơi và thấy điểm đó có trọng số công bằng,
  để tiếng nói của người chơi thật không bị lấn át bởi người chưa chơi.

  Bối cảnh:
    Cho game "Neon Drift" có version "1.4.2" (score_bayes ban đầu 3.80, n_weighted 1200)
    Và version mới "1.5.0" vừa được publish

  Tình huống: RATE-01 Đánh giá gắn với version
    Cho tôi đã chơi "1.5.0" 25 phút verified
    Khi tôi gửi đánh giá 4 sao cho "1.5.0"
    Thì đánh giá được lưu với "version_id" là "1.5.0"
    Và "score_bayes" của "1.4.2" không thay đổi
    Và "score_bayes" của "1.5.0" được tính lại

  Tình huống: RATE-02 Trọng số theo proof-of-play
    Cho tôi đã chơi 42 phút verified
    Khi tôi gửi đánh giá
    Thì trọng số "w" của đánh giá nằm trong khoảng 0.8 tới 1.0
    Và UI hiển thị "Đánh giá này nặng 0.85 vì bạn đã chơi 42 phút"

  Tình huống: RATE-03 Người chưa chơi chỉ tạo bình luận
    Cho tôi chưa có phút chơi verified nào trên "1.5.0"
    Khi tôi gửi đánh giá 1 sao
    Thì bản ghi được lưu với "weight" bằng 0 và "type": "comment"
    Và "n_weighted" của version không tăng
    Và "score_raw" của version không thay đổi
    Và UI hiển thị "Đánh giá của bạn chưa tính điểm vì chưa có giờ chơi xác thực"

  Tình huống: RATE-04 Phát hiện brigading
    Cho 200 tài khoản được tạo trong cùng 1 ngày
    Và tất cả đều có dưới 60 giây play verified
    Khi 200 đánh giá 1 sao được gửi trong 10 phút
    Thì hệ thống gắn cờ "rating_burst" cho batch đó
    Và tổng trọng số của batch bị giảm ít nhất 80%
    Và một case xuất hiện trong hàng đợi moderation với evidence pack
    Và "score_bayes" của version không giảm quá 0.2

  Tình huống: RATE-05 So sánh hai version
    Cho "1.4.2" có score 4.10 và "1.5.0" có score 3.62
    Khi tôi mở trang so sánh "1.4.2" với "1.5.0"
    Thì tôi thấy delta score (-0.48) kèm khoảng tin cậy
    Và tôi thấy top 5 tag tăng/giảm (VD "performance" +38%)
    Và tôi thấy delta VPH 7 ngày và delta retention D7
    Và tôi thấy changelog player-facing của "1.5.0"

  Tình huống: RATE-06 Creator trả lời một lần
    Cho một đánh giá tồn tại trên "1.5.0"
    Khi studio trả lời đánh giá đó
    Thì câu trả lời được hiển thị công khai dưới đánh giá
    Khi studio cố trả lời lần thứ hai
    Thì hệ thống trả 409 "already_replied"
    Và đánh giá không thể bị studio xoá

  Tình huống: RATE-07 Report đánh giá
    Cho một đánh giá chứa nội dung xúc phạm
    Khi tôi bấm report
    Thì đánh giá được ẩn tạm thời khỏi public trong lúc chờ xử lý
    Và một case được tạo cho moderator
    Và nếu moderator quyết định "keep", đánh giá hiện lại và người report nhận thông báo

  Tình huống: RATE-08 Kiểm chứng snapshot bằng merkle proof
    Cho một snapshot rating được publish với "merkle_root" "0xabc..."
    Khi tôi tải "getRatingMerkleProof" cho đánh giá của mình
    Thì proof verify được với root trên chain
    Và nếu tôi sửa một byte trong dữ liệu đánh giá
    Thì việc verify thất bại
