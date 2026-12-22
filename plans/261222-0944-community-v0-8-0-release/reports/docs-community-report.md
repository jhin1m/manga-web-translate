# Báo cáo docs-community

**Kết quả:** đã viết xong mọi tài liệu trong brief và mở PR [#12](https://github.com/jhin1m/manga-web-translate/pull/12) vào `main`, label `in review`, body ghi `Part of #11`. Chưa merge.

## Đã làm

- `docs/self-host.en.md`: bản tiếng Anh đầy đủ, cùng 20 tiêu đề như bản tiếng Việt, có lệnh PowerShell. `docs/self-host.md` thêm dòng chuyển ngôn ngữ và sửa hai chỗ cũ, anchor giữ nguyên.
- `README.md` trỏ sang hướng dẫn tiếng Anh và ghi rõ ngôn ngữ từng tài liệu. `README.vi.md` chỉ thêm link `CONTRIBUTING.md`.
- `CONTRIBUTING.md` (94 dòng) và `docs/project-roadmap.md` (107 dòng). Roadmap cũ có link `benchmarks/` sai đường dẫn, đã sửa.
- `docs/releases/v0.8.0.md`: tiếng Anh trước, tiếng Việt sau. Dòng đầu đúng dạng `# vX.Y.Z — tiêu đề` mà `release.yml` đọc.

## Bằng chứng

- Script đối chiếu link tương đối và anchor trên 7 file: 81 link, 0 hỏng.
- `pnpm lint`: 544 file, không lỗi. Không chạy typecheck, test hay e2e vì chỉ sửa tài liệu.
- So `v0.7.0..main`: không migration mới, `docker-compose.yml` và `worker/mtl_pipeline` không đổi, `PIPELINE_VERSION` vẫn 0.14.0.

## Khác với brief sau khi kiểm code

- **Biến môi trường:** có một biến mới là `SIGNUP_MAX_USERS`, tuỳ chọn, chỉ cho server nhiều người dùng. Ghi chú viết "không có biến mới cho bản tự host".
- **Giấy phép:** v0.7.0 không có file LICENSE, nên ghi chú viết là "có giấy phép", không viết "đổi giấy phép".
- **Bố cục:** đổi theo bề rộng cửa sổ (≤ 767px, 768–1199px), không theo `pointer`. Laptop cảm ứng cửa sổ rộng vẫn thấy bố cục máy tính, nhưng cử chỉ vẫn dùng được. Ghi chú viết theo kết quả này.

## Sửa theo review PR #12

**Đợt 1 (hai chỗ cũ):** `docs/self-host.md` sửa nhãn nút thành "Chạy lại N trang lỗi" và bỏ chỉ dẫn thu hồi token worker trong Cài đặt (giao diện không có mục này; `app` kiểm tra và sinh lại token lúc khởi động, xem `apps/api/src/local/worker-token-file.ts`). Bản tiếng Anh nói cùng ý. Tiêu đề và anchor không đổi.

**Đợt 2 (mục 1–10 của `review-pr12-docs.md`):** cả 10 mục đã đối chiếu với code hoặc tài liệu gốc, đều đúng và đã sửa.

- Log worker: trích đúng chuỗi `token worker không hợp lệ hoặc đã bị thu hồi` và tiền tố `token:` thay cho "401".
- Hai bản hướng dẫn tự host giờ có cùng 11 khối lệnh. Đã thêm: cài đặt PowerShell ở bản tiếng Việt, cảnh báo `NAME=value` ở đầu mục Tuỳ chỉnh, mục RAM cho WSL 2, sao lưu và khôi phục bằng PowerShell.
- `CONTRIBUTING.md`: `pnpm dev:all` chỉ chạy trên macOS (đã thử: `sed -l` lỗi trên GNU sed 4.9), thêm bước tạo token worker. Không đụng đoạn giấy phép / CLA.
- Ghi chú v0.8.0 và roadmap: sửa các câu ở mục 7–10.

Đã chạy thật chuỗi `docker compose cp` rồi `pg_restore` trên Postgres 17 tạm (macOS): dữ liệu cũ về đúng, bảng mới hơn bị xoá. **Chưa chạy trên Windows / PowerShell 5.1**, vì máy này không có. Kiểm lại 137 link, 0 hỏng.

**Đợt 3 (điều khoản đóng góp, user đã quyết):** commit `0f8af5e`.

- `CONTRIBUTING.md`, mục License: đóng góp theo AGPL-3.0-only, cộng quyền cấp thêm cho chủ dự án (dùng, sửa, cấp phép lại, phân phối, kể cả trong bản mã nguồn đóng). Người đóng góp giữ bản quyền và xác nhận có quyền cấp phép. Đã bỏ câu về CLA, thêm một câu lý do.
- `.github/pull_request_template.md` (mới): thay đổi gì, đã kiểm gì, ô tick điều khoản.
- Hai README: thêm một câu về điều khoản ở chỗ dẫn tới `CONTRIBUTING.md`.
- Tôi thêm ngoài quyết định của user: các từ "perpetual, worldwide, non-exclusive, royalty-free, irrevocable"; lời nhắc xin phép công ty nếu công ty giữ bản quyền code; code lấy từ dự án khác phải có license cho phép cả hai quyền.
- Kiểm link 8 file: 95 link, 0 hỏng.

## Việc còn lại cho điều phối

- User đọc lại câu chữ mục License trong `CONTRIBUTING.md` (nhất là các từ tôi thêm). Đây không phải ý kiến pháp lý.
- GitHub không tự chặn merge khi ô tick để trống. Người merge phải tự nhìn, hoặc thêm một bước CI kiểm nội dung PR.
- Điều khoản này chỉ áp dụng cho đóng góp mới. Phần worker chuyển thể từ dự án GPL-3.0 (ít nhất là `worker/mtl_pipeline/vendor/`) vẫn theo GPL, nên một bản mã nguồn đóng đem phân phối phải thay hoặc tách phần này.
- Khi user thử rc trên Windows, nhờ thử luôn các lệnh PowerShell mới: `.env`, `.wslconfig`, sao lưu, khôi phục.
- Ghi chú v0.8.0 nói #9 đã sửa. Chỉnh câu này nếu PR của #9 merge khác đi.
- `README.md` và `README.vi.md` vẫn ghi `pnpm dev:all` mà không nói chỉ chạy trên macOS. Lỗi nằm ở `scripts/dev-all.sh` (`sed -l`), nên mở issue sửa script thay vì sửa README.

## Đề xuất mô tả và topic (chưa chạy `gh repo edit`)

**Mô tả** (119 ký tự):

> Self-hosted web app to translate manga, manhwa and manhua: local OCR and text cleaning, AI translation, built-in editor

**Topic** (12): `manga`, `manhwa`, `manhua`, `manga-translator`, `comic-translation`, `machine-translation`, `ocr`, `inpainting`, `typesetting`, `llm`, `self-hosted`, `docker`
