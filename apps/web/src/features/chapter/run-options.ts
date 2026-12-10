/**
 * Cụm Chạy trên thanh trên (kiểu Koharu): Phạm vi (cả chương / trang đang mở / các trang đang chọn) × Bước (Chạy tiếp /
 * Dịch lại / Quét lại từ đầu) → một lệnh API cụ thể + nhãn nút Chạy.
 *
 * Mỗi trang có 4 bước: Phát hiện chữ, Đọc chữ, Xoá chữ chạy chung một job `page.prepare` (chung một trạng thái), rồi Dịch.
 * "Chạy tiếp" chỉ chạy bước chưa xong hoặc lỗi; muốn làm lại bước đã xong thì chọn Dịch lại / Quét lại từ đầu.
 * Thuần: nhận trạng thái chương + trang, không gọi API.
 */
import { t, tp } from "../../i18n/t.ts";
import type { ChapterStatus } from "../series/api.ts";
import type { ProgressPage } from "./api.ts";
import type { UploadView } from "./next-action.ts";
import { isPageBusy } from "./page-status.ts";

export type StageState = { done: number; failed: number; running: number; total: number };
export type RunMode = "continue" | "retranslate" | "rescan";
export type RunScope = "chapter" | "page" | "selected";
/** `translate` = false: chương nháp dừng sau xoá chữ + OCR (soát trước khi dịch). Chỉ chương nháp bỏ được. */
export type RunChoice = { mode: RunMode; scope: RunScope; translate: boolean };
export type RunRequest =
  | { kind: "commit"; target: "translated" | "prepared" }
  | { kind: "translate-prepared" }
  | { kind: "retranslate"; pageIds?: string[] }
  | { kind: "rescan"; pageIds: string[] }
  | { kind: "retry" };

type RunPage = Pick<
  ProgressPage,
  "id" | "ord" | "status" | "skipped" | "ocr_ready" | "manual_cleanup" | "translate_queued" | "job"
>;

export type RunInput = {
  status: ChapterStatus;
  pages: RunPage[];
  /** Trang đang mở trong editor. */
  activeId: string | null;
  /** Các trang đang chọn ở cột trang (đã lọc trang chọn được). */
  selectedIds: string[];
  /** Chương nháp: số ảnh nguồn sẽ đem cắt trang (không bị bỏ qua). */
  sourceFiles: number;
  upload: UploadView | null;
};

export type RunOption<V> = { value: V; label: string; desc: string; off?: string };

export type RunOptions = {
  /** Chương chưa cắt trang: chỉ có Cả chương + Chạy tiếp; bỏ tick Dịch = chỉ xoá chữ + OCR. */
  draft: boolean;
  scopes: RunOption<RunScope>[];
  defaults: RunChoice;
  /** Cả cụm tạm tắt (đang tải ảnh / đã bỏ hết ảnh). */
  off?: string;
};

export type RunPlan = { label: string; title?: string } & ({ request: RunRequest } | { off: string });

const prepareFailed = (p: RunPage) => p.status === "failed" && !p.ocr_ready;
const inPrepare = (p: RunPage) => p.status === "pending" || p.status === "preparing";

/**
 * Chạy được trên thanh trên khi chương không bận và đã có trang (hoặc là nháp có ảnh). Bận (cắt trang / đang chạy) và
 * chương lỗi cắt trang do `primaryAction` lo (Huỷ / Cắt lại trang / Tải ảnh) → null.
 */
export function runOptions(input: RunInput): RunOptions | null {
  const { status } = input;
  if (status === "ingesting" || status === "processing") return null;
  const draft = status === "draft";
  if (!draft && !input.pages.some((p) => !p.skipped)) return null;
  const off = draft
    ? input.upload?.phase === "uploading"
      ? t("chapter.primaryAction.waitUpload", { done: input.upload.done, total: input.upload.total })
      : input.sourceFiles === 0
        ? t("chapter.primaryAction.allSkipped")
        : undefined
    : undefined;
  const active = input.pages.find((p) => p.id === input.activeId && !p.skipped);
  const selected = scopePages("selected", input).length;
  const draftOff = draft ? t("chapter.runControl.off.draftChapterOnly") : undefined;
  const scopes: RunOption<RunScope>[] = [
    { value: "chapter", label: t("chapter.runControl.scope.chapter"), desc: t("chapter.runControl.scope.chapterDesc") },
    {
      value: "page",
      label: active
        ? t("chapter.runControl.scope.page", { page: active.ord + 1 })
        : t("chapter.runControl.scope.pageNone"),
      desc: t("chapter.runControl.scope.pageDesc"),
      off: draftOff ?? (active ? undefined : t("chapter.runControl.off.noActivePage")),
    },
    {
      value: "selected",
      label: selected ? tp("chapter.runControl.scope.selected", selected) : t("chapter.runControl.scope.selectedNone"),
      desc: t("chapter.runControl.scope.selectedDesc"),
      off: draftOff ?? (selected ? undefined : t("chapter.runControl.off.noSelection")),
    },
  ];
  return {
    draft,
    scopes,
    defaults: { mode: "continue", scope: !draft && selected ? "selected" : "chapter", translate: true },
    off,
  };
}

