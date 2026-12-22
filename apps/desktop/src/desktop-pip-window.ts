import {
  BrowserWindow,
  globalShortcut,
  screen,
  shell,
  type BrowserWindowConstructorOptions,
  type NativeImage,
  type Rectangle,
} from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type {
  BbDesktopPipBounds,
  BbDesktopPipOpenOptions,
  BbDesktopPipState,
} from "@bb/desktop-contract";
import { z } from "zod";
import { registerDesktopContextMenu } from "./desktop-context-menu.js";
import { BB_DESKTOP_PIP_NAVIGATE_CHANNEL } from "./desktop-window-command-ipc.js";

export const PIP_DEFAULT_WIDTH = 388;
export const PIP_DEFAULT_HEIGHT = 580;
export const PIP_MIN_WIDTH = 320;
export const PIP_MIN_HEIGHT = 420;
export const PIP_PILL_WIDTH = 204;
export const PIP_PILL_HEIGHT = 44;
export const PIP_PILL_MIN_WIDTH = 160;
export const PIP_PILL_MIN_HEIGHT = 40;
export const PIP_DEFAULT_SHORTCUT = "CommandOrControl+Shift+G";
const PIP_SCREEN_MARGIN = 20;
const PIP_STATE_FILE_NAME = "desktop-pip-state.json";
const PIP_PERSIST_DEBOUNCE_MS = 400;
const PIP_HIDDEN_IDLE_DESTROY_MS = 60_000;

const persistedBoundsSchema = z
  .object({
    height: z.number().int().positive(),
    width: z.number().int().positive(),
    x: z.number().int(),
    y: z.number().int(),
  })
  .strict();

const persistedPipStateSchema = z
  .object({
    alwaysOnTop: z.boolean().optional(),
    expandedBounds: persistedBoundsSchema.optional(),
    pillPosition: z
      .object({
        x: z.number().int(),
        y: z.number().int(),
      })
      .strict()
      .optional(),
  })
  .strict();

type PersistedPipState = z.infer<typeof persistedPipStateSchema>;

export function buildPipTargetUrl(args: {
  baseUrl: string;
  path?: string;
}): string {
  const base = new URL(args.baseUrl);
  const rawPath = args.path?.trim();
  const safePath =
    rawPath && rawPath.startsWith("/") && !rawPath.startsWith("//")
      ? rawPath
      : "/";
  const target = new URL(safePath, base);
  if (target.origin !== base.origin) {
    const fallback = new URL("/", base);
    fallback.searchParams.set("surface", "pip");
    return fallback.toString();
  }
  target.searchParams.set("surface", "pip");
  return target.toString();
}

export function clampRectangleToWorkArea(
  bounds: Rectangle,
  workArea: Rectangle,
): Rectangle {
  const width = Math.min(Math.max(1, Math.round(bounds.width)), workArea.width);
  const height = Math.min(
    Math.max(1, Math.round(bounds.height)),
    workArea.height,
  );
  const maxX = workArea.x + Math.max(0, workArea.width - width);
  const maxY = workArea.y + Math.max(0, workArea.height - height);
  const x = Math.min(Math.max(Math.round(bounds.x), workArea.x), maxX);
  const y = Math.min(Math.max(Math.round(bounds.y), workArea.y), maxY);
  return { height, width, x, y };
}

export function computeDefaultPipBounds(workArea: Rectangle): Rectangle {
  const width = Math.min(PIP_DEFAULT_WIDTH, workArea.width - PIP_SCREEN_MARGIN * 2);
  const height = Math.min(
    PIP_DEFAULT_HEIGHT,
    workArea.height - PIP_SCREEN_MARGIN * 2,
  );
  return clampRectangleToWorkArea(
    {
      height: Math.max(PIP_MIN_HEIGHT, height),
      width: Math.max(PIP_MIN_WIDTH, width),
      x: workArea.x + workArea.width - width - PIP_SCREEN_MARGIN,
      y: workArea.y + workArea.height - height - PIP_SCREEN_MARGIN,
    },
    workArea,
  );
}

export function computePillBoundsFromExpanded(
  expanded: Rectangle,
  workArea: Rectangle,
): Rectangle {
  return clampRectangleToWorkArea(
    {
      height: PIP_PILL_HEIGHT,
      width: PIP_PILL_WIDTH,
      x: expanded.x + expanded.width - PIP_PILL_WIDTH,
      y: expanded.y,
    },
    workArea,
  );
}

