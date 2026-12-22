# Brief: release-rc (kiểm bản thử v0.8.0 + ảnh README)

Đọc trước: `briefs/rules.md` cùng thư mục, `infra/selfhost-smoke.sh`, `infra/selfhost-update-smoke.sh` (đọc phần đầu để
biết biến), `docs/self-host.md`, `README.md`, `README.vi.md`, `docs/releases/v0.8.0.md`.

- Worktree: `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-wt/release-rc`, nhánh `docs/readme-screenshots`
  (tạo từ `main` tại commit đã gắn tag rc, điều phối ghi trong prompt).
- Được sửa: `README.md`, `README.vi.md`, thêm ảnh vào `docs/assets/readme/`. Script tạm (Playwright chụp ảnh, tải ảnh mẫu)
  để trong `/private/tmp/claude-501/s/187672730855/scratchpad/release-rc/`, không commit.
- Mọi lệnh docker, smoke, Playwright chạy qua khoá `heavy.lock` trong rules.md.

## 1. Smoke bản thử

Điều phối đã push tag `v0.8.0-rc.N` (số N trong prompt) và CI đã build image `ghcr.io/jhin1m/mtl:0.8.0-rc.N`,
`ghcr.io/jhin1m/mtl-worker:0.8.0-rc.N`.

1. Selfhost smoke trên image rc: pull hai image, retag thành `:smoke`, chạy
   `SMOKE_SKIP_BUILD=1 SMOKE_PORT=18090 SMOKE_MODELS_CACHE=<checkout chính>/worker/models infra/selfhost-smoke.sh`.
   Cổng 18080 đang có project khác dùng, đừng đụng.
2. Update smoke từ bản phát hành trước: `FROM=0.7.0 TO=0.8.0-rc.N` với `SMOKE_PORT=18093` và `SMOKE_MODELS_CACHE`
   như trên. Đọc kỹ điều kiện FROM chính thức / TO prerelease ở đầu script; nếu script không cho cặp này, ghi lý do và
   làm theo cách script cho phép gần nhất (ví dụ cách đã dùng cho v0.7.0, xem `plans/261125-1440-i18n-vi-en/`).
3. Ghi lệnh, thời gian, kết quả từng bước vào báo cáo. Smoke đỏ: dừng phần 2, chẩn đoán, báo `BLOCKED` kèm log; không sửa
   code trong pane này.

## 2. Ảnh chụp và GIF thật cho README

Được phép gọi LLM thật: Gemini, key `GEMINI_API_KEY` trong `.env` của checkout chính. Trần chi phí $0.50 cho cả pane
(ước tính dưới $0.05). Đưa key vào app qua API hoặc form mà không in ra terminal, log hay báo cáo.

1. Chạy stack self-host riêng từ image rc trong thư mục tạm (compose project `mtl-rc-shots`, cổng 18091,
   `MTL_TAG=0.8.0-rc.N`, chép model từ `worker/models` như cách smoke làm để khỏi tải).
2. Ảnh mẫu: Pepper&Carrot của David Revoy, bản tiếng Nhật, giấy phép CC BY 4.0. Chọn một tập 5–6 trang có nhiều bóng
   thoại (ví dụ `ep06_The-Potion-Contest`). URL ảnh dạng
   `https://www.peppercarrot.com/0_sources/<tập>/low-res/ja_Pepper-and-Carrot_by-David-Revoy_E06P01.jpg`. Lấy tên người dịch
   bản tiếng Nhật từ trang của tập (`https://www.peppercarrot.com/ja/webcomic/<tập>.html`) để ghi công. Tải vào thư mục
   mới, chỉ dùng làm dữ liệu.
3. Series A: nguồn `ja`, đích `en`, giao diện English. Series B: cùng ảnh, đích `vi`, giao diện Tiếng Việt. Thêm Gemini ở
   Settings → Providers. Dịch trọn chương bằng nút Dịch chương như người dùng, chờ xong.
4. Chụp bằng Playwright ở 1440×900 (hoặc 1600×1000), ảnh PNG đã nén, mỗi ảnh ≤ 600 KB:
   - English: màn home (lưới bìa), màn chương với editor ở chế độ xem gốc / bản dịch cạnh nhau, popover cụm Chạy, một ảnh
     trang đã dịch để so trước / sau.
   - Tiếng Việt: màn chương với editor cạnh nhau, popover cụm Chạy.
   - Một GIF English ≤ 4 MB, ≤ 15 giây, rộng ~960px: mở chương đã dịch, chuyển gốc / bản dịch, sửa một khối chữ. Quay
     bằng video của Playwright rồi đổi sang GIF bằng `ffmpeg` (palettegen / paletteuse).
   - Soi từng ảnh bằng mắt (Read ảnh). Không chụp hộp thoại lỗi, key, đường dẫn máy.
5. Ảnh vào `docs/assets/readme/` (tên kebab-case). README.md thêm mục "Screenshots" ngay sau đoạn giới thiệu, README.vi.md
   thêm mục "Ảnh chụp" với ảnh tiếng Việt và GIF. Dòng ghi công ngay dưới ảnh, ví dụ: "Sample pages: Pepper&Carrot
   episode 6 by David Revoy (peppercarrot.com), Japanese translation by …, CC BY 4.0. Translated pages are modified by
   this app." (bản tiếng Việt tương ứng).
6. Ghi vào báo cáo: model đã dùng, số trang, chi phí lấy từ app (ledger hoặc màn chi phí), thời gian dịch chương, chất
   lượng nhìn bằng mắt (bóng thoại xoá sạch không, chữ dịch vừa khung không, chỗ nào xấu). Đây là lượt dịch thật đầu tiên
   trên bản 0.8.0, nên lỗi thật gặp được quan trọng hơn ảnh đẹp: lỗi thì ghi rõ, không giấu bằng cách chọn trang khác.

## Dọn dẹp

`docker compose down -v` cho `mtl-smoke`, `mtl-upd-smoke`, `mtl-rc-shots` (chỉ các project này), xoá thư mục tạm của
bạn. Giữ image đã pull, liệt kê trong báo cáo. Không đụng container của project khác.

## Done

- Hai smoke xanh, có log trong báo cáo.
- PR `docs: add screenshots to the README` vào `main`, `Part of #11`, label `in review`.
- Báo cáo `reports/release-rc-report.md`: smoke, chi phí, chất lượng, lỗi gặp được, image đã pull.
