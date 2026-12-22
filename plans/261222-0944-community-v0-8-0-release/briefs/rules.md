# Quy tắc chung cho mọi pane

Bạn là sub-session do phiên điều phối giao việc. Phiên điều phối giữ quyền merge, tag, phát hành và hỏi user. Không hỏi
user; gặp điểm dừng thì ghi vào báo cáo và kết thúc với `Status: BLOCKED`.

## Ngôn ngữ và commit

- Trả lời, báo cáo bằng tiếng Việt có dấu đầy đủ. Code, comment code, tên test bằng tiếng Anh như code hiện có (comment
  tiếng Việt cũng được nếu file đang dùng tiếng Việt).
- Commit theo conventional commits, không nhắc AI, không ghi mã plan / phase / issue finding trong code, tên test hay
  commit message. Không commit `.env`, key, token.
- Chữ giao diện mới phải có cả `vi` và `en` (`apps/web/src/i18n/messages/`). Không làm tính năng chỉ mở bằng chuột phải.

## Không gian làm việc

- Chỉ sửa trong worktree của bạn (đường dẫn trong brief). Không sửa checkout chính
  `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate`, không push lên `main`, không force-push.
- Worktree mới cần `pnpm install --frozen-lockfile` (store pnpm dùng chung nên nhanh). Cần `.env` thì tạo symlink tới
  `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate/.env` (file đã nằm trong `.gitignore`).
- Không in giá trị bí mật ra terminal hay báo cáo (key, token, mật khẩu). Đọc từ `.env` qua lệnh không in ra.

## Máy chung, nhẹ CPU

- Lệnh nặng (e2e Playwright, `pnpm test` toàn bộ, build, docker, pytest toàn bộ) chạy qua khoá chung, tuần tự:
  `lockf /private/tmp/claude-501/s/187672730855/scratchpad/atoz/heavy.lock nice -n 10 <lệnh>`.
  Test e2e dùng cổng cố định và thư mục file chung giữa các worktree, nên **bắt buộc** chạy qua khoá.
- Chạy test hẹp trước (một spec, một file), rộng dần khi đụng hành vi dùng chung.
- DB dev: `pnpm infra:up` nếu Postgres chưa chạy (container của project này). Không xoá DB, thư mục `mtl-disk-*`,
  container hay process không do bạn tạo. Dừng mọi process nền bạn đã mở trước khi kết thúc.

## Chất lượng

- Bug: chứng minh nguyên nhân trước khi sửa. Sửa test chỉ khi hành vi mới của app là đúng; không nới test để cho xanh.
- Trước khi báo xong: typecheck web + API (`pnpm typecheck`), `pnpm lint` (biome), unit test phần đụng tới, e2e liên
  quan. Ghi lệnh và kết quả thật (số pass / fail) vào báo cáo.
- Không gọi LLM thật, không tốn tiền, trừ khi brief cho phép rõ.
- Gặp lỗi lạ khó, thử 2 hướng mà không ra: gọi agent `kongming` xin ý kiến trước khi dừng.

## Kết thúc

1. Commit trên nhánh của bạn, `git push -u origin <nhánh>`, mở PR vào `main` bằng `gh pr create` (tiêu đề conventional,
   body tiếng Việt: thay đổi gì, vì sao, đã kiểm gì, `Closes #N` nếu brief nói vậy). Gắn label `in review` cho PR.
   Không merge.
2. Ghi báo cáo vào `/Users/jhin1m/Desktop/ducanh-project/manga-web-translate/plans/261222-0944-community-v0-8-0-release/reports/<tên-pane>-report.md`
   (đường dẫn tuyệt đối vào checkout chính, chỉ file báo cáo này). Ngắn, câu đầy đủ: kết quả, nguyên nhân, đã sửa gì,
   bằng chứng, việc còn lại.
3. Dòng cuối câu trả lời:

```text
Status: DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
Summary: một hai câu
Concerns/Blockers: tuỳ chọn
```
