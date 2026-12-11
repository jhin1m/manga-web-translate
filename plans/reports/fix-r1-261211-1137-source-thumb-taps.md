# Sửa R1: chạm ảnh nhỏ ảnh gốc trên điện thoại là xoá ảnh (11/12/2026)

Session `fix-r1`, nhánh `fix/source-thumb-taps` (tách từ `integrate/beta-prep` tại `c8e856b`). Lỗi gốc: R1 trong
`plans/reports/code-reviewer-261211-fixes-review.md`.

## Kết quả

**R1 đã hết, có e2e chứng minh.** Trên điện thoại (≤ 767px), chạm vào tâm ảnh nhỏ nào của chương nháp cũng mở đúng
ảnh đó, và không gửi request đổi ảnh gốc nào lên server. Muốn xoá hay khôi phục ảnh thì dùng nút ⋯ của ảnh đang mở.
Desktop và tablet giữ nguyên.

## Đã làm

| Commit | Nội dung |
|---|---|
| `b63799b` fix(web) | `source-rail.tsx`: trên điện thoại (`usePhone`), bỏ nút Xoá / Khôi phục ở góc từng ảnh. Thay bằng một nút ⋯ (`Thao tác ảnh n`) chỉ ở ảnh đang mở, mở menu ảnh sẵn có (Đưa lên đầu / Lên 1 / Xuống 1 / Đưa xuống cuối / Xoá ảnh n hoặc Khôi phục ảnh n). `chapter-workspace.css` (chỉ trong media điện thoại): mục có ⋯ thành hàng ngang, ⋯ nằm cạnh phải thumbnail với vùng chạm 44×44 không đè lên thumbnail nào; cờ góc bám mép trái thumbnail. Thêm key `chapter.sourceRail.actionsAria` (vi + en). |
| `e08560a` test(web) | `chapter-editor.mobile.spec.ts`: test mới cho chương nháp 3 ảnh, kèm helper `thumbHits` (`elementFromPoint` tại tâm mỗi thumbnail phải là chính nó; vùng chạm ⋯ không giao thumbnail nào). Thêm cùng phép kiểm cho dải trang của chương đã dịch trong test điện thoại chính. `draftChapter` nhận số ảnh. |
| `fc4b02e` docs(editor) | `docs/editor.md`: ghi nút ⋯ trên điện thoại ở mục ảnh gốc và mục điện thoại; sửa cỡ dải ảnh cũ 40×56 thành 44×60. |

Menu sẵn có đã có lệnh Xoá ảnh n / Khôi phục ảnh n, nên không cần thêm lệnh xoá mới. Key mới duy nhất là nhãn của nút ⋯.

## Bằng chứng

Test mới: `phone: tapping the middle of a source thumbnail opens that image and never deletes one; ⋯ deletes and restores it`.

- Chạm vào tâm từng ảnh theo thứ tự 1, 2, 3, 2, 1, 3. Có lượt chạm vào chính ảnh đang mở, và có lượt ⋯ nằm trước hoặc sau
  ảnh được chạm.
- Sau mỗi lượt chạm, kiểm:
  - ảnh đó có `aria-current="page"`;
  - canvas hiện "Ảnh gốc n";
  - không có menu nào mở;
  - `thumbHits` trả về `{ bad: [], thumbs: 3, acts: ["Thao tác ảnh n"] }`.
- Sau cả loạt chạm:
  - không có request nào không phải GET tới `/source-files/`;
  - API trả `skip` của cả 3 ảnh là `null`;
  - dải ảnh không có nút "Xoá ảnh n" / "Khôi phục ảnh n" nào.
- Xoá ảnh 3 qua ⋯: ảnh thành "Ảnh 3 · Đã xoá", đầu dải hiện "đã bỏ 1", API trả `[null, null, "user"]`, ảnh 3 vẫn đang mở.
  Khôi phục qua ⋯: API trả `[null, null, null]`.
- `expectPhoneFits` (mọi nút ≥ 44px, không tràn màn) đạt cả lúc mở menu ⋯.

**Đỏ trên code cũ, xanh trên code mới.** Lệnh:
`lockf …/heavy.lock nice -n 10 pnpm exec playwright test --project=mobile e2e/chapter-editor.mobile.spec.ts -g "source thumbnail"`.

- **Code cũ** (`source-rail.tsx` + CSS lấy tạm từ `c8e856b`, giữ test mới, sau đó trả lại HEAD): **1 failed**.
  - Chạm vào tâm ảnh 2 và ảnh 3 không mở được ảnh (`aria-current` vẫn trống).
  - `thumbHits` báo `tâm Ảnh 2 trúng Xoá ảnh 2`, `tâm Ảnh 1 · Đã xoá trúng Khôi phục ảnh 1`, `Xoá ảnh 3 đè lên Ảnh 3`, …
  - Trình duyệt đã gửi 6 request: `PATCH {"skip":"user"}` ×3 và `PATCH {"skip":null}` ×3. Mỗi ảnh bị chạm hai lần, nên
    lượt chạm sau vô tình khôi phục ảnh mà lượt trước đã xoá.
