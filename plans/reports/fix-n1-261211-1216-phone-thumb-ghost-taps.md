# Sửa N1 + L1: chạm 2–3 lần vào ảnh nhỏ trên điện thoại thành lệnh của menu ⋯ (11/12/2026)

Session `fix-n1`, nhánh `fix/thumb-menu-ghost-taps` (tách từ `integrate/beta-prep` tại `e5a3044`). Lỗi gốc: N1 và L1 trong
`plans/reports/code-reviewer-261211-r1-review.md`.

## Kết quả

**N1 đã hết, có e2e chứng minh.** Trên điện thoại (≤ 767px), chạm 2 hoặc 3 lần liên tiếp vào chỗ cũ của một ảnh nhỏ nằm
bên phải ảnh đang mở chỉ mở ảnh đó. Không đổi thứ tự, không xoá ảnh, không ẩn hay quét lại trang, và không có request ghi
nào. Menu ⋯ của cả dải ảnh gốc lẫn dải trang mở phía trên dải, không che ⋯ hay ảnh nhỏ nào. Desktop và tablet giữ nguyên.

**L1 đã sửa.** `docs/editor.md` không còn ghi "chạm vào ảnh nhỏ luôn là mở ảnh đó". Câu mới nói rõ điều đó đúng với
chạm 1 lần, và mô tả hai chốt chặn cho chạm liên tiếp.

Phát hiện mới khi viết test: **dải trang của chương đã dịch cũng dính lỗi này, và nặng hơn**. Trên code cũ, chạm ba vào
chỗ cũ của trang 2 trúng "Quét lại trang 2" và gửi `POST …/rescan`, tức chạy lại AI và tốn tiền. Bản sửa áp dụng cho cả
hai dải nên lỗi này cũng hết.

## Đã làm

| Commit | Nội dung |
|---|---|
| `9c002a8` fix(web) | Thêm `tap-guard.ts` (`useTapGuard`): trên điện thoại, bỏ qua lần bấm ⋯ bằng ngón hoặc chuột trong 400ms sau khi nút vừa hiện hoặc vừa dời chỗ. Bấm bằng bàn phím (`detail === 0`) không bị chặn. `ContextMenu` có thêm prop `keepClear`: nếu menu đè lên phần tử đó thì đặt menu ngay phía trên nó. `source-rail.tsx` và `page-rail.tsx` gắn chốt chặn vào nút ⋯. Trên điện thoại, hai file này truyền `keepClear` là dải `.cw-thumbs` chứa phần tử mở menu. Trên desktop và tablet `keepClear` là `null` và chốt chặn tắt, nên code chạy như cũ. |
| `2f8794e` test(web) | `chapter-editor.mobile.spec.ts` có thêm hai test mới và các helper `settle`, `hitAt`, `menuClear`. Test R1 cũ thêm `settle` trước hai lần chạm ⋯ có chủ đích (xem phần quyết định). |
| `babc579` docs(editor) | `docs/editor.md`, mục điện thoại: sửa câu "chạm vào ảnh nhỏ luôn là mở ảnh đó" thành "chạm một lần…", và thêm một gạch đầu dòng mô tả cách chạm liên tiếp được chặn. |

Không cần key i18n mới, vì bản sửa không thêm chuỗi giao diện nào.

## Bằng chứng

Mọi lệnh nặng đều chạy qua `lockf /private/tmp/claude-501/s/187672730855/scratchpad/atoz/heavy.lock nice -n 10`. Các lệnh
e2e chạy trong `apps/web`.

### Hai test mới

- **Dải ảnh gốc** (`phone: tapping the old spot of a source thumbnail right of the open one 2–3 times in a row never
  reorders or deletes an image; the ⋯ menu opens above the strip`):
  - Chương nháp có 5 ảnh, ảnh 1 đang mở. Đo tâm các ảnh nhỏ **một lần**, rồi chạm vào chỗ cũ của ảnh 2 và ảnh 3, không
    đo lại giữa các lần chạm. Thử 4 nhịp: chạm đúp cách 120ms; chạm ba cách 120/120ms; chạm ba cách 120/300ms (giống
    probe của review); chạm ba chậm cách 450/450ms.
  - Sau mỗi lượt, kiểm:
    - ảnh được nhắm đang mở;
    - chỗ cũ của ảnh nhỏ giờ là "Thao tác ảnh n", tức các lần chạm sau đúng là rơi vào ⋯;
    - với chạm đúp và chạm ba nhanh: không có menu nào mở;
    - nếu có menu mở: `menuClear` trả rỗng, tức đáy menu nằm trên đầu dải và menu không che ⋯;
    - không có request ghi nào.
  - Sau tất cả các lượt: không request nào khác GET tới `/source-files/`, và API trả đúng thứ tự `id` cùng `skip` như ban
    đầu.
  - Phần sau của test:
    - mở ⋯ khi ảnh 3 đang mở: menu nằm trên dải, `expectPhoneFits` đạt, chạm ⋯ lần nữa thì menu đóng;
    - đang mở menu mà chạm vào tâm từng ảnh nhỏ 1…5: chỉ đóng menu và mở đúng ảnh đó;
    - nhấn giữ (`contextmenu` có toạ độ) trên ảnh 2: menu cũng mở phía trên dải;
    - cuối cùng vẫn không có request ghi, thứ tự và `skip` giữ nguyên.
