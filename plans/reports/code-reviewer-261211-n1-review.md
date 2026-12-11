# Review bản sửa N1 + L1: chạm liên tiếp vào ảnh nhỏ trên điện thoại (PR #8, `integrate/beta-prep`), 11/12/2026

Người review: code-reviewer. Chỉ đọc, không sửa code của nhánh.

- **Phạm vi:** `git diff e5a3044..integrate/beta-prep -- . ':!plans'`, 6 file, +311 / −11, HEAD `31227c1`.
- **Commit:** `9c002a8` (fix), `2f8794e` (test), `babc579` (docs), `c8211b3` (báo cáo), `31227c1` (merge).
- **Lỗi gốc:** N1 và L1 trong `plans/reports/code-reviewer-261211-r1-review.md`.

## Kết luận

**Ở màn điện thoại dọc (390×844), N1 đã hết. Ở điện thoại xoay ngang thấp, bản sửa chưa đạt tiêu chí, và hậu quả
nặng hơn bản cũ (B1, chặn).**

- **Dọc (390×844):**
  - Chạm 2, 3 hay 4 lần vào chỗ cũ của ảnh nhỏ nằm bên phải ảnh đang mở không ghi gì lên server, kể cả ở các nhịp chạm
    ngoài test.
  - Menu ⋯ mở phía trên dải và không che ⋯.
  - Bàn phím không bị chặn.
  - Không có timer hay listener nào bị rò.
  - Desktop và tablet giữ nguyên.
  - Test mới đỏ trên code cũ và xanh trên code mới.
- **B1 (chặn):** ở viewport điện thoại xoay ngang có chiều cao khoảng 283–327px, không đủ chỗ đặt menu ảnh gốc (cao
  230px) phía trên dải. Menu bị kẹp ở `top = 8` và lại đè lên dải ảnh. Lúc đó tâm ⋯ nằm dưới mục **"Xoá ảnh n"**.
  - Thao tác tự nhiên "chạm ⋯ để mở, chạm ⋯ lần nữa để đóng" gửi `PATCH …/source-files/:id {"skip":"user"}`.
  - Bản cũ, cùng thao tác đó, gửi `PUT order`.
  - Đây chính là tiêu chí "menu không che nút mở nó" mà bản sửa chưa đạt. Docs cũng đang ghi "luôn mở phía trên dải".
- **Không chặn:** L1 (docs và comment ghi "luôn") đi cùng B1. L2 là đánh đổi đã chốt: lần chạm ⋯ chủ ý trong 400ms bị
  nuốt mà không có phản hồi.

## Bằng chứng đã chạy

**Môi trường probe:**
- Hai worktree tạm, tách khỏi nhánh, đều ở `31227c1`. Worktree thứ hai lấy `apps/web/src` của `e5a3044` để so với bản cũ.
- Project `mobile` (Pixel 7, cảm ứng). Mọi lượt chạy đều qua `heavy.lock` và `nice -n 10`, sau khi lượt e2e toàn bộ trên
  worktree tích hợp chạy xong.
- Cả hai worktree đã gỡ. Không còn tiến trình nào nghe ở cổng 8797 hoặc 5181.
- Không đụng tới 8787, 8788, 5180 hay DB `mtl`.
- File probe còn giữ ở `/private/tmp/claude-501/s/187672730855/scratchpad/zz-n1-probe.mobile.spec.ts` và
  `/private/tmp/claude-501/s/187672730855/scratchpad/zz-n1-land.mobile.spec.ts`.

