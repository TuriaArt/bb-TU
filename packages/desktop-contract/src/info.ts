import type { BbDesktopServerChoice, BbDesktopServerList } from "./servers.js";
import { z } from "zod";
import type { BbDesktopBrowserApi } from "./browser.js";
import type { BbDesktopWindowFindRequest } from "./find.js";
import { bbDesktopVersionFeedPlatformSchema } from "./version-feed.js";
import type { AppCommandId } from "@bb/domain";

const isoUtcDateTimeSchema = z.iso.datetime();

const bbDesktopDownloadStateSchema = z.enum([
  "idle",
  "downloading",
  "downloaded",
  "failed",
]);

export const bbDesktopInfoSchema = z.object({
  downloadState: bbDesktopDownloadStateSchema.optional(),
  lastCheckedAt: isoUtcDateTimeSchema.nullable(),
  latestVersion: z.string().min(1).nullable(),
  pendingVersion: z.string().min(1).nullable(),
  platform: bbDesktopVersionFeedPlatformSchema,
  serverDaemonLogsAvailable: z.boolean().optional(),
  updateAvailable: z.boolean(),
  updateDownloaded: z.boolean(),
  version: z.string().min(1),
});
export type BbDesktopInfo = z.infer<typeof bbDesktopInfoSchema>;

export const bbDesktopWindowStateSchema = z
  .object({
    isFullScreen: z.boolean(),
  })
  .strict();
export type BbDesktopWindowState = z.infer<typeof bbDesktopWindowStateSchema>;

export const bbDesktopThermalStateSchema = z.enum([
  "nominal",
  "fair",
  "serious",
  "critical",
  "unknown",
]);
export type BbDesktopThermalState = z.infer<typeof bbDesktopThermalStateSchema>;

export const bbDesktopPowerStateSchema = z
  .object({
    onBattery: z.boolean(),
    lowPowerMode: z.boolean(),
    thermalState: bbDesktopThermalStateSchema,
  })
  .strict();
export type BbDesktopPowerState = z.infer<typeof bbDesktopPowerStateSchema>;

export const bbDesktopThemeSchema = z.enum(["system", "light", "dark"]);
export type BbDesktopTheme = z.infer<typeof bbDesktopThemeSchema>;

export const bbDesktopLocaleSchema = z.enum(["system", "en", "ru"]);
export type BbDesktopLocale = z.infer<typeof bbDesktopLocaleSchema>;

export const bbDesktopAppIconSchema = z.enum(["classic", "prism", "diamond"]);
export type BbDesktopAppIcon = z.infer<typeof bbDesktopAppIconSchema>;

export const bbDesktopPipOpenOptionsSchema = z
  .object({
    path: z.string().min(1).max(2048).optional(),
  })
  .strict();
export type BbDesktopPipOpenOptions = z.infer<
  typeof bbDesktopPipOpenOptionsSchema
>;

export const bbDesktopPipStateSchema = z
  .object({
    alwaysOnTop: z.boolean(),
    collapsed: z.boolean(),
    open: z.boolean(),
    shortcut: z.string().nullable(),
  })
  .strict();
export type BbDesktopPipState = z.infer<typeof bbDesktopPipStateSchema>;

export const bbDesktopPipBoundsSchema = z
  .object({
    height: z.number().int().positive(),
    width: z.number().int().positive(),
    x: z.number().int(),
    y: z.number().int(),
  })
  .strict();
export type BbDesktopPipBounds = z.infer<typeof bbDesktopPipBoundsSchema>;

export const bbDesktopClipboardContentSchema = z
  .object({
    text: z.string(),
    html: z.string().optional(),
  })
  .strict();
export type BbDesktopClipboardContent = z.infer<
  typeof bbDesktopClipboardContentSchema
>;

export const bbDesktopPairServerRequestSchema = z
  .object({ code: z.string().min(1).max(64) })
  .strict();
export type BbDesktopPairServerRequest = z.infer<
  typeof bbDesktopPairServerRequestSchema
>;

export const BB_DESKTOP_PAIR_SERVER_NOT_DEVICE_TARGET = "not_device_target";

export const bbDesktopPairServerResultSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }).strict(),
  z
    .object({
      ok: z.literal(false),
      code: z.string(),
      message: z.string(),
    })
    .strict(),
]);
export type BbDesktopPairServerResult = z.infer<
  typeof bbDesktopPairServerResultSchema
>;

export const bbDesktopZoomCommandSchema = z.enum(["in", "out", "reset"]);
export type BbDesktopZoomCommand = z.infer<typeof bbDesktopZoomCommandSchema>;
export const BB_DESKTOP_MIN_ZOOM_PERCENT = 50;
export const BB_DESKTOP_MAX_ZOOM_PERCENT = 300;

