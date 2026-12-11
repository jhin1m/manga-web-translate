# Review frontend PR #8 (`integrate/beta-prep`): điện thoại / tablet, đăng ký đủ suất

Ngày 11/12/2026. Người review: code-reviewer, chỉ đọc. Phạm vi: `git diff main..integrate/beta-prep -- apps/web docs/editor.md docs/design-guidelines.md`, gồm 45 file, +2243 / −129 dòng.

## Kết luận

**Chưa nên merge.** Có 2 lỗi chặn:

1. **B1.** Đặt ngón đầu lên một khối chữ rồi chụm 2 ngón thì không zoom được, mà khối bị kéo đi và thay đổi được ghi vào lịch sử, sau đó tự lưu.
2. **B2.** Màn chương trên điện thoại không đạt yêu cầu vùng chạm ≥ 44px trong hợp đồng. Nút ⋯, đường duy nhất tới Xuất trên điện thoại, còn bị bóp còn 22px bề ngang khi có thay đổi chưa lưu.

Desktop (≥ 1200px, chuột) giữ đúng như trước. Tôi đã soát từng quy tắc CSS nằm ngoài media query và mọi nhánh JS mới. Chỉ có 1 thay đổi hành vi, ở laptop cảm ứng mà trình duyệt báo sai con trỏ chính (xem N2).

i18n đủ cả `vi.json` lẫn `en.json`, và không có chuỗi cứng mới. Phần đăng ký báo đủ suất đúng với API.

## Phạm vi và cách kiểm

- Đọc toàn bộ diff và code xung quanh: `ChapterCanvas`, `TextLayer`, `TextBoxNode`, `chapter-workspace.tsx`, `chapter-store.ts` và `context-panel.tsx`. Đọc mã nguồn Konva 10.9.0, gồm `Stage._pointerdown/_pointermove/_pointerup/_pointercancel/_pointerleave`, `DragAndDrop` và `Node.stopDrag`.
- Log e2e toàn bộ của nhánh tích hợp (`scratchpad/atoz/int-e2e.log`): 136 xanh, 3 đỏ. Cả 3 đều đã đỏ sẵn trên main (`block-panel:317`, `click-budget:43`, `full-flow:16`).
- Tôi chạy lại:
  - `vitest` cho `context-panel.test.ts`, `visible-viewport.test.ts` và `src/i18n` (có parity vi/en và không chuỗi tiếng Việt cứng): 41/41 xanh.
  - `biome check apps/web/src apps/web/e2e`: sạch.
- **Probe e2e riêng**, không sửa repo:
  - Config Playwright và spec đặt trong `/private/tmp/claude-501/s/187672730855/scratchpad/cr-fe/`. Chạy project mobile Pixel 7 390×844 bằng `lockf …/heavy.lock nice -n 10 ./node_modules/.bin/playwright test --config …/cr-fe/playwright.config.ts` từ `apps/web`. Dùng server e2e cổng 8797/5181, không đụng 8787/8788/5180.
  - Chạm nhiều ngón qua CDP `Input.dispatchTouchEvent`, giống spec của nhánh.
  - Probe nằm ở các file `…/cr-fe/probe/pinch.spec.ts.done`, `sizes.spec.ts.done` và `topbar.spec.ts`.

---

## Chặn merge (blocking)

### B1. Chụm 2 ngón khi ngón đầu nằm trên khối chữ: khối bị kéo đi và lưu thay đổi, canvas không zoom

**Chỗ lỗi:**
- `apps/web/src/features/editor/canvas/ChapterCanvas.tsx:316-322` (`startPinch` chỉ dừng các khối `isDragging()`).
- `ChapterCanvas.tsx:343-346`.
- `apps/web/src/features/editor/canvas/TextBoxNode.tsx:73` (`onTouchStart` chọn khối).
- `apps/web/src/features/editor/canvas/TextLayer.tsx:99`: mọi khối đều `draggable` ở công cụ Chọn.

