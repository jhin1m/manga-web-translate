# Sửa M1: menu ⋯ bị giới hạn chiều cao trên điện thoại luôn để lộ một nửa mục cuối còn thấy (11/12/2026)

Session: fix-m1. Nhánh `fix/menu-peek-last-item`, tách từ `integrate/beta-prep` (`e2ebf7d`). Lỗi gốc: M1 trong
`plans/reports/code-reviewer-261211-landscape-menu-review.md`.

## Kết quả

M1 đã hết. Ở bề ngang 667, với mọi chiều cao làm menu ⋯ phải cuộn (từ 236 đến 372px với menu ảnh gốc, từ 236 đến 328px
với menu trang), mục cuối còn thấy luôn hiện đúng 22/44px, tức 50%. Không còn mức nào đường cắt rơi đúng ranh giới hai
mục. Ở 667×320 (viewport của báo cáo lỗi), menu ảnh gốc giờ cao 160px thay vì 176px: "Đưa xuống cuối" bị cắt một nửa, nên
nhìn là biết còn mục bên dưới. Menu vẫn không đè dải hay ⋯, mỗi mục vẫn cao 44px. Desktop, tablet, điện thoại dọc và các
mức menu không bị giới hạn chiều cao giữ nguyên số đo như code cũ.

## Đã làm

| Commit | Nội dung |
|---|---|
| `bac2c02` fix(web) | `apps/web/src/features/chapter/context-menu.tsx`: thêm `peekHeight`, sửa đoạn focus mục đầu. |
| `913e012` test(web) | `apps/web/e2e/chapter-editor.mobile.spec.ts`: helper `menuPeek` và test quét chiều cao 270→392. |
| `a758831` docs(editor) | `docs/editor.md`: câu mô tả menu ⋯ trên điện thoại xoay ngang nêu thêm việc làm tròn chiều cao. |

**Cách sửa:**
- `peekHeight(el, room)` chỉ chạy trong nhánh menu bị giới hạn chiều cao (`keepClear` có giá trị và `height > room`).
  - Hàm tìm mục bị đường cắt `room` cắt ngang, dựa trên `offsetTop` / `offsetHeight` thật của từng mục.
  - Mục đó đã hiện 40–60% thì giữ nguyên `room`.
  - Không thì hạ chiều cao xuống mức lớn nhất ≤ `room` mà mục cuối còn thấy hiện đúng một nửa.
  - Kết quả luôn ≤ `room`, nên đáy menu vẫn là `keep.top − 4` và menu không bao giờ đè dải.
- **Focus mục đầu khi mở menu:** đổi sang `focus({ preventScroll: true })`.
  - Nếu mục đó chưa hiện trọn, menu cuộn vừa đủ để nó hiện trọn và mục sau vẫn lộ một nửa.
  - Lý do: menu ảnh gốc của ảnh 1 focus "Xuống 1", mục thứ 3, vì "Đưa lên đầu" và "Lên 1" bị tắt. Ở chiều cao thấp, mục
    này rơi đúng vào mục bị cắt nửa. Khi đó cuộn mặc định của `focus()` đặt nó sát mép dưới, và menu lại trông như đã đủ
    mục. Lần chạy đầu sau bản sửa thứ nhất bắt được đúng lỗi này ở 270–298px.
- Không chạm `move()` (↑/↓/Home/End). Probe bàn phím ở 640×300 cho kết quả giống hệt code cũ, kể cả `scrollTop`.

## Bằng chứng

**1. Test mới đỏ trên code cũ.** Chạy trước khi sửa `context-menu.tsx`:

```
lockf …/atoz/heavy.lock nice -n 10 pnpm exec playwright test --project=mobile e2e/chapter-editor.mobile.spec.ts -g "heights 270"
```

- Exit 1, với 22 mức sai.
- Ví dụ ở menu ảnh gốc:
  - 318–326px: "Đưa xuống cuối" hiện 82–100%, "Xoá ảnh 1" khuất.
  - 330–334px: "Xoá ảnh 1" chỉ hiện 9–18%.
  - 362–370px: "Xoá ảnh 1" hiện 82–100%.
- Ví dụ ở menu trang:
  - 318–326px: "Ẩn trang 1" hiện 82–100%.
  - 274–282px: "Bỏ chỉnh sửa tay trang 1" hiện 82–100%.
- Log: `/private/tmp/claude-501/s/864301254132/scratchpad/old-sweep.log`.

**2. Trên code mới:**

```
lockf …/heavy.lock nice -n 10 pnpm exec playwright test --project=mobile e2e/chapter-editor.mobile.spec.ts -g "phone landscape"
```

- 5/5 xanh: 4 test xoay ngang cũ (667×320, 640×300) và test quét mới.
- Log: `/private/tmp/claude-501/s/864301254132/scratchpad/new-landscape2.log`.

