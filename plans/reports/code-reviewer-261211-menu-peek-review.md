# Review bản sửa M1: menu ⋯ bị giới hạn chiều cao trên điện thoại để lộ nửa mục cuối (PR #8, `integrate/beta-prep`), 11/12/2026

Người review: code-reviewer. Review độc lập, chỉ đọc, không sửa code của nhánh.

- **Phạm vi:** `git diff e2ebf7d..integrate/beta-prep -- . ':!plans'`, HEAD `cf3b30a`. Gồm 3 file:
  `apps/web/src/features/chapter/context-menu.tsx`, `apps/web/e2e/chapter-editor.mobile.spec.ts`, `docs/editor.md`.
- **Commit:** `bac2c02` (fix), `913e012` (test), `a758831` (docs), `30d309e` (báo cáo), `cf3b30a` (merge).
- **Lỗi gốc:** M1 trong `plans/reports/code-reviewer-261211-landscape-menu-review.md`.

## Kết luận

**M1 đã hết thật. Không có lỗi chặn.** Có 2 vấn đề nhỏ, không chặn, do chính bản sửa tạo ra (L1, L2).

- **Ở mọi chiều cao từ 212 đến 392px** (bề ngang 667 và 568) mà menu phải cuộn, với cả 6 loại menu đã đo:
  - Mục cuối còn thấy luôn hiện 41–59% chiều cao. Code cũ hiện từ 5% đến 100%, có 18–45 mức sai mỗi menu.
  - Menu không đè dải. Dưới tâm ⋯ vẫn là ⋯. Mục đang focus hiện trọn.
  - Mỗi mục cao 44px. Trang không cuộn. Không có request ghi, không có lỗi trang.
- **Desktop, tablet và điện thoại dọc:** số đo giống hệt code cũ ở 4 viewport (1920×1080, 900×700, 844×390, 390×844).
  So từng số, gồm vị trí, chiều cao, `scrollTop`, mục được focus và Shift+F10 rồi ↓.
- **Menu không bị giới hạn chiều cao** (ví dụ ≥ 374px với menu 5 mục): giống hệt code cũ.
- **Test mới không phải test ma:** đỏ trên `src` của `e2ebf7d` với 22 mức sai, xanh trên HEAD.
- **L1 (thấp, không chặn):** ở màn rất thấp, `innerHeight` ≤ 211px, menu chỉ cao 28px. Mục đang focus chỉ lộ 9%, trong
  khi code cũ hiện trọn mục đó.
- **L2 (thấp, không chặn):** trong dải 4px ngay dưới mức menu vừa đủ chỗ, code cũ hiện trọn mọi mục, chỉ hụt 1–4px lề
  dưới. Code mới cắt nửa mục cuối thật dù không còn mục nào khuất. Test mới lại đòi đúng hành vi này.

## Bằng chứng đã chạy

**Môi trường:**
- Hai worktree tạm, tách khỏi nhánh, đều ở `cf3b30a`. Worktree `base` lấy `apps/web/src` từ `e2ebf7d` và giữ spec của HEAD.
- Project `mobile` (Pixel 7, cảm ứng, DPR 2.625). Mọi lượt e2e chạy qua `heavy.lock` với `nice -n 10`, sau khi lượt e2e
  toàn bộ của worktree tích hợp đã nhả khoá.
- Cả hai worktree đã gỡ. Không còn tiến trình nào nghe ở cổng 8797 hoặc 5181. Không đụng 8787, 8788, 5180 hay DB `mtl`.
  Worktree tích hợp vẫn sạch.

**File và log còn giữ:**
- Probe: `/private/tmp/claude-501/s/187672730855/scratchpad/pk/zz-pk-probe.mobile.spec.ts`
- Mô phỏng thuần (cùng công thức với `peekHeight` và đoạn focus):
  `/private/tmp/claude-501/s/187672730855/scratchpad/pk/sim/sim.mjs`, cùng thư mục có `sim2.mjs` và `sim3.mjs` (thử
  các đề xuất sửa).
- Log, đều trong `/private/tmp/claude-501/s/187672730855/scratchpad/pk/`:
  - `head-landscape.log`, `base-landscape.log`
  - `head-probe.log`, `base-probe.log`
  - `head-typecheck.log`, `head-biome.log`, `run.status`