| Kiểm tra | Kết quả |
|---|---|
| Ba test điện thoại liên quan trên HEAD: test R1 cũ (dòng 470) và hai test mới (550, 670) | 3/3 xanh |
| Hai test mới chạy trên `src` của `e5a3044` | **2/2 đỏ**. Chạm đúp mở menu. `hitAt` trả "Đưa xuống cuối". `menuClear` báo "đáy menu 836 > đầu dải 712". Nhiều lần `PUT order`. Kết luận: test không phải test ma. |
| Lượt e2e toàn bộ trên HEAD (`atoz/int4-e2e.log`) | 144 passed, 3 failed: `block-panel:317`, `click-budget:43`, `full-flow:16`. Đúng 3 test desktop đã fail từ trước bản sửa. Cả 20 test mobile đều xanh. |
| Dọc 390×844, dải ảnh gốc: chạm vào chỗ cũ của ảnh 2–5 với các nhịp ngoài test (60; 200; 350; 380/60; 120/250/120; 500/100; 700/700; 300/300/300 ms) | Lần nào ảnh được nhắm cũng mở. Không có request ghi. Thứ tự và `skip` trả về từ API không đổi. Nếu có menu mở thì menu nằm ở y 478–708, còn dải nằm ở 712–787. |
| Dọc 390×844, dải trang: 60; 380/60; 500/100; 700/700 ms | Không có request ghi nào tới `/api/pages`, `translate` hay `rescan`. Menu (y 566–708) nằm trên dải. |
| Bàn phím: chạm ảnh 3, focus ⋯, Enter / Space, tất cả trong 66–87ms | Menu mở ở cả hai dải. `detail === 0` không bị chặn. |
| Chạm ⋯ chủ ý ngay sau khi đổi ảnh sang trái (không có chạm ma), sau 150 / 300 / 380 / 450ms | Ba lần đầu bị bỏ qua, lần 450ms mở menu. Đúng thiết kế (xem L2). |
| Dải dời chỗ mà rail không vẽ lại: thu tấm Cắt mép, thu tấm Văn bản, đổi viewport 390×844 → 390×700. Chờ 1 giây rồi chạm ⋯ một lần | Cả ba lần menu đều mở. Không thấy chặn nhầm. |
| Tablet 900×700, dải trang: chạm trang 2 rồi chạm ⋯ ngay | Menu mở. `top` = 180 = đáy ⋯ + 4, đúng công thức cũ, không lật. Dải ảnh gốc trên tablet vẫn có nút góc "Xoá ảnh n". |
| `pnpm --filter @mtl/web typecheck` | Sạch (exit 0) |
| `npx biome check` trên 5 file đã đổi | Sạch |

Đọc code:

- **`tap-guard.ts`:** không có `setTimeout`, listener hay subscription nào, chỉ dùng ref. `ContextMenu` vẫn gắn và gỡ đúng
  4 listener như trước. Vì vậy không có gì rò khi unmount.
- **Khi không phải điện thoại** (`enabled` = false):
  - `ref` không đo, `useLayoutEffect` thoát sớm, `ignore` luôn trả false.
  - `keepClear` là `null` khi `!phone`.
  - Kết quả: desktop và tablet chạy đúng đường code cũ.
- **Thứ tự commit khi đổi ảnh đang mở** (React 19.3): ref của ⋯ cũ được gỡ ở pha mutation, ref của ⋯ mới được gắn ở pha
  layout. Vì vậy `node` luôn trỏ vào ⋯ đang hiện.
- **Mốc thời gian:**
  - Lần chạm ma tới trong lúc luồng chính bận có `timeStamp` nhỏ hơn `since`, nên hiệu số âm, nhỏ hơn 400 và bị bỏ qua.
  - Trình duyệt trả `timeStamp` theo epoch thì được `min(…, performance.now())` xử lý.

---

## Vấn đề

### B1. [Chặn] Điện thoại xoay ngang thấp: menu ảnh gốc vẫn đè dải, chạm lại ⋯ để đóng thì trúng "Xoá ảnh n" và lưu `skip: "user"`

**Chỗ lỗi:** `apps/web/src/features/chapter/context-menu.tsx:63`

```ts
if (keep && top < keep.bottom && top + height > keep.top) top = Math.max(8, keep.top - height - 4);
```

Khi `keep.top - height - 4 < 8`, menu bị kẹp ở `top = 8` và vẫn đè lên dải. Không có nhánh nào xử lý trường hợp phía trên
cũng không đủ chỗ.

**Đo trên HEAD.** Chương nháp 5 ảnh, ảnh 1 đang mở. Chạm ⋯, chờ 200ms, rồi chạm lại đúng tâm ⋯:

| Viewport | Menu (y) | Dải (y) | ⋯ (y) | Dưới tâm ⋯ | Lần chạm thứ 2 gửi |
|---|---|---|---|---|---|
| 667×320 | 8–238 | 188–263 | 204–248 | "Xoá ảnh 1" | `PATCH … {"skip":"user"}` |
| 740×304 | 8–238 | 172–247 | 188–232 | "Xoá ảnh 1" | `PATCH … {"skip":"user"}` |
| 640×300 | 8–238 | 168–243 | 184–228 | "Xoá ảnh 1" | `PATCH … {"skip":"user"}` |
| 667×375 | 9–239 | 243–318 | 259–303 | chính ⋯ | không có (đạt) |

**Chuỗi chạm ma**, ở cả ba viewport thấp: chạm 4 lần, cách nhau 450ms, vào cùng một điểm trên dải.

- Lần 2 mở menu.
- Lần 3 gửi `PATCH … {"skip":"user"}`.
- Lúc kết thúc, API trả `skip` = `["user","user",null,null,null]`.

**Cùng probe, bản cũ `e5a3044`:**
- Menu bị kẹp ở đáy màn, nên tâm ⋯ nằm dưới "Đưa xuống cuối".
- Cả hai đường chạm đều gửi `PUT order`.
- Không lần nào gửi `skip`.

