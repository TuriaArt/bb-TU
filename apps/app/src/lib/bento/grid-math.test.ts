import { describe, expect, it } from "vitest";
import {
  addWidgetToScopeLayouts,
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  clampPlacementsForCols,
  clampTileCols,
  clampTileRows,
  cycleTileSize,
  getColsForDevice,
  getDeviceProfileForWidth,
  getGapForDevice,
  getValidSizesForWidget,
  hydratePlacements2D,
  moveTileTo2D,
  normalizeScopeDeviceLayouts,
  removeTileFromScopeLayouts,
  resizeTileTo2D,
} from "./grid-math";
import {
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  OFFICE_WIDGET_META_BY_ID,
} from "./office-catalog";
import type { BentoTilePlacement, BentoWidgetMeta } from "./types";

describe("bento grid-math (3-device)", () => {
  it("maps container widths to mobile, tablet, and desktop profiles", () => {
    expect(getDeviceProfileForWidth(375)).toBe("mobile");
    expect(getDeviceProfileForWidth(639)).toBe("mobile");
    expect(getDeviceProfileForWidth(640)).toBe("tablet");
    expect(getDeviceProfileForWidth(1179)).toBe("tablet");
    expect(getDeviceProfileForWidth(1180)).toBe("desktop");
    expect(getDeviceProfileForWidth(2600)).toBe("desktop");

    expect(getColsForDevice("mobile")).toBe(4);
    expect(getColsForDevice("tablet")).toBe(12);
    expect(getColsForDevice("desktop")).toBe(16);

    expect(getGapForDevice("mobile")).toBe(10);
    expect(getGapForDevice("tablet")).toBe(12);
    expect(getGapForDevice("desktop")).toBe(12);
  });

  it("clamps tile column span between minCols and deviceCols", () => {
    expect(clampTileCols(6, 2, 3)).toBe(2);
    expect(clampTileCols(1, 8, 2)).toBe(2);
    expect(clampTileCols(3, 8, 2)).toBe(3);
    expect(clampTileCols(6, 4, 6)).toBe(4);
  });

  it("clamps placements cleanly when adapting to narrower devices", () => {
    const placements: BentoTilePlacement[] = [
      { id: "b", widgetId: "w2", w: 6, h: 2, order: 1 },
      { id: "a", widgetId: "w1", w: 3, h: 1, order: 0 },
    ];
    const meta = new Map<string, Pick<BentoWidgetMeta, "minCols" | "minRows">>([
      ["w1", { minCols: 2, minRows: 1 }],
      ["w2", { minCols: 3, minRows: 2 }],
    ]);
    const mobileReflowed = clampPlacementsForCols(placements, 2, meta);
    expect(mobileReflowed).toEqual([
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 2, h: 1, order: 0 },
      { id: "b", widgetId: "w2", x: 1, y: 2, w: 2, h: 2, order: 1 },
    ]);
  });

  it("derives missing tablet/mobile layouts from saved desktop layout instead of dropping custom tiles", () => {
    const saved = {
      desktop: [
        { id: "custom", widgetId: "office-notes", w: 6, h: 2, order: 0 },
      ],
    };
    const normalized = normalizeScopeDeviceLayouts(
      saved,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
    );
    expect(normalized.desktop).toHaveLength(1);
    expect(normalized.tablet).toHaveLength(1);
    expect(normalized.mobile).toHaveLength(1);
    expect(normalized.mobile[0]).toMatchObject({
      id: "custom",
      widgetId: "office-notes",
      x: 1,
      y: 1,
      w: 4,
      h: 4,
    });
  });

  it("cycles tile sizes clamped to the active device columns", () => {
    const sizes = [
      [4, 2],
      [6, 2],
      [3, 2],
    ] as const;
    expect(cycleTileSize(4, 2, sizes, 4)).toEqual([3, 2]);
    expect(cycleTileSize(3, 2, sizes, 4)).toEqual([4, 1]);
    expect(cycleTileSize(4, 2, sizes, 8)).toEqual([6, 2]);
  });

  it("enforces minRows and filters valid sizes by maxCols, minCols, and minRows", () => {
    expect(clampTileRows(1, 2)).toBe(2);

    const candidateSizes = [
      [2, 1],
      [3, 1],
      [4, 2],
      [6, 2],
      [8, 2],
      [2, 3],
    ] as const;
    expect(getValidSizesForWidget(candidateSizes, 4, 3, 2)).toEqual([
      [4, 2],
      [2, 2],
    ]);
    expect(getValidSizesForWidget(candidateSizes, 6, 2, 1)).toEqual([
      [2, 1],
      [3, 1],
      [4, 2],
      [6, 2],
      [2, 3],
    ]);
    expect(getValidSizesForWidget(candidateSizes, 4, 2, 2)).toEqual([
      [4, 2],
      [2, 3],
      [2, 2],
    ]);
  });

  it("preserves explicit 2D (x, y) coordinates including empty breathing rows", () => {
    const spaced: BentoTilePlacement[] = [
      { id: "top", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
      { id: "bottom", widgetId: "w2", x: 5, y: 5, w: 4, h: 1, order: 1 },
    ];
    expect(hydratePlacements2D(spaced, 8)).toEqual(spaced);
  });

  it("moves and resizes tiles in 2D with clamping and collision resolution", () => {
    const initial: BentoTilePlacement[] = [
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
      { id: "b", widgetId: "w2", x: 5, y: 1, w: 4, h: 2, order: 1 },
      { id: "c", widgetId: "w3", x: 1, y: 5, w: 4, h: 1, order: 2 },
    ];

    const movedOntoB = moveTileTo2D(initial, "a", 5, 1, 8);
    expect(movedOntoB.find((p) => p.id === "a")).toMatchObject({ x: 5, y: 1 });
    expect(movedOntoB.find((p) => p.id === "b")).toMatchObject({ x: 5, y: 3 });
    expect(movedOntoB.find((p) => p.id === "c")).toMatchObject({ x: 1, y: 5 });

    const resized = resizeTileTo2D(initial, "a", 6, 3, 8, 2, 1);
    expect(resized.find((p) => p.id === "a")).toMatchObject({ w: 6, h: 3 });
    expect(resized.find((p) => p.id === "b")).toMatchObject({ x: 5, y: 4 });
  });

  it("autoLayoutPlacements packs every band to deviceCols with zero holes", () => {
    const catalog = new Map<string, Pick<BentoWidgetMeta, "minCols" | "minRows">>([
      ["projects", { minCols: 2, minRows: 2 }],
      ["pulse", { minCols: 2, minRows: 2 }],
      ["recent", { minCols: 2, minRows: 2 }],
      ["plugins", { minCols: 2, minRows: 1 }],
      ["quick", { minCols: 2, minRows: 1 }],
      ["plugin-extra", { minCols: 2, minRows: 1 }],
    ]);

    const messyPlacements: BentoTilePlacement[] = [
      { id: "t1", widgetId: "projects", x: 2, y: 6, w: 3, h: 2, order: 0 },
      { id: "t2", widgetId: "pulse", x: 5, y: 9, w: 3, h: 2, order: 1 },
      { id: "t3", widgetId: "recent", x: 1, y: 2, w: 4, h: 2, order: 2 },
      { id: "t4", widgetId: "plugins", x: 1, y: 12, w: 2, h: 1, order: 3 },
      { id: "t5", widgetId: "quick", x: 6, y: 14, w: 2, h: 1, order: 4 },
      { id: "t6", widgetId: "plugin-extra", x: 3, y: 16, w: 2, h: 1, order: 5 },
    ];

    for (const cols of [6, 8]) {
      const packed = autoLayoutPlacements(messyPlacements, catalog, cols);
      expect(packed).toHaveLength(messyPlacements.length);
      const maxY = Math.max(...packed.map((tile) => tile.y + tile.h - 1));
      const grid = Array.from({ length: maxY }, () =>
        new Array<number>(cols).fill(0),
      );
      for (const tile of packed) {
        for (let r = tile.y - 1; r < tile.y + tile.h - 1; r += 1) {
          for (let c = tile.x - 1; c < tile.x + tile.w - 1; c += 1) {
            grid[r]![c]! += 1;
          }
        }
      }
      for (let r = 0; r < maxY; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          expect(grid[r]![c]).toBe(1);
        }
      }
    }

    const mobilePacked = autoLayoutMobileByPriority(
      messyPlacements,
      OFFICE_WIDGET_META_BY_ID,
    );
    expect(mobilePacked.every((p) => p.x >= 1 && p.x + p.w - 1 <= 4)).toBe(true);
  });

  it("supports per-device add and remove helpers cleanly", () => {
    const withNotes = addWidgetToScopeLayouts(
      undefined,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      "office-notes",
      { device: "all", tileId: "t-notes" },
    );
    expect(withNotes.desktop?.some((p) => p.widgetId === "office-notes")).toBe(true);
    expect(withNotes.mobile?.some((p) => p.widgetId === "office-notes")).toBe(true);

    const mobileOnlyRemoved = removeTileFromScopeLayouts(
      withNotes,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      { widgetId: "office-notes" },
      "mobile",
    );
    expect(
      mobileOnlyRemoved.mobile?.some((p) => p.widgetId === "office-notes"),
    ).toBe(false);
    expect(
      mobileOnlyRemoved.desktop?.some((p) => p.widgetId === "office-notes"),
    ).toBe(true);
  });
});