export function computeExpandedBoundsFromPill(args: {
  expandedSize: { height: number; width: number };
  pillBounds: Rectangle;
  workArea: Rectangle;
}): Rectangle {
  return clampRectangleToWorkArea(
    {
      height: Math.max(PIP_MIN_HEIGHT, args.expandedSize.height),
      width: Math.max(PIP_MIN_WIDTH, args.expandedSize.width),
      x: args.pillBounds.x + args.pillBounds.width - args.expandedSize.width,
      y: args.pillBounds.y,
    },
    args.workArea,
  );
}

export interface DesktopPipWindowControllerOptions {
  getBackgroundColor(): string;
  getIcon(): NativeImage | undefined;
  getServerUrl(): string | null;
  onExpandToMainWindow(path?: string): Promise<void>;
  onStateChanged(state: BbDesktopPipState): void;
  platform?: NodeJS.Platform;
  preloadPath: string;
  userDataPath: string | null;
  warn(message: string): void;
}

export interface DesktopPipWindowController {
  close(): void;
  dispose(): void;
  expandToMainWindow(path?: string): Promise<void>;
  getBounds(): BbDesktopPipBounds | null;
  getState(): BbDesktopPipState;
  getWindow(): BrowserWindow | null;
  isPipWebContents(webContentsId: number): boolean;
  open(options?: BbDesktopPipOpenOptions): Promise<BbDesktopPipState>;
  registerGlobalShortcut(): void;
  setAlwaysOnTop(alwaysOnTop: boolean): BbDesktopPipState;
  setBounds(bounds: BbDesktopPipBounds): void;
  setCollapsed(collapsed: boolean): BbDesktopPipState;
  toggle(options?: BbDesktopPipOpenOptions): Promise<BbDesktopPipState>;
}

