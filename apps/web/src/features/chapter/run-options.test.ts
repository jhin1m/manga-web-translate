import { describe, expect, it } from "vitest";
import { applyLocale } from "../../i18n/i18n-store.ts";
import { BASE_LOCALE, BASE_MESSAGES } from "../../i18n/locales.ts";
import type { ProgressPage } from "./api.ts";
import {
  normalize,
  type RunChoice,
  type RunInput,
  redoOptions,
  runOptions,
  runPlan,
  scopePages,
  stageStates,
} from "./run-options.ts";

const page = (ord: number, over: Partial<ProgressPage> = {}): ProgressPage => ({
  id: `p${ord}`,
  ord,
  status: "ready",
  width: 800,
  height: 1200,
  clean_rev: 1,
  cut_flag: false,
  skipped: false,
  translate_queued: false,
  run_batch: null,
  ocr_ready: true,
  manual_cleanup: false,
  ai_update_available: false,
  version: 1,
  job: null,
  ...over,
});

const input = (over: Partial<RunInput> = {}): RunInput => ({
  status: "done",
  pages: [page(0), page(1), page(2)],
  activeId: "p0",
  selectedIds: [],
  sourceFiles: 3,
  upload: null,
  ...over,
});

const choice = (over: Partial<RunChoice> = {}): RunChoice => ({
  mode: "continue",
  scope: "chapter",
  translate: true,
  ...over,
});

const prepFailed = { status: "failed" as const, ocr_ready: false };
const translateFailed = { status: "failed" as const, ocr_ready: true };
const translateJob = { type: "chapter.translate", status: "running" } as ProgressPage["job"];

describe("stage states", () => {
  it("counts steps 1–3 and the translate step per page", () => {
    const pages = [
      page(0),
      page(1, { status: "prepared" }),
      page(2, prepFailed),
      page(3, translateFailed),
      page(4, { status: "preparing", ocr_ready: false }),
      page(5, { status: "pending", ocr_ready: false }),
      page(6, { status: "translating" }),
      page(7, { status: "prepared", translate_queued: true }),
      page(8, { status: "prepared", job: translateJob }),
    ];
    expect(stageStates(pages)).toEqual({
      prepare: { done: 6, failed: 1, running: 2, total: 9 },
      translate: { done: 1, failed: 1, running: 3, total: 9 },
    });
  });

  it("follows the scope and leaves skipped pages out", () => {
    const pages = [page(0), page(1, { status: "prepared" }), page(2, { skipped: true, status: "prepared" })];
    const all = scopePages("chapter", { pages, activeId: "p1", selectedIds: [] });
    expect(stageStates(all).translate).toEqual({ done: 1, failed: 0, running: 0, total: 2 });
    const one = scopePages("page", { pages, activeId: "p1", selectedIds: [] });
    expect(stageStates(one).translate).toEqual({ done: 0, failed: 0, running: 0, total: 1 });
    const sel = scopePages("selected", { pages, activeId: null, selectedIds: ["p0", "p2"] });
    expect(sel.map((p) => p.id)).toEqual(["p0"]);
  });
});

describe("run options", () => {
  it("busy chapters and chapters without pages are left to the primary action", () => {
    expect(runOptions(input({ status: "processing" }))).toBeNull();
    expect(runOptions(input({ status: "ingesting" }))).toBeNull();
    expect(runOptions(input({ status: "partial_failed", pages: [] }))).toBeNull();
    expect(runOptions(input({ status: "done", pages: [page(0, { skipped: true })] }))).toBeNull();
  });

  it("draft chapters only run the whole chapter", () => {
    const o = runOptions(input({ status: "draft", pages: [] }));
    expect(o?.draft).toBe(true);
    expect(o?.off).toBeUndefined();
    expect(o?.scopes.filter((s) => !s.off).map((s) => s.value)).toEqual(["chapter"]);
    expect(o?.scopes[1]?.off).toBe("Chương chưa cắt trang — chỉ chạy được cả chương");
  });

  it("draft is off while uploading or when every image is skipped", () => {
    const uploading = { phase: "uploading" as const, done: 1, total: 3 };
    expect(runOptions(input({ status: "draft", pages: [], upload: uploading }))?.off).toBe("Chờ tải xong ảnh (1/3)");
    expect(runOptions(input({ status: "draft", pages: [], sourceFiles: 0 }))?.off).toBe(
      "Đã bỏ hết ảnh — khôi phục ít nhất 1 ảnh",
    );
  });

  it("scope reasons: no open page, no selection", () => {
    const o = runOptions(input({ activeId: null }));
    expect(o?.scopes.map((s) => [s.value, s.label, s.off])).toEqual([
      ["chapter", "Cả chương", undefined],
      ["page", "Trang đang mở", "Chưa mở trang nào"],
      ["selected", "Trang đã chọn", "Chưa chọn trang nào — ⌘/Ctrl-click ở cột trang"],
    ]);
    const open = runOptions(input({ activeId: "p1", selectedIds: ["p0", "p2"] }));
    expect(open?.scopes.map((s) => s.label)).toEqual(["Cả chương", "Trang 2", "2 trang đã chọn"]);
  });

  it("an open page that was skipped cannot be the scope", () => {
    const o = runOptions(input({ pages: [page(0, { skipped: true }), page(1)], activeId: "p0" }));
    expect(o?.scopes[1]?.off).toBe("Chưa mở trang nào");
  });

  it("defaults to the selected pages when some are selected, else the whole chapter", () => {
    expect(runOptions(input())?.defaults).toEqual(choice());
    expect(runOptions(input({ selectedIds: ["p1"] }))?.defaults).toEqual(choice({ scope: "selected" }));
  });
});

