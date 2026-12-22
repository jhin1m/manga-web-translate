# Review PR #15: fix/desktop-e2e-red (đóng issue #7)

Ngày review: 22/12/2026. Commit đã review: `a2c6c9a`, base `origin/main` `c85661f`. Đây là review chỉ đọc: không sửa, không commit, không bình luận lên PR.

## Kết luận

**Không có lỗi nào chặn merge.** Thay đổi trong `TextLayer.tsx` đúng với mọi đường chọn khối mà tôi đã lần theo code. Các test đã sửa vẫn giữ đúng ý định ban đầu, có chỗ còn kiểm chặt hơn trước. Tôi đã tái hiện được lỗi phụ thuộc thứ tự của `upload-chapter` trên spec của main, và spec của PR xanh trong cùng kịch bản đó. Một test điện thoại đỏ một lần rồi xanh khi chạy lại; nó không liên quan tới diff (xem mục 4).

## Phạm vi

- Thay đổi: `apps/web/src/features/editor/canvas/TextLayer.tsx` (+3/−1) và `apps/web/e2e/{click-budget,full-flow,upload-chapter}.spec.ts`, `apps/web/e2e/helpers.ts`. Tổng cộng 59 dòng thêm, 30 dòng xoá.
- Code đã đọc thêm: `editor/store.ts`, `editor/canvas/TextBoxNode.tsx`, `editor/canvas/ChapterCanvas.tsx`, `chapter/chapter-workspace.tsx` (theo dõi pointer, subscriber mở/đóng panel, reveal, phím tắt), `chapter/status.ts`, `api/src/jobs/queue-state.ts`, `home/drop-to-translate.ts`, `upload/parse-chapter-filename.ts`, `upload/upload-queue.ts`, `api/src/storage-drivers/disk-driver.ts`, `vite.config.ts`.

## 1. TextLayer.tsx: `onEdit` chỉ chọn khi khối chưa được chọn

Trong store, chọn lại đúng khối đang chọn không đổi `selection`. Việc duy nhất nó làm là tăng `reselects` (`store.ts:199-200`). Chỗ duy nhất đọc `reselects` là subscriber ở `chapter-workspace.tsx:425-429`. Khi panel đang thu và không còn pointer nào nhấn, subscriber này gọi thẳng `openToolPanel()` và bỏ qua bước hoãn theo vùng che của `openSoon` (`chapter-workspace.tsx:405-416`).

Diễn biến một lần nhấp đúp chuột ở công cụ Chọn, với khối nằm dưới chỗ panel sẽ đè:

1. Lần nhấn 1: `onMouseDown` → `select(id)` (`TextBoxNode.tsx:72`), selection đổi trong lúc đang nhấn → `waitRelease`.
2. Lần nhả 1 → `openSoon` → khối bị che → hẹn giờ `dblClickWindow`.
3. Lần nhấn 2: `onMouseDown` → `select(id)` lần nữa → `reselects++`, nhưng lúc này đang nhấn → `waitRelease`.
4. Lần nhả 2 (window `pointerup` chạy trước `mouseup` của Konva) → `openSoon` → lại hẹn giờ.
5. `dblclick` → `onEdit`. Code cũ gọi `select(id)` thêm một lần, `reselects++` khi đã nhả hết → `openToolPanel()` mở panel ngay. Đây là lỗi. Code mới bỏ lần chọn đó; `setEditing` huỷ lần hẹn giờ (`chapter-workspace.tsx:430`), nên panel vẫn đóng.

Ở công cụ Chọn, Konva chỉ bắn `dblclick` khi hai lần bấm trúng cùng một shape. Lần nhấn 2 đã chọn khối đó, nên lúc `onEdit` chạy thì `selection === id` luôn đúng. Thay đổi này chỉ bỏ lần chọn lại thừa sau khi nhả chuột, không bỏ gì khác.

Từng đường chọn đã kiểm:

