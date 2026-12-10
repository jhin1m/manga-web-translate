# Kiểm tra: cụm Chạy kiểu Koharu trên màn chương

Plan: [261126-1629-chapter-run-control-redesign](../261126-1629-chapter-run-control-redesign/plan.md)

## Kết quả

Mọi gate đều qua. Có một e2e hỏng, nhưng nó hỏng cả trên code gốc.

| Kiểm tra | Kết quả |
|---|---|
| `pnpm --filter @mtl/web typecheck` | Qua |
| `pnpm --filter @mtl/web test` | 67 file, 648 test, đều qua |
| `pnpm biome check apps/web apps/api` | Sạch |
| `vitest test/translate-chain.test.ts -t rescan` (API, Postgres dev) | 3/3 qua, gồm kiểm cờ `manual_cleanup` |
| E2e `i18n-en-smoke`, `chapter-topbar`, `upload-chapter` (chạy lại sau khi sửa theo review) | 13/13 qua |
| E2e `editor`, `rail-text-export`, `block-panel` (lượt đầu) | Qua, trừ 1 test bên dưới |

Test hỏng: `block-panel.spec.ts:317`, nhấp đúp vào khối khi panel đang thu. Khi `git stash` các thay đổi trong `apps/`, test này vẫn hỏng y hệt. Lỗi có từ trước, không liên quan tới plan này.

Ở một lượt có test `upload-chapter` bị quá giờ khi chạy nối ngay sau `i18n-en-smoke`. Chạy lại riêng cũng như chạy chung với `chapter-topbar` đều qua, nên đây là lỗi chập chờn do tải máy.

## Soát bằng mắt (app dev, tiếng Việt, chương đã xong)

- Thanh trên có `[Gốc ▾] ↶ ↷ ⋯ [deepseek-flash ▾][▷ Chạy] [Xuất]`. Xuất là nút màu nhấn. Nút Chạy là nút phụ, đang tắt, tooltip ghi "Mọi bước đã xong — chọn Làm lại để chạy lại".
- Màn chính của popover có 4 dòng: Cả chương / Chạy tiếp / deepseek-flash / Anh → Việt, cùng link Cài đặt pipeline.
- Màn Bước:
  - Hiện 4 bước, mỗi bước "✓ 1/1"; bước 1–3 có vạch nối.
  - Chọn "Dịch lại" thì nút thành "Dịch lại chương" và dòng tóm tắt khớp theo.
  - Esc lùi về màn chính, Esc lần nữa thì đóng popover.
- Phần tiếng Anh: e2e `i18n-en-smoke` kiểm toàn màn không còn chữ tiếng Việt và thấy nút "Translate chapter". Chưa soát tiếng Anh bằng mắt.

## Chưa kiểm trên app thật

Các trường hợp sau đã có unit test hoặc e2e có route giả lập, nhưng chưa bấm thử trên app thật:

- chương có trang lỗi;
- chương thiếu vài trang;
- "Quét lại từ đầu" khi có trang đã tẩy chữ tay.
