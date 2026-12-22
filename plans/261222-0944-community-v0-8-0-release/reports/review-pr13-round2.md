# Review PR #13 vòng 2: laptop cảm ứng và menu không che nút đã mở nó

Ngày 22/12/2026. Phạm vi là hai commit mới của nhánh `fix/tablet-touch-menu` sau vòng 1 (`596e0e1`):

- `265f152`: `any-pointer`, `ContextMenu` dời sang trái nút, e2e mới.
- `31fffdc`: dung sai 0,5px.

Tôi bỏ qua nội dung merge từ main (`c6b2e18`). Tôi không sửa, commit hay comment gì trên PR. Mọi lần chạy đều trong worktree
tạm tách riêng ở `31fffdc`, đã xoá sau khi xong. Khi cần so với trước, tôi đặt `apps/web/src` về `c6b2e18`.

## Kết luận

**Không có gì chặn merge.** Lỗi flaky của vòng 1 đã sửa xong.

- **Test sửa đã ổn định.** Chạy 5 lần riêng, mỗi lần 8 test: 40/40 đạt, gồm 3 viewport "touch wide layout", 2 test chuột
  932×430 và 2 test laptop cảm ứng.
- **Test mới bắt đúng lỗi.** Trên src cũ, cả 2 test laptop cảm ứng và test chuột mới đều hỏng.
- **Chuột không còn bị menu che ⋯.** Đo ở 13 kích thước, mỗi kích thước 3 trang. Khi còn chỗ phía dưới, vị trí menu giữ
  nguyên như cũ. Menu chuột phải không đổi.
- **Mã JS và CSS của màn chương dùng cùng một chuỗi `any-pointer`.** Máy chỉ có chuột không đổi gì: đo trên macOS / Chrome,
  `any-pointer: coarse` = false.

Còn 3 điểm nhỏ không chặn merge, ghi ở dưới.

## Không chặn merge

### 1. Dùng chuột: menu dời sang trái ⋯ vẫn đè khoảng 1/3 bên trái thumbnail đang mở. Bấm vào đó sẽ trúng "Quét lại trang" hoặc "Ẩn trang"

- **Chỗ:** `apps/web/src/features/chapter/context-menu.tsx:96-101`. Khi không có `keepClear`, menu đứng bên trái `anchor`, tức
  bên trái ⋯. Ở bố cục chuột, ⋯ là nút 24px nằm ở góc trên phải thumbnail, nên mép phải của menu rơi vào giữa thumbnail.
- **Kịch bản:** dùng chuột, mở ⋯ của trang cuối cột (menu bị dời). Sau đó bấm phần bên trái thumbnail của chính trang đó, ví dụ
  để cuộn canvas về trang. Lần bấm này sẽ chạy một mục menu.
- **Bằng chứng:** probe đo `elementFromPoint` trên thumbnail đang mở, ở 932×430, 1024×768, 1366×768 và 1920×1080:
  - Điểm ở 10–25% bề ngang trúng `Quét lại trang 20` (ở 25% và 50% chiều cao) và `Ẩn trang 20` (ở 75%).
  - Điểm từ 40% trở sang phải trúng thumbnail.
  - Ví dụ 932×430: menu ở x 715–895, thumbnail ở 871–923.
- **Vì sao không chặn:** đây không phải hồi quy, trước đây còn tệ hơn.
  - Trên src cũ, menu bị kẹp lên che **cả** thumbnail lẫn ⋯. Ví dụ 1920×1080: menu ở 1732–1912 × 966–1072, thumbnail ở
    1859–1911 × 992–1064.
  - Hai mục bị trúng đều đảo lại được: "Quét lại" giữ chỉnh sửa tay, "Ẩn trang" khôi phục được.
  - Người dùng chuột thấy menu đang nằm trên thumbnail.
- **Sửa (tuỳ chọn):** khi phải dời, cho menu đứng bên trái cả cột (hộp `.cw-thumbs`) thay vì bên trái ⋯. Ví dụ, rail truyền cột
  cho cả bố cục chuột qua một prop riêng chỉ dùng ở nhánh `covers`. Bố cục chuột khi còn chỗ phía dưới vẫn giữ nguyên.

### 2. Chú thích "Máy chỉ có chuột không khớp" sai trên Firefox / Windows nếu máy có bảng vẽ bút

