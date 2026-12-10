---
phase: 3
title: "Phase 3: topbar-integration"
status: done
priority: P1
effort: "3h"
dependencies: [1, 2]
---

# Phase 3: Gắn vào thanh trên + menu ⋯ + Original ▾

## Goal

Thanh trên dùng `RunControl` + nút Xuất riêng. Menu `⋯` chỉ còn Hoạt động và Phím tắt. Nút Original có `▾` mở menu xem (Chia đôi). Workspace chạy được mọi `RunRequest`.

Thứ tự cụm phải: `[👁 Original ▾]  ↶ ↷  ⋯  [🤖 model ▾][▶ Chạy]  [Xuất]`.

## Files

- Modify: `apps/web/src/features/chapter/chapter-topbar.tsx`: thay khối nút chính bằng: `RunControl` khi `runOptions` khác `null`; nút của `primaryAction` (Tải ảnh / Huỷ / Cắt lại trang) khi `primaryAction` khác `null`; nút Xuất khi `exportVisible`.
- Modify: `apps/web/src/features/chapter/more-menu.tsx`: `MoreMenu` bỏ prop `commands`, `pending`, `onCommand` và bỏ mục Chia đôi. `OriginalToggle` thêm nút `▾` mở `ContextMenu` có mục "Chia đôi gốc / dịch" (checked). Nút mắt giữ nguyên hành vi. Nút `▾` luôn hiện khi trang có bản dịch hoặc đang ở chế độ Gốc/Chia đôi (đang Chia đôi phải có lối ra).
- Modify: `apps/web/src/features/chapter/chapter-workspace.tsx`:
  - Tính `runOptions(...)` từ `status`, `pages`, trang đang mở (`pageId` từ editor store), `selectedIds`, `counts.failed`.
  - Thêm nhánh mutation `{ run: RunRequest }` gọi đúng API: `commitChapter` (đi qua `flushTrim` như hiện nay), `translatePrepared`, `retranslate(chapterId, ids?)`, `rescanPages`, `retryFailed`. Dùng lại thông báo `chapter.workspace.*Queued` có sẵn.
  - Chạy với phạm vi `selected` thành công thì xoá lựa chọn, theo cách `translate-pages` đang làm (giữ lựa chọn mới nếu người dùng chọn lại trong lúc chờ).
  - Gộp các nhánh cũ trùng (`retranslate`, `translate-pages`, `retry`, `commit`, `prepare_only`, `translate`) vào nhánh `run` nếu không còn ai gọi. Nhánh chuột phải (`retranslatePage`, `rescanPage`) và nút "Dịch N trang" ở cột trang chuyển sang gọi `{ run: ... }` để chỉ còn một đường.
  - `onCommand` chỉ còn `upload`, `cancel`, `export`.
- Modify: `apps/web/src/features/chapter/primary-action.ts`: rút gọn `ChapterCommand` còn `"upload" | "commit" | "cancel" | "export"` (`commit` dùng cho Cắt lại trang).
- Modify: `apps/web/src/features/chapter/chapter-workspace.css`: style cụm mới; bỏ CSS chết của menu cũ nếu có.
- Modify: `apps/web/src/i18n/messages/en.json`, `vi.json`: bỏ key không còn dùng (`chapter.moreMenu.split*` chuyển nghĩa sang menu Original; `chapter.primaryAction.retranslate*`, `prepareOnly`, `retryFailed` nếu đã chuyển sang `chapter.runControl.*`). Kiểm bằng grep trước khi xoá.
- Modify: comment đầu file của `chapter-topbar.tsx` và `more-menu.tsx` cho khớp hành vi mới.

## Tasks

1. Sửa `more-menu.tsx` (Original ▾ + `⋯` gọn).
2. Sửa `chapter-topbar.tsx` (props mới: `run`, `onRun`, `runOff`, `exportVisible`, `exportPrimary`).
3. Sửa `chapter-workspace.tsx` (tính options, mutation `run`, gộp nhánh cũ, nối cột trang và chuột phải).
4. Dọn i18n và CSS chết; grep `chapter.primaryAction.` và `chapter.moreMenu.` để chắc không còn key mồ côi hay key thiếu.
5. Kiểm hành vi phím: `\` và giữ `O` vẫn chạy; `?` vẫn mở Phím tắt.

## Verification

- `pnpm --filter @mtl/web typecheck`
- `pnpm --filter @mtl/web test`
- `pnpm biome check apps/web`

## Risk

- `chapter-workspace.tsx` dài (~1780 dòng). Chỉ sửa khối "Thao tác chương" và chỗ render topbar / cột trang, không tách file thêm trong plan này.
- Gộp nhánh mutation có thể đổi thông báo hiện ra. Thông báo cho từng request phải giống hệt bản cũ (so theo key i18n).
