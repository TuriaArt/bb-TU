import { PROJECT_WIDGET_META_BY_ID } from "./catalogs.js";
import {
  autoLayoutMobileByPriority,
  clampTileCols,
  clampTileRows,
  hydratePlacements2D,
} from "./grid-math.js";
import {
  BENTO_GRID_VERSION,
  getColsForDevice,
  type BentoDeviceLayoutsMap,
  type BentoDeviceProfile,
  type BentoProjectPresetId,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
  type HydratedBentoTilePlacement,
} from "./types.js";

export interface BentoProjectPresetTileSpec {
  widgetId: string;
  wDesktop: number;
  h: number;
}

export interface BentoProjectPresetSpec {
  id: BentoProjectPresetId;
  label: string;
  description: string;
  icon: string;
  tiles: readonly BentoProjectPresetTileSpec[];
}

export const BENTO_PROJECT_PRESET_SPECS: readonly BentoProjectPresetSpec[] = [
  {
    id: "code",
    label: "Код",
    description: "Оркестратор, сессии, пульс и плагины для разработки",
    icon: "Code",
    tiles: [
      { widgetId: "project-orchestrator", wDesktop: 4, h: 2 },
      { widgetId: "project-sessions", wDesktop: 4, h: 2 },
      { widgetId: "project-pulse", wDesktop: 4, h: 2 },
      { widgetId: "project-plugins", wDesktop: 4, h: 1 },
      { widgetId: "project-quick-actions", wDesktop: 4, h: 1 },
    ],
  },
  {
    id: "ops",
    label: "Дело",
    description: "Фокус на координации, оркестраторе и входящем пульсе",
    icon: "Zap",
    tiles: [
      { widgetId: "project-orchestrator", wDesktop: 5, h: 2 },
      { widgetId: "project-pulse", wDesktop: 3, h: 2 },
      { widgetId: "project-sessions", wDesktop: 5, h: 2 },
      { widgetId: "project-quick-actions", wDesktop: 3, h: 2 },
    ],
  },
  {
    id: "studio",
    label: "Студия",
    description: "Крупные сессии и инструменты плагинов для креатива",
    icon: "Palette",
    tiles: [
      { widgetId: "project-sessions", wDesktop: 5, h: 2 },
      { widgetId: "project-orchestrator", wDesktop: 3, h: 2 },
      { widgetId: "project-plugins", wDesktop: 5, h: 2 },
      { widgetId: "project-quick-actions", wDesktop: 3, h: 2 },
    ],
  },
  {
    id: "hybrid",
    label: "Гибрид",
    description: "Полный кабинет: оркестратор, сессии, пульс, плагины и действия",
    icon: "Layers",
    tiles: [
      { widgetId: "project-orchestrator", wDesktop: 4, h: 2 },
      { widgetId: "project-sessions", wDesktop: 4, h: 2 },
      { widgetId: "project-plugins", wDesktop: 4, h: 2 },
      { widgetId: "project-pulse", wDesktop: 4, h: 2 },
      { widgetId: "project-quick-actions", wDesktop: 4, h: 1 },
    ],
  },
];

export function resolveBentoProjectPreset(
  presetId: BentoProjectPresetId,
): BentoProjectPresetSpec {
  return (
    BENTO_PROJECT_PRESET_SPECS.find((preset) => preset.id === presetId) ??
    BENTO_PROJECT_PRESET_SPECS[0]!
  );
}

export function buildProjectPresetPlacementsForDevice(
  presetId: BentoProjectPresetId,
  device: BentoDeviceProfile,
  widgetsById: ReadonlyMap<
    string,
    Partial<BentoWidgetSizingMeta>
  > = PROJECT_WIDGET_META_BY_ID,
): HydratedBentoTilePlacement[] {
  const preset = resolveBentoProjectPreset(presetId);
  if (device === "mobile") {
    const mobileRaw: BentoTilePlacement[] = [];
    for (const spec of preset.tiles) {
      const meta = widgetsById.get(spec.widgetId);
      if (!meta || meta.mobilePriority === "hidden") continue;
      mobileRaw.push({
        id: `tile-${preset.id}-${spec.widgetId}`,
        widgetId: spec.widgetId,
        w: meta.mobileSize?.[0] ?? 4,
        h: meta.mobileSize?.[1] ?? clampTileRows(spec.h * 2, meta.minRows ?? 1),
        order: mobileRaw.length,
      });
    }
    return autoLayoutMobileByPriority(mobileRaw, widgetsById, {
      byPriority: true,
      preserveSizes: false,
    });
  }

  const cols = getColsForDevice(device);
  const scale = cols / 8;
  const raw: BentoTilePlacement[] = [];
  for (const spec of preset.tiles) {
    const meta = widgetsById.get(spec.widgetId);
    if (!meta) continue;
    const minCols = Math.min(meta.minCols ?? 1, cols);
    const scaledW =
      device === "tablet" && spec.wDesktop >= 5
        ? Math.floor(spec.wDesktop * scale)
        : Math.round(spec.wDesktop * scale);
    raw.push({
      id: `tile-${preset.id}-${spec.widgetId}`,
      widgetId: spec.widgetId,
      w: clampTileCols(scaledW, cols, minCols),
      h: clampTileRows(spec.h * 2, meta.minRows ?? 1),
      order: raw.length,
    });
  }
  return hydratePlacements2D(raw, cols);
}

export function buildProjectPresetDeviceLayouts(
  presetId: BentoProjectPresetId,
  widgetsById: ReadonlyMap<
    string,
    Partial<BentoWidgetSizingMeta>
  > = PROJECT_WIDGET_META_BY_ID,
): BentoDeviceLayoutsMap {
  return {
    gridVersion: BENTO_GRID_VERSION,
    mobile: buildProjectPresetPlacementsForDevice(
      presetId,
      "mobile",
      widgetsById,
    ),
    tablet: buildProjectPresetPlacementsForDevice(
      presetId,
      "tablet",
      widgetsById,
    ),
    desktop: buildProjectPresetPlacementsForDevice(
      presetId,
      "desktop",
      widgetsById,
    ),
  };
}