**Cơ chế:**
1. Ngón A chạm vào khối. Konva tạo phần tử kéo ở trạng thái `ready` từ `touchstart` (`Node._listenDrag`).
2. Ngón B chạm xuống. `startPinch` chạy, nhưng `n.isDragging()` lúc này là `false` vì ngón A chưa di quá `Konva.dragDistance` = 3px. Vì vậy khối không bị dừng kéo.
3. Hai ngón bắt đầu di. `DD._drag` gọi `startDrag` cho khối theo ngón A. Từ lúc đó, `Stage._pointerEventsEnabled()` trả về `false` nên Konva **bỏ mọi `pointermove` của Stage**. `onMove` không chạy, nên nhánh `pinch` cũng không chạy.
4. Kết quả: khối chạy theo ngón A, rồi `dragend` gọi `moveBox` để ghi lịch sử và tự lưu. Khối cũng được chọn qua `onTouchStart`, nên tấm trượt mở ra sau đó.

**Bằng chứng (probe `pinch.spec.ts`):** trang ở mức vừa khung, scale 0.497. Hai ngón dọc, mỗi ngón di 60px ra xa nhau.

| Trường hợp | scale sau | Khối (x, y) trang | Số bước lịch sử |
|---|---|---|---|
| Ngón A đứng yên trên khối rồi B chạm | **0.551** (đúng ra ≈ 1.03) | y **249.4 → 103.9** (kéo 145px trang) | 2 → **3** |
| Ngón A đã di 6px trước khi B chạm | 1.007 (zoom được) | y 249.4 → **237.3** (lệch 12px trang) | 2 → **3** |
| Cả 2 ngón ngoài khối (đối chứng) | 0.622 (đúng tỉ lệ 1.25) | không đổi | 2 → 2 |

**Mức độ:**
- Trang manga đầy bong bóng thoại, và khi đã zoom vào thì khối gần như phủ kín màn. Lúc đó cả chụm lẫn kéo 2 ngón (cách duy nhất để dời canvas khi ngón đầu chạm khối) đều thành dời bong bóng.
- Đây là sửa dữ liệu ngoài ý người dùng, và được tự lưu. Nó trái trực tiếp với hợp đồng "chụm zoom" và nguyên tắc "ổn định > tính năng".
- Ngay cả khi ngón A đã thành trạng thái kéo, `stopDrag()` vẫn **ghi** phần đã dời (dòng 2 của bảng), chứ không bỏ như comment đầu file nói ("bỏ việc ngón đầu đang làm dở").
- `stopTransform()` (dòng 322) cũng vậy: `transformend` gọi `onTransformEnd` và `resizeBox` ghi cỡ đang đổi dở.

**Test không bắt được:** `apps/web/e2e/chapter-editor.mobile.spec.ts:267` chụm tại `freePoint(page, 130)`, tức điểm cách mọi khối ≥ 130px. Spec cố ý né đúng trường hợp lỗi.

`docs/editor.md` (mục "Cảm ứng trên canvas") viết "ngón thứ hai đặt xuống … dừng kéo khối rồi chuyển sang chụm". Câu này chỉ đúng khi khối đã ở trạng thái kéo.

**Đề xuất sửa:**
- **Chặn kéo khi đang chụm.** Trong `TextBoxNode`, thêm `onDragStart`: nếu `e.target.getStage()?.getPointersPositions().length > 1` thì gọi `e.target.stopDrag()`. Konva có xử lý trường hợp dừng ngay trong `dragstart` (`DD._drag`: `if (!node.isDragging()) return;`). Trong `startPinch`, gọi `stopDrag()` cho mọi `.text-box` (cả trạng thái `ready`), chứ không chỉ cho `isDragging()`.
- **Dừng kéo vì chụm thì không ghi gì.** Đánh dấu node (VD `node.setAttr("pinchCancel", true)`). Trong `onDragEnd`, nếu có dấu đó thì trả node về `box.x/y` và **bỏ** `apply`. Lưu ý: `onDragEnd` làm tròn 2 chữ số (`TextLayer.tsx:63`), nên nếu chỉ so "vị trí không đổi" vẫn sinh patch với khối có toạ độ lẻ (probe: x 100.5586 → 100.56). Cần so trước khi làm tròn.
- **Đổi cỡ dở cũng huỷ.** Lưu `node.attrs` lúc `transformstart`. Khi `stopTransform` vì chụm, khôi phục lại và không gọi `resizeBox`.
- **Cân nhắc chỉ chọn khối khi chắc là một chạm.** Chọn ở `onTap` hoặc lúc `dragstart` của 1 ngón, để chụm không mở tấm trượt.
- **Thêm test e2e:** chụm với ngón A ngay tâm khối (2 biến thể như bảng). Kiểm `scale` tăng đúng tỉ lệ, toạ độ khối không đổi và `history.past.length` không đổi.

