import { useState } from "react";
import { useTranslation } from "@bb/i18n/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UPDATE_ACTION_ICON } from "@bb/domain/update-state";
import { Button } from "@bb/shared-ui/button";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { Icon } from "@bb/shared-ui/icon";
import { usePluginNotificationAction } from "@/components/plugin/PluginNotificationDescription";
import { appToast } from "@/components/ui/app-toast";
import { applyPluginUpdateJob } from "@/hooks/cache-owners/plugin-cache-owner";
import { startPluginUpdate } from "@/hooks/queries/plugin-update-job-queries";
import type { PluginListItem } from "@/hooks/queries/plugin-settings-queries";
import { pluginAdminErrorMessage } from "@/lib/plugin-admin-error";
import { DetailsDisclosure } from "./plugin-ui";
import { pluginHasUpdateSurfaces } from "@bb/server-contract";
import { reviewableRangeUpgrade } from "./plugin-status";
import { UpdatePluginDialog } from "./UpdatePluginDialog";

function pluginCompatibilityBlockedVersion(
  plugin: PluginListItem,
): string | null {
  if (!pluginHasUpdateSurfaces(plugin)) return null;
  return plugin.updateState.availableLabel === null
    ? plugin.updateState.blockedLabel
    : null;
}

function sentence(value: string): string {
  const trimmed = value.trim();
  const capitalized = `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}`;
  return /[.!?]$/u.test(capitalized) ? capitalized : `${capitalized}.`;
}

export function PluginDetailReleaseControl({
  plugin,
}: {
  plugin: PluginListItem;
}) {
  const { t } = useTranslation();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const queryClient = useQueryClient();
  const notificationAction = usePluginNotificationAction();
  const availableVersion = plugin.updateState.availableLabel;
  const failure = plugin.updateState.lastFailure;
  const retry = useMutation({
    meta: { showErrorToast: false },
    mutationFn: () => startPluginUpdate(plugin.id),
    onSuccess: (job) => {
      applyPluginUpdateJob({ queryClient, job });
    },
    onError: (error) => {
      appToast.error(
        t("pluginsUi.updateJobs.failed", "Plugin update failed"),
        {
          description: `${plugin.name ?? plugin.id} — ${pluginAdminErrorMessage(error)}`,
          action: notificationAction(plugin.id, "installed"),
        },
      );
    },
  });

  if (!pluginHasUpdateSurfaces(plugin)) return null;
  const rangeUpgrade = reviewableRangeUpgrade(plugin);
  if (availableVersion === null) {
    if (rangeUpgrade === null) return null;
    return (
      <>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 px-2 text-xs"
          aria-label={t(
            "pluginsUi.updatesCard.reviewAriaLabel",
            "Review the update of {name} to {version}",
            {
              name: plugin.name ?? plugin.id,
              version: rangeUpgrade.candidate.label,
            },
          )}
          onClick={() => setDetailsOpen(true)}
        >
          <Icon name={UPDATE_ACTION_ICON} className="size-3.5" aria-hidden />
          {t("pluginsUi.updatesCard.review", "Review")}
        </Button>
        <UpdatePluginDialog
          plugin={plugin}
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
        />
      </>
    );
  }

  if (failure !== null) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 px-2 text-xs"
        disabled={retry.isPending}
        aria-busy={retry.isPending}
        aria-label={t(
          "pluginsUi.updatesCard.retryAriaLabel",
          "Retry update to {version}",
          { version: availableVersion },
        )}
        onClick={() => retry.mutate()}
      >
        {retry.isPending ? (
          <ActivityMotion
            motion="spin"
            icon="Spinner"
            iconClassName="size-3.5"
            aria-hidden
          />
        ) : (
          <Icon name="RotateCcw" className="size-3.5" aria-hidden />
        )}
        {t("pluginsUi.addDialog.retry", "Retry")}
      </Button>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 px-2 text-xs"
        aria-label={t(
          "pluginsUi.updatesCard.updateAriaLabel",
          "Update {name} to {version}",
          { name: plugin.name ?? plugin.id, version: availableVersion },
        )}
        onClick={() => setDetailsOpen(true)}
      >
        <Icon name={UPDATE_ACTION_ICON} className="size-3.5" aria-hidden />
        {t("pluginsUi.updatesCard.update", "Update")}
      </Button>
      <UpdatePluginDialog
        plugin={plugin}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    </>
  );
}

