# Lộ trình & việc còn lại

Hướng đang đi, việc chưa xong, phần còn phải đo bằng dữ liệu thật và giới hạn đã biết (cập nhật 22/12/2026).

## Hướng hiện tại

**Ưu tiên bản cộng đồng**: tự host bằng Docker, một người dùng, key AI của chính người dùng (BYOK), giấy phép
AGPL-3.0-only. Ổn định và phần cơ bản dễ dùng đi trước tính năng mới.

| Bản | Trạng thái | Nội dung chính |
|---|---|---|
| [0.4.0](./releases/v0.4.0.md) | Đã phát hành 19/11/2026 | Thả folder, lưới bìa, chương chờ lượt hiện rõ |
| [0.5.0](./releases/v0.5.0.md) | Đã phát hành 19/11/2026 | Sắp xếp, xem dạng danh sách, kiểm tra bản mới ngay |
| [0.6.0](./releases/v0.6.0.md) | Đã phát hành 25/11/2026 | AI tự ghi thuật ngữ, xưng hô và giọng văn cho series |
| [0.7.0](./releases/v0.7.0.md) | Đã phát hành 26/11/2026 | Giao diện English, Cài đặt gọn hơn, bỏ glossary chung |
| [0.8.0](./releases/v0.8.0.md) | **Đang phát hành** | Cụm Chạy mới, bố cục điện thoại và tablet, cử chỉ cảm ứng, giấy phép AGPL |