### B2. Màn chương trên điện thoại không đạt vùng chạm ≥ 44px; ⋯ bị bóp còn 22px khi có thay đổi chưa lưu

**Chỗ lỗi:**
- `apps/web/src/features/chapter/chapter-workspace.css:1418` và các dòng sau: media `max-width: 767px`. Chỉ một số nút được nâng lên 40px:
  - `.cw-pager .icon-btn` (dòng 1636),
  - `.cw-panel-head .icon-btn` (dòng 1549),
  - `.cw-zoom-btn` (dòng 1640).
- `.cw-thumb-act` giữ 24×24 (dòng 1599).
- Thanh trên không có quy tắc giữ cỡ nào. `.icon-btn` là 34px (`tokens.css:197`) và vẫn co được (flex-shrink mặc định).

Hợp đồng yêu cầu "mọi màn (… màn chương và editor canvas Konva) … vùng chạm ≥ 44px".

**Bằng chứng (probe `sizes.spec.ts` và `topbar.spec.ts`, 390×844):**

- **Màn chính:**
  - `‹` 24×40.
  - Nút "Ch.N" 65×26.
  - Chip trạng thái 79×**19**.
  - Nút model 62×28.
  - Nút Chạy 80×31.
  - ⋯ 34×34.
  - Trang trước/sau 40×40.
  - Nút thao tác trang `.cw-thumb-act` **24×24**. Đây là đường mở menu trang thay cho chuột phải.
- **Sau một lần sửa, khi trạng thái thành "Chưa lưu…":** chip giãn từ 78 lên 95px. ⋯ bị bóp còn **22×34** và `‹` còn 18×40.
  - ⋯ là đường duy nhất tới **Xuất**, Xem gốc và Hoạt động trên điện thoại.
  - `topOverflow` vẫn bằng 0 vì các nút co lại thay vì tràn, nên `expectFits` (`e2e/chapter-editor.mobile.spec.ts:24-40`) không bắt được.
- **Trong tấm trượt khối:**
  - Ô chọn font 37px cao.
  - Ô số 30–37px.
  - Nút Trái/Giữa/Phải và căn dọc 31px.
  - `summary` "Kiểu chữ" 32px.
  - Nút "Áp dụng cho mọi khối tự thêm" 31px.
  - Nút trong đầu tấm 40×40.

**Mức độ:** chặn theo hợp đồng. Chip cao 19px, thao tác trang 24px, và ⋯ rộng 22px ngay khi người dùng vừa sửa xong là những đích khó chạm trúng bằng ngón tay.

`app-screens.mobile.spec.ts` có kiểm `smallTargets` cho các màn khác, nhưng spec màn chương không đo cỡ nào.

**Đề xuất sửa:** chỉ sửa CSS, đặt trong media `max-width: 767px`.
- Thanh trên:
  - Đặt `flex: none` cho `.cw-back`, `.cw-run > *` và `.cw-more`, kèm `min-width: 44px; min-height: 44px`.
  - Đặt `.cw-state { min-width: 0; overflow: hidden }` để chip co thay cho các nút.
  - Chip và nút "Ch.N" cao ≥ 44px. Có thể bọc vùng chạm bằng padding hoặc lề âm, như cách đã làm với ⓘ.
