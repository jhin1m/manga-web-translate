# Báo cáo release-rc: kiểm v0.8.0-rc.1 và ảnh README

Hai smoke đều xanh trên image rc. Lượt dịch thật bằng Gemini chạy trọn 12 trang, tốn $0.0216. Lượt này lộ ra lỗi chất
lượng ở các trang có từ tượng thanh và một lỗi hiển thị nhỏ ở popover tiếng Anh. Không sửa code trong pane này.

## 1. Smoke

Image: tag `0.8.0-rc.1`, revision `2b8dc9b`, chạy bản arm64. Bản amd64 không được chạy.

- `ghcr.io/jhin1m/mtl@sha256:91bb0a7e391a2114bd97a9d5ccecf424e55b88a4cc12752333e28f4c00651807`
- `ghcr.io/jhin1m/mtl-worker@sha256:7b540cd8b7c82093fa313ad4b2dfdefe5394c41fb4450147817a137f65736831`

### Selfhost smoke: SMOKE OK, 51 giây

Lệnh: `SMOKE_SKIP_BUILD=1 SMOKE_PORT=18090 SMOKE_MODELS_CACHE=<checkout chính>/worker/models infra/selfhost-smoke.sh`

```text
vẽ trang thử có chữ tiếng Nhật: 2s
nạp model từ cache: 2s
up lần đầu (./data trống): 12s
kiểm HTTP (SPA, upload, page.prepare, export): 13s
kiểm OCR thật: 1s
down && up, dữ liệu còn: 13s
backup DB khi khởi động lại: 8s (1 → 2 bản)
cổng + quyền file: 0s (postgres không publish, app 127.0.0.1:18090, secret quyền 600)
SMOKE OK
```

### Update smoke 0.7.0 → 0.8.0-rc.1: UPDATE SMOKE OK, 92 giây

Lệnh: `FROM=0.7.0 TO=0.8.0-rc.1 SMOKE_PORT=18093 SMOKE_MODELS_CACHE=<như trên> infra/selfhost-update-smoke.sh`.
Script cho phép cặp FROM chính thức / TO prerelease vì `:latest` đang là 0.7.0. Chạy lại sau khi 0.8.0 lên `:latest` thì
cặp này không còn dùng được.

```text
install FROM=0.7.0: 34s
seed data: 12s
trigger the update: 1s
wait for version 0.8.0-rc.1: 33s
check runner / data / binds / compose: 2s
manual up sau cập nhật (không hạ cấp): 2s
MTL_UPDATER=0: 8s
runner exit 0, steps: preflight download pull verify apply check done, result=ok
migrations 34 -> 34, backups 0 -> 1, 12 binds giữ nguyên
UPDATE SMOKE OK
```

## 2. Lượt dịch thật

Stack `mtl-rc-shots`, 1 worker CPU, chạy dưới `nice`. Nguồn: Pepper&Carrot tập 6, trang 1–6, bản tiếng Nhật.
Model: `gemini-2.5-flash` (gợi ý mặc định của form Gemini). OCR và xoá chữ chạy local.

- Nhật → Anh: 6/6 trang xong sau 141 giây, $0.0101 (8.108 token vào, 3.082 token ra).
- Nhật → Việt: 6/6 trang xong sau 181 giây, $0.0114 (8.522 token vào, 3.550 token ra).
- Tổng $0.0216 theo `usage_ledger` và `/api/me`. Đây là giá app tự tính theo bảng giá, không phải hoá đơn Google.
- Gemini trả 503 (quá tải) 3 lần. App tự chờ rồi chạy lại và cả hai chương vẫn xong, nên thời gian trên gồm cả lúc chờ.
- Không có lỗi JavaScript trong hai lượt dịch và lúc chụp ảnh. Chỗ sửa chữ trong GIF đã lưu được lên server.

### Chất lượng nhìn bằng mắt

Trang 1–3 tốt: bóng thoại xoá sạch, chữ nằm gọn trong bóng. Trang 4–6 có lỗi rõ. Bản xuất Anh và Việt gặp lỗi ở cùng vị
trí, nên phần lớn do bước đọc chữ và lấy màu, không do model dịch.

1. **Chữ bịa đè lên tranh (nặng nhất).** OCR đọc từ tượng thanh パチパチ thành câu không có thật, rồi app dịch và chèn cỡ
   lớn lên tranh: "With the IDEALon address application" (trang 4), "That may be fine, but", "The Amazon application," và
   "Vegetables pass up to school." (trang 5). Tượng thanh gốc chỉ bị xoá một phần nên hai lớp chữ chồng nhau. Bốn khối
   này đều là `text_free`, độ tin OCR 0,38–0,53; mọi bóng thoại có chữ đều từ 0,80. Chỉ hai khối có cờ `low_conf`, và
   khối có cờ vẫn được dịch và chèn. Hướng đáng thử: bỏ qua `text_free` dưới khoảng 0,6, giữ nguyên tranh gốc.
2. **Mất câu mà không báo.** OCR bỏ sót dòng trong bóng, app vẫn xoá cả dòng gốc: "ゾンビ化の薬です！" và "実演です"
   (trang 4), "4人もの魔女が" (trang 3), "どうして？" (trang 1). Độ tin các khối này vẫn từ 0,90, nên ngưỡng ở mục 1 không
   bắt được.
3. **Màu chữ sai trong bóng trắng.** Trang 5 và 6 mỗi trang có một bóng chữ đen viền đen, rất khó đọc. Nhiều bóng khác
   ra chữ xám trong khi bản gốc màu đen. Chưa truy nguyên nhân trong code.