describe("normalize", () => {
  it("moves a scope that became invalid back to the whole chapter and keeps the mode", () => {
    const o = runOptions(input({ selectedIds: [] }));
    if (!o) throw new Error("options");
    expect(normalize(choice({ scope: "selected", mode: "rescan" }), o)).toEqual(choice({ mode: "rescan" }));
    expect(normalize(choice({ scope: "page", translate: false }), o)).toEqual(choice({ scope: "page" }));
  });

  it("draft keeps only the translate tick", () => {
    const o = runOptions(input({ status: "draft", pages: [] }));
    if (!o) throw new Error("options");
    expect(normalize(choice({ scope: "page", mode: "retranslate", translate: false }), o)).toEqual(
      choice({ translate: false }),
    );
  });
});

describe("continue", () => {
  it("draft: Dịch chương commits to translated; unticked translate stops after clean + OCR", () => {
    const draft = input({ status: "draft", pages: [] });
    expect(runPlan(choice(), draft)).toMatchObject({
      label: "Dịch chương",
      request: { kind: "commit", target: "translated" },
    });
    expect(runPlan(choice({ translate: false }), draft)).toMatchObject({
      label: "Chỉ xoá chữ + OCR",
      request: { kind: "commit", target: "prepared" },
    });
  });

  it("failed pages go first for the whole chapter", () => {
    const pages = [page(0, prepFailed), page(1, translateFailed), page(2, { status: "prepared" })];
    expect(runPlan(choice(), input({ status: "prepared", pages }))).toMatchObject({
      label: "Chạy lại 2 trang lỗi",
      request: { kind: "retry" },
    });
    expect(
      runPlan(choice(), input({ status: "partial_failed", pages: [page(0, translateFailed), page(1)] })),
    ).toMatchObject({ label: "Chạy lại 1 trang lỗi", request: { kind: "retry" } });
  });

  it("a prepared chapter translates the OCR'd pages", () => {
    const pages = [page(0, { status: "prepared" }), page(1, { status: "prepared" })];
    expect(runPlan(choice(), input({ status: "prepared", pages }))).toMatchObject({
      label: "Dịch 2 trang",
      request: { kind: "translate-prepared" },
    });
  });

  it("only the missing pages are translated, in every scope", () => {
    const pages = [page(0), page(1, { status: "prepared" }), page(2, { status: "prepared" })];
    expect(runPlan(choice(), input({ status: "review", pages }))).toMatchObject({
      label: "Dịch 2 trang còn thiếu",
      request: { kind: "retranslate", pageIds: ["p1", "p2"] },
    });
    expect(runPlan(choice({ scope: "page" }), input({ status: "review", pages, activeId: "p2" }))).toMatchObject({
      label: "Dịch 1 trang còn thiếu",
      request: { kind: "retranslate", pageIds: ["p2"] },
    });
    const sel = input({ status: "review", pages, selectedIds: ["p0", "p1"] });
    expect(runPlan(choice({ scope: "selected" }), sel)).toMatchObject({
      request: { kind: "retranslate", pageIds: ["p1"] },
    });
  });

  it("a page or selection with a translate failure is translated again by id", () => {
    const pages = [page(0), page(1, translateFailed)];
    expect(
      runPlan(choice({ scope: "page" }), input({ status: "partial_failed", pages, activeId: "p1" })),
    ).toMatchObject({ request: { kind: "retranslate", pageIds: ["p1"] } });
  });

  it("a page or selection that failed steps 1–3 must use the whole chapter", () => {
    const pages = [page(0), page(1, prepFailed)];
    expect(runPlan(choice({ scope: "page" }), input({ status: "partial_failed", pages, activeId: "p1" }))).toEqual({
      label: "Chạy",
      off: "Chạy lại trang lỗi bước 1–3 bằng phạm vi Cả chương",
    });
  });

  it("every step done → off with a hint to redo", () => {
    expect(runPlan(choice(), input())).toEqual({ label: "Chạy", off: "Mọi bước đã xong — chọn Làm lại để chạy lại" });
    expect(runPlan(choice({ scope: "page" }), input())).toMatchObject({ off: expect.stringContaining("Làm lại") });
  });

  it("pages already running are not sent again", () => {
    const pages = [page(0), page(1, { status: "prepared", translate_queued: true })];
    expect(runPlan(choice({ scope: "page" }), input({ status: "review", pages, activeId: "p1" }))).toEqual({
      label: "Chạy",
      off: "Các trang này đang chạy",
    });
  });

  it("nothing runnable (pages without OCR that did not fail) → off", () => {
    const pages = [page(0), page(1, { status: "pending", ocr_ready: false })];
    expect(runPlan(choice(), input({ status: "review", pages }))).toMatchObject({
      off: "Các trang này đang chạy",
    });
  });
});