export type BbDesktopInfoChangeHandler = (info: BbDesktopInfo) => void;
export type BbDesktopInfoUnsubscribe = () => void;
export type BbDesktopWindowStateChangeHandler = (
  state: BbDesktopWindowState,
) => void;
export type BbDesktopPowerStateChangeHandler = (
  state: BbDesktopPowerState,
) => void;
export type BbDesktopPipStateChangeHandler = (state: BbDesktopPipState) => void;
export type BbDesktopPipNavigateHandler = (path: string) => void;
export type BbDesktopZoomChangeHandler = (zoomFactor: number) => void;
export type BbDesktopOpenNewTabHandler = () => void;
export type BbDesktopAppCommandHandler = (command: AppCommandId) => void;
export type BbDesktopCloseWindowRequestHandler = () => boolean;

export interface BbDesktopAttentionThreads {
  pendingThreadIds: string[];
  unreadThreadIds: string[];
}

export interface BbDesktopApi extends BbDesktopInfo {
  browser: BbDesktopBrowserApi;
  getServerChoices?(): Promise<BbDesktopServerChoice[]>;
  listServerChoices?(): Promise<BbDesktopServerChoice[]>;
  onServerChoicesChange?(
    listener: (choices: BbDesktopServerChoice[]) => void,
  ): () => void;
  getServerList?(): Promise<BbDesktopServerList>;
  onServerListChange?(
    listener: (list: BbDesktopServerList) => void,
  ): () => void;
  selectServer?(id: string): void;
  addServer?(): void;
  signInToConnect?(): void;
  checkForUpdates(): Promise<BbDesktopInfo>;
  getInfo(): Promise<BbDesktopInfo>;
  focusWindow?(): void;
  setAttentionThreads?(threads: BbDesktopAttentionThreads): void;
  getWindowState?(): Promise<BbDesktopWindowState>;
  getPowerState?(): Promise<BbDesktopPowerState>;
  installUpdate(): Promise<void>;
  macosTrafficLightInset?: number;
  macosTrafficLightTopInset?: number;
  onChange(listener: BbDesktopInfoChangeHandler): BbDesktopInfoUnsubscribe;
  onWindowStateChange?(
    listener: BbDesktopWindowStateChangeHandler,
  ): BbDesktopInfoUnsubscribe;
  onPowerStateChange?(
    listener: BbDesktopPowerStateChangeHandler,
  ): BbDesktopInfoUnsubscribe;
  onZoomChange?(listener: BbDesktopZoomChangeHandler): BbDesktopInfoUnsubscribe;
  zoom?(command: BbDesktopZoomCommand): void;
  onOpenNewTab?(listener: BbDesktopOpenNewTabHandler): BbDesktopInfoUnsubscribe;
  onAppCommand?(listener: BbDesktopAppCommandHandler): BbDesktopInfoUnsubscribe;
  onCloseWindowRequest?(
    listener: BbDesktopCloseWindowRequestHandler,
  ): BbDesktopInfoUnsubscribe;
  openWindowFind?(request: BbDesktopWindowFindRequest): void;
  openDataDirectory?(): Promise<void>;
  openExternalUrl(url: string): void;
  openApplicationUrl?(url: string): Promise<void>;
  openServerDaemonLogs?(): Promise<void>;
  pairServer?(
    request: BbDesktopPairServerRequest,
  ): Promise<BbDesktopPairServerResult>;
  reloadWindow?(): void;
  setSplitNavigationEnabled?(
    enabled: boolean,
    directionalCommands?: readonly AppCommandId[],
  ): void;
  setTheme(theme: BbDesktopTheme): void;
  setLocale?(locale: BbDesktopLocale): void;
  getAppIcon?(): Promise<BbDesktopAppIcon | null>;
  setAppIcon?(icon: BbDesktopAppIcon): Promise<boolean>;
  openPipWindow?(options?: BbDesktopPipOpenOptions): Promise<BbDesktopPipState>;
  closePipWindow?(): Promise<void>;
  togglePipWindow?(
    options?: BbDesktopPipOpenOptions,
  ): Promise<BbDesktopPipState>;
  getPipState?(): Promise<BbDesktopPipState>;
  setPipCollapsed?(collapsed: boolean): Promise<BbDesktopPipState>;
  setPipAlwaysOnTop?(alwaysOnTop: boolean): Promise<BbDesktopPipState>;
  getPipBounds?(): Promise<BbDesktopPipBounds | null>;
  setPipBounds?(bounds: BbDesktopPipBounds): void;
  expandPipToMainWindow?(path?: string): Promise<void>;
  onPipStateChange?(
    listener: BbDesktopPipStateChangeHandler,
  ): BbDesktopInfoUnsubscribe;
  onPipNavigate?(
    listener: BbDesktopPipNavigateHandler,
  ): BbDesktopInfoUnsubscribe;
  writeClipboard?(content: BbDesktopClipboardContent): Promise<void>;
}
