import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import {
  bbDesktopAppIconSchema,
  type BbDesktopAppIcon,
} from "@bb/desktop-contract";

const execFileAsync = promisify(execFile);

export const DESKTOP_APP_ICON_FILE_NAME = "desktop-app-icon.json";

export interface DesktopAppIconFs {
  mkdir(
    path: string,
    options: { recursive: true },
  ): Promise<string | undefined>;
  readFile(path: string, encoding: "utf8"): Promise<string>;
  writeFile(path: string, data: string, encoding: "utf8"): Promise<void>;
}

const defaultFs: DesktopAppIconFs = {
  mkdir,
  readFile,
  writeFile,
};

export function getDefaultDesktopAppIcon(
  platform: NodeJS.Platform,
): BbDesktopAppIcon {
  return platform === "win32" ? "prism" : "classic";
}

export function resolveDesktopAppIconFileName(
  icon: BbDesktopAppIcon,
  platform: NodeJS.Platform,
): string {
  switch (icon) {
    case "prism":
      return "icon-prism.png";
    case "diamond":
      return "icon-diamond.png";
    case "classic":
    default:
      return platform === "win32" ? "icon-classic-win.png" : "icon.png";
  }
}

export function resolveDesktopAppIconIcoFileName(
  icon: BbDesktopAppIcon,
): string {
  switch (icon) {
    case "prism":
      return "icon-prism.ico";
    case "diamond":
      return "icon-diamond.ico";
    case "classic":
    default:
      return "icon-classic-win.ico";
  }
}

const WINDOWS_UPDATE_SHORTCUT_ICONS_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$iconFile = $env:BB_ICON_FILE
$targetExe = $env:BB_TARGET_EXE
if (-not $iconFile -or -not (Test-Path -LiteralPath $iconFile)) { exit 0 }
if (-not $targetExe) { exit 0 }

$targetExeNorm = [System.IO.Path]::GetFullPath($targetExe).ToLowerInvariant()
$ws = New-Object -ComObject WScript.Shell

$roots = @(
  [Environment]::GetFolderPath('Desktop'),
  [Environment]::GetFolderPath('Programs'),
  [Environment]::GetFolderPath('CommonDesktopDirectory'),
  [Environment]::GetFolderPath('CommonPrograms'),
  (Join-Path $env:APPDATA 'Microsoft\\Internet Explorer\\Quick Launch\\User Pinned\\TaskBar')
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique

$updated = 0
foreach ($root in $roots) {
  Get-ChildItem -LiteralPath $root -Filter '*.lnk' -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
    try {
      $lnk = $ws.CreateShortcut($_.FullName)
      if (-not $lnk.TargetPath) { return }
      $lnkTarget = [System.IO.Path]::GetFullPath($lnk.TargetPath).ToLowerInvariant()
      if ($lnkTarget -eq $targetExeNorm) {
        $desired = "$iconFile,0"
        if ($lnk.IconLocation -ne $desired) {
          $lnk.IconLocation = $desired
          $lnk.Save()
          $updated++
        }
      }
    } catch {}
  }
}

if ($updated -gt 0) {
  $ie4uinit = Join-Path $env:SystemRoot 'System32\\ie4uinit.exe'
  if (Test-Path -LiteralPath $ie4uinit) {
    Start-Process -FilePath $ie4uinit -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue
  } else {
    try {
      Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class BbShellRefresh {
  [DllImport("shell32.dll")]
  public static extern void SHChangeNotify(int eventId, int flags, IntPtr item1, IntPtr item2);
}
"@ -ErrorAction SilentlyContinue
      [BbShellRefresh]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
    } catch {}
  }
}
`.trim();

/**
 * Extracts the selected multi-resolution `.ico` from app assets (which may live
 * inside `app.asar`) into `<userDataPath>/icons/` so Windows Explorer can always
 * read it, then updates Desktop, Start Menu, and Pinned Taskbar `.lnk` shortcuts
 * targeting the current executable and asks Explorer to refresh icon caches.
 */
export async function syncWindowsShortcutIcons(args: {
  appPath: string;
  execPath: string;
  icon: BbDesktopAppIcon;
  isPackaged: boolean;
  platform?: NodeJS.Platform;
  userDataPath: string;
}): Promise<boolean> {
  if ((args.platform ?? process.platform) !== "win32" || !args.isPackaged) {
    return false;
  }
  const icoFileName = resolveDesktopAppIconIcoFileName(args.icon);
  const bundledIcoPath = join(args.appPath, "assets", icoFileName);
  const externalIcoPath = join(args.userDataPath, "icons", icoFileName);
  const icoBytes = await readFile(bundledIcoPath);
  const existingBytes = await readFile(externalIcoPath).catch(() => null);
  if (existingBytes === null || !existingBytes.equals(icoBytes)) {
    await mkdir(dirname(externalIcoPath), { recursive: true });
    await writeFile(externalIcoPath, icoBytes);
  }

  await execFileAsync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      WINDOWS_UPDATE_SHORTCUT_ICONS_SCRIPT,
    ],
    {
      env: {
        ...process.env,
        BB_ICON_FILE: externalIcoPath,
        BB_TARGET_EXE: args.execPath,
      },
      timeout: 15_000,
      windowsHide: true,
    },
  );
  return true;
}

export async function readPersistedDesktopAppIcon(args: {
  fs?: DesktopAppIconFs;
  userDataPath: string;
}): Promise<BbDesktopAppIcon | null> {
  const fsImpl = args.fs ?? defaultFs;
  try {
    const raw = await fsImpl.readFile(
      join(args.userDataPath, DESKTOP_APP_ICON_FILE_NAME),
      "utf8",
    );
    const parsedJson: unknown = JSON.parse(raw);
    if (
      typeof parsedJson === "object" &&
      parsedJson !== null &&
      "icon" in parsedJson
    ) {
      const parsed = bbDesktopAppIconSchema.safeParse(parsedJson.icon);
      return parsed.success ? parsed.data : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writePersistedDesktopAppIcon(args: {
  fs?: DesktopAppIconFs;
  icon: BbDesktopAppIcon;
  userDataPath: string;
}): Promise<void> {
  const fsImpl = args.fs ?? defaultFs;
  const storagePath = join(args.userDataPath, DESKTOP_APP_ICON_FILE_NAME);
  await fsImpl.mkdir(dirname(storagePath), { recursive: true });
  await fsImpl.writeFile(
    storagePath,
    `${JSON.stringify({ icon: args.icon }, null, 2)}\n`,
    "utf8",
  );
}
