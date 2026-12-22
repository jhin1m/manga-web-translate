# Review PR #13: menu ⋯ trên máy cảm ứng rộng hơn điện thoại (issue #9)

Ngày 22/12/2026. Đã review nhánh `fix/tablet-touch-menu` @ `596e0e1` so với base `c85661f`. Tôi chỉ đọc code và không sửa,
commit hay comment gì. Mọi probe chạy trong worktree tạm, đã xoá sau khi chạy xong.

## Kết luận

Code sản phẩm đạt. Probe cho thấy menu không còn đè ⋯ ở mọi kích thước đã thử. Bố cục điện thoại và bố cục dùng chuột
giữ nguyên từng pixel so với base. Không có lần chạm nào gửi request ghi.

Có **một việc phải sửa trước khi merge**: e2e mới `touch wide layout` bị flaky ở bước nhấn giữ, nguyên nhân đã xác định.
Ở 932×430 và 844×390, test hỏng 5 trong 10 lần chạy. Nếu merge nguyên trạng, bộ mobile vừa được làm xanh ở #15 sẽ đỏ thất
thường.

## Phải sửa trước khi merge

### 1. Bước "nhấn giữ" trong e2e mới hỏng ngẫu nhiên. Menu vẫn mở bình thường; test tự cuộn cột rồi chính cú cuộn đó đóng menu

- **Chỗ:** `apps/web/e2e/chapter-editor.mobile.spec.ts:1458-1466`. Lệnh `evaluate` gọi `el.scrollIntoView(...)` rồi
  `dispatchEvent(contextmenu)` trong cùng một task.
- **Kịch bản:** vòng chạm nhanh `[1, 2]` kết thúc thì cột đang ở đầu, nên trang cuối nằm ngoài tầm nhìn.
  1. `scrollIntoView` cuộn `.cw-thumbs-list`, nhưng sự kiện `scroll` chỉ tới ở khung hình sau.
  2. Lúc đó menu đã mount, và `ContextMenu` (`context-menu.tsx:134-138`) đóng menu khi có cuộn ngoài menu. Đây là hành vi
     cố ý.
  3. `toHaveCount(1)` đạt hay không chỉ còn tuỳ Playwright kịp poll trước khung hình đó hay không.
- **Bằng chứng:**
  - 5 lần gọi riêng (1 lượt đầu, 3 lượt chạy lại, 1 lượt chạy cả 3 spec mobile). 932×430 hỏng 2/5, 844×390 hỏng 3/5,
    1366×1024 đạt 5/5.
  - Lỗi lúc nằm ở dòng 1465 (`Received: 0`), lúc ở dòng 1466 (`"menu: false, cột trang: true"`).
  - Probe D1 (932×430): cuộn và mở trong cùng task thì cột cuộn 89px, có 1 sự kiện `scroll:cw-thumbs-list`, sau 100ms
    không còn menu (4/4). Cuộn trước, chờ 150ms rồi mới mở thì menu còn (4/4).
  - Lượt chạy `chapter-editor` + `app-screens` + `login` mobile trên head: 30 pass, 1 fail, đúng test 844×390.
  - Báo cáo `fix-tablet-report.md` ghi "75 pass, 0 fail" vì chỉ chạy một lần.
- **Sửa:** tách cuộn ra khỏi lần mở menu.
  ```ts
  await thumbs.nth(pages - 1).scrollIntoViewIfNeeded();
  await page.waitForTimeout(150); // sự kiện scroll đã tới; mở menu sau đó thì không bị đóng
  await thumbs.nth(pages - 1).evaluate((el) => {
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
  });
  ```
  Sau khi sửa, chạy lại test này 3–5 lần, mỗi lần một lệnh riêng: số chương cố định nên `--repeat-each` sẽ trùng số.

## Không chặn merge

### 2. Laptop cảm ứng (`pointer: fine` + màn cảm ứng) vẫn dùng đường của chuột. Ở đó chạm ngón vẫn xoá ảnh gốc được. Lỗi có từ trước, không phải hồi quy

- **Chỗ:** `apps/web/src/features/editor/use-media.ts:12`. `TOUCH_QUERY` chỉ dựa vào `pointer` (con trỏ chính), và quy
  tắc CSS `chapter-workspace.css:1402` cũng vậy.
