# Manga Web Translate

[English](./README.md) · **Tiếng Việt**

Web app dịch manga / manhwa / manhua. Thả ảnh hoặc ZIP một chương → tự cắt trang, xoá chữ + OCR, dịch bằng LLM, tự chèn
chữ → sửa tay trong editor → xuất ZIP / CBZ.

## Ảnh chụp

![Editor chia đôi: bản gốc tiếng Nhật bên trái, bản dịch tiếng Việt bên phải](./docs/assets/readme/editor-split-vi.png)

Mở chương đã dịch, so với bản gốc rồi sửa một chỗ sai (giao diện tiếng Anh; con mèo tên là Carrot):

![Mở chương, chuyển giữa bản gốc và bản dịch, rồi sửa một khối chữ](./docs/assets/readme/edit-demo.gif)

| Cụm Chạy: phạm vi, bước, model, ngôn ngữ | Trang chủ: series dạng lưới bìa |
|---|---|
| ![Menu cụm Chạy đang mở ở màn chương](./docs/assets/readme/run-menu-vi.png) | ![Trang chủ với hai bìa series](./docs/assets/readme/home-vi.png) |

Trước và sau, lấy thẳng từ app, không sửa tay:

![Cùng một trang bằng tiếng Nhật và tiếng Việt](./docs/assets/readme/before-after-vi.png)

Dịch bằng `gemini-2.5-flash`. Nên soát từng trang và sửa tay một số chỗ, nhất là từ tượng thanh vẽ đè lên tranh.

<sub>Trang mẫu: [Pepper&Carrot tập 6](https://www.peppercarrot.com/ja/webcomic/ep06_The-Potion-Contest.html) của David
Revoy (peppercarrot.com), bản tiếng Nhật do guruguru dịch, Hồ Nhựt Châu đóng góp,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Các trang được cắt, ghép và dịch bằng
app này.</sub>

## Chạy trên máy mình (Docker)

```bash
mkdir mtl && cd mtl
curl -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose up -d
```

Windows (PowerShell, chưa kiểm chính thức): gõ đúng `curl.exe`, chạy từng dòng một.

```powershell
mkdir mtl; cd mtl
curl.exe -fsSLO https://raw.githubusercontent.com/jhin1m/manga-web-translate/main/docker-compose.yml
docker compose up -d
```

Lần đầu worker tải model AI (~1–2 GB). Mở <http://localhost:8080> → **Cài đặt → Nhà cung cấp** → nhập key AI (mặc định
Anthropic). Không cần `.env`, không cần tài khoản. Giao diện có tiếng Việt và English: tự theo trình duyệt, đổi ở
**Cài đặt** → **Ngôn ngữ giao diện**. Phát hiện chữ, OCR, xoá chữ chạy local trên máy; chỉ bước dịch gọi
API AI.

