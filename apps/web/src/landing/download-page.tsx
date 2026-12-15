import { t } from "@bb/i18n";
import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import { mobileAppDownloads } from "@bb/domain/mobile-app";
import AndroidIcon from "@hugeicons/core-free-icons/AndroidIcon";
import AppleIcon from "@hugeicons/core-free-icons/AppleIcon";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";

import { trackLandingEvent } from "./analytics";
import { CommandButton } from "./command-button";
import {
  DesktopDownloadButton,
  DesktopDownloadIcon,
  DownloadLink,
} from "./cta";
import { useDesktopPlatform } from "./desktop-platform";
import { SendToComputerButton } from "./send-to-computer-button";
import { SiteFooter, SiteNav } from "./site-chrome";
import { CLI_COMMAND } from "./site";
import type { DesktopPlatform } from "./site";

export const DOWNLOAD_PAGE_TITLE = "Download bb";
export function getDownloadPageTitle(translate: TranslatorFn = t): string {
  return translate("web.download.pageTitle", DOWNLOAD_PAGE_TITLE);
}

const PLACEMENT = "download_page";

const GIT_FOR_WINDOWS_URL = "https://git-scm.com/download/win";

function getButtonNote(
  platform: DesktopPlatform,
  translate: TranslatorFn,
): ReactNode {
  switch (platform) {
    case "macos":
      return null;
    case "windows":
      return (
        <>
          {translate("web.download.windowsNotePrefix", "x64 · alpha · Needs ")}
          <a className="install-note-link" href={GIT_FOR_WINDOWS_URL}>
            {translate("web.download.windowsGitLink", "Git for Windows")}
          </a>
        </>
      );
    case "linux":
      return translate("web.download.linuxNote", "x64 AppImage · alpha");
  }
}

type DownloadKind = DesktopPlatform | "terminal" | "ios" | "android";

function getRowCopy(
  kind: DownloadKind,
  translate: TranslatorFn,
): { name: string; tag: string } {
  switch (kind) {
    case "macos":
      return {
        name: translate("web.download.row.macos.name", "macOS"),
        tag: translate("web.download.row.macos.tag", "Apple Silicon"),
      };
    case "windows":
      return {
        name: translate("web.download.row.windows.name", "Windows"),
        tag: translate("web.download.row.windows.tag", "Alpha"),
      };
    case "linux":
      return {
        name: translate("web.download.row.linux.name", "Linux"),
        tag: translate("web.download.row.linux.tag", "Alpha · AppImage"),
      };
    case "terminal":
      return {
        name: translate("web.download.row.terminal.name", "Terminal"),
        tag: translate(
          "web.download.row.terminal.tag",
          "Intel Macs, servers",
        ),
      };
    case "ios":
      return {
        name: translate("web.download.row.ios.name", "iPhone"),
        tag: translate("web.download.row.ios.tag", "Beta · TestFlight"),
      };
    case "android":
      return {
        name: translate("web.download.row.android.name", "Android"),
        tag: translate("web.download.row.android.tag", "Alpha · APK"),
      };
  }
}

const COMPUTER_KINDS = ["macos", "windows", "linux", "terminal"] as const;
const PHONE_KINDS = ["ios", "android"] as const;

function RowAction({ kind }: { kind: DownloadKind }) {
  const { t: translate } = useTranslation();
  switch (kind) {
    case "terminal":
      return (
        <CommandButton
          command={CLI_COMMAND}
          label={translate(
            "web.download.copyInstallCommand",
            "Copy install command: {command}",
            { command: CLI_COMMAND },
          )}
          size="compact"
          onCopy={() =>
            trackLandingEvent({
              name: "landing_cli_command_copied",
              properties: { placement: PLACEMENT, command: CLI_COMMAND },
            })
          }
        />
      );
    case "ios":
      return (
        <a className="btn btn-sm btn-ghost" href={mobileAppDownloads.ios}>
          <HugeiconsIcon icon={AppleIcon} className="btn-ic" aria-hidden />
          {translate("web.download.joinBeta", "Join beta")}
        </a>
      );
    case "android":
      return (
        <a className="btn btn-sm btn-ghost" href={mobileAppDownloads.android}>
          <HugeiconsIcon icon={AndroidIcon} className="btn-ic" aria-hidden />
          {translate("web.download.downloadButton", "Download")}
        </a>
      );
    default:
      return (
        <DownloadLink
          placement={PLACEMENT}
          platform={kind}
          className="btn btn-sm btn-ghost"
        >
          <DesktopDownloadIcon platform={kind} />
          {translate("web.download.downloadButton", "Download")}
        </DownloadLink>
      );
  }
}

function DownloadRows({ kinds }: { kinds: readonly DownloadKind[] }) {
  const { t: translate } = useTranslation();
  return (
    <div className="dl-rows">
      {kinds.map((kind) => {
        const row = getRowCopy(kind, translate);
        return (
          <div className="dl-row" key={kind}>
            <span className="dl-row-name">{row.name}</span>
            <span className="dl-row-tag">{row.tag}</span>
            <span className="dl-row-action">
              <RowAction kind={kind} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function DownloadPage() {
  const { t: translate } = useTranslation();
  const platform = useDesktopPlatform();
  const note = getButtonNote(platform, translate);
  return (
    <div className="wrap">
      <SiteNav />
      <header className="hero dl-hero">
        <h1 aria-label={getDownloadPageTitle(translate)}>
          {translate("web.download.heroPrefix", "Download ")}
          <span className="dl-mark" aria-hidden="true" />
        </h1>
        <p className="sub">
          {translate(
            "web.download.heroSub",
            "For macOS, Windows, Linux, iPhone, and Android. Free and open source.",
          )}
        </p>
        <div className="dl-hero-actions">
          <span className="install-choice">
            <DesktopDownloadButton
              placement={PLACEMENT}
              platform={platform}
              className="btn btn-primary btn-install install-download"
            />
            <SendToComputerButton placement={PLACEMENT} />
            {note ? (
              <span className="install-note install-note-desktop">{note}</span>
            ) : null}
            <span className="install-note install-note-touch">
              {translate(
                "web.install.touchNote",
                "bb runs on macOS, Windows, and Linux",
              )}
            </span>
          </span>
        </div>
      </header>
      <div className="dl-body">
        <DownloadRows
          kinds={COMPUTER_KINDS.filter((kind) => kind !== platform)}
        />
        <h2 className="dl-h2" id="phones">
          {translate("web.download.phonesHeading", "Phones")}
        </h2>
        <DownloadRows kinds={PHONE_KINDS} />
      </div>
      <SiteFooter />
    </div>
  );
}
