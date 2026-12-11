# resp-editor — Màn chương và editor trên điện thoại / tablet (11/12/2026 01:24)

Nhánh `feat/responsive-editor`, tách từ main `fc3af0e`. Phase: `plans/261211-0042-beta-prep-responsive-modal/phase-03-responsive-editor.md`.

## Kết quả

Đã dùng được màn chương và editor trên điện thoại (≤ 767px) và tablet (768–1199px) bằng thao tác chạm. Desktop (≥ 1200px) giữ nguyên. Spec điện thoại/tablet mới xanh (3/3). E2E desktop của màn chương/editor có 72/75 test xanh; 3 test đỏ đều đã đỏ sẵn trên main `fc3af0e` (bằng chứng ở mục 2). Unit test, typecheck web và biome đều xanh. Ảnh chụp đã lưu và đã soát bằng mắt.

## Đã làm gì

Các commit theo thứ tự:

- `9451b51`: phần nối dây cho chế độ điện thoại/tablet.
  - `features/editor/use-media.ts` gồm `usePhone`, `TABLET_QUERY` và `COARSE_QUERY`.
  - `features/chapter/visible-viewport.ts` (có test) theo dõi bàn phím ảo qua `visualViewport`.
  - Tấm trượt `ContextPanel sheet` thu lại khi kéo xuống; logic này nằm trong `sheetShouldClose` (có test).
  - Trên điện thoại, Hoàn tác / Làm lại chuyển xuống thanh đáy. Xuất, Xem gốc và Chia đôi chuyển vào menu ⋯; khi chương xong thì ⋯ có chấm nhấn.
  - Trên tablet, mọi panel đè lên canvas và đặt `chapterStore.cover`. Trên điện thoại có thêm `chapterStore.followSelection` để khối đang chọn luôn được cuộn cho lộ ra.
  - Thêm 3 key i18n, có cả vi lẫn en.
- `9f603a3`: file tiến độ `plans/reports/resp-editor-261211-progress.md`.
- `3d9fecf`: CSS bố cục điện thoại/tablet (`chapter-workspace.css`, `run-control.css`, `export-panel.css`) và thao tác chạm trên canvas.
  - Chụm 2 ngón để zoom; 1 ngón kéo nền để di chuyển canvas.
  - Chạm khối thì chọn ngay khi ngón vừa chạm; chạm nền thì bỏ chọn.
  - Ngón thứ hai đặt xuống sẽ huỷ nét hoặc khung đang vẽ dở.
  - Trên màn cảm ứng, tay nắm Transformer to 20px.
- `dc33251`: spec `apps/web/e2e/chapter-editor.mobile.spec.ts` và ảnh chụp.
- `61b819c`: thêm mục "Điện thoại và tablet (cảm ứng)" vào `docs/editor.md`.
- `a84ba00`: nhãn thanh đáy không còn bị cắt "…" khi chương nháp có 8 nút; spec phủ thêm tấm trượt Cắt mép.
- `e77289c`: tooltip của rail chỉ hiện khi rê chuột thật (`@media (hover: hover)`). Trước đó, sau khi chạm, tooltip dính lại và đè lên panel tablet vừa mở.

## Bằng chứng cho từng mục Done

### 1. Spec điện thoại (390×844, cảm ứng) phủ toàn luồng và không có cuộn ngang — XONG

Lệnh:

```
E2E_SHOTS=<…>/screenshots lockf …/heavy.lock nice -n 10 pnpm --filter @mtl/web exec playwright test --project=mobile chapter-editor.mobile.spec.ts
```

Kết quả: `3 passed (29.5s)`, lần chạy cuối sau `e77289c`.

Test `phone: translate, select, edit, move and resize a block by touch, use every bottom tool, export` chạy các bước sau:

1. Tạo chương nháp qua API, rồi mở tấm trượt Cắt mép.
2. Chạm "Dịch chương" (dùng worker giả), đợi 2 trang "Xong".
3. Dùng công cụ Chữ, kéo khung bằng 1 ngón để tạo khối, gõ chữ. Kiểm chữ đã lưu qua `GET /api/pages/:id`.
4. Chạm khối thì tấm trượt "Chọn & sửa" mở ra, nằm trên thanh đáy.
5. Chạm đúp để sửa chữ trên ảnh, rồi kiểm chữ đã lưu.
6. Kéo khối bằng 1 ngón và kiểm `x` đã lưu tăng lên.
7. Kéo tay nắm góc và kiểm `w` đã lưu tăng lên.
8. Chụm 2 ngón: % zoom tăng quá 20 điểm. Kéo nền 1 ngón: khung nhìn dời đi.
9. Lần lượt dùng Quét chữ, Tẩy chữ (vẽ một nét bằng 1 ngón và kiểm số nét tăng 1), Chọn, Văn bản (thu tấm trượt bằng cách kéo đầu tấm xuống), Hoàn tác và Làm lại.
10. Mở ⋯ › Xuất › "Tải chương (.zip)", chạy worker xuất, rồi kiểm toast "Đã xuất xong" có nút "Tải xuống".

