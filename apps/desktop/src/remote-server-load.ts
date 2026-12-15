import { t } from "@bb/i18n";
import type { StartupAction } from "./local-view.js";

const ELECTRON_LOAD_ERROR_CODE = /\bERR_[A-Z_]+ \(-?\d+\)/u;

export const REMOTE_SERVER_RESPONSE_TIMEOUT_MS = 30_000;

interface RemoteServerStartupError {
  actions: StartupAction[];
  details: string;
  logs: string;
  title: string;
}

export interface LoadRemoteServerPageArgs {
  isCurrent(): boolean;
  loadStartupError(args: RemoteServerStartupError): Promise<void>;
  loadUrl(args: {
    responseTimeoutMs: number | null;
    url: string;
  }): Promise<void>;
  logWarning(message: string): void;
  serverUrl: string;
}

function parseServerOrigin(serverUrl: string): string | null {
  try {
    return new URL(serverUrl).origin;
  } catch {
    return null;
  }
}

function describeServerUrl(origin: string | null): string {
  return origin === null
    ? "the saved bb server"
    : `the bb server at ${origin}`;
}

function formatLoadFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return ELECTRON_LOAD_ERROR_CODE.exec(message)?.[0] ?? "the page load failed";
}

export async function loadRemoteServerPage(
  args: LoadRemoteServerPageArgs,
): Promise<boolean> {
  try {
    await args.loadUrl({
      responseTimeoutMs: REMOTE_SERVER_RESPONSE_TIMEOUT_MS,
      url: args.serverUrl,
    });
    return true;
  } catch (error) {
    if (!args.isCurrent()) {
      return false;
    }
    const origin = parseServerOrigin(args.serverUrl);
    const label = describeServerUrl(origin);
    args.logWarning(
      `[desktop] could not load ${label}: ${formatLoadFailure(error)}`,
    );
    await args.loadStartupError({
      actions: [
        { id: "retry", label: t("desktop.startup.tryAgain", "Try again") },
        {
          id: "choose-server",
          label: t("desktop.startup.chooseServer", "Choose server…"),
        },
      ],
      details:
        origin === null
          ? t(
              "desktop.remoteLoad.detailsGeneric",
              "The saved bb server did not answer. Check that the machine is awake and reachable.",
            )
          : t(
              "desktop.remoteLoad.detailsWithOrigin",
              "The bb server at {origin} did not answer. Check that the machine is awake and reachable.",
              { origin },
            ),
      logs: "",
      title: t(
        "desktop.remoteLoad.title",
        "Could not reach this bb server",
      ),
    });
    return false;
  }
}