Kết luận: ở các viewport này lỗi không phải mới có, nhưng **loại ghi đổi từ "đổi thứ tự" sang "xoá ảnh"**. R1 review ghi
"không có cách chạm nhầm nào dẫn tới xoá ảnh" (khi đó chỉ đo ở 390×844), và đó là một lý do để xếp N1 vào loại không
chặn. Ở các viewport này, điều đó không còn đúng.

**Khoảng ảnh hưởng.** Suy ra từ số đo: mỗi mục cao 44px, dải bắt đầu ở `innerHeight − 132`, tâm ⋯ ở `innerHeight − 94`.

| Chiều cao viewport | Điều xảy ra (menu ảnh gốc 5 mục) |
|---|---|
| < ~374px | Menu đè dải |
| < ~354px | Menu che một phần ⋯ |
| 283–327px | Tâm ⋯ nằm đúng dưới "Xoá ảnh n" |

- Điều kiện để rơi vào tình huống này:
  - bố cục điện thoại (rộng ≤ 767px) xoay ngang hoặc cửa sổ thấp, ví dụ 667 hay 740 rộng;
  - chương nháp còn sửa được bộ ảnh.
- **Dải trang, suy ra chưa chạy:**
  - Menu 3 mục (cao 142px) ở 740×360 và 568×320 vẫn nằm trên dải. Hai viewport này đã đo, thấy đạt.
  - Khi trang có sửa tay, menu thành 4 mục (cao khoảng 186px). Lúc đó viewport thấp hơn khoảng 305px sẽ bị "Ẩn trang"
    che mép trên của ⋯.

**Vì sao chặn:**
- Tiêu chí đã chốt cho bản sửa là "menu ⋯ mở phía trên dải, không che nút mở nó". Tiêu chí này chưa đạt ở một bố cục
  điện thoại mà app hỗ trợ (`usePhone` = `max-width: 767px`, không phân biệt dọc hay ngang).