Ở mỗi bước, `expectFits` kiểm ba điều: `scrollWidth ≤ innerWidth`, không nút hay hộp nổi nào lọt ra ngoài bề ngang màn, và thanh trên không tràn. Không có lỗi `pageerror`. Kéo và chụm nhiều ngón dùng CDP `Input.dispatchTouchEvent`.

Hai test tablet (dọc 820×1180 và ngang 1180×820) kiểm bốn điều: rail vẫn ở mép trái, cột trang vẫn hiện, panel Văn bản đè lên canvas mà canvas giữ nguyên bề ngang, và không còn tooltip nào hiện sau khi chạm.

### 2. E2E desktop của màn chương/editor vẫn xanh — XONG, CÓ LƯU Ý

Lệnh:

```
lockf …/heavy.lock nice -n 10 pnpm exec playwright test --project=desktop editor.spec.ts block-panel.spec.ts chapter-topbar.spec.ts chapter-tools.spec.ts rail-text-export.spec.ts proofread.spec.ts trim-auto-drop.spec.ts trim-learn-band.spec.ts trim-source.spec.ts draft-wheel-flip.spec.ts full-flow.spec.ts click-budget.spec.ts
```

Kết quả: `72 passed, 3 failed (5.4m)`. Ba test đỏ:

- `block-panel.spec.ts:317`: lỗi có sẵn, phase đã trừ ra.
- `click-budget.spec.ts:43`: mong chip "Đang cắt trang" nhưng nhận "Đang chờ lượt".
- `full-flow.spec.ts:16`: dòng 43 chờ `held.length > 0` thì hết giờ.

Để kiểm hai test sau, tôi tạm đưa `apps/web/src` về `fc3af0e` (`git checkout fc3af0e -- apps/web/src`), chạy lại riêng hai spec, rồi trả về HEAD; cây làm việc sạch. Trên mã của main, cả hai đỏ đúng với lỗi như trên. Nhánh này không sửa API, worker hay hai spec đó, nên đây là lỗi có sẵn chứ không phải hồi quy.

Sau `e77289c` (đổi quy tắc hiện tooltip, có ảnh hưởng tới desktop), tôi chạy lại các spec desktop có rê chuột vào rail là `chapter-tools`, `draft-wheel-flip` và `rail-text-export`: `15 passed`. Commit `a84ba00` chỉ sửa CSS bên trong media query điện thoại.

### 3. Unit test web, typecheck web và biome xanh — XONG

- `lockf … pnpm --filter @mtl/web test`: `Test Files 69 passed (69)`, `Tests 656 passed (656)`, kiểm font khớp (35 file).
- `lockf … pnpm --filter @mtl/web typecheck`: exit 0.
- `pnpm biome check apps/web`: `Checked 286 files … No fixes applied`, không lỗi, không cảnh báo. Đã chạy lại sau commit cuối.

Unit test và typecheck chạy trước `a84ba00`. Hai commit sau chỉ đổi CSS và spec e2e, mà cả hai không nằm trong phạm vi của vitest hay `tsconfig`.

### 4. Ảnh chụp điện thoại và tablet, đã tự soát — XONG

Ảnh nằm ở `plans/261211-0042-beta-prep-responsive-modal/screenshots/`:

| Ảnh | Nội dung |
|---|---|
| `phone-01-draft` | Chương nháp |
| `phone-02-main` | Màn chính sau khi dịch |
| `phone-03-sheet` | Tấm trượt khối |
| `phone-04-editing` | Đang sửa chữ trên ảnh, tấm trượt vẫn mở |
| `phone-05-zoomed` | Sau khi chụm phóng to |
| `phone-06-brush` | Tẩy chữ |
| `phone-07-text-sheet` | Tấm trượt Văn bản |
| `phone-08-more-menu` | Menu ⋯ |
| `phone-09-export` | Menu Xuất |
| `tablet-portrait`, `tablet-landscape` | Tablet dọc và ngang |