function PluginRangeUpgradeStatus({ plugin }: { plugin: PluginListItem }) {
  const { t } = useTranslation();
  const rangeUpgrade = plugin.updateState.rangeUpgrade;
  if (rangeUpgrade === null) return null;
  const outside = t(
    "pluginsUi.updatesCard.outsideRange",
    "{candidate} is available outside the version range {range} this plugin follows.",
    {
      candidate: rangeUpgrade.candidate.label,
      range: rangeUpgrade.currentRange,
    },
  );
  const runsHere = rangeUpgrade.reasons.length === 0;
  return (
    <div
      role="status"
      aria-label={t(
        "pluginsUi.updatesCard.outsideRangeAriaLabel",
        "Update outside the version range",
      )}
      className="flex min-w-0 items-start gap-2.5"
    >
      <Icon
        name={runsHere ? UPDATE_ACTION_ICON : "AlertTriangle"}
        className={`mt-0.5 size-4 shrink-0 ${runsHere ? "text-muted-foreground" : "text-warning"}`}
        aria-hidden
      />
      <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
        {outside}{" "}
        {runsHere
          ? [
              rangeUpgrade.basis === "catalog"
                ? t(
                    "pluginsUi.updatesCard.marketplaceNowLists",
                    "The marketplace now lists {range}.",
                    { range: rangeUpgrade.range },
                  )
                : null,
              rangeUpgrade.breaking
                ? t(
                    "pluginsUi.updatesCard.breakingReview",
                    "It may include breaking changes, so bb won’t install it until you review it.",
                  )
                : t(
                    "pluginsUi.updatesCard.reviewToChangeRange",
                    "Review it to change the range and update.",
                  ),
            ]
              .filter((part) => part !== null)
              .join(" ")
          : t(
              "pluginsUi.updatesCard.reasonRemainsInstalled",
              "{reason} {version} remains installed.",
              {
                reason: sentence(
                  rangeUpgrade.reasons[0] ??
                    t(
                      "pluginsUi.updatesCard.incompatibleFallback",
                      "it isn’t compatible with this bb",
                    ),
                ),
                version: plugin.version,
              },
            )}
      </p>
    </div>
  );
}

export function PluginDetailReleaseStatus({
  plugin,
}: {
  plugin: PluginListItem;
}) {
  const { t } = useTranslation();
  const failure = plugin.updateState.lastFailure;
  const blockedVersion = pluginCompatibilityBlockedVersion(plugin);
  const blockedReasons = plugin.updateState.blockedReasons;

  if (!pluginHasUpdateSurfaces(plugin)) return null;

  if (failure !== null) {
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <div
          role="status"
          aria-label={t("pluginsUi.updatesCard.updateFailed", "Update failed")}
          className="flex min-w-0 items-start gap-2.5"
        >
          <Icon
            name="CircleX"
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden
          />
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
            {t(
              "pluginsUi.updatesCard.activateFailedRestored",
              "bb couldn’t activate {label}. It restored {version} and its data.",
              { label: failure.label, version: plugin.version },
            )}
          </p>
        </div>
        {plugin.updateState.availableLabel === null ? (
          <PluginRangeUpgradeStatus plugin={plugin} />
        ) : null}
      </div>
    );
  }

  if (
    plugin.updateState.outcome === "unavailable" &&
    plugin.updateState.detail !== null
  ) {
    return (
      <div
        role="status"
        aria-label={t(
          "pluginsUi.updatesCard.updateNeedsAttention",
          "Update needs attention",
        )}
        className="flex min-w-0 items-start gap-2.5"
      >
        <Icon
          name="AlertTriangle"
          className="mt-0.5 size-4 shrink-0 text-warning"
          aria-hidden
        />
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
          {plugin.updateState.detail}
        </p>
      </div>
    );
  }

  if (plugin.updateState.availableLabel !== null) {
    return (
      <div role="status" className="flex min-w-0 items-baseline gap-2">
        <span className="font-mono text-xs text-foreground">
          {plugin.updateState.availableLabel}
        </span>
        <span className="text-xs text-muted-foreground">
          {t("pluginsUi.updatesCard.available", "Available")}
        </span>
      </div>
    );
  }

  if (plugin.updateState.rangeUpgrade !== null) {
    return <PluginRangeUpgradeStatus plugin={plugin} />;
  }

  if (blockedVersion === null) return null;
  return (
    <div
      role="status"
      aria-label={t("pluginsUi.updatesCard.updateBlocked", "Update blocked")}
      className="flex min-w-0 items-start gap-2.5"
    >
      <Icon
        name="AlertTriangle"
        className="mt-0.5 size-4 shrink-0 text-warning"
        aria-hidden
      />
      <div className="min-w-0">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t(
            "pluginsUi.updatesCard.blockedKeepUsing",
            "{reason} {version} remains installed. Keep using it and check again when a compatible plugin version is available.",
            {
              reason:
                blockedReasons[0] === undefined
                  ? t(
                      "pluginsUi.updatesCard.versionNotCompatiblePeriod",
                      "{version} isn’t compatible with this bb.",
                      { version: blockedVersion },
                    )
                  : sentence(blockedReasons[0]),
              version: plugin.version,
            },
          )}
        </p>
        {blockedReasons.length > 1 ? (
          <div className="mt-1.5">
            <DetailsDisclosure
              summary={t(
                "pluginsUi.updatesCard.otherRequirements",
                "Other requirements",
              )}
            >
              <ul className="space-y-1 text-foreground">
                {blockedReasons.slice(1).map((reason) => (
                  <li key={reason}>{sentence(reason)}</li>
                ))}
              </ul>
            </DetailsDisclosure>
          </div>
        ) : null}
      </div>
    </div>
  );
}