| Kiểm tra | Kết quả |
|---|---|
| `-g "phone landscape"` trên HEAD (4 test cũ và test quét mới) | 5/5 xanh |
| Cùng lệnh trên `src` của `e2ebf7d` | 4 test cũ xanh. **Test quét mới đỏ**, 22 mức sai. Ví dụ menu ảnh gốc: 318–326 "Đưa xuống cuối" hiện 82–100%, 330–334 "Xoá ảnh 1" hiện 9–18%. Menu trang: 274–282 "Bỏ chỉnh sửa tay trang 1" hiện 82–100%. |
| `pnpm --filter @mtl/web typecheck` (HEAD) | exit 0 |
| `npx biome check` hai file code và spec | exit 0 |

**Quét chiều cao bằng probe.** Bề ngang 667: bước 2px, từ 196 đến 392. Bề ngang 568: bước 4px. Mỗi mức đo, cho từng mục:
phần đang hiện trong menu, mục được focus, thứ nằm dưới tâm ⋯, đáy menu so với đầu dải, và `scrollTop` của trang.

| Menu (cách mở) | Số mức phải cuộn, 212–392 | Phần mục cuối còn thấy, HEAD | Code cũ: số mức ngoài 25–75% | Lỗi khác trên HEAD |
|---|---|---|---|---|
| Ảnh gốc 5 mục, ⋯ ảnh 1 (focus mục 3 "Xuống 1") | 81 (667), 41 (568) | 41–59% | 45 | không |
| Ảnh gốc 5 mục, nhấn giữ ảnh 3 (`contextmenu` có toạ độ) | 81, 41 | 41–59% | 40 | không |
| Ảnh gốc 5 mục, chuột phải ảnh 2 | 81 | 41–59% | 40 | không |
| Trang 4 mục (có sửa tay), ⋯ trang 1 | 59, 30 | 41–59% | 29 | không |
| Trang 3 mục, ⋯ trang 1 | 37 | 41–59% | 18 | không |
| Trang 2 mục, nhấn giữ trang 2 | 0 (chỉ bị giới hạn ở 196) | không áp dụng | không áp dụng | không |

- Ở mọi mức, đáy menu luôn bằng đầu dải − 4. `maxHeight` luôn ≤ `room`, nên menu không bao giờ đè dải. Đọc code cũng
  thấy vậy: `peekHeight` chỉ trả `room` hoặc `mid + frame` với `mid ≤ clip`, và `top = keep.top − 4 − maxHeight`.
- Ví dụ ở 667×320: menu cao 160px thay vì 176. "Đưa xuống cuối" hiện 50% và "Xoá ảnh 1" nằm ngay dưới.
- Mô phỏng thuần, bước 1px từ 150 đến 400, cho ra đúng các ranh giới mà probe đo được.

**Bàn phím** ở 667×320, 640×300, 568×320, 667×260, 667×220 và 667×344. Mở bằng Enter trên ⋯ rồi bấm ↓ ×4, ↑, End, Home,
↑:
- Mục được focus luôn hiện trọn.
- Trang không cuộn, menu không đóng, không có request ghi.
- Khi mở, menu cuộn để "Xuống 1" hiện trọn và mục kế lộ 50%. Ví dụ ở 667×260: `scrollTop` 44, các mục hiện
  `[0.09 F F 0.50 -]`.

**Chạm:**
- Vuốt bắt đầu ngay trên mục đang bị cắt nửa: menu cuộn tới cuối và vẫn mở, không bấm nhầm mục, không ghi gì.
- Chạm chủ ý vào phần đang hiện của mục đó ("Đưa xuống cuối"): gửi `PUT` thứ tự rồi đóng menu, đúng như thiết kế.

**Đọc code:**
- **Gốc toạ độ:** `offsetTop` của mục tính từ mép trong viền trên của menu, vì menu `position: fixed` nên là
  `offsetParent`. `clip = room − frame` dùng cùng gốc đó.
- **Viền ở DPR lẻ:** `frame` cộng `clientTop`, là số đã làm tròn, với `borderBottomWidth`. Ở DPR lẻ, phần chênh dưới
  0.3px. Probe chạy ở DPR 2.625 xác nhận các số trên.
- **Mục cao khác nhau:** phép tính lấy `offsetTop` và `offsetHeight` thật của từng `:scope > button`. Menu không có
  separator, mọi phần tử con đều là `button`, nhãn để `white-space: nowrap`. Vì vậy mục có chiều cao khác 44px không làm
  sai phép tính.
