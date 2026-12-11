# Review bản sửa R1: chạm vào ảnh nhỏ ảnh gốc trên điện thoại (PR #8, `integrate/beta-prep`), 11/12/2026

Người review: code-reviewer. Chỉ đọc, không sửa code.

- Phạm vi: `git diff c8e856b..integrate/beta-prep -- . ':!plans'`. Gồm 6 file, +165 / −19, HEAD `1816415`.
- Commit: `b63799b` fix, `e08560a` test, `fc4b02e` docs, `a38bda9` báo cáo, `1816415` merge.
- Lỗi gốc: R1 trong `plans/reports/code-reviewer-261211-fixes-review.md`.

## Kết luận

**R1 đã hết. Không có lỗi chặn merge.** Còn 1 vấn đề **không chặn** (N1) nhưng nên sửa trước beta, vì nó cùng loại với
R1: chạm vào ảnh nhỏ dẫn tới ghi dữ liệu lên server.

- **R1:** chạm 1 lần vào ảnh nhỏ trên điện thoại luôn mở đúng ảnh đó và không gửi request ghi nào. Tôi đã thử lưới 5×5
  điểm trên mỗi ảnh nhỏ (chương nháp 5 ảnh, lần lượt khi ảnh 1, 3, 5 đang mở): không điểm nào trúng nút. Vùng chạm 44×44
  của ⋯ không giao với ảnh nhỏ nào.
- **N1 (không chặn):** ⋯ nằm trong luồng bố cục, nên khi đổi ảnh đang mở thì dải ảnh dời 48px. Kết quả:
  - Chạm đúp vào ảnh nhỏ nằm bên phải ảnh đang mở: lần chạm thứ 2 trúng ⋯ và mở menu.
  - Menu bị kẹp vào mép dưới màn nên đè lên dải ảnh. Lần chạm thứ 3 trúng "Đưa xuống cuối", và thứ tự mới được **lưu lên
    server** (`PUT …/source-files/order`).
  - Không có cách chạm nhầm nào dẫn tới xoá ảnh.
- **Desktop / tablet:** giữ nguyên. DOM chỉ đổi khi là điện thoại (`props.editable && !phone`). Mọi thay đổi CSS nằm
  trong khối `@media (max-width: 767px)` (dòng 1419–1761).
- **i18n vi/en, aria, bàn phím:** đạt.
- **Test:** test mới kiểm đúng chỗ R1, nhưng chưa phủ trường hợp chạm liên tiếp (xem L1).

## Bằng chứng đã chạy

Probe Playwright chạy trong worktree tạm, tách khỏi nhánh, tại `1816415`. Project `mobile` (Pixel 7, 390×844, cảm ứng),
qua `heavy.lock`. File probe còn giữ ở
`/private/tmp/claude-501/s/187672730855/scratchpad/zz-r1-probe.mobile.spec.ts`. Worktree tạm đã gỡ, không còn server nào
ở cổng 8797 / 5181.

| Kiểm tra | Kết quả |
|---|---|
| Lưới 5×5 điểm (0.15…0.85) trên mỗi ảnh nhỏ, lúc đầu và khi ảnh 1 / 3 / 5 đang mở | `[]`: mọi điểm trúng chính ảnh nhỏ đó |
| Vị trí lúc đầu (ảnh 1 đang mở) | Ảnh nhỏ ở x = 53, 157, 213, 269, 325 (44×60, y 720). ⋯ của ảnh 1 ở x 101–145, cách ảnh 4px |
| Lướt sang phải theo toạ độ đo trước (chạm 2, 3, 4, cách 150ms) | Mở đúng 2, 3, 4. Không menu, không request ghi |
| Bàn phím: focus ⋯ rồi Enter | Menu mở, focus vào "Đưa lên đầu", `aria-expanded="true"`. Esc trả focus về "Thao tác ảnh 5" |
| Xoay sang 900×700 khi menu đang mở | Menu đóng (sự kiện `resize`). Hiện lại 5 nút góc "Xoá ảnh n" 24×24, không còn ⋯. Xoay về 390 thì ⋯ hiện lại. Không có `pageerror` |
| Tablet 900×700: lưới điểm | Nút góc chỉ phủ vùng 0.7–0.85 × 0.15–0.3, tức góc trên-phải. Tâm ảnh nhỏ không bị phủ. Code tablet không đổi trong diff |
| `pnpm exec vitest run` cho `messages-parity` và `no-hardcoded-vietnamese` | 7/7 xanh |
| `npx biome check` trên 5 file đã đổi | Sạch |
| `pnpm --filter @mtl/web typecheck` | Sạch |
| Lượt e2e toàn bộ trên HEAD (`atoz/int3-e2e.log`, bắt đầu 11:40:37, 7 giây sau merge `1816415`) | 142 passed, 3 failed. Cả hai test điện thoại liên quan đều xanh: test mới ở dòng 438 và test chính ở dòng 222 (có kiểm dải trang) |
| 3 test fail ở trên | Đều là desktop: `block-panel:317`, `click-budget:43`, `full-flow:16`. Cùng 3 test này fail y hệt trong `int-e2e.log` và `int2-e2e.log`, tức trước bản sửa, nên **không do R1** |