- **Chỗ:** `apps/web/src/features/editor/use-media.ts:13`. Cùng ý này có ở `docs/editor.md:388-394` ("Máy chỉ có chuột giữ ⋯
  và nút xoá 24px…").
- **Chrome trên Windows:** chỉ coi là coarse khi `SM_DIGITIZER` báo `NID_INTEGRATED_TOUCH` / `NID_EXTERNAL_TOUCH`, hoặc khi máy
  đang dùng như tablet (`ui/base/pointer/pointer_device_win.cc`). Bút không tính, nên máy bàn có chuột và bảng vẽ Wacom chỉ có
  bút không đổi gì.
- **Firefox trên Windows:** tài liệu của Mozilla ghi rằng `any-pointer: coarse` khớp khi có digitizer cảm ứng **hoặc bút**.
  Vậy máy bàn chỉ có chuột cộng bảng vẽ bút sẽ chuyển sang giao diện cảm ứng ở màn chương:
  - không còn nút xoá ở góc ảnh gốc;
  - ⋯ 44px nằm dưới thumbnail;
  - mục menu 44px;
  - guard 400ms áp cả cho lần bấm chuột.
- **Mức độ:** không mất dữ liệu, chỉ là giao diện to hơn. Đây là hệ quả của lựa chọn (a) đã chốt ở vòng 1.
- **Sửa:** đổi câu thành "Máy chỉ có chuột thường không khớp (Firefox trên Windows coi bảng vẽ bút là coarse)", hoặc ghi vào
  mục giới hạn.

### 3. `docs/design-guidelines.md:97` nói "không bao giờ che nút đã mở nó" cho mọi menu, kể cả menu chuột phải thumbnail

Menu chuột phải mở tại con trỏ, tức ngay trong thumbnail đã mở nó. Mã cố ý giữ như vậy (`context-menu.tsx:94-95`), và
`docs/editor.md:396-398` đã ghi ngoại lệ này. Nên thêm vào design-guidelines: "(trừ menu chuột phải: mở tại con trỏ)".

## Trả lời từng câu hỏi

### 1. Hệ quả của `any-pointer: coarse`

| Thiết bị | Đổi gì |
|---|---|
| Laptop Windows / Chromebook có màn cảm ứng + bàn di chuột | Chuyển sang giao diện cảm ứng (đúng ý), kể cả khi đang dùng chuột |
| Máy bàn + màn hình cảm ứng rời | Chuyển, dù chỉ dùng chuột |
| Windows tablet + bàn phím (Surface) | Có bàn phím: chuyển. Tách bàn phím: đã coarse sẵn từ trước |
| Chromebook không màn cảm ứng | Không đổi |
| Máy bàn chỉ có chuột + bảng vẽ bút | Chrome: không đổi. Firefox / Windows: chuyển (mục 2) |
| Mac chỉ có chuột / trackpad | Không đổi. Đo trên project `desktop`: `any-pointer: coarse` = false |
| iPad + bàn phím có trackpad | Đã coarse sẵn, không đổi |

**JS và CSS của màn chương có khớp nhau không:** có.

- `TOUCH_QUERY` (`use-media.ts:16`) và `chapter-workspace.css:1402` dùng cùng một chuỗi.
- Quy tắc `(hover: none)` (`chapter-workspace.css:652`) chỉ đổi độ mờ của `.cw-thumb-act`. Ở chế độ lai, mọi `.cw-thumb-act`
  còn render đều là `data-always` (nút xoá ở góc chỉ có khi `!touch`), nên không lệch.

**Các chỗ còn dùng `pointer` là cố ý và docs đã ghi:**

- Tay nắm Transformer: `TextLayer.tsx:46`, `COARSE_QUERY`.
- `app-shell.css:123`, `drawer.css:157`, `admin.css:860`.

Hệ quả nhìn thấy được: trên laptop cảm ứng, menu ⋯ thanh trên có mục 44px, nhưng drawer Hoạt động mở từ menu đó vẫn dùng cỡ
chuột. Điều này khớp với phạm vi PR nêu.

### 2. `ContextMenu` dời sang trái khi dùng chuột

Probe chạy ở 13 kích thước: 1920×1080, 1366×768, 1280×800, 1280×600, 1024×768, 1024×500, 932×430, 800×400, 768×1024,
768×300, 1366×300, 1366×200 và 1366×150. Chương có 20 trang.

- **⋯ của trang 20 / 19 / 1:** menu không lần nào đè ⋯. Tâm ⋯ khi menu mở vẫn là ⋯, bấm lại chỉ đóng menu, menu không ra
  ngoài màn, 0 request ghi.
  - Trên src cũ, menu đè ⋯ ở 1920×1080, 932×430, 800×400, 1366×200 và 1366×150.
  - Bấm lại ⋯ trên src cũ gửi `POST /rescan` (trang 20, trang 1) và `POST /translate` (trang 19).
- **Vị trí khi còn chỗ:** giống hệt src cũ (trang 19 / trang 1 và chuột phải).
- **Shift+F10 trên thumbnail cuối:** ở cột trang và cột ảnh gốc, src cũ đè thumbnail ở cả 13 kích thước. Head đặt menu bên
  trái thumbnail. Ở 1366×150, menu được giới hạn chiều cao bằng `peekHeight`. Focus vào mục đầu như cũ.
- **Chuột phải:** vẫn mở tại con trỏ, vị trí giống hệt src cũ ở cả 13 kích thước.
- **⋯ và "Gốc ▾" thanh trên:**
  - Ở cả src cũ và head, mép phải menu thẳng mép phải nút (lệch 0px).
  - Kể cả ở 1366×150, menu (≤ 74px) không bị kẹp lên, nên nhánh mới gần như không bao giờ chạy ở đây.
  - Toạ độ tuyệt đối khác src cũ chỉ vì lượt src cũ vô tình gửi rescan, làm thanh trên đổi bố cục.
- **Mép trái / cửa sổ hẹp:**
  - Mọi `anchor` dùng chuột đều nằm bên phải: cột 72px ở ≥ 768px, cụm phải thanh trên.
  - Dưới 768px, `useTouch` = true nên đi nhánh `keepClear`, hình học không đổi so với vòng 1.
  - `inX` kẹp nên menu không ra ngoài màn. Nếu sau này có `anchor` sát mép trái, menu sẽ lại đè nút (chưa có fallback sang
    phải). Hiện chưa tới được trường hợp này.
- **Cảm ứng:** nhánh `keepClear` chỉ đổi chỗ kẹp `inX`, kết quả giống trước. Cột dọc đặt menu bên trái cột, dải ngang lật lên
  trên.

### 3. Thay đổi e2e

- **Nhấn giữ (vòng 1, mục 1):** sửa đúng nguyên nhân: `scrollIntoViewIfNeeded`, chờ 2 `requestAnimationFrame`, rồi mới mở.
  Sự kiện `scroll` chạy trước callback rAF trong cùng khung hình, nên 2 khung là đủ. Kết quả 15/15 (3 viewport × 5 lần).
  Vòng 1 hỏng 5/10.
- **Chạm 3 lần:** cách nới vẫn đúng ý định, không lỏng hơn mức cần.
  - Bây giờ `writes` được kiểm sau từng vòng, chặt hơn trước (trước chỉ kiểm ở cuối).
  - Khi menu mở thì kiểm `columnMenuClear`.
  - Assertion cũ (`menu` = 0 sau 3 lần chạm) vốn không bắt được guard hỏng: lần 2 mở, lần 3 đóng.
  - Guard vẫn được khoá ở các test điện thoại, chỗ `gaps < 200 → menu 0` (`chapter-editor.mobile.spec.ts:687`, `:777`).
- **Dung sai 0,5px** (`:88`, `:490`): khớp với hiện tượng đã thấy, tab tấm trượt đo được 43.99997 khi đang chạy animation.
  Một hồi quy thật (32 / 36 / 40px) vẫn bị bắt. Cách chặt hơn là chờ `getAnimations().finished` như ở `:500`, nhưng không bắt
  buộc.
- **Cờ `--blink-settings`** (`touch-laptop.spec.ts:21-24`):
  - Ở chế độ headless, Playwright 1.64 tự thêm
    `--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4`. Cờ của spec
    đứng sau nên thắng.
  - Đo được: `pointer: fine`, `any-pointer: coarse` và `fine`, `hover: hover`, `any-hover: hover`. Đúng như laptop cảm ứng
    thật.
  - **Không lan sang spec khác:** `launchOptions` đặt ở cấp file làm Playwright chạy file đó trong worker riêng. Spec desktop
    chạy sau nó trong cùng lượt đo được `any-pointer: coarse` = false.
  - **Tự kiểm:** `expectHybrid` hỏng ngay nếu cờ hết tác dụng.
  - CI chỉ chạy `typeset-parity`, nên spec này chỉ chạy ở máy dev.
- **Chạy trên src cũ:**
  - Laptop cảm ứng, test 1: chạm góc thì `aria-current` rỗng và `writes` có 4 dòng.
  - Laptop cảm ứng, test 2: bấm ⋯ lần nữa thì có request ghi. Đo được kích thước 24 / 32 / 34px, nhỏ hơn 44.
  - Test chuột "moves beside ⋯": hỏng.
  - Test chuột "compact … when there is room": đạt ở cả src cũ và head (đúng, vì nó khoá hành vi không đổi).

### 4. Chuyển helper sang `helpers.ts`

- `helpers.ts` chỉ thêm mới (`centerOf`, `trackWrites`, `draftChapter`, `columnMenuClear`, `sizes`). Các export cũ không đổi
  nên spec khác không bị ảnh hưởng.
- Spec mobile bỏ import `Locator`, `fileUrl`, `PNG_1PX`. `headers` vẫn còn dùng ở `:831`, `:840`, `:845`.
- Thân hàm giữ nguyên. `centerOf` đổi kiểu trả về từ `Pt` sang `{x, y}`, tương đương.
- Số chương mới (8258, 8261, 8262) không trùng số nào khác.
- Lượt chạy `touch-laptop`, các spec chạy sau nó theo thứ tự chữ cái (`trim-*`, `typeset-parity`, `update-notice`,
  `upload-chapter`) và `app-screens` / `login` mobile: 37/37 đạt.

### 5. Docs và release notes so với code

Các câu sau đã kiểm và đúng:

- `docs/editor.md:388-398`: `any-pointer`, "kể cả lúc đang dùng chuột", dời sang trái ⋯ khi hết chỗ phía dưới, chuột phải mở
  tại con trỏ, `touch-laptop.spec.ts`.
- `design-guidelines.md:155-156`.
- Comment `page-rail.tsx` (đã sửa mục 5 của vòng 1) và `source-rail.tsx`.
- `docs/releases/v0.8.0.md`, cả hai bản EN và VI:
  - "no longer covers the ⋯ … with touch or with a mouse … Retranslate / Rescan": đúng. Probe trên src cũ trúng đúng hai mục
    này.
  - "touchscreen laptops included … corner … no longer deletes it … Delete and restore are now in the ⋯ menu … larger":
    đúng.
  - Giới hạn đã biết "larger ⋯ buttons and menus work at any width": đúng.
  - "tested with an emulated touchscreen": đúng.

Chỉ lệch ở mục 2 và 3 phía trên.

## Gate đã chạy

- `pnpm --filter @mtl/web typecheck`: sạch.
- `biome check apps/web/src apps/web/e2e docs`: 286 file, sạch.
- `vitest use-media.test.ts`: 2/2 đạt.
- `tsc` trên `e2e/` bằng tsconfig tạm: không có lỗi trong file đã đổi. Nhiều lỗi thiếu type `node` có sẵn từ trước ở mọi
  spec, vì e2e không nằm trong `tsconfig` của web.
- `chapter-editor.mobile.spec.ts` (toàn bộ) cùng các spec desktop có dùng menu (`block-panel`, `chapter-tools`,
  `chapter-topbar`, `editor`, `rail-text-export`, `trim-source`, `upload-chapter`): 95/95 đạt, 7,2 phút.
- Đếm theo test, không theo lượt: 40/40 test đổi qua 5 lượt chạy riêng, và 37/37 test trong lượt kiểm thứ tự chạy.

## Đối chiếu việc của vòng 1

| Mục vòng 1 | Trạng thái |
|---|---|
| 1. Nhấn giữ flaky | Đã sửa, 15/15 |
| 2. Laptop cảm ứng | Đã làm theo lựa chọn (a) `any-pointer`, có test |
| 3. Chạm 3 lần phụ thuộc thời gian | Đã nới thành "không ghi + không đè" |
| 4. Chuột bị menu đè ⋯ | Đã sửa, kèm docs |
| 5. Comment `page-rail.tsx` | Đã sửa |

## Việc nên làm (đều tuỳ chọn)

1. Mục 2 và 3: sửa câu trong `use-media.ts:13` / `docs/editor.md` và `design-guidelines.md:97`.
2. Mục 1: khi dời menu chuột, đứng bên trái cả cột thay vì bên trái ⋯.

Status: DONE
Summary: Hai commit mới của PR #13 không có lỗi chặn merge. Lỗi flaky nhấn giữ đã hết (15/15), test mới hỏng đúng trên src cũ. Dùng chuột thì menu không còn đè ⋯ ở 13 kích thước, vị trí khi còn chỗ và menu chuột phải giữ nguyên, 95/95 + 37/37 e2e đạt.
Concerns: ba điểm nhỏ không chặn. Menu chuột dời trái vẫn đè 1/3 thumbnail đang mở (vẫn tốt hơn trước). Câu "máy chỉ có chuột không khớp" sai với Firefox / Windows có bảng vẽ bút. design-guidelines thiếu ngoại lệ chuột phải.
