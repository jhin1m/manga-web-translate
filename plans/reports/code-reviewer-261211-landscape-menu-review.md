# Review bản sửa B1 + L1: menu ⋯ trên điện thoại xoay ngang thấp (PR #8, `integrate/beta-prep`), 11/12/2026

Người review: code-reviewer. Review độc lập, chỉ đọc, không sửa code của nhánh.

- **Phạm vi:** `git diff 8665f47..integrate/beta-prep -- . ':!plans'`. Diff gồm 6 file, +269 / −25, HEAD `7206be4`.
- **Commit:** `68fb85c` (fix), `379f2ee` (test), `40e38a3` (docs), `ac578e1` (báo cáo), `7206be4` (merge).
- **Lỗi gốc:** B1 và L1 trong `plans/reports/code-reviewer-261211-n1-review.md`.
- **Breakpoint, xác định từ code:** `PHONE_QUERY = "(max-width: 767px)"` trong `apps/web/src/features/editor/use-media.ts:7`.
  Media query CSS của màn chương cũng là `max-width: 767px`.
  - Bố cục điện thoại: 667×320, 740×304, 640×300, 568×320, 390×844, 375×667.
  - Bố cục tablet (768–1199px, dải trang là cột bên phải, `keepClear` = `null`): 844×390, 932×430.

## Kết luận

**B1 đã hết thật. Bản sửa không gây lỗi chặn nào. Có 1 vấn đề không chặn do chính bản sửa tạo ra (M1), và 1 lỗi có từ
trước ở bố cục tablet, nằm ngoài phạm vi (I1).**

- **Ở mọi viewport điện thoại đã đo, kể cả khi quét chiều cao từ 236 đến 392px:**
  - Menu không còn đè dải hay ⋯.
  - Dưới tâm ⋯ luôn là chính ⋯.
  - Chạm ⋯ lần nữa chỉ đóng menu và không ghi gì.
- Trên code cũ, cùng thao tác đó gửi `PATCH … {"skip":"user"}`.
- **Desktop, tablet và điện thoại dọc:** vị trí và chiều cao menu giống hệt code cũ ở 14 trạng thái đã đo.
- **Cuộn trong menu:** vuốt, kể cả vuốt quá cuối, không làm menu đóng và không bấm nhầm mục.
- **Bàn phím:** ↑/↓/End/Home luôn cuộn tới mục đang focus, mục đó hiện trọn.
- **Cỡ mục menu:** mọi mục trên điện thoại cao 44px.
- **Test:** 4 test mới đỏ trên code cũ, nên không phải test ma.
- **M1 (không chặn):** ở một dải chiều cao, mục cuối bị khuất hoàn toàn mà không để lại dấu hiệu nào. 667×320 nằm trong
  dải đó: menu ảnh gốc trông như chỉ có 4 mục di chuyển, không thấy "Xoá ảnh n" đâu.
- **I1 (có từ trước, ngoài phạm vi bản sửa này):** ở 932×430, bố cục tablet, ví dụ iPhone Pro Max xoay ngang:
  - Menu ⋯ của trang thấp nhất bị kẹp lên và đè ⋯.
  - Chạm ⋯ lần nữa gửi `POST /translate`, tức "Dịch lại trang".
  - Code cũ cho kết quả giống hệt.

## Bằng chứng đã chạy

**Môi trường probe:**
- Hai worktree tạm, tách khỏi nhánh, đều ở `7206be4`. Worktree `base` lấy `apps/web/src` từ `8665f47` và giữ nguyên spec
  của HEAD.
- Project `mobile` (Pixel 7, cảm ứng). Mọi lượt chạy đều qua `heavy.lock` và `nice -n 10`.
- Cả hai worktree đã gỡ. Không còn tiến trình nào nghe ở cổng 8797 hoặc 5181.
- Không đụng tới 8787, 8788, 5180 hay DB `mtl`. Worktree tích hợp vẫn sạch.