- **Dải trang** (`phone: double-tapping the old spot of a page thumbnail right of the open one opens that page without its
  ⋯ menu; the ⋯ menu opens above the strip`):
  - Chương đã dịch có 3 trang (`apiReadyChapter`, `pagesPerSource: 3`). Chạm vào chỗ cũ của trang 2 với các nhịp 120,
    120/120 và 450/450ms.
  - Kiểm cùng các điều như dải ảnh gốc. Request ghi ở đây là mọi request khác GET tới `/api/pages/…`, `…/translate` hoặc
    `…/rescan`.
  - Cuối test: ⋯ "Thao tác trang 1" mở menu nằm trên dải, chạm ⋯ lần nữa thì menu đóng.

### Đỏ trên code cũ, xanh trên code mới; mỗi nửa bản sửa đều cần

Lệnh: `pnpm exec playwright test --project=mobile e2e/chapter-editor.mobile.spec.ts -g "old spot"`.

| Code | Kết quả |
|---|---|
| Cũ (`e5a3044`, viết test trước khi sửa) | **2 failed**. Dải ảnh gốc: chạm đúp mở menu, và chỗ cũ của ảnh nhỏ nằm dưới "Đưa xuống cuối". `menuClear` báo `đáy menu 836 > đầu dải 712` và `menu che Thao tác ảnh n`. Cả loạt chạm gửi **6 lần `PUT order`**. Dải trang: chạm đúp mở menu, chạm ba trúng "Quét lại trang 2" và gửi **`POST /api/chapters/…/rescan`**. |
| Mới | **2 passed**. Chạy lặp `--repeat-each=5`: **10 passed** (1,1 phút). Sau lần chỉnh cuối ở `tap-guard.ts`, chạy lại hai test mới cùng test R1 cũ (`-g "old spot\|source thumbnail opens"`) với `--repeat-each=3`: **9 passed**. |
| Mới, tắt tạm chốt chặn 400ms (`ignore` luôn false) | **2 failed**: chạm đúp mở menu (`getByRole('menu')` đếm được 1), ở cả hai dải. Không có request ghi, vì menu đã lật lên trên dải. |
| Mới, tắt tạm phần lật menu (`keep` luôn rỗng) | **2 failed**: chạm ba chậm trúng "Đưa xuống cuối" và gửi `PUT order`; dải trang gửi `POST …/rescan`; `menuClear` báo menu đè dải. |

Hai bản tắt tạm được trả lại từ bản sao ngay sau mỗi lượt chạy. Commit `9c002a8` là bản đầy đủ.

### Kiểm tra toàn bộ

| Lệnh | Kết quả |
|---|---|
| `pnpm exec playwright test --project=mobile` (toàn bộ project mobile, code cuối) | **20 passed** (1,4 phút): 18 test cũ và 2 test mới |
| `pnpm exec playwright test --project=desktop e2e/trim-source.spec.ts e2e/trim-auto-drop.spec.ts e2e/trim-learn-band.spec.ts e2e/upload-chapter.spec.ts e2e/chapter-tools.spec.ts` | **16 passed** (1,0 phút). `chapter-tools` có dùng ⋯ dải trang trên desktop. |
| `pnpm exec playwright test --project=desktop e2e/block-panel.spec.ts -g "page menu:\|Hoàn tác of\|waiting to be translated"` | **3 passed**. Đây là các test dùng ⋯ và menu trang trên desktop, chạy thêm vì `page-rail.tsx` cũng chạy trên desktop. |
| `pnpm --filter @mtl/web typecheck` (chạy lại sau lần chỉnh cuối) | sạch (exit 0) |
| `tsc` riêng cho `chapter-editor.mobile.spec.ts` (tsconfig tạm trong `apps/web`, đã xoá) | chỉ còn lỗi có từ trước: import động `/src/features/editor/store.ts` do Vite giải lúc chạy |
| `pnpm --filter @mtl/web test` (unit web, gồm parity vi/en và không chuỗi tiếng Việt cứng) | 70 file, **658/658** xanh |
| `pnpm exec biome check apps/web/src apps/web/e2e apps/api/src apps/api/test scripts` | 474 file, không lỗi |