Đi cùng 0.8.0: hướng dẫn tự host tiếng Anh, `CONTRIBUTING.md`, ảnh thật trong README
([#11](https://github.com/jhin1m/manga-web-translate/issues/11)).

**Việc kế tiếp, chưa chốt:**

- [ ] **Mở app từ điện thoại cùng Wi-Fi, có mật khẩu.** Hiện app không có đăng nhập và chỉ nghe `127.0.0.1`, nên bố cục
      điện thoại chưa dùng được trên điện thoại thật khi tự host.
- [ ] **Panel phải kiểu Koharu** ở màn chương. Làm sau khi có góp ý của người dùng thật.

**Bản dịch vụ nhiều người dùng** (đăng nhập, hạn mức chi phí, worker GPU trên Modal): tạm dừng, chờ đo GPU thật, xem
[#3](https://github.com/jhin1m/manga-web-translate/issues/3). Code vẫn nằm trong repo và vẫn được test.

## Cần đo / kiểm thử với dữ liệu thật

Test tự động dùng worker giả lập. Các mục dưới cần LLM, GPU hoặc máy thật.

- [ ] **Chất lượng pipeline** trên golden set KO: recall bóng thoại ≥ 90%, `text_free` ≥ 75%, OCR CER ≤ 6%, chấm mù bản
      dịch ≥ 3.5/5, bịa trên crop rỗng ≤ 2%, inpaint không cần sửa ≥ 80%, giai đoạn 1 p50 ≤ 30s/trang, chi phí LLM ≤
      $0.005/trang. Đang là "GO tạm": cần API key và gán nhãn golden set rồi chạy `mtl bench`
      ([phase-01-results.md](./benchmarks/phase-01-results.md)).
- [ ] **Cập nhật trong app**: smoke rc → rc đã đạt trên macOS. Còn thiếu Windows (đường dẫn có dấu cách / tiếng Việt / ổ
      D:, tắt giữa chừng, mất mạng), Linux, và smoke từ bản chính thức (`latest`).
- [ ] **Windows**: thả folder, **Chọn folder…**, lưới và bìa trên Chrome / Edge / Firefox.
- [ ] **RAM của app** khi tạo khoảng 20 thumbnail lần đầu.
- [ ] **Editor**: page 800×12.000 / 20.000px mở < 2s, cuộn ≥ 50fps (M1); Safari 18; reinpaint ≤ 15s với worker Mac thật;
      soi mắt parity chữ Konva ↔ render.py trên 5 trang, kể cả font tuỳ chỉnh; kéo-thả sắp ảnh trên Safari.
- [ ] **Cảm ứng trên máy thật**: bố cục và cử chỉ mới chỉ kiểm bằng Playwright giả lập cảm ứng, chưa thử trên điện thoại,
      tablet hay laptop màn cảm ứng thật.
- [ ] **Dịch theo lô**: chương ≥ 9 trang, trang đầu "Xong" và sửa được khi lô sau còn chạy; token / chương so với dịch cả
      chương không tăng quá ~10% (`usage_ledger`); tên nhân vật nhất quán giữa các lô (`carry`).
- [ ] **AI tự ghi trí nhớ series** (glossary / xưng hô / Giọng văn có nhãn AI): bản gợi ý cũ đã smoke bằng LLM thật (token
      ra mỗi trang +3,1%, xem
      [báo cáo](../plans/261111-1925-series-memory-glossary-pronoun-suggestions/reports/smoke-real-llm-series-memory-report.md));
      bản tự ghi thì chưa. Còn đo tỉ lệ mục AI người dùng phải sửa / xoá và số cặp xưng hô AI ghi: nếu gần 0 thì nâng lại
      giới hạn cặp xưng hô.
- [ ] **Ghi chú AI theo ngôn ngữ giao diện**: giao diện English → `reason` của Hiệu đính và Giọng văn viết bằng tiếng Anh.
- [ ] **Lọc rác**: watermark trong danh sách bỏ qua không vào prompt và không có box; trang ẩn không bị dịch; xuất
      `original_slices` khi có trang ẩn (mở zip kiểm số file / thứ tự).
- [ ] **OCR local (mặc định)**: CER MangaOCR / PaddleOCR trên golden set thật (strip KO cho PaddleOCR, trang JA cho
      MangaOCR). Thấp thì đổi ngôn ngữ đó về AI LLM.
- [ ] **LaMa manga so với Big LaMa** trên nền screentone thật; **AI hiệu đính**: chất lượng gợi ý, chi phí / chương so với
      khoảng ước tính ở hộp xác nhận; **chữ màu**: soi ≥ 3 trang, màu chữ dịch khớp tông gốc và đọc rõ.
- [ ] **DeepSeek với key thật**: `json_object` + ảnh (OCR / hiệu đính bằng `deepseek-flash`), tắt suy luận (`thinking:
      disabled`); `deepseek-v4-pro` (không vision) chỉ gán bước Dịch.

## Bản nhiều người dùng (tạm dừng)

Giữ lại để làm tiếp khi mở lại hướng này; không ảnh hưởng người tự host.

- [ ] **Đo GPU trên Modal** ([#3](https://github.com/jhin1m/manga-web-translate/issues/3)): cold start ≤ 40s, giai đoạn 1
      ấm p50 ≤ 10s/trang, chi phí GPU ≤ $1/1000 trang, golden set qua Modal không kém local. Đường Modal đã chạy thật
      trên CPU, chưa chạy trên GPU ([phase-07-prod.md](./benchmarks/phase-07-prod.md)).
- [ ] **Deploy**: theo các checklist ở [deployment-guide.md](./deployment-guide.md); nạp model OCR local + LaMa manga vào
      volume Modal trước khi deploy.
- [ ] **Trước khi mở đăng ký công khai**: xác thực email, hạn mức dung lượng mỗi người, BYOK theo người dùng, takedown,
      ToS. Đã có trần số tài khoản (`SIGNUP_MAX_USERS`), hạn mức chi phí mỗi người (`USER_DAILY_USD`) và khoá tài khoản.
- [ ] Chống phát lại dispatch Modal triệt để (lưu `dispatch_id` đã nhận).
- [ ] Ledger tính tiền GPU theo giá L4 cố định ([#5](https://github.com/jhin1m/manga-web-translate/issues/5)).

## Chức năng còn thiếu

- [ ] Đích CJK / Thái, chữ dọc khi typeset; dịch SFX + font SFX; phân loại thoại theo nghĩa (suy nghĩ, hét, khung dẫn).
- [ ] OCR local (mặc định) chưa nhận SFX nên SFX bị xoá + dịch như chữ thường; cần giữ SFX thì đổi ngôn ngữ đó về AI LLM.
- [ ] Menu trên màn điện thoại rất thấp ([#10](https://github.com/jhin1m/manga-web-translate/issues/10)).
- [ ] Chrome extension (mới là phác thảo).
- [ ] _(Ưu tiên sau cùng)_ AI phân loại ảnh credit / quảng cáo (hiện học theo dHash + gợi ý theo khổ ảnh). Credit nằm giữa
      ảnh hoặc đã ghép vào trang lớn chỉ ẩn được cả trang; chưa xử lý logo watermark dạng hình.

## Giới hạn đã biết

- **Tự host**: app chỉ mở được trên chính máy cài. Docker rootless phải đặt `MTL_DOCKER_SOCK` (hoặc `MTL_UPDATER=0`);
  Docker Desktop bật Enhanced Container Isolation thì phải cập nhật tay; bản 0.2.0 cập nhật tay một lần để có updater. Chi
  tiết: [self-host.md](./self-host.md#cập-nhật).
- **Số chương chạy cùng lúc tối đa bằng số worker** (mặc định 2); chỉ một chương chờ thì mọi worker cùng làm chương đó.
  Nhiều chương cùng chờ thì chương tải lên trước xong chậm hơn khoảng N
  lần với N worker. Xuất file, tẩy lại trang, OCR vùng luôn chạy trước. Chi tiết:
  [job-queue-worker.md](./job-queue-worker.md).
- **Thả folder / lưới bìa**: Safari iOS không có hộp chọn folder; thumbnail tạo lúc xem lần đầu nên lưới hiện ô chữ cái rồi
  mới có ảnh; tối đa 400 file / chương; ảnh bìa riêng PNG / JPG / WebP ≤ 10 MB.
- **Watermark / credit**: watermark detector không bắt thì còn trên ảnh; credit cùng mẫu nhưng đổi chữ có thể không khớp
  ảnh đã học. Cắt mép chỉ cho mép trên / dưới ảnh gốc, trước Bước 1; tự cắt chỉ xét 3 ảnh đầu / 3 ảnh cuối và cần banner
  cùng chiều cao (theo bề rộng ảnh) với dải đã học.
- **Safari**: ảnh rất cao (> 16k px) có thể không tính được dấu nhận dạng nên không tự bỏ (upload vẫn chạy). Xem trước font
  trong danh sách thả xuống cần Chrome / Edge 135+; Safari / Firefox chỉ hiện font ở ô đang chọn.
- **PaddleOCR với chữ dọc** (ja / zh): cột sát nhau hoặc chữ nhỏ trên nền art có thể đọc sai hoặc rỗng (→ "Cần soát");
  manga tiếng Nhật nên dùng MangaOCR.
- **Bóng thoại bán trong suốt / chữ viền trắng dày**: vùng xoá mặc định (nới 2–6px) còn để vệt viền; tăng **Nới vùng xoá**
  ở Cài đặt → Pipeline (ví dụ 10–12px).
- **Chi phí và hạn mức AI**: Gemini free-tier hết hạn mức thì job tự thử lại tới ~4 giờ trước khi báo lỗi. Giá DeepSeek nhập
  theo giờ cao điểm nên chi phí ghi nhận ≥ thực tế. Ước tính hiệu đính lấy trung bình 20 lượt gần nhất, không tách theo
  model.
