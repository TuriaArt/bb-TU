import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DESKTOP_APP_ICON_FILE_NAME,
  getDefaultDesktopAppIcon,
  readPersistedDesktopAppIcon,
  resolveDesktopAppIconFileName,
  resolveDesktopAppIconIcoFileName,
  writePersistedDesktopAppIcon,
  type DesktopAppIconFs,
} from "../src/desktop-app-icon.js";

function createMemoryFs(initial?: Record<string, string>): DesktopAppIconFs & {
  files: Map<string, string>;
} {
  const files = new Map(Object.entries(initial ?? {}));
  return {
    files,
    mkdir: async () => undefined,
    readFile: async (path) => {
      const value = files.get(path);
      if (value === undefined) throw new Error("ENOENT");
      return value;
    },
    writeFile: async (path, data) => {
      files.set(path, data);
    },
  };
}

describe("desktop-app-icon", () => {
  it("uses prism on Windows and classic elsewhere by default", () => {
    expect(getDefaultDesktopAppIcon("win32")).toBe("prism");
    expect(getDefaultDesktopAppIcon("darwin")).toBe("classic");
    expect(getDefaultDesktopAppIcon("linux")).toBe("classic");
  });

  it("maps icon choices to platform-appropriate PNG and ICO assets", () => {
    expect(resolveDesktopAppIconFileName("classic", "darwin")).toBe("icon.png");
    expect(resolveDesktopAppIconFileName("classic", "win32")).toBe(
      "icon-classic-win.png",
    );
    expect(resolveDesktopAppIconFileName("prism", "win32")).toBe(
      "icon-prism.png",
    );
    expect(resolveDesktopAppIconFileName("diamond", "darwin")).toBe(
      "icon-diamond.png",
    );

    expect(resolveDesktopAppIconIcoFileName("classic")).toBe(
      "icon-classic-win.ico",
    );
    expect(resolveDesktopAppIconIcoFileName("prism")).toBe("icon-prism.ico");
    expect(resolveDesktopAppIconIcoFileName("diamond")).toBe(
      "icon-diamond.ico",
    );
  });

  it("persists and restores valid icon choices and ignores corrupt files", async () => {
    const fs = createMemoryFs();
    await writePersistedDesktopAppIcon({
      fs,
      icon: "diamond",
      userDataPath: "/tmp/gg-user",
    });
    expect(
      await readPersistedDesktopAppIcon({ fs, userDataPath: "/tmp/gg-user" }),
    ).toBe("diamond");

    const corrupt = createMemoryFs({
      [`/tmp/gg-user/${DESKTOP_APP_ICON_FILE_NAME}`]: JSON.stringify({
        icon: "unknown-icon",
      }),
    });
    expect(
      await readPersistedDesktopAppIcon({
        fs: corrupt,
        userDataPath: "/tmp/gg-user",
      }),
    ).toBeNull();
  });

  it("ships valid multi-size Windows ICO headers for all 3 icons", async () => {
    for (const icon of ["classic", "prism", "diamond"] as const) {
      const icoPath = resolve(
        process.cwd(),
        "assets",
        resolveDesktopAppIconIcoFileName(icon),
      );
      const buf = await readFile(icoPath);
      expect(buf.readUInt16LE(0)).toBe(0);
      expect(buf.readUInt16LE(2)).toBe(1);
      expect(buf.readUInt16LE(4)).toBe(7);
    }
  });
});
