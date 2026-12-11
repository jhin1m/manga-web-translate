# Báo cáo resp-app — responsive các màn ngoài editor

Nhánh `feat/responsive-app` (tách từ main `fc3af0e`). Phase:
[phase-02-responsive-app.md](../261211-0042-beta-prep-responsive-modal/phase-02-responsive-app.md).

## Kết quả

Mọi màn ngoài màn chương (thư viện, series, tải chương lên, Cài đặt gồm Font / Pipeline / Nhà cung cấp / Người dùng,
Cài đặt dịch, glossary, drawer Hoạt động, menu tài khoản, hộp cập nhật) dùng được ở điện thoại 390×844 cảm ứng và tablet
768×1024: không cuộn ngang, nút / ô chọn / ô nhập ≥ 44px, chữ ô nhập 16px, không thao tác nào chỉ có khi rê chuột hay
kéo-thả. Desktop chuột (≥ 1200px) không đổi: mọi quy tắc mới nằm trong `@media (max-width: 767px)` hoặc
`(pointer: coarse)`.

## Đã làm

- **Khung app** (`app/app-shell.tsx`, `app-shell.css`): bọc trang trong `.app-shell` làm phạm vi quy tắc cảm ứng
  (`(max-width: 767px), (pointer: coarse)`): nút / ô chọn / ô nhập / `summary` ≥ 44px, chữ ô nhập 16px, nhãn bọc ô tích
  ≥ 44px, ⓘ vùng chạm 44px (cỡ nhìn giữ 18px). Avatar vùng chạm 44px (vòng tròn nhìn 32px), mục menu tài khoản 44px,
  menu không tràn mép màn.
- **Drawer / modal** (`app/drawer.css`): điện thoại chiếm cả màn, trang phía sau không cuộn; bề ngang modal desktop qua
  biến `--modal-width` (cài đặt dịch 620px, tạo series 560px — giá trị như cũ).
- **ⓘ** (`app/info-tip.css`): ở điện thoại lời giải thích nổi ở đáy màn thay vì bám nút (nút ở mép phải không đẩy chữ ra
  ngoài màn).
- **Bảng → thẻ** (`styles/tokens.css` › `table.data.table-stack`, `data-label` trên ô): bảng Người dùng, Font đã thêm,
  Glossary, Xưng hô. Nút thao tác (Khoá, Xoá font, Sửa / Xoá từ) nằm cùng dòng tiêu đề, thấy ngay không cần cuộn.
