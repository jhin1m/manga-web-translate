/** Kiểu + gọi API của chương (khớp apps/api/src/routes/{chapters,pages,progress}.ts). */
import type { PageState, SourceSkipReason, SourceTrim } from "@mtl/shared";
import type { MessageKey } from "../../i18n/t.ts";
import { api } from "../../lib/api.ts";
import type { ChapterStatus, ChapterSummary } from "../series/api.ts";
import type { ProofreadEstimate, Suggestion } from "./proofread-model.ts";
import type { PageStatus } from "./status.ts";

export type JobView = {
  id: string;
  type: string;
  status: string;
  progress: number;
  stage: string | null;
  /** Số ảnh/trang/đoạn đã xong / tổng của bước `stage` (null = bước không đếm) — xem `stage-labels.ts`. */
  progress_done: number | null;
  progress_total: number | null;
  attempts: number;
  provider_retries: number;
  error_class: string | null;
  error: string | null;
  run_after: string;
  page_id: string | null;
  created_at: string;
  updated_at: string;
};

/** Khoá chương còn hạn (tab nào giữ không lộ ra — tab này biết mình giữ qua POST /lock). */
export type ChapterLock = { expires_at: string };

export type ChapterDetail = ChapterSummary & {
  ingest_rev: number;
  series: { id: string; title: string };
  lock: ChapterLock | null;
  source_files: {
    id: string;
    ord: number;
    bytes: number;
    mime: string;
    skip: SourceSkipReason | null;
    trim: SourceTrim | null;
  }[];
};

export type ProgressPage = {
  id: string;
  ord: number;
  status: PageStatus;
  width: number;
  height: number;
  clean_rev: number | null;
  cut_flag: boolean;
  /** Người dùng đã xoá (ẩn) trang — không dịch, không xuất, khôi phục được. */
  skipped: boolean;
  /** Trang còn chờ trong lượt dịch đang mở (cả lô đang chạy) — AI sắp ghi, chỉ xem. */
  translate_queued: boolean;
  /** Lô dự kiến của trang trong lượt dịch (1-based; null khi không chờ lượt). */
  run_batch: number | null;
  /** Đã xoá chữ + OCR xong — server chỉ nhận trang có cờ này vào lượt dịch. */
  ocr_ready: boolean;
  /** Đã tẩy chữ tay trên ảnh — `rescan` từ chối trang này (quét lại sẽ mất phần tẩy tay). */
  manual_cleanup: boolean;
  ai_update_available: boolean;
  version: number;
  job: JobView | null;
};

/**
 * Lượt dịch đang mở của chương: `target` = dừng sau xoá chữ + OCR hay dịch luôn; `remaining` = trang còn chờ (cả lô
 * đang chạy); `batch` = số lô dịch đã tạo; `batches` = `batch` + số lô dự kiến còn lại.
 */
export type ChapterRun = {
  target: "prepared" | "translated";
  total: number;
  remaining: number;
  batch: number;
  batches: number;
};

/** Chương bận nhưng chưa job nào chạy (đang xếp hàng); `running_chapters` = số chương khác đang chạy. */
export type ChapterQueue = { state: "waiting" | "no_worker"; running_chapters: number };

export type Progress = {
  chapter: {
    id: string;
    status: ChapterStatus;
    ingest_rev: number;
    run: ChapterRun | null;
    /** Thiếu khi server cũ chưa gửi. */
    queue?: ChapterQueue | null;
  };
  counts: Partial<Record<PageStatus, number>>;
  pages: ProgressPage[];
  jobs: JobView[];
};

export type PageImage = {
  id: string;
  ord: number;
  width: number;
  height: number;
  clean_rev: number | null;
  image: { kind: "clean" | "original"; url: string };
  /** Ảnh gốc + ảnh sạch (null khi chưa xoá chữ) cho canvas màn chương. */
  images: { original: string; clean: string | null };
};

/** State của 1 page trong `GET /chapters/:id/states` (không kèm ai_state). */
export type PageStateRow = {
  page_id: string;
  ord: number;
  version: number;
  state: PageState | null;
  state_origin: "ai" | "user";
  ai_rev: number;
  ai_update_available: boolean;
};

export const chapterKeys = {
  detail: (ch: string) => ["chapter", ch] as const,
  progress: (ch: string) => ["chapter", ch, "progress"] as const,
  pages: (ch: string, sig: string) => ["chapter", ch, "pages", sig] as const,
  states: (ch: string) => ["chapter", ch, "states"] as const,
  sourceFiles: (ch: string) => ["chapter", ch, "source-files"] as const,
};

const base = (ch: string, path = "") => `/api/chapters/${ch}${path}`;