4. **OCR sai chữ làm sai nghĩa.** 薬 đọc thành 楽 nên "thuốc quái vật khổng lồ" thành "giant monster's fun" và "nhạc cụ
   của quái vật". Thừa dấu ngoặc mở và dấu chấm tròn ở đầu một số câu.
5. **Dịch chưa hay.** "キャロット" (tên con mèo) thành "Carrot top!" và "Củ cà rốt cà rốt!"; OCR cũng thêm chữ thừa trước
   tên này. Bản Việt dịch 魔法薬 là "dược liệu" thay vì "thuốc phép".
6. **Cỡ chữ không đều.** Trong cùng trang có bóng chữ rất nhỏ cạnh bóng chữ to, ví dụ "...Nhưng mà?" ở trang 1 bản Việt.

Bản tiếng Nhật này đọc từ trái sang phải, còn app mặc định nguồn Nhật đọc phải sang trái, nên ngữ cảnh gửi cho model bị
đảo thứ tự ở một số khung. Đây là giới hạn đã ghi trong tài liệu và có thể góp phần vào mục 5.

### Lỗi giao diện

Popover cụm Chạy, màn **Steps**, tiếng Anh: mô tả của "Retranslate" và "Rescan from scratch" bị cắt ngang ở mép phải,
không có dấu "…". Đo được nội dung rộng 397px và 413px trong khung 290px, vì chữ kế thừa `white-space: nowrap`. Tiếng Việt
vừa đủ 290px nên không lộ. Sửa bằng cách cho `.cw-run-text` xuống dòng. Ảnh README dùng màn chính của popover, không dính
lỗi này.

## 3. Ảnh README

PR: https://github.com/jhin1m/manga-web-translate/pull/17, nhánh `docs/readme-screenshots`, `Part of #11`, label `in review`.

- `docs/assets/readme/`: 8 ảnh PNG từ 155 đến 522 KB, GIF 2,5 MB dài 10,9 giây rộng 960px (số liệu sau lượt sửa ở mục 6). Đã xem lại từng ảnh.
- Ghi công: David Revoy, bản tiếng Nhật do guruguru dịch, Hồ Nhựt Châu đóng góp (theo `lang/ja/info.json` của tập).
- Ảnh dùng trang 1 và 2, là các trang đẹp. README có câu nói rõ vẫn cần sửa tay, nhất là từ tượng thanh.
- GIF vẽ thêm con trỏ chuột vì trình duyệt headless không hiện, và kết thúc khi nhãn "Unsaved" còn hiện.
- Không chạy typecheck, lint, test vì chỉ đổi Markdown và ảnh.

## 4. Dọn dẹp

- Đã gỡ stack `mtl-smoke`, `mtl-upd-smoke`, `mtl-rc-shots` cùng dữ liệu; cổng 18090, 18091, 18093 trống. Key Gemini chỉ
  nằm trong DB tạm và đã xoá theo.
- Image giữ lại: `mtl` và `mtl-worker` ở các tag `0.8.0-rc.1`, `smoke` (cùng image với rc), `latest` (0.7.0); `postgres:17`;
  `busybox`.

## 5. Bổ sung release notes

Theo yêu cầu của điều phối, `docs/releases/v0.8.0.md` (cả hai thứ tiếng) có thêm mục đầu tiên trong phần giới hạn đã biết:
khuyên soát từng trang trước khi xuất, kèm ba lỗi chữ bịa (#18), mất câu (#19) và sai màu chữ (#20). Thay đổi nằm trong
cùng PR #17. Ba lỗi này chưa được sửa trong code.

## 6. Sửa theo review PR #17

- **GIF quay lại.** GIF cũ đổi câu đúng thành sai: `どこにいるの?!?` ở đây là "Where am I?", tôi đã hiểu nhầm. GIF mới sửa một
  lỗi có thật ở trang 2: `Conc carrot!` thành `Carrot!` (tên con mèo; OCR đọc thừa chữ thành コンキャロット). Phần còn lại
  của câu giữ nguyên. Đã kiểm qua API là chỗ sửa được lưu.
- **README.vi.md cân với bản Anh.** Thêm `home-vi.png` và `before-after-vi.png`, cùng câu nói ảnh lấy thẳng từ app và lời
  khuyên soát tay. Ảnh trước / sau bản Việt để nguyên lỗi dịch, ví dụ "Cà rốt biết bay!".
- **Ghi công** ở cả hai README nói rõ các trang được app cắt, ghép và dịch.
- Các ảnh tĩnh cũ giữ nguyên từ lượt dịch đầu, nên câu chữ có thể khác nhẹ so với GIF. Đã soi lại toàn bộ 8 ảnh và GIF.

Chi phí mới: dịch lại cả hai chương trên `0.8.0-rc.1` hết $0.0218 (Anh $0.0104, Việt $0.0113). **Tổng cả pane: $0.0433**, trần
là $0.50. Thời gian: Anh 137 giây, Việt 409 giây. Log có 6 lần Gemini trả 503; bản Việt lâu chủ yếu do chờ thử lại.

Stack `mtl-rc-shots`, dữ liệu, key trong DB tạm và thư mục tạm đã xoá lần nữa.

## Cần điều phối quyết

Có sửa lỗi cắt chữ ở popover cụm Chạy tiếng Anh trước bản chính thức không? Thay đổi chỉ là CSS. Lỗi này chưa có trong
release notes.
