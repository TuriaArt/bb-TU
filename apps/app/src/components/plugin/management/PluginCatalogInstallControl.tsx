import { useTranslation } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { Icon } from "@bb/shared-ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bb/shared-ui/tooltip";
import { cn } from "@bb/shared-ui/lib/utils";
import type { ActivePluginInstallJob } from "@/hooks/queries/plugin-install-job-queries";
import {
  NEW_TEXT_STYLE,
  type PluginInstallCountPresentation,
} from "./plugin-ui";

function PluginInstallJobControl({
  displayName,
  job,
  onCancel,
}: {
  displayName: string;
  job: ActivePluginInstallJob;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const labels = {
    queued: t("pluginsUi.installControl.queued", "Queued"),
    running: t("pluginsUi.installControl.running", "Installing…"),
    cancelling: t("pluginsUi.installControl.cancelling", "Cancelling…"),
  } as const;
  const cancelling = job.state === "cancelling";
  const tooltip = cancelling
    ? t(
        "pluginsUi.installControl.cancellingTooltip",
        "Cancelling the {name} install",
        { name: displayName },
      )
    : job.state === "queued"
      ? t(
          "pluginsUi.installControl.queuedTooltip",
          "Waiting for another install to finish. Click to cancel.",
        )
      : t(
          "pluginsUi.installControl.installingTooltip",
          "Installing {name}. Click to cancel.",
          { name: displayName },
        );
  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-disabled={cancelling}
            aria-label={
              cancelling
                ? t(
                    "pluginsUi.installControl.cancellingAriaLabel",
                    "Cancelling {name} install",
                    { name: displayName },
                  )
                : t(
                    "pluginsUi.installControl.cancelAriaLabel",
                    "Cancel installing {name}",
                    { name: displayName },
                  )
            }
            className={cn(
              "group/install h-7 min-w-7 shrink-0 gap-1.5 px-2 text-xs font-normal text-subtle-foreground shadow-none",
              cancelling
                ? "cursor-not-allowed hover:bg-transparent"
                : "hover:text-destructive-text",
            )}
            onClick={() => {
              if (!cancelling) onCancel();
            }}
          >
            <span className="grid place-items-center" aria-hidden>
              <ActivityMotion
                motion="spin"
                icon="Spinner"
                className={cn(
                  "col-start-1 row-start-1",
                  !cancelling &&
                    "group-hover/install:opacity-0 group-focus-visible/install:opacity-0",
                )}
                iconClassName="size-3.5"
              />
              {cancelling ? null : (
                <Icon
                  name="X"
                  className="col-start-1 row-start-1 size-3.5 opacity-0 group-hover/install:opacity-100 group-focus-visible/install:opacity-100"
                />
              )}
            </span>
            {labels[job.state]}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

type PluginCatalogInstallControlProps = {
  displayName: string;
  count?: PluginInstallCountPresentation;
  showLabel?: boolean;
  subtle?: boolean;
} & (
  | { installed: true; included: boolean; onUninstall?: () => void }
  | {
      installed: false;
      disabled: boolean;
      unavailableReason?: string | null;
      onInstall: () => void;
      installJob: ActivePluginInstallJob | null;
      onCancelInstall: (jobId: string) => void;
    }
);

export function PluginCatalogInstallControl(
  props: PluginCatalogInstallControlProps,
) {
  const { t } = useTranslation();
  const { displayName, installed, count } = props;
  if (!props.installed && props.installJob !== null) {
    const { installJob, onCancelInstall } = props;
    return (
      <PluginInstallJobControl
        displayName={displayName}
        job={installJob}
        onCancel={() => onCancelInstall(installJob.id)}
      />
    );
  }
  const included = installed && props.included;
  const disabled = installed
    ? included || props.onUninstall === undefined
    : props.disabled;
  const tooltip = included
    ? t("pluginsUi.installControl.includedWithBb", "Included with BB")
    : installed
      ? t("pluginsUi.installControl.installed", "Installed")
      : disabled
        ? (props.unavailableReason ??
          t(
            "pluginsUi.installControl.unavailable",
            "Unavailable for this version of BB.",
          ))
        : t("pluginsUi.addDialog.installNamedButton", "Install {name}", {
            name: displayName,
          });
  const stateIcon = installed
    ? "Check"
    : disabled
      ? "AlertTriangle"
      : "Download";

  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant={installed || props.subtle ? "ghost" : "outline"}
            size="sm"
            aria-disabled={disabled}
            aria-label={`${
              installed
                ? t(
                    "pluginsUi.installControl.installedAriaLabel",
                    "{name} installed",
                    { name: displayName },
                  )
                : t(
                    "pluginsUi.addDialog.installNamedButton",
                    "Install {name}",
                    { name: displayName },
                  )
            }${count === undefined ? "" : ` — ${count.accessibleLabel}`}`}
            className={cn(
              "group/install h-7 min-w-7 shrink-0 gap-1.5 px-2 text-xs shadow-none",
              installed || props.subtle
                ? "font-normal text-subtle-foreground"
                : "border-border/80 bg-background text-foreground hover:bg-state-hover",
              installed && !disabled && "hover:text-destructive-text",
              disabled &&
                "cursor-not-allowed hover:bg-transparent hover:text-subtle-foreground",
              installed &&
                "opacity-50 hover:opacity-100 focus-visible:opacity-100",
            )}
            onClick={() => {
              if (disabled) return;
              if (props.installed) props.onUninstall?.();
              else props.onInstall();
            }}
          >
            <span
              className={cn(
                "grid place-items-center",
                count?.tone === "builtin" && "hidden",
              )}
              aria-hidden
            >
              <Icon
                name={stateIcon}
                className={cn(
                  "col-start-1 row-start-1 size-3.5",
                  !installed && disabled && "text-warning-text",
                  installed &&
                    !disabled &&
                    "group-hover/install:opacity-0 group-focus-visible/install:opacity-0",
                )}
              />
              {installed && !disabled ? (
                <Icon
                  name="Trash2"
                  className="col-start-1 row-start-1 size-3.5 opacity-0 group-hover/install:opacity-100 group-focus-visible/install:opacity-100"
                />
              ) : null}
            </span>
            {props.showLabel
              ? installed
                ? t("pluginsUi.installControl.installed", "Installed")
                : t("pluginsUi.installControl.install", "Install")
              : null}
            {count === undefined ? null : (
              <span
                aria-hidden
                className={cn(
                  "text-2xs",
                  count.tone === "new" && "font-semibold",
                )}
                style={count.tone === "new" ? NEW_TEXT_STYLE : undefined}
              >
                {count.display}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
