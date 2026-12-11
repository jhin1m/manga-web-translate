# fix-fe: sửa lỗi theo review frontend (11/12/2026)

Nhánh `fix/review-frontend`, tách từ dfcf20c. Đã sửa đủ 6 lỗi trong `code-reviewer-261211-frontend-review.md`: B1, B2, N1, N2, N3, N4. Mỗi lỗi có test e2e. Từng test đã được chạy trên code gốc và đỏ, rồi xanh sau khi sửa.

## Đã làm

| Lỗi | Commit | Cách sửa |
| --- | --- | --- |
| B1 | a00dc75 | Khi ngón thứ hai chạm canvas, `cancel-box-gesture.ts` dừng mọi việc kéo và đổi cỡ khối, kể cả khối mới ở trạng thái "sẵn sàng kéo". Khối trở về chỗ cũ, không ghi vào lịch sử, không tự lưu, và khối đang chọn trước lúc chạm được giữ lại. Ngón chạm khối hay tay nắm giữa lúc chụm không chọn, không kéo, không đổi cỡ khối (dựa vào `targetTouches` của canvas). Toạ độ ngón được đọc từ pointermove gốc ở pha capture, vì Konva bỏ pointermove của Stage khi khối đang kéo, làm mốc chụm bị lệch. Đoạn "Cảm ứng trên canvas" trong `docs/editor.md` đã được viết lại. |
| N3 | a00dc75 | Ngón thứ ba bị bỏ qua. Khi nhấc một ngón mà vẫn còn ít nhất 2 ngón, mốc chụm được đặt lại theo cặp ngón mới nên khung nhìn không nhảy. Sửa nhỏ nên làm luôn. |
| N1 | 07e5c62 | Hết thời gian chờ chạm đúp mà ngón vẫn đang nhấn, hoặc khối đang kéo hay đổi cỡ, thì tấm trượt đợi ngón nhấc hết mới mở. Lần nhấn có 2 ngón trên canvas không mở tấm trượt. |
| N2 | d6649e7 | Đổi `@media (hover: hover)` thành `@media (any-hover: hover)` cho tooltip rail. |
| B2 | e1cb8b6 | Chỉ sửa CSS, đặt trong `@media (max-width: 767px)` của `chapter-workspace.css`. Nút, ô nhập, chip, summary và link trên màn chương cao ít nhất 44px. Các nút ←, Chạy, ⋯ không co lại. Chip trạng thái co trước, và nhường chỗ khi đang hiện trạng thái lưu (Chưa lưu, Đang lưu, Lỗi lưu). Nút thao tác trang giữ hình 24px nhưng vùng chạm là 44px. |
| N4 | 5ea3470 | `useMedia` dùng một hàm subscribe cố định cho mỗi query (`mediaSubscriber`), nên không còn đăng ký lại sau mỗi lần render. Khi tấm trượt bị thu giữa lúc kéo, inline `transition: none` được xoá cùng với `transform`. |
| B2, bảng Văn bản | f55b005 | Được điều phối đồng ý mở rộng phạm vi B2 sang JS. Trên điện thoại (≤ 767px), dòng ảo của bảng Văn bản cao 52px và ô Dịch cao 44px. Khi màn hình đổi qua lại breakpoint, vị trí các dòng được tính lại. Desktop giữ `ROW_H = 40`. |
| Test | 1087a74 | Thêm vào `chapter-editor.mobile.spec.ts` các phần: đo vùng chạm ở mọi bước của test điện thoại, gồm cả bước "Chưa lưu"; 5 kiểu chụm có ngón trên khối hoặc tay nắm; chạm rồi kéo ngay; ngón thứ ba; tấm trượt thu giữa lúc kéo; điều kiện media của tooltip. Thêm `use-media.test.ts`. Sau đó e80338e thêm phép đo ô Dịch của bảng Văn bản: `smallTargets` nay tính cả textarea, và test kiểm ô nằm gọn trong dòng, các dòng nối tiếp không chồng lên nhau. |

## Bằng chứng

Tất cả lệnh e2e chạy trong `apps/web`, qua khoá `lockf …/heavy.lock nice -n 10`.

**Đỏ trên code gốc.** Giữ nguyên spec mới, đưa mã nguồn về dfcf20c rồi chạy `playwright test --project=mobile e2e/chapter-editor.mobile.spec.ts`. Các test sau đều đỏ:

- B2, test điện thoại chính: 15 phần tử nhỏ hơn 44px, ví dụ `a "Series e2e" 22×40`, `button "Thêm thao tác" 30×34`, `button "Xoá ảnh 1" 24×24`.
- B1, bước "still": scale là 0,5345, đúng ra phải là 0,8701, nghĩa là khối bị kéo thay vì zoom.
- N1: tấm trượt mở ở 12/14 mẫu lấy trong lúc kéo.
- N3: scale là 0,177, đúng ra phải là 0,531, nghĩa là khung nhìn nhảy khi ngón thứ ba chạm hoặc khi nhấc một ngón.
- N4: `transition` là `none`, thời lượng 0s, đúng ra phải là "" và 0.18s.
- N2: điều kiện media là `(hover: hover)`, đúng ra phải là `(any-hover: hover)`.
- B2, bảng Văn bản: đưa `text-table.tsx` và CSS về bản trước f55b005 thì test điện thoại chính đỏ, báo 3 ô dịch kích thước 140×30.

