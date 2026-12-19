export type WallpaperKind =
  | "none"
  | "mesh"
  | "image"
  | "video"
  | "aurora"
  | "particles"
  | "matrix"
  | "waves"
  | "starfield"
  | "grid";

export type AnimatedWallpaperKind =
  | "aurora"
  | "particles"
  | "matrix"
  | "waves"
  | "starfield"
  | "grid";

export type ThemePowerMode = "auto" | "eco" | "full";

export function isAnimatedWallpaperKind(
  kind: string,
): kind is AnimatedWallpaperKind {
  return (
    kind === "aurora" ||
    kind === "particles" ||
    kind === "matrix" ||
    kind === "waves" ||
    kind === "starfield" ||
    kind === "grid"
  );
}

export type MeshColors = [string, string, string, string];

export interface ThemeBuilderConfig {
  mode: "dark" | "light";
  background: string;
  sidebar: string;
  surface: string;
  accent: string;
  foreground: string;
  wallpaperKind: WallpaperKind;
  wallpaperUrl: string | null;
  wallpaperOpacity: number;
  surfaceOpacity: number;
  backdropBlur: number;
  radiusRem: number;
  meshColors: MeshColors;
  meshSeed: number;
  meshGrain: number;
  animDensity: number;
  animSize: number;
  animSpeed: number;
  animColor: string | null;
  powerMode: ThemePowerMode;
}

export interface ThemeBuilderPreset {
  id: string;
  name: string;
  description: string;
  config: ThemeBuilderConfig;
}

export const DEFAULT_MESH_COLORS: MeshColors = [
  "#101820",
  "#354b60",
  "#7394ac",
  "#b8d0de",
];

export const DEFAULT_THEME_BUILDER_CONFIG: ThemeBuilderConfig = {
  mode: "dark",
  background: "#14151a",
  sidebar: "#1a1c23",
  surface: "#22252f",
  accent: "#7c8cff",
  foreground: "#e5e7ef",
  wallpaperKind: "none",
  wallpaperUrl: null,
  wallpaperOpacity: 55,
  surfaceOpacity: 82,
  backdropBlur: 0,
  radiusRem: 0.625,
  meshColors: DEFAULT_MESH_COLORS,
  meshSeed: 42,
  meshGrain: 18,
  animDensity: 55,
  animSize: 1.2,
  animSpeed: 1,
  animColor: null,
  powerMode: "auto",
};