Các lượt e2e desktop và unit chạy trước lần chỉnh cuối. Lần chỉnh đó chỉ đổi cách lấy thời điểm chạm trong `tap-guard.ts`,
mà chốt chặn tắt trên desktop, nên không ảnh hưởng tới các lượt này.

## Quyết định đã tự chốt

- **Lật menu theo luật "đè lên dải thì đặt phía trên dải".** Luật này thay cho "chỉ lật khi bị kẹp lên", để không
  phải xét riêng nhấn giữ. Trên điện thoại hai luật cho cùng kết quả, vì dải luôn nằm sát thanh đáy nên phía dưới không
  bao giờ đủ chỗ.
- **Mọi menu mở từ dải trên điện thoại đều lật**, gồm ⋯, nhấn giữ, Shift+F10 và chạm trang ẩn, chứ không riêng ⋯. Nhấn
  giữ mà menu đè dải thì vẫn chạm nhầm được.
- **`keepClear` lấy từ `anchor.closest(".cw-thumbs")`** lúc render. Cách này không đọc ref trong render, và `ContextMenu`
  vẫn không biết gì về class của dải.
- **Chốt chặn đo "dời chỗ" theo vị trí trong bố cục, có bù phần đã cuộn**, ở mỗi lần dải vẽ lại. Người dùng tự vuốt
  dải không làm nút bị chặn. Đổi thứ tự hay đầu dải đổi chữ ("đã bỏ 1") thì có.
- **Tính thời gian theo `event.timeStamp`** (lúc chạm), lấy `min` với `performance.now()`. Vì vậy luồng chính bận
  không làm lần chạm ma lọt qua, và trình duyệt cũ trả `timeStamp` theo epoch không gây lỗi.
- **Chỉ chặn bấm bằng ngón hoặc chuột (`detail > 0`)**. Bàn phím mở ⋯ ngay vẫn được.
- **Test dải trang tách riêng** (`apiReadyChapter`, 3 trang). Không nối vào test điện thoại chính dài 180 giây, để đổi
  trang không làm lệch các bước vẽ khối phía sau.
- **Số chương 8212 và 8213** chưa spec nào dùng.
- **Test R1 cũ thêm `settle` (450ms) trước hai lần chạm ⋯ có chủ đích.**
  - Lần thứ nhất: ⋯ vừa hiện sau khi chạm ảnh 3.
  - Lần thứ hai: sau khi xoá, đầu dải dài ra thành "đã bỏ 1" và đẩy ⋯ sang phải.
  - Đây đúng là trường hợp chốt chặn phải bỏ qua, không phải test bị nới.
- **Chạm ba nhịp 120/300 và 450/450ms: không kiểm menu có mở hay không**, vì kết quả tuỳ máy chạy nhanh hay chậm so
  với mốc 400ms. Với hai nhịp này, test chỉ kiểm không có request ghi và menu (nếu mở) không che dải.

## Phát hiện ngoài phạm vi

- **`dispatchEvent("contextmenu")` của Playwright tạo `Event` thường, không có toạ độ.** Khi đó menu không tính được vị trí:
  đo ra đáy menu ở 943, ngoài màn 844. Trình duyệt thật luôn gửi `MouseEvent` có toạ độ, nên đây không phải lỗi
  của app. Test đã tự tạo `MouseEvent`. Nếu muốn, `ContextMenu` có thể bỏ qua `at` không hợp lệ. Không sửa.
- **Màn rất thấp:** nếu phía trên dải không đủ chỗ cho cả menu (cao khoảng 230px, cần màn ngang ≤ 767px và phần trên dải
  thấp hơn chừng đó), menu kẹp ở mép trên và vẫn có thể đè dải. Ở 390×844 thì không xảy ra. Chưa đo ở màn thật nào thấp
  như vậy.
- **Chốt chặn chỉ đo "dời chỗ" khi dải vẽ lại.** Dải có thể xê dịch mà không vẽ lại, ví dụ `visualViewport` đổi khi xoay
  máy. Khi đó chốt chặn không bật, nhưng menu vẫn mở phía trên dải nên không ghi nhầm được.
- 3 test desktop fail từ trước (`block-panel:317`, `click-budget:43`, `full-flow:16`, theo báo cáo review) không thuộc phạm
  vi này. Tôi không chạy lại các test đó.

## Dọn dẹp

- Không bật server nào ngoài các server Playwright tự bật và tự tắt ở cổng 8797 và 5181. Sau khi chạy, không còn
  process nào nghe ở hai cổng này. Không đụng cổng 8787, 8788, 5180 hay DB `mtl`.
- Kết quả và trace Playwright ghi vào scratchpad của session (`--output`), không tạo `apps/web/test-results`. Đã xoá
  `apps/web/e2e/.state.json` do lượt e2e sinh ra, tsconfig tạm và thư mục scratchpad của tôi.
