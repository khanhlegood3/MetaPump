# language: vi
# Feature ID: OPS · Module: cross-cutting (M0, M10, P05/P06)
# Trace: REQ-M0-004..006, REQ-M10-001..005, NFR toàn bộ

@OPS @must
Tính năng: Vận hành, quan sát và kiểm chứng

  Tình huống: OPS-01 Feature flag theo cohort
    Cho flag "launchpad_v2" đang bật cho 5% người dùng
    Khi tôi mở app với tư cách người dùng ngoài cohort
    Thì flag trả false và UI không hiện tính năng đó
    Và khi tôi tắt flag (kill switch)
    Thì toàn bộ người dùng nhận false trong dưới 30 giây
    Và không cần deploy lại

  Tình huống: OPS-02 Rate limit
    Cho một API key gọi 100 request/giây (limit 50)
    Thì các request vượt ngưỡng nhận 429 kèm "Retry-After"
    Và header hiển thị "X-RateLimit-Remaining"
    Và không có request nào bị tính phí hai lần

  Tình huống: OPS-03 Indexer idempotent
    Cho indexer đã xử lý instruction "sig-1 index 2"
    Khi nó xử lý lại cùng instruction (do replay)
    Thì read model không thay đổi
    Và bảng "processed_signatures" ghi nhận nhưng không nhân đôi balance

  Tình huống: OPS-04 API minh bạch công khai
    Khi tôi gọi "GET /v1/public/launches/{id}/trades" không cần auth
    Thì tôi nhận toàn bộ trade đã finalize, phân trang theo cursor
    Và mỗi trade có signature để tự kiểm chứng trên explorer
    Và dữ liệu không bao gồm thông tin cá nhân của người mua

  Tình huống: OPS-05 Health và readiness
    Khi DB không kết nối được
    Thì "/health" trả 503 với "checks.database": "down"
    Và "/readiness" loại instance khỏi load balancer
    Và "/liveness" vẫn 200 (process còn sống)
    Và alert được gửi trong dưới 60 giây

  Tình huống: OPS-06 Docs drift bị chặn ở CI
    Cho một endpoint mới được thêm vào code nhưng không có trong openapi.yaml
    Khi CI chạy job "docs-drift"
    Thì job fail với danh sách endpoint lệch
    Và PR không merge được
