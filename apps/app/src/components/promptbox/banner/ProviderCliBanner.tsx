import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { ProviderRequirementBanner } from "./ProviderRequirementBanner";

interface ProviderCliBannerProps {
  displayName: string;
  installed: boolean;
  currentVersion: string | null;
  minimumSupportedVersion: string | null;
  canRunAction: boolean;
  actionRunning: boolean;
  onAction: () => void;
}

function versionRequirementCopy(
  currentVersion: string | null,
  minimumSupportedVersion: string | null,
): string {
  if (currentVersion !== null && minimumSupportedVersion !== null) {
    return t(
      "promptbox.banner.providerCli.installedCurrentAndMin",
      "Installed {current}; version {min} or newer is required.",
      { current: currentVersion, min: minimumSupportedVersion },
    );
  }
  if (currentVersion !== null) {
    return t(
      "promptbox.banner.providerCli.installedCurrent",
      "Installed {current}; a newer version is required.",
      { current: currentVersion },
    );
  }
  if (minimumSupportedVersion !== null) {
    return t(
      "promptbox.banner.providerCli.minVersion",
      "Version {min} or newer is required.",
      { min: minimumSupportedVersion },
    );
  }
  return t(
    "promptbox.banner.providerCli.newerRequired",
    "A newer version is required.",
  );
}

export function providerCliBlockedReason({
  displayName,
  installed,
}: {
  displayName: string;
  installed: boolean;
}): string {
  return installed
    ? t(
        "promptbox.banner.providerCli.updateBeforeThread",
        "Update {name} before starting a thread.",
        { name: displayName },
      )
    : t(
        "promptbox.banner.providerCli.installBeforeThread",
        "Install {name} before starting a thread.",
        { name: displayName },
      );
}

export function ProviderCliBanner({
  displayName,
  installed,
  currentVersion,
  minimumSupportedVersion,
  canRunAction,
  actionRunning,
  onAction,
}: ProviderCliBannerProps) {
  const { t } = useTranslation();
  const blockedReason = providerCliBlockedReason({ displayName, installed });
  return (
    <ProviderRequirementBanner
      title={
        installed
          ? t(
              "promptbox.banner.providerCli.updateRequired",
              "{name} update required",
              { name: displayName },
            )
          : t(
              "promptbox.banner.providerCli.notInstalled",
              "{name} not installed",
              { name: displayName },
            )
      }
      description={
        installed ? (
          <>
            {blockedReason}{" "}
            {versionRequirementCopy(currentVersion, minimumSupportedVersion)}
          </>
        ) : (
          blockedReason
        )
      }
      action={
        canRunAction ? (
          <Button
            type="button"
            size="sm"
            className="h-8 shrink-0 px-3"
            disabled={actionRunning}
            onClick={onAction}
          >
            {actionRunning ? (
              <>
                <ActivityMotion motion="spin" icon="Spinner" />
                {installed
                  ? t("promptbox.banner.providerCli.updating", "Updating…")
                  : t("promptbox.banner.providerCli.installing", "Installing…")}
              </>
            ) : installed ? (
              t("promptbox.banner.providerCli.updateAction", "Update {name}", {
                name: displayName,
              })
            ) : (
              t(
                "promptbox.banner.providerCli.installAction",
                "Install {name}",
                { name: displayName },
              )
            )}
          </Button>
        ) : null
      }
    />
  );
}