export const fetchChapter = (ch: string) => api<ChapterDetail>(base(ch));
export const fetchProgress = (ch: string) => api<Progress>(base(ch, "/progress"));
export const fetchPages = (ch: string) => api<{ expires_at: string; pages: PageImage[] }>(base(ch, "/pages"));
export type SourceFileImage = {
  id: string;
  ord: number;
  skip: SourceSkipReason | null;
  trim: SourceTrim | null;
  width: number | null;
  url: string;
};
export const fetchSourceFiles = (ch: string) =>
  api<{ expires_at: string; files: SourceFileImage[] }>(base(ch, "/source-files"));
/** Xoá (ẩn) / khôi phục 1 trang đã cắt (cần giữ khoá; 409 khi chương đang chạy hoặc là trang cuối còn hiện). */
export const setPageSkip = (pageId: string, skipped: boolean) =>
  api<{ id: string; skipped: boolean }>(`/api/pages/${pageId}`, { method: "PATCH", body: { skipped } });
/** Bỏ qua / dùng lại 1 ảnh gốc trước khi cắt trang (chương chưa có page; 409 khi đã có page). */
export const setSourceSkip = (ch: string, fileId: string, skip: "user" | null) =>
  api<ChapterDetail["source_files"][number]>(base(ch, `/source-files/${fileId}`), {
    method: "PATCH",
    body: { skip },
  });
/**
 * Cắt mép trên/dưới 1 ảnh gốc trước khi cắt trang (px ảnh thật); `trim: null` = bỏ cắt. `height` = chiều cao đo ở
 * trình duyệt, server chỉ dùng khi ảnh chưa có chiều cao. 400 `trim_too_large` khi phần còn lại < MIN_TRIM_KEEP_PX.
 */
export const setSourceTrim = (
  ch: string,
  fileId: string,
  trim: Pick<SourceTrim, "top" | "bottom"> | null,
  height?: number,
) =>
  api<ChapterDetail["source_files"][number]>(base(ch, `/source-files/${fileId}`), {
    method: "PATCH",
    body: { trim, height },
  });
/** Đổi thứ tự ảnh gốc trước khi cắt trang: `ids` = cả bộ ảnh theo thứ tự mới (400 `source_set_mismatch` khi lệch bộ). */
export const setSourceOrder = (ch: string, ids: string[]) =>
  api<{ source_files: ChapterDetail["source_files"] }>(base(ch, "/source-files/order"), {
    method: "PUT",
    body: { ids },
  });
export const fetchChapterStates = (ch: string) => api<{ pages: PageStateRow[] }>(base(ch, "/states"));

export type Rejected = { id: string; ord: number; reason: "missing" | "too_large" | "type_mismatch" };
/** Đổi số / tên chương / chuyển series (409 `chapter_number_taken` khi series đích đã có số đó). */
export const patchChapter = (ch: string, body: { number?: string; series_id?: string; title?: string }) =>
  api<ChapterSummary>(base(ch), { method: "PATCH", body });
/**
 * Cắt trang → xoá chữ + OCR, rồi `target: "translated"` dịch tiếp theo chuỗi lô; `"prepared"` dừng ở "Chờ dịch" để
 * soát trước.
 */
export const commitChapter = (ch: string, target: "prepared" | "translated") =>
  api<{ job: JobView; accepted: number; rejected: Rejected[] }>(base(ch, "/commit"), {
    method: "POST",
    body: { target },
  });
/**
 * "Dịch chương" khi chương đang chờ dịch → lượt dịch + chèn chữ các page đã OCR. `job` = lô đầu (null khi lượt dừng
 * ngay, VD hết hạn mức).
 */
export const translatePrepared = (ch: string) =>
  api<{ job: JobView | null }>(base(ch, "/translate-prepared"), { method: "POST" });
export const retryFailed = (ch: string) => api<{ jobs: JobView[] }>(base(ch, "/retry-failed"), { method: "POST" });
/** Dịch (lại) cả chương hoặc tập trang chọn; lượt khác đang chạy → 409 `translate_running`. */
export const retranslate = (ch: string, pageIds?: string[]) =>
  api<{ job: JobView | null }>(base(ch, "/translate"), {
    method: "POST",
    body: pageIds ? { page_ids: pageIds } : {},
  });
/**
 * Quét lại trang: xoá chữ + OCR lại từ ảnh gốc rồi dịch tiếp (dịch lại chỉ dịch trên OCR cũ). 409
 * `page_has_manual_cleanup` khi trang đã tẩy chữ tay trên ảnh.
 */
export const rescanPages = (ch: string, pageIds: string[]) =>
  api<{ jobs: JobView[] }>(base(ch, "/rescan"), { method: "POST", body: { page_ids: pageIds } });
