import { useSyncExternalStore } from "react";
import { t } from "@bb/i18n";
import type {
  ProviderCliInstallAction,
  ProviderCliKey,
  ProviderCliStatus,
  ProviderCliStatusResponse,
} from "@bb/host-daemon-contract";
import {
  getProviderCliInstallSnapshot,
  startProviderCliInstall,
  subscribeProviderCliInstalls,
} from "@/components/provider-cli/provider-cli-install-store";

export interface ProviderCliStatusEntry {
  provider: ProviderCliKey;
  status: ProviderCliStatus;
}

export interface ProviderCliIssue {
  provider: ProviderCliKey;
  status: ProviderCliStatus;
  action: ProviderCliStatus["installAction"];
  title: string;
  description: string;
  fingerprint: string;
}

export interface ProviderCliActionableIssue extends ProviderCliIssue {
  action: ProviderCliInstallAction;
}

export function providerCliEntries(
  status: ProviderCliStatusResponse,
): ProviderCliStatusEntry[] {
  return Object.entries(status).map(([provider, providerStatus]) => ({
    provider,
    status: providerStatus,
  }));
}

export function isProviderCliUpdateIssue(issue: ProviderCliIssue): boolean {
  return issue.status.installed;
}

export function buildProviderCliIssue(
  entry: ProviderCliStatusEntry,
): ProviderCliIssue | null {
  const { provider, status } = entry;
  if (!status.installed) {
    return {
      provider,
      status,
      action: status.installAction,
      title: t(
        "providerCli.issue.notInstalledTitle",
        "{displayName} CLI not installed",
        { displayName: status.displayName },
      ),
      description: t(
        "providerCli.issue.notInstalledDescription",
        "Install {displayName} so bb can start {displayName} sessions.",
        { displayName: status.displayName },
      ),
      fingerprint: `${provider}:missing:${status.latestVersion ?? "latest"}`,
    };
  }

  if (status.versionUnsupported) {
    const currentVersion =
      status.currentVersion ??
      t(
        "providerCli.issue.installedVersionUnknown",
        "Installed version unknown",
      );
    const minimumVersion = status.minimumSupportedVersion ?? "a newer version";
    const requiredDescription = status.minimumSupportedVersion
      ? t("providerCli.issue.requiredVersion", "required {version}+", {
          version: status.minimumSupportedVersion,
        })
      : t(
          "providerCli.issue.requiresNewerVersion",
          "requires a newer version",
        );
    return {
      provider,
      status,
      action: status.installAction,
      title: t(
        "providerCli.issue.updateNeededTitle",
        "{displayName} update needed",
        { displayName: status.displayName },
      ),
      description: `${currentVersion}; ${requiredDescription}`,
      fingerprint: [
        provider,
        "unsupported",
        status.installSource,
        status.currentVersion ?? "unknown",
        minimumVersion,
        status.executablePath ?? status.executableName,
      ].join(":"),
    };
  }

  if (status.needsUpdate) {
    const currentVersion =
      status.currentVersion ??
      t(
        "providerCli.issue.installedVersionUnknown",
        "Installed version unknown",
      );
    const description =
      status.latestVersion === null
        ? t(
            "providerCli.issue.newerReleaseAvailable",
            "{currentVersion}; newer release available",
            { currentVersion },
          )
        : `${currentVersion} -> ${status.latestVersion}`;
    const fingerprint = [
      provider,
      "outdated",
      status.installSource,
      status.currentVersion ?? "unknown",
      status.latestVersion ?? "unknown",
      status.executablePath ?? status.executableName,
    ].join(":");
    return {
      provider,
      status,
      action: status.installAction,
      title: t(
        "providerCli.issue.updateAvailableTitle",
        "{displayName} update available",
        { displayName: status.displayName },
      ),
      description,
      fingerprint,
    };
  }

  return null;
}

export function isProviderCliIssue(
  issue: ProviderCliIssue | null,
): issue is ProviderCliIssue {
  return issue !== null;
}

export function hasProviderCliAction(
  issue: ProviderCliIssue,
): issue is ProviderCliActionableIssue {
  return issue.action !== null;
}

export function useProviderCliInstallRunner() {
  const snapshot = useSyncExternalStore(
    subscribeProviderCliInstalls,
    getProviderCliInstallSnapshot,
  );

  return {
    failuresByJobKey: snapshot.failuresByJobKey,
    queuedJobKeys: snapshot.queuedJobKeys,
    runningJobKey: snapshot.runningJobKey,
    startInstall: startProviderCliInstall,
  };
}
