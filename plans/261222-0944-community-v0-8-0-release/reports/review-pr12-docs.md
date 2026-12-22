# Review PR #12 (docs/community-v0-8-0): tài liệu bản cộng đồng v0.8.0

Phạm vi: `git diff origin/main...HEAD` (5 commit, 7 file: `CONTRIBUTING.md`, `README.md`, `README.vi.md`,
`docs/project-roadmap.md`, `docs/releases/v0.8.0.md`, `docs/self-host.en.md`, `docs/self-host.md`). Ghi chú phát hành được
đối chiếu với `git diff v0.7.0..origin/main` (bỏ `plans/`). Chỉ đọc: không sửa file, không push, không comment PR.

## Kết luận

**Không có lỗi chặn merge.** Ghi chú phát hành đúng với code ở gần như mọi mục: nhãn nút, breakpoint, migration, biến
môi trường, pipeline, tag image. Định dạng cũng hợp với `release.yml`. Có 1 câu sai do chính PR này viết ra: log worker
"báo `401`". Hai bản hướng dẫn tự host lệch nhau ở lệnh Windows. Ngoài ra có vài chỗ hướng dẫn cho Windows không chạy được.
Các chỗ này đã có sẵn trong bản tiếng Việt, rồi bị chép sang bản tiếng Anh. Nên sửa mục 1 và 2 ngay trong PR này. Mục 3
đến 6 sửa trong PR này hoặc mở issue riêng đều được, vì người dùng Windows là đối tượng của bản cộng đồng.

## Phát hiện (nặng nhất trước)

### 1. [Trung bình] Log worker không bao giờ in "401": câu mới thêm trong PR này sai

- Vị trí: `docs/self-host.en.md:304-306` và `:346-347`, `docs/self-host.md:265-267` và `:299-300`.
- Sai ở đâu: tài liệu viết "the log shows `401` when the API rejects the token" / "log báo `401`", và mục sự cố viết
  "`401` = token không còn hợp lệ". Người dùng tìm chữ `401` trong `docker compose logs worker` sẽ không thấy.
- Bằng chứng:
  - `worker/mtl_worker/client.py:126-127`: gặp 401 thì raise `AuthError("token worker không hợp lệ hoặc đã bị thu hồi")`.
    Thông điệp không có mã 401.
  - `worker/mtl_worker/main.py:269-271`: `log.error("%s", e)` rồi `return 2`. Dòng log thật có dạng
    `… ERROR mtl_worker token worker không hợp lệ hoặc đã bị thu hồi`.
  - `worker/mtl_worker/log_redact.py:24,89`: logger `httpx`/`httpcore` bị hạ xuống WARNING, nên cũng không có dòng
    `HTTP/1.1 401`.
  - Mất file token: `main.py:171-174` in `token: [Errno 2] No such file or directory: '/data/worker/token'`. File rỗng:
    `token.py:26-27` in `token: /data/worker/token: rỗng`.
- Cách sửa: trích đúng dòng log, giữ nguyên tiếng Việt như bản tiếng Anh đã làm với `DB đã ở schema m<X>…` ở dòng 341.
  Ví dụ cho bản tiếng Anh: "the log shows `token worker không hợp lệ hoặc đã bị thu hồi` (token rejected) or a line starting
  with `token:` (file missing, empty or with the wrong owner)". Ở mục Troubleshooting, thay "`401` = …" bằng chính chuỗi
  đó. Bản tiếng Việt sửa tương tự.

### 2. [Trung bình] Bản tiếng Việt thiếu lệnh Windows mà bản tiếng Anh có: hai bản khác lệnh

- Vị trí:
  - Cài đặt: `docs/self-host.en.md:42-49` có khối PowerShell (`mkdir mtl`, `cd mtl`, `curl.exe …`, `docker compose up -d`).
    `docs/self-host.md:28-34` chỉ có khối bash `mkdir mtl && cd mtl` / `curl -fsSLO …`.
  - Ghim bản: `docs/self-host.en.md:199-201` có câu "In PowerShell, use the `.env` file: the `NAME=value command` form …
    only works in bash / zsh". `docs/self-host.md:168-170` không có câu này.
