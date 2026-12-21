import { describe, expect, it } from "vitest";
import {
  createDesktopUpdateFeedUrl,
  isMacCodesignOutputSigned,
  resolveDesktopUpdateSupport,
} from "../src/desktop-update-provider.js";

describe("desktop update feed url", () => {
  it("gives each platform its own feed file in the latest GG release", () => {
    expect(createDesktopUpdateFeedUrl("macos")).toBe(
      "https://github.com/deriio/bb/releases/latest/download/desktop-version.json",
    );
    expect(createDesktopUpdateFeedUrl("linux")).toBe(
      "https://github.com/deriio/bb/releases/latest/download/desktop-version-linux.json",
    );
    expect(createDesktopUpdateFeedUrl("windows")).toBe(
      "https://github.com/deriio/bb/releases/latest/download/desktop-version-windows.json",
    );
  });
});

const APP_IMAGE_PATH = "/home/user/Apps/bb-0.37.0-x86_64.AppImage";
const alwaysReplaceable = () => true;
const neverReplaceable = () => false;

describe("desktop update support", () => {
  it("enables both update paths on signed macOS and disables auto-install when unsigned", () => {
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: neverReplaceable,
        env: {},
        platform: "macos",
      }),
    ).toEqual({ autoUpdate: true, versionCheck: true });
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: neverReplaceable,
        env: {},
        isMacAppCodeSigned: () => true,
        platform: "macos",
      }),
    ).toEqual({ autoUpdate: true, versionCheck: true });
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: neverReplaceable,
        env: {},
        isMacAppCodeSigned: () => false,
        platform: "macos",
      }),
    ).toEqual({ autoUpdate: false, versionCheck: true });
  });

  it("checks for and installs updates on Windows", () => {
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: alwaysReplaceable,
        env: { APPIMAGE: APP_IMAGE_PATH },
        platform: "windows",
      }),
    ).toEqual({ autoUpdate: true, versionCheck: true });
  });

  it("installs updates on Linux only inside an AppImage", () => {
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: alwaysReplaceable,
        env: { APPIMAGE: APP_IMAGE_PATH },
        platform: "linux",
      }),
    ).toEqual({ autoUpdate: true, versionCheck: true });
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: alwaysReplaceable,
        env: {},
        platform: "linux",
      }),
    ).toEqual({ autoUpdate: false, versionCheck: true });
    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: alwaysReplaceable,
        env: { APPIMAGE: "  " },
        platform: "linux",
      }),
    ).toEqual({ autoUpdate: false, versionCheck: true });
  });

  it("refuses to install into an AppImage it cannot replace", () => {
    const checked: Array<string> = [];

    expect(
      resolveDesktopUpdateSupport({
        canReplaceAppImage: (path) => {
          checked.push(path);
          return false;
        },
        env: { APPIMAGE: APP_IMAGE_PATH },
        platform: "linux",
      }),
    ).toEqual({ autoUpdate: false, versionCheck: true });
    expect(checked).toEqual([APP_IMAGE_PATH]);
  });
});

describe("isMacCodesignOutputSigned", () => {
  it("accepts Developer ID signed bundles and rejects ad-hoc or unset team IDs", () => {
    expect(
      isMacCodesignOutputSigned(
        [
          "Identifier=dev.bb.desktop",
          "Format=app bundle with Mach-O universal (x86_64 arm64)",
          "TeamIdentifier=ABCD1234EF",
        ].join("\n"),
      ),
    ).toBe(true);
    expect(
      isMacCodesignOutputSigned(
        [
          "Identifier=dev.bb.desktop",
          "Signature=adhoc",
          "TeamIdentifier=ABCD1234EF",
        ].join("\n"),
      ),
    ).toBe(false);
    expect(
      isMacCodesignOutputSigned(
        ["Identifier=dev.bb.desktop", "TeamIdentifier=not set"].join("\n"),
      ),
    ).toBe(false);
    expect(isMacCodesignOutputSigned("Identifier=dev.bb.desktop")).toBe(false);
  });
});