- Thao tác gây lỗi là đóng menu bằng chính ⋯, đúng hành vi mà code đã ghi ("Bấm lại nút khi menu của nó đang mở =
  đóng"). Thao tác này chỉ cần 2 lần chạm.
- Thứ bị ghi là xoá ảnh khỏi bộ ghép trang.

**Vì sao không nặng hơn:**
- `skip: "user"` khôi phục được qua chính menu đó.
- Ảnh bị mờ đi, nên người dùng nhìn thấy.

**Đề xuất sửa** (nhỏ, chỉ đổi `ContextMenu`, desktop và tablet không đổi):

- Khi lật lên mà phía trên không đủ chỗ, giới hạn chiều cao menu bằng phần còn trống và cho cuộn bên trong:

  ```ts
  const room = keep.top - 4 - 8;
  maxHeight = height > room ? room : undefined;
  top = keep.top - 4 - Math.min(height, room);
  ```

  Sau đó thêm `style={{ …, maxHeight, overflowY: maxHeight ? "auto" : undefined }}`.
- Listener `scroll` đã bỏ qua cuộn bên trong menu (`context-menu.tsx:83-85`), nên cuộn menu không làm menu đóng.
- ↑/↓ dùng `focus()`, nên mục được focus sẽ tự cuộn vào tầm nhìn.
- Nếu không muốn menu cuộn, có thể đặt menu ngang hàng ⋯ nhưng lệch sang bên không chứa ⋯. Cách này phức tạp hơn.

**Thêm e2e:** trong test dải ảnh gốc, đổi viewport sang 667×320 rồi kiểm:
- `menuClear` trả rỗng;
- chạm ⋯ lần nữa thì menu đóng;
- `writes` rỗng;
- `skip` trả về từ API không đổi.

### L1. [Thấp, không chặn] Docs và comment ghi "luôn mở phía trên dải"

- **Chỗ ghi:**
  - `docs/editor.md:373`: "menu của dải ảnh (⋯, nhấn giữ) luôn mở phía trên dải (…), không che ⋯ hay ảnh nhỏ nào".
  - Header của `context-menu.tsx`, `source-rail.tsx` và `page-rail.tsx` ghi ý tương tự.
- **Vấn đề:** câu này chỉ đúng khi phía trên dải đủ chỗ (xem B1).
- **Cách sửa:** sửa cùng B1. Nếu B1 được sửa bằng `maxHeight` thì câu "luôn" sẽ đúng.

### L2. [Thấp, không chặn, đánh đổi đã chốt] Chạm ⋯ chủ ý trong 400ms bị nuốt, không có phản hồi

**Probe:** đổi ảnh sang trái, nên không có chạm ma. Chạm ⋯ sau 150, 300, 380ms đều không mở menu; chạm sau 450ms thì mở.

**Lý do không cần sửa:**
- Đây đúng là cách sửa đã chốt: bỏ qua lần chạm trong ~400ms.
- Bàn phím không bị ảnh hưởng.
- Người dùng chỉ cần chạm lại.
- Bộ kiểm "dời chỗ" chỉ chạy khi rail vẽ lại và so vị trí có bù phần đã cuộn. Probe thu tấm trượt và đổi cỡ màn không
  thấy chặn nhầm.

Ghi lại để biết khi có phản hồi "chạm ⋯ không ăn".

---

## Đã kiểm, không có vấn đề

- **Lỗi N1 ở màn dọc:** đã hết với mọi nhịp đã thử ở cả hai dải, kể cả nhịp 380/60ms sát mốc 400ms. Khi chốt chặn để lọt
  một lần chạm, menu mở phía trên dải, nên lần chạm sau trúng ⋯ và chỉ đóng menu.
- **Chặn nhầm lần bấm hợp lệ:**
  - Bàn phím (Enter / Space) không bị chặn ngay cả trong 66ms đầu.
  - Lần chạm ⋯ đầu tiên sau khi thu tấm trượt hoặc đổi cỡ màn không bị chặn.
- **Rò timer / listener:** không có (xem phần đọc code).
- **Menu tràn mép trên:** không xảy ra. `Math.max(8, …)` giữ `top` ≥ 8. Đo được `top` = 8–9 ở mọi viewport thấp. Vấn đề
  thật ở các viewport đó là menu đè dải (B1).
- **Desktop / tablet:**
  - Code tắt cả hai chốt chặn khi không phải điện thoại.
  - Probe tablet: không chặn, menu không lật.
  - Lượt e2e toàn bộ chỉ có 3 lỗi desktop đã có từ trước.
- **Test:**
  - Hai test mới đỏ trên code cũ.
  - Kiểm `hitAt` chứng minh kịch bản thật sự tái hiện: ⋯ nằm đúng dưới chỗ cũ.
  - Regex `writes` bắt được mọi PATCH / PUT ảnh gốc, cũng như mọi request ghi tới trang, `translate` và `rescan`.
  - `settle` (450ms) thêm vào test R1 cũ đặt đúng trước lần chạm ⋯ có chủ đích ngay sau khi ⋯ hiện hoặc dời chỗ. Đây
    không phải là nới test.
- **Fact-check báo cáo fix `c8211b3`:** khớp với probe.
  - "Đỏ trên code cũ": đã chạy lại, đúng.
  - "Dải trang trên code cũ gửi `rescan`": thấy cùng loại lỗi trong log đỏ.
  - "Desktop / tablet giữ nguyên": đúng.
  - Câu "dải luôn nằm sát thanh đáy nên phía dưới không bao giờ đủ chỗ" đúng. Nhưng báo cáo không xét trường hợp phía
    trên cũng không đủ chỗ (B1).

## Việc nên làm

1. **(Chặn) B1:** trong `ContextMenu`, khi lật mà thiếu chỗ thì giới hạn `maxHeight` và cho cuộn bên trong menu. Thêm e2e
   ở 667×320: mở ⋯, chạm ⋯ lần nữa, kiểm không có ghi và `skip` không đổi.
2. **(Thấp) L1:** sửa câu "luôn" trong `docs/editor.md` và comment header của 3 file, hoặc để nguyên nếu sau khi sửa B1
   câu đó đã đúng.
3. **(Không cần làm) L2:** chỉ ghi nhận.

## Câu hỏi còn mở

- Bố cục điện thoại xoay ngang (rộng ≤ 767px, thấp khoảng 300px) có nằm trong phạm vi hỗ trợ của beta không? Nếu chủ dự
  án chốt là không hỗ trợ, B1 hạ xuống không chặn. Khi đó vẫn nên sửa docs để không ghi "luôn".

Status: DONE_WITH_CONCERNS
Summary: N1 đã hết ở điện thoại dọc: chạm liên tiếp vào chỗ cũ của ảnh nhỏ không ghi gì, menu nằm trên dải, bàn phím không bị chặn, không rò timer hay listener, desktop và tablet giữ nguyên, test đỏ trên code cũ. Ở điện thoại xoay ngang cao khoảng 300–320px, menu ảnh gốc vẫn đè dải, và chạm lại ⋯ để đóng thì trúng "Xoá ảnh n", gửi `skip: "user"` (bản cũ gửi `PUT order`).
Concerns/Blockers: B1 (chặn): `ContextMenu` cần giới hạn `maxHeight` và cho cuộn bên trong khi phía trên dải không đủ chỗ, kèm e2e ở 667×320.