/** Trang (không ẩn) trong phạm vi, theo thứ tự đọc. */
export function scopePages<P extends RunPage>(
  scope: RunScope,
  input: { pages: P[]; activeId: string | null; selectedIds: string[] },
): P[] {
  const visible = input.pages.filter((p) => !p.skipped).sort((a, b) => a.ord - b.ord);
  if (scope === "page") return visible.filter((p) => p.id === input.activeId);
  if (scope === "selected") {
    const ids = new Set(input.selectedIds);
    return visible.filter((p) => ids.has(p.id));
  }
  return visible;
}

/** Trạng thái 4 bước trong phạm vi: `prepare` = Phát hiện chữ + Đọc chữ + Xoá chữ (một job), `translate` = Dịch. */
export function stageStates(pages: RunPage[]): { prepare: StageState; translate: StageState } {
  const prepare: StageState = { done: 0, failed: 0, running: 0, total: pages.length };
  const translate: StageState = { done: 0, failed: 0, running: 0, total: pages.length };
  for (const p of pages) {
    if (p.ocr_ready) prepare.done++;
    else if (prepareFailed(p)) prepare.failed++;
    else if (inPrepare(p)) prepare.running++;
    if (p.status === "ready") translate.done++;
    else if (p.status === "failed" && p.ocr_ready) translate.failed++;
    else if (!inPrepare(p) && isPageBusy(p)) translate.running++;
  }
  return { prepare, translate };
}

/** Hai lựa chọn "Làm lại bước đã xong" trong phạm vi đang chọn (chương nháp không có). */
export function redoOptions(scope: RunScope, input: RunInput): RunOption<"retranslate" | "rescan">[] {
  if (input.status === "draft") return [];
  const ready = idlePages(scope, input).filter((p) => p.ocr_ready);
  const manual = ready.filter((p) => p.manual_cleanup).length;
  const noOcr = t("chapter.runControl.off.noOcr");
  return [
    {
      value: "retranslate",
      label: t("chapter.runControl.mode.retranslate"),
      desc: t("chapter.runControl.mode.retranslateDesc"),
      off: ready.length ? undefined : noOcr,
    },
    {
      value: "rescan",
      label: t("chapter.runControl.mode.rescan"),
      desc: manual
        ? `${t("chapter.runControl.mode.rescanDesc")} · ${tp("chapter.runControl.mode.rescanSkip", manual)}`
        : t("chapter.runControl.mode.rescanDesc"),
      off: !ready.length ? noOcr : manual === ready.length ? t("chapter.runControl.off.allManual") : undefined,
    },
  ];
}

/** Đưa phạm vi không còn hợp lệ (VD bỏ chọn hết trang) về Cả chương; chương nháp chỉ có Chạy tiếp + Cả chương. */
export function normalize(choice: RunChoice, options: RunOptions): RunChoice {
  if (options.draft) return { mode: "continue", scope: "chapter", translate: choice.translate };
  const scope = options.scopes.find((s) => s.value === choice.scope && !s.off) ? choice.scope : "chapter";
  return { mode: choice.mode, scope, translate: true };
}

/** Lệnh API + nhãn nút Chạy cho lựa chọn hiện tại; `off` = lý do tắt (tooltip). */
export function runPlan(choice: RunChoice, input: RunInput): RunPlan {
  if (input.status === "draft") {
    return {
      label: choice.translate ? t("chapter.primaryAction.translate") : t("chapter.runControl.label.prepareOnly"),
      title: t("chapter.primaryAction.draftTitle"),
      request: { kind: "commit", target: choice.translate ? "translated" : "prepared" },
    };
  }
  if (choice.mode === "retranslate" || choice.mode === "rescan") return redoPlan(choice, input);
  return continuePlan(choice.scope, input);
}

