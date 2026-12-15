import { useTranslation } from "@bb/i18n/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PluginApplyUpdateRequest } from "@bb/server-contract";
import { UPDATE_ACTION_ICON } from "@bb/domain/update-state";
import { Button } from "@bb/shared-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { Icon } from "@bb/shared-ui/icon";
import { usePluginNotificationAction } from "@/components/plugin/PluginNotificationDescription";
import { appToast } from "@/components/ui/app-toast";
import { pluginAdminErrorMessage } from "@/lib/plugin-admin-error";
import { applyPluginUpdateJob } from "@/hooks/cache-owners/plugin-cache-owner";
import { startPluginUpdate } from "@/hooks/queries/plugin-update-job-queries";
import type { PluginListItem } from "@/hooks/queries/plugin-settings-queries";
import { reviewableRangeUpgrade } from "./plugin-status";
import {
  DetailsDisclosure,
  formatAbsoluteDate,
  KeyValueGrid,
  RollbackNote,
  SUCCESS_TEXT_STYLE,
} from "./plugin-ui";

interface UpdatePluginDialogProps {
  plugin: PluginListItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UpdatePluginDialog({
  plugin,
  open,
  onOpenChange,
}: UpdatePluginDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? (
          <UpdatePluginDialogContent
            plugin={plugin}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function UpdatePluginDialogContent({
  plugin,
  onOpenChange,
}: {
  plugin: PluginListItem;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const notificationAction = usePluginNotificationAction();
  const name = plugin.name ?? plugin.id;
  const state = plugin.updateState;
  const update = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (request: PluginApplyUpdateRequest) =>
      startPluginUpdate(plugin.id, request),
    onSuccess: (job) => {
      applyPluginUpdateJob({ queryClient, job });
      onOpenChange(false);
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

  const fromLine = t(
    "pluginsUi.updateDialog.currently",
    "Currently {version}",
    { version: plugin.version },
  );
  const failure = state.lastFailure;
  const rangeUpgrade = reviewableRangeUpgrade(plugin);

  if (failure !== null && rangeUpgrade === null) {
    const retryVersion = state.availableLabel;
    return (
      <>
        <DialogHeader>
          <DialogTitle>
            {t("pluginsUi.updatesCard.updateFailed", "Update failed")}
          </DialogTitle>
          <DialogDescription>
            {failure.at === null
              ? t(
                  "pluginsUi.updateDialog.couldNotComplete",
                  "The update couldn’t be completed.",
                )
              : t("pluginsUi.updateDialog.failedOnDate", "Failed on {date}.", {
                  date: formatAbsoluteDate(failure.at),
                })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-sm">
            <Icon
              name="CircleX"
              className="mt-0.5 size-4 shrink-0 text-destructive"
              aria-hidden
            />
            <span>
              {t(
                "pluginsUi.updatesCard.activateFailedRestored",
                "bb couldn’t activate {label}. It restored {version} and its data.",
                { label: failure.label, version: plugin.version },
              )}
            </span>
          </div>
          {failure.detail.length > 0 ? (
            <DetailsDisclosure
              key="failure-details"
              summary={t(
                "pluginsUi.updateDialog.technicalDetails",
                "Technical details",
              )}
              defaultExpanded
            >
              <p className="break-words font-mono text-foreground">
                {failure.detail}
              </p>
            </DetailsDisclosure>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {retryVersion === null
              ? t(
                  "pluginsUi.updateDialog.restoredKeepRunning",
                  "The restored version can keep running. Try again when a compatible update becomes available.",
                )
              : t(
                  "pluginsUi.updateDialog.retryAvailable",
                  "A compatible update to {version} is still available. Retry when you’re ready.",
                  { version: retryVersion },
                )}
          </p>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t("pluginsUi.updateDialog.close", "Close")}
          </Button>
          {retryVersion === null ? null : (
            <Button
              type="button"
              disabled={update.isPending}
              aria-busy={update.isPending}
              aria-label={t(
                "pluginsUi.updatesCard.retryAriaLabel",
                "Retry update to {version}",
                { version: retryVersion },
              )}
              onClick={() => update.mutate({})}
            >
              {update.isPending ? (
                <ActivityMotion motion="spin" icon="Spinner" />
              ) : null}
              {t("pluginsUi.updateDialog.retryUpdate", "Retry update")}
            </Button>
          )}
        </DialogFooter>
      </>
    );
  }

  if (state.availableLabel !== null) {
    const candidate = state.availableLabel;
    return (
      <>
        <DialogHeader>
          <DialogTitle>
            {t("pluginsUi.updateDialog.updateTitle", "Update {name} to {version}?", {
              name,
              version: candidate,
            })}
          </DialogTitle>
          <DialogDescription>{fromLine}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium" style={SUCCESS_TEXT_STYLE}>
              ✓
            </span>
            <span>
              {t(
                "pluginsUi.updateDialog.compatible",
                "Compatible with your bb and plugin SDK",
              )}
            </span>
          </div>
          <DetailsDisclosure
            summary={t(
              "pluginsUi.updateDialog.detailsSourceVersions",
              "Details — source, versions",
            )}
          >
            <KeyValueGrid
              entries={[
                {
                  key: t("pluginsUi.browseControls.source", "Source"),
                  value: plugin.sourceDisplay,
                },
                {
                  key: t("pluginsUi.updateDialog.current", "Current"),
                  value: plugin.version,
                },
                {
                  key: t("pluginsUi.updateDialog.candidate", "Candidate"),
                  value: candidate,
                },
              ]}
            />
          </DetailsDisclosure>
          <RollbackNote fromVersion={plugin.version} toVersion={candidate} />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={update.isPending}
            onClick={() => onOpenChange(false)}
          >
            {t("pluginsUi.updateDialog.notNow", "Not now")}
          </Button>
          <Button
            type="button"
            disabled={update.isPending}
            aria-busy={update.isPending}
            onClick={() => update.mutate({})}
          >
            {update.isPending ? (
              <ActivityMotion motion="spin" icon="Spinner" />
            ) : (
              <Icon name={UPDATE_ACTION_ICON} aria-hidden />
            )}
            {t("pluginsUi.updatesCard.update", "Update")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (rangeUpgrade !== null) {
    const candidate = rangeUpgrade.candidate.label;
    return (
      <>
        <DialogHeader>
          <DialogTitle>
            {t("pluginsUi.updateDialog.updateTitle", "Update {name} to {version}?", {
              name,
              version: candidate,
            })}
          </DialogTitle>
          <DialogDescription>
            {t(
              "pluginsUi.updateDialog.rangeUpgradeDescription",
              "{fromLine}. {candidate} is outside the version range {currentRange} that {name} follows, so updating changes it to {newRange}.",
              {
                fromLine,
                candidate,
                currentRange: rangeUpgrade.currentRange,
                name,
                newRange: rangeUpgrade.range,
              },
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {rangeUpgrade.breaking ? (
            <div className="flex items-start gap-2 text-sm">
              <Icon
                name="AlertTriangle"
                className="mt-0.5 size-4 shrink-0 text-warning"
                aria-hidden
              />
              <span>
                {t(
                  "pluginsUi.updateDialog.breakingWarning",
                  "{candidate} may include breaking changes. Check its release notes before updating.",
                  { candidate },
                )}
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-2 text-sm">
            <span className="font-medium" style={SUCCESS_TEXT_STYLE}>
              ✓
            </span>
            <span>
              {t(
                "pluginsUi.updateDialog.compatible",
                "Compatible with your bb and plugin SDK",
              )}
            </span>
          </div>
          <DetailsDisclosure
            summary={t(
              "pluginsUi.updateDialog.detailsSourceVersionsRange",
              "Details — source, versions, range",
            )}
          >
            <KeyValueGrid
              entries={[
                {
                  key: t("pluginsUi.browseControls.source", "Source"),
                  value: plugin.sourceDisplay,
                },
                {
                  key: t("pluginsUi.updateDialog.current", "Current"),
                  value: plugin.version,
                },
                {
                  key: t("pluginsUi.updateDialog.candidate", "Candidate"),
                  value: candidate,
                },
                {
                  key: t(
                    "pluginsUi.updateDialog.currentRange",
                    "Current range",
                  ),
                  value: rangeUpgrade.currentRange,
                },
                {
                  key: t("pluginsUi.updateDialog.newRange", "New range"),
                  value:
                    rangeUpgrade.basis === "catalog"
                      ? t(
                          "pluginsUi.updateDialog.rangeListedByMarketplace",
                          "{range} (listed by the marketplace)",
                          { range: rangeUpgrade.range },
                        )
                      : rangeUpgrade.range,
                },
              ]}
            />
          </DetailsDisclosure>
          <RollbackNote fromVersion={plugin.version} toVersion={candidate} />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={update.isPending}
            onClick={() => onOpenChange(false)}
          >
            {t("pluginsUi.updateDialog.notNow", "Not now")}
          </Button>
          <Button
            type="button"
            disabled={update.isPending}
            aria-busy={update.isPending}
            onClick={() =>
              update.mutate({
                range: rangeUpgrade.range,
                expectedVersion: rangeUpgrade.candidate.version,
              })
            }
          >
            {update.isPending ? (
              <ActivityMotion motion="spin" icon="Spinner" />
            ) : (
              <Icon name={UPDATE_ACTION_ICON} aria-hidden />
            )}
            {t("pluginsUi.rowSignal.updateTo", "Update to {version}", {
              version: candidate,
            })}
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (state.blockedLabel !== null) {
    const blocked = state.blockedLabel;
    return (
      <>
        <DialogHeader>
          <DialogTitle>
            {t("pluginsUi.updateDialog.updateTitle", "Update {name} to {version}?", {
              name,
              version: blocked,
            })}
          </DialogTitle>
          <DialogDescription>{fromLine}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <Icon
              name="AlertTriangle"
              className="size-4 shrink-0 text-warning"
              aria-hidden
            />
            <span>
              {t(
                "pluginsUi.updateDialog.versionNotCompatible",
                "{version} isn’t compatible with this bb",
                { version: blocked },
              )}
            </span>
          </div>
          <DetailsDisclosure
            summary={t("pluginsUi.notification.details", "Details")}
            defaultExpanded
          >
            <div className="space-y-1.5">
              {state.blockedReasons.length > 0 ? (
                <ul className="space-y-1">
                  {state.blockedReasons.map((reason) => (
                    <li key={reason} className="text-foreground">
                      {reason}
                    </li>
                  ))}
                </ul>
              ) : null}
              <KeyValueGrid
                entries={[
                  {
                    key: t(
                      "pluginsUi.updateDialog.newestCompatible",
                      "Newest compatible",
                    ),
                    value: t(
                      "pluginsUi.updateDialog.alreadyInstalled",
                      "{version} — already installed",
                      { version: plugin.version },
                    ),
                  },
                ]}
              />
            </div>
          </DetailsDisclosure>
          <p className="text-xs text-subtle-foreground">
            {t(
              "pluginsUi.updateDialog.keepUsingCheckAgain",
              "Keep using {version} and check again when a compatible plugin version is available.",
              { version: plugin.version },
            )}
          </p>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t("pluginsUi.updateDialog.close", "Close")}
          </Button>
          <Button type="button" disabled>
            <Icon name={UPDATE_ACTION_ICON} aria-hidden />
            {t("pluginsUi.updatesCard.update", "Update")}
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t("pluginsUi.updateDialog.upToDateTitle", "{name} is up to date", {
            name,
          })}
        </DialogTitle>
        <DialogDescription>{fromLine}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
        >
          {t("pluginsUi.updateDialog.close", "Close")}
        </Button>
      </DialogFooter>
    </>
  );
}
