/**
 * Nút thay cho cụm Chạy (run-options.ts) khi chương chưa chạy được: Tải ảnh (chưa có ảnh / ảnh tải lỗi), Huỷ (đang cắt
 * trang / đang chạy), Cắt lại trang (lỗi lúc cắt trang). `null` = cụm Chạy lo. Nút Xuất là nút riêng (`exportState`).
 * Tiến độ nằm ở chip trạng thái (status.ts chapterChip). Thuần: không gọi API.
 */
import { t } from "../../i18n/t.ts";
import type { ChapterStatus } from "../series/api.ts";
import type { UploadView } from "./next-action.ts";

/** `commit` = Cắt lại trang (commit lại chương lỗi cắt trang). */
export type ChapterCommand = "upload" | "commit" | "cancel" | "export";

export type PrimaryAction = {
  command: Exclude<ChapterCommand, "export">;
  label: string;
  disabled: boolean;
  title?: string;
};

const uploadAction = (): PrimaryAction => ({
  command: "upload",
  label: t("chapter.primaryAction.upload"),
  disabled: false,
});

export function primaryAction(input: {
  status: ChapterStatus;
  /** Số ảnh nguồn sẽ đem cắt trang (đã khai báo, không bị bỏ qua). */
  sourceFiles: number;
  /** Số ảnh nguồn bị bỏ qua (xoá tay / credit tự bỏ). */
  skippedFiles: number;
  /** Ảnh không bị bỏ qua mà chưa lên storage (tải lỗi / tab cũ đóng giữa chừng). Xoá hết chúng → dịch được. */
  pendingFiles: number;
  upload: UploadView | null;
  pages: number;
}): PrimaryAction | null {
  const { status, upload } = input;
  if (status === "draft") {
    if (upload?.phase === "uploading") return null;
    if ((upload?.phase === "failed" || upload?.phase === "incomplete") && input.pendingFiles > 0) {
      return uploadAction();
    }
    // Bỏ hết ảnh: cụm Chạy hiện "Dịch chương" bị tắt kèm lý do (khôi phục ảnh ở rail), không phải tải mới.
    if (input.sourceFiles === 0 && input.skippedFiles === 0) return uploadAction();
    return null;
  }
  if (status === "ingesting" || status === "processing") {
    return {
      command: "cancel",
      label: t("common.cancel"),
      disabled: false,
      title: t(
        status === "ingesting" ? "chapter.primaryAction.cancelSlicing" : "chapter.primaryAction.cancelProcessing",
      ),
    };
  }
  // Lỗi lúc cắt trang (chưa có page): "Chạy lại trang lỗi" không có gì để chạy — commit lại = cắt lại từ ảnh đã tải
  // rồi dịch tiếp (API chỉ cho commit lại chương cắt trang lỗi).
  if (status === "partial_failed" && input.pages === 0) {
    const reslice = { command: "commit" as const, label: t("chapter.primaryAction.reslice") };
    if (input.sourceFiles > 0) return { ...reslice, disabled: false, title: t("chapter.primaryAction.resliceTitle") };
    if (input.skippedFiles > 0) return { ...reslice, disabled: true, title: t("chapter.primaryAction.allSkipped") };
    return uploadAction();
  }
  return null;
}

/**
 * Nút Xuất riêng: chương có trang và đã qua lượt dịch. `primary` (màu nhấn) khi chương xong — nút Chạy lùi về nút phụ
 * để khỏi lỡ tay dịch lại cả chương; `secondary` khi còn trang lỗi (Chạy lại trang lỗi vẫn là việc chính).
 */
export function exportState(status: ChapterStatus | undefined, pages: number): "primary" | "secondary" | null {
  if (pages === 0) return null;
  if (status === "review" || status === "done") return "primary";
  return status === "partial_failed" ? "secondary" : null;
}