**File và log còn giữ:**
- Probe:
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/zz-lm-probe.mobile.spec.ts`
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/zz-lm-probe2.mobile.spec.ts`
- Log:
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/head-probe.log`
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/base-probe.log`
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/head-landscape.log`
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/base-landscape.log`
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/head-probe2.log`
  - `/private/tmp/claude-501/s/187672730855/scratchpad/lm/base-probe2.log`
- Ảnh chụp: `/private/tmp/claude-501/s/187672730855/scratchpad/lm/shots/src-667x320.png`, `src-667x326.png` và
  `src-667x300.png`, cùng thư mục.

| Kiểm tra | Kết quả |
|---|---|
| 4 test mới `-g "phone landscape"` trên HEAD | 4/4 xanh |
| Cùng 4 test chạy trên `src` của `8665f47` | **4/4 đỏ**. Ảnh gốc: "đáy menu 238 > đầu dải 188 / 168", "menu che Thao tác ảnh 1". Trang: "đáy menu 194 > đầu dải 188 / 168". Kết luận: test không phải test ma. |
| Lượt e2e toàn bộ trên HEAD `7206be4` (`atoz/int5-e2e.log`) | 148 passed, 3 failed: `block-panel:317`, `click-budget:43`, `full-flow:16`. Đúng 3 test desktop đã fail từ trước. Cả 24 test mobile đều xanh. |
| `pnpm --filter @mtl/web typecheck` (HEAD) | exit 0 |
| `npx biome check apps/web/src apps/web/e2e/chapter-editor.mobile.spec.ts` | exit 0 |

**Hình học ở các viewport.** Chương nháp 5 ảnh, ảnh 1 đang mở. Chạm ⋯, đo, rồi chạm ⋯ lần nữa.

| Viewport | Bố cục | Menu (y) | Dải (y) | `maxHeight` | Dưới tâm ⋯ | Chạm ⋯ lần 2 (HEAD) | Code cũ |
|---|---|---|---|---|---|---|---|
| 667×320 | điện thoại | 8–184 | 188– | 176px | ⋯ | đóng, không ghi | `PATCH {"skip":"user"}` |
| 740×304 | điện thoại | 8–168 | 172– | 160px | ⋯ | đóng, không ghi | PATCH skip |
| 640×300 | điện thoại | 8–164 | 168– | 156px | ⋯ | đóng, không ghi | `PATCH {"skip":"user"}` |
| 568×320 | điện thoại | 8–184 | 188– | 176px | ⋯ | đóng, không ghi | PATCH skip |
| 390×844 | điện thoại dọc | 478–708 | 712– | không có | ⋯ | đóng, không ghi | giống hệt |
| 375×667 | điện thoại dọc | 301–531 | 535– | không có | ⋯ | đóng, không ghi | giống hệt |
| 844×390 | tablet | 136–306, mở bằng chuột phải (dải ảnh gốc trên tablet không có ⋯) | cột phải | không có | không áp dụng | không áp dụng | giống hệt |
| 932×430 | tablet | 136–306 | cột phải | không có | không áp dụng | không áp dụng | giống hệt |

**Dải trang, menu 4 mục (có sửa tay):**
- Ở cả 4 viewport thấp, menu nằm sát trên dải, khe 4px. Chạm ⋯ lần 2 chỉ đóng menu, không ghi.
- Ở 390×844, 375×667, 844×390 và 932×430, menu giống hệt code cũ.

**Quét chiều cao ở bề ngang 667px**, mỗi 2px từ 236 đến 392:
- Ở mọi mức, đáy menu = đầu dải − 4 và dưới tâm ⋯ là ⋯.
- Ở mọi mức, mỗi mục cao 44px.
- Menu chỉ bị giới hạn chiều cao khi cần: dưới 374px với menu 5 mục, dưới 330px với menu 4 mục. Từ các mức đó trở lên,
  `maxHeight` rỗng và menu giống hệt code cũ.

**Bàn phím ở 640×300.** Focus ⋯ rồi Enter. Menu mở, focus vào "Xuống 1", mục bật đầu tiên.

| Phím | Mục được focus | Hiện trọn trong menu |
|---|---|---|
| ↓ | "Đưa xuống cuối" | có, `scrollTop` 26 |
| ↓ | "Xoá ảnh 1" | có, `scrollTop` 74 |
| ↓ (quay vòng) | "Xuống 1" | có |
| ↑ | mục trước đó | có |
| End | mục cuối | có |
| Home | mục đầu | có |

- Menu không đóng ở bất kỳ phím nào.
- `document.scrollingElement.scrollTop` giữ ở 0.
- Không có request ghi.

**Cuộn bằng chạm** (`synthesizeScrollGesture`, nguồn `touch`):
- Cử chỉ bắt đầu ngay trên mục "Xuống 1", vuốt 400px, nhiều hơn hẳn phần bị khuất (74px).
  - Menu vẫn mở và cuộn tới cuối.
  - Không có click, không có request ghi.
- Vuốt ngược lại: menu vẫn mở.
- Sau đó chạm chủ ý vào "Xoá ảnh 1": gửi đúng `PATCH {"skip":"user"}` và menu đóng. Mục bị khuất vẫn dùng được sau khi
  cuộn tới.

**Menu chuột phải ở 640×300** (chuột phải vào ảnh 2): menu cũng được lật lên và giới hạn chiều cao (8–164, `maxHeight`
156px), không đè dải.

**Menu ⋯ ở thanh trên** (`ContextMenu` không có `keepClear`):
- Ở 640×300, menu có 2 mục, nằm ở 52–150, không bị giới hạn chiều cao.
- Ở desktop 1920×1080 và tablet 900×700, vị trí và chiều cao giống hệt code cũ.

**Đọc code:**
- **Đường điện thoại** (`context-menu.tsx:71-77`):
  - `room = max(0, keep.top − 12)`.
  - `top = keep.top − 4 − min(height, room)`.
  - Vì vậy đáy menu luôn bằng `keep.top − 4`.
  - `box-sizing: border-box` là toàn cục (`styles/tokens.css:55-59`), nên `maxHeight` đã gồm padding và viền. Menu không
    lấn xuống dải.
- **Desktop và tablet:** `keepClear` là `null` khi không phải điện thoại (`source-rail.tsx:256`, `page-rail.tsx:233`).
  - Nhánh mới không bao giờ chạy và `top` tính đúng như công thức cũ.
  - Chiều cao đo được bằng `r.height + scrollHeight − clientHeight`. Khi menu không bị tràn, giá trị này bằng `r.height`.
  - `flex: none` chỉ có tác dụng khi khung bị giới hạn chiều cao, nên không đổi gì ở nơi khác. Class `.cw-ctx-menu` chỉ
    có `ContextMenu` dùng.
- **Listener `scroll`** (bắt ở pha capture) bỏ qua cuộn có `target` nằm trong menu.
  - `overscroll-behavior: contain` chặn cuộn tràn ra trang, nên không có lần cuộn ngoài nào làm menu đóng.
  - Probe vuốt quá cuối đã xác nhận điều này.

---

## Vấn đề

### M1. [Trung bình, không chặn] Ở một dải chiều cao, mục cuối bị khuất mà không có dấu hiệu nào: 667×320 không thấy "Xoá ảnh n"

**Chỗ:** `apps/web/src/features/chapter/context-menu.tsx:73-75`.
- Menu được cắt đúng bằng `room`, không quan tâm đường cắt rơi vào chỗ nào của mục.
- Thanh cuộn trên điện thoại là dạng nổi, chỉ hiện khi đang cuộn.
- Hệ quả: khi đường cắt rơi gần ranh giới giữa hai mục, menu trông như đã đủ mục.

**Đo được** (quét ở bề ngang 667px, xem thêm ảnh chụp):

| `innerHeight` | Menu ảnh gốc (5 mục) | Menu trang 4 mục (có sửa tay) |
|---|---|---|
| 300 | Mục 4 hiện 18/44px, chữ bị cắt rõ. **Có dấu hiệu.** | Mục 4 hiện 18px. Có dấu hiệu. |
| 314–326 | Mục 4 hiện 32–44px, đủ chữ. "Xoá ảnh n" khuất hoàn toàn. Menu trông như chỉ có 4 mục di chuyển. **Không có dấu hiệu.** | Hiện đủ hoặc gần đủ. |
| 328–338 | "Xoá ảnh n" hiện 2–12px, chỉ là mép trên của mục, chưa thấy chữ. Gần như không có dấu hiệu. | Không bị giới hạn chiều cao. |
| 270–282 | Mục 4 và mục 5 khuất. | Mục 3 hiện đủ chữ, "Ẩn trang n" khuất. Không có dấu hiệu. |

- Viewport 667×320 của chính báo cáo lỗi nằm trong dải 314–326: mục 4 "Đưa xuống cuối" hiện đủ chữ (38/44px), còn "Xoá
  ảnh 1" không lộ chút nào.
- Ảnh `src-667x320.png` và `src-667x326.png` cho thấy menu trông như hoàn chỉnh. Ảnh `src-667x300.png` thì thấy rõ chữ
  bị cắt.

**Hậu quả:**
- Không gây mất dữ liệu, và bất biến an toàn của B1 vẫn giữ.
- Nhưng ở các chiều cao này, người dùng điện thoại xoay ngang khó tìm ra thao tác xoá ảnh gốc (hoặc "Ẩn trang" ở mức thấp
  hơn).
- Cách duy nhất để thấy mục đó là vuốt thử trong một menu trông như không cuộn được, hoặc xoay dọc máy.
- Ưu tiên của dự án là "cơ bản dễ dùng", nên nên sửa trước beta nếu rẻ.
- **Test không bắt được:** `scrollMenuToLast` cuộn bằng cử chỉ rồi mới kiểm, nên test ở 667×320 vẫn xanh.

**Đề xuất (nhỏ, chỉ trong nhánh đã giới hạn chiều cao, desktop và tablet không đổi):** chọn một trong hai cách.

1. **Làm tròn mức giới hạn** để mục cuối còn thấy luôn bị cắt khoảng một nửa. Mọi mục trong một menu cao bằng nhau (44px
   trên điện thoại):

   Phác thảo, đặt trong nhánh `height > room`:

   ```ts
   const btn = el.querySelector<HTMLElement>("button");
   const item = btn?.offsetHeight ?? 44;
   const lead = el.clientTop + (btn?.offsetTop ?? 0); // viền + padding trên trước mục đầu (5px)
   const rows = (room - lead) / item;                 // số hàng thấy được, có phần lẻ
   const frac = rows - Math.floor(rows);
   maxHeight = frac < 0.3 || frac > 0.7 ? lead + (Math.floor(rows - 0.3) + 0.5) * item : room;
   top = keep.top - 4 - maxHeight;
   ```

   - Kết quả ở 667×320: 159px, mục 4 bị cắt một nửa.
   - Kết quả ở 667×326: 159px.
   - `maxHeight` luôn ≤ `room`, nên menu vẫn không bao giờ đè dải.
2. **Thêm dấu hiệu "còn nữa"** khi `maxHeight` có giá trị, ví dụ một dải mờ hoặc bóng ở mép dưới (`mask-image` hoặc
   `box-shadow inset`). Dấu hiệu ẩn đi khi đã cuộn tới cuối.

**Thêm e2e:** ở 667×326 (hoặc 667×320), khi menu đang bị giới hạn chiều cao, kiểm mục thấy cuối cùng chỉ hiện từ 25% đến
75% chiều cao của nó.

### I1. [Có từ trước, ngoài phạm vi bản sửa, không chặn bản sửa này] Bố cục tablet 932×430: menu ⋯ của trang thấp đè ⋯, chạm lại gửi "Dịch lại trang"

**Probe:**
- Chương 6 trang, viewport 932×430. Đây là bố cục tablet: rộng ≥ 768px, nhưng thực tế là cỡ iPhone Pro Max xoay ngang.
- Chạm trang thấp nhất còn hiện trọn, là trang 4. Chờ 600ms, chạm ⋯ "Thao tác trang 4".

**Kết quả:**
- ⋯ ở y 320–344. Menu bị kẹp lên ở y 316–422 (`top = innerHeight − height − 8`), đè lên ⋯.
- Dưới tâm ⋯ là **"Dịch lại trang 4"**.
- Chạm ⋯ lần nữa để đóng thì gửi `POST /api/chapters/:id/translate {"page_ids":[…]}`.

**So với code cũ:** `src` của `8665f47` cho kết quả giống hệt, nên đây không phải lỗi do bản sửa gây ra.
- Ở 844×390, với trang 3, menu nằm dưới ⋯ (y 264–370) và không đè.
- Trên tablet, mục menu cao 32px và ⋯ cao 24px, dù thiết bị cảm ứng. Kích cỡ này cũng có từ trước.

**Vì sao ngoài phạm vi:**
- Phạm vi đã chốt cho bản sửa là "desktop và tablet giữ nguyên".
- Phạm vi hỗ trợ điện thoại là mọi màn rộng ≤ 767px.

**Vì sao vẫn nên báo:**
- Đây cùng loại lỗi với B1: menu che chính nút mở nó.
- Thao tác gây lỗi chỉ cần 2 lần chạm.
- Lệnh bị gửi là dịch lại trang, tốn lượt AI.

**Theo suy luận từ code, chưa chạy:**
- Desktop dùng đúng nhánh kẹp đó khi ⋯ nằm trong khoảng 110px cuối màn.
- Nhấp chuột vào ⋯ để đóng ở desktop cũng có thể trúng mục menu.

**Đề xuất (việc riêng, cần chủ dự án quyết vì đổi hành vi tablet):**
- Khi không phải điện thoại, truyền `keepClear = anchor` (chính nút ⋯ hoặc thumbnail). Như vậy menu lật lên trên ⋯ thay
  vì đè lên nó.
- Nhánh giới hạn chiều cao vừa thêm đã lo được trường hợp phía trên thiếu chỗ.

### L1. [Thấp, không cần làm] Không có chiều cao tối thiểu

`room` không có mức sàn. Tính từ số đo (dải bắt đầu ở `innerHeight − 132`, khung menu 10px):

| `innerHeight` | Điều xảy ra |
|---|---|
| < ~198px | Không thấy trọn được một mục nào |
| < ~154px | Khung 10px của menu lấn xuống dải tối đa 6px |

Không có điện thoại nào cho kích cỡ này, kể cả xoay ngang. Báo cáo fix cũng đã nêu điều này. Quét đến 236px, menu vẫn
dùng được: thấy 1 mục trọn và 2 nửa mục, focus tự cuộn tới mục bật đầu tiên. Chỉ ghi nhận.

---

## Đã kiểm, không có vấn đề

- **B1:** đã hết ở cả 6 viewport điện thoại, ở cả hai dải, với chạm ⋯ hai lần và chuỗi 4 lần chạm cách nhau 450ms. Không
  có request ghi.
- **Cuộn trong menu làm menu tự đóng:** không xảy ra, kể cả khi vuốt quá cuối hay vuốt bắt đầu trên một mục.
- **Bàn phím không tới được mục bị khuất:** không xảy ra. ↑/↓/End/Home và quay vòng đều đưa mục vào tầm nhìn. Tab đóng
  menu như thiết kế.
- **Mục menu < 44px trên điện thoại:** không có, ở mọi chiều cao đã quét. `flex: none` giữ mỗi mục ở 44px.
- **Desktop và tablet đổi hành vi:** không. 14 trạng thái đo trên HEAD và trên code cũ giống hệt nhau. Lượt e2e toàn bộ
  chỉ có 3 lỗi desktop đã có từ trước.
- **Menu khác dùng chung component:**
  - Menu chuột phải trên điện thoại cũng lật lên và giới hạn chiều cao đúng.
  - Menu ⋯ thanh trên không đổi.
  - Không component nào khác dùng `.cw-ctx-menu`.
- **Test:**
  - 4 test mới đỏ trên code cũ và xanh trên code mới.
  - Phần tách helper (`sourceFiles`) giữ đúng hành vi của test N1 cũ.
  - `trackWrites` bắt mọi request khác GET, trừ `/lock`.
  - Khoảng trống còn lại của test là M1.
- **Docs và comment (L1 cũ):**
  - Đã bỏ chữ "luôn" trong `docs/editor.md:373-376` và comment đầu của 3 file.
  - Câu mới khớp với hành vi đo được.
  - Không còn câu "luôn mở phía trên" nào khác trong `docs/` hay `apps/web/src`.
- **Fact-check báo cáo fix `ac578e1`:** khớp với probe.
  - Số đo menu: 8–184 / 8–168 / 8–164.
  - Test đỏ trên code cũ.
  - Desktop và tablet giữ nguyên.
  - Ngưỡng "dưới khoảng 190px" chênh không đáng kể so với tính toán của tôi (~198px).

## Việc nên làm

1. **(Trung bình, không chặn) M1:** làm tròn `maxHeight` để mục cuối còn thấy luôn bị cắt khoảng một nửa, hoặc thêm dấu
   hiệu "còn nữa". Kèm e2e ở 667×326.
2. **(Việc riêng, cần chủ dự án quyết) I1:** trên bố cục tablet và desktop, cho menu ⋯ của dải trang tránh chính nút ⋯
   (`keepClear = anchor`).
3. **(Không cần làm) L1:** chỉ ghi nhận.

## Câu hỏi còn mở

- Điện thoại cỡ lớn xoay ngang rơi vào bố cục tablet, vì rộng ≥ 768px: iPhone 14 là 844×390, Pro Max là 932×430. Ở bố
  cục này vẫn có loại lỗi B1 (I1), mục menu chỉ cao 32px và ⋯ chỉ cao 24px. Beta có coi các cỡ này là "tablet, giữ
  nguyên" không?

Status: DONE_WITH_CONCERNS
Summary: B1 đã hết thật: ở mọi viewport điện thoại (667×320, 740×304, 640×300, 568×320 và hai cỡ dọc), menu ⋯ không đè dải hay ⋯, chạm lại chỉ đóng menu, không ghi gì. Cuộn và bàn phím dùng được, mục cao 44px, desktop và tablet giống hệt code cũ, test mới đỏ trên code cũ. Không có lỗi chặn.
Concerns/Blockers: M1 (không chặn): ở `innerHeight` khoảng 314–338px, trong đó có 667×320, mục "Xoá ảnh n" bị khuất mà không có dấu hiệu nào. I1 (có từ trước, ngoài phạm vi): ở bố cục tablet 932×430, menu ⋯ của trang thấp đè ⋯, chạm lại gửi "Dịch lại trang".
