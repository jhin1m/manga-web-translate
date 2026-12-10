import { describe, expect, it } from "vitest";
import { visibleBox } from "./visible-viewport.ts";

describe("visibleBox", () => {
  it("is the whole window without a visual viewport or keyboard", () => {
    expect(visibleBox(844, null)).toEqual({ top: 0, bottom: 0, height: 844 });
    expect(visibleBox(844, { height: 844, offsetTop: 0, scale: 1 })).toEqual({ top: 0, bottom: 0, height: 844 });
  });

  it("subtracts the virtual keyboard at the bottom", () => {
    expect(visibleBox(844, { height: 500, offsetTop: 0, scale: 1 })).toEqual({ top: 0, bottom: 344, height: 500 });
  });

  it("follows the visual viewport when the browser scrolled it to show a focused field", () => {
    expect(visibleBox(844, { height: 500, offsetTop: 120.4, scale: 1 })).toEqual({
      top: 120,
      bottom: 224,
      height: 500,
    });
  });

  it("ignores a pinch-zoomed page (scale ≠ 1): that is not a keyboard", () => {
    expect(visibleBox(844, { height: 422, offsetTop: 200, scale: 2 })).toEqual({ top: 0, bottom: 0, height: 844 });
  });

  it("never returns negative sizes", () => {
    expect(visibleBox(844, { height: 900, offsetTop: 0, scale: 1 })).toEqual({ top: 0, bottom: 0, height: 844 });
    expect(visibleBox(844, { height: 300, offsetTop: 900, scale: 1 })).toEqual({ top: 844, bottom: 0, height: 0 });
  });
});