- `.cw-thumb-act`: vùng chạm 44px. Có thể dùng `::after` có inset âm, giữ hình 24px.
- Tấm trượt: áp quy tắc chung `button, select, input, summary { min-height: 44px }` cho `.cw-panel[data-sheet]`.
- Thêm vào `expectFits` (hoặc một hàm riêng) phép kiểm cỡ giống `smallTargets` của `app-screens.mobile.spec.ts`. Chạy cả ở trạng thái "Chưa lưu".

---

## Không chặn (non-blocking)

### N1. Chạm chọn khối rồi kéo ngay: tấm trượt mở giữa lúc kéo, ảnh nhảy dưới ngón tay

**Chỗ lỗi:** `apps/web/src/features/chapter/chapter-workspace.tsx:372-380`, nhánh `phoneRef.current`.

Bộ hẹn giờ `setTimeout(openToolPanel, Konva.dblClickWindow)` mở tấm trượt mà không kiểm ngón tay có đang giữ hay không. Khung canvas thấp đi, dải trang ẩn, `ResizeObserver` chạy. Sau đó, hiệu ứng vừa khung và `revealSelection` (`followSelection`, `ChapterCanvas.tsx:183-187`) dời khung nhìn trong lúc Konva đang kéo.

**Bằng chứng (probe `sizes.spec.ts`):**
- Kịch bản: chạm chọn khối, 150ms sau kéo chính khối đó xuống 80px trong khoảng 700ms.
- Mẫu đo cho thấy `data-sheet` bật ở mẫu thứ 5, và canvas cao 664 → 358 **trong lúc kéo**. `view.y` đổi 40 → 16.
- Độ dời khối đúng ra là 160.9px trang (80 / 0.497), thực tế là 209.5px. Khối lệch 48.6px trang, khoảng 24px màn hình, so với chỗ ngón tay đi trên ảnh.

Nhánh desktop cũ cũng có hẹn giờ, nhưng chỉ chạy khi khối nằm dưới panel sắp đè. Trên điện thoại thì lần chọn nào cũng hẹn giờ.

**Đề xuất:** trong callback của hẹn giờ, nếu `pointerDown.current || Konva.isDragging() || Konva.isTransforming()` thì không mở ngay, mà `addEventListener("pointerup", openAfterPointer, { once: true })`.

### N2. Tooltip rail bị gói trong `@media (hover: hover)`: laptop cảm ứng có chuột mất tooltip ở bố cục desktop

**Chỗ lỗi:** `apps/web/src/features/chapter/chapter-workspace.css:227-235`.

Trước đây `.cw-toolbtn:hover .cw-tip` hiện trên mọi máy. Nay chỉ hiện khi **con trỏ chính** báo hover. Có báo cáo cho thấy một số trình duyệt báo sai trên laptop cảm ứng có chuột:
- **Firefox 135 / Windows 11** (laptop cảm ứng + chuột) báo `pointer: coarse` và `hover: none`, trong khi `any-pointer: fine` vẫn khớp. Bug này còn mở.
- **Edge 107 / Windows 10** có báo cáo tương tự.

Với những máy đó, ở ≥ 1200px, rê chuột lên rail không còn hiện tên công cụ và phím tắt (vẫn hiện khi focus bằng phím). Đây là thay đổi hành vi desktop, tuy chỉ ở nhóm máy hẹp.

Quy tắc `(pointer: coarse)` cũng áp lên các máy đó: ô và nút 44px ở app shell và Cài đặt, tay nắm Transformer 20px (`TextLayer.tsx`). Hợp đồng cho phép điều này nên tôi không tính là lỗi.

**Đề xuất:**
- Cách 1: dùng `@media (any-hover: hover)`.
- Cách 2, chắc hơn: bỏ media, đánh dấu rail bằng JS theo `pointerType`. Lần `pointerdown` bằng touch đặt `data-touch` trên `.cw-toolrail`, rồi CSS chỉ hiện tooltip khi `:not([data-touch])`.

### N3. Ba ngón rồi nhấc một trong hai ngón đang chụm: khung nhìn nhảy

