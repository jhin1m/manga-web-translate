# resp-editor — tiến độ (11/12/2026 01:05)

Nhánh `feat/responsive-editor`. Phase: `plans/261211-0042-beta-prep-responsive-modal/phase-03-responsive-editor.md`.

## Đã xong (commit 9451b51)

- `features/editor/use-media.ts`: `usePhone()` (≤ 767px), `TABLET_QUERY` (768–1199), `COARSE_QUERY`.
- `features/chapter/visible-viewport.ts` (+ test): đặt `--cw-vv-top`, `--cw-kb`, `--cw-vh`, `data-kb` trên `.cw` theo
  `visualViewport` (bàn phím ảo). CSS chưa dùng các biến này.
- `context-panel.tsx` (+ test `sheetShouldClose`): prop `sheet` → vạch nắm `.cw-panel-grip` + kéo đầu panel xuống để thu.
- `tool-rail.tsx`: `children` sau Văn bản; `chapter-topbar.tsx`: `UndoRedo rail` (export), prop `phone` (bỏ Gốc,
  Hoàn tác/Làm lại, Xuất khỏi thanh trên; ⋯ dạng `compact`); `more-menu.tsx`: ⋯ thêm Xuất (+ chấm `data-attention`
  khi chương xong), Xem gốc, Chia đôi.
- `chapter-workspace.tsx`: `phone`/`tablet`, `rootRef` + `useVisibleViewport`, `data-sheet` khi panel mở trên điện thoại,
  `overlay` (tablet: mọi panel đè canvas) → `setCover` + `--cw-cover`; điện thoại luôn đợi `dblClickWindow` mới mở
  panel khối; `chapterStore.followSelection` (điện thoại) để `revealSelection` chạy cả khi `cover` = 0.
- `export-menu.tsx`: điện thoại không đặt `right` inline; `run-control.tsx`: nhãn nút Chạy trong `.cw-run-go-label`.
- `page-rail.tsx` / `source-rail.tsx`: `scrollIntoView` thêm `inline: "nearest"`.
- i18n: `chapter.toolRail.undo`, `chapter.toolRail.redo`, `chapter.moreMenu.moreExportReady` (vi + en).

## Còn lại

1. CSS (chưa viết): cuối `chapter-workspace.css` — `.cw` dùng `inset: var(--cw-vv-top,0px) 0 var(--cw-kb,0px)`,
   pager `left: calc(50% + var(--cw-cover, var(--cw-overlay-w)) / 2)`; `@media (max-width: 1199px)` ẩn tên series
   (sr-only), chip ngôn ngữ chỉ icon, ẩn `.cw-run-model-name`; tablet: lưới 3 cột, mọi `.cw-panel` vào `main` đè canvas
   (Văn bản rộng `min(480px,100%)`); điện thoại: lưới 1 cột `top/band/main/panel/thumbs/tools`, rail thành thanh đáy
   (nhãn `.cw-tip strong` dưới icon), panel = tấm trượt (max-height `calc(var(--cw-vh,100dvh)*.5)`, Văn bản .62, bo
   góc, animation), `.cw[data-sheet] .cw-thumbs` và `.cw[data-kb]` thanh đáy/dải trang ẩn, dải trang ngang (thumb
   40×56), `.cw-doctabs` cuộn ngang, `.cw-tool-form` 1 cột, menu ⋯ mục cao 44px, chấm `[data-attention]`.
   `run-control.css`: điện thoại `.cw-run-pop` fixed left/right 8px top 56px, nhãn nút Chạy cắt "…".
   `export-panel.css`: điện thoại `.exp-menu` left/right 8px, width auto.
2. Cảm ứng trên canvas (`ChapterCanvas.tsx`, `TextBoxNode.tsx`, `TextLayer.tsx`): chụm 2 ngón zoom + kéo, 1 ngón kéo nền
   ở công cụ Chọn (chạm không di = bỏ chọn), ngón thứ 2 huỷ nét/khung đang vẽ và dừng kéo khối; `onTouchStart` chọn khối;
   Transformer `anchorSize` 20 + `rotateAnchorOffset` lớn khi `(pointer: coarse)`; (tuỳ) zoom để chữ ≥ 16px khi sửa trên
   điện thoại.
3. Spec `apps/web/e2e/chapter-editor.mobile.spec.ts` (CDP `Input.dispatchTouchEvent` cho kéo/chụm; chương nháp tạo qua
   API không commit → bấm "Dịch chương" → worker giả; Chữ kéo khung tạo khối → chạm chọn → chạm đúp sửa → kéo → đổi cỡ
   → từng nút thanh đáy → ⋯ › Xuất; kiểm `scrollWidth ≤ innerWidth` mỗi bước; test tablet 820×1180 và 1024×768) + chụp
   ảnh vào `plans/261211-0042-beta-prep-responsive-modal/screenshots/` khi đặt `E2E_SHOTS`.
4. Chạy e2e desktop màn chương/editor (danh sách ở mục Done 2), unit web, typecheck web, biome.
5. `docs/editor.md` mục responsive; báo cáo cuối `plans/reports/resp-editor-261211-<HHMM>-*.md` + 3 dòng Status.

## Theo mục Done của phase

1. Spec mobile: chưa có. 2. E2E desktop: chưa chạy. 3. Unit/typecheck/biome: xanh ở 9451b51. 4. Ảnh chụp: chưa.