Đọc code:

- `usePhone` dùng `(max-width: 767px)`, trùng breakpoint của CSS.
- Regex `/\/source-files\//` trong test bắt được cả 3 endpoint ghi (`api.ts:147,161,167`: PATCH `:fileId` và PUT
  `order`). Vì vậy kiểm `writes` đủ chặt.
- Vị trí cờ `left: 2px` trùng vị trí cũ `calc(50% - 20px)` khi mục rộng 44px, và vẫn đúng khi mục thành hàng ngang
  (rộng 92px).
- `:has()` đã được dùng ở `home.css` và `drawer.css`, nên không phải phụ thuộc trình duyệt mới thêm vào.

---

## Vấn đề

### N1. [Không chặn, nên sửa trước beta] Chạm 2–3 lần vào ảnh nhỏ: ⋯ trượt vào dưới ngón tay, menu đè dải ảnh, lần chạm thứ 3 đổi thứ tự ảnh và lưu lên server

**Chỗ lỗi:**
- `chapter-workspace.css:1608-1619`: ⋯ là phần tử trong luồng bố cục, nằm cạnh ảnh đang mở.
- `context-menu.tsx:49-57`: menu kẹp vào viewport theo `menuAtElement` (mép dưới của ⋯ + 4px), nên bị đẩy lên và đè
  dải ảnh.

**Probe đo được (chương nháp 5 ảnh, ảnh 1 đang mở):**

1. Chạm vào tâm ảnh 3 tại (235, 750). Ảnh 3 mở, ảnh nhỏ 3 dời từ x 213 về 165, và ⋯ xuất hiện ở x 213–257, **đúng chỗ
   ảnh nhỏ 3 vừa nằm**.
2. 120ms sau, chạm lại đúng chỗ đó: menu "Ảnh 3" mở. Chưa có request ghi.
3. Vị trí các mục menu (x 207–377):

   | Mục | y |
   |---|---|
   | "Xuống 1" | 699–743 |
   | "Đưa xuống cuối" | 743–787 |
   | "Xoá ảnh 3" | 787–831 |

   Dải ảnh nằm ở y 712–787, nên tâm ảnh nhỏ cũ (y 750) nằm dưới "Đưa xuống cuối".
4. Chạm lần thứ 3 cùng chỗ: chạy "Đưa xuống cuối", gửi `PUT …/source-files/order`. Ảnh 3 bị dời xuống cuối, ảnh đang
   mở thành vị trí 5. Nhãn "Ảnh n" đánh lại theo vị trí, nên nhìn số thì không thấy đổi.
5. Menu mở từ ⋯ rồi chạm vào tâm các ảnh nhỏ nằm dưới menu cũng ra `PUT order`:
   - menu của ảnh 1: tâm ảnh nhỏ 2 và 3;
   - menu của ảnh 3 hoặc 5: tâm ảnh nhỏ 4 và 5.

   Lưu ý: lúc đó các ảnh nhỏ này bị menu che, nên người dùng thấy mục menu chứ không thấy ảnh.

**Phạm vi ảnh hưởng:**
- Chỉ xảy ra khi chạm vào ảnh nhỏ nằm **bên phải** ảnh đang mở.
- Chạm sang trái thì ảnh nhỏ không dời, chạm lại chỉ trúng chính nó.
- "Xoá ảnh n" luôn ở hàng cuối menu, sát mép dưới màn, nằm dưới dải ảnh. Vì vậy không có cách chạm nhầm nào dẫn tới
  xoá ảnh. Điều này mới đo ở 390×844.

**So sánh với các bản trước:**

| Bản | Dải ảnh gốc | Dải trang |
|---|---|---|
| `c8e856b` (trước bản sửa) | Chạm 1 lần đã xoá ảnh: tệ hơn nhiều | Vùng chạm ⋯ đã phủ tâm trang đang mở (review lượt 2), nên chạm đúp đã mở menu: **không phải lỗi mới** |
| `dfcf20c` (trước B2) | Chạm vào tâm không bao giờ trúng nút | — |

Vậy N1 là phần còn sót của cách sửa đã chốt, không phải hồi quy so với `c8e856b`.

**Vì sao không chặn:**
- Cần 3 lần chạm nhanh, hoặc chủ động chạm vào vùng menu đang che.
- Hậu quả là đổi thứ tự, không phải xoá.
- Ảnh nhỏ nhảy xuống cuối dải nên người dùng có thể nhận ra, và hoàn tác được bằng cùng menu.

**Vì sao vẫn nên sửa:**
- Đây vẫn là ghi dữ liệu lên server từ thao tác chạm vào ảnh nhỏ. Thứ tự này quyết định thứ tự trang khi bấm "Dịch
  chương".
- Ưu tiên của dự án là ổn định hơn nhiều tính năng.

