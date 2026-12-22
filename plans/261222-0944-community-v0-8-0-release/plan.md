---
status: completed
created: 2026-12-22
---

# Bản cộng đồng: phát hành v0.8.0 và làm repo dễ tiếp cận

User chốt 22/12/2026: ưu tiên bản cộng đồng (repo public, tự host). Bản kinh doanh tạm dừng, #3 vẫn mở chờ lượt GPU L4.

## Kết quả mong muốn

1. **v0.8.0 phát hành** cho người tự host: gồm cụm Chạy mới và giao diện cảm ứng đã có trên `main`, cộng bản sửa #7 và #9.
2. **Repo dễ tiếp cận** với người ngoài: README có ảnh và GIF, hướng dẫn tự host tiếng Anh, mô tả và topic cho repo,
   hướng dẫn đóng góp.

## Done means

| # | Mục | Kiểm bằng |
|---|---|---|
| 1 | #7 đóng: `block-panel:317`, `click-budget:43`, `full-flow:16` xanh; `upload-chapter:22`, `:174` xanh khi chạy chung cả bộ | trọn bộ e2e desktop + mobile xanh trên `main` |
| 2 | #9 đóng: bố cục tablet trên máy cảm ứng (932×430, 844×390), chạm lại ⋯ không gửi request ghi, menu không che nút mở | e2e đỏ trên code cũ, xanh trên code mới |
| 3 | `docs/project-roadmap.md` khớp thực tế (0.4.0 tới 0.7.0 đã phát hành, nội dung 0.8.0, hướng ưu tiên) | đọc lại, đối chiếu tag và release |
| 4 | `docs/releases/v0.8.0.md` (English + Tiếng Việt), không migration, không biến môi trường mới, pipeline 0.14.0 | `git diff v0.7.0..` |
| 5 | `docs/self-host.en.md` (bản tiếng Anh đầy đủ), README tiếng Anh trỏ tới nó | link kiểm được |
| 6 | `CONTRIBUTING.md`; repo có mô tả và topic | `gh repo view` |
| 7 | Tag `v0.8.0-rc.N`, CI build image xanh, selfhost smoke + update smoke từ v0.7.0 xanh | log smoke |
| 8 | Ảnh chụp và GIF thật (chương mẫu giấy phép mở, dịch bằng LLM thật trên image rc) trong README và README.vi | xem README trên GitHub |
| 9 | User thử rc trên Windows; tag `v0.8.0` cùng commit rc; GitHub Release có ghi chú | `gh release view v0.8.0` |
| 10 | Review độc lập sạch cho từng PR code; label issue đúng; không để lại worktree, process, container | `git worktree list`, `docker ps` |

## Ngoài phạm vi

Mở app từ điện thoại qua LAN có mật khẩu (bước 3, chưa chốt); panel phải kiểu Koharu; #10; lượt GPU Modal; mọi việc của
repo private.

## Quyết định thay user (ghi lý do)

- Hướng dẫn tiếng Anh là file mới `docs/self-host.en.md`, giữ nguyên `docs/self-host.md` tiếng Việt: lỗi trong app,
  `docker-compose.yml` và ghi chú các bản cũ đang trỏ tới `docs/self-host.md` và anchor tiếng Việt (`#cập-nhật`).
- Ghi chú phát hành v0.8.0 viết hai thứ tiếng (English trước): README chính đã là tiếng Anh, app có hai ngôn ngữ.
- Ảnh README dùng chương Pepper&Carrot (David Revoy, CC BY 4.0) bản tiếng Hàn hoặc tiếng Nhật, có ghi công: ảnh manga
  thương mại không được đăng công khai. Dịch bằng Gemini vì key Anthropic đang 401; chi phí vài trang dưới $0.05.
- Ảnh chụp từ image rc chạy worker thật, nên vừa có ảnh vừa là lượt thử dịch thật trên đúng bản sắp phát hành.

## Các mảng việc

| Mảng | Pane / nhánh | Phụ thuộc |
|---|---|---|
| A. Sửa #7 | `fix-e2e` / `fix/desktop-e2e-red` | không |
| B. Sửa #9 | `fix-tablet` / `fix/tablet-touch-menu` | không |
| C. Docs: self-host EN, CONTRIBUTING, roadmap, ghi chú v0.8.0 | `docs-community` / `docs/community-v0-8-0` | không |
| D. rc + smoke + ảnh README | `release-rc` | A, B, C đã merge |
| E. Windows thử rc, tag chính thức, Release | điều phối + user | D |

Brief từng mảng: `briefs/`. Báo cáo: `reports/`.

## Kết quả (22/12/2026)

Phát hành [v0.8.0](https://github.com/jhin1m/manga-web-translate/releases/tag/v0.8.0) trên `e929a27` (cùng commit
`v0.8.0-rc.2`), `latest` trỏ 0.8.0. Issue #11 đóng.

| # | Bằng chứng |
|---|---|
| 1 | PR #15, #7 đóng. `main` sau gộp: typecheck sạch, biome 545 file, unit web 658, e2e 161 pass / 0 fail |
| 2 | PR #13, #9 đóng. Thêm: laptop màn cảm ứng (`any-pointer: coarse`), menu không che nút với chuột, ảnh gốc không xoá nhầm |
| 3–6 | PR #12: `self-host.en.md`, `CONTRIBUTING.md` (điều khoản cấp thêm quyền, user chọn), mẫu PR, roadmap, ghi chú v0.8.0; mô tả, 12 topic, báo lỗ hổng riêng |
| 7 | rc.1 và rc.2: selfhost smoke (49s) và update smoke 0.7.0 → rc (61s) xanh. rc.2 thêm PR #21 (chữ bị cắt ở cụm Chạy) |
| 8 | PR #17: 8 ảnh + GIF, Pepper&Carrot tập 6 (CC BY 4.0), Gemini $0.043 |
| 9 | User thử rc.2 trên Windows: OK. Ghi chú Release cập nhật từ `main` sau khi workflow tạo |
| 10 | Review độc lập cho #12, #13 (2 vòng), #15, #17, #21. Đã gỡ worktree, nhánh, pane, image, stack smoke; dừng Postgres dev |

Việc làm sau (`ai-handle`): #14 dev:all trên Linux, #16 CI typeset-parity treo, #18 chữ bịa ở tượng thanh, #19 mất câu
không báo, #20 màu chữ sai. Chưa thử: nút Cập nhật ngay trên Windows thật, máy cảm ứng thật.
