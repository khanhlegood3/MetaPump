# language: vi
# Feature ID: DOSSIER · Module: M11 · Personas: Minh (chủ studio), Khoa (nhà đầu tư), moderator
# Trace: REQ-M11-001..013, MP-1001..1007

@M11 @must
Tính năng: Hồ sơ dự án — chia sẻ white paper có kiểm soát

  Bối cảnh:
    Cho studio "Linh Games" đã được duyệt (tier Silver)
    Và có game "Neon Drift"
    Và tôi đã đăng nhập với vai trò chủ studio

  Tình huống: DOSSIER-01 Upload white paper và gửi duyệt
    Khi tôi tạo hồ sơ loại "whitepaper" với tiêu đề "Kiến trúc rollback-safe"
    Và tôi upload file "neon-drift-whitepaper.pdf" dung lượng 3.4 MB, 18 trang
    Thì hồ sơ ở trạng thái "draft"
    Và hệ thống trả về SHA-256 của file để tôi đối chiếu với bản gốc
    Khi tôi gửi duyệt
    Thì hồ sơ chuyển sang "in_review"
    Và chưa tạo được link chia sẻ nào

  Tình huống: DOSSIER-02 Không phải PDF thì không nhận
    Cho tôi chọn file "deck.pptx" đã đổi tên thành "deck.pdf"
    Khi tôi upload
    Thì hệ thống từ chối với mã "not_a_pdf"
    Vì nội dung không bắt đầu bằng "%PDF-" — không tin phần mở rộng hay Content-Type
    Và hồ sơ vẫn không có file hiện hành

  Tình huống: DOSSIER-03 Studio không tự duyệt được hồ sơ của mình
    Cho hồ sơ "Kiến trúc rollback-safe" đang ở "in_review"
    Khi tôi tự gọi quyết định "approve"
    Thì hệ thống trả 403
    Và hồ sơ vẫn ở "in_review"
    Và hàng đợi của moderator vẫn còn hồ sơ đó

  Tình huống: DOSSIER-04 Link công khai vẫn có watermark
    Cho hồ sơ đã được duyệt và ở trạng thái "live"
    Khi tôi tạo link chế độ "public"
    Thì token chỉ hiện một lần và không lấy lại được
    Và cơ sở dữ liệu chỉ lưu sha256 của token
    Khi một người mở link
    Thì mỗi trang đều có watermark chứa thời điểm và mã phiên
    Và không có nút tải xuống

  Tình huống: DOSSIER-05 Link cần email thì phải xác thực mã
    Cho hồ sơ "live" và một link chế độ "email"
    Khi một người mở link và nhập "a@fund.vc"
    Thì hệ thống gửi mã 6 số tới email đó
    Và chưa cho xem tài liệu
    Khi người đó nhập sai mã 3 lần
    Thì vẫn chưa xem được
    Khi người đó nhập đúng mã
    Thì mở được tài liệu
    Và watermark in đúng "a@fund.vc"

  Tình huống: DOSSIER-06 Email lạ không dò được danh sách mời
    Cho một link chế độ "private" chỉ mời "investor@fund.vc"
    Khi một người lạ dùng email "la@mat.com" để xin mã
    Thì hệ thống trả cùng một thông điệp như khi email tồn tại
    Và không gửi mã nào
    Và không tiết lộ "investor@fund.vc" có trong danh sách hay không

  Tình huống: DOSSIER-07 Chặn email thì chặn ở mọi chế độ
    Cho một người đã từng xem link
    Khi tôi chặn email của người đó
    Thì người đó không mở được link public, email hay private
    Và lần thử tiếp theo bị từ chối với mã "blocked"

  Tình huống: DOSSIER-08 Hết hạn theo thời điểm, không theo ngày
    Cho một link có hạn dùng 24 giờ
    Khi 23 giờ 59 phút trôi qua
    Thì link vẫn mở được
    Khi qua 24 giờ
    Thì link bị từ chối với mã "expired"
    Và không hiện tên tài liệu trên trang lỗi

  Tình huống: DOSSIER-09 Kill switch khi phát hiện rò rỉ
    Cho một hồ sơ đang có 3 link còn sống
    Khi tôi bấm "Thu hồi tất cả link"
    Thì cả 3 link bị thu hồi trong một thao tác
    Và người đang mở phải tải lại trang mới thấy
    Và hành động này được ghi vào audit log

  Tình huống: DOSSIER-10 Truy ngược từ mã watermark
    Cho một ảnh chụp trang 7 của tài liệu bị phát tán
    Và trên ảnh có mã "WM-LR9V-7KEV"
    Khi moderator tra mã đó
    Thì hệ thống trả về email người xem, nhãn link, thời điểm mở và số giây đã đọc
    Và lần tra này được ghi vào audit log
    Nhưng chủ studio không tra được, chỉ moderator

  Tình huống: DOSSIER-11 Upload bản mới thì phải duyệt lại
    Cho hồ sơ đang "live" với bản file version 1
    Khi tôi upload bản version 2
    Thì bản 1 vẫn còn trong hệ thống để đối chiếu
    Và hồ sơ chuyển về "in_review"
    Và các link cũ tạm thời không phục vụ nội dung cho tới khi duyệt lại

  Tình huống: DOSSIER-12 Hồ sơ công khai không lộ link
    Cho game "Neon Drift" có 2 hồ sơ "live" và 1 hồ sơ "in_review"
    Khi một khách xem hồ sơ công khai của game
    Thì chỉ thấy 2 hồ sơ "live"
    Và không có trường nào chứa token, token_hash hay đường dẫn storage