**Đề xuất sửa (chọn một, hoặc ghép a + c):**
- **(a) Rẻ nhất, sửa luôn phát hiện "menu che ⋯" trong báo cáo fix.** Trong `ContextMenu`, khi `top` sau khi kẹp nhỏ hơn
  mép dưới của `anchor` (tức menu sẽ đè lên nút mở), lật menu lên **trên dải chứa anchor**:
  `top = anchor.closest(".cw-thumbs")?.getBoundingClientRect().top - height - 4`. Khi đó menu không bao giờ phủ ảnh nhỏ
  hay ⋯.
- **(b) Bỏ việc dải ảnh dời chỗ:** đặt ⋯ ở một chỗ cố định, ví dụ cuối dải hoặc trong `.cw-thumbs-head`. Ảnh nhỏ sẽ không
  bao giờ trượt dưới ngón tay.
- **(c) Chặn chạm ma:** bỏ qua `click` trên ⋯ trong khoảng 350–400ms sau khi nút vừa mount.
- **Thêm e2e:** chạm 2 rồi 3 lần vào tâm cũ của một ảnh nhỏ nằm bên phải ảnh đang mở. Kiểm không có request ghi, và
  thứ tự trả về từ API giữ nguyên.

### L1. [Thấp] Test và docs chỉ đúng cho trường hợp chạm 1 lần

- **Test:** sau mỗi lần chạm, test mới đo lại vị trí bằng `boundingBox()` rồi mới chạm tiếp. Vì vậy test không bao giờ
  chạm vào chỗ cũ sau khi dải ảnh đã dời 48px, và không bắt được N1.
- **Docs:** `docs/editor.md` ghi "chạm vào ảnh nhỏ luôn là mở ảnh đó". Câu này chỉ đúng với chạm 1 lần.
- **Cách sửa:** sửa cùng lúc với N1.

---

## Đã kiểm, không có vấn đề

- **Desktop (≥ 1200px):** nút góc Xoá / Khôi phục render y như trước. `upload-chapter` (desktop, dùng nút góc) xanh trong
  lượt e2e toàn bộ.
- **Tablet (768–1199px):** không có CSS riêng cho ảnh nhỏ. Nút góc 24px vẫn ở góc trên-phải và không phủ tâm ảnh (đã đo
  bằng lưới điểm).
- **Dải trang của chương đã dịch trên điện thoại:**
  - ⋯ cũng thành phần tử trong luồng, nằm cạnh ảnh nhỏ, như báo cáo fix đã nêu.
  - `thumbHits` trong test chính xanh: `thumbs: 2`, `acts: ["Thao tác trang 1"]`.
  - Trang ẩn đang mở thì không có ⋯ (`on && !p.skipped`), nên mục giữ dạng cột.
- **Menu:**
  - Xoá ảnh qua ⋯: ảnh vẫn đang mở, ⋯ vẫn mount, focus trả về ⋯.
  - Đổi thứ tự qua ⋯: `refocus` đưa focus về ảnh nhỏ sau khi dải vẽ lại.
  - Bấm ra ngoài: menu đóng ở `pointerdown` và lần chạm vẫn tới phần tử bên dưới.
- **aria:** ⋯ ảnh gốc có `aria-haspopup="menu"`, `aria-expanded` và nhãn "Thao tác ảnh {n}" / "Image {n} actions",
  khớp mẫu của dải trang.
  - Chi tiết nhỏ: `aria-expanded` cũng là `true` khi menu của ảnh đó được mở bằng nhấn giữ (`contextmenu`) trên Android.
    Dải trang cũng làm vậy, nên không coi là lỗi.
- **i18n:** key mới có đủ ở vi và en, và truyền tham số `{n}`. Không có chuỗi tiếng Việt cứng trong code.

## Việc nên làm

1. **(Không chặn, nên làm trước beta) N1:** sửa theo cách (a), cách (a) + (c), hoặc cách (b). Thêm e2e chạm 2–3 lần vào
   chỗ cũ của ảnh nhỏ.
2. **(Thấp) L1:** chỉnh câu trong `docs/editor.md` sau khi sửa N1.

Không cần sửa gì thêm thì mới được merge: R1 đã đóng.

## Câu hỏi còn mở

- Cách (b) đổi vị trí ⋯ trên điện thoại, nên cần người quyết định UX chốt. Cách (a) và (c) không đổi bố cục.

Status: DONE_WITH_CONCERNS
Summary: R1 đã hết: chạm 1 lần vào bất kỳ điểm nào trên ảnh nhỏ đều mở đúng ảnh, không ghi gì; desktop, tablet, i18n và aria/bàn phím đều đạt; lượt e2e toàn bộ trên HEAD chỉ có 3 lỗi desktop đã có từ trước. Còn N1 (không chặn): chạm đúp trúng ⋯ vừa dời tới, lần chạm thứ 3 trúng "Đưa xuống cuối" của menu đang đè dải ảnh và lưu thứ tự mới lên server.
Concerns/Blockers: N1 nên sửa trước beta bằng cách lật menu lên trên dải ảnh và/hoặc chặn chạm ma ngay sau khi ⋯ hiện; không phải lỗi chặn.
