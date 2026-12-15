import { t } from "@bb/i18n";
import type {
  PluginRangeUpgrade,
  PluginRuntimeStatus,
} from "@bb/server-contract";
import type { IconName } from "@bb/shared-ui/icon";
import type { PluginListItem } from "@/hooks/queries/plugin-settings-queries";

export interface PluginRuntimeStatusPresentation {
  icon: IconName;
  label: string;
  tone: "error" | "warning" | "muted";
  condition: string;
  recovery: string;
}

type PluginRuntimeStatusDefinition = Omit<
  PluginRuntimeStatusPresentation,
  "condition" | "recovery"
>;

function getPluginRuntimeStatusDefinition(
  status: PluginRuntimeStatus,
): PluginRuntimeStatusDefinition | null {
  switch (status) {
    case "starting":
      return {
        icon: "Clock",
        label: t("pluginsUi.status.starting", "Starting"),
        tone: "muted",
      };
    case "running":
    case "disabled":
      return null;
    case "error":
      return {
        icon: "CircleX",
        label: t("pluginsUi.status.failed", "Failed"),
        tone: "error",
      };
    case "incompatible":
      return {
        icon: "AlertCircle",
        label: t("pluginsUi.status.incompatible", "Incompatible"),
        tone: "error",
      };
    case "missing":
      return {
        icon: "FileQuestion",
        label: t("pluginsUi.status.missing", "Missing"),
        tone: "error",
      };
    case "needs-configuration":
      return {
        icon: "Settings",
        label: t(
          "pluginsUi.status.needsConfiguration",
          "Needs configuration",
        ),
        tone: "warning",
      };
    case "degraded":
      return {
        icon: "AlertTriangle",
        label: t("pluginsUi.status.degraded", "Degraded"),
        tone: "warning",
      };
  }
}

function configuredPathUnavailable(plugin: PluginListItem): boolean {
  return /\bconfigured\b.*\b(directory|folder|path)\b/iu.test(
    plugin.statusDetail ?? "",
  );
}

function pluginRuntimeRecovery(plugin: PluginListItem): string {
  switch (plugin.status) {
    case "error":
      if (configuredPathUnavailable(plugin))
        return t(
          "pluginsUi.status.recovery.checkPath",
          "Check the path, then reload.",
        );
      return plugin.source.startsWith("path:")
        ? t(
            "pluginsUi.status.recovery.fixPlugin",
            "Fix the plugin, then reload.",
          )
        : t("pluginsUi.status.recovery.tryReloading", "Try reloading it.");
    case "incompatible":
      return plugin.provenance === "builtin"
        ? t("pluginsUi.status.recovery.updateBb", "Update bb.")
        : t(
            "pluginsUi.status.recovery.installCompatible",
            "Install a compatible version.",
          );
    case "missing":
      if (plugin.source.startsWith("path:"))
        return t(
          "pluginsUi.status.recovery.restoreFolder",
          "Restore the folder, then reload.",
        );
      return plugin.provenance === "builtin"
        ? t(
            "pluginsUi.status.recovery.updateOrReinstallBb",
            "Update or reinstall bb.",
          )
        : t(
            "pluginsUi.status.recovery.reinstallFromSource",
            "Reinstall from its source.",
          );
    case "needs-configuration":
      return plugin.hasSettings
        ? ""
        : t("pluginsUi.status.recovery.thenReload", "Then reload.");
    case "degraded":
      return t("pluginsUi.status.recovery.waitReload", "Wait, then reload.");
    default:
      return "";
  }
}

function pluginRuntimeCondition(plugin: PluginListItem): string {
  switch (plugin.status) {
    case "starting":
      return t(
        "pluginsUi.status.condition.starting",
        "The plugin is starting.",
      );
    case "error":
      return configuredPathUnavailable(plugin)
        ? t(
            "pluginsUi.status.condition.folderUnavailable",
            "Configured folder unavailable.",
          )
        : t(
            "pluginsUi.status.condition.couldNotStart",
            "The plugin couldn't start.",
          );
    case "incompatible":
      return t(
        "pluginsUi.status.condition.incompatible",
        "This version is incompatible with bb.",
      );
    case "missing":
      return t(
        "pluginsUi.status.condition.missing",
        "Plugin files are missing.",
      );
    case "needs-configuration": {
      const detail = plugin.statusDetail?.trim();
      return detail && detail.length <= 60
        ? detail
        : t(
            "pluginsUi.status.condition.completeSettings",
            "Complete the required settings.",
          );
    }
    case "degraded":
      return t(
        "pluginsUi.status.condition.degraded",
        "A service is still stopping.",
      );
    default:
      return "";
  }
}

export function pluginRuntimeStatusPresentation(
  plugin: PluginListItem,
): PluginRuntimeStatusPresentation | null {
  const definition = getPluginRuntimeStatusDefinition(plugin.status);
  if (definition === null) return null;
  return {
    ...definition,
    condition: pluginRuntimeCondition(plugin),
    recovery: pluginRuntimeRecovery(plugin),
  };
}

export type PluginRowSignal =
  | { kind: "update"; version: string }
  | {
      kind: "status";
      icon: IconName;
      label: string;
      tone: PluginRuntimeStatusPresentation["tone"];
      detail: string | null;
    };

export function reviewableRangeUpgrade(
  plugin: PluginListItem,
): PluginRangeUpgrade | null {
  const state = plugin.updateState;
  return state.availableLabel === null &&
    state.rangeUpgrade !== null &&
    state.rangeUpgrade.reasons.length === 0
    ? state.rangeUpgrade
    : null;
}

type PluginRowStatusSignal = Extract<PluginRowSignal, { kind: "status" }>;
type PluginRowUpdateSignal = Extract<PluginRowSignal, { kind: "update" }>;

function pluginRowStatusSignal(
  plugin: PluginListItem,
): PluginRowStatusSignal | null {
  const state = plugin.updateState;
  if (state.lastFailure !== null) {
    return {
      kind: "status",
      icon: "RotateCcw",
      label: t("pluginsUi.updatesCard.updateFailed", "Update failed"),
      tone: "error",
      detail:
        state.lastFailure.detail.length > 0
          ? state.lastFailure.detail
          : t(
              "pluginsUi.status.updateRolledBack",
              "Update to {version} failed and was rolled back.",
              { version: state.lastFailure.label },
            ),
    };
  }
  const runtimeStatus = pluginRuntimeStatusPresentation(plugin);
  if (runtimeStatus !== null) {
    return {
      kind: "status",
      icon: runtimeStatus.icon,
      label: runtimeStatus.label,
      tone: runtimeStatus.tone,
      detail: plugin.statusDetail,
    };
  }
  if (state.outcome === "unavailable") {
    return {
      kind: "status",
      icon: "AlertTriangle",
      label: t("pluginsUi.status.needsAttention", "Needs attention"),
      tone: "warning",
      detail: state.detail,
    };
  }
  return null;
}

export function pluginRowSignals(plugin: PluginListItem): {
  status: PluginRowStatusSignal | null;
  update: PluginRowUpdateSignal | null;
} {
  const status = pluginRowStatusSignal(plugin);
  const state = plugin.updateState;
  if (status === null && state.availableLabel !== null) {
    return {
      status,
      update: { kind: "update", version: state.availableLabel },
    };
  }
  const rangeUpgrade = reviewableRangeUpgrade(plugin);
  if (
    rangeUpgrade !== null &&
    (status === null || state.lastFailure !== null)
  ) {
    return {
      status,
      update: { kind: "update", version: rangeUpgrade.candidate.label },
    };
  }
  return { status, update: null };
}
