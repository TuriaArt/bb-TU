import {
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  clampPlacementsForCols,
  clampTileCols,
  clampTileRows,
  clampTileX,
  clampTileY,
  hydratePlacements2D,
  sortPlacements,
} from "./grid-math.js";
import {
  BENTO_GRID_VERSION,
  getColsForDevice,
  scalePlacementV1ToV2,
  type BentoDeviceLayoutsMap,
  type BentoDeviceProfile,
  type BentoLayoutState,
  type BentoScopeLayouts,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
  type HydratedBentoTilePlacement,
} from "./types.js";

function scalePlacementsWidth(
  placements: readonly BentoTilePlacement[],
  fromCols: number,
  toCols: number,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): BentoTilePlacement[] {
  const safeFrom = Math.max(1, fromCols);
  const safeTo = Math.max(1, toCols);
  return sortPlacements(placements).map((placement) => {
    const meta = widgetsById.get(placement.widgetId);
    const minCols = Math.min(meta?.minCols ?? 1, safeTo);
    const minRows = meta?.minRows ?? 1;
    const scaledW = clampTileCols(
      Math.round((placement.w * safeTo) / safeFrom),
      safeTo,
      minCols,
    );
    return {
      ...placement,
      x: undefined,
      y: undefined,
      w: scaledW,
      h: clampTileRows(placement.h, minRows),
    };
  });
}

function asSizingMap(
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): ReadonlyMap<string, Pick<BentoWidgetSizingMeta, "minCols" | "minRows">> {
  const map = new Map<
    string,
    Pick<BentoWidgetSizingMeta, "minCols" | "minRows">
  >();
  for (const [id, meta] of widgetsById) {
    map.set(id, {
      minCols: meta.minCols ?? 1,
      minRows: meta.minRows ?? 1,
    });
  }
  return map;
}

function nonEmpty(
  value: readonly BentoTilePlacement[] | undefined,
): readonly BentoTilePlacement[] | undefined {
  return value && value.length > 0 ? value : undefined;
}

export function deriveDevicePlacementsFromSource(
  sourcePlacements: readonly BentoTilePlacement[],
  sourceCols: number,
  targetDevice: BentoDeviceProfile,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): HydratedBentoTilePlacement[] {
  if (sourcePlacements.length === 0) return [];
  if (targetDevice === "mobile") {
    const mobileCandidates = sortPlacements(sourcePlacements).filter(
      (placement) =>
        widgetsById.get(placement.widgetId)?.mobilePriority !== "hidden",
    );
    const listToPack =
      mobileCandidates.length > 0
        ? mobileCandidates
        : sortPlacements(sourcePlacements);
    return autoLayoutMobileByPriority(listToPack, widgetsById, {
      byPriority: true,
      preserveSizes: false,
    });
  }

  const targetCols = getColsForDevice(targetDevice);
  const scaled = scalePlacementsWidth(
    sourcePlacements,
    sourceCols,
    targetCols,
    widgetsById,
  );
  return autoLayoutPlacements(scaled, asSizingMap(widgetsById), targetCols);
}

