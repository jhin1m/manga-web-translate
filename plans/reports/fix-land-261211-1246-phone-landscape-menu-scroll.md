# Sửa B1 + L1: menu ⋯ trên điện thoại xoay ngang thấp không còn đè dải ảnh, 11/12/2026

Session: `fix-land`. Nhánh `fix/menu-low-landscape`, tách từ `integrate/beta-prep` (`8665f47`). Lỗi gốc: B1 và L1 trong
`plans/reports/code-reviewer-261211-n1-review.md`.

## Kết quả

B1 đã hết. Trên điện thoại xoay ngang thấp, khi phía trên dải không đủ chỗ cho cả menu ⋯, menu thấp lại vừa phần trống
đó và cuộn bên trong. Menu không còn đè lên dải ảnh hay nút ⋯ nữa. Vì vậy chạm ⋯ lần nữa chỉ đóng menu, và chuỗi 4 lần
chạm cách 450ms không gửi request ghi nào. Desktop và tablet giữ nguyên cách đặt menu cũ. L1 (chữ "luôn" trong docs và
comment) đã được sửa cho khớp với cách làm mới.

## Đã làm

| Commit | Nội dung |
|---|---|
| `68fb85c` fix(web) | `context-menu.tsx`: khi lật menu lên trên `keepClear` mà phía trên thiếu chỗ, đặt `maxHeight = keep.top − 4 − 8` (khe 4px trên dải, lề 8px mép màn) rồi bật `overflow-y: auto` và `overscroll-behavior: contain`. Chiều cao menu đo bằng `rect.height + scrollHeight − clientHeight`, nên lần đo lại vẫn ra đủ mọi mục. `chapter-workspace.css`: mục menu có `flex: none`, để menu cuộn chứ không ép các mục thấp lại. Sửa comment đầu file `context-menu.tsx`, `source-rail.tsx` và `page-rail.tsx` (L1). |
| `379f2ee` test(web) | `chapter-editor.mobile.spec.ts`: 4 test mới, gồm dải ảnh gốc và dải trang, mỗi dải chạy ở 667×320 và 640×300. Thêm helper `centerOf`, `trackWrites`, `scrollMenuToLast`, `sourceFiles`, `tapSameSpot`, `editEveryPage`. Test N1 cũ dùng lại `sourceFiles` thay cho bản sao giống hệt. |
| `40e38a3` docs(editor) | `docs/editor.md`: bỏ chữ "luôn mở phía trên dải". Thay bằng: menu mở phía trên dải và không bao giờ đè dải; thiếu chỗ thì menu thấp lại và cuộn bên trong để tới mục cuối. |

**Mỗi test mới làm theo thứ tự sau:**

1. Mở ⋯. Kiểm menu không đè dải hay ⋯ (`menuClear`), và dưới tâm ⋯ vẫn là chính ⋯.
2. Chạm ⋯ lần nữa: menu đóng, `aria-expanded="false"`, không có request ghi.
3. Mở lại rồi vuốt trong menu bằng cử chỉ chạm thật (`Input.synthesizeScrollGesture`, nguồn `touch`). Kiểm:
   - menu thấp hơn nội dung của nó, tức là đúng nhánh phải cuộn;
   - đã cuộn tới cuối;
   - menu vẫn mở và vẫn không đè dải;
   - mục cuối ("Xoá ảnh 1" hoặc "Ẩn trang 1") hiện trọn trong menu và chạm được.
4. Chạm ⋯ để đóng.
5. Chạm 4 lần, cách 450ms, vào chỗ cũ của ảnh nhỏ thứ 3 (ảnh gốc) hoặc thứ 2 (trang). Sau mỗi lần chạm:
   - dưới ngón tay là ⋯, không phải mục menu;
   - nếu menu đang mở thì nó không đè dải.
   Test cũng đòi menu phải mở ít nhất một lần trong chuỗi, để chắc rằng nhánh "menu đang mở rồi chạm lần nữa" thật sự
   được chạy.
6. Không có request nào khác GET. Với dải ảnh gốc, kiểm thêm thứ tự ảnh và `skip` trả về từ API không đổi.

## Bằng chứng

Mọi lệnh nặng chạy qua `lockf …/atoz/heavy.lock nice -n 10`. Log nằm trong `/private/tmp/claude-501/s/818186270005/scratchpad/`.

