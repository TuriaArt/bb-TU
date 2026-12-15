import { useEffect, useRef } from "react";
import { t } from "@bb/i18n";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { PluginUpdateJob } from "@bb/server-contract";
import {
  invalidatePluginList,
  invalidatePluginCatalogSearch,
} from "@/hooks/cache-owners/plugin-cache-owner";
import {
  isWatchedPluginUpdate,
  trackPluginUpdate,
} from "@/lib/plugin-update-tracking";
import { appToast } from "@/components/ui/app-toast";
import { usePluginNotificationAction } from "./PluginNotificationDescription";

export function reportPluginUpdateJobs({
  jobs,
  seen,
  queryClient,
  action,
}: {
  jobs: readonly PluginUpdateJob[];
  seen: Map<string, string>;
  queryClient: QueryClient;
  action: ReturnType<typeof usePluginNotificationAction>;
}): void {
  for (const job of jobs) {
    const state = job.state;
    const previous = seen.get(job.id);
    if (previous === state) continue;
    seen.set(job.id, state);
    const id = `plugin-update:${job.id}`;
    if (job.state === "queued" || job.state === "running") {
      trackPluginUpdate(job.id, true);
      appToast.loading(
        job.state === "queued"
          ? t("pluginsUi.updateJobs.queued", "Plugin update queued")
          : t("pluginsUi.updateJobs.updating", "Updating plugin…"),
        {
          id,
          description: job.displayName,
        },
      );
      continue;
    }
    if (previous === undefined && !isWatchedPluginUpdate(job.id)) continue;
    trackPluginUpdate(job.id, false);
    void invalidatePluginList({ queryClient });
    invalidatePluginCatalogSearch({ queryClient });
    if (job.state === "failed") {
      appToast.error(
        t("pluginsUi.updateJobs.failed", "Plugin update failed"),
        {
          id,
          description: `${job.displayName} — ${job.error}`,
          action: action(job.pluginId, "installed"),
        },
      );
    } else if (job.result.outcome === "rolled-back") {
      appToast.error(
        t("pluginsUi.updateJobs.failed", "Plugin update failed"),
        {
          id,
          description: t(
            "pluginsUi.updateJobs.rolledBackDescription",
            "{name} — Previous version and data restored.",
            { name: job.displayName },
          ),
          action: action(job.pluginId, "installed"),
        },
      );
    } else {
      appToast.success(
        job.result.applied
          ? t("pluginsUi.updateJobs.updated", "Plugin updated")
          : t("pluginsUi.updateJobs.upToDate", "Plugin is up to date"),
        {
          id,
          description: job.displayName,
          action: action(job.pluginId, "app"),
        },
      );
    }
  }
}

export function PluginUpdateJobsHost({
  jobs,
}: {
  jobs: readonly PluginUpdateJob[];
}) {
  const action = usePluginNotificationAction();
  const queryClient = useQueryClient();
  const seen = useRef(new Map<string, string>());
  useEffect(() => {
    reportPluginUpdateJobs({
      jobs,
      seen: seen.current,
      queryClient,
      action,
    });
  }, [jobs, queryClient, action]);
  return null;
}
