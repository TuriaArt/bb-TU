export type BentoScope = "office" | "project" | "session";

export type BentoDeviceProfile = "mobile" | "tablet" | "desktop";

export const BENTO_DEVICE_PROFILES: readonly BentoDeviceProfile[] = [
  "mobile",
  "tablet",
  "desktop",
];

export const BENTO_GRID_VERSION = 2;

export const BENTO_DEVICE_COLS: Readonly<Record<BentoDeviceProfile, number>> = {
  mobile: 4,
  tablet: 12,
  desktop: 16,
};

export type BentoLegacyTier = "xs4" | "sm6" | "md8" | "lg10" | "xl12";

export type BentoMobilePriority = 1 | 2 | 3 | 4 | "hidden";

export type BentoWidgetSize = readonly [number, number];

export interface BentoTilePlacement {
  id: string;
  widgetId: string;
  x?: number;
  y?: number;
  w: number;
  h: number;
  order: number;
}

export interface HydratedBentoTilePlacement extends BentoTilePlacement {
  x: number;
  y: number;
}

export interface BentoScopeLayouts {
  gridVersion?: 1 | 2;
  mobile?: BentoTilePlacement[];
  tablet?: BentoTilePlacement[];
  desktop?: BentoTilePlacement[];
  xs4?: BentoTilePlacement[];
  sm6?: BentoTilePlacement[];
  md8?: BentoTilePlacement[];
  lg10?: BentoTilePlacement[];
  xl12?: BentoTilePlacement[];
}

export function scalePlacementV1ToV2(
  placement: BentoTilePlacement,
): BentoTilePlacement {
  return {
    ...placement,
    w: placement.w * 2,
    h: placement.h * 2,
    ...(typeof placement.x === "number" && Number.isFinite(placement.x)
      ? { x: (Math.max(1, Math.floor(placement.x)) - 1) * 2 + 1 }
      : {}),
    ...(typeof placement.y === "number" && Number.isFinite(placement.y)
      ? { y: (Math.max(1, Math.floor(placement.y)) - 1) * 2 + 1 }
      : {}),
  };
}

export type BentoDeviceLayoutsMap = Record<
  BentoDeviceProfile,
  HydratedBentoTilePlacement[]
> & {
  gridVersion?: 1 | 2;
};

export type BentoLayoutState = Record<string, BentoScopeLayouts>;

export type BentoProjectPresetId = "code" | "ops" | "studio" | "hybrid";

export interface BentoWidgetCatalogMeta {
  id: string;
  pluginId?: string;
  title: string;
  description?: string;
  icon: string;
  scopes: readonly BentoScope[];
  sizes: readonly BentoWidgetSize[];
  minCols: number;
  minRows?: number;
  openTarget?: string;
  frameless?: boolean;
  allowMultiple?: boolean;
  mobilePriority?: BentoMobilePriority;
  mobileSize?: readonly [number, number];
  projectIds?: readonly string[];
}

export type BentoWidgetSizingMeta = Pick<
  BentoWidgetCatalogMeta,
  | "minCols"
  | "minRows"
  | "mobilePriority"
  | "mobileSize"
  | "allowMultiple"
  | "sizes"
>;

export interface BentoPluginWidgetDescriptor {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  scopes: readonly BentoScope[];
  projectIds?: readonly string[];
  sizes?: readonly BentoWidgetSize[];
  minCols?: number;
  minRows?: number;
  mobilePriority?: BentoMobilePriority;
  mobileSize?: readonly [number, number];
  openTarget?: string;
}

export interface BentoPluginNavPanelDescriptor {
  id: string;
  title: string;
  icon?: string;
  path: string;
  hideFromNavigation?: boolean;
}

export interface BentoPluginCatalogSource {
  pluginId: string;
  pluginLabel: string;
  pluginIcon?: string;
  bentoWidgets?: readonly BentoPluginWidgetDescriptor[];
  navPanels?: readonly BentoPluginNavPanelDescriptor[];
}

export interface BentoPluginCatalogItem extends BentoWidgetCatalogMeta {
  source: "plugin" | "plugin-auto";
}

export const OFFICE_SCOPE_KEY = "office";

export function getProjectScopeKey(projectId: string): string {
  return `project:${projectId}`;
}

export function getDeviceProfileForWidth(width: number): BentoDeviceProfile {
  if (!Number.isFinite(width) || width < 640) return "mobile";
  if (width < 1180) return "tablet";
  return "desktop";
}

export function getColsForDevice(device: BentoDeviceProfile): number {
  return BENTO_DEVICE_COLS[device];
}

export function getGapForDevice(device: BentoDeviceProfile): number {
  return device === "mobile" ? 10 : 12;
}