**Chỗ lỗi:** `ChapterCanvas.tsx:345-346` và `:413-418`.

Ngón thứ 3 bị bỏ qua, nhưng vẫn nằm trong `touches`. Nếu nhấc ngón A (ngón tạo `d0` / `from`), `touches.size` còn 2 nên chụm tiếp tục với cặp B–C, mà vẫn dùng `d0` và tâm của cặp A–B. Scale và vị trí nhảy ngay ở lần di kế tiếp.

Tôi kiểm bằng cách đọc code, chưa probe.

**Đề xuất:** mỗi khi tập ngón đang theo đổi (thêm hoặc bớt) mà vẫn còn ≥ 2 ngón, đặt lại mốc chụm theo `view` hiện tại và 2 ngón đầu, giống `startPinch` nhưng không bỏ nét.

### N4. Nhỏ

- **`context-panel.tsx:50-54`:** khi tấm trượt bị đóng giữa lúc kéo (×, Esc, bỏ chọn), effect chỉ xoá `transform` mà không trả lại `style.transition`, nên inline `transition: none` (dòng 60) bị giữ lại. Lần mở sau mất hiệu ứng trả về khi thả tay chưa đủ xa. Chỉ ảnh hưởng hình ảnh.
- **`apps/web/src/features/editor/use-media.ts:16-25`:** hàm `subscribe` truyền vào `useSyncExternalStore` là arrow mới mỗi lần render. React sẽ huỷ đăng ký rồi đăng ký lại, và tạo `matchMedia` mới mỗi render. `TextLayer` render lại theo từng khung pan/zoom (2 query) và `Workspace` cũng render nhiều. Không rò listener, nhưng tốn công vô ích. Nên cache `subscribe` theo query ở cấp module, hoặc dùng `useCallback`.

---

## Đã soát, không thấy lỗi

**Desktop (≥ 1200px, chuột).** Mọi quy tắc mới đều nằm trong `max-width: 767px`, `768–1199px`, `max-width: 1199px` hoặc `(pointer: coarse)`, trừ các chỗ sau. Tôi đã kiểm từng chỗ là tương đương với trước:
- `.cw` dùng `inset: var(--cw-vv-top) 0 var(--cw-kb)`. Trên desktop, `visibleBox` trả 0/0, vì `min()` chặn chênh lệch làm tròn và `scale ≠ 1` bị bỏ qua.
- `.cw[data-cover] .cw-pager` dùng `--cw-cover`. Giá trị là `offsetWidth` của panel đè 272px (`box-sizing: border-box`), bằng `--cw-overlay-w` cũ.
- `--modal-width` cho `.drawer.modal`: 620/560/880px như cũ.
- `.dz-touch` / `.auth-notice` chỉ áp cho phần tử mới.
- `.rule-actions` đã có `text-align: right; white-space: nowrap` (`home.css:648`), thay đúng cho style inline cũ của glossary.
- Vỏ `<div class="app-shell">`: không có CSS nào dựa vào `#root > header`. `.shell-top` sticky trong vỏ cao bằng cả trang nên vẫn bám như cũ.

**Logic JS trên desktop:**
- `overlay` = `toolOpen`, và `overlayPanel` chỉ đổi khi `toolOpen` đổi, nên `setCover` / `data-cover` như cũ.
- `onUp(e)` với chuột không vào nhánh chạm. `tap` / `moved` chỉ có ở cử chỉ chạm.
- `MoreMenu` và `OriginalToggle` giữ thứ tự mục, nhãn và điều kiện hiện.
- `scrollIntoView({ inline: "nearest" })` trùng với mặc định.

**Sự kiện chạm và chuột:** `onTouchStart` thay `onTap` không ảnh hưởng chuột. Konva `preventDefault` `touchstart` trên shape, nên không có `mousedown` tương thích sinh ra để chọn lần hai.

