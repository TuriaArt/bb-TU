import type {
  BbDesktopPipOpenOptions,
  BbDesktopPipState,
} from "@bb/desktop-contract";
import { getBbDesktopInfo } from "./bb-desktop";

const PIP_SURFACE_SESSION_KEY = "gg.pipSurface";
let cachedPipSurface: boolean | null = null;

function readSessionStoragePipFlag(): boolean {
  try {
    return window.sessionStorage.getItem(PIP_SURFACE_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSessionStoragePipFlag(): void {
  try {
    window.sessionStorage.setItem(PIP_SURFACE_SESSION_KEY, "1");
  } catch {}
}

export function isPipSurface(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (cachedPipSurface !== null) {
    return cachedPipSurface;
  }
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("surface") === "pip";
  if (fromQuery) {
    writeSessionStoragePipFlag();
    cachedPipSurface = true;
  } else {
    cachedPipSurface = readSessionStoragePipFlag();
  }
  if (cachedPipSurface && typeof document !== "undefined") {
    document.documentElement.dataset.pipSurface = "true";
    document.body?.setAttribute("data-pip-surface", "true");
  }
  return cachedPipSurface;
}

export function isDesktopPipSupported(): boolean {
  return typeof getBbDesktopInfo()?.openPipWindow === "function";
}

export async function openDesktopPipWindow(
  options?: BbDesktopPipOpenOptions,
): Promise<BbDesktopPipState | null> {
  const api = getBbDesktopInfo();
  if (!api?.openPipWindow) return null;
  return api.openPipWindow(options);
}

export async function closeDesktopPipWindow(): Promise<void> {
  const api = getBbDesktopInfo();
  if (!api?.closePipWindow) return;
  await api.closePipWindow();
}

export async function setDesktopPipCollapsed(
  collapsed: boolean,
): Promise<BbDesktopPipState | null> {
  const api = getBbDesktopInfo();
  if (!api?.setPipCollapsed) return null;
  return api.setPipCollapsed(collapsed);
}

export async function setDesktopPipAlwaysOnTop(
  alwaysOnTop: boolean,
): Promise<BbDesktopPipState | null> {
  const api = getBbDesktopInfo();
  if (!api?.setPipAlwaysOnTop) return null;
  return api.setPipAlwaysOnTop(alwaysOnTop);
}

export async function expandDesktopPipToMainWindow(
  path?: string,
): Promise<void> {
  const api = getBbDesktopInfo();
  if (!api?.expandPipToMainWindow) return;
  await api.expandPipToMainWindow(path);
}

export function resolvePipOpenPathFromLocation(pathname: string): string | undefined {
  if (!pathname.startsWith("/") || pathname.startsWith("//")) {
    return undefined;
  }
  if (pathname.includes("/threads/")) {
    return pathname;
  }
  return undefined;
}