- **Focus mục đầu:** `focus({ preventScroll: true })` chỉ cuộn bên trong menu khi mục đầu bật được chưa hiện trọn.
  - Desktop và tablet không có `maxHeight`, nên nhánh cuộn không bao giờ chạy. Probe xác nhận `scrollTop` 0 và focus giống
    code cũ.
  - `move()` (↑/↓/Home/End) không đổi.
- **Sự kiện cuộn:** gán `el.scrollTop` sinh sự kiện `scroll` có `target` nằm trong menu, nên listener đóng menu bỏ qua.

---

## Vấn đề

### L1. [Thấp, không chặn] Màn rất thấp (`innerHeight` ≤ 211px): menu chỉ còn 28px và mục đang focus chỉ lộ 9%

**Chỗ:**
- `apps/web/src/features/chapter/context-menu.tsx:50-53`: `peekHeight` được phép chọn điểm giữa của mục **đầu tiên**.
- `apps/web/src/features/chapter/context-menu.tsx:115-118`: đoạn cuộn lúc focus giả định menu cao ít nhất một mục rưỡi.

**Khi nào xảy ra:** khi `room` nằm trong khoảng 33–67px, tức đầu dải ở 45–79px:
- `peekHeight` trả `26 + 2 = 28px`, chỉ đủ cho nửa mục 1.
- Đoạn focus đặt `scrollTop = next.mid − clientHeight`. Với `clientHeight` 26 < 44, mục đang focus bị đẩy gần hết ra
  ngoài.

**Đo được** (đầu dải = `innerHeight` − 132):

| `innerHeight` | HEAD | Code cũ |
|---|---|---|
| 196–210 (667), 196–208 (568) | Menu 28px. Mục focus ("Xuống 1", "Đưa lên đầu", "Dịch lại trang 1"…) hiện 9%, mục kế hiện 50%. Không thấy trọn mục nào. | Menu 52–66px. Mục focus hiện trọn, mục kế lộ 5–36%. |
| ≥ 212 | Đạt (xem bảng trên). | Có lỗi M1. |

- Mô phỏng cho thấy dải lỗi mới là 177–211px.
- Dưới 190px thì code cũ cũng không hiện trọn được mục nào.

**Hậu quả:**
- Menu vẫn không đè dải, không ghi nhầm, vuốt vẫn tới được mọi mục.
- Nhưng mục đang focus gần như không thấy, và menu trông như một dải 28px bị cắt.
- Chiều cao này hiếm gặp ở bố cục điện thoại: dải 132px gần như chiếm hết màn và canvas còn chưa tới 30px. Nó chỉ xuất
  hiện ở trình duyệt nhúng trong app khi xoay ngang hoặc ở máy 4 inch cũ có thanh công cụ. Vì vậy không chặn beta.
- Test chỉ quét từ 270px trở lên, còn báo cáo của người sửa quét từ 236, nên cả hai không bắt được.

**Đề xuất:** hai dòng, chỉ chạy trong nhánh đã bị giới hạn chiều cao.

```ts
// peekHeight: không bao giờ cắt nửa mục đầu (menu phải còn ít nhất một mục trọn).
if (mid <= clip && item !== el.firstElementChild) half = mid;
// Hiệu ứng focus: đừng cuộn quá đỉnh mục đang focus.
el.scrollTop = Math.min(first.offsetTop, next ? next.offsetTop + next.offsetHeight / 2 - el.clientHeight : el.scrollHeight);
```

- Với hai dòng này, mô phỏng ở 196px cho: menu cao 52px, "Xuống 1" hiện trọn, mục kế lộ 14%.
- Ở 190–211px, mục đang focus luôn hiện trọn. Đổi lại, mục kế chỉ lộ 0–48%: thấp như vậy thì không còn chỗ cho cả một
  mục trọn lẫn nửa mục.
- Hành vi ở 212–392 giữ nguyên (`sim/sim3.mjs`).

### L2. [Thấp, không chặn] Dải 4px mà code cũ đã hiện trọn mọi mục: code mới vẫn cắt nửa mục cuối thật

**Chỗ:** `apps/web/src/features/chapter/context-menu.tsx:47-53`.