| Đường | Kết quả | Căn cứ |
|---|---|---|
| Bấm một lần | Không đổi (`onSelect` không đụng tới `onEdit`) | `TextLayer.tsx:61-64` |
| Bấm lại khối đang chọn để mở lại panel đã thu | Vẫn chạy: `onMouseDown` vẫn tăng `reselects` | `block-panel.spec.ts:249` xanh |
| Nhấp đúp vào khối không bị che | Panel vẫn mở ngay ở lần nhả như cũ (`openSoon` gọi `openToolPanel`) | `editor.spec.ts:709` xanh (bước nhấp đúp ở dòng 756, sau đó kiểm panel hiện) |
| Nhấp đúp vào khối dưới panel | Panel đóng, ô sửa chữ hiện | `block-panel.spec.ts:317` xanh |
| Công cụ Chữ / Tẩy / Quét | Không đổi: `onSelect` không làm gì, `selection !== id` nên `onEdit` vẫn chọn | `TextLayer.tsx:63,73` |
| Chọn khối khác, chọn lại sau khi bỏ chọn | Không đổi (`selection !== id`) | |
| Chạm đúp (tablet, điện thoại) | Như chuột: `onTouchStart` chọn, `onDblTap` → `onEdit`. Chạm đúp nay không mở panel / tấm trượt, đúng như ý ghi ở `chapter-workspace.tsx:407-409` | Không có e2e nào chạm đúp khi tấm trượt đang đóng. Ở `chapter-editor.mobile.spec.ts:436` tấm trượt đã mở sẵn. |
| Phím Enter (sửa chữ) | Vốn đã chỉ gọi `setEditing`, không chọn lại. Nay hai đường giống nhau | `chapter-workspace.tsx:1402-1403` |
| Chọn nhiều | Không áp dụng: `selection` là một id; Shift/Ctrl chỉ chọn trang (`pageSel`) | `store.ts:48` |
| Cuộn lộ khối, dòng bảng hiện tại | Chạy theo việc `selection` đổi, không theo `reselects`, nên không ảnh hưởng | `chapter-workspace.tsx:1351-1353`, `:432-440` |

Không có gì từng dựa vào lần chọn lại trong `onEdit`, ngoài đúng lần mở panel bị coi là lỗi.

## 2. Test đã sửa

**Chip "Đang chờ lượt" (`click-budget.spec.ts:73`, `full-flow.spec.ts:55`): đúng là hành vi của app.**

- `queue-state.ts:60-90`: chương bận được tính là `waiting` khi có job `queued` mà worker nhận được ngay, không có job `running` nào còn lease, và không có job nào vừa kết thúc trong `SETTLE_MS`. Ở bản nhiều người dùng, `workerSeen()` luôn trả `true` (`queue-state.ts:37`), nên trạng thái là `waiting`. `status.ts:51-60` hiện trạng thái này thành "Đang chờ lượt".
- E2E chạy ở bản nhiều người dùng: `MTL_LOCAL_MODE` không có trong `E2E_ENV` và cũng không có trong `.env` gốc.
- Trạng thái chờ được thêm ở `e87c652` (19/11), nhưng spec chưa từng được cập nhật theo. Test không bị nới: vẫn kiểm `clicks.n === 1`, và thêm `expectIngesting` để kiểm server đã chuyển chương sang `ingesting`. Kiểm này không bị đua thời gian, vì chip chỉ hiện "Đang chờ lượt" khi progress trả về `queue`, mà muốn thế chương phải đang bận.

**Chặn upload ở `full-flow.spec.ts:23-29`: vẫn kiểm đúng ý định.**

- Upload là `POST` tới link tương đối `/files/…` (`disk-driver.ts:79`, `upload-queue.ts:89`), đi qua proxy Vite (`vite.config.ts:13`). Bộ lọc cũ `!url.href.startsWith(WEB_URL)` vì thế không bắt được request nào, nên `held.length` bằng 0.
- Bộ lọc mới theo đường dẫn chỉ giữ `POST`; các `GET` ảnh vẫn đi qua. Test vẫn kiểm `held.length > 0`, nút Dịch bị tắt với tiêu đề "Chờ tải xong ảnh", và chỉ thả các request đã giữ sau khi màn chương đã mở. Bộ lọc này giống hệt bộ lọc đang dùng ở `upload-chapter.spec.ts:333`.

## 3. upload-chapter.spec.ts: không còn phụ thuộc thứ tự

**Bằng chứng chạy thật.** Tôi dựng một config Playwright tạm (ngoài repo) với project `probe` chạy trước. Project này tạo series "Probe series khac" cùng chương 9901 đã dịch xong và để nguyên, nên chương mới nhất nằm ở series khác. Sau đó tới test `:22` và `:183` (`:174` ở main):

| Spec | Kết quả |
|---|---|
| main (`origin/main`) | **2 đỏ**: `:22` hết thời gian chờ khi bấm link "Series e2e" (ZIP rơi vào series probe); `:174` không thấy dòng "series đã có chương 501" |
| PR (`a2c6c9a`) | **2 xanh** |