export function createDesktopPipWindowController(
  options: DesktopPipWindowControllerOptions,
): DesktopPipWindowController {
  const platform = options.platform ?? process.platform;
  const isMac = platform === "darwin";
  let pipWindow: BrowserWindow | null = null;
  let collapsed = false;
  let alwaysOnTop = true;
  let registeredShortcut: string | null = null;
  let expandedBounds: Rectangle | null = null;
  let pillPosition: { x: number; y: number } | null = null;
  let persistedLoaded = false;
  let persistTimer: ReturnType<typeof setTimeout> | null = null;
  let hiddenDestroyTimer: ReturnType<typeof setTimeout> | null = null;
  let lastPath: string | undefined;
  let lastEmittedState: BbDesktopPipState | null = null;

  function clearHiddenDestroyTimer(): void {
    if (hiddenDestroyTimer !== null) {
      clearTimeout(hiddenDestroyTimer);
      hiddenDestroyTimer = null;
    }
  }

  function scheduleHiddenDestroy(): void {
    clearHiddenDestroyTimer();
    hiddenDestroyTimer = setTimeout(() => {
      hiddenDestroyTimer = null;
      if (
        pipWindow !== null &&
        !pipWindow.isDestroyed() &&
        !pipWindow.isVisible()
      ) {
        pipWindow.destroy();
        pipWindow = null;
        emitState();
      }
    }, PIP_HIDDEN_IDLE_DESTROY_MS);
  }

  function getState(): BbDesktopPipState {
    const isOpen =
      pipWindow !== null && !pipWindow.isDestroyed() && pipWindow.isVisible();
    return {
      alwaysOnTop,
      collapsed,
      open: isOpen,
      shortcut: registeredShortcut,
    };
  }

  function emitState(): void {
    const next = getState();
    if (
      lastEmittedState !== null &&
      lastEmittedState.open === next.open &&
      lastEmittedState.collapsed === next.collapsed &&
      lastEmittedState.alwaysOnTop === next.alwaysOnTop &&
      lastEmittedState.shortcut === next.shortcut
    ) {
      return;
    }
    lastEmittedState = next;
    options.onStateChanged(next);
  }

  function getStateFilePath(): string | null {
    if (options.userDataPath === null) return null;
    return join(options.userDataPath, PIP_STATE_FILE_NAME);
  }

  async function ensurePersistedLoaded(): Promise<void> {
    if (persistedLoaded) return;
    persistedLoaded = true;
    const filePath = getStateFilePath();
    if (filePath === null) return;
    try {
      const raw = await readFile(filePath, "utf8");
      const parsed = persistedPipStateSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) return;
      if (parsed.data.alwaysOnTop !== undefined) {
        alwaysOnTop = parsed.data.alwaysOnTop;
      }
      if (parsed.data.expandedBounds) {
        expandedBounds = parsed.data.expandedBounds;
      }
      if (parsed.data.pillPosition) {
        pillPosition = parsed.data.pillPosition;
      }
    } catch {}
  }

  function schedulePersist(): void {
    const filePath = getStateFilePath();
    if (filePath === null) return;
    if (persistTimer !== null) {
      clearTimeout(persistTimer);
    }
    persistTimer = setTimeout(() => {
      persistTimer = null;
      const payload: PersistedPipState = {
        alwaysOnTop,
        ...(expandedBounds ? { expandedBounds } : {}),
        ...(pillPosition ? { pillPosition } : {}),
      };
      void mkdir(dirname(filePath), { recursive: true })
        .then(() => writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8"))
        .catch((error: unknown) => {
          options.warn(
            `[desktop] could not save PiP window state: ${error instanceof Error ? error.message : String(error)}`,
          );
        });
    }, PIP_PERSIST_DEBOUNCE_MS);
  }

  function applyWindowLevel(win: BrowserWindow): void {
    if (win.isDestroyed()) return;
    if (isMac) {
      win.setVisibleOnAllWorkspaces(alwaysOnTop, {
        skipTransformProcessType: true,
        visibleOnFullScreen: alwaysOnTop,
      });
      win.setAlwaysOnTop(alwaysOnTop, "floating", 1);
    } else {
      win.setAlwaysOnTop(alwaysOnTop, "screen-saver");
    }
  }

  function resolveInitialBounds(): Rectangle {
    const cursorPoint = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursorPoint);
    const workArea = display.workArea;
    if (expandedBounds) {
      const targetDisplay = screen.getDisplayMatching(expandedBounds);
      return clampRectangleToWorkArea(expandedBounds, targetDisplay.workArea);
    }
    const defaults = computeDefaultPipBounds(workArea);
    expandedBounds = defaults;
    return defaults;
  }

  function attachMacPanelEditShortcuts(win: BrowserWindow): void {
    if (!isMac) return;
    win.webContents.on("before-input-event", (event, input) => {
      if (
        input.type !== "keyDown" ||
        !input.meta ||
        input.control ||
        input.alt
      ) {
        return;
      }
      const key = input.key.toLowerCase();
      if (!input.shift && key === "c") {
        event.preventDefault();
        win.webContents.copy();
      } else if (!input.shift && key === "v") {
        event.preventDefault();
        win.webContents.paste();
      } else if (!input.shift && key === "x") {
        event.preventDefault();
        win.webContents.cut();
      } else if (!input.shift && key === "a") {
        event.preventDefault();
        win.webContents.selectAll();
      } else if (!input.shift && key === "z") {
        event.preventDefault();
        win.webContents.undo();
      } else if (input.shift && key === "z") {
        event.preventDefault();
        win.webContents.redo();
      }
    });
  }

  function createPipWindow(): BrowserWindow {
    const bounds = resolveInitialBounds();
    const initialBounds = collapsed
      ? pillPosition
        ? clampRectangleToWorkArea(
            {
              height: PIP_PILL_HEIGHT,
              width: PIP_PILL_WIDTH,
              x: pillPosition.x,
              y: pillPosition.y,
            },
            screen.getDisplayMatching({
              height: PIP_PILL_HEIGHT,
              width: PIP_PILL_WIDTH,
              x: pillPosition.x,
              y: pillPosition.y,
            }).workArea,
          )
        : computePillBoundsFromExpanded(
            bounds,
            screen.getDisplayMatching(bounds).workArea,
          )
      : bounds;

    const windowOptions: BrowserWindowConstructorOptions = {
      alwaysOnTop,
      backgroundColor: isMac ? "#00000000" : options.getBackgroundColor(),
      frame: false,
      fullscreenable: false,
      hasShadow: true,
      height: initialBounds.height,
      icon: options.getIcon(),
      maximizable: false,
      minHeight: collapsed ? PIP_PILL_MIN_HEIGHT : PIP_MIN_HEIGHT,
      minWidth: collapsed ? PIP_PILL_MIN_WIDTH : PIP_MIN_WIDTH,
      minimizable: false,
      resizable: !collapsed,
      roundedCorners: true,
      show: false,
      skipTaskbar: false,
      title: "GG Mini",
      transparent: isMac,
      ...(isMac ? { type: "panel" as const } : {}),
      webPreferences: {
        backgroundThrottling: true,
        contextIsolation: true,
        nodeIntegration: false,
        preload: options.preloadPath,
        sandbox: true,
        spellcheck: true,
      },
      width: initialBounds.width,
      x: initialBounds.x,
      y: initialBounds.y,
    };

    const win = new BrowserWindow(windowOptions);
    applyWindowLevel(win);
    registerDesktopContextMenu({ webContents: win.webContents });
    attachMacPanelEditShortcuts(win);

    win.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith("http://") || url.startsWith("https://")) {
        void shell.openExternal(url);
      }
      return { action: "deny" };
    });

    const captureBounds = () => {
      if (win.isDestroyed() || !win.isVisible()) return;
      const current = win.getBounds();
      if (collapsed) {
        pillPosition = { x: current.x, y: current.y };
      } else {
        expandedBounds = current;
      }
      schedulePersist();
    };

    win.on("moved", captureBounds);
    win.on("resized", captureBounds);
    win.on("show", () => {
      clearHiddenDestroyTimer();
      emitState();
    });
    win.on("hide", () => {
      scheduleHiddenDestroy();
      emitState();
    });
    win.on("closed", () => {
      clearHiddenDestroyTimer();
      if (pipWindow === win) {
        pipWindow = null;
      }
      emitState();
    });

    pipWindow = win;
    return win;
  }

  async function open(
    openOptions?: BbDesktopPipOpenOptions,
  ): Promise<BbDesktopPipState> {
    await ensurePersistedLoaded();
    clearHiddenDestroyTimer();
    const serverUrl = options.getServerUrl();
    if (!serverUrl) {
      return getState();
    }
    const requestedPath =
      openOptions?.path &&
      openOptions.path.startsWith("/") &&
      !openOptions.path.startsWith("//")
        ? openOptions.path
        : undefined;
    if (requestedPath !== undefined) {
      lastPath = requestedPath;
    }

    const isNewWindow = pipWindow === null || pipWindow.isDestroyed();
    const win = isNewWindow ? createPipWindow() : pipWindow!;

    if (collapsed) {
      setCollapsed(false);
    }

    if (isNewWindow) {
      const targetUrl = buildPipTargetUrl({
        baseUrl: serverUrl,
        path: requestedPath ?? lastPath,
      });
      await win.loadURL(targetUrl);
    } else if (requestedPath !== undefined) {
      win.webContents.send(BB_DESKTOP_PIP_NAVIGATE_CHANNEL, requestedPath);
    }

    applyWindowLevel(win);
    if (!win.isVisible()) {
      win.show();
    }
    win.focus();
    emitState();
    return getState();
  }

  function close(): void {
    if (pipWindow === null || pipWindow.isDestroyed()) return;
    pipWindow.close();
  }

  async function toggle(
    openOptions?: BbDesktopPipOpenOptions,
  ): Promise<BbDesktopPipState> {
    if (pipWindow !== null && !pipWindow.isDestroyed() && pipWindow.isVisible()) {
      if (collapsed) {
        setCollapsed(false);
        pipWindow.focus();
        return getState();
      }
      pipWindow.hide();
      emitState();
      return getState();
    }
    return open(openOptions);
  }

  function setCollapsed(nextCollapsed: boolean): BbDesktopPipState {
    if (collapsed === nextCollapsed) {
      return getState();
    }
    collapsed = nextCollapsed;
    if (pipWindow !== null && !pipWindow.isDestroyed()) {
      const current = pipWindow.getBounds();
      const workArea = screen.getDisplayMatching(current).workArea;
      if (nextCollapsed) {
        expandedBounds = current;
        const nextBounds = computePillBoundsFromExpanded(current, workArea);
        pillPosition = { x: nextBounds.x, y: nextBounds.y };
        pipWindow.setResizable(false);
        pipWindow.setMinimumSize(PIP_PILL_MIN_WIDTH, PIP_PILL_MIN_HEIGHT);
        pipWindow.setBounds(nextBounds, true);
      } else {
        const size = expandedBounds
          ? { height: expandedBounds.height, width: expandedBounds.width }
          : { height: PIP_DEFAULT_HEIGHT, width: PIP_DEFAULT_WIDTH };
        const nextBounds = computeExpandedBoundsFromPill({
          expandedSize: size,
          pillBounds: current,
          workArea,
        });
        expandedBounds = nextBounds;
        pipWindow.setMinimumSize(PIP_MIN_WIDTH, PIP_MIN_HEIGHT);
        pipWindow.setResizable(true);
        pipWindow.setBounds(nextBounds, true);
        pipWindow.focus();
      }
      schedulePersist();
    }
    emitState();
    return getState();
  }

  function getBounds(): BbDesktopPipBounds | null {
    if (pipWindow === null || pipWindow.isDestroyed()) return null;
    const current = pipWindow.getBounds();
    return {
      height: Math.round(current.height),
      width: Math.round(current.width),
      x: Math.round(current.x),
      y: Math.round(current.y),
    };
  }

  function setBounds(next: BbDesktopPipBounds): void {
    if (pipWindow === null || pipWindow.isDestroyed() || collapsed) return;
    const displayBounds = screen.getDisplayMatching(next).bounds;
    const width = Math.min(
      Math.max(PIP_MIN_WIDTH, Math.round(next.width)),
      displayBounds.width,
    );
    const height = Math.min(
      Math.max(PIP_MIN_HEIGHT, Math.round(next.height)),
      displayBounds.height,
    );
    const maxX = displayBounds.x + Math.max(0, displayBounds.width - width);
    const maxY = displayBounds.y + Math.max(0, displayBounds.height - height);
    const clamped: Rectangle = {
      height,
      width,
      x: Math.min(Math.max(Math.round(next.x), displayBounds.x), maxX),
      y: Math.min(Math.max(Math.round(next.y), displayBounds.y), maxY),
    };
    pipWindow.setBounds(clamped, false);
    expandedBounds = clamped;
    schedulePersist();
  }

  function setAlwaysOnTop(nextAlwaysOnTop: boolean): BbDesktopPipState {
    alwaysOnTop = nextAlwaysOnTop;
    if (pipWindow !== null && !pipWindow.isDestroyed()) {
      applyWindowLevel(pipWindow);
    }
    schedulePersist();
    emitState();
    return getState();
  }

  async function expandToMainWindow(path?: string): Promise<void> {
    if (pipWindow !== null && !pipWindow.isDestroyed() && pipWindow.isVisible()) {
      pipWindow.hide();
    }
    await options.onExpandToMainWindow(path);
    emitState();
  }

  function registerGlobalShortcut(): void {
    try {
      if (globalShortcut.isRegistered(PIP_DEFAULT_SHORTCUT)) {
        registeredShortcut = PIP_DEFAULT_SHORTCUT;
        return;
      }
      const ok = globalShortcut.register(PIP_DEFAULT_SHORTCUT, () => {
        void toggle().catch((error: unknown) => {
          options.warn(
            `[desktop] failed to toggle PiP window from shortcut: ${error instanceof Error ? error.message : String(error)}`,
          );
        });
      });
      registeredShortcut = ok ? PIP_DEFAULT_SHORTCUT : null;
      if (!ok) {
        options.warn(
          `[desktop] global shortcut ${PIP_DEFAULT_SHORTCUT} is already in use by another application`,
        );
      }
    } catch (error) {
      registeredShortcut = null;
      options.warn(
        `[desktop] failed to register PiP global shortcut: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  function dispose(): void {
    clearHiddenDestroyTimer();
    if (persistTimer !== null) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    if (registeredShortcut !== null) {
      try {
        globalShortcut.unregister(registeredShortcut);
      } catch {}
      registeredShortcut = null;
    }
    if (pipWindow !== null && !pipWindow.isDestroyed()) {
      pipWindow.destroy();
      pipWindow = null;
    }
  }

  return {
    close,
    dispose,
    expandToMainWindow,
    getBounds,
    getState,
    getWindow: () => pipWindow,
    isPipWebContents: (webContentsId: number) =>
      pipWindow !== null &&
      !pipWindow.isDestroyed() &&
      pipWindow.webContents.id === webContentsId,
    open,
    registerGlobalShortcut,
    setAlwaysOnTop,
    setBounds,
    setCollapsed,
    toggle,
  };
}
