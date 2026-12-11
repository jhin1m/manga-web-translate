# Review lượt 2: các bản sửa lỗi review của PR #8 (`integrate/beta-prep`), 11/12/2026

Người review: code-reviewer, chỉ đọc, không sửa code. Phạm vi: `git diff dfcf20c..integrate/beta-prep -- . ':!plans'`
(24 file, +963 / −147), HEAD `03c2d2a`.

## Kết luận

**Chưa nên merge nguyên trạng: còn 1 lỗi chặn mới, do bản sửa B2 gây ra.**

- **Backend:** cả 3 lỗi (#1, #2, #3) đã hết. Quyết định "tài khoản bị khoá không tính vào trần" làm đúng. Không thấy lỗi
  mới. Test liên quan xanh.
- **Frontend:** B1, N1, N2, N3, N4 và ô Dịch 44px đã hết. B2 đã đạt 44px, nhưng gây ra lỗi mới **R1**: trên điện thoại,
  chạm vào giữa thumbnail ảnh nguồn của chương nháp thì ảnh bị **xoá** (đánh dấu bỏ qua, lưu lên server) thay vì mở ảnh.
- **Desktop (≥ 1200px, chuột):** bố cục giữ nguyên. Hành vi chỉ đổi ở một trường hợp rất hẹp (xem N-a), và thay đổi đó
  đúng với ý định đã ghi trong code.
- Không có chuỗi giao diện mới trong các bản sửa. Biến mới không đặt thì hành vi không đổi. Phản hồi đăng ký không lộ
  thêm gì.

## Trạng thái từng lỗi đã báo

| Lỗi | Trạng thái | Bằng chứng |
|---|---|---|
| BE #1: GET/HEAD vào đường đăng ký trả 500 khi đặt trần | **Đã hết** | `isSignUp` (`apps/api/src/auth.ts:16-17`) chỉ xếp hàng `POST` có path kết thúc bằng `/sign-up/email` (đã bỏ `/` cuối). Đọc better-call 1.4.2 / rou3 0.9.2: không giải mã `%xx`, phân biệt hoa thường, trả 404 với `//`. Vì vậy mọi request tới được endpoint đều khớp `endsWith`, không có đường vòng qua hàng đợi. Test `GET/HEAD … same with and without a cap` xanh. Test chống vượt trần khi đăng ký đồng thời vẫn xanh. |
| Quyết định: tài khoản bị khoá không tính vào trần | **Đúng** | `isSignupFull` thêm `disabled_at is null` (`apps/api/src/lib/system-settings.ts:108-110`). `/healthz.signup` và `signup-status` dùng chung hàm này. Test "khoá 1 tài khoản → open → đăng ký đúng 1 → lại từ chối" xanh. Docs ghi rõ mở khoá lại có thể vượt trần. |
| BE #2: cost-report trộn Mac với Modal | **Đã hết** | Join `usage_ledger.job_id → jobs.dispatch_id`. Dòng `pages` ghi lúc `page.prepare` xong, gắn đúng job prepare (`queue.ts:474`). Claim luôn ghi lại `dispatch_id`, Mac thì đặt null (`queue.ts:258,289`). FK `job_id … on delete set null` khớp với nhóm "Không rõ nơi chạy". GPU/trang chỉ chia cho trang Modal. Có fixture dòng `gpu_seconds` đơn giá 0. Giới hạn còn lại đã ghi trong docs (xem N-c). |
| BE #3: `/drain` trả 500 với chữ ký ngoài ASCII | **Đã hết** | `compare_digest` so bytes (`worker/mtl_worker/dispatch_auth.py:30`). Probe 8 kiểu header (`é`, `\xff`×71, chữ hoa, rỗng, `None`, …): đều 401, không còn ngoại lệ lạ. Header giải mã latin-1 nên không có surrogate làm `.encode()` lỗi. pytest 17/17. |
| FE B1: chụm khi ngón đầu nằm trên khối | **Đã hết** | Đọc Konva 10.9: `stopDrag()` đi đường `only`, chuyển `ready` sang `stopped`, bắn `dragend` rồi `_cancelClick`, nên sau đó không sinh `tap`/`dbltap`. `startDrag` bắn `dragstart` với `startEvent` (chính lần `touchstart` tạo ra việc kéo), nên `duringPinch` đọc đúng `targetTouches` của ngón đó. `_handleMouseDown` đặt `_transforming = true` trước khi bắn `transformstart`, nên `stopTransform()` trong handler có tác dụng. E2E đủ 5 biến thể (ngón trên khối, ngón trên tay nắm) xanh. Probe thêm: sau một lần chụm bị huỷ, kéo khối 1 ngón vẫn dời đúng (+120,67 trang, đúng như tính) và ghi đúng 1 bước lịch sử. Chạm đúp bằng 2 ngón không mở ô sửa chữ. |
| FE B2: vùng chạm < 44px, ⋯ bị bóp | **Đạt 44px, nhưng gây lỗi mới R1** | Ảnh chụp lượt chạy của tôi: thanh trên lúc "Chưa lưu" đủ ‹, Ch.N, cụm Chạy, ⋯; chip nhường chỗ cho chữ trạng thái lưu. Tấm trượt và đầu tấm đều 44px. |
| FE N1: tấm trượt mở giữa lúc kéo | **Đã hết** | `openWhenIdle` đợi nhả hết pointer, hoặc đợi hết kéo / đổi cỡ. Lần nhấn có 2 ngón trên canvas thì không mở. Gỡ listener đủ ở `cancelPending` và khi unmount. E2E 14 mẫu, không mẫu nào mở giữa lúc kéo. |
| FE N2: tooltip rail mất trên laptop cảm ứng | **Đã hết** | `@media (any-hover: hover)`. Trên điện thoại `.cw-tip` là nhãn tĩnh (`chapter-workspace.css:1481`) nên không bị ảnh hưởng. |
| FE N3: ngón thứ ba làm khung nhìn nhảy | **Đã hết** | Khi ngón thứ 3 chạm hoặc khi nhấc một ngón mà còn ≥ 2 ngón, `anchorPinch` đặt lại mốc chụm. Toạ độ ngón đọc ở pha capture của `.ed-canvas`. `wrapRef` luôn có lúc mount, vì component chỉ có 1 nhánh render. |
| FE N4: use-media đăng ký lại mỗi render, tấm trượt mất hiệu ứng | **Đã hết** | `mediaSubscriber` cache theo query. Effect đóng tấm trượt xoá cả `transition` lẫn `transform`. Unit test xanh. |
| FE: ô Dịch bảng Văn bản 44px | **Đã hết** | Điện thoại dùng `ROW_H_PHONE = 52`, desktop giữ 40. Khi đổi breakpoint thì gọi `virt.measure()`. CSS chỉ nằm trong media điện thoại. |

---

## Lỗi mới

### R1. [Blocking] Điện thoại: chạm vào giữa thumbnail ảnh nguồn (chương nháp) là xoá ảnh, không mở ảnh

**Chỗ lỗi:** `apps/web/src/features/chapter/chapter-workspace.css:1606-1623` (commit `e1cb8b6`). Nút thao tác được đặt
trên thumbnail: `apps/web/src/features/chapter/source-rail.tsx:209-218` (nút Xoá / Khôi phục ảnh, hiện trên **mọi**
thumbnail khi `hover: none`) và `page-rail.tsx:199-216` (nút ⋯, chỉ ở trang đang mở).

**Cơ chế:**
- Trên điện thoại, thumbnail 44×60. Vùng chạm trong suốt của `.cw-thumb-act` 44×44 đặt ở `top: -6px; right: calc(50% - 32px)`.
- Vùng này phủ 34×38px góc trên-phải của thumbnail, gồm cả tâm thumbnail. Phần còn bấm được vào thumbnail chỉ còn dải
  10px bên trái và 22px dưới cùng.
- Hình 24px vẽ bằng `::before` nên người dùng không thấy vùng chạm thật to đến đâu.

**Bằng chứng (probe Playwright, project `mobile` 390×844, chương nháp 3 ảnh):**

| | Thumbnail "Ảnh 2" | Nút "Xoá ảnh 2" | `elementFromPoint` tại tâm thumbnail | Chạm vào tâm |
|---|---|---|---|---|
| Sau sửa (`03c2d2a`) | 44×60 tại (109, 720) | 44×44 tại (119, 714) | `BUTTON.cw-thumb-act` "Xoá ảnh 2" | API trả `source_files[1].skip = "user"`; ảnh 2 không được mở (`aria-current` null) |
| Trước sửa (`dfcf20c`) | 40×56 tại (105, 724) | 24×24 tại (121, 728) | `IMG.cw-thumb-img` (thumbnail) | mở ảnh |

- Ảnh 1 và 3 cho kết quả giống ảnh 2.
- Màn chương đã dịch: tâm thumbnail trang đang mở trúng "Thao tác trang 1", tức mở menu. Không hại dữ liệu, nhưng cũng
  là bấm nhầm.

**Mức độ:**
- Màn nháp là màn đầu tiên người dùng điện thoại thấy sau khi tải ảnh lên. Chạm vào thumbnail để xem ảnh là thao tác tự
  nhiên nhất ở đó.
- Mỗi lần chạm như vậy âm thầm đánh dấu ảnh bị xoá, và trạng thái này được lưu lên server. Nếu sau đó bấm "Dịch chương",
  ảnh đó bị bỏ qua.
- Khôi phục được bằng nút ↺, nhưng đây là sửa dữ liệu ngoài ý người dùng do chính bản sửa tạo ra. Điều đó trái nguyên tắc
  "ổn định > tính năng".
- `smallTargets` không bắt được lỗi này, vì nó chỉ đo cỡ, không kiểm vùng chạm có đè lên nhau không.

**Đề xuất sửa:**
- **Cách 1 (gọn nhất):** trên rail ảnh nguồn, đổi nút thao tác thành nút ⋯ mở menu sẵn có (Xoá / Khôi phục / Di chuyển),
  và chỉ hiện ở ảnh đang mở, giống rail trang. Khi đó chạm nhầm chỉ mở menu, không xoá.
- **Cách 2:** đặt vùng chạm 44px của nút ra **ngoài** thumbnail, ví dụ thành một hàng 44px ngay dưới thumbnail trên điện
  thoại. Dải thumbnail sẽ cao thêm.
- **Thêm test:** trong spec điện thoại, với mỗi thumbnail thì `elementFromPoint(tâm)` phải nằm trong chính `.cw-thumb`.
  Chạm vào tâm một ảnh nguồn thì `aria-current` phải chuyển sang ảnh đó, còn `skip` giữ nguyên.

---

## Không chặn (non-blocking)

### N-a. Desktop: bộ hẹn giờ mở panel nay đợi nhả chuột

**Chỗ:** `apps/web/src/features/chapter/chapter-workspace.tsx:401-405`. `openWhenIdle` cũng áp cho nhánh desktop
"khối nằm dưới panel sắp đè".

**Ảnh hưởng:** chỉ đổi khi người dùng nhấp chọn khối nằm dưới chỗ panel, rồi nhấn giữ lại trong vòng 400ms mà không
thành nhấp đúp (tức nhấp rồi kéo ngay):
- Trước: panel mở giữa lúc kéo.
- Nay: panel đợi tới khi nhả chuột.

Thay đổi khớp với ý định đã ghi ("Đang nhấn chuột thì hoãn tới khi nhả"), và báo cáo fix-fe đã nêu. E2E desktop chỉ đỏ
3 ca vốn đã đỏ trên main. **Đề xuất: chấp nhận.** Ghi lại ở đây vì hợp đồng yêu cầu desktop giữ nguyên.

### N-b. Thanh kéo Cắt mép trên điện thoại chỉ cao 24px (lỗi có từ trước)

**Chỗ:** `chapter-workspace.css:910-918`, `role="slider"`.

- Probe trên điện thoại: 2 thanh `top` / `bottom` cao 24px.
- `smallTargets` không bắt được, vì bộ chọn của nó không có `[role=slider]`.
- Có đường thay thế: ô số Trên / Dưới trong tấm trượt Cắt mép, đã cao 44px.

Không phải hồi quy của các bản sửa này. Nếu hợp đồng "mọi vùng chạm ≥ 44px" áp cả cho thanh kéo, nên nới vùng chạm của
nó lên 44px trên điện thoại (dùng `::after` trong suốt), và thêm `[role=slider]` vào `smallTargets`.

### N-c. cost-report: giới hạn còn lại của cách tách theo `dispatch_id` (đã ghi trong docs)

Job chạy lần đầu trên Modal, hết lease, rồi worker Mac nhận lại:
- `dispatch_id` thành null, nên giây GPU của lần chạy Modal (ghi theo giá Modal) bị in ở dòng `Mac`.
- Số tiền đó không vào GPU/trang của Modal.

Tương tự, worker dùng token Modal mà claim không kèm `dispatch_id` cũng bị tính là Mac.

`docs/benchmarks/phase-07-prod.md` đã ghi cả hai trường hợp, và dặn tắt worker Mac khi đo. **Đề xuất nhỏ:** in cảnh báo
khi dòng `Mac` (hoặc "Không rõ") có `gpuUsd > 0`, vì đó là dấu hiệu có tiền Modal bị gán sang chỗ khác.

### N-d. `any-hover` trên tablet có bút hoặc trackpad

Tablet báo `any-hover: hover` (iPad gắn trackpad, máy Android có bút) sẽ giữ tooltip sau khi chạm bằng ngón tay. Hành vi
này giống hệt main trước PR (khi đó tooltip hiện với mọi `:hover`). Điện thoại không bị, vì tooltip ở đó là nhãn tĩnh.
**Chấp nhận.**

### N-e. Runbook beta ở repo private có thể còn ghi sai

Runbook có thể vẫn ghi "tài khoản bị khoá vẫn tính vào trần, muốn nhả suất phải tăng trần". Báo cáo fix-be đã nêu việc
này. `plans/reports/beta-runbook-261211-0959-closed-beta-runbook.md:81` là bản ghi lịch sử, không cần sửa. Cần cập nhật
runbook thật trước khi mở beta.

---

## Đã soát, không thấy lỗi

**Backend**
- **Không đặt `SIGNUP_MAX_USERS`:** không xếp hàng, `isSignupFull` trả về trước khi truy vấn. `/drain` chỉ đổi ở nhánh
  header ngoài ASCII; với chữ ký ASCII, kết quả so bytes giống so str.
- **Không lộ email:** phản hồi đăng ký không đổi. Loại tài khoản bị khoá khỏi bộ đếm không tạo thêm kênh dò mới, vì chỉ
  admin khoá được tài khoản.
- **SQL cost-report:** cột đều có tên bảng đi kèm khi join (test DB thật xanh, không lỗi trùng tên cột). `pages` /
  `gpu_seconds` của mọi job đều có `job_id` (`ledger.ts:122-133`). GPU rỗi có `job_id` null, nhưng không lọt vào `place()`
  vì đã lọc theo `kind`. Không có tác vụ nào xoá job định kỳ; job chỉ mất theo cascade khi xoá chương hoặc trang.
- Đổi shape `CostTotals` không làm hỏng chỗ nào: chỉ `scripts/cost-report.ts` và test dùng, không có đầu ra JSON.

**Frontend**
- Mọi thay đổi CSS nằm trong `max-width: 767px`, trừ `any-hover`.
- Nhánh JS mới chỉ chạy với chạm: `duringPinch` trả false với MouseEvent; `boxGestureCancelling()` chỉ true trong lúc
  `cancelBoxGestures` chạy đồng bộ; listener `pointermove` ở pha capture bỏ qua mọi pointer không phải touch.
- **Trả lại lựa chọn khi chụm:** `startPinch` gọi `select(selectedAtTouch)`. Subscribe của `Workspace` gỡ hẹn giờ, và
  `multiTouch` ngăn mở tấm trượt.
- **Ngón tì lên thanh công cụ:** không bị đếm là chụm, vì `targetTouches` và `canvasTouches` chỉ tính ngón trên canvas.
- **Pointer kẹt:** lần nhấn chính kế tiếp dọn dấu cũ, `pointercancel` được xử lý. Cách này còn chắc hơn cờ
  `pointerDown` cũ.
- **i18n:** các bản sửa không thêm chuỗi giao diện. Test parity vi/en và test không có chuỗi tiếng Việt cứng đều xanh.

## Lệnh đã chạy

Tôi chạy trong một worktree tách rời ở scratchpad (`03c2d2a`), để không chạm worktree integration. Lệnh nặng chạy qua
`lockf …/heavy.lock nice -n 10`.

| Lệnh | Kết quả |
|---|---|
| `vitest run test/signup.test.ts test/cost-report.test.ts test/admin-users.test.ts` (API, DB riêng `mtl_test_api_c6e43c3d`) | 3 file, 43/43 xanh |
| `pnpm --filter @mtl/web --filter @mtl/api typecheck` | sạch |
| `biome check apps/web/src apps/web/e2e apps/api/src apps/api/test scripts` | 473 file, không lỗi |
| `vitest run` use-media, context-panel, `src/i18n` (web) | 7 file, 38/38 xanh |
| `uv run --offline pytest -q tests/test_drain_web.py tests/test_worker_drain.py` | 17/17 xanh |
| Probe `verify()` với 8 kiểu chữ ký | 1 hợp lệ, 7 trả 401, không ngoại lệ lạ |
| Playwright `--project=mobile`: test điện thoại chính (kèm ảnh chụp các bước) | xanh |
| Probe Playwright: tâm thumbnail ảnh nguồn và trang, trước và sau sửa | ra R1 |
| Probe Playwright: kéo 1 ngón sau chụm bị huỷ; chạm đúp 2 ngón | đúng |
| Đọc log e2e toàn bộ của điều phối (`atoz/int2-e2e.log`) | 141 xanh, 3 đỏ. Cả 3 (`block-panel:317`, `click-budget:43`, `full-flow:16`) trùng với `main-check-e2e.log` |

## Môi trường và dọn dẹp

- Đã gỡ worktree scratch (`git worktree remove --force`) và xoá DB `mtl_test_api_c6e43c3d`.
- Các lượt e2e của tôi đều chạy qua khoá, không có lượt nào song song với lượt khác.
- Không đụng các cổng 8787/8788/5180 và DB `mtl`. Không sửa file nào trong worktree integration, ngoài file báo cáo này.

## Câu hỏi còn mở

- Có áp hợp đồng 44px cho thanh kéo Cắt mép (N-b) không, hay ô số Trên / Dưới là đủ?
- Với R1, chọn cách 1 (nút ⋯ mở menu, chỉ ở ảnh đang mở) hay cách 2 (hàng 44px dưới thumbnail)? Đây là quyết định UX nhỏ,
  có thể để bên sửa tự chốt.

Status: DONE_WITH_CONCERNS
Summary: Backend #1–#3 và quyết định tài khoản bị khoá đã sửa đúng, không lỗi mới. Frontend B1, N1–N4 và ô Dịch đã hết. B2 đạt 44px nhưng gây lỗi mới R1 (blocking): trên điện thoại, chạm vào giữa thumbnail ảnh nguồn của chương nháp là xoá ảnh (lưu `skip = "user"` lên server), đã kiểm bằng probe.
Concerns/Blockers: Phải sửa R1 trước khi merge, và thêm test kiểm vùng chạm không đè lên thumbnail. N-a (thay đổi hẹp ở hẹn giờ panel desktop) đề xuất chấp nhận. N-b đến N-e không chặn.
