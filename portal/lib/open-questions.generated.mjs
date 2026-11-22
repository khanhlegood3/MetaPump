/**
 * open-questions.generated.mjs — SINH TỰ ĐỘNG, đừng sửa tay.
 *
 * Nguồn: docs/01-requirements/PRD-game9k.md §11
 * Sinh bởi: node scripts/gen_portal_data.mjs
 *
 * Vì sao phải sinh: Vercel không upload docs/ (.vercelignore). Portal không đọc
 * được PRD ở production. Bản này chỉ chứa 11 mục §11 — KHÔNG toàn văn PRD.
 *
 * Sửa PRD §11 rồi chạy lại generator. `--check` trong CI sẽ đỏ nếu quên.
 */
export const OPEN_QUESTIONS = {
  "source": "docs/01-requirements/PRD-game9k.md §11",
  "items": [
    {
      "id": "A-01",
      "state": "gia_dinh",
      "owner": "PO",
      "impact": "toàn bộ",
      "text": "Người dùng sẵn sàng chơi trong iframe có ad, không cần app",
      "clarifications": [
        {
          "id": "A-01",
          "slot": "owner",
          "question": "Ai là người quyết \"A-01\"?",
          "options": [
            "PO",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "A-01",
          "slot": "deadline",
          "question": "\"A-01\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "A-01",
          "slot": "fallback",
          "question": "Nếu \"A-01\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "A-02",
      "state": "can_xac_nhan",
      "owner": "PO + Finance",
      "impact": "M9",
      "text": "Creator VN chấp nhận nhận USDC on-chain thay vì chuyển khoản",
      "clarifications": [
        {
          "id": "A-02",
          "slot": "owner",
          "question": "Ai là người quyết \"A-02\"?",
          "options": [
            "PO",
            "Finance",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "A-02",
          "slot": "deadline",
          "question": "\"A-02\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "A-02",
          "slot": "fallback",
          "question": "Nếu \"A-02\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "A-03",
      "state": "can_xac_nhan",
      "owner": "Legal",
      "impact": "M3",
      "text": "Có thể dùng API tương thích Poki mà không vi phạm điều khoản của Poki",
      "clarifications": [
        {
          "id": "A-03",
          "slot": "owner",
          "question": "Ai là người quyết \"A-03\"?",
          "options": [
            "Legal",
            "PO",
            "Founder"
          ]
        },
        {
          "id": "A-03",
          "slot": "deadline",
          "question": "\"A-03\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "A-03",
          "slot": "fallback",
          "question": "Nếu \"A-03\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "A-04",
      "state": "gia_dinh",
      "owner": "PO",
      "impact": "M6",
      "text": "Player chấp nhận thời gian vest 30 ngày cho reward",
      "clarifications": [
        {
          "id": "A-04",
          "slot": "owner",
          "question": "Ai là người quyết \"A-04\"?",
          "options": [
            "PO",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "A-04",
          "slot": "deadline",
          "question": "\"A-04\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "A-04",
          "slot": "fallback",
          "question": "Nếu \"A-04\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-01",
      "state": "blocking",
      "owner": "Founder",
      "impact": "gate P01",
      "text": "Ai là Product Owner chính thức?",
      "clarifications": [
        {
          "id": "Q-01",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-01\"?",
          "options": [
            "Founder",
            "PO",
            "Legal"
          ]
        },
        {
          "id": "Q-01",
          "slot": "deadline",
          "question": "\"Q-01\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-01",
          "slot": "fallback",
          "question": "Nếu \"Q-01\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-02",
      "state": "mo",
      "owner": "Founder + Legal",
      "impact": "tokenomics",
      "text": "Có phát hành `$MPUMP` ở GA Phase 1 hay chỉ dùng USDC + điểm off-chain?",
      "clarifications": [
        {
          "id": "Q-02",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-02\"?",
          "options": [
            "Founder",
            "Legal",
            "PO"
          ]
        },
        {
          "id": "Q-02",
          "slot": "deadline",
          "question": "\"Q-02\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-02",
          "slot": "fallback",
          "question": "Nếu \"Q-02\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-03",
      "state": "mo",
      "owner": "Architect",
      "impact": "M5",
      "text": "Curve chạy trên AMM riêng hay Raydium CPMM sau graduate?",
      "clarifications": [
        {
          "id": "Q-03",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-03\"?",
          "options": [
            "Architect",
            "PO",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "Q-03",
          "slot": "deadline",
          "question": "\"Q-03\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-03",
          "slot": "fallback",
          "question": "Nếu \"Q-03\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-04",
      "state": "mo",
      "owner": "Architect",
      "impact": "M1",
      "text": "Có cho phép studio tự host bundle (self-host) ở phase 1?",
      "clarifications": [
        {
          "id": "Q-04",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-04\"?",
          "options": [
            "Architect",
            "PO",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "Q-04",
          "slot": "deadline",
          "question": "\"Q-04\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-04",
          "slot": "fallback",
          "question": "Nếu \"Q-04\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-05",
      "state": "mo",
      "owner": "Compliance",
      "impact": "M9",
      "text": "Ngưỡng KYC cho creator payout?",
      "clarifications": [
        {
          "id": "Q-05",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-05\"?",
          "options": [
            "Compliance",
            "PO",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "Q-05",
          "slot": "deadline",
          "question": "\"Q-05\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-05",
          "slot": "fallback",
          "question": "Nếu \"Q-05\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-06",
      "state": "blocking",
      "owner": "Legal",
      "impact": "Legal",
      "text": "Có cần giấy phép trò chơi điện tử trực tuyến tại VN cho portal?",
      "clarifications": [
        {
          "id": "Q-06",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-06\"?",
          "options": [
            "Legal",
            "PO",
            "Founder"
          ]
        },
        {
          "id": "Q-06",
          "slot": "deadline",
          "question": "\"Q-06\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-06",
          "slot": "fallback",
          "question": "Nếu \"Q-06\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    },
    {
      "id": "Q-07",
      "state": "mo",
      "owner": "PO",
      "impact": "GTM",
      "text": "Có mở cho thị trường ngoài VN/SEA ở phase 1?",
      "clarifications": [
        {
          "id": "Q-07",
          "slot": "owner",
          "question": "Ai là người quyết \"Q-07\"?",
          "options": [
            "PO",
            "Founder",
            "Legal"
          ]
        },
        {
          "id": "Q-07",
          "slot": "deadline",
          "question": "\"Q-07\" phải đóng trước mốc nào?",
          "options": [
            "Trước gate P01",
            "Trước gate P03",
            "Trước cut production",
            "Không đặt hạn"
          ]
        },
        {
          "id": "Q-07",
          "slot": "fallback",
          "question": "Nếu \"Q-07\" không đóng kịp, làm gì?",
          "options": [
            "Chặn gate, không ký",
            "Ký có điều kiện, ghi thành Known Gap",
            "Bỏ mục khỏi phạm vi phase 1"
          ]
        }
      ]
    }
  ],
  "counts": {
    "mo": 5,
    "can_xac_nhan": 2,
    "gia_dinh": 2,
    "blocking": 2,
    "dong": 0,
    "khong_ro": 0
  },
  "blocking": [
    "Q-01",
    "Q-06"
  ],
  "canXem": [],
  "skipped": 0,
  "disclaimer": "Gợi ý câu hỏi. Chỉ người ở cột Owner mới được đóng mục."
};
