# Brief: docs-community

Đọc trước: `briefs/rules.md` cùng thư mục, `README.md`, `README.vi.md`, `docs/self-host.md`, `docs/project-roadmap.md`,
`docs/releases/v0.7.0.md`, `docs/development-setup.md`, `.github/workflows/release.yml` (cách lấy ghi chú phát hành).

- Worktree: `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate-wt/docs-community`, nhánh `docs/community-v0-8-0`
  (đã tạo từ `main` = `c85661f`).
- Được sửa: `docs/**`, `README.md`, `README.vi.md`, tạo `CONTRIBUTING.md` ở gốc repo. Không sửa code.
- Không cần chạy e2e. Chỉ docs nên không cần typecheck; chạy `pnpm lint` nếu biome có kiểm file bạn sửa.

## Bối cảnh

User chốt ưu tiên bản cộng đồng (tự host, BYOK, AGPL-3.0-only). Repo gần như chưa ai biết: chưa có mô tả, README không
có ảnh, tài liệu chỉ có tiếng Việt. Bản kế tiếp là v0.8.0. Pane khác đang sửa #7 (test e2e) và #9 (menu ⋯ trên tablet
cảm ứng); một pane sau sẽ chụp ảnh thật cho README, nên **bạn không thêm chỗ trống chờ ảnh**.

## Việc

1. **`docs/self-host.en.md`**: bản tiếng Anh đầy đủ của `docs/self-host.md`, cùng cấu trúc, lệnh giữ nguyên, có lệnh
   PowerShell (`curl.exe`, mỗi lệnh một dòng). Đầu mỗi file có dòng chuyển ngôn ngữ như README
   (`**English** · [Tiếng Việt](./self-host.md)` và ngược lại). Giữ nguyên `docs/self-host.md` và anchor của nó: lỗi
   trong app, `docker-compose.yml` và ghi chú các bản cũ đang trỏ tới file và anchor tiếng Việt.
2. **`README.md`**: mọi link tới hướng dẫn tự host trỏ sang `docs/self-host.en.md` (anchor tiếng Anh tương ứng). Bảng
   Documentation ghi rõ tài liệu nào có tiếng Anh. Thêm link tới `CONTRIBUTING.md`. `README.vi.md` giữ link tiếng Việt,
   chỉ thêm link `CONTRIBUTING.md`. Giữ câu Windows "not officially tested yet" (sẽ sửa sau khi user thử trên Windows).
3. **`CONTRIBUTING.md`** (tiếng Anh, ngắn, ≤ 120 dòng): báo lỗi thế nào (phiên bản ở dòng cuối menu avatar, hệ điều
   hành, phiên bản Docker Desktop, `docker compose logs`), chạy dev và các lệnh kiểm trước khi gửi PR (lấy từ README và
   `docs/development-setup.md`, đừng chép dài, link tới đó), quy ước (conventional commits, chữ giao diện mới có cả `vi`
   và `en`, test kèm thay đổi hành vi, không commit secret), đóng góp được cấp phép AGPL-3.0-only như repo (không CLA),
   lỗ hổng bảo mật thì báo riêng qua GitHub "Report a vulnerability" ở tab Security, không mở issue công khai.
4. **`docs/project-roadmap.md`** (tiếng Việt, ≤ 130 dòng): khớp thực tế. 0.4.0, 0.5.0, 0.6.0, 0.7.0 đã phát hành
   (`gh release list`); bỏ các mục "chưa tag" đã xong. Thêm phần "Hướng hiện tại": ưu tiên bản cộng đồng; 0.8.0 đang phát
   hành; việc kế tiếp chưa chốt: mở app từ điện thoại cùng Wi-Fi có mật khẩu, panel phải kiểu Koharu (làm sau khi có góp ý
   người dùng thật). Bản dịch vụ nhiều người dùng (đăng nhập, hạn mức chi phí): tạm dừng, chờ đo GPU thật, xem #3. Không
   nhắc repo private. Giữ các mục cần đo bằng dữ liệu thật và giới hạn đã biết còn đúng.
5. **`docs/releases/v0.8.0.md`**: tiếng Anh trước, tiếng Việt sau (cùng nội dung), đúng định dạng mà `release.yml` đọc.
   Nội dung lấy từ `git log --oneline v0.7.0..main` và `git diff --stat v0.7.0..main` (bỏ qua `plans/`):
   - Mới: cụm Chạy (phạm vi, bước, model, ngôn ngữ), bố cục điện thoại và tablet, cử chỉ cảm ứng, đổi giấy phép sang
     AGPL-3.0-only. Kiểm từng mục trong code trước khi viết; mô tả theo cái người dùng thấy, không theo tên commit.
   - Sửa: chạm lại ⋯ trên tablet cảm ứng không còn trúng "Dịch lại trang" (#9). Điều phối sẽ chỉnh câu này sau khi PR #9
     merge nếu khác.
   - Cách cập nhật: như v0.7.0 (PowerShell và bash). Xác minh và ghi rõ: không migration mới, không biến môi trường mới,
     worker vẫn pipeline 0.14.0, `docker-compose.yml` không đổi.
   - Giới hạn đã biết: app chỉ mở được trên chính máy cài (không đăng nhập, chỉ nghe localhost), nên bố cục điện thoại và
     tablet chỉ thấy khi cửa sổ trình duyệt hẹp hoặc trên laptop màn cảm ứng; kiểm trong code điều này có đúng không
     (breakpoint theo bề rộng hay theo `pointer`) và viết theo kết quả kiểm. Ghi #10 nếu còn mở.
   - Phần dành cho người phát hành (đăng ký tối đa, chi phí Modal) không có ích cho người tự host: nhắc một dòng hoặc bỏ.
6. **Đề xuất mô tả và topic cho repo** (không tự chạy `gh repo edit`): một câu mô tả tiếng Anh ≤ 120 ký tự và 8–12 topic,
   ghi trong báo cáo.

## Done

- Các file trên đã viết, link tương đối kiểm được (chạy một script nhỏ hoặc `grep` đối chiếu file và anchor tồn tại).
- PR vào `main` (body ghi `Part of #11`), label
  `in review`. Báo cáo: `reports/docs-community-report.md`, gồm đề xuất mô tả và topic.
