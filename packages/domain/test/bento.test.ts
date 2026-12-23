import { describe, expect, it } from "vitest";
import {
  addWidgetToScopeLayouts,
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  buildPluginBentoWidgetCatalogMeta,
  buildProjectPresetDeviceLayouts,
  BUILTIN_OFFICE_WIDGET_CATALOG,
  BUILTIN_PROJECT_WIDGET_CATALOG,
  clampTileCols,
  clampTileRows,
  cycleTileSize,
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  deriveDevicePlacementsFromSource,
  getColsForDevice,
  getDeviceProfileForWidth,
  getGapForDevice,
  getProjectScopeKey,
  getValidSizesForWidget,
  hydratePlacements2D,
  isSafeBentoMediaUrl,
  moveTileTo2D,
  normalizeScopeDeviceLayouts,
  OFFICE_WIDGET_META_BY_ID,
  PROJECT_WIDGET_META_BY_ID,
  removeTileFromScopeLayouts,
  resizeTileTo2D,
  updateSingleDevicePlacements,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
} from "../src/bento.js";

describe("domain bento 3-device engine", () => {
  it("maps container widths to mobile / tablet / desktop profiles", () => {
    expect(getDeviceProfileForWidth(375)).toBe("mobile");
    expect(getDeviceProfileForWidth(639)).toBe("mobile");
    expect(getDeviceProfileForWidth(640)).toBe("tablet");
    expect(getDeviceProfileForWidth(1179)).toBe("tablet");
    expect(getDeviceProfileForWidth(1180)).toBe("desktop");
    expect(getDeviceProfileForWidth(2560)).toBe("desktop");

    expect(getColsForDevice("mobile")).toBe(4);
    expect(getColsForDevice("tablet")).toBe(12);
    expect(getColsForDevice("desktop")).toBe(16);

    expect(getGapForDevice("mobile")).toBe(10);
    expect(getGapForDevice("tablet")).toBe(12);
    expect(getGapForDevice("desktop")).toBe(12);
  });

  it("clamps tile columns, rows, and valid sizes cleanly including 2-col mobile", () => {
    expect(clampTileCols(6, 2, 3)).toBe(2);
    expect(clampTileRows(1, 2)).toBe(2);
    expect(
      getValidSizesForWidget(
        [
          [4, 2],
          [6, 2],
        ],
        4,
        3,
        2,
      ),
    ).toEqual([
      [4, 2],
      [2, 2],
    ]);
    expect(
      cycleTileSize(
        4,
        2,
        [
          [4, 2],
          [6, 2],
          [3, 2],
        ],
        6,
      ),
    ).toEqual([6, 2]);
  });

  it("preserves custom widgets across tablet and mobile when migrating legacy md8-only layouts", () => {
    const customCatalog = new Map<string, Partial<BentoWidgetSizingMeta>>([
      ...PROJECT_WIDGET_META_BY_ID,
      [
        "plugin:tasks:tasks-overview",
        {
          minCols: 2,
          minRows: 2,
          mobilePriority: 2,
          mobileSize: [2, 2],
        },
      ],
    ]);

    const legacyScope = {
      md8: [
        { id: "t1", widgetId: "project-orchestrator", x: 1, y: 1, w: 4, h: 2, order: 0 },
        { id: "t2", widgetId: "project-anchor", x: 5, y: 1, w: 4, h: 2, order: 1 },
        { id: "t3", widgetId: "project-pulse", x: 1, y: 3, w: 4, h: 2, order: 2 },
        { id: "t4", widgetId: "plugin:tasks:tasks-overview", x: 5, y: 3, w: 4, h: 2, order: 3 },
      ],
    };

    const normalized = normalizeScopeDeviceLayouts(
      legacyScope,
      DEFAULT_PROJECT_DEVICE_LAYOUTS,
      customCatalog,
    );

    expect(normalized.desktop.map((p) => p.widgetId)).toContain(
      "plugin:tasks:tasks-overview",
    );
    expect(normalized.tablet.map((p) => p.widgetId)).toContain(
      "plugin:tasks:tasks-overview",
    );
    expect(normalized.mobile.map((p) => p.widgetId)).toContain(
      "plugin:tasks:tasks-overview",
    );

    expect(normalized.mobile.map((p) => p.widgetId)).toEqual([
      "project-orchestrator",
      "project-pulse",
      "project-anchor",
      "plugin:tasks:tasks-overview",
    ]);
    for (const tile of normalized.mobile) {
      expect(tile.x).toBeGreaterThanOrEqual(1);
      expect(tile.x + tile.w - 1).toBeLessThanOrEqual(4);
    }
  });

  it("migrates legacy xs4 layout to mobile 2-col layout while preserving custom covers", () => {
    const legacyOffice = {
      xs4: [
        { id: "cover", widgetId: "office-media-cover", x: 1, y: 1, w: 4, h: 1, order: 0 },
        { id: "orch", widgetId: "office-orchestrator", x: 1, y: 2, w: 4, h: 2, order: 1 },
        { id: "pulse", widgetId: "office-pulse", x: 1, y: 4, w: 2, h: 3, order: 2 },
        { id: "recent", widgetId: "office-recent", x: 3, y: 4, w: 2, h: 3, order: 3 },
      ],
      md8: [
        { id: "orch", widgetId: "office-orchestrator", x: 1, y: 1, w: 4, h: 2, order: 0 },
      ],
    };

    const normalized = normalizeScopeDeviceLayouts(
      legacyOffice,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
    );

    expect(normalized.mobile.map((p) => [p.widgetId, p.w, p.h])).toEqual([
      ["office-media-cover", 4, 2],
      ["office-orchestrator", 4, 4],
      ["office-pulse", 2, 6],
      ["office-recent", 2, 6],
    ]);
    expect(normalized.mobile[2]?.x).toBe(1);
    expect(normalized.mobile[3]?.x).toBe(3);
    expect(normalized.mobile[2]?.y).toBe(normalized.mobile[3]?.y);
  });

  it("orders mobile tiles by priority and pairs 1-col tiles without gaps", () => {
    const customCatalog = new Map<string, Partial<BentoWidgetSizingMeta>>([
      ["p4-quick", { minCols: 2, minRows: 1, mobilePriority: 4, mobileSize: [2, 1] }],
      ["p1-orch", { minCols: 3, minRows: 2, mobilePriority: 1, mobileSize: [2, 2] }],
      ["p2-kpi-a", { minCols: 1, minRows: 1, mobilePriority: 2, mobileSize: [1, 1] }],
      ["p2-kpi-b", { minCols: 1, minRows: 1, mobilePriority: 2, mobileSize: [1, 1] }],
      ["p1-pulse", { minCols: 2, minRows: 2, mobilePriority: 1, mobileSize: [2, 2] }],
    ]);

    const packed = autoLayoutMobileByPriority(
      [
        { id: "t1", widgetId: "p4-quick", w: 4, h: 1, order: 0 },
        { id: "t2", widgetId: "p2-kpi-a", w: 1, h: 1, order: 1 },
        { id: "t3", widgetId: "p1-orch", w: 4, h: 2, order: 2 },
        { id: "t4", widgetId: "p2-kpi-b", w: 1, h: 1, order: 3 },
        { id: "t5", widgetId: "p1-pulse", w: 4, h: 2, order: 4 },
      ],
      customCatalog,
    );

    expect(packed).toEqual([
      { id: "t3", widgetId: "p1-orch", x: 1, y: 1, w: 2, h: 2, order: 0 },
      { id: "t5", widgetId: "p1-pulse", x: 3, y: 1, w: 2, h: 2, order: 1 },
      { id: "t2", widgetId: "p2-kpi-a", x: 1, y: 3, w: 1, h: 1, order: 2 },
      { id: "t4", widgetId: "p2-kpi-b", x: 2, y: 3, w: 1, h: 1, order: 3 },
      { id: "t1", widgetId: "p4-quick", x: 1, y: 4, w: 4, h: 1, order: 4 },
    ]);
  });

  it("syncs new widget additions across all 3 devices and hides decorative widgets on mobile", () => {
    const scope = addWidgetToScopeLayouts(
      undefined,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      "office-notes",
      { device: "all", tileId: "tile-notes" },
    );
    expect(scope.desktop?.some((p) => p.widgetId === "office-notes")).toBe(true);
    expect(scope.tablet?.some((p) => p.widgetId === "office-notes")).toBe(true);
    expect(scope.mobile?.some((p) => p.widgetId === "office-notes")).toBe(true);

    const mobileNotesIdx =
      scope.mobile?.findIndex((p) => p.widgetId === "office-notes") ?? -1;
    const mobilePulseIdx =
      scope.mobile?.findIndex((p) => p.widgetId === "office-pulse") ?? -1;
    const mobilePluginsIdx =
      scope.mobile?.findIndex((p) => p.widgetId === "office-plugins") ?? -1;
    expect(mobileNotesIdx).toBeGreaterThan(mobilePulseIdx);
    expect(mobileNotesIdx).toBeLessThan(mobilePluginsIdx);

    const withCover = addWidgetToScopeLayouts(
      scope,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      "office-media-cover",
      { device: "all", tileId: "tile-cover" },
    );
    expect(withCover.desktop?.some((p) => p.widgetId === "office-media-cover")).toBe(true);
    expect(withCover.tablet?.some((p) => p.widgetId === "office-media-cover")).toBe(true);
    expect(withCover.mobile?.some((p) => p.widgetId === "office-media-cover")).toBe(false);

    const removedFromMobile = removeTileFromScopeLayouts(
      withCover,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      { widgetId: "office-notes" },
      "mobile",
    );
    expect(removedFromMobile.mobile?.some((p) => p.widgetId === "office-notes")).toBe(false);
    expect(removedFromMobile.desktop?.some((p) => p.widgetId === "office-notes")).toBe(true);
  });

  it("handles 2D moves, resizes, autoLayoutPlacements, and presets cleanly across all 3 devices", () => {
    const initial: BentoTilePlacement[] = [
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
      { id: "b", widgetId: "w2", x: 5, y: 1, w: 4, h: 2, order: 1 },
    ];
    const moved = moveTileTo2D(initial, "a", 5, 1, 8);
    expect(moved.find((p) => p.id === "b")).toMatchObject({ x: 5, y: 3 });

    const resized = resizeTileTo2D(initial, "a", 6, 3, 8, 2, 1);
    expect(resized.find((p) => p.id === "a")).toMatchObject({ w: 6, h: 3 });

    const packed = autoLayoutPlacements(
      initial,
      new Map([
        ["w1", { minCols: 2, minRows: 2 }],
        ["w2", { minCols: 2, minRows: 2 }],
      ]),
      6,
    );
    expect(packed.every((p) => p.x + p.w - 1 <= 6)).toBe(true);

    const presetLayouts = buildProjectPresetDeviceLayouts("ops");
    expect(presetLayouts.desktop.every((p) => p.x + p.w - 1 <= 16)).toBe(true);
    expect(presetLayouts.tablet.every((p) => p.x + p.w - 1 <= 12)).toBe(true);
    expect(presetLayouts.mobile.every((p) => p.x + p.w - 1 <= 4)).toBe(true);
    expect(presetLayouts.mobile[0]?.widgetId).toBe("project-orchestrator");

    const updatedState = updateSingleDevicePlacements(
      {},
      getProjectScopeKey("proj_x"),
      DEFAULT_PROJECT_DEVICE_LAYOUTS,
      PROJECT_WIDGET_META_BY_ID,
      "mobile",
      [{ id: "m1", widgetId: "project-pulse", w: 2, h: 2, order: 0 }],
    );
    expect(updatedState["project:proj_x"]?.mobile).toHaveLength(1);
    expect(updatedState["project:proj_x"]?.desktop).toHaveLength(
      DEFAULT_PROJECT_DEVICE_LAYOUTS.desktop.length,
    );

    const hydrated = hydratePlacements2D(
      BUILTIN_OFFICE_WIDGET_CATALOG.slice(0, 2).map((w, i) => ({
        id: `t-${i}`,
        widgetId: w.id,
        w: 4,
        h: 2,
        order: i,
      })),
      8,
    );
    expect(hydrated).toHaveLength(2);
    expect(
      deriveDevicePlacementsFromSource(hydrated, 8, "tablet", OFFICE_WIDGET_META_BY_ID),
    ).toHaveLength(2);
    expect(BUILTIN_PROJECT_WIDGET_CATALOG.length).toBeGreaterThanOrEqual(8);
  });

  it("preserves explicit empty device arrays when normalizing or removing the last tile", () => {
    const emptyMobileScope = {
      desktop: DEFAULT_OFFICE_DEVICE_LAYOUTS.desktop.slice(0, 1),
      tablet: DEFAULT_OFFICE_DEVICE_LAYOUTS.tablet.slice(0, 1),
      mobile: [],
    };
    const normalized = normalizeScopeDeviceLayouts(
      emptyMobileScope,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
    );
    expect(normalized.mobile).toEqual([]);
    expect(normalized.desktop).toHaveLength(1);

    const singleTileScope = {
      desktop: DEFAULT_OFFICE_DEVICE_LAYOUTS.desktop.slice(0, 2),
      tablet: DEFAULT_OFFICE_DEVICE_LAYOUTS.tablet.slice(0, 2),
      mobile: [
        {
          id: "only-mob",
          widgetId: "office-orchestrator",
          x: 1,
          y: 1,
          w: 2,
          h: 2,
          order: 0,
        },
      ],
    };
    const emptied = removeTileFromScopeLayouts(
      singleTileScope,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      { tileId: "only-mob" },
      "mobile",
    );
    const afterRemove = normalizeScopeDeviceLayouts(
      emptied,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
    );
    expect(afterRemove.mobile).toEqual([]);
    expect(afterRemove.desktop).toHaveLength(2);
  });

  it("applies explicit desktop coordinates without leaking them into tablet/mobile on --device all", () => {
    const baseScope = {
      gridVersion: 2 as const,
      desktop: [
        { id: "base-d", widgetId: "office-orchestrator", x: 1, y: 1, w: 8, h: 4, order: 0 },
      ],
      tablet: [
        { id: "base-t", widgetId: "office-orchestrator", x: 1, y: 1, w: 12, h: 4, order: 0 },
      ],
      mobile: [
        { id: "base-m", widgetId: "office-orchestrator", x: 1, y: 1, w: 4, h: 4, order: 0 },
      ],
    };
    const updated = addWidgetToScopeLayouts(
      baseScope,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
      "office-notes",
      { device: "all", tileId: "t-notes", x: 9, y: 1, w: 8, h: 4 },
    );
    const desktopTile = updated.desktop?.find((t) => t.id === "t-notes");
    const tabletTile = updated.tablet?.find((t) => t.id === "t-notes");
    const mobileTile = updated.mobile?.find((t) => t.id === "t-notes");

    expect(desktopTile).toMatchObject({ x: 9, y: 1, w: 8, h: 4 });
    expect(tabletTile).toMatchObject({ x: 1, y: 5, w: 6, h: 4 });
    expect(mobileTile).toMatchObject({ x: 1, y: 5, w: 4, h: 4 });
  });

  it("migrates legacy v1 layouts to v2 idempotently without double-scaling on repeated normalize calls", () => {
    const legacyV1 = {
      desktop: [
        { id: "a", widgetId: "office-orchestrator", x: 1, y: 1, w: 4, h: 2, order: 0 },
        { id: "b", widgetId: "office-projects", x: 5, y: 1, w: 4, h: 2, order: 1 },
      ],
    };
    const once = normalizeScopeDeviceLayouts(
      legacyV1,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
    );
    expect(once.gridVersion).toBe(2);
    expect(once.desktop).toEqual([
      { id: "a", widgetId: "office-orchestrator", x: 1, y: 1, w: 8, h: 4, order: 0 },
      { id: "b", widgetId: "office-projects", x: 9, y: 1, w: 8, h: 4, order: 1 },
    ]);

    const twice = normalizeScopeDeviceLayouts(
      once,
      DEFAULT_OFFICE_DEVICE_LAYOUTS,
      OFFICE_WIDGET_META_BY_ID,
    );
    expect(twice).toEqual(once);
  });

  it("validates Bento media URLs strictly against unsafe schemes, SVG data URIs, and traversal", () => {
    expect(isSafeBentoMediaUrl("https://example.com/cover.png", { allowExternalHttp: true })).toBe(true);
    expect(isSafeBentoMediaUrl("http://localhost:3000/bg.mp4", { allowExternalHttp: true })).toBe(true);
    expect(isSafeBentoMediaUrl("https://example.com/a.png", { allowExternalHttp: false })).toBe(false);
    expect(isSafeBentoMediaUrl("/api/v1/settings/themes/bento-media/background?v=123")).toBe(true);
    expect(isSafeBentoMediaUrl("/api/v1/settings/themes/../secret.png")).toBe(false);
    expect(isSafeBentoMediaUrl("/api/v1/settings/themes/%2e%2e/secret.png")).toBe(false);
    expect(isSafeBentoMediaUrl('"/api/v1/settings/themes/x"')).toBe(false);
    expect(isSafeBentoMediaUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isSafeBentoMediaUrl("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(isSafeBentoMediaUrl(`data:image/png;base64,${"A".repeat(131_072)}`)).toBe(false);
    expect(isSafeBentoMediaUrl("javascript:alert(1)", { allowExternalHttp: true })).toBe(false);
    expect(isSafeBentoMediaUrl("file:///etc/passwd", { allowExternalHttp: true })).toBe(false);
  });

  it("emits plugin-auto tiles on projects where a plugin's explicit bentoWidget does not apply", () => {
    const items = buildPluginBentoWidgetCatalogMeta({
      scope: "project",
      projectId: "proj_b",
      plugins: [
        {
          pluginId: "radar",
          pluginLabel: "Radar",
          bentoWidgets: [
            {
              id: "radar-alpha",
              title: "Radar Alpha",
              scopes: ["project"],
              projectIds: ["proj_a"],
            },
          ],
          navPanels: [{ id: "main", title: "Radar Panel", path: "main" }],
        },
      ],
    });
    expect(items.map((item) => item.id)).toEqual(["plugin-auto:radar:main"]);
    expect(items[0]).toMatchObject({
      source: "plugin-auto",
      openTarget: "/plugins/radar/main",
    });
  });
});