- **Kịch bản:** trên laptop Windows/Chromebook có màn cảm ứng và bàn di chuột, `pointer: fine` nên `useTouch()` = false.
  - Cột ảnh gốc của chương nháp vẫn render nút "Xoá ảnh n" 24px ở góc trên phải mỗi thumbnail. Nút này có
    `opacity: 0` khi chưa rê chuột, nhưng vẫn bấm được.
  - Chạm ngón vào góc trên phải thumbnail sẽ lưu `skip:"user"`.
  - ⋯ của trang vẫn 24px, và menu của trang sát đáy vẫn bị kẹp đè lên ⋯ như issue #9.
- **Bằng chứng (probe C1):** project `desktop` (không coarse, `any-pointer: coarse` = false), chạm ngón bằng CDP
  `Input.dispatchTouchEvent`. Chạm vào (phải − 10, trên + 14) của ảnh 2 trúng "Xoá ảnh 2" (opacity 0) và gửi
  `PATCH …/source-files/… {"skip":"user"}`. Kết quả này giống hệt trên base và head.
- **Vì sao không chặn:** issue #9 và quyết định của PR là "chuột (`pointer: fine`) giữ nguyên". PR làm đúng phạm vi đó.
- **Lựa chọn nếu muốn đóng nốt lỗ này (cần chủ dự án quyết):**
  - **(a)** Dùng `(any-pointer: coarse)` trong `TOUCH_QUERY` và trong CSS.
    - Máy tính chỉ có chuột không đổi gì: probe đo `any-pointer: coarse` = false trên Desktop Chrome.
    - Laptop cảm ứng sẽ chuyển sang giao diện cảm ứng, kể cả khi dùng chuột: ⋯ 44px dưới thumbnail, không còn nút xoá ở góc.
  - **(b)** Quyết định theo từng lần bấm, dựa vào `PointerEvent.pointerType` của `click`.
    - Nút xoá ở góc: nếu `pointerType === "touch"` thì coi như bấm thumbnail (`onPick`).
    - ⋯ / nhấn giữ: nếu là chạm thì truyền `keepClear`.
    - Cách này giữ nguyên giao diện chuột. `click` có `pointerType` trên Chromium; trình duyệt nào không có thì quay về
      media query.

### 3. Test "chạm nhanh 3 lần" phụ thuộc thời gian máy (rủi ro flaky thấp)

- **Chỗ:** `chapter-editor.mobile.spec.ts:1444-1456`. Test chạm 3 lần, cách nhau 80ms, rồi kiểm `menu` = 0. Test chỉ
  đúng khi cả 3 lần chạm rơi vào 400ms của `tap-guard`.
- **Vì sao rủi ro:**
  - Probe A2 cho thấy sau lần chạm đầu, ⋯ hiện đúng dưới ngón (vd. "Thao tác trang 2"). Chạm lần 3 sau ≥ 450ms là mở
    menu. Hành vi này đúng và không ghi gì.
  - Nhưng nếu máy CI chậm khiến 3 lần chạm kéo quá 400ms, test sẽ báo hỏng oan.
  - Trong 5 lượt của tôi bước này chưa hỏng lần nào.
- **Sửa (tuỳ chọn):** kiểm điều thật sự quan trọng (`writes` rỗng, và nếu có menu thì `columnMenuClear` rỗng) thay vì
  `menu` = 0. Hoặc giảm xuống 2 lần chạm.

### 4. Lỗi cùng loại issue #9 vẫn còn khi dùng chuột. Đây là quyết định phạm vi, chỉ ghi để biết

- Probe B1 dùng chuột ở 932×430: menu trang 5 nằm ở top 316–422 và đè ⋯ (362–386). Tâm ⋯ trùng "Quét lại trang 5".
- Laptop 1366×768 có nhiều trang thì cũng vậy: bấm ⋯ lần nữa để đóng sẽ thành bấm mục menu.
- Người dùng chuột thấy menu ngay dưới con trỏ nên ít bấm mù hơn người dùng ngón tay. PR chủ đích giữ nguyên, có test khoá.
- `docs/editor.md` (mục mới) viết "menu mở ngay dưới ⋯". Câu này chỉ đúng khi còn chỗ phía dưới; nên thêm "(kẹp lên khi
  sát đáy)".

### 5. Comment nhỏ chưa khớp

`page-rail.tsx:8` ghi "(điện thoại: cạnh phải; tablet: bên dưới)". Thực tế bố cục desktop dùng cảm ứng (≥ 1200px) cũng
để ⋯ bên dưới thumbnail.

## Đã kiểm và đạt