export const THEME_BUILDER_PRESETS: readonly ThemeBuilderPreset[] = [
  {
    id: "volt-obsidian",
    name: "Volt Obsidian",
    description: "Угольный чёрный с кислотно-лаймовым акцентом",
    config: {
      mode: "dark",
      background: "#0a0a0a",
      sidebar: "#131517",
      surface: "#1c1e22",
      accent: "#c7ff2e",
      foreground: "#f7f7f1",
      wallpaperKind: "none",
      wallpaperUrl: null,
      wallpaperOpacity: 45,
      surfaceOpacity: 86,
      backdropBlur: 0,
      radiusRem: 0.85,
      meshColors: ["#0a0a0a", "#1c1e22", "#6f7780", "#c7ff2e"],
      meshSeed: 17,
      meshGrain: 16,
      animDensity: 55,
      animSize: 1.2,
      animSpeed: 1,
      animColor: null,
      powerMode: "auto",
    },
  },
  {
    id: "flame",
    name: "Пламя",
    description: "Тёплый графит с неоново-оранжевым свечением",
    config: {
      mode: "dark",
      background: "#120e0c",
      sidebar: "#1c1714",
      surface: "#2b2420",
      accent: "#ff6e19",
      foreground: "#f6ede6",
      wallpaperKind: "mesh",
      wallpaperUrl: null,
      wallpaperOpacity: 82,
      surfaceOpacity: 74,
      backdropBlur: 0,
      radiusRem: 0.75,
      meshColors: ["#120e0c", "#6e2500", "#ff6e19", "#ffbe99"],
      meshSeed: 29,
      meshGrain: 24,
      animDensity: 55,
      animSize: 1.2,
      animSpeed: 1,
      animColor: null,
      powerMode: "auto",
    },
  },
  {
    id: "sage-forest",
    name: "Шалфей",
    description: "Глубокий хвойно-шалфейный с природной мягкостью",
    config: {
      mode: "dark",
      background: "#141a12",
      sidebar: "#1e271b",
      surface: "#2c3826",
      accent: "#a8ba96",
      foreground: "#edf2e7",
      wallpaperKind: "mesh",
      wallpaperUrl: null,
      wallpaperOpacity: 85,
      surfaceOpacity: 74,
      backdropBlur: 0,
      radiusRem: 0.75,
      meshColors: ["#141a12", "#2f4028", "#687c58", "#c2ccb6"],
      meshSeed: 64,
      meshGrain: 22,
      animDensity: 55,
      animSize: 1.2,
      animSpeed: 1,
      animColor: null,
      powerMode: "auto",
    },
  },
  {
    id: "arctic-mesh",
    name: "Arctic Mesh",
    description: "Стальной синий меш-градиент с матовым стеклом",
    config: {
      mode: "dark",
      background: "#0d1620",
      sidebar: "#162433",
      surface: "#22364a",
      accent: "#88b4d4",
      foreground: "#f0f6fa",
      wallpaperKind: "mesh",
      wallpaperUrl: null,
      wallpaperOpacity: 92,
      surfaceOpacity: 74,
      backdropBlur: 0,
      radiusRem: 0.85,
      meshColors: ["#0d1620", "#2f4d68", "#7394ac", "#cde3f0"],
      meshSeed: 12,
      meshGrain: 24,
      animDensity: 55,
      animSize: 1.2,
      animSpeed: 1,
      animColor: null,
      powerMode: "auto",
    },
  },
  {
    id: "studio-lime",
    name: "Studio Lime",
    description: "Светлый минимализм с ярким лаймовым акцентом",
    config: {
      mode: "light",
      background: "#e7e8e3",
      sidebar: "#dcdfd8",
      surface: "#fafbf8",
      accent: "#d4f028",
      foreground: "#1b1d20",
      wallpaperKind: "none",
      wallpaperUrl: null,
      wallpaperOpacity: 55,
      surfaceOpacity: 88,
      backdropBlur: 0,
      radiusRem: 0.9,
      meshColors: ["#e7e8e3", "#d4f028", "#c9d0d6", "#ffffff"],
      meshSeed: 51,
      meshGrain: 14,
      animDensity: 55,
      animSize: 1.2,
      animSpeed: 1,
      animColor: null,
      powerMode: "auto",
    },
  },
  {
    id: "warm-aura",
    name: "Warm Aura",
    description: "Светлое стекло поверх янтарно-синего меш-градиента",
    config: {
      mode: "light",
      background: "#f4f2ee",
      sidebar: "#ebe8e2",
      surface: "#ffffff",
      accent: "#141416",
      foreground: "#18181b",
      wallpaperKind: "mesh",
      wallpaperUrl: null,
      wallpaperOpacity: 90,
      surfaceOpacity: 76,
      backdropBlur: 0,
      radiusRem: 0.9,
      meshColors: ["#f4f2ee", "#f0a43b", "#54779c", "#d96b27"],
      meshSeed: 83,
      meshGrain: 20,
      animDensity: 55,
      animSize: 1.2,
      animSpeed: 1,
      animColor: null,
      powerMode: "auto",
    },
  },
];

const THEME_BUILDER_META_PREFIX = "/* bb-theme-builder:";
const THEME_BUILDER_META_SUFFIX = "*/";

function sanitizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (/^#[0-9a-f]{6}$/iu.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-f]{3}$/iu.test(trimmed)) {
    const [, r, g, b] = trimmed.split("");
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = sanitizeHexColor(hex, "#000000").slice(1);
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function pickContrastText(bgHex: string): string {
  return relativeLuminance(bgHex) > 0.36 ? "#111318" : "#f8fafc";
}

function normalizeMeshColors(input: unknown): MeshColors {
  if (!Array.isArray(input) || input.length < 4) {
    return [...DEFAULT_MESH_COLORS] as MeshColors;
  }
  return [
    sanitizeHexColor(String(input[0] ?? ""), DEFAULT_MESH_COLORS[0]),
    sanitizeHexColor(String(input[1] ?? ""), DEFAULT_MESH_COLORS[1]),
    sanitizeHexColor(String(input[2] ?? ""), DEFAULT_MESH_COLORS[2]),
    sanitizeHexColor(String(input[3] ?? ""), DEFAULT_MESH_COLORS[3]),
  ];
}

function normalizeConfig(input: Partial<ThemeBuilderConfig>): ThemeBuilderConfig {
  const mode = input.mode === "light" ? "light" : "dark";
  const background = sanitizeHexColor(
    input.background ?? "",
    DEFAULT_THEME_BUILDER_CONFIG.background,
  );
  const sidebar = sanitizeHexColor(
    input.sidebar ?? "",
    DEFAULT_THEME_BUILDER_CONFIG.sidebar,
  );
  const surface = sanitizeHexColor(
    input.surface ?? "",
    DEFAULT_THEME_BUILDER_CONFIG.surface,
  );
  const accent = sanitizeHexColor(
    input.accent ?? "",
    DEFAULT_THEME_BUILDER_CONFIG.accent,
  );
  const foreground = sanitizeHexColor(
    input.foreground ?? "",
    DEFAULT_THEME_BUILDER_CONFIG.foreground,
  );
  const validKinds: readonly WallpaperKind[] = [
    "none",
    "mesh",
    "image",
    "video",
    "aurora",
    "particles",
    "matrix",
    "waves",
    "starfield",
    "grid",
  ];
  const wallpaperKind = validKinds.includes(input.wallpaperKind as WallpaperKind)
    ? (input.wallpaperKind as WallpaperKind)
    : "none";

  const powerMode: ThemePowerMode =
    input.powerMode === "eco" || input.powerMode === "full"
      ? input.powerMode
      : "auto";

  return {
    mode,
    background,
    sidebar,
    surface,
    accent,
    foreground,
    wallpaperKind,
    wallpaperUrl:
      typeof input.wallpaperUrl === "string" && input.wallpaperUrl.trim()
        ? input.wallpaperUrl.trim()
        : null,
    wallpaperOpacity: clamp(
      input.wallpaperOpacity ?? DEFAULT_THEME_BUILDER_CONFIG.wallpaperOpacity,
      10,
      100,
    ),
    surfaceOpacity: clamp(
      input.surfaceOpacity ?? DEFAULT_THEME_BUILDER_CONFIG.surfaceOpacity,
      25,
      100,
    ),
    backdropBlur: clamp(
      input.backdropBlur ?? DEFAULT_THEME_BUILDER_CONFIG.backdropBlur,
      0,
      32,
    ),
    radiusRem: clamp(
      input.radiusRem ?? DEFAULT_THEME_BUILDER_CONFIG.radiusRem,
      0,
      1.25,
    ),
    meshColors: normalizeMeshColors(input.meshColors),
    meshSeed: Math.floor(
      clamp(input.meshSeed ?? DEFAULT_THEME_BUILDER_CONFIG.meshSeed, 1, 9999),
    ),
    meshGrain: clamp(
      input.meshGrain ?? DEFAULT_THEME_BUILDER_CONFIG.meshGrain,
      0,
      60,
    ),
    animDensity: clamp(
      input.animDensity ?? DEFAULT_THEME_BUILDER_CONFIG.animDensity,
      10,
      100,
    ),
    animSize: clamp(
      input.animSize ?? DEFAULT_THEME_BUILDER_CONFIG.animSize,
      0.5,
      3,
    ),
    animSpeed: clamp(
      input.animSpeed ?? DEFAULT_THEME_BUILDER_CONFIG.animSpeed,
      0,
      2.5,
    ),
    animColor:
      typeof input.animColor === "string" && input.animColor.trim()
        ? sanitizeHexColor(input.animColor, accent)
        : null,
    powerMode,
  };
}

function seededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

export function buildMeshGradientBackground(
  meshColors: MeshColors,
  meshSeed: number,
): string {
  const rand = seededRandom(meshSeed);
  const spots: string[] = [];
  // 6 organic overlapping wide radial stops built from the 4 mesh colors.
  // Wide soft radii produce a velvety mesh gradient without full-screen CSS filter:blur().
  const order = [0, 1, 2, 3, 1, 2];
  for (let i = 0; i < order.length; i += 1) {
    const color = meshColors[order[i]];
    const x = Math.round(10 + rand() * 80);
    const y = Math.round(10 + rand() * 80);
    const rx = Math.round(58 + rand() * 42);
    const ry = Math.round(58 + rand() * 42);
    spots.push(
      `radial-gradient(${rx}% ${ry}% at ${x}% ${y}%, ${color} 0%, transparent 78%)`,
    );
  }
  return spots.join(", ");
}

export function parseThemeBuilderConfig(
  css: string | null | undefined,
): ThemeBuilderConfig | null {
  if (!css) return null;
  const start = css.indexOf(THEME_BUILDER_META_PREFIX);
  if (start === -1) return null;
  const end = css.indexOf(
    THEME_BUILDER_META_SUFFIX,
    start + THEME_BUILDER_META_PREFIX.length,
  );
  if (end === -1) return null;
  const raw = css
    .slice(start + THEME_BUILDER_META_PREFIX.length, end)
    .trim();
  try {
    const parsed = JSON.parse(raw) as Partial<ThemeBuilderConfig>;
    return normalizeConfig(parsed);
  } catch {
    return null;
  }
}

export function generateThemeCss(rawConfig: ThemeBuilderConfig): string {
  const config = normalizeConfig(rawConfig);
  const hasWallpaper =
    config.wallpaperKind !== "none" &&
    (config.wallpaperKind !== "image" && config.wallpaperKind !== "video"
      ? true
      : Boolean(config.wallpaperUrl));

  const primaryFg = pickContrastText(config.accent);
  const surfaceAlpha = hasWallpaper ? config.surfaceOpacity : 100;
  const bgExpr = hasWallpaper
    ? `color-mix(in srgb, ${config.background} ${surfaceAlpha}%, transparent)`
    : config.background;
  const sidebarExpr = hasWallpaper
    ? `color-mix(in srgb, ${config.sidebar} ${Math.min(100, surfaceAlpha + 4)}%, transparent)`
    : config.sidebar;
  const surfaceExpr = hasWallpaper
    ? `color-mix(in srgb, ${config.surface} ${Math.min(100, surfaceAlpha + 6)}%, transparent)`
    : config.surface;

  const metaComment = `${THEME_BUILDER_META_PREFIX} ${JSON.stringify(config)} ${THEME_BUILDER_META_SUFFIX}`;

  const isDark = config.mode === "dark";
  const glassBorderAlpha = isDark ? 9 : 14;
  const glassBorderHoverAlpha = isDark ? 15 : 20;
  const glassSpecularAlpha = isDark ? 0.08 : 0.35;
  const borderAlpha = isDark ? 9 : 14;
  const borderHairlineAlpha = isDark ? 10 : 16;
  const borderSeamAlpha = isDark ? 7 : 11;
  const sidebarBorderAlpha = isDark ? 8 : 13;
  const inputBorderAlpha = isDark ? 14 : 22;

  const isLiveWallpaper =
    isAnimatedWallpaperKind(config.wallpaperKind) ||
    config.wallpaperKind === "video";
  // Avoid combining live animated/video wallpapers with GPU-heavy backdrop-filter blur
  // unless the user explicitly opts into "full" power mode.
  const effectiveBlur =
    config.powerMode === "eco" ||
    (config.powerMode === "auto" && isLiveWallpaper)
      ? 0
      : config.backdropBlur;
  const blurDecl =
    effectiveBlur > 0
      ? `  backdrop-filter: blur(${effectiveBlur}px);\n  -webkit-backdrop-filter: blur(${effectiveBlur}px);`
      : `  backdrop-filter: none;\n  -webkit-backdrop-filter: none;`;
  const effectiveSurfaceAlpha =
    effectiveBlur === 0 && hasWallpaper
      ? Math.min(96, Math.max(surfaceAlpha, 80))
      : surfaceAlpha;

  const wallpaperRules = hasWallpaper
    ? `
html.bb-app-shell-root,
body.bb-app-shell {
  background-color: ${config.background} !important;
}

body.bb-app-shell #root {
  position: relative;
  z-index: 1;
  background-color: transparent !important;
}

.group\\/sidebar-wrapper {
  background-color: transparent !important;
  background-image: none !important;
}

[data-sidebar="inset"],
[data-sidebar="inset"]::before {
  background-color: transparent !important;
}

[data-sidebar="panel"],
[data-secondary-panel-island] {
  background-color: color-mix(in srgb, ${config.sidebar} ${effectiveSurfaceAlpha}%, transparent) !important;
${blurDecl}
  border-color: color-mix(in oklab, var(--ink) ${glassBorderAlpha}%, transparent) !important;
}

[data-thread-chat-island] {
  margin: 0;
  height: 100% !important;
  border: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  background: linear-gradient(
    90deg,
    transparent 0%,
    color-mix(in srgb, ${config.background} 74%, transparent) 16%,
    color-mix(in srgb, ${config.background} 90%, transparent) 30%,
    color-mix(in srgb, ${config.background} 90%, transparent) 70%,
    color-mix(in srgb, ${config.background} 74%, transparent) 84%,
    transparent 100%
  ) !important;
}

[data-thread-chat-island] [data-user-message-bubble] {
  background-color: color-mix(in oklab, var(--ink) ${isDark ? 5.5 : 4.5}%, transparent) !important;
  border-color: transparent !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

[data-header-pill] {
  background-color: color-mix(in srgb, ${config.surface} ${Math.min(94, effectiveSurfaceAlpha + 8)}%, transparent) !important;
  border-color: color-mix(in oklab, var(--ink) ${glassBorderAlpha}%, transparent) !important;
${blurDecl}
}

.bb-bento-compass {
  background-color: color-mix(in srgb, ${config.surface} ${Math.min(90, Math.max(64, effectiveSurfaceAlpha - 2))}%, transparent) !important;
  border-bottom-color: color-mix(in oklab, var(--ink) ${Math.max(6, glassBorderAlpha - 2)}%, transparent) !important;
${blurDecl}
}

.bb-bento-tile,
.bb-bento-popover {
  background-color: color-mix(in srgb, ${config.surface} ${Math.min(92, Math.max(68, effectiveSurfaceAlpha))}%, transparent) !important;
  border-color: color-mix(in oklab, var(--ink) ${glassBorderAlpha}%, transparent) !important;
${blurDecl}
  box-shadow: inset 0 1px 0 0 rgba(255, 255, 255, ${glassSpecularAlpha}), 0 8px 28px -12px rgba(0, 0, 0, 0.32) !important;
}

.bb-bento-tile:hover {
  border-color: color-mix(in oklab, var(--ink) ${glassBorderHoverAlpha}%, transparent) !important;
}

[data-sidebar="sidebar"],
[data-sidebar="collapsible-body"],
[data-sidebar="content"],
[data-sidebar-sticky-stack]::before,
[data-sidebar-sticky-stack] [data-sidebar-sticky-tier]::before,
[data-sidebar-sticky-stack] [data-sidebar-sticky-tier]::after {
  background-color: transparent !important;
}

[data-thread-composer-footer] {
  background: transparent !important;
}

[data-composer-box] {
  background-color: transparent !important;
}

[data-composer-box] [data-promptbox] {
  background-color: color-mix(in srgb, ${config.surface} ${Math.min(96, effectiveSurfaceAlpha + 12)}%, transparent) !important;
  border-color: color-mix(in oklab, var(--ink) ${glassBorderAlpha}%, transparent) !important;
${blurDecl}
}

[data-composer-box] [data-promptbox]:focus-within {
  border-color: color-mix(in oklab, ${config.accent} 58%, transparent) !important;
}

[data-slot="popover-content"],
[data-slot="dialog-content"],
[data-slot="dropdown-menu-content"] {
${blurDecl}
}

[data-user-message-bubble],
[data-timeline-card],
[data-code-block] {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border-color: color-mix(in oklab, var(--ink) ${glassBorderAlpha}%, transparent) !important;
}
`
    : "";

  return `${metaComment}
:root, .light, .dark {
  color-scheme: ${config.mode};
  --canvas: ${config.background};
  --ink: ${config.foreground};
  --background: ${bgExpr};
  --foreground: ${config.foreground};
  --card: ${surfaceExpr};
  --card-foreground: ${config.foreground};
  --popover: ${config.surface};
  --popover-foreground: ${config.foreground};
  --primary: ${config.accent};
  --primary-foreground: ${primaryFg};
  --secondary: ${surfaceExpr};
  --secondary-foreground: ${config.foreground};
  --accent: color-mix(in oklab, ${config.accent} 14%, ${config.surface});
  --accent-foreground: ${config.foreground};
  --muted: color-mix(in oklab, var(--ink) 10%, ${config.surface});
  --muted-foreground: color-mix(in oklab, var(--ink) 72%, ${config.background});
  --subtle-foreground: color-mix(in oklab, var(--ink) 56%, ${config.background});
  --readback-foreground: color-mix(in oklab, var(--ink) 64%, ${config.background});
  --timeline-accent: ${config.accent};
  --file-accent: ${config.accent};
  --ring: ${config.accent};
  --sidebar: ${sidebarExpr};
  --sidebar-foreground: ${config.foreground};
  --sidebar-accent: color-mix(in oklab, ${config.accent} 14%, ${config.sidebar});
  --sidebar-accent-foreground: ${config.foreground};
  --sidebar-border: color-mix(in oklch, var(--ink) ${sidebarBorderAlpha}%, ${config.sidebar});
  --sidebar-ring: ${config.accent};
  --surface-raised: color-mix(in oklab, ${config.surface} ${hasWallpaper ? Math.min(100, surfaceAlpha + 4) : 100}%, transparent);
  --surface-raised-solid: ${config.surface};
  --surface-recessed: color-mix(in oklab, ${config.surface} ${hasWallpaper ? Math.max(25, surfaceAlpha - 6) : 90}%, transparent);
  --surface-recessed-solid: color-mix(in oklab, ${config.surface} 85%, ${config.background});
  --surface-recessed-soft-solid: color-mix(in oklch, ${config.surface} 65%, ${config.background});
  --surface-scrim: color-mix(in oklab, ${config.background} 90%, transparent);
  --surface-selected: color-mix(in oklab, ${config.accent} 14%, transparent);
  --surface-selected-border: color-mix(in oklab, ${config.accent} 38%, transparent);
  --border: color-mix(in oklch, var(--ink) ${borderAlpha}%, ${config.surface});
  --border-hairline: color-mix(in oklch, var(--ink) ${borderHairlineAlpha}%, ${config.surface});
  --border-seam: color-mix(in oklch, var(--ink) ${borderSeamAlpha}%, ${config.background});
  --border-seam-vertical: var(--border-seam);
  --input: color-mix(in oklch, var(--ink) ${inputBorderAlpha}%, ${config.surface});
  --state-hover: color-mix(in oklab, var(--ink) 11%, transparent);
  --state-active: color-mix(in oklab, var(--ink) 19%, transparent);
  --radius: ${config.radiusRem}rem;
}
${wallpaperRules}`;
}