Khi soát, tôi thấy và đã sửa hai lỗi: nhãn thanh đáy bị cắt "…" khi có 8 nút (`a84ba00`), và tooltip dính sau khi chạm, đè lên panel tablet (`e77289c`). Các ảnh còn lại không thấy chữ tràn, nút bị che, hay khối bị tấm trượt che mất.

## Quyết định đã tự chốt

- **Tấm trượt là một hàng của lưới, không đè lên canvas.** Canvas thấp đi nhưng khối đang chọn không bị che, và `followSelection` cuộn khối cho lộ ra.
- **Danh sách trang trên điện thoại là dải ngang 40×56.** Đây là cách gọn nhất và chỉ cần CSS. Dải này ẩn khi tấm trượt hoặc bàn phím mở, để dành chỗ cho canvas.
- **Hoàn tác / Làm lại chuyển xuống thanh đáy; Xuất, Xem gốc và Chia đôi chuyển vào ⋯.** Thanh trên rộng 390px không đủ chỗ. Chấm trên ⋯ báo khi chương đã sẵn sàng xuất.
- **Ẩn chip ngôn ngữ trên điện thoại.** Vẫn đổi được ngôn ngữ ở cụm Chạy › Ngôn ngữ. Trên tablet chip chỉ còn icon.
- **Tablet giữ rail trái và cột trang; mọi panel đè lên canvas, panel Văn bản rộng tối đa 480px.** Canvas không bị bóp hẹp khi mở panel.
- **Nhãn công cụ hiện ngay dưới icon trên điện thoại.** Màn chạm không có rê chuột để hiện tooltip.
- **Chạm khối thì chọn ngay khi chạm.** Trên điện thoại, panel khối luôn đợi hết một cửa sổ chạm đúp (`Konva.dblClickWindow`) mới mở, để lần chạm thứ hai không trượt khỏi khối khi canvas đổi cỡ.
- **Ô nhập trong tấm trượt dùng chữ 16px**, để Safari iOS không tự phóng to khi focus.
- **Tooltip rail chỉ hiện với `(hover: hover)`.** Trên desktop không có gì thay đổi.
- **Biến CSS mới khai báo cục bộ trong `chapter-workspace.css`** (`--cw-vv-top`, `--cw-kb`, `--cw-vh`, `--cw-cover`), không sửa `tokens.css`.
- **Spec dùng CDP `Input.dispatchTouchEvent` cho kéo và chụm**, vì Playwright chỉ có `tap`. Test tablet chạy trong project `mobile` và đổi `viewport`, nên vẫn là màn cảm ứng.

## Phát hiện ngoài phạm vi (không sửa)

- **`click-budget.spec.ts:43` và `full-flow.spec.ts:16` đỏ ngay trên main `fc3af0e`** trong môi trường e2e này. Cách tái hiện và thông báo lỗi ở mục 2. Session điều phối nên kiểm trên main.
- **`apps/web/index.html` nên thêm `interactive-widget=resizes-content` vào viewport meta.** Có thể cân nhắc cả `maximum-scale=1`. Khi đó Android co layout theo bàn phím và iOS không tự phóng khi focus ô chữ nhỏ hơn 16px. File này không thuộc danh sách được sửa.
- **Ô sửa chữ ngay trên canvas có cỡ chữ theo zoom, có thể nhỏ hơn 16px.** iOS có thể tự phóng to khi focus. Chưa làm chức năng zoom tới ≥ 16px khi sửa; sửa viewport meta ở mục trên sẽ giải quyết phần lớn.
- **Chọn nhiều trang (Ctrl/Shift-click ở danh sách trang) chưa có đường cảm ứng.** Có cách thay là phạm vi "trang đang mở" của cụm Chạy, nên đây không phải lỗi chặn.
- **Menu ⋯ trên điện thoại vẫn có "Phím tắt (?)".** Mục này ít giá trị trên màn chạm nhưng vô hại.
- **Mới chỉ thử trên Chromium giả lập (Pixel 7) và tablet giả lập, chưa thử máy thật.** Riêng Safari iOS (visualViewport, bàn phím, chạm đúp) nên smoke trên máy thật trước beta.

## Câu hỏi còn mở

- Ai sẽ xử lý hai test desktop đỏ sẵn trên main (`click-budget:43`, `full-flow:16`): session điều phối, hay một session khác có quyền sửa API và e2e?
