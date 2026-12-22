# Báo cáo fix-tablet (issue #9)

**Kết quả:** đã sửa. Trên máy cảm ứng ở bố cục tablet, menu ⋯ của trang không còn che nút ⋯; chạm ⋯ lần nữa chỉ đóng menu và không gửi request ghi. Cột ảnh gốc của chương nháp trên máy cảm ứng cũng dùng menu ⋯ như điện thoại, chạm thumbnail không còn xoá nhầm ảnh. PR: https://github.com/jhin1m/manga-web-translate/pull/13 (vào `main`, `Closes #9`, label `in review`, chưa merge).

## Nguyên nhân

Vùng tránh của menu (`keepClear`), chặn chạm ma và cỡ 44px chỉ bật khi bề ngang ≤ 767px. Điện thoại lớn xoay ngang rộng hơn mức đó nên menu của trang cuối bị kẹp lên theo chiều dọc và đè chính nút ⋯.

## Đã sửa

- `context-menu.tsx`: `keepClear` nhận thêm dải dọc. Dải ngang (điện thoại) vẫn lật lên trên như cũ; dải dọc (cột trang) thì menu đứng bên trái cột. Vẫn chung một chỗ tính vị trí.
- `use-media.ts`: thêm `useTouch` (điện thoại hoặc `pointer: coarse`). `page-rail.tsx` dùng nó cho vùng tránh và chặn chạm ma; `source-rail.tsx` cũng vậy.
- `chapter-workspace.css`: mục menu, ⋯ của trang và ⋯ thanh trên có vùng chạm 44px trên máy cảm ứng. ⋯ của trang chuyển xuống dưới thumbnail, vì nút 44px đặt ở góc sẽ che tâm ảnh nhỏ.
- `source-rail.tsx`: điều kiện `phone` đổi thành `touch`, không thêm nhánh mới. Máy cảm ứng bỏ nút xoá / khôi phục 24px ở góc, dùng ⋯ 44px của ảnh đang mở; màn dùng chuột giữ nguyên.
- Quy tắc cảm ứng áp cho mọi bề ngang, gồm cả bố cục máy tính ≥ 1200px.
- Cập nhật `docs/editor.md` và hai câu trong `docs/design-guidelines.md`.

## Bằng chứng

| Lệnh | Kết quả |
|---|---|
| E2E cảm ứng mới trên code của `main` | 5 fail: menu trang ở 932×430, 844×390, 1366×1024; cột ảnh gốc ở 932×430, 1366×1024 |
| E2E khoá hành vi chuột trên code của `main` | 1 pass |
| Các e2e trên với code mới | xanh, nằm trong lượt 75 pass dưới đây |
| `playwright test mobile chapter-tools editor.spec chapter-topbar draft-wheel-flip trim-source rail-text-export` | 75 pass, 0 fail |
| `playwright test upload-chapter` (nút xoá ở góc khi dùng chuột) | 6 pass, 0 fail |
| `vitest run src/features/editor/use-media.test.ts src/features/chapter` | 211 pass, 0 fail |
| `pnpm typecheck`, `pnpm lint` | xanh |

Trên code cũ, chạm góc thumbnail ảnh gốc gửi `PATCH {"skip":"user"}` (xoá ảnh). Chạm lại ⋯ trúng "Quét lại trang 5" và gửi `POST /api/chapters/…/rescan`; mục menu cao 32px, ⋯ của trang 24px, ⋯ thanh trên 34px. Issue ghi mục bị trúng là "Dịch lại trang"; mục nào bị trúng tuỳ vị trí cuộn và số mục, cơ chế là một.

Ảnh trước / sau: `fix-tablet-shots/before/` và `fix-tablet-shots/after/`, mỗi thư mục có 932×430 và 844×390; `after/` có thêm 1366×1024 và menu ảnh gốc. Ô xanh trong ảnh là vệt chạm của trình duyệt.

## Còn lại

- Chưa chạy toàn bộ e2e; `block-panel`, `click-budget`, `full-flow` do pane khác đang sửa nên không chạy ở đây.
- Chưa thử trên máy thật, chỉ giả lập cảm ứng của Playwright.

## Đợt sửa sau review độc lập (22/12/2026, chiều)

Phần này thay cho các câu ở trên nói chỉ dùng `pointer: coarse` hoặc vị trí menu khi dùng chuột giữ nguyên.

1. **E2E nhấn giữ bị flaky:** đã sửa. Test cuộn trước, chờ hai khung hình để sự kiện `scroll` tới xong, rồi mới mở menu. Lượt "75 pass" ở trên chỉ chạy một lần nên không lộ lỗi này.
2. **Bước chạm nhanh 3 lần:** kiểm không có request ghi và menu (nếu mở) không đè nút hay cột, không còn phụ thuộc tốc độ máy.
3. **Laptop màn cảm ứng:** `useTouch` và quy tắc trong `chapter-workspace.css` dùng `any-pointer: coarse`. Tay nắm đổi cỡ khối trên canvas và CSS ngoài màn chương vẫn theo `pointer: coarse`.
4. **Menu không che nút mở nó, kể cả với chuột:** `ContextMenu` dời menu sang bên trái nút khi sắp đè; còn chỗ phía dưới thì vị trí như cũ. Áp cho cả menu thanh trên. Menu chuột phải vẫn mở tại con trỏ.
5. Đã sửa comment `page-rail.tsx`, `docs/editor.md`, `docs/design-guidelines.md` và ghi chú v0.8.0 (Fixed và Known limitations, hai thứ tiếng).

