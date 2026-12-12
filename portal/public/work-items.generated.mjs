/**
 * ⚠️  TỆP SINH TỰ ĐỘNG — ĐỪNG SỬA TAY.
 *
 * Sinh bởi `scripts/extract_work_items.mjs` từ:
 *   • `docs/08-adr/ADR-*.md`      — trạng thái, §0, Q-ADRNN-x, bảng ngoài phạm vi
 *   • `docs/12-decisions/*.md`    — đếm Q-NN (không trích nội dung)
 *
 * Sửa tài liệu rồi chạy:  node scripts/extract_work_items.mjs
 * CI đỏ nếu tệp này lệch — xem `scripts/check_work_items_sync.py`.
 *
 * Tệp này KHÔNG chứa issue. Nó chứa **việc còn tồn đọc được từ tài liệu**.
 * Issue thật nằm trên GitHub và có người chịu trách nhiệm — xem ADR-0044.
 *
 * 45 ADR · 26 còn mở · 53 câu hỏi ADR chưa trả lời ·
 * 24 mục ngoài phạm vi · 14 việc đo chưa chạy.
 */
export const WORK_ITEMS = [
  {
    "id": "ADR-0044",
    "title": "Bảng việc /tasks: một màn hình đọc từ repo, không phải app quản lý dự án thứ hai",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0044-bang-viec-doc-tu-repo.md",
    "shortAnswer": "Thêm một trang đọc ở /tasks, hiển thị việc còn tồn đọc thẳng từ docs/08-adr: ADR chưa ký, câu hỏi Q-… chưa trả lời, mục *\"ADR này KHÔNG bao gồm\"*, và dòng tự khai *\"chưa đo\"*. Trang không tạo, không sửa, không xoá việc; không giữ trạng thái riêng; không gọi GitHub. Nó là bản chiếu của tài liệu, không phải nguồn sự thật thứ hai.",
    "questions": [
      {
        "id": "Q-ADR44-a",
        "text": "/tasks có nên kéo issue GitHub thật (đọc-only, token chỉ đọc) không? Hiện trang chỉ đọc tài liệu; 81 issue trên GitHub không hiện ở đây"
      },
      {
        "id": "Q-ADR44-b",
        "text": "Có thêm cổng đỏ khi ADR Proposed mang Q- chưa trả lời quá N ngày không? Đây là cách duy nhất để 48 câu hỏi không nằm im"
      },
      {
        "id": "Q-ADR44-c",
        "text": "/tasks có nên là trang mặc định cho người ngoài (nhà đầu tư) thay vì /portal không? Hiện /portal mở vào tab Tổng quan"
      },
      {
        "id": "Q-ADR44-d",
        "text": "Bốn cột này có đúng là bốn thứ PO muốn nhìn không? Hay cần thêm \"chờ luật sư\" (ADR-0011 đang chặn GA) như một cột riêng?"
      },
      {
        "id": "Q-ADR44-e",
        "text": "48 câu hỏi — ai trả lời? Nếu vẫn là PO một mình thì bảng này chỉ làm câu hỏi dễ thấy hơn, không làm chúng được trả lời"
      }
    ],
    "outOfScope": [
      {
        "what": "Kéo issue GitHub vào /tasks",
        "why": "Chưa có token đọc ở tầng tĩnh; dựng danh sách \"trông như thật\" rồi lệch là tệ hơn không có",
        "owner": "Q-ADR44-a"
      },
      {
        "what": "Tạo / sửa / đóng việc từ trang",
        "why": "Sẽ thành nguồn sự thật thứ hai — đúng thứ ADR-0042 §6 đã từ chối",
        "owner": "PO"
      },
      {
        "what": "Đăng nhập, phân quyền cho /tasks",
        "why": "Trang chỉ đọc tài liệu đã công khai trong repo; không có gì để bảo vệ",
        "owner": "—"
      },
      {
        "what": "Thay board Kanban hiện có",
        "why": "Board giữ cho người làm; /tasks cho người xem tiến độ",
        "owner": "—"
      },
      {
        "what": "Cổng chặn merge khi còn câu hỏi mở",
        "why": "Sẽ chặn mọi PR ngay lập tức (48 câu) — cần PO quyết ngưỡng",
        "owner": "Q-ADR44-b"
      }
    ],
    "unmeasured": [
      "Chưa kiểm: trang trên trình duyệt thật. jsdom không có layout engine; CSS ở đây chưa",
      "Chưa kiểm: rewrite /tasks trên Vercel. Local chạy server.mjs trực tiếp; production đi",
      "Chưa đo: có ai dùng trang này không. Không có phép đo lượt xem. Không khẳng định nó giúp"
    ],
    "weight": 14,
    "priority": {
      "level": "High",
      "why": "còn 14 thứ chưa đóng"
    },
    "points": 14,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0040",
    "title": "Bán trước theo bậc (thang giá giảm dần) và tên cho tầng thanh toán: KMU",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0040-ban-truoc-theo-bac-va-tang-seniority.md",
    "shortAnswer": "Bạn đề nghị bốn thứ. Bốn thứ đó không cùng một mức độ đúng, và gộp chúng lại là chỗ dễ mất niềm tin nhất vào tài liệu:",
    "questions": [
      {
        "id": "Q-ADR40-a",
        "text": "Hoàn chênh lệch khi bậc hạ giá cho người vào sớm: SOL từ escrow, token bổ sung, hay credit nội bộ? Mỗi cách có hệ quả khác nhau; tôi không tự chọn"
      },
      {
        "id": "Q-ADR40-b",
        "text": "Bậc giá giảm dần nghĩa là mua sớm không rẻ hơn — ngược kỳ vọng thị trường Việt Nam. Có chấp nhận đánh đổi này không?"
      },
      {
        "id": "Q-ADR40-c",
        "text": "Pre-order gói chơi/vật phẩm: chỉ cho ví có verified_minutes (giữ play-gate), hay mở nhưng tách hẳn khỏi launch?"
      },
      {
        "id": "Q-ADR40-d",
        "text": "Pre-order có dùng chung Refund path của REQ-M5-007 không, hay cần cơ chế riêng?"
      },
      {
        "id": "Q-ADR40-e",
        "text": "Có đặc tả seniority (ưu tiên thanh toán) trước khi có legal opinion của ADR-0011 không? Tôi đề nghị không"
      },
      {
        "id": "Q-ADR40-f",
        "text": "Nếu có seniority: tên là KSU (seniority), KPU (priority), hay tên khác?"
      },
      {
        "id": "Q-ADR40-g",
        "text": "Có làm bước 1 (hạ bốn mệnh đề §4) ngay không?"
      },
      {
        "id": "Q-ADR40-h",
        "text": "Có gộp cơ chế bán trước theo bậc thành hồ sơ thứ ba trong yellowpaper-vi.md (cạnh VGBC-4T/VBOND-LV) không?"
      }
    ],
    "outOfScope": [],
    "unmeasured": [
      "*chưa đo được bằng ngôn ngữ của kết quả đã chắc chắn. Theo ADR-0023, đây là loại 3"
    ],
    "weight": 10,
    "priority": {
      "level": "Critical",
      "why": "tài liệu tự khai có mục \"blocking\""
    },
    "points": 10,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": true
  },
  {
    "id": "ADR-0042",
    "title": "Áp v0-task-manager vào quản lý dự án, và Supabase: không áp, không dùng",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0042-v0-task-manager-va-supabase.md",
    "shortAnswer": "Áp source code v0-task-manager · 🔴 Không áp được — repo đó không giấy phép, không có tầng dữ liệu, và portal đã có chức năng tương đương — Học thiết kế của nó · 🟡 Có, và đã có sẵn — portal/public/app.js đã dùng đúng bố cục Kanban + drawer",
    "questions": [
      {
        "id": "Q-ADR42-a",
        "text": "Bạn muốn giao diện đẹp hơn cho board hiện có, hay một app quản lý dự án riêng? Hai việc khác nhau hoàn toàn. Tôi đề nghị việc thứ nhất"
      },
      {
        "id": "Q-ADR42-b",
        "text": "Có lỗi cụ thể nào khi nối Postgres (DATABASE_URL) không? Nếu có, đó là việc sửa được và không cần Supabase"
      },
      {
        "id": "Q-ADR42-c",
        "text": "Có cần sprint view + tiến độ theo điểm (§5) không? Đây là ba thứ thật sự thiếu"
      },
      {
        "id": "Q-ADR42-d",
        "text": "Có cần lọc theo người phụ trách (assignee_id)? Cột đã có trong bảng, chỉ thiếu nút lọc ở board — việc nhỏ, thuần app.js"
      },
      {
        "id": "Q-ADR42-e",
        "text": "Nếu vẫn muốn dùng v0-task-manager: bạn có quyền tác giả với repo đó không (bạn tạo nó từ v0.dev)? Nếu có và bạn là chủ, thì có thể cấp license cho chính repo này rồi ta bàn tiếp — nhưng repo gốc dilums/v0-task-manager vẫn null"
      }
    ],
    "outOfScope": [
      {
        "what": "Chép mã từ v0-task-manager",
        "why": "Không license (§1). Kể cả nếu có, nó là Next.js 14 + 89 tệp + 38 thư viện Radix — trong khi portal là node:http thuần, vercel.json chỉ ship {portal/,demo/docsend/,package.json}",
        "owner": ""
      },
      {
        "what": "Thêm Next.js vào portal",
        "why": "ADR-0012 chốt modular monolith NestJS cho API và node:http cho portal. Thêm Next = framework thứ ba, và bundle.test.mjs B-01 đã cho thấy rủi ro bundling của Vercel ở đây là thật",
        "owner": ""
      },
      {
        "what": "Đổi sang Supabase",
        "why": "§4",
        "owner": ""
      },
      {
        "what": "Dựng một \"app quản lý dự án\" thứ hai",
        "why": "§3 — sẽ có hai nguồn sự thật về task, đúng loại lỗi docs/10-opensource dòng 273 cảnh báo (*\"2 nguồn user ID ⇒ không bao giờ đối soát được\"*)",
        "owner": ""
      }
    ],
    "unmeasured": [],
    "weight": 10,
    "priority": {
      "level": "High",
      "why": "còn 10 thứ chưa đóng"
    },
    "points": 10,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0031",
    "title": "Portal hiển thị câu hỏi mở: sinh dữ liệu lúc build, chỉ đọc lúc chạy",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0031-portal-hien-thi-cau-hoi-mo.md",
    "shortAnswer": "https://game9k.vercel.app/portal chạy đúng commit mới nhất nhưng không có gì mới để thấy — Request Z chỉ thêm script CLI và tài liệu — Thêm tab \"Câu hỏi mở\" đọc PRD §11, và nhúng game đua khủng long vào Playground",
    "questions": [
      {
        "id": "Q-ADR31-a",
        "text": "§11 (11 mục, gồm 2 BLOCKING) có được công khai trên portal không, hay chỉ hiện sau khi đăng nhập?"
      },
      {
        "id": "Q-ADR31-b",
        "text": "gen_portal_data.mjs --check có thành điều kiện merge (CI) không?"
      },
      {
        "id": "Q-ADR31-c",
        "text": "Có mở đường cho Owner đóng mục từ portal (có ghi vào PRD, có audit) không — hay giữ nguyên \"chỉ sửa PRD bằng PR\"?"
      }
    ],
    "outOfScope": [
      {
        "what": "Đóng mục từ portal (ghi ngược vào PRD)",
        "why": "Portal là máy đọc; ghi ngược tạo hai nguồn sự thật cho §11",
        "owner": "Q-ADR31-c"
      },
      {
        "what": "Nội dung đầy đủ của PRD",
        "why": "Portal chỉ hiển thị §11 (11 mục). §1–§10 và §12 ở lại repo",
        "owner": "—"
      },
      {
        "what": "Phân quyền xem từng mục",
        "why": "Hiện toàn bộ §11 hiện hoặc ẩn cùng nhau",
        "owner": "Q-ADR31-a"
      }
    ],
    "unmeasured": [
      "Chưa kiểm: có người thật nào đọc tab \"Câu hỏi mở\" chưa. Không có phép đo lượt xem.",
      "Chưa chạy: --check chưa là điều kiện merge (Q-ADR31-b). Hiện nó chạy tay."
    ],
    "weight": 9,
    "priority": {
      "level": "Critical",
      "why": "tài liệu tự khai có mục \"blocking\""
    },
    "points": 9,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": true
  },
  {
    "id": "ADR-0032",
    "title": "Nhúng game ngoài vào Playground: học từ xa, không chép một dòng",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0032-nhung-game-ngoai-vao-playground.md",
    "shortAnswer": "Gắn https://game9k-starter-kit-black.vercel.app/ vào Playground cho chơi test được thật — Thêm game thứ 2 cạnh bản nội bộ, nhúng qua <iframe> trỏ sang project Vercel kia",
    "questions": [
      {
        "id": "Q-ADR32-a",
        "text": "Có chấp nhận để portal phụ thuộc một origin bên ngoài repo này không? Nếu không, phương án thay thế là bỏ dòng game ngoài và chỉ giữ link văn bản."
      },
      {
        "id": "Q-ADR32-b",
        "text": "Repo Game9K-Starter-Kit không có LICENSE. Có cần thêm giấy phép cho nó trước khi quảng bá nó trong sản phẩm không? (Nhúng URL thì không vi phạm, nhưng đây là chuyện chính sách, không phải kỹ thuật.)"
      },
      {
        "id": "Q-ADR32-c",
        "text": "Khi nào nối live thật (TikTok/YouTube)? Việc đó cần gateway chạy thường trực, không làm được trên Vercel serverless — tức là cần hạ tầng riêng."
      }
    ],
    "outOfScope": [
      {
        "what": "Nonce/handshake cho game khác origin",
        "why": "iframe khác origin không chia sẻ postMessage tin cậy",
        "owner": "—"
      },
      {
        "what": "Ký duyệt nội dung game ngoài",
        "why": "Đó là M8 Moderation, không phải Playground",
        "owner": "—"
      },
      {
        "what": "Tự lưu trữ (mirror) game ngoài",
        "why": "Bản quyền của studio; xem ADR-0016",
        "owner": "Q-ADR32-b"
      }
    ],
    "unmeasured": [
      "Chưa kiểm trong trình duyệt thật. jsdom không có mạng ra origin ngoài, nên cổng test",
      "Chưa kiểm: game ngoài có thật sự chạy trong iframe đó không. Sandbox không mở ra được"
    ],
    "weight": 9,
    "priority": {
      "level": "High",
      "why": "còn 9 thứ chưa đóng"
    },
    "points": 9,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0039",
    "title": "Hermes Agent + hermes-plugin-e2b cho quy trình dev: sandbox cho tác nhân, không phải quy trình tự động",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0039-hermes-agent-e2b-cho-quy-trinh-dev.md",
    "shortAnswer": "Câu hỏi: *\"Tôi muốn áp dụng AI Agent Hermes tự động hoá vào quy trình dev của dự án này.\"*",
    "questions": [
      {
        "id": "Q-ADR39-a",
        "text": "Có làm bước 1 (chính sách sandbox cho tác nhân dev vào AGENTS.md) không? — không cần Q62a, không cần cài gì"
      },
      {
        "id": "Q-ADR39-b",
        "text": "Q62a: có cho phép gọi mạng từ máy dev không? Nếu không, §4.1 bước 2 và 3 vô hiệu"
      },
      {
        "id": "Q-ADR39-c",
        "text": "Hermes là công cụ dev, không phải dependency sản phẩm — PO đồng ý ghi điều đó vào README?"
      },
      {
        "id": "Q-ADR39-d",
        "text": "Có chấp nhận container_persistent: false (sandbox mới mỗi phiên, mất skills//memories/ giữa các phiên) cho lần dùng đầu không?"
      },
      {
        "id": "Q-ADR39-e",
        "text": "Ai giữ E2B_API_KEY, và nó được đặt ở đâu? (Không được vào repo, không được vào CI)"
      },
      {
        "id": "Q-ADR39-f",
        "text": "Có cấm rõ ràng việc đưa Hermes vào .github/workflows/ không? Tôi đề nghị cấm, bằng một dòng trong AGENTS.md"
      },
      {
        "id": "Q-ADR39-g",
        "text": "Plugin 2 sao / 13 commit / 1 tháng không push — PO có muốn một điều kiện \"thử lại sau N tháng\" trước khi phụ thuộc không?"
      }
    ],
    "outOfScope": [],
    "unmeasured": [
      "Chưa cài, chưa chạy, chưa gọi mạng. Toàn bộ hiểu biết về plugin đến từ README của nó và"
    ],
    "weight": 9,
    "priority": {
      "level": "High",
      "why": "còn 9 thứ chưa đóng"
    },
    "points": 9,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0041",
    "title": "Đua bi (Marble Race) cho live: làm được gì, và ba thứ không làm được",
    "status": "Proposed — một phần đã cài (§6), một phần bị từ chối có lý do (§4, §5)",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0041-marble-race-va-ba-gioi-han-cua-no.md",
    "shortAnswer": "Một câu: tôi đã làm được cái làm được — đua bi N người, tất định, có chướng ngại làm chậm, 25 test mới. Và tôi không làm cái không làm được: PK streamer theo quà thời gian thực không phải \"khó\", nó phá đúng thứ duy nhất giữ game này ở nhóm cấp phép nhẹ.",
    "questions": [
      {
        "id": "Q-ADR41-a",
        "text": "Đua bi thay hay bổ sung đua khủng long? Tôi đề nghị bổ sung — game.html không đổi, kit có hai mẫu"
      },
      {
        "id": "Q-ADR41-b",
        "text": "Chấp nhận giới hạn \"chướng ngại chỉ làm chậm, không đẩy lùi\"? Nếu không, phải bỏ INV-04 ⇒ mất khả năng người xem tự kiểm"
      },
      {
        "id": "Q-ADR41-c",
        "text": "PK theo phương án A (quà chốt trước giờ đua) — có làm không? Đây là cách duy nhất giữ tất định"
      },
      {
        "id": "Q-ADR41-d",
        "text": "Nếu giữ PK realtime: có sẵn sàng (i) nhận G1 và (ii) hỏi luật sư về \"so gift để giành lợi thế\" không?"
      },
      {
        "id": "Q-ADR41-e",
        "text": "Jurassic Sanctuary Sprint — có tệp để đưa vào repo không? Hiện 0 kết quả grep"
      },
      {
        "id": "Q-ADR41-f",
        "text": "Ghi đè srcDir/assetDir của đua bi trong game.html thay vì để mặc định? — xem Q-ADR41-f giải thích ở §8"
      }
    ],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 7,
    "priority": {
      "level": "High",
      "why": "còn 7 thứ chưa đóng"
    },
    "points": 7,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0043",
    "title": "Học từ Awesome-FDE-Roadmap: bốn thứ áp được, ba thứ không",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0043-hoc-tu-fde-roadmap.md",
    "shortAnswer": "Hai vòng eval (inner/outer loop) cho hệ thống LLM · ✅ Áp được — và đang thiếu thật · docs/07-delivery/test-strategy.md §5 đo coverage, mutation, flaky — không có một dòng nào về eval AI — MVA (*Minimum Viable Architecture*, chứng minh giá trị < 30 ngày) · ✅ Áp được · Khớp ADR-0012 (modular…",
    "questions": [
      {
        "id": "Q-ADR43-a",
        "text": "Có thêm mục eval AI vào test-strategy.md §5 không? Tôi đề nghị có, nhưng ghi rõ là chưa chạy được cho tới khi có 200 nhãn người"
      },
      {
        "id": "Q-ADR43-b",
        "text": "\"MVA trong 1 sprint\" — chứng minh bằng gì? Drill? e2e test? Một người dùng thật? Không định nghĩa thì luật này thành khẩu hiệu"
      },
      {
        "id": "Q-ADR43-c",
        "text": "Có thêm dòng \"ai có thể chặn cổng\" vào gates/README.md không? Đây là việc 10 phút"
      },
      {
        "id": "Q-ADR43-d",
        "text": "Có bắt buộc mục *\"ADR này KHÔNG bao gồm\"* trong mẫu ADR không?"
      },
      {
        "id": "Q-ADR43-e",
        "text": "Ba tham số source: assumed (θ_D7,C cho idle-incremental và multiplayer-arena, + percentile_C cần 200 game) — ai sẽ lấy dữ liệu, và khi nào? Đây là red flag #1 của chính repo FDE"
      }
    ],
    "outOfScope": [],
    "unmeasured": [
      "*0 chỉ số về AI; ADR-0038 §6 tự ghi *\"CHƯA ĐO\"*."
    ],
    "weight": 7,
    "priority": {
      "level": "Critical",
      "why": "tài liệu tự khai có mục \"blocking\""
    },
    "points": 7,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": true
  },
  {
    "id": "ADR-0045",
    "title": "Ba cổng ADR: phương án bị loại, cái giá phải trả, và ngôn ngữ quy phạm",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0045-ba-cong-adr.md",
    "shortAnswer": "Thêm ba cổng vào check_adr_structure.py. Không thêm mục mới vào template, không đổi tên mục nào. Ba cổng kiểm những thứ đã có chỗ trong template nhưng chưa ai kiểm:",
    "questions": [],
    "outOfScope": [
      {
        "what": "Chép bất kỳ tệp nào từ hai repo tham chiếu (skill, template, script, CSS)",
        "why": "Cả hai là fork; hve-core là MIT và architecture-decisions là Apache-2.0, nhưng repo này không có tệp LICENSE và check_license_table.py đang canh một bảng license riêng. Nhập tệp MIT vào một repo chưa có license là tự tạo nghĩa vụ pháp lý chưa được PO quyết",
        "owner": "PO + C-ADR45-c"
      },
      {
        "what": "Nhập MADR v4.0.0 hay Y-Statement",
        "why": "Xem §2 phương án B — đổi định dạng 44 tệp, mất mục đặc thù repo",
        "owner": "PO, nếu sau này muốn C-ADR45-d"
      },
      {
        "what": "supersedes / superseded-by hai chiều",
        "why": "Hiện 0 ADR bị thay thế ⇒ cổng sẽ xanh vĩnh viễn, tức không kiểm gì. Bật khi có ADR đầu tiên thật sự bị thay thế",
        "owner": "Lần đầu có ADR bị supersede"
      },
      {
        "what": "Quy trình làm việc nhánh/PR/issue kiểu fx-dev-cycle",
        "why": "Repo này đã có quy ước nhánh + PR trong AGENTS.md; thêm quy trình thứ hai là tạo hai nguồn hướng dẫn đá nhau",
        "owner": "—"
      },
      {
        "what": "Cổng chặn merge khi ADR thiếu nội dung",
        "why": "Đây là cảnh báo trong CI, không phải chặn merge. Chặn merge sẽ đỏ toàn bộ 41 ADR ngay lập tức — cùng logic Q-ADR44-b",
        "owner": "C-ADR45-b"
      },
      {
        "what": "Đo \"chất lượng\" của phương án bị loại",
        "why": "Không đo được bằng regex. Cổng chỉ kiểm có nội dung, không kiểm nội dung trung thực. Người review vẫn là người duy nhất biết bảng đó có bịa không",
        "owner": "—"
      }
    ],
    "unmeasured": [],
    "weight": 7,
    "priority": {
      "level": "High",
      "why": "còn 7 thứ chưa đóng"
    },
    "points": 7,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-24",
    "blocking": false
  },
  {
    "id": "ADR-0034",
    "title": "Hồ sơ sandbox cho game bên thứ ba",
    "status": "Proposed",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0034-ho-so-sandbox-cho-game-ben-thu-ba.md",
    "shortAnswer": "Thay một thuộc tính cứng sandbox=\"allow-scripts\" bằng hồ sơ khai báo được cho từng game, để studio xin đúng quyền mình cần thay vì tất cả nhận cùng một mức. Hồ sơ là dữ liệu, không phải mã: mỗi game có một danh sách quyền, và permissionsPolicy() sinh header từ danh sách đó.",
    "questions": [],
    "outOfScope": [
      {
        "what": "Hồ sơ theo phiên bản build thay vì theo game",
        "why": "Hiện đổi quyền = sửa GAME_CATALOG, không có bước duyệt riêng",
        "owner": "Q-ADR34-b"
      },
      {
        "what": "Thực thi storage",
        "why": "Nó chỉ là tên khai báo ý định, không có hiệu lực",
        "owner": "Q-ADR34-c"
      },
      {
        "what": "Sandbox cách ly thật (VM/container)",
        "why": "Xem ADR-0039 (Hermes/e2b) — khác tầng",
        "owner": "—"
      }
    ],
    "unmeasured": [
      "Chưa kiểm: trình duyệt thật có tôn trọng từng quyền trong hồ sơ không. jsdom không thực",
      "Chưa chạy: một game thật xin camera để xem nó có bị chặn đúng không."
    ],
    "weight": 6,
    "priority": {
      "level": "High",
      "why": "còn 6 thứ chưa đóng"
    },
    "points": 6,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0035",
    "title": "OpenRouter cho lớp ra quyết định: nhà cung cấp thứ hai, không phải quan toà",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0035-openrouter-cho-decisions-api.md",
    "shortAnswer": "POST /api/alpha/decisions — cùng bộ primitive noul/choice/score mà decisions.mjs đã dùng cho Gemini — Lớp thứ hai cho cùng một việc: đọc P0x-signoff.md, trả phân bố, không trả văn xuôi",
    "questions": [
      {
        "id": "Q-ADR35-a",
        "text": "PO có muốn bật seam này không, hay để mã tồn tại nhưng không dùng?"
      },
      {
        "id": "Q-ADR35-b",
        "text": "Ngưỡng 0.8/0.5 có đúng cho score 4 bậc (muc_do_san_sang) không? §4 cho thấy đổi ngưỡng làm hai cách lệch nhau nhiều hơn"
      },
      {
        "id": "Q-ADR35-c",
        "text": "Có cần đo hiệu chỉnh trên tệp signoff thật (có nhãn người) trước khi tin bất kỳ dải nào không?"
      }
    ],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 4,
    "priority": {
      "level": "Medium",
      "why": "còn 4 thứ chưa đóng"
    },
    "points": 4,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0036",
    "title": "Hai nguồn e2b: một chỗ meta bị sai, một chỗ contract thiếu — không phải chỗ để thêm agent",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0036-hai-nguon-e2b-agent-va-contract.md",
    "shortAnswer": "Hai nguồn này không dạy MetaPump cách làm agent. Khoản đóng góp thật của chúng hẹp hơn và cụ thể hơn: một chỗ meta của repo này đang SAI, một chỗ contract đang THIẾU.",
    "questions": [
      {
        "id": "Q-ADR36-a",
        "text": "~~Có làm phép kiểm license theo mẫu NC/SA thay vì tên repo viết cứng (§1.3) không?~~ Đã làm — xem §7.1"
      },
      {
        "id": "Q-ADR36-b",
        "text": "Có thêm ràng buộc thứ tự gate P01→P06 (§2) không, hay để người ký tự chịu trách nhiệm?"
      },
      {
        "id": "Q-ADR36-c",
        "text": "3 route production (§3) vào openapi.yaml ngay, hay chờ chốt hình dạng Play SDK?"
      }
    ],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 4,
    "priority": {
      "level": "Medium",
      "why": "còn 4 thứ chưa đóng"
    },
    "points": 4,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0033",
    "title": "Play SDK + Xsolla sandbox: giống tên Poki, không giả vờ là Poki",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0033-play-sdk-va-xsolla-sandbox.md",
    "shortAnswer": "\"Áp Xsolla SDK vào dự án theo Poki portal SDK\" — Không có SDK JavaScript cho web game. SDK 3 là native (iOS/Android/Unity/Windows). Đường web duy nhất là Pay Station: server tạo token → mở payment UI",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [
      "Chưa kiểm: chưa có giao dịch Xsolla thật nào chạy. Sandbox không có khoá sandbox của",
      "Chưa chạy: luồng hoàn tiền / chargeback. REQ-M5-009 cấm fiat giai đoạn 1, nên đây là"
    ],
    "weight": 3,
    "priority": {
      "level": "Medium",
      "why": "còn 3 thứ chưa đóng"
    },
    "points": 3,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0037",
    "title": "awesome-ai-sdks: danh sách đó không có LICENSE, và đó mới là điều đáng ghi",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0037-awesome-ai-sdks-khong-co-license.md",
    "shortAnswer": "Câu hỏi tưởng là *\"danh sách SDK này dạy được gì\"*. Nhưng thứ đáng ghi nhất lại là trạng thái license của chính nó — và trạng thái đó khác với repo anh em mà ADR-0036 vừa ghi.",
    "questions": [
      {
        "id": "Q-ADR37-a",
        "text": "~~Có thay risky bằng phép kiểm đọc cột license (bắt NC/SA và \"không có LICENSE\") không?~~ Đã làm — xem §5.1"
      },
      {
        "id": "Q-ADR37-b",
        "text": "~~Repo có nên có luật: *mọi repo trong bảng license phải có LICENSE xác định được, hoặc ghi rõ \"không có\"*?~~ Đã trả lời một phần — đo 25 repo, thêm luật 5; phần còn mở xem §5.2"
      }
    ],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 3,
    "priority": {
      "level": "Medium",
      "why": "còn 3 thứ chưa đóng"
    },
    "points": 3,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0011",
    "title": "Lập trường pháp lý: bond là quyền kinh tế có điều kiện, không phải chứng khoán; không marketing lợi nhuận",
    "status": "chưa chốt. Blocking cho GA.",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0011-legal-posture.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Critical",
      "why": "tài liệu tự khai có mục \"blocking\""
    },
    "points": 1,
    "assignee": null,
    "updatedAt": null,
    "blocking": true
  },
  {
    "id": "ADR-0016",
    "title": "License compliance: thay Redis 8, MinIO, Grafana",
    "status": "Proposed — blocking S2",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0016-license-compliance.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Critical",
      "why": "tài liệu tự khai có mục \"blocking\""
    },
    "points": 1,
    "assignee": null,
    "updatedAt": null,
    "blocking": true
  },
  {
    "id": "ADR-0017",
    "title": "Nâng Anchor 0.30.1 → 0.32.x và cập nhật toolchain",
    "status": "Proposed — cần quyết trước S6",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0017-anchor-version.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0018",
    "title": "Mức bảo vệ tài liệu: overlay watermark trước, pixel-burn sau",
    "status": "Proposed — chờ chủ dự án quyết",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0018-document-drm-posture.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0023",
    "title": "Chính sách tuyên bố \"đầu tiên\": phân loại, điều kiện, và cưỡng chế bằng CI",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0023-chinh-sach-tuyen-bo-dau-tien.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-21",
    "blocking": false
  },
  {
    "id": "ADR-0024",
    "title": "Sản phẩm lợi suất là dòng riêng, tách hẳn khỏi launchpad",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0024-san-pham-loi-suat-tach-roi.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-22",
    "blocking": false
  },
  {
    "id": "ADR-0025",
    "title": "\"Game9K Foundation\" làm sản phẩm lợi suất: không, và vì sao",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0025-game9k-foundation-san-pham-loi-suat.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-22",
    "blocking": false
  },
  {
    "id": "ADR-0026",
    "title": "nccasia/agent-sdk (PreAct) áp dụng vào quy trình Dev: một phần, có điều kiện",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0026-agent-sdk-preact-quy-trinh-dev.md",
    "shortAnswer": "Áp dụng được — nhưng không phải \"cài SDK rồi dùng\".",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-22",
    "blocking": false
  },
  {
    "id": "ADR-0027",
    "title": "Game mẫu đầu tiên của Starter Kit: đua khủng long tất định",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0027-starter-kit-game-mau-dua-khung-long.md",
    "shortAnswer": "Game mẫu đầu tiên là đua khủng long 4 làn, nhưng kết quả tính trước từ seed — không realtime — Chỉ học ý tưởng từ 10 repo tham khảo; không copy dòng code nào",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-22",
    "blocking": false
  },
  {
    "id": "ADR-0028",
    "title": "Học cơ chế chấm từ mã nguồn mở của Arena: hai việc làm ngay, hai việc phải hỏi PO",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0028-hoc-co-che-cham-tu-arena-open-source.md",
    "shortAnswer": "Làm ngay hay hỏi PO? — ✅ Làm ngay — chỉ thêm trường, không đổi quyền",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0029",
    "title": "Dùng Gemini Decisions API cho gate P0x: một công cụ đọc, không phải người ký",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0029-gemini-decisions-api-cho-gate.md",
    "shortAnswer": "Ra 2026-11-11. Chấm câu hỏi đóng trên văn bản/ảnh/audio/video/PDF, trả xác suất đã hiệu chỉnh, 0 output token — Đọc tệp P0x-signoff.md và nói chỗ nào chưa chắc",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Medium",
      "why": "còn 1 thứ chưa đóng"
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0030",
    "title": "Học Proactive-Co-Creator: biến mục còn mở thành câu hỏi đóng",
    "status": "Proposed — chờ PO ký",
    "open": true,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0030-proactive-co-creator-cho-muc-con-mo.md",
    "shortAnswer": "presence_in_prompt: false = thứ *được giả định*, không phải *được nói ra*. Và câu hỏi làm rõ luôn có options — PRD-game9k.md §11 — 11 mục chưa đóng, 2 trong đó BLOCKING",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 1,
    "priority": {
      "level": "Critical",
      "why": "tài liệu tự khai có mục \"blocking\""
    },
    "points": 1,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": true
  },
  {
    "id": "ADR-0038",
    "title": "OpenRouter cho Game9K (không phải cho gate): đọc bản nộp, không duyệt bản nộp",
    "status": "Accepted cho §3 (PO quyết 2026-11-23, Q-ADR38-b) — đã hiện thực",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0038-openrouter-cho-game9k.md",
    "shortAnswer": "Câu hỏi: *\"OpenRouter có giúp áp dụng cho Game9K?\"* — Game9K là sản phẩm, không phải quy trình gate.",
    "questions": [
      {
        "id": "Q-ADR38-a",
        "text": "~~Có làm phần §3 (đọc bản nộp) không?~~ Đã làm — xem §9"
      },
      {
        "id": "Q-ADR38-b",
        "text": "~~Gửi manifest + changelog + danh sách đường dẫn sang bên thứ ba có chấp nhận được không?~~ PO trả lời: CÓ (2026-11-23). Ba loại dữ liệu đó là toàn bộ phạm vi được gửi; xem §9.2"
      },
      {
        "id": "Q-ADR38-c",
        "text": "~~Có thêm test *\"chỉ game-handoff.mjs được gán approved\"* (§5.1) không?~~ Đã làm — portal/test/game-handoff-invariant.test.mjs, 5 test, đã phá thử cả 5"
      }
    ],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 3,
    "priority": {
      "level": "Low",
      "why": "đã ký, còn việc phụ"
    },
    "points": 3,
    "assignee": "Project Owner (Lê Xuân Khánh)",
    "updatedAt": "2026-11-18",
    "blocking": false
  },
  {
    "id": "ADR-0001",
    "title": "Modular phase loop: P01–P03 lặp lại theo module, không chạy một lần cho toàn sản phẩm",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0001-modular-phase-loop.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0002",
    "title": "Bốn program Solana tách theo vòng đời tiền, không phải một program lớn",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0002-four-programs.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0003",
    "title": "Non-custodial: server không bao giờ giữ khoá, người dùng ký mọi giao dịch",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0003-non-custodial.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0004",
    "title": "Guest-first: chơi được không cần ví, nâng cấp không mất tiến trình",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0004-guest-first.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0005",
    "title": "Permissioned launch giai đoạn 1: chỉ studio tier Silver+ được mở bond",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0005-permissioned-launch.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0006",
    "title": "Token-2022 extensions: TransferHook + PermanentDelegate (chỉ escrow), không NonTransferable",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0006-token2022-extensions.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0007",
    "title": "Program upgrade policy: multisig 4/7 + timelock 48h, immutable sau 90 ngày",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0007-program-upgrade-policy.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0008",
    "title": "Redis Streams thay Kafka cho event bus (giai đoạn 1)",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0008-redis-streams.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0009",
    "title": "ClickHouse cho raw event; Postgres là nguồn sự thật cho tiền",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0009-clickhouse-olap.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0010",
    "title": "Indexer viết bằng Rust (Yellowstone gRPC), không dùng Python/Node",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0010-rust-indexer.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0012",
    "title": "Modular monolith (NestJS) trước, tách service chỉ khi có lý do đo được",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0012-modular-monolith.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0013",
    "title": "Single-region primary ở giai đoạn 1; chấp nhận RTO 30 phút",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0013-single-region.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0014",
    "title": "Chaos testing thủ công trước GA, tự động hoá sau GA",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0014-chaos-testing.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0015",
    "title": "Chọn open-source stack: tự viết core, không fork portal",
    "status": "Accepted (chờ ký)",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0015-opensource-stack.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": null,
    "updatedAt": null,
    "blocking": false
  },
  {
    "id": "ADR-0019",
    "title": "Portal đóng góp mở: tự viết, không fork",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0019-portal-khong-fork.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": "Project Owner",
    "updatedAt": "2026-11-19",
    "blocking": false
  },
  {
    "id": "ADR-0020",
    "title": "backlog.md là nguồn duy nhất; GitHub Issues và portal là bản chiếu",
    "status": "Accepted",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0020-backlog-single-source.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": "Project Owner",
    "updatedAt": "2026-11-21",
    "blocking": false
  },
  {
    "id": "ADR-0021",
    "title": "BuildDiff dùng Jaccard toàn cục + vế content_files_added",
    "status": "Accepted (PO chốt Q1–Q6; Q1+Q2 → yp-1.6/yp-1.7, Q4–Q6 → yp-1.8)",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0021-builddiff-toan-cuc.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": "Project Owner",
    "updatedAt": "2026-11-21",
    "blocking": false
  },
  {
    "id": "ADR-0022",
    "title": "Danh mục thể loại đóng, ngưỡng θ_D7,C neo top-25%, và chính sách công bố",
    "status": "Accepted (PO chốt Q4–Q6, 2026-11-21)",
    "open": false,
    "href": "https://github.com/khanhlegood3/MetaPump/blob/main/docs/08-adr/ADR-0022-the-loai-cong-bang.md",
    "shortAnswer": "",
    "questions": [],
    "outOfScope": [],
    "unmeasured": [],
    "weight": 0,
    "priority": {
      "level": "Low",
      "why": "đã ký, không còn việc"
    },
    "points": 0,
    "assignee": "Project Owner",
    "updatedAt": "2026-11-21",
    "blocking": false
  }
];

export const WORK_STATS = {
  "adrTotal": 45,
  "adrAccepted": 19,
  "adrOpen": 26,
  "adrQuestions": 53,
  "outOfScope": 24,
  "unmeasured": 14,
  "decisionQuestions": 0,
  "blocking": 6
};
