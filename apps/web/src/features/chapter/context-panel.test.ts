import { describe, expect, it } from "vitest";
import { SHEET_CLOSE_PX, sheetShouldClose } from "./context-panel.tsx";

describe("bottom sheet drag", () => {
  it("closes once dragged far enough down", () => {
    expect(sheetShouldClose(SHEET_CLOSE_PX, 2000)).toBe(true);
    expect(sheetShouldClose(SHEET_CLOSE_PX - 1, 2000)).toBe(false);
  });

  it("closes on a quick flick even when short, but not on a small wobble", () => {
    expect(sheetShouldClose(40, 50)).toBe(true);
    expect(sheetShouldClose(40, 400)).toBe(false);
    expect(sheetShouldClose(10, 5)).toBe(false);
  });

  it("stays open when not dragged", () => {
    expect(sheetShouldClose(0, 0)).toBe(false);
  });
});