| Lệnh | Kết quả |
|---|---|
| `pnpm exec playwright test --project mobile -g "phone landscape"` trên code đã sửa (`land-fix-1.log`) | **4/4 xanh** |
| Cùng lệnh, nhưng `context-menu.tsx` và CSS tạm đưa về HEAD `8665f47` (`land-base.log`) | **4/4 đỏ**. Ảnh gốc 667×320: "đáy menu 238 > đầu dải 188", "menu che Thao tác ảnh 1". Ảnh gốc 640×300: "238 > 168", "menu che Thao tác ảnh 1". Trang 667×320: "194 > 188". Trang 640×300: "194 > 168", "menu che Thao tác trang 1". Kết luận: test không phải test ma. |
| Probe của reviewer `zz-n1-land` và `zz-n1-probe` chạy trên code đã sửa. File chép tạm vào `e2e/`, chạy xong đã xoá (`probes-fix.log`) | **6/6 xanh.** Chi tiết ở hai dòng dưới. |
| ↳ Ba viewport thấp | 667×320: menu ở y 8–184, dải bắt đầu ở 188. 740×304: 8–168, dải ở 172. 640×300: 8–164, dải ở 168. Dưới tâm ⋯ là "Thao tác ảnh 1". Chạm ⋯ lần nữa thì menu đóng, `writes: []`. Chuỗi chạm ma mở, đóng rồi mở menu, 0 request ghi, `skip` vẫn là `[null×5]`. Bản trước khi sửa gửi `PATCH {"skip":"user"}`. |
| ↳ Dọc, tablet, 667×375 | Dọc 390×844 giữ nguyên: menu ở 478–708, dải ở 712. Tablet 900×700 giữ nguyên: `top` = 180 = đáy ⋯ + 4, menu không lật. 667×375 không đổi (menu ở 9–239). |
| `pnpm exec playwright test --project=mobile`, toàn bộ project (`mobile-all.log`) | **24/24 xanh** (20 test cũ và 4 test mới) |
| `pnpm exec playwright test --project=desktop` chạy `trim-source`, `upload-chapter`, `chapter-tools`, `chapter-topbar` (`desktop.log`) | **19/19 xanh** |
| `pnpm --filter @mtl/web typecheck` | exit 0 |
| `pnpm --filter @mtl/web test` (`unit-web.log`) | 70 file, 658 test, tất cả xanh |
| `pnpm lint` (`biome check .`) | 544 file, sạch |

## Quyết định đã tự chốt

- **Chiều cao menu khi thiếu chỗ** là `keep.top − 4 − 8`, kẹp tối thiểu 0, đúng công thức reviewer đề xuất. Lý do: giữ đúng
  bất biến "không bao giờ đè dải". Nếu phía trên còn chưa tới một mục (màn cao dưới khoảng 190px), menu chỉ còn rất
  thấp nhưng vẫn không đè dải. Kích cỡ đó không có thật trên điện thoại.
- **Đo chiều cao bằng `scrollHeight − clientHeight`.** Lý do: nếu menu đặt chỗ lại khi đang bị giới hạn, đo theo khung
  sẽ ra chiều cao đã bị cắt. Khi menu không bị giới hạn, hai số này bằng nhau, nên desktop và tablet tính đúng như cũ.
- **Thêm `overscroll-behavior: contain`.** Lý do: cuộn tới cuối menu mà tràn sang trang thì listener `scroll` sẽ đóng
  menu giữa chừng.
- **Thêm `flex: none` cho mục menu.** Lý do: menu là flex cột, nên khi bị giới hạn chiều cao, các mục có thể bị ép thấp
  thay vì cuộn.
- **Dải trang trong test có sửa tay.** `editEveryPage` ghi state qua API trước khi mở màn, nên menu có 4 mục (186px). Lý
  do: menu 3 mục (142px) vẫn vừa ở 640×300 (còn 156px), nên không chạy tới nhánh cuộn. Menu 4 mục là trường hợp reviewer
  nêu cho dải trang.
- **"Request ghi" là mọi request khác GET, trừ `/api/chapters/:id/lock`.** Lý do: khoá sửa chương tự gia hạn mỗi 60 giây
  và không đổi dữ liệu. Giữ nó trong danh sách thì test sẽ đỏ hoặc xanh tuỳ thời điểm.
- **Chuỗi 4 lần chạm** chờ 100ms sau mỗi lần chạm để đo, rồi chờ thêm 350ms. Khoảng cách giữa hai lần chạm vẫn khoảng
  450ms, giống probe của reviewer. Test không bắt trạng thái mở hay đóng của từng lần chạm, vì lệch vài chục ms quanh mốc
  400ms của `tap-guard` có thể đảo thứ tự đó. Test chỉ bắt các bất biến: không đè dải, dưới ngón tay là ⋯, menu mở ít
  nhất một lần, không có request ghi.
- **Chạy thêm `chapter-topbar.spec.ts` (desktop)**, ngoài các spec được giao. Lý do: menu ⋯ ở thanh trên cũng dùng
  `ContextMenu` (`alignRight`), và cách đo chiều cao của nó vừa đổi.

## Phát hiện ngoài phạm vi

- Không có lỗi mới.
- Probe `zz-n1-probe` P3 lần này đo được: chạm ⋯ chủ ý sau 380ms đã mở menu, còn reviewer đo lúc đó thì bị bỏ qua. Đây
  là dao động thời gian quanh mốc 400ms của `tap-guard` (L2, đánh đổi đã chốt), không liên quan bản sửa này.
- Thư mục `$TMPDIR/mtl-e2e-files` và DB `mtl_test_e2e` là chỗ dùng chung của mọi lượt e2e, nên tôi không xoá. Trong
  worktree, `apps/web/test-results/` và `apps/web/e2e/.state.json` do các lượt chạy của tôi tạo ra, đã xoá. Không còn
  tiến trình nào nghe ở cổng 8797 hay 5181. Không đụng tới 8787, 8788, 5180 hay DB `mtl`.

## Câu hỏi còn mở

Không có.