describe("redo", () => {
  it("retranslate the whole chapter sends no ids; pages and selections send theirs", () => {
    expect(runPlan(choice({ mode: "retranslate" }), input())).toMatchObject({
      label: "Dịch lại chương",
      request: { kind: "retranslate", pageIds: undefined },
    });
    expect(runPlan(choice({ mode: "retranslate", scope: "page" }), input({ activeId: "p1" }))).toMatchObject({
      label: "Dịch lại 1 trang",
      request: { kind: "retranslate", pageIds: ["p1"] },
    });
    const sel = input({ selectedIds: ["p0", "p2"] });
    expect(runPlan(choice({ mode: "retranslate", scope: "selected" }), sel)).toMatchObject({
      label: "Dịch lại 2 trang",
      request: { kind: "retranslate", pageIds: ["p0", "p2"] },
    });
  });

  it("retranslate of the whole chapter sends ids when a page has no OCR (server would refuse the whole run)", () => {
    const pages = [page(0), page(1, prepFailed), page(2)];
    expect(runPlan(choice({ mode: "retranslate" }), input({ status: "partial_failed", pages }))).toMatchObject({
      label: "Dịch lại chương",
      request: { kind: "retranslate", pageIds: ["p0", "p2"] },
    });
  });

  it("retranslate leaves out pages without OCR and busy pages", () => {
    const pages = [page(0), page(1, prepFailed), page(2, { status: "translating" })];
    const sel = input({ status: "partial_failed", pages, selectedIds: ["p0", "p1", "p2"] });
    expect(runPlan(choice({ mode: "retranslate", scope: "selected" }), sel)).toMatchObject({
      request: { kind: "retranslate", pageIds: ["p0"] },
    });
  });

  it("retranslate is off when no page in scope has OCR", () => {
    const pages = [page(0), page(1, prepFailed)];
    const i = input({ status: "partial_failed", pages, activeId: "p1" });
    expect(redoOptions("page", i)[0]?.off).toBe("Chưa trang nào trong phạm vi này xong bước 1–3");
    expect(runPlan(choice({ mode: "retranslate", scope: "page" }), i)).toMatchObject({
      off: "Chưa trang nào trong phạm vi này xong bước 1–3",
    });
  });

  it("rescan skips pages cleaned by hand and says how many", () => {
    const pages = [page(0), page(1, { manual_cleanup: true }), page(2)];
    const i = input({ pages });
    expect(redoOptions("chapter", i)[1]).toMatchObject({
      value: "rescan",
      desc: "Xoá chữ và OCR lại từ ảnh gốc rồi dịch tiếp · Bỏ qua 1 trang đã tẩy tay",
      off: undefined,
    });
    expect(runPlan(choice({ mode: "rescan" }), i)).toMatchObject({
      label: "Quét lại 2 trang",
      request: { kind: "rescan", pageIds: ["p0", "p2"] },
    });
  });

  it("rescan is off when every page in scope was cleaned by hand", () => {
    const pages = [page(0), page(1, { manual_cleanup: true })];
    const i = input({ pages, activeId: "p1" });
    expect(runPlan(choice({ mode: "rescan", scope: "page" }), i)).toMatchObject({
      off: "Mọi trang ở đây đã tẩy chữ tay — quét lại sẽ mất phần đó",
    });
  });

  it("draft chapters have no redo options", () => {
    expect(redoOptions("chapter", input({ status: "draft", pages: [] }))).toEqual([]);
  });
});

describe("labels", () => {
  it("singular and plural forms read naturally in English", async () => {
    const en = (await import("../../i18n/messages/en.json")).default;
    applyLocale("en", en);
    try {
      const pages = [page(0), page(1, { status: "prepared" }), page(2, { status: "prepared" })];
      expect(runPlan(choice(), input({ status: "review", pages })).label).toBe("Translate 2 missing pages");
      expect(runPlan(choice({ mode: "rescan", scope: "page" }), input({ activeId: "p0" })).label).toBe("Rescan 1 page");
      expect(runPlan(choice(), input({ status: "draft", pages: [] })).label).toBe("Translate chapter");
    } finally {
      applyLocale(BASE_LOCALE, BASE_MESSAGES);
    }
  });
});