- **Vị trí menu (probe A1):** đo 20 kích thước × trang đầu/cuối = 40 cấu hình.
  - Kích thước: 932 × 190–430, 844 × 220–390, 768×1024, 1024×768, 1180×820, 1366 × 400/600/1024.
  - Kết quả: menu không đè ⋯ hay cột, không ra ngoài màn. Tâm ⋯ khi menu mở vẫn là ⋯, chạm lần 2 chỉ đóng menu, 0
    request ghi.
  - Nhánh cột dọc (`context-menu.tsx:91-94`) không phụ thuộc chiều cao. Khi menu cao hơn màn, `top` = 8 và
    `maxHeight` = `innerHeight − 16`.
- **Chạm lại chỗ cũ (probe A2/A3):**
  - Phạm vi: cột trang ở 932×430 và 1366×1024; cột ảnh gốc ở 932×430, 844×390 và 1366×1024. Mỗi cặp ảnh (n → n+1) thử
    4 mẫu: `[0,120,120]`, `[0,450,450,450]`, `[0,250×4]`, `[0,600,120,600]`.
  - ⋯ mới hiện đúng chỗ ngón vừa chạm. Lần chạm < 400ms bị bỏ qua; sau đó chạm chỉ mở hoặc đóng menu nằm bên trái cột.
  - 0 request ghi, thứ tự ảnh không đổi.
- **Lưới 15 điểm trên từng thumbnail ảnh gốc** (932, 844, 1366): không điểm nào trúng nút. Không còn nút xoá ở góc.
- **Điện thoại không đổi (probe A4):** ở 390×844, 667×320, 740×360 và 568×320, hình học menu trang, menu ảnh gốc, ⋯ và
  ⋯ thanh trên giống hệt base (diff rỗng).
- **Chuột không đổi (probe B1):** ở 1920×1080, 1280×800, 1000×800 và 932×430, hình học giống hệt base (diff rỗng). Đã so:
  ⋯ 24px absolute, mục menu 32px, menu chuột phải, menu ⋯ thanh trên, nút xoá ở góc (opacity 0 rồi 1 khi rê).
- **Test mới bắt đúng lỗi thật:** chạy spec của head trên src base thì 5 test cảm ứng hỏng.
  - 932×430: lần chạm ⋯ thứ hai gửi `POST /rescan`.
  - Cột ảnh gốc: chạm góc gửi `PATCH skip:"user"`.
  - Test chuột 932×430 đạt trên cả base lẫn head.
- **`useTouch`:**
  - `useSyncExternalStore` đọc `matchMedia` ngay lần render đầu trên client (app là SPA Vite, snapshot server không dùng tới).
  - Danh sách query có dấu phẩy vẫn phát `change` khi kết quả tổng đổi.
  - Query JS trùng đúng chuỗi CSS. `app-shell.css`, `drawer.css`, `admin.css` đã dùng cùng mẫu này từ trước.
- **i18n / a11y:**
  - PR không thêm chuỗi mới. "Thao tác ảnh {n}" / "Image {n} actions" có ở cả vi và en.
  - ⋯ có `aria-haspopup` và `aria-expanded`. Shift+F10 / phím Menu và trả focus về nút mở không đổi.
  - Lần bấm bằng bàn phím (`detail === 0`) không bị guard chặn.
- **Gate:**
  - `tsc` web và `biome check apps/web/src apps/web/e2e` sạch.
  - `vitest use-media.test.ts` đạt 2/2.
  - Merge với `main` hiện tại (`ea0b042`, đã có #12 và #15) sạch về văn bản.

## Việc nên làm

1. Sửa mục 1 (tách cuộn khỏi lần mở menu), rồi chạy lại 3–5 lần `-g "touch wide layout"`, mỗi lần một lệnh riêng.
2. Rebase lên `main` mới và chạy lại `chapter-editor.mobile.spec.ts`.
3. Đưa mục 2 cho chủ dự án quyết: chọn (a), (b) hoặc giữ nguyên. Nếu giữ nguyên, nên ghi laptop cảm ứng thành giới hạn
   đã biết trong `docs/editor.md`.
4. Tuỳ chọn: mục 3 và 5, cùng câu docs ở mục 4.

Status: DONE_WITH_CONCERNS
Summary: Code sản phẩm của PR #13 đạt: menu không còn đè ⋯ trên máy cảm ứng ở mọi kích thước đã thử, điện thoại và chuột giữ nguyên từng pixel. Việc duy nhất chặn merge là bước nhấn giữ trong e2e mới hỏng 5/10 lần ở 932×430 và 844×390, nguyên nhân đã rõ và sửa vài dòng.
Concerns: laptop cảm ứng (`pointer: fine`) vẫn chạm ngón xoá ảnh gốc được (lỗi có từ trước, ngoài phạm vi #9), cần chủ dự án quyết hướng.