/** Trang trong phạm vi mà AI không đang / sắp ghi. */
function idlePages(scope: RunScope, input: RunInput): RunPage[] {
  return scopePages(scope, input).filter((p) => !isPageBusy(p));
}

function continuePlan(scope: RunScope, input: RunInput): RunPlan {
  const label = t("chapter.runControl.label.run");
  const list = scopePages(scope, input);
  const idle = list.filter((p) => !isPageBusy(p));
  if (scope === "chapter") {
    // Lỗi trước: `retry-failed` lo cả lỗi bước 1–3 (chạy lại prepare) lẫn lỗi lúc dịch; trang đã xong không đụng tới.
    const failed = idle.filter((p) => p.status === "failed").length;
    if (failed) {
      return {
        label: tp("chapter.runControl.label.retry", failed),
        title: tp("chapter.primaryAction.retryTitleCount", failed),
        request: { kind: "retry" },
      };
    }
    if (input.status === "prepared") {
      const n = idle.filter((p) => p.ocr_ready && p.status !== "ready").length;
      if (n) {
        return {
          label: tp("chapter.runControl.label.translatePrepared", n),
          title: t("chapter.primaryAction.preparedTitle"),
          request: { kind: "translate-prepared" },
        };
      }
    }
  } else if (idle.some(prepareFailed)) {
    // Không có API chạy lại bước 1–3 cho riêng từng trang.
    return { label, off: t("chapter.runControl.off.prepareFailedScope") };
  }
  const missing = idle.filter((p) => p.ocr_ready && p.status !== "ready");
  if (missing.length) {
    return {
      label: tp("chapter.runControl.label.translateMissing", missing.length),
      title: t("chapter.primaryAction.preparedTitle"),
      request: { kind: "retranslate", pageIds: missing.map((p) => p.id) },
    };
  }
  if (list.length && list.every((p) => p.status === "ready"))
    return { label, off: t("chapter.runControl.off.allDone") };
  if (list.some(isPageBusy)) return { label, off: t("chapter.runControl.off.running") };
  return { label, off: t("chapter.runControl.off.nothing") };
}

const wholeChapter = (scope: RunScope, input: RunInput, ready: RunPage[]) =>
  scope === "chapter" && ready.length === scopePages("chapter", input).length;

function redoPlan(choice: RunChoice, input: RunInput): RunPlan {
  const opt = redoOptions(choice.scope, input).find((o) => o.value === choice.mode);
  const ready = idlePages(choice.scope, input).filter((p) => p.ocr_ready);
  if (choice.mode === "retranslate") {
    const label =
      choice.scope === "chapter"
        ? t("chapter.runControl.label.retranslateChapter")
        : tp("chapter.runControl.label.retranslatePages", Math.max(ready.length, 1));
    if (opt?.off) return { label, off: opt.off };
    return {
      label,
      title: t("chapter.primaryAction.retranslateTitle"),
      // Cả chương mà mọi trang đều sẵn sàng: server tự lấy mọi trang (không cần gửi danh sách). Còn trang chưa OCR /
      // đang bận thì phải gửi id — không id thì server lấy cả trang chưa OCR và trả 409 page_not_prepared.
      request: {
        kind: "retranslate",
        pageIds: wholeChapter(choice.scope, input, ready) ? undefined : ready.map((p) => p.id),
      },
    };
  }
  const ok = ready.filter((p) => !p.manual_cleanup);
  const label = tp("chapter.runControl.label.rescanPages", Math.max(ok.length, 1));
  if (opt?.off) return { label, off: opt.off };
  return { label, title: opt?.desc, request: { kind: "rescan", pageIds: ok.map((p) => p.id) } };
}

/** Tên chế độ cho dòng "Bước" ở màn chính. */
export function modeLabel(choice: RunChoice, draft: boolean): string {
  if (draft && !choice.translate) return t("chapter.runControl.label.prepareOnly");
  if (choice.mode === "retranslate") return t("chapter.runControl.mode.retranslate");
  if (choice.mode === "rescan") return t("chapter.runControl.mode.rescan");
  return t("chapter.runControl.mode.continue");
}
