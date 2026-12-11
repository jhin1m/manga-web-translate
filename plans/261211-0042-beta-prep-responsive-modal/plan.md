---
title: "Tách repo + chuẩn bị beta kín: trần đăng ký, responsive toàn bộ, kiểm thật Modal, đo chi phí/trang"
description: "Đợt A-Z: LICENSE AGPL, repo private nối upstream, SIGNUP_MAX_USERS, responsive mọi màn kể cả editor, chạy thật đường GPU Modal qua tunnel, pnpm cost-report, runbook beta ở repo private."
status: in-progress
priority: P1
branch: main
tags: [feature, frontend, infra, business]
created: 2026-12-11
---

# Tách repo + chuẩn bị beta kín

Hợp đồng đã chốt với user (11/12/2026). Chưa deploy thật lên VPS/tên miền.

## Done means

1. Việc dở (cụm Chạy) commit trên main public; typecheck, test, biome xanh. — **xong** (1d174db, 0353700, 6636a84)
2. LICENSE AGPL-3.0-only, mục License trong README.md + README.vi.md, trường license trong manifest. — **xong** (3e3d324)
3. Repo private `jhin1m/manga-web-translate-cloud` có đủ lịch sử, clone `../manga-web-translate-cloud` có remote
   `upstream` (chặn push), `docs/cloud/README.md` ghi quy tắc một chiều. — **xong** (1f0c0f7)
4. `SIGNUP_MAX_USERS`: tài khoản vượt trần bị từ chối bằng mã lỗi riêng, trang đăng nhập báo đủ suất (vi + en),
   `/healthz.signup` phản ánh, `create-user` vẫn chạy, có test. — [phase-01](./phase-01-signup-cap.md)
5. Mọi màn dùng được ở 390×844 cảm ứng, không cuộn ngang; editor thao tác khối chữ và công cụ bằng chạm; project e2e
   `mobile` chạy luồng chính tới xuất; e2e desktop vẫn xanh (trừ lỗi có sẵn `block-panel.spec.ts:317`).
   — [phase-02](./phase-02-responsive-app.md), [phase-03](./phase-03-responsive-editor.md)
6. Đường Modal chạy thật qua tunnel tạm: 1 chương ≥ 5 trang dịch xong, container tự tắt, ledger có dòng GPU + LLM.
   — [phase-04](./phase-04-modal-cost.md)
7. `pnpm cost-report` in chi phí trung bình/trang; số đo thật ghi vào `docs/benchmarks`. — phase-04
8. Runbook beta ở repo private (VPS nhỏ + Modal, `.env` mẫu, gợi ý VPS). — [phase-05](./phase-05-beta-runbook.md)
9. Review độc lập sạch, merge vào main public + push, label issue đúng, không sót process/worktree/tunnel.

## Phases

| # | Phase | Nhánh / worktree | Phụ thuộc | Status |
|---|-------|------------------|-----------|--------|
| 1 | Trần đăng ký + responsive màn đăng nhập | `feat/signup-cap` | — | Completed (gộp 7dd3cf4) |
| 2 | Responsive các màn ngoài editor (trừ màn đăng nhập) | `feat/responsive-app` | — (đợt 2, khi phase 1 xong) | Completed (gộp e423059) |
| 3 | Responsive editor + màn chương | `feat/responsive-editor` | — | Completed (gộp f14e912; sửa sau review: 03c2d2a, 1816415, 31227c1, 7206be4, cf3b30a) |
| 4 | Modal thật + cost-report | `feat/modal-cost-report` | — | In progress: gộp 48d28c3 + 7e8a408; đường Modal đã chạy thật trên CPU, lượt GPU L4 chờ thẻ Modal + key Anthropic mới |
| 5 | Runbook beta (repo private) | repo private | phase 1, 4 | Completed (repo private 1cb4641, 7515131) |
| 6 | Review độc lập + merge | main | 1–5 | Completed: review sạch sau 5 lượt, merge PR #8 |

## Quy ước chung cho mọi phase

- Breakpoint: điện thoại `max-width: 767px`, tablet `768px–1199px`. Desktop giữ nguyên như hiện tại.
- Spec e2e điện thoại đặt tên `*.mobile.spec.ts` (project `mobile` trong `apps/web/playwright.config.ts`).
- Lệnh nặng (typecheck toàn repo, test API, e2e, build) chạy qua khoá chung:
  `lockf /private/tmp/claude-501/s/187672730855/scratchpad/atoz/heavy.lock nice -n 10 <lệnh>`.
  E2E dùng chung DB `mtl_test_e2e` nên không được chạy song song.
- Chuỗi giao diện mới có cả `vi.json` và `en.json`. Không tính năng nào chỉ dùng được bằng chuột phải.
- Commit conventional, không nhắc AI, không ghi mã phase/plan trong code hay commit.