export function normalizeScopeDeviceLayouts(
  rawScope: BentoScopeLayouts | undefined,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): BentoDeviceLayoutsMap {
  const desktopCols = getColsForDevice("desktop");
  const tabletCols = getColsForDevice("tablet");
  const mobileCols = getColsForDevice("mobile");

  if (!rawScope) {
    return {
      gridVersion: BENTO_GRID_VERSION,
      mobile: clampPlacementsForCols(defaultLayouts.mobile, mobileCols, asSizingMap(widgetsById)),
      tablet: clampPlacementsForCols(defaultLayouts.tablet, tabletCols, asSizingMap(widgetsById)),
      desktop: clampPlacementsForCols(defaultLayouts.desktop, desktopCols, asSizingMap(widgetsById)),
    };
  }

  const isLegacyV1 = rawScope.gridVersion !== BENTO_GRID_VERSION;
  const upgrade = (list: readonly BentoTilePlacement[] | undefined) =>
    list
      ? isLegacyV1
        ? list.map(scalePlacementV1ToV2)
        : list
      : undefined;

  const sizing = asSizingMap(widgetsById);
  const rawDesktop = upgrade(rawScope.desktop);
  const rawTablet = upgrade(rawScope.tablet);
  const rawMobile = upgrade(rawScope.mobile);
  const hasExplicitDesktop = Array.isArray(rawDesktop);
  const hasExplicitTablet = Array.isArray(rawTablet);
  const hasExplicitMobile = Array.isArray(rawMobile);
  const legacyMd8 = upgrade(nonEmpty(rawScope.md8));
  const legacyLg10 = upgrade(nonEmpty(rawScope.lg10));
  const legacyXl12 = upgrade(nonEmpty(rawScope.xl12));
  const legacySm6 = upgrade(nonEmpty(rawScope.sm6));
  const legacyXs4 = upgrade(nonEmpty(rawScope.xs4));

  const hasAny =
    hasExplicitDesktop ||
    hasExplicitTablet ||
    hasExplicitMobile ||
    Boolean(legacyMd8 ?? legacyLg10 ?? legacyXl12 ?? legacySm6 ?? legacyXs4);

  if (!hasAny) {
    return {
      gridVersion: BENTO_GRID_VERSION,
      mobile: clampPlacementsForCols(defaultLayouts.mobile, mobileCols, sizing),
      tablet: clampPlacementsForCols(defaultLayouts.tablet, tabletCols, sizing),
      desktop: clampPlacementsForCols(defaultLayouts.desktop, desktopCols, sizing),
    };
  }

  const nonEmptyTablet = nonEmpty(rawTablet);
  const nonEmptyMobile = nonEmpty(rawMobile);

  let desktop: HydratedBentoTilePlacement[];
  if (hasExplicitDesktop) {
    desktop = clampPlacementsForCols(rawDesktop!, desktopCols, sizing);
  } else if (legacyMd8) {
    desktop = clampPlacementsForCols(legacyMd8, desktopCols, sizing);
  } else if (legacyLg10) {
    desktop = deriveDevicePlacementsFromSource(legacyLg10, 20, "desktop", widgetsById);
  } else if (legacyXl12) {
    desktop = deriveDevicePlacementsFromSource(legacyXl12, 24, "desktop", widgetsById);
  } else if (nonEmptyTablet) {
    desktop = deriveDevicePlacementsFromSource(nonEmptyTablet, tabletCols, "desktop", widgetsById);
  } else if (legacySm6) {
    desktop = deriveDevicePlacementsFromSource(legacySm6, tabletCols, "desktop", widgetsById);
  } else if (nonEmptyMobile) {
    desktop = deriveDevicePlacementsFromSource(nonEmptyMobile, mobileCols, "desktop", widgetsById);
  } else if (legacyXs4) {
    desktop = deriveDevicePlacementsFromSource(legacyXs4, 8, "desktop", widgetsById);
  } else {
    desktop = [];
  }

  let tablet: HydratedBentoTilePlacement[];
  if (hasExplicitTablet) {
    tablet = clampPlacementsForCols(rawTablet!, tabletCols, sizing);
  } else if (legacySm6) {
    tablet = clampPlacementsForCols(legacySm6, tabletCols, sizing);
  } else {
    tablet = deriveDevicePlacementsFromSource(desktop, desktopCols, "tablet", widgetsById);
  }

  let mobile: HydratedBentoTilePlacement[];
  if (hasExplicitMobile) {
    mobile = clampPlacementsForCols(rawMobile!, mobileCols, sizing);
  } else if (legacyXs4) {
    const migratedFromXs4 = sortPlacements(legacyXs4).map((placement) => ({
      ...placement,
      x: undefined,
      y: undefined,
      w: clampTileCols(Math.round(placement.w / 2), mobileCols, 1),
      h: clampTileRows(
        placement.h,
        widgetsById.get(placement.widgetId)?.minRows ?? 1,
      ),
    }));
    mobile = autoLayoutMobileByPriority(migratedFromXs4, widgetsById, {
      byPriority: false,
      preserveSizes: true,
    });
  } else {
    mobile = deriveDevicePlacementsFromSource(desktop, desktopCols, "mobile", widgetsById);
  }

  return { gridVersion: BENTO_GRID_VERSION, mobile, tablet, desktop };
}

