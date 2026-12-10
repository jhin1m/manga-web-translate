# resp-editor — tiến độ (cập nhật 11/12/2026 01:40)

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

## Xong thêm

- 3d9fecf: CSS điện thoại / tablet (`chapter-workspace.css`, `run-control.css`, `export-panel.css`) + cảm ứng canvas
  (chụm, kéo nền, `onTouchStart` chọn khối, tay nắm 20px khi cảm ứng).
- dc33251: `apps/web/e2e/chapter-editor.mobile.spec.ts` (3 test xanh: điện thoại + tablet dọc / ngang) + ảnh chụp ở
  `plans/261211-0042-beta-prep-responsive-modal/screenshots/` (đã soát bằng mắt).
- `docs/editor.md` mục "Điện thoại và tablet (cảm ứng)" (chưa commit lúc ghi).

## Còn lại

1. E2E desktop màn chương/editor (đang chạy, log `/private/tmp/claude-501/s/957944506423/scratchpad/desktop-e2e.log`).
2. Unit web đầy đủ (`pnpm --filter @mtl/web test`, qua khoá), typecheck web, biome.
3. Báo cáo cuối + 3 dòng Status.