Đã merge `origin/main` (`ea0b042`) vào nhánh; không rebase vì quy tắc cấm force-push. Các helper e2e dùng chung được chuyển sang `e2e/helpers.ts`.

### Bằng chứng

| Kiểm tra | Kết quả |
|---|---|
| Test mới trên code trước đợt này | 3 fail: chạm góc ảnh gốc trên laptop cảm ứng gửi `PATCH {"skip":"user"}`; chạm lại ⋯ trên laptop cảm ứng và click lại ⋯ bằng chuột đều gửi `POST …/rescan` |
| 5 lượt riêng: `touch-laptop`, `touch wide layout`, `mouse at 932` | lượt 1: 7/0, lượt 2: 7/0, lượt 3: 7/0, lượt 4: 7/0, lượt 5: 7/0 (pass/fail) |
| `chapter-tools`, `editor`, `chapter-topbar`, `upload-chapter`, `trim-source`, `rail-text-export`, `chapter-editor.mobile`, `touch-laptop` | 74 pass, 0 fail (lượt cuối) |
| `pnpm typecheck`, `pnpm lint`, vitest liên quan | xanh, 211 pass |

Lượt rộng đầu tiên có 73 pass, 1 fail: khi chuyển helper tôi xoá nhầm import `runFakeWorker` trong `chapter-editor.mobile.spec.ts`. Đã thêm lại import và chạy lại trọn lượt. Năm lượt riêng ở trên chạy trước khi thêm import này; các test đó không dùng nó.

### Giới hạn

- Playwright không có tuỳ chọn cho máy vừa có chuột vừa có màn cảm ứng. `touch-laptop.spec.ts` giả lập bằng cờ khởi động Chromium `--blink-settings` và chạm qua CDP. Test tự kiểm cờ còn tác dụng, nên nếu bản Chromium sau bỏ cờ thì test sẽ đỏ chứ không âm thầm bỏ qua.
- Trên laptop màn cảm ứng, người đang dùng chuột cũng thấy kiểu cảm ứng (⋯ 44px, không có nút xoá ở góc).
- `pnpm typecheck` không kiểm thư mục `apps/web/e2e`; lỗi kiểu trong e2e chỉ lộ khi chạy test. Có từ trước, chưa đổi.
- Chưa thử trên máy thật.

## Test chập chờn của tấm trượt Văn bản và lượt e2e đầy đủ

Phần này thay cho các câu "chưa chạy toàn bộ e2e" ở trên.

**Nguyên nhân:** làm tròn số thực trong phép đo, CSS không sai. Test đo ngay khi tấm trượt vừa mở, lúc animation `translateY` 0,18 giây có thể chưa xong. Probe trên app thật cho thấy:

- Tua animation qua 1800 mốc: 16 mốc có tab đo được dưới 44, thấp nhất là 43.99997. Ở mọi mốc, chiều cao theo CSS và `offsetHeight` vẫn đúng 44.
- Khi tấm trượt đứng yên, quét chiều cao màn từ 400 đến 900px theo bước lẻ 0,7px: không lần nào dưới 44.

**Đã sửa:** `smallTargets` và phép so chiều cao ô Dịch trong `chapter-editor.mobile.spec.ts` có dung sai 0,5px. Không đổi CSS.

| Kiểm tra | Kết quả |
|---|---|
| `playwright test chapter-editor.mobile -g "phone: translate, select"`, 5 lượt riêng | lượt 1 đến 5: đều 1 pass, 0 fail |
| `pnpm --filter @mtl/web exec playwright test` (desktop + mobile) | 161 pass, 0 fail (9,5 phút) |
| `pnpm lint` | xanh |

## Đợt sửa sau review vòng 2

1. **Menu chuột không còn che thumbnail đang mở.** Khi phải dời khỏi nút ⋯, menu đứng bên trái cả cột `.cw-thumbs` thay vì chỉ bên trái ⋯. Trường hợp còn chỗ phía dưới và menu chuột phải không đổi. E2E chuột 932×430 có thêm kiểm menu không giao với thumbnail của trang: đỏ trên code trước (mép phải menu 894,5px, thumbnail bắt đầu từ 870,5px), xanh trên code mới.
2. **Bỏ khẳng định tuyệt đối "máy chỉ có chuột không đổi"** trong `use-media.ts` và `docs/editor.md`. Chrome / Edge chỉ tính khi có màn cảm ứng; Firefox trên Windows có thể tính cả bút vẽ. Đã thêm vào Known limitations của ghi chú v0.8.0 ở hai thứ tiếng. Thông tin về trình duyệt lấy từ review vòng 2, tôi chưa thử trên máy Windows.
3. **`docs/design-guidelines.md`** ghi thêm ngoại lệ: menu chuột phải mở tại con trỏ.

| Kiểm tra | Kết quả |
|---|---|
| 3 lượt riêng: `touch-laptop`, `touch wide layout`, `mouse at 932` | lượt 1: 7/0, lượt 2: 7/0, lượt 3: 7/0 (pass/fail) |
| `chapter-tools`, `editor`, `chapter-topbar`, `upload-chapter`, `trim-source`, `rail-text-export`, `chapter-editor.mobile`, `touch-laptop` | 74 pass, 0 fail |
| `pnpm typecheck`, `pnpm lint`, vitest liên quan | xanh, 211 pass |

Lượt e2e đầy đủ (161 pass) chạy trước đợt sửa này và không chạy lại.