**Ngón tay bị kẹt trong `touches`:** Konva luôn gửi `pointerup` lên Stage, kể cả khi đang kéo khối. Lúc đang kéo nó chỉ chặn `pointermove` và `pointerleave`. `pointercancel` cũng tới Stage (trực tiếp, hoặc qua `pointerup` bubble từ shape). Vì vậy không thấy đường nào để ngón tay kẹt lại trong `touches` khi dùng bình thường.

**Rò listener / effect:** `useVisibleViewport` gỡ đủ 3 listener. Effect cover và reveal được dọn. `onGrab` dùng `setPointerCapture`, kèm `pointercancel`.

**i18n:**
- 6 key mới có đủ ở `vi.json` và `en.json`.
- Các key đã có được dùng thêm đều tồn tại ở cả hai bên: `upload.dropZone.chooseFiles`, `glossary.editor.colCase`, `admin.usersSection.col.*`, `fonts.fontSettings.colSize` / `colVietnamese`, `chapter.moreMenu.split*` và `chapter.runControl.exportTitle`.
- Các test parity và không-chuỗi-tiếng-Việt-cứng đều xanh. Không có chuỗi cứng mới; "Email" là chuỗi cũ.

**Đăng ký đủ suất:** đường xử lý khớp với API.
- `GET /api/auth/signup-status` trả `{ signup }` (`apps/api/src/auth.ts:93`).
- Hook `before` ném `SIGNUP_LIMIT_REACHED` (`auth.ts:84`). Web chuyển sang thông báo đủ suất qua `setQueryData`.
- Nếu lỗi tải trạng thái, form vẫn hiện như cũ.

**Không thao tác nào chỉ làm được bằng chuột phải:** menu trang có nút ⋯ trên trang đang mở và nút xoá/khôi phục hiện sẵn khi `hover: none`. Nhược điểm của các nút này là cỡ chạm, đã ghi ở B2.

## Đề xuất theo thứ tự

1. Sửa B1 và thêm e2e chụm có ngón trên khối.
2. Sửa B2 bằng CSS trong media điện thoại, và thêm kiểm cỡ chạm vào spec màn chương, kể cả trạng thái "Chưa lưu".
3. Sửa N1 (hoãn mở tấm trượt khi ngón còn giữ) và N2 (tooltip theo `any-hover` hoặc `pointerType`).
4. Nếu còn thời gian: N3 và N4.

## Câu hỏi còn mở

- `visibleBox` dựa trên `innerHeight` khi bàn phím mở trên **Safari iOS**. Chưa có máy thật, và báo cáo của nhánh cũng ghi là chưa thử. Nên smoke trên iPhone trước beta: đo `innerHeight`, `visualViewport.height` và `offsetTop` khi gõ trong tấm trượt.
- Nếu chủ dự án chấp nhận 40px cho thanh pager và đầu tấm trượt trên màn chương, B2 có thể thu hẹp lại còn 3 chỗ: ⋯ bị bóp, chip trạng thái và nút thao tác trang. Ba chỗ này vẫn nên chặn.

Nguồn tham khảo (N2):
- [Mozilla bug 1949734](https://bugzilla.mozilla.org/show_bug.cgi?id=1949734)
- [Microsoft Tech Community: pointer coarse trên Windows có màn cảm ứng](https://techcommunity.microsoft.com/discussions/edgeinsiderdiscussions/incorrect-media-query-pointer-coarse-not-fine-on-windows-10-desktoplaptop-with-t/3667184)

Status: DONE_WITH_CONCERNS
Summary: Desktop giữ nguyên, đủ i18n vi/en, đăng ký đủ suất làm đúng. Có 2 lỗi chặn đã kiểm bằng probe: chụm khi ngón đầu nằm trên khối thì kéo và lưu khối thay vì zoom (B1), và màn chương trên điện thoại không đạt vùng chạm ≥ 44px, ⋯ còn 22px khi chưa lưu (B2).
Concerns/Blockers: B1 và B2 phải sửa trước khi merge. N1 (tấm trượt mở giữa lúc kéo, ảnh lệch khoảng 24px) và N2 (laptop cảm ứng mất tooltip rail) nên sửa cùng đợt.