- Tác động: người dùng Windows đọc bản tiếng Việt chạy `mkdir mtl && cd mtl` trên PowerShell 5.1 sẽ gặp lỗi `&&` (5.1
  không có toán tử này). `curl -fsSLO` là alias của `Invoke-WebRequest` nên báo lỗi tham số. `README.vi.md:16-22` thì
  có khối PowerShell, nên người dùng sẽ thấy README và hướng dẫn nói khác nhau.
- Cách sửa: chép hai đoạn trên sang `docs/self-host.md` với lời tiếng Việt, mỗi lệnh một dòng như bản tiếng Anh.

### 3. [Trung bình] Lệnh `NAME=value docker compose …` không chạy trên PowerShell, mà câu cảnh báo chỉ nằm ở một chỗ

- Vị trí: 9 lệnh trong mỗi bản. Ví dụ: `MTL_WORKERS=1 docker compose up -d` (`self-host.en.md:212, 295, 350`;
  `self-host.md:180, 256, 303`), `MTL_PORT=9090 …` (`en:208, 333`; `vi:176, 290`), `MTL_SKIP_BOOT_BACKUP=1 …`,
  `MTL_ALLOWED_HOSTS=… …`.
- Tác động: PowerShell báo "The term 'MTL_WORKERS=1' is not recognized". Hai lệnh hay cần nhất trên Windows là
  `MTL_WORKERS=1` (máy ít RAM, xem mục 4) và `MTL_PORT` (cổng bận). Câu cảnh báo chỉ có ở mục ghim bản (`en:199-201`).
  Cách tạo `.env` trên Windows (`notepad .env`) lại nằm ở mục tắt updater (`en:147-148`), nên người đọc mục Workers hay
  Troubleshooting không thấy.
- Cách sửa: chuyển câu cảnh báo lên đầu mục Customize / Tuỳ chỉnh và kèm cách làm trên Windows. Ví dụ:
  "Windows: `notepad .env`, thêm dòng `MTL_WORKERS=1`, lưu, rồi `docker compose up -d`". Hoặc dùng hai dòng PowerShell:
  `$env:MTL_WORKERS = "1"`, rồi `docker compose up -d`. Lưu ý cách `$env:` chỉ có hiệu lực trong cửa sổ hiện tại, nên
  `.env` vẫn là cách nên dùng.

### 4. [Trung bình] Windows (WSL 2) không có mục "Settings → Resources → Memory"

- Vị trí: `docs/self-host.en.md:22-24`, `docs/self-host.md:19-21`.
- Sai ở đâu: tài liệu bảo chỉnh RAM ở "Settings → Resources → Memory". Theo tài liệu Docker Desktop, ô Memory limit chỉ có
  trên Mac, Linux và Windows chạy Hyper-V. Với backend WSL 2, backend mặc định trên Windows, giới hạn RAM đặt cho VM WSL 2
  (file `%UserProfile%\.wslconfig`). Nguồn: https://docs.docker.com/desktop/settings-and-maintenance/settings/
- Tác động: VM WSL 2 mặc định nhận khoảng 50% RAM máy. Máy 16 GB chỉ có khoảng 8 GB, ít hơn mức ≥ 10 GB mà 2 worker
  mặc định cần, nên worker bị OOM-kill và restart lặp. Mục sự cố gợi ý `MTL_WORKERS=1 docker compose up -d`, nhưng lệnh đó
  cũng không chạy trên PowerShell (mục 3).
- Cách sửa: thêm một dòng cho Windows: "Docker Desktop với WSL 2: đặt `memory=12GB` trong mục `[wsl2]` của
  `%UserProfile%\.wslconfig`, chạy `wsl --shutdown`, rồi mở lại Docker Desktop. Hoặc chạy 1 worker qua `.env`".

### 5. [Trung bình] Sao lưu và khôi phục DB không chạy trên Windows, dù tài liệu bảo Windows chỉ cần bỏ `sudo`