**Nguyên nhân:**
- Khi đường cắt rơi vào phần lề dưới (padding 4px và viền 1px), mục cuối thật đã hiện trọn, `seen` > 1.
- Vòng lặp vẫn chọn điểm giữa của mục cuối thật và hạ chiều cao xuống đó.

**Đo được:**

| Menu | Dải `innerHeight` | Code cũ | HEAD |
|---|---|---|---|
| Ảnh gốc 5 mục | 370–373 | `[F F F F F]`, menu 226–228px | `[F F F F 0.50]`, menu 204px |
| Trang 4 mục | 326–329 | `[F F F F]` | `[F F F 0.50]` |
| Trang 3 mục | 282–285 | `[F F F]` | `[F F 0.50]` |
| Trang 2 mục | 238–241 | `[F F]` | `[F 0.50]` (theo mô phỏng) |

**Hậu quả:**
- Mục cuối thật, chẳng hạn "Xoá ảnh n" hay "Ẩn trang n", bị cắt nửa, dù không còn mục nào khuất. Người dùng phải vuốt mới
  thấy trọn mục đó.
- Phần chạm được của nó chỉ còn 22px.
- Không mất dữ liệu.

**Test:**
- Test mới coi trạng thái hiện 100% là sai. Trên code cũ, mức "370: Xoá ảnh 1 hiện 100%" được tính vào 22 mức sai.
- Vì vậy test đang khoá đúng hành vi này.

**Đề xuất:**
- Đầu `peekHeight`: nếu `last.offsetTop + last.offsetHeight <= clip` thì `return room`.
- Trong `menuPeek` của test: chấp nhận `seen` = 1 khi mục đó là mục cuối cùng của menu.
- Mô phỏng `sim/sim3.mjs` cho thấy cách sửa này chỉ đổi đúng 4 dải 4px kể trên, các mức khác ở 212–392 giữ nguyên.

### Ghi chú, không cần sửa

- **Báo cáo của người sửa ghi chưa chính xác.** `plans/reports/fix-m1-261211-1322-menu-last-item-peek.md` ghi "mục cuối còn
  thấy luôn hiện đúng 22/44px".
  - Thực tế là 41–59%: code giữ nguyên `room` khi mục đã hiện 40–60%. Ví dụ ở 667×300 và 667×344, mục đó hiện 18/44px.
  - Code comment và `docs/editor.md` ghi "khoảng một nửa", đúng với code.
- **Test chỉ phủ một cách mở.** Test e2e chỉ quét ⋯ ở bề ngang 667, chiều cao 270–390, bước 4.
  - Nhấn giữ, chuột phải và bề ngang 568 chưa có test riêng, nhưng dùng chung `ContextMenu` và đã được probe xác nhận.
  - Không bắt buộc thêm test.
- **Câu "Vì vậy" trong docs đứng sai chỗ.** Trong `docs/editor.md`, câu "Vì vậy chạm thêm vào chỗ cũ chỉ đóng menu" giờ
  đứng sau câu về làm tròn chiều cao, nên đọc như thể làm tròn là lý do. Thực ra lý do là menu không đè dải. Có thể chuyển
  câu này lên trước câu làm tròn. Đây chỉ là chuyện câu chữ.

## Việc nên làm

1. Không cần làm gì trước khi merge. M1 đã hết và không có lỗi chặn.
2. Nếu muốn dọn hẳn, sửa L1 và L2 cùng lúc, vì cả hai nằm trong `peekHeight` và đoạn focus:
   - L1: 2 dòng.
   - L2: 1 dòng code, 1 dòng test.
   - Mở rộng test quét xuống 200px.

Status: DONE
Summary: M1 đã hết. Ở 212–392px, bề ngang 667 và 568, cả 6 loại menu (⋯, nhấn giữ, chuột phải; ảnh gốc và trang), mục cuối còn thấy luôn hiện 41–59%, không đè dải, focus hiện trọn. Desktop, tablet và điện thoại dọc giống hệt code cũ. Test mới đỏ trên `e2ebf7d` (22 mức) và xanh trên HEAD.
Concerns/Blockers: không có lỗi chặn. L1 (thấp): ở `innerHeight` ≤ 211px menu chỉ cao 28px và mục focus chỉ lộ 9%, kém hơn code cũ. L2 (thấp): ở dải 4px mà code cũ hiện trọn mọi mục, code mới cắt nửa mục cuối thật, và test khoá hành vi này.