Cập nhật: từ 0.3.0 bấm **Cập nhật ngay** trong menu tài khoản (avatar góc phải trên), hoặc làm tay (tải lại
`docker-compose.yml` rồi `docker compose pull && docker compose up -d`) — xem [docs/self-host.md](./docs/self-host.md#cập-nhật).

> [!WARNING]
> **Không có đăng nhập.** Chỉ dùng trên máy mình, đừng mở cổng ra LAN / Internet.

Cần Docker Compose ≥ 2.17, RAM cho Docker ≥ 10 GB, nên 12 GB (2 worker mặc định; `MTL_WORKERS=1` cần ≥ 6 GB), máy amd64 hoặc arm64 (Linux / macOS). Backup, khôi phục, xử lý sự cố:
[docs/self-host.md](./docs/self-host.md).

## Tính năng

- **Dịch chương một nút**: cắt trang theo detector, xoá chữ (Big LaMa / LaMa manga), OCR local (MangaOCR, PaddleOCR)
  hoặc LLM, dịch theo lô trang giữ ngữ cảnh + tên nhân vật, tự chèn chữ theo màu gốc. Trang đầu sửa được khi các lô sau
  còn chạy.
- **Thả folder, lưới bìa**: thả hoặc **Chọn folder…** → mỗi folder ảnh thành một chương (tên chương lấy từ tên folder /
  ZIP, sửa được trong popover chương). Trang chủ và trang series là lưới thẻ có ảnh (chuyển được sang danh sách không
  ảnh, sắp xếp theo tên / ngày / số chương, tăng hoặc giảm; trình duyệt nhớ lựa chọn); bìa series tự lấy từ ảnh đầu,
  hoặc tải ảnh bìa riêng ở Cài đặt series.
- **Editor**: sửa box chữ, undo / redo, autosave có version, vẽ mask xoá chữ lại, OCR lại vùng chọn, xem gốc / chia đôi,
  bảng văn bản cả chương.
- **AI hiệu đính**: gợi ý sửa theo khối, nhận / bỏ từng cái, báo trước chi phí.
- **Series**: ngôn ngữ nguồn `ko | ja | zh | en` → đích `vi | en | id | es | pt | fr`, kính ngữ, xưng hô, giọng văn,
  font mặc định; glossary riêng từng series (CSV), tìm & thay.
- **Lọc rác**: ẩn trang, tự bỏ ảnh credit đã học theo series, cắt dải credit dính ở mép ảnh (cắt tay hoặc tự cắt theo dải đã học), danh sách chữ watermark bỏ qua.
- **Font**: upload TTF / OTF riêng, dùng cả trong editor và bản xuất.
- **Xuất**: ZIP để đăng web hoặc CBZ, 3 mức chất lượng; chương sửa sau lần xuất cuối hiện "Xuất lại".

## Hai cách chạy

| | Tự host (Docker) | Production (VPS) |
|---|---|---|
| Người dùng | 1, không đăng nhập | Nhiều tài khoản, admin, hạn mức chi phí |
| Lưu file | Đĩa (`./data/files`) | Đĩa VPS (`FILES_DIR`) |
| Worker AI | Container CPU | Mac local hoặc Modal GPU |
| Hướng dẫn | [self-host.md](./docs/self-host.md) | [deployment-guide.md](./docs/deployment-guide.md) |

## Kiến trúc

| Thư mục | Vai trò |
|---|---|
| `apps/api` | Hono (Node 24), better-auth, API người dùng `/api/*`, admin `/api/admin/*`, worker `/worker/v1/*` |
| `apps/web` | Vite + React SPA, TanStack Router / Query, zustand, react-konva |
| `packages/db` | Drizzle schema + migration (có down viết tay) |
| `packages/shared` | Hợp đồng zod dùng chung web ↔ API ↔ worker |
| `worker` | Python: `mtl_pipeline` (detect, inpaint, OCR, dịch, typeset, export), `mtl_worker` (claim / heartbeat) |
| `infra` | Docker dev + self-host, systemd, Caddy, backup |

## Phát triển

Cần Node 24, pnpm 12, Docker; worker cần Python + `uv`.

```bash
pnpm i && cp .env.example .env
pnpm dev:all     # infra + migrate + API :8787 + web http://localhost:5180 + jobs + worker
```

Kiểm tra trước khi commit:

```bash
pnpm typecheck && pnpm lint && pnpm test     # cần pnpm infra:up
cd worker && uv run pytest
```

Báo lỗi hoặc gửi pull request: xem [CONTRIBUTING.md](./CONTRIBUTING.md) (tiếng Anh). Code đóng góp theo
`AGPL-3.0-only`, kèm [quyền cấp thêm cho chủ dự án](./CONTRIBUTING.md#license), kể cả dùng trong bản mã nguồn đóng.

Quy ước (schema, migration down, test cô lập dữ liệu theo user): [development-setup.md](./docs/development-setup.md).

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [self-host.md](./docs/self-host.md) | Tự host bằng Docker |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | Báo lỗi, gửi pull request, báo lỗ hổng bảo mật (tiếng Anh) |
| [deployment-guide.md](./docs/deployment-guide.md) | Production: VPS, Modal, backup, kill-switch |
| [development-setup.md](./docs/development-setup.md) | Cài đặt dev, monorepo, quy ước, test |
| [job-queue-worker.md](./docs/job-queue-worker.md) | Hàng đợi job, giao thức worker, chuỗi lô dịch |
| [editor.md](./docs/editor.md) | Màn chương + editor |
| [export-and-batch-edit.md](./docs/export-and-batch-edit.md) | Xuất, tìm & thay, glossary |
| [typeset-layout-contract.md](./docs/typeset-layout-contract.md) | Hợp đồng layout chữ Konva ↔ render.py |
| [design-guidelines.md](./docs/design-guidelines.md) | Nguyên tắc UI |
| [project-roadmap.md](./docs/project-roadmap.md) | Việc còn lại, giới hạn đã biết |

## Giấy phép

[GNU AGPL-3.0](./LICENSE) (`AGPL-3.0-only`). Bạn được dùng, sửa và tự host dự án này. Nếu chạy một bản đã sửa thành
dịch vụ qua mạng cho người khác dùng, bạn phải cung cấp mã nguồn bản đó cho những người dùng ấy.

Một phần worker chuyển thể từ [manga-image-translator](https://github.com/zyddnys/manga-image-translator) và
[comic-text-detector](https://github.com/dmMaze/comic-text-detector) (GPL-3.0); mỗi file chép lại đều ghi nguồn ở
đầu file. Các font đóng gói trong `worker/fonts` giữ license riêng của chúng.