- Vị trí: `docs/self-host.en.md:241-245` (sao lưu), `:257-266` (khôi phục, câu "on macOS / Windows (Docker Desktop) leave
  out `sudo`"). Bản tiếng Việt: `docs/self-host.md:209-213` và `:224-233`.
- Sai ở đâu:
  - Khôi phục: trên PowerShell, `cat data/backups/<file>.dump | docker compose exec -T postgres pg_restore …` biến thành
    `Get-Content`. Lệnh này đọc file dạng chữ, cắt theo dòng, rồi mã hoá lại theo `$OutputEncoding` (5.1 mặc định ASCII)
    trước khi đưa sang tiến trình ngoài. File dump dạng custom là file nhị phân nên bị hỏng, và `pg_restore` báo lỗi.
    Người dùng không khôi phục được đúng lúc cần nhất (sau khi cập nhật hỏng). Toán tử `<` cũng không có trên PowerShell.
  - Sao lưu: trên PowerShell, `cp -a` (`Copy-Item`) không có tham số `-a`, và `$(date +%F)` cũng lỗi.
  - Mục này chưa chạy thử được: máy review không có `pwsh`. Kết luận dựa trên cách PowerShell xử lý pipeline giữa cmdlet
    và tiến trình ngoài, đã có tài liệu.
- Cách sửa: thêm khối PowerShell riêng, mỗi lệnh một dòng.
  ```powershell
  docker compose stop app jobs worker
  docker compose cp data/backups/<file>.dump postgres:/tmp/restore.dump
  docker compose exec postgres pg_restore --clean --if-exists --create -U mtl -d postgres /tmp/restore.dump
  docker compose up -d
  ```
  `docker compose cp` có trên Compose v2 (yêu cầu ≥ 2.17). Sao lưu trên Windows: `docker compose stop`, rồi
  `Copy-Item -Recurse data D:\mtl-backup\mtl-data`, rồi `docker compose start`. Bỏ chữ "Windows" khỏi câu "leave out
  `sudo`", hoặc trỏ sang khối PowerShell này.

### 6. [Trung bình–thấp] `CONTRIBUTING.md`: `pnpm dev:all` hỏng trên Linux, và worker cần file token mà hướng dẫn không nhắc

- Vị trí: `CONTRIBUTING.md:47-50`. Lỗi này đã có sẵn ở `README.md:91` và `README.vi.md:82`, nhưng CONTRIBUTING là trang
  dành cho người đóng góp từ ngoài, nhiều người dùng Linux.
- Bằng chứng:
  - `scripts/dev-all.sh:19` dùng `sed -l "s/^/[$name] /"`. `-l` chỉ có nghĩa "line buffered" trên sed của BSD/macOS.
    Thử trên GNU sed 4.9 (image `postgres:17`): `echo hello | sed -l "s/^/[dev] /"` in usage và trả exit 1. Trên macOS lệnh
    in `[dev] hello`. Vì vậy trên Linux, log của mọi tiến trình đều mất, và `pnpm dev` / `pnpm jobs` / worker có thể chết vì
    SIGPIPE.
  - Script cần `bash`, nên không chạy trên Windows nếu không có WSL hay Git Bash.
  - `.env.example:56` đặt `MTL_TOKEN_FILE=~/.config/mtl/worker.token`. File này chỉ có sau
    `pnpm worker-token create … --out …` (`docs/development-setup.md:30`). Thiếu file thì worker thoát với lỗi
    `token: …` (`worker/mtl_worker/main.py:171-174`).
- Cách sửa trong PR này: ghi "`pnpm dev:all` hiện chỉ chạy trên macOS", và trỏ Linux sang chuỗi lệnh từng bước ở
  `docs/development-setup.md:5-14`. Nhắc thêm bước tạo token worker. Lỗi script nên mở issue riêng: dùng `sed -u` trên GNU,
  hoặc thay bằng `awk '{print p $0; fflush()}' p="[$name] "`.

### 7. [Thấp] Ghi chú phát hành: "The Run button always says what it is about to do"

- Vị trí: `docs/releases/v0.8.0.md:18-19`, bản tiếng Việt `:97-98`.
- Bằng chứng: khi không có gì để chạy, nút chỉ ghi "Run" / "Chạy" và bị tắt, còn lý do nằm ở tooltip. Các trường hợp: mọi
  bước đã xong, trang đang chạy, trang lỗi ở bước 1–3 khi phạm vi không phải cả chương
  (`apps/web/src/features/chapter/run-options.ts:183, 208, 218-221`).
- Cách sửa: thêm "…; when there is nothing to run it is greyed out and its tooltip says why" / "khi không có gì để chạy thì
  nút mờ đi và tooltip ghi lý do".

### 8. [Thấp] Ghi chú phát hành: Export và Split không ở thanh trên khi ở bề rộng điện thoại

- Vị trí: `docs/releases/v0.8.0.md:20-21`, bản tiếng Việt `:99-100`.
- Bằng chứng: `apps/web/src/features/chapter/chapter-topbar.tsx:148` (`{!phone && <OriginalToggle />}`) và `:178`
  (`props.exportButton && !phone`). Ở điện thoại, Xuất, Gốc và Chia đôi nằm trong menu ⋯
  (`more-menu.tsx:141-160`).
- Cách sửa: thêm "(at phone width they are in the ⋯ menu)" / "(ở bề rộng điện thoại thì nằm trong menu ⋯)".

### 9. [Thấp] Ghi chú phát hành: "Check for updates" chỉ có từ 0.5.0

- Vị trí: `docs/releases/v0.8.0.md:39`, bản tiếng Việt `:119`.
- Bằng chứng: `docs/self-host.en.md:98-100` ghi "(from 0.5.0 …) On older versions, restart the `app` container". Bản
  0.3.x và 0.4.x không có mục **Check for updates**. Câu này đã có y hệt trong ghi chú v0.6.0 và v0.7.0.
- Cách sửa: "(on 0.5.0 and later, click **Check for updates** first …; on 0.3.x–0.4.x restart the `app` container)".

### 10. [Thấp] Roadmap: "Số chương chạy cùng lúc = số worker"

- Vị trí: `docs/project-roadmap.md:91-92`.
- Bằng chứng: khi chỉ một chương chờ, mọi worker cùng làm chương đó. `docs/self-host.md:249` đã viết đúng ý này.
  Roadmap viết "chương tạo trước", còn self-host viết "chương tải lên trước".
- Cách sửa: đổi thành "tối đa bằng số worker", và dùng cùng chữ "tải lên trước" như self-host.

## Đã kiểm, không có lỗi

- **Định dạng cho `release.yml`:** dòng đầu `# v0.8.0 — …` cho ra tiêu đề "v0.8.0 — New Run control, phone and tablet
  layouts, AGPL-3.0 license" (đã mô phỏng nhánh `case "# "*`). File không có BOM, không có CRLF. App chỉ đọc `tag_name`
  của release (`apps/api/src/lib/update-check.ts:41-46`).
- **Đối chiếu ghi chú phát hành với `v0.7.0..origin/main`:**
  - Số migration: 34 ở cả hai mốc. `docker-compose.yml` không đổi. `PIPELINE_VERSION` vẫn `0.14.0`.
  - `SIGNUP_MAX_USERS` chỉ dùng cho server nhiều người (`apps/api/src/env.ts:108-112`). Có lệnh `cost-report`
    (`package.json`). Có trường `manual_cleanup` (`routes/progress.ts:112-113`). v0.7.0 chưa có file LICENSE.
  - Breakpoint 767 / 768–1199 / 1200 khớp `use-media.ts` và `chapter-workspace.css:1370-1421`.
  - Cử chỉ chạm và chạm đúp khớp `ChapterCanvas.tsx` và `TextBoxNode.tsx`. Điện thoại không có nút chọn folder
    (`drop-zone.tsx`).
  - Cụm Chạy: Scope / Steps / Model / Language, Continue / Retranslate / Rescan from scratch, các nhãn "Translate chapter",
    "Retry 3 failed pages", "Translate 5 missing pages", ô bỏ tick Translate của chương nháp, reset khi đổi trạng thái hay
    đổi chọn trang, giới hạn phạm vi Cả chương cho trang lỗi bước 1–3. Tất cả khớp `run-control.tsx` và `run-options.ts`,
    tiếng Anh lẫn tiếng Việt.
  - Dòng `MTL v0.8.0` khớp `app-shell.tsx:220`. Issue #10 khớp phần giới hạn đã biết. Mục #9 bỏ qua theo yêu cầu.
- **Nhãn giao diện trong hai bản hướng dẫn** đều khớp `en.json` và `vi.json`: Providers / Nhà cung cấp, Customize name,
  models and prices, Add provider, Auto (model), Interface language, From / Dịch từ, Vertical scroll, New version · See
  what's new, Check for updates, Update now / Update, câu chờ 60 giây, How to update, N pages failed, Retry N failed pages
  / Chạy lại N trang lỗi, Waiting on AI, Queued, Waiting for a worker, Can't reach the server, Retry, Rescan page.
- **Biến môi trường và mặc định** trong bảng khớp `docker-compose.yml`. Chuỗi log `DB đã ở schema m<X>…` khớp
  `apps/api/src/local/schema-guard.ts:48`. Câu "trong Cài đặt không có mục token worker" đúng: web không có màn nào cho
  token worker. Token được sinh lại lúc boot (`apps/api/src/local/worker-token-file.ts`).
- **Link tương đối và anchor:** đã quét 7 file bằng script tính slug kiểu GitHub, không có link hỏng. Đích của mọi link
  đều được git theo dõi, kể cả link vào `plans/…`. Riêng **Report a vulnerability** cần tính năng private vulnerability
  reporting của repo, và tính năng này đang bật (`gh api …/private-vulnerability-reporting` trả `{"enabled":true}`).
- **Khối `powershell`:** cả 5 khối (2 trong ghi chú phát hành, 3 trong `self-host.en.md`) đều dùng `curl.exe`, mỗi lệnh
  một dòng, không có `&&`. Các lỗi PowerShell ở trên nằm ngoài khối `powershell`.
- **CONTRIBUTING:**
  - Node 24 và pnpm 12 khớp `package.json` (`engines`, `packageManager`). Python 3.12 khớp `worker/pyproject.toml`.
  - Script `e2e` có trong `apps/web/package.json:12`. Anchor `README.md#architecture` và
    `development-setup.md#quy-ước-bắt-buộc` tồn tại.

## Câu hỏi còn mở (cần user quyết)

- `CONTRIBUTING.md:89-91` cam kết công khai: không có CLA, người đóng góp giữ bản quyền, đóng góp theo AGPL-3.0-only. Repo
  private bản kinh doanh đang kéo một chiều từ repo public, nên mọi code người ngoài đóng góp chỉ dùng được dưới AGPL.
  Nếu bản dịch vụ chạy code đó, phải công bố mã nguồn cho người dùng dịch vụ (AGPL §13), hoặc phải gỡ phần đó ra.
  Plan beta để CLA "ngoài phạm vi", tức là hoãn, chưa phải quyết định "không bao giờ có CLA". Đây là quyết định sản phẩm
  và pháp lý, khó đảo ngược sau khi đã nhận PR đầu tiên. Nên hỏi user trước khi merge câu này, hoặc viết trung tính hơn
  ("hiện chưa yêu cầu CLA").

Status: DONE_WITH_CONCERNS
Summary: Không có lỗi chặn merge. Ghi chú phát hành khớp code và đúng định dạng `release.yml`. Có 1 câu mới sai (log worker
"401"), bản tiếng Việt thiếu lệnh Windows mà bản tiếng Anh có, và vài hướng dẫn cho Windows không chạy được (biến dạng
`NAME=value`, chỉnh RAM với WSL 2, sao lưu và khôi phục).