Sau khi kiểm, mã nguồn được khôi phục và `shasum -c` báo OK.

**Xanh sau khi sửa:**

- `playwright test --project=mobile e2e/chapter-editor.mobile.spec.ts`: 8/8 xanh, chạy sau thay đổi cuối cùng.
- `playwright test --project=mobile` (toàn bộ project): 17/17 xanh.
- Desktop (editor, block-panel, chapter-topbar, chapter-tools, rail-text-export, proofread, trim-auto-drop, trim-learn-band, trim-source, draft-wheel-flip): 71 xanh. `block-panel:317` đỏ, lỗi này đã đỏ sẵn trên main (issue #7). Chạy lại `editor` và `block-panel` sau thay đổi cuối: 43 xanh, chỉ `block-panel:317` đỏ như trên.
- Sau khi sửa bảng Văn bản: spec mobile màn chương 8/8 xanh; toàn bộ project mobile 17/17 xanh; desktop `rail-text-export` và `proofread` 10/10 xanh.
- `vitest run src/features/editor/use-media.test.ts src/features/chapter/context-panel.test.ts`: 5/5 xanh.
- `pnpm typecheck` (web) sạch; `biome check apps/web/src/features apps/web/e2e docs` sạch.

**B2, đo thủ công.** Probe đo mọi trạng thái ở 390×844: nháp, cắt viền, màn chính, thanh chữ, Chưa lưu, tấm trượt khối, thanh tẩy và quét chữ, tab tài liệu, tìm/thay, glossary, đọc soát, menu ⋯, popover Chạy, popover meta. Mọi phần tử đều ≥ 44px. Ô Dịch của bảng tài liệu ban đầu chỉ cao 30px, đã sửa ở f55b005. Khi Chưa lưu: chip ẩn, "🔒 Chưa lưu" hiện đủ, ⋯ rộng 44px.

## Quyết định đã tự chốt

- Khi chụm, giữ lại khối đang chọn từ trước lúc chạm: ngón đầu chạm khối đã chọn khối đó, mà cử chỉ hoá ra là chụm chứ không phải chọn.
- Lần nhấn có 2 ngón trên canvas không mở tấm trượt, vì người dùng đang zoom chứ không chọn khối. Chỉ đếm ngón trên canvas (`targetTouches`), để ngón tì lên thanh công cụ không chặn việc chọn khối.
- Trên điện thoại, chip trạng thái nhường chỗ cho trạng thái lưu, vì cả hai không vừa một hàng khi mọi nút phải rộng 44px. Trạng thái lưu quan trọng hơn và chỉ hiện tạm thời.
- Bước kiểm "đang nhấn hoặc đang kéo thì đợi" cũng áp dụng cho bộ hẹn giờ của desktop khi khối bị panel che. Trước đây trường hợp này chỉ xảy ra khi có tranh chấp hiếm; desktop e2e xanh.
- Tooltip dùng `any-hover` thay vì kiểm `pointerType` bằng JS, vì đúng yêu cầu brief, chỉ cần CSS, và không phải theo dõi trạng thái.
- Tách `cancel-box-gesture.ts` thành file riêng, vì cả `ChapterCanvas`, `TextBoxNode` và `TextLayer` đều dùng hàm huỷ và cờ "đang huỷ".
- `smallTargets` nằm luôn trong spec màn chương, vì `e2e/helpers.ts` ngoài phạm vi.
- Export `mediaSubscriber` để unit test kiểm được định danh hàm subscribe.
- Test ngón thứ ba gửi PointerEvent chạm thẳng vào lớp Konva. CDP `Input.dispatchTouchEvent` chỉ nhấc được mọi ngón cùng lúc: sau `touchEnd`, ngón còn lại không di được nữa.
- Test N2 kiểm điều kiện media của quy tắc CSS. Chrome và Playwright không giả lập được máy có `hover: none` nhưng `any-hover: hover` (CDP `setEmulatedMedia` không đổi được hai đặc tính này). Phía desktop có `rail-text-export` kiểm tooltip khi rê chuột; phía tablet có test chạm không để lại tooltip. Cả hai đều xanh.

## Phát hiện ngoài phạm vi

- `smallTargets` nên được chuyển vào `e2e/helpers.ts` để các màn khác dùng chung.
- Chưa thử trên Safari iOS thật, vì Playwright mobile dùng Chromium (Pixel 7).
- Sai sót quy trình: có một lần thử media (`hover.spec.ts`, chỉ mở about:blank) chạy không qua khoá, với cấu hình có webServer và globalSetup, tức là có reset DB `mtl_test_e2e`. Lệnh xong trong 2,4s, và cổng 8797/5181 đang trống, cho thấy lúc đó không có lần chạy e2e nào khác. Các lần thử sau dùng cấu hình không có server.