Báo cáo của người sửa ghi là chưa tái hiện được hai test này ở trạng thái đỏ; giờ thì đã tái hiện được.

- Test `:22`: `normalizeName("Series thả ZIP e2e")` = `seriesthazipe2e`, là chuỗi con của `seriesthazipe2echuong501`, nên đi nhánh (b) khớp theo tên. Lần tải lại trang `login(page)` sau `apiCreateSeries` là cần thiết, vì `ensureQueryData` sẽ trả danh sách series cũ trong cache. URL nay được kiểm đúng id series, chặt hơn mẫu `/s/.+/` cũ.
- Test `:183`: test tự tạo series riêng và một chương nháp 501 qua API, nên kiểm tra số trùng vẫn còn nguyên.
- Độ phủ: test `:22` không còn phủ nhánh (c)/(d) của `resolveDropSeries` ở e2e. Unit test `drop-to-translate.test.ts:14-33` phủ đủ bốn nhánh, và `click-budget.spec.ts:43` (ảnh lẻ ở home) vẫn phủ nhánh (c) ở e2e.
- Dữ liệu để lại: "Series thả ZIP e2e" (chương 501) và "Series ảnh lẻ e2e" (chương nháp 501 cùng glossary) không bị xoá. Trước PR cũng đã có kiểu để lại này ("Series phụ e2e", "Series credit e2e"). Các test sau trong file dùng series cố định `s` (`:323`, `:380`) hoặc rơi vào dòng xác nhận vì file lỗi (`:291`). Spec điện thoại không dựa vào việc home tự đoán series (`app-screens.mobile.spec.ts:168` cũng rơi vào dòng xác nhận vì file `.gif`). Không gây ảnh hưởng, chỉ là không đồng nhất với lần dọn ở `:315`.

## 4. Khác

- **Test chập chờn, không liên quan tới diff:** `chapter-editor.mobile.spec.ts:348` đỏ một lần ở dòng 511 (`expectPhoneFits`). Các tab của tấm trượt Văn bản ("Bản dịch" 81×44, "Tìm / Thay", "Glossary", "Hiệu đính") bị tính là nhỏ hơn 44px; chiều cao là số lẻ, làm tròn thành 44. Chạy lại riêng thì xanh. Phần chạm đúp sửa chữ của test (`:436-438`) đã xanh trước chỗ đỏ đó. Nên mở issue riêng, không phải việc của PR này.
- E2E không được typecheck (`apps/web/tsconfig.json` chỉ gồm `src`); chuyện này có từ trước. Biome sạch trên 5 file đã đổi.

## Đã kiểm

| Lệnh (tất cả qua `lockf …/heavy.lock nice -n 10`) | Kết quả |
|---|---|
| `playwright test --project=desktop block-panel.spec.ts:317 click-budget.spec.ts full-flow.spec.ts upload-chapter.spec.ts` | 10/10 xanh |
| Probe thứ tự: series khác có chương mới nhất → `upload-chapter` `:22` và `:183`, spec của PR | 3/3 xanh |
| Probe thứ tự, cùng config, spec của main | 2 đỏ (tái hiện issue #7) |
| `playwright test block-panel.spec.ts editor.spec.ts chapter-editor.mobile.spec.ts` | 59/60; một test đỏ là `mobile:348` (mục 4) |
| Chạy lại `--project=mobile chapter-editor.mobile.spec.ts:348` | xanh |
| `biome check` trên 5 file đã đổi | sạch |

Ghi chú vận hành: tôi đã huỷ lượt chạy lại lần thứ hai của `mobile:348`. Lúc huỷ, `lockf` đã lấy khoá và khởi động Playwright, nên tiến trình con chạy khoảng 15 giây ngoài khoá rồi tự thoát. Sau đó cổng 8797/5181 trống và không còn ai giữ khoá. Nếu agent khác thấy lỗi "port in use" quanh 13:05, nguyên nhân là ở đây.

## Câu hỏi còn mở

Không có.

Status: DONE
Summary: PR #15 không có lỗi chặn merge. Bản sửa ở TextLayer đúng cho mọi đường chọn; chip "Đang chờ lượt" và bộ lọc `/files/` khớp với hành vi thật; upload-chapter đã hết phụ thuộc thứ tự (main đỏ, PR xanh trong cùng kịch bản probe).