- **Vùng thả** (`upload/drop-zone.tsx`, `home.css`): điện thoại có tiêu đề riêng (`touchTitle`: "Tạo chương mới từ ảnh
  hoặc ZIP…", "Thêm Ch.N từ ảnh hoặc ZIP") và nút "Chọn file…" rộng hết dải; ẩn nút chọn folder. Thêm 2 key i18n
  `home.page.pickTitle`, `series.page.pickTitle` (vi + en).
- **Thư viện / series** (`home.css`): lề hẹp; thanh sắp xếp một dòng riêng, ô "Sắp xếp theo" co lại để nút Lưới /
  Danh sách không bị cắt; đầu trang series hai hàng (‹ + tên · ngôn ngữ, Glossary, Cài đặt dịch); dòng "Vừa thả" ô
  series rộng hết dòng; glossary ô thêm từ xếp dọc.
- **Cài đặt** (`admin.css`): mục thanh trái, công tắc, nút chọn nhà cung cấp ≥ 44px; ô 34px thành 44px; lề thẻ hẹp;
  hàng model nhà cung cấp (lưới 6 cột) thành 3 dòng kèm dòng tiêu đề cột theo cùng lưới; bộ chọn font trong máy 2 cột.
- **Spec** `apps/web/e2e/app-screens.mobile.spec.ts` (project `mobile`): mỗi màn kiểm không cuộn ngang và không còn
  vùng chạm < 44px ở 390×844 rồi ở 768×1024; `E2E_SHOTS_DIR` bật chụp ảnh.
- **Docs**: mục "Responsive" trong `docs/design-guidelines.md`.

## Bằng chứng cho từng mục Done

Lệnh nặng chạy qua khoá chung: `lockf /private/tmp/claude-501/s/187672730855/scratchpad/atoz/heavy.lock nice -n 10 …`,
từ `apps/web`. Commit: `5847bed` (mã + docs), `c5924ce` (spec + ảnh).

1. **Spec mobile phủ luồng chính, không cuộn ngang ở mỗi màn** — đạt.
   `E2E_SHOTS_DIR=<repo>/plans/261211-0042-beta-prep-responsive-modal/screenshots/app-screens pnpm exec playwright test
   --project=mobile app-screens` → `5 passed (11.0s)`. Phủ: thư viện (lưới bìa, danh sách, menu tài khoản, tạo series
   bằng "+ Series", xoá series có xác nhận, icon Sửa mở Cài đặt dịch, thư viện rỗng) → trang series (lưới / danh sách
   chương, xoá chương có xác nhận, Cài đặt dịch: sửa tên + thêm quy tắc xưng hô, glossary: thêm / sửa / xoá từ) → tải
   chương lên bằng nút "Chọn file…" qua hộp chọn tệp (có drawer Hoạt động khi đang tải, dòng "Vừa thả" ở home) → Cài
   đặt từng mục (Font: tải font bằng nút rồi xoá; Pipeline; Nhà cung cấp: form thêm có hàng model) → Người dùng (admin)
   → hộp "Cách cập nhật" → bản tiếng Anh của home và 4 mục Cài đặt. Mỗi màn kiểm
   `document.documentElement.scrollWidth <= window.innerWidth` và không còn nút / ô < 44px, ở 390×844 rồi 768×1024.
2. **E2E desktop của các màn này vẫn xanh** — đạt, trừ 2 test hỏng có sẵn do thứ tự chạy.
   `pnpm exec playwright test --project=desktop routes series-manage series-auto-memory list-sort-view upload-chapter
   admin-settings pipeline-settings fonts settings-language update-notice i18n-en-smoke` → `46 passed, 2 failed (2.8m)`.
   Hai test hỏng là `upload-chapter.spec.ts:22` (màn chương không có link "Series e2e") và `upload-chapter.spec.ts:174`
   (hỏng theo test trước). Nguyên nhân: spec chạy trước trong cùng lượt tạo chương ở series khác, nên ZIP thả ở home vào
   series của chương mới nhất chứ không vào "Series e2e" như test giả định. Đối chứng:
   - Chạy riêng trên nhánh này: `pnpm exec playwright test --project=desktop upload-chapter` → `6 passed (25.9s)`.
   - Cùng lệnh 11 spec trên mã main (`git checkout fc3af0e -- apps/web/src`, chạy, rồi `git checkout HEAD --
     apps/web/src`) → đúng 2 test đó hỏng, `46 passed, 2 failed (2.8m)`.
3. **Unit test web, typecheck web, biome xanh** — đạt.
   `pnpm --filter @mtl/web test` → `Test Files 67 passed (67)`, `Tests 648 passed (648)`.
   `pnpm --filter @mtl/web typecheck` → `tsc -p tsconfig.json`, exit 0.
   `pnpm biome check apps/web` (từ gốc repo) → `Checked 282 files … No fixes applied.`, không lỗi, không cảnh báo.
4. **Ảnh điện thoại + tablet của từng màn, tự soát bằng mắt** — đạt. 52 ảnh (26 màn × 390 và 768px ngang, 3,0 MB) ở
   `plans/261211-0042-beta-prep-responsive-modal/screenshots/app-screens/`. Soát ảnh tìm ra và đã sửa: ô "Sắp xếp theo"
   đẩy nút Lưới / Danh sách bị cắt ở home (kiểm tự động không bắt được vì phần bị cắt nằm trong khung); giá vào / ra của
   model mất nhãn cột khi xếp hai dòng; trang phía sau modal vẫn cuộn theo ngón tay. Lượt chụp trước khi sửa (không lưu
   vào repo) cho thấy dải thả bị cắt chữ, đầu trang series rớt icon Cài đặt xuống dòng riêng, bảng Người dùng giấu nút
   Khoá ngoài khung, 29 nút / ô nhỏ hơn 44px ở riêng mục Pipeline.

## Quyết định tự chốt

- Quy tắc vùng chạm áp cả `(pointer: coarse)`: tablet cũng chạm bằng ngón; desktop chuột không đổi.
- Phạm vi quy tắc cảm ứng là `.app-shell` + `.drawer` (wrapper mới), không gắn toàn cục: màn chương do phiên khác lo.
- Bảng nhiều cột thành thẻ thay vì cuộn ngang trong khung: nút Khoá / Xoá ở cột cuối bị khuất khi cuộn trong khung.
- Drawer / modal chiếm cả màn ở điện thoại: modal 620px trừ lề chỉ còn ~358px, form dài khó dùng.
- Ẩn nút chọn folder ở ≤ 767px: trình duyệt điện thoại không chọn được folder (`webkitdirectory`).
- Kiểm tablet ở 768×1024: mép hẹp nhất của khoảng tablet, dễ vỡ nhất.
- Ảnh chụp `scale: "css"` (390 / 768px ngang): 52 ảnh chỉ 3,0 MB trong repo; lưu trong thư mục con `app-screens/` để
  không trùng tên với ảnh màn chương của phiên khác.
- Ô "Sắp xếp theo" ở điện thoại được cắt chữ ("Hoạt động gần n…") thay vì đẩy nút Lưới / Danh sách xuống dòng.

## Ảnh hưởng tới màn chương

- `styles/tokens.css`: chỉ thêm class mới `.table-stack`, không đổi token hay kiểu sẵn có → màn chương không đổi.
- `app/app-shell.css`: quy tắc cảm ứng phạm vi `.app-shell` và `.drawer` → drawer Hoạt động / Phím tắt mở từ màn chương
  ở điện thoại hoặc tablet cảm ứng có nút ≥ 44px, ô nhập 16px. Phần còn lại của màn chương (ngoài shell) không đổi.
- `app/drawer.css`: ở điện thoại drawer / modal của màn chương cũng chiếm cả màn và khoá cuộn trang phía sau; link đầu mục
  drawer (VD tên chương trong Hoạt động) cao 44px khi cảm ứng.
- `features/home/home.css` (vùng thả): `DropZone` cỡ `md` của màn chương ở điện thoại ẩn nút "Chọn folder…", nút
  "Chọn file…" rộng hết vùng.
- `app/info-tip.css`: thay đổi chỉ trong `.app-shell` / `.drawer` → ⓘ trong panel Hiệu đính của màn chương không đổi.

## Phát hiện ngoài phạm vi

- `upload-chapter.spec.ts:22` giả định tài khoản chỉ có "Series e2e" (thả ZIP ở home vào đúng series đó). Chạy chung
  lượt với spec tạo chương ở series khác (như bộ 11 spec ở trên, có cả trên main) thì ZIP vào series của chương mới
  nhất, test hỏng và kéo theo `:174`. Nên để test tự tạo series riêng hoặc thả ở màn series.
- `apps/web/tsconfig.json` chỉ `include` `src` và gói web không có `@types/node` → mọi spec `e2e/*.spec.ts` không được
  `tsc` kiểm (chỉ Playwright bỏ kiểu rồi chạy). Spec mới đã thử kiểm riêng: chỉ còn lỗi thiếu kiểu Node như spec cũ.
- Khoá người dùng ở mục Người dùng dùng `window.confirm` (hộp thoại hệ thống), khác kiểu xác nhận tại chỗ của các màn
  khác; vẫn dùng được trên điện thoại nên giữ nguyên.