- **Code mới:** 1 passed (1,9 giây).

Ảnh chụp lượt chạy (`E2E_SHOTS`) cho thấy ⋯ nằm cạnh ảnh đang mở ở cả dải ảnh gốc lẫn dải trang. Ảnh lưu ở scratchpad và
đã xoá khi dọn.

## Kiểm tra đã chạy

Mọi lệnh nặng chạy qua `lockf /private/tmp/claude-501/s/187672730855/scratchpad/atoz/heavy.lock nice -n 10`. Hai lượt
e2e chạy tuần tự trong cùng một lần giữ khoá.

| Lệnh | Kết quả |
|---|---|
| `pnpm exec playwright test --project=mobile` (toàn bộ project mobile) | 18 passed (1,2 phút), gồm test mới và test điện thoại chính có phép kiểm dải trang |
| `pnpm exec playwright test --project=desktop e2e/trim-source.spec.ts e2e/trim-auto-drop.spec.ts e2e/trim-learn-band.spec.ts e2e/upload-chapter.spec.ts e2e/chapter-tools.spec.ts` | 16 passed (1,0 phút). `upload-chapter` vẫn xoá ảnh bằng nút góc thumbnail trên desktop |
| `pnpm --filter @mtl/web typecheck` | sạch (exit 0) |
| `tsc` riêng cho `chapter-editor.mobile.spec.ts` (tsconfig tạm) | chỉ còn lỗi có từ trước: import động `/src/features/editor/store.ts` do Vite giải lúc chạy. Phần code mới không có lỗi kiểu |
| `pnpm --filter @mtl/web test` (unit web, gồm parity vi/en và không chuỗi tiếng Việt cứng) | 70 file, 658/658 xanh |
| `pnpm exec biome check apps/web/src apps/web/e2e apps/api/src apps/api/test scripts` | 473 file, không lỗi |

## Quyết định đã tự chốt

- **Chỗ đặt ⋯ trên điện thoại:** đặt ngay bên phải thumbnail đang mở. Thumbnail 44px không còn chỗ cho một vùng chạm
  44px nằm trong nó mà không đè lên.
  - Cái giá: khi đổi ảnh đang mở, các thumbnail nằm giữa ảnh cũ và ảnh mới dời 48px. Thumbnail sau ảnh mới giữ nguyên chỗ.
  - Chạm nhầm vào chỗ ⋯ mới hiện ra chỉ mở menu, không xoá gì.
  - Không chọn cách "hàng 44px dưới thumbnail", vì dải sẽ cao thêm.
- **Dải trang của chương đã dịch cũng đổi:** ⋯ của trang đang mở cũng nằm cạnh thumbnail thay vì chồng lên.
  - Lý do: CSS dùng chung, và điều phối yêu cầu thống nhất với dải trang.
  - Lỗi phụ được sửa luôn: review ghi rằng chạm vào tâm trang đang mở thì trúng "Thao tác trang 1".
  - Chỉ đổi trong media điện thoại.
- **Cách đổi nút theo cỡ màn:** dùng `usePhone()` để render nút theo màn. Không render cả hai rồi ẩn bằng CSS.
  - DOM desktop và tablet nhờ vậy giữ nguyên.
  - Hook này đã được màn chương dùng sẵn.
- **Kiểm mềm trong vòng chạm:** test dùng `expect.soft`, để một lượt hỏng vẫn chạy hết vòng và báo đủ mọi request đã gửi.
- **Số chương 8211:** chọn để không trùng số chương spec khác đang dùng.

## Phát hiện ngoài phạm vi

- **Menu ⋯ che mất nút ⋯ trên điện thoại.** `ContextMenu` kẹp menu vào mép dưới màn, nên menu nằm đè lên dải ảnh. Hệ quả:
  chạm ⋯ lần nữa để đóng không làm được (phải chạm ra ngoài hoặc chọn một mục). Dải trang có sẵn hành vi này từ trước. Có
  thể mở menu lên phía trên nút. Không chặn.
- **Hai spec dùng chung số chương 8101.** `editor.spec.ts` (desktop) và `chapter-editor.mobile.spec.ts` cùng tạo chương
  8101 trong một series. Hiện vẫn chạy được, ghi lại để biết.
- **Tooltip ảnh gốc vẫn ghi "chuột phải: xoá ảnh".** Trên điện thoại không hiện tooltip nên không ảnh hưởng.

## Dọn dẹp

- Không bật server nào ngoài các server Playwright tự bật và tự tắt (cổng 8797 / 5181).
- Không đụng các cổng 8787 / 8788 / 5180 hay DB `mtl`.
- Đã xoá `apps/web/test-results` và các file tạm của tôi trong scratchpad.