export type ProofreadView = { job: JobView | null; suggestions: Suggestion[] };
export const proofreadKey = (ch: string) => ["chapter", ch, "proofread"] as const;
export const fetchProofread = (ch: string) => api<ProofreadView>(base(ch, "/proofread"));
export const fetchProofreadEstimate = (ch: string) => api<ProofreadEstimate>(base(ch, "/proofread/estimate"));
export const runProofread = (ch: string) =>
  api<{ job: JobView; created: boolean }>(base(ch, "/proofread"), { method: "POST" });
export const dismissSuggestion = (id: string, dismissed = true) =>
  api<{ id: string; dismissed: boolean }>(`/api/proofread-suggestions/${id}`, {
    method: "PATCH",
    body: { dismissed },
  });

export const cancelChapter = (ch: string) => api<{ cancelled: number }>(base(ch, "/cancel"), { method: "POST" });
export const lockChapter = (ch: string) => api<{ expires_at: string }>(base(ch, "/lock"), { method: "POST" });
export const unlockChapter = (ch: string) => api<void>(base(ch, "/lock"), { method: "DELETE" });

export const REJECT_REASON: Record<Rejected["reason"], MessageKey> = {
  missing: "chapter.api.rejectReason.missing",
  too_large: "chapter.api.rejectReason.too_large",
  type_mismatch: "chapter.api.rejectReason.type_mismatch",
};

// ---- Export ----
export type ExportFormat = "png_zip" | "cbz";
export type ExportLayout = "original_slices" | "pages";
export type ExportStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled" | "paused_budget";
export type ExportView = {
  id: string;
  status: ExportStatus;
  progress: number;
  stage: string | null;
  /** Nhóm lỗi (như `JobView.error_class`) — câu chính cho người dùng; `error` là chi tiết kỹ thuật (tiếng Anh). */
  error_class: string | null;
  error: string | null;
  format: ExportFormat;
  layout: ExportLayout;
  quality: number;
  include_untranslated: boolean;
  bytes: number | null;
  created_at: string;
  expires_at: string | null;
  download_url: string | null;
};
export type ExportRequest = {
  format: ExportFormat;
  layout: ExportLayout;
  quality?: number;
  include_untranslated?: boolean;
};

export const exportKeys = {
  list: (ch: string) => ["chapter", ch, "exports"] as const,
};
export const createExport = (ch: string, body: ExportRequest) =>
  api<{ job: ExportView; created: boolean }>(base(ch, "/export"), { method: "POST", body });
export const fetchExports = (ch: string) => api<{ exports: ExportView[] }>(base(ch, "/exports"));
export const cancelJob = (jobId: string) => api<unknown>(`/api/jobs/${jobId}/cancel`, { method: "POST" });

// ---- Find/replace + áp lại glossary (cùng dạng preview/apply/undo) ----
export type MatchTarget = "box" | "region";
export type FindMatch = {
  page_id: string;
  ord: number;
  target: MatchTarget;
  id: string;
  before: string;
  after: string;
  count: number;
  /** Chỉ có ở áp glossary: chỉ số rule trong request. */
  rule?: number;
};
export type PreviewResult = {
  matches: FindMatch[];
  total: number;
  truncated: boolean;
  versions: Record<string, number>;
};
/** `versions` = version mới của từng page đã ghi (server cũ không có → không nối được với lịch sử undo). */
export type ApplyResult = { batch_id: string; pages: number; replaced: number; versions?: Record<string, number> };

export type FindReplaceInput = { find: string; replace: string; case_sensitive: boolean };
export type GlossaryRule = { source_term: string; from: string };

export const previewFindReplace = (ch: string, body: FindReplaceInput) =>
  api<PreviewResult>(base(ch, "/find-replace/preview"), { method: "POST", body });
export const applyFindReplace = (ch: string, body: FindReplaceInput, versions: Record<string, number>) =>
  api<ApplyResult>(base(ch, "/find-replace/apply"), { method: "POST", body: { ...body, versions } });
/** `conflicts: "skip"` = trang đã sửa tiếp thì bỏ qua (trả id trong `skipped`) thay vì 409 `undo_conflict`. */
export const undoBatch = (ch: string, batchId: string, conflicts: "fail" | "skip" = "fail") =>
  api<{ pages: number; skipped: string[] }>(base(ch, "/find-replace/undo"), {
    method: "POST",
    body: { batch_id: batchId, conflicts },
  });
export const previewGlossaryApply = (ch: string, rules: GlossaryRule[]) =>
  api<PreviewResult>(base(ch, "/glossary-apply/preview"), { method: "POST", body: { rules } });
export const applyGlossaryRules = (ch: string, rules: GlossaryRule[], versions: Record<string, number>) =>
  api<ApplyResult>(base(ch, "/glossary-apply/apply"), { method: "POST", body: { rules, versions } });
