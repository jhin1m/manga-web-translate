# Review PR #17: ảnh chụp cho README

- Ngày: 2026-12-22 (Asia/Saigon)
- Nhánh: `docs/readme-screenshots`, HEAD `6af2a8e` (khớp `headRefOid` của PR)
- Phạm vi: `README.md`, `README.vi.md`, 7 file trong `docs/assets/readme/`, `docs/releases/v0.8.0.md`
- Lưu ý: commit `6af2a8e` (thêm "Giới hạn đã biết" vào release notes) xuất hiện trong lúc review. Đã đọc thêm, không thấy lỗi; tiêu đề #18, #19, #20 khớp nội dung và cả ba đang mở.

## Kết luận

Không có lỗi chặn merge. Có 1 lỗi nên sửa (GIF) và vài điểm nhỏ.

## Nên sửa

### 1. GIF minh hoạ "sửa một câu" đổi câu đúng thành câu sai (Medium)

`docs/assets/readme/edit-demo.gif`, khối 7/9 ở trang 1:

- Gốc trong tranh: `どこにいるの?!?` (Pepper vừa tỉnh dậy trên giường bay).
- Bản máy dịch: `Wait, what?! Where am I?` (đúng).
- Câu "sửa" trong GIF: `Carrot, where are you?!` (sai nghĩa, sai cả người nói về ai).
- Bản tiếng Anh chính thức trên peppercarrot.com: `...but? Where am I ?!?`.

Người đọc biết tiếng Nhật hoặc biết truyện sẽ thấy demo làm bản dịch tệ đi. Cách sửa: quay lại GIF với câu sửa vẫn đúng nghĩa, ví dụ `Huh?! Where am I?!`, hoặc chọn một khối máy dịch sai thật (trang 2: `Carrot top!` thành `Carrot!`).

## Nhỏ (không bắt buộc)

2. **README.vi.md ít nội dung hơn bản Anh.** Bản Anh có 5 hình, bản Việt có 3: thiếu lưới series ở trang chủ, thiếu ảnh trước/sau và câu "lấy thẳng từ app, không sửa tay". Nếu cố ý (hai ảnh đó chỉ có bản tiếng Anh) thì giữ nguyên được. Nếu không, thêm câu "Bản dịch trong ảnh để nguyên, chưa sửa tay."
3. **Câu ghi công mới nói "Translated pages are modified".** Ảnh còn cắt, ghép và phủ giao diện lên cả trang tiếng Nhật. Nên viết: `Pages are cropped, combined and translated by this app.` / `Các trang được cắt, ghép và dịch bằng app này.` Thêm tên tập "The Potion Contest" vào chữ liên kết cũng tốt (CC BY 4.0 không bắt buộc).
4. **Ảnh trước/sau khoe cả lỗi dịch** (`Carrot top!`, `I can just bring this to the contest, I thought!`). README đã nói cần sửa tay nên không sai sự thật; chỉ là lựa chọn trình bày.

## Đã kiểm, đạt

- **Ghi công:** tác giả David Revoy; dịch Nhật guruguru và đóng góp Hồ Nhựt Châu khớp `ep06_The-Potion-Contest/lang/ja/info.json` và trang tập 6 bản Nhật; có link nguồn, link giấy phép, ghi nhận đã chỉnh sửa. Hai link ngoài trả HTTP 200.
- **Đường dẫn:** cả 7 ảnh được tham chiếu đều có trong nhánh. Alt text mô tả đúng ảnh. Bảng và thẻ `<img width="660">` hợp lệ cho GitHub (đọc mã nguồn, chưa xem trang render).
- **Tiếng Việt:** đủ dấu, đúng nghĩa.
- **Kích thước:** PNG từ 156 đến 522 KB; GIF 2,77 MB, khoảng 11,4 giây.
- **Dữ liệu cá nhân:** đã mở cả 6 PNG và xem GIF (lấy mẫu mỗi 4 khung). Không thấy đường dẫn máy, email, API key, tên người dùng hệ điều hành (avatar chỉ có chữ "L"). PNG không có metadata ngoài ngày tạo.
- **Khẳng định trong chữ:** model `gemini-2.5-flash` hiện trên thanh công cụ và menu Chạy. Ảnh trước/sau phù hợp với "không sửa tay" (không kiểm độc lập được lịch sử sửa). "Scope, steps, model, language" khớp menu.

## Câu hỏi còn mở

- Bản Việt bỏ ảnh trang chủ và ảnh trước/sau là cố ý?

Status: DONE_WITH_CONCERNS
Summary: Không có lỗi chặn merge; ghi công, đường dẫn, kích thước và dữ liệu cá nhân đều đạt. Nên quay lại GIF vì câu "sửa" trong demo (`Carrot, where are you?!`) làm một câu dịch đúng thành sai.
