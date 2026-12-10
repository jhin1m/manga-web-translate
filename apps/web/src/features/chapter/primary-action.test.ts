import { describe, expect, it } from "vitest";
import { exportState, primaryAction } from "./primary-action.ts";

const base = { sourceFiles: 3, skippedFiles: 0, pendingFiles: 0, upload: null, pages: 10 };

describe("primary action", () => {
  it("draft without files → Tải ảnh", () => {
    expect(primaryAction({ ...base, status: "draft", sourceFiles: 0, pages: 0 })).toMatchObject({
      command: "upload",
      label: "Tải ảnh",
      disabled: false,
    });
    const incomplete = { phase: "incomplete" as const, done: 1, total: 3 };
    expect(primaryAction({ ...base, status: "draft", upload: incomplete, pendingFiles: 2, pages: 0 })?.command).toBe(
      "upload",
    );
  });

  it("draft with images (uploading, uploaded, all skipped) → the run control handles it", () => {
    const uploads = [
      null,
      { phase: "uploaded" as const, done: 3, total: 3 },
      { phase: "uploading" as const, done: 1, total: 3 },
      { phase: "failed" as const, done: 2, total: 3 },
    ];
    for (const upload of uploads) expect(primaryAction({ ...base, status: "draft", upload, pages: 0 })).toBeNull();
    expect(primaryAction({ ...base, status: "draft", sourceFiles: 0, skippedFiles: 2, pages: 0 })).toBeNull();
  });

  it("ingesting / processing → a single enabled Huỷ", () => {
    expect(primaryAction({ ...base, status: "processing" })).toMatchObject({
      command: "cancel",
      label: "Huỷ",
      disabled: false,
    });
    expect(primaryAction({ ...base, status: "ingesting", pages: 0 })).toMatchObject({ command: "cancel" });
  });

  it("partial_failed without pages (ingest failed) → Cắt lại trang, disabled when every image is skipped", () => {
    expect(primaryAction({ ...base, status: "partial_failed", pages: 0 })).toMatchObject({
      command: "commit",
      label: "Cắt lại trang",
      disabled: false,
    });
    expect(
      primaryAction({ ...base, status: "partial_failed", pages: 0, sourceFiles: 0, skippedFiles: 2 }),
    ).toMatchObject({ command: "commit", disabled: true, title: "Đã bỏ hết ảnh — khôi phục ít nhất 1 ảnh" });
    expect(primaryAction({ ...base, status: "partial_failed", pages: 0, sourceFiles: 0 })).toMatchObject({
      command: "upload",
    });
  });

  it("chapters with pages that are not busy → the run control handles it", () => {
    for (const status of ["prepared", "partial_failed", "review", "done"] as const) {
      expect(primaryAction({ ...base, status })).toBeNull();
    }
  });
});

describe("export button", () => {
  it("is the main button once the chapter is translated, secondary while pages failed, hidden otherwise", () => {
    expect(exportState("review", 10)).toBe("primary");
    expect(exportState("done", 10)).toBe("primary");
    expect(exportState("partial_failed", 10)).toBe("secondary");
    for (const status of ["draft", "ingesting", "processing", "prepared"] as const)
      expect(exportState(status, 10)).toBe(null);
    expect(exportState("done", 0)).toBe(null);
    expect(exportState(undefined, 10)).toBe(null);
  });
});