**Test quét kiểm gì:**
- Quét bề ngang 667, chiều cao từ 270 đến 392px, bước 4px, cho cả menu ảnh gốc 5 mục và menu trang 4 mục (đã sửa tay).
- Mỗi khi menu cuộn được (`scrollHeight > clientHeight`), kiểm:
  - mục cuối còn thấy hiện 25–75%;
  - mục đang focus hiện trọn;
  - mọi mục cao ≥ 44px.
- Ở mọi mức, kiểm:
  - menu không đè dải hay ⋯ (`menuClear`);
  - dưới tâm ⋯ vẫn là ⋯.
- Kiểm thêm:
  - mỗi menu phải có ít nhất 10 mức bị giới hạn chiều cao, để test không chạy suông;
  - không có request ghi nào và không có lỗi trang.

**3. Probe của reviewer chạy lại trên code mới.**
- Probe là `zz-lm-probe.mobile.spec.ts`, chép tạm vào `e2e/` rồi xoá sau khi chạy. Kết quả: 5/5 đạt.
- Đối chiếu với `head-probe.log` của reviewer (code cũ), bỏ qua dòng quét, còn 60 dòng số đo:
  - Chỉ 4 dòng khác: menu ảnh gốc và menu trang ở 667×320 và 568×320. Ở cả 4 dòng, `maxHeight` giảm từ 176 xuống 160px
    và mục cuối còn thấy hiện 22px thay vì 38px.
  - Khác thêm một dòng `tap Xoá after scroll`, nhưng chỉ khác ID chương. Lệnh gửi vẫn là `PATCH {"skip":"user"}`.
  - 740×304 và 640×300 không đổi, vì mục bị cắt ở đó vốn đã hiện 41–50%.
  - Điện thoại dọc, tablet 844×390 và 932×430, desktop 1920×1080, 900×700, menu ⋯ thanh trên và chuỗi phím ở 640×300:
    giống hệt từng con số.
- Quét 2px, chiều cao 236→392:
  - Code mới: 0 mức sai trong 69 mức menu ảnh gốc phải cuộn và 47 mức menu trang phải cuộn.
  - Code cũ: 45 mức sai ở menu ảnh gốc và 25 mức sai ở menu trang.
- Log: `/private/tmp/claude-501/s/864301254132/scratchpad/new-probe.log`.

**4. Bộ kiểm đầy đủ**, chạy tuần tự qua `heavy.lock` với `nice -n 10`:

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @mtl/web typecheck` | exit 0 |
| `pnpm --filter @mtl/web test` | 70 file, 658 test đạt |
| `npx biome check .` | 544 file, không lỗi |
| `pnpm exec playwright test --project=mobile` (toàn bộ) | 25/25 đạt, gồm test mới (33s) |
| `pnpm exec playwright test --project=desktop e2e/chapter-tools.spec.ts e2e/upload-chapter.spec.ts` | 11/11 đạt |

Log nằm cùng thư mục scratchpad: `typecheck.log`, `unit.log`, `biome.log`, `e2e-mobile.log`, `e2e-desktop.log`.

## Quyết định đã tự chốt

- **Giữ `room` khi mục bị cắt đã hiện 40–60%, ngoài khoảng đó thì hạ về đúng 50%.** Cắt giữa mục làm chữ bị cắt ngang, là
  dấu hiệu rõ nhất. Khoảng 40–60% giúp không mất chỗ khi đường cắt vốn đã gần giữa mục.
- **Tính theo vị trí thật của từng mục, không giả định mọi mục cao 44px.** Code không phụ thuộc cỡ mục trên điện thoại.
- **Không thêm vệt mờ ở mép dưới.** Làm tròn chiều cao đã đủ, và điều phối ưu tiên cách này.
- **Chỉ sửa cuộn lúc focus mục đầu, không sửa cuộn khi bấm ↑/↓.** Lỗi M1 là chuyện người dùng chạm khó phát hiện mục bị
  khuất. Người dùng bàn phím đi vòng qua đủ mục, và hành vi bàn phím đã được reviewer kiểm. Giữ nguyên giúp không đổi phần
  đó.
- **Mở menu ở mức rất thấp (236–298px), focus vào mục thứ 3:** menu cuộn sẵn, để lộ 4px đáy của mục trước. Phần đó trống,
  vì nút không có nền và chữ nằm giữa nút. Chấp nhận được, đổi lại mục được focus hiện trọn và mục sau lộ một nửa.

## Phát hiện ngoài phạm vi

- I1 trong báo cáo review vẫn còn, tôi không sửa: ở bố cục tablet 932×430, menu ⋯ của trang thấp đè lên ⋯, và chạm lại gửi
  "Dịch lại trang". Việc này cần chủ dự án quyết.
- L1 vẫn như cũ: menu không có chiều cao tối thiểu. Dưới khoảng 198px, `peekHeight` giữ nguyên `room`, vì không đủ chỗ cho
  nửa mục đầu.

## Câu hỏi còn mở

Không có.
