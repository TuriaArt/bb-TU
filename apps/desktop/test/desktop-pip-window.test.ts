import { describe, expect, it } from "vitest";
import {
  buildPipTargetUrl,
  clampRectangleToWorkArea,
  computeDefaultPipBounds,
  computeExpandedBoundsFromPill,
  computePillBoundsFromExpanded,
  PIP_DEFAULT_HEIGHT,
  PIP_DEFAULT_WIDTH,
  PIP_PILL_HEIGHT,
  PIP_PILL_WIDTH,
} from "../src/desktop-pip-window.js";

describe("desktop-pip-window geometry & URL helpers", () => {
  it("builds same-origin PiP URLs with surface=pip and rejects protocol-relative paths", () => {
    expect(
      buildPipTargetUrl({
        baseUrl: "http://127.0.0.1:41234",
        path: "/projects/proj_1/threads/thr_abc",
      }),
    ).toBe("http://127.0.0.1:41234/projects/proj_1/threads/thr_abc?surface=pip");

    expect(
      buildPipTargetUrl({
        baseUrl: "http://127.0.0.1:41234",
        path: "//evil.example/phish",
      }),
    ).toBe("http://127.0.0.1:41234/?surface=pip");

    expect(
      buildPipTargetUrl({
        baseUrl: "http://127.0.0.1:41234",
      }),
    ).toBe("http://127.0.0.1:41234/?surface=pip");
  });

  it("places default PiP bounds at bottom-right of workArea with margin", () => {
    const workArea = { height: 900, width: 1440, x: 0, y: 25 };
    const bounds = computeDefaultPipBounds(workArea);
    expect(bounds.width).toBe(PIP_DEFAULT_WIDTH);
    expect(bounds.height).toBe(PIP_DEFAULT_HEIGHT);
    expect(bounds.x + bounds.width).toBe(1440 - 20);
    expect(bounds.y + bounds.height).toBe(25 + 900 - 20);
  });

  it("anchors pill to top-right of expanded window and restores cleanly inside workArea", () => {
    const workArea = { height: 900, width: 1440, x: 0, y: 25 };
    const expanded = { height: 560, width: 380, x: 1040, y: 300 };
    const pill = computePillBoundsFromExpanded(expanded, workArea);
    expect(pill).toEqual({
      height: PIP_PILL_HEIGHT,
      width: PIP_PILL_WIDTH,
      x: 1040 + 380 - PIP_PILL_WIDTH,
      y: 300,
    });

    const restored = computeExpandedBoundsFromPill({
      expandedSize: { height: 560, width: 380 },
      pillBounds: { ...pill, x: 10, y: 860 },
      workArea,
    });
    expect(restored.x).toBeGreaterThanOrEqual(workArea.x);
    expect(restored.y + restored.height).toBeLessThanOrEqual(
      workArea.y + workArea.height,
    );
  });

  it("clamps oversized or offscreen rectangles into workArea", () => {
    const workArea = { height: 700, width: 1000, x: 100, y: 50 };
    const clamped = clampRectangleToWorkArea(
      { height: 900, width: 1200, x: -500, y: 2000 },
      workArea,
    );
    expect(clamped).toEqual(workArea);
  });
});