export function addWidgetToScopeLayouts(
  currentScope: BentoScopeLayouts | undefined,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  widgetId: string,
  options?: {
    device?: BentoDeviceProfile | "all";
    w?: number;
    h?: number;
    x?: number;
    y?: number;
    tileId?: string;
  },
): BentoScopeLayouts {
  const normalized = normalizeScopeDeviceLayouts(
    currentScope,
    defaultLayouts,
    widgetsById,
  );
  const targetDevice = options?.device ?? "all";
  const meta = widgetsById.get(widgetId);
  const allowMultiple = meta?.allowMultiple === true;
  const defaultSize = meta?.sizes?.[0] ?? [4, 2];
  const minCols = meta?.minCols ?? 2;
  const minRows = meta?.minRows ?? 1;
  const baseTileId =
    options?.tileId ??
    `tile-${widgetId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  const devicesToUpdate: BentoDeviceProfile[] =
    targetDevice === "all" ? ["desktop", "tablet", "mobile"] : [targetDevice];

  const nextScope: BentoDeviceLayoutsMap = {
    mobile: [...normalized.mobile],
    tablet: [...normalized.tablet],
    desktop: [...normalized.desktop],
  };

  for (const device of devicesToUpdate) {
    const currentList = nextScope[device];
    if (
      !allowMultiple &&
      currentList.some((placement) => placement.widgetId === widgetId)
    ) {
      continue;
    }

    if (targetDevice === "all" && device === "mobile" && meta?.mobilePriority === "hidden") {
      continue;
    }

    const cols = getColsForDevice(device);
    const tileId =
      targetDevice === "all" ? baseTileId : `${baseTileId}-${device}`;
    const isSingleTarget = targetDevice !== "all";

    if (device === "mobile") {
      const mobileCols = getColsForDevice("mobile");
      const targetW =
        isSingleTarget && options?.w !== undefined
          ? clampTileCols(options.w, mobileCols, 1)
          : meta?.mobileSize
            ? clampTileCols(meta.mobileSize[0], mobileCols, 1)
            : mobileCols;
      const targetH =
        options?.h !== undefined
          ? clampTileRows(options.h, minRows)
          : meta?.mobileSize
            ? clampTileRows(meta.mobileSize[1], minRows)
            : clampTileRows(defaultSize[1], minRows);

      if (isSingleTarget && options?.x !== undefined && options?.y !== undefined) {
        nextScope.mobile = hydratePlacements2D(
          [
            ...currentList,
            {
              id: tileId,
              widgetId,
              x: clampTileX(options.x, targetW, mobileCols),
              y: clampTileY(options.y),
              w: targetW,
              h: targetH,
              order: currentList.length,
            },
          ],
          mobileCols,
        );
      } else {
        nextScope.mobile = autoLayoutMobileByPriority(
          [
            ...currentList,
            {
              id: tileId,
              widgetId,
              w: targetW,
              h: targetH,
              order: currentList.length,
            },
          ],
          widgetsById,
          { byPriority: true, preserveSizes: true },
        );
      }
      continue;
    }

    const applyExplicitCoords = isSingleTarget || device === "desktop";
    const desktopCols = getColsForDevice("desktop");
    const tabletCols = getColsForDevice("tablet");
    const preferredW =
      options?.w !== undefined
        ? !isSingleTarget && device === "tablet"
          ? Math.round((options.w * tabletCols) / desktopCols)
          : options.w
        : device === "tablet"
          ? Math.round((defaultSize[0] * tabletCols) / desktopCols)
          : defaultSize[0];
    const targetW = clampTileCols(preferredW, cols, Math.min(minCols, cols));
    const targetH = clampTileRows(options?.h ?? defaultSize[1], minRows);
    nextScope[device] = hydratePlacements2D(
      [
        ...currentList,
        {
          id: tileId,
          widgetId,
          ...(applyExplicitCoords && options?.x !== undefined
            ? { x: clampTileX(options.x, targetW, cols) }
            : {}),
          ...(applyExplicitCoords && options?.y !== undefined
            ? { y: clampTileY(options.y) }
            : {}),
          w: targetW,
          h: targetH,
          order: currentList.length,
        },
      ],
      cols,
    );
  }

  return { gridVersion: BENTO_GRID_VERSION, ...nextScope };
}

export function removeTileFromScopeLayouts(
  currentScope: BentoScopeLayouts | undefined,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  target: { tileId?: string; widgetId?: string },
  device: BentoDeviceProfile | "all",
): BentoScopeLayouts {
  const normalized = normalizeScopeDeviceLayouts(
    currentScope,
    defaultLayouts,
    widgetsById,
  );
  const devices: BentoDeviceProfile[] =
    device === "all" ? ["desktop", "tablet", "mobile"] : [device];
  const nextScope: BentoDeviceLayoutsMap = {
    mobile: [...normalized.mobile],
    tablet: [...normalized.tablet],
    desktop: [...normalized.desktop],
  };

  for (const dev of devices) {
    nextScope[dev] = nextScope[dev]
      .filter((placement) => {
        if (target.tileId !== undefined && placement.id === target.tileId) {
          return false;
        }
        if (target.widgetId !== undefined && placement.widgetId === target.widgetId) {
          return false;
        }
        return true;
      })
      .map((placement, index) => ({ ...placement, order: index }));
  }

  return { gridVersion: BENTO_GRID_VERSION, ...nextScope };
}

export function updateSingleDevicePlacements(
  state: BentoLayoutState,
  scopeKey: string,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  device: BentoDeviceProfile,
  nextPlacements: BentoTilePlacement[],
): BentoLayoutState {
  const normalized = normalizeScopeDeviceLayouts(
    state[scopeKey],
    defaultLayouts,
    widgetsById,
  );
  const cols = getColsForDevice(device);
  const hydrated = hydratePlacements2D(
    nextPlacements.map((placement, index) => ({
      ...placement,
      order: index,
    })),
    cols,
  );
  return {
    ...state,
    [scopeKey]: {
      gridVersion: BENTO_GRID_VERSION,
      mobile: normalized.mobile,
      tablet: normalized.tablet,
      desktop: normalized.desktop,
      [device]: hydrated,
    },
  };
}
