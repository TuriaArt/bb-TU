import { useState } from "react";
import { t as translate } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PluginMarketplace } from "@bb/server-contract";
import { Badge } from "@bb/shared-ui/badge";
import { Button } from "@bb/shared-ui/button";
import { Input } from "@bb/shared-ui/input";
import { Switch } from "@bb/shared-ui/switch";
import { SettingsSection } from "@bb/shared-ui/settings-section";
import { appToast } from "@/components/ui/app-toast";
import { SettingsInfoNote } from "./SettingsInfoNote";
import {
  ConfirmDeleteDialog,
  ConfirmDeleteDialogContent,
} from "@bb/shared-ui/confirm-delete-dialog";
import { pluginAdminErrorMessage } from "@/lib/plugin-admin-error";
import { invalidatePluginMarketplaces } from "@/hooks/cache-owners/plugin-cache-owner";
import {
  addPluginMarketplace,
  refreshPluginMarketplaces,
  removePluginMarketplace,
  setPluginMarketplaceEnabled,
  usePluginMarketplaces,
} from "@/hooks/queries/plugin-management-queries";

const SOURCE_PLACEHOLDER = "https://example.com/marketplace.json";

function formatRefreshedAt(marketplace: PluginMarketplace): string {
  if (!marketplace.enabled) {
    return translate(
      "settings.marketplaces.disabledStatus",
      "Disabled. Not refreshed, and its plugins are hidden",
    );
  }
  if (marketplace.lastError !== null) {
    return translate(
      "settings.marketplaces.lastRefreshFailed",
      "Last refresh failed: {error}",
      { error: marketplace.lastError },
    );
  }
  if (marketplace.lastRefreshAt === null) {
    return translate(
      "settings.marketplaces.neverRefreshed",
      "Never refreshed",
    );
  }
  return translate(
    "settings.marketplaces.refreshedAt",
    "Refreshed {date}",
    { date: new Date(marketplace.lastRefreshAt).toLocaleString() },
  );
}

export function MarketplacesSettingsSection() {
  const { t, tp } = useTranslation();
  const queryClient = useQueryClient();
  const [source, setSource] = useState("");
  const [subdirectory, setSubdirectory] = useState("");
  const isGitSource = source.trimStart().startsWith("git:");
  const [removing, setRemoving] = useState<PluginMarketplace | null>(null);
  const marketplacesQuery = usePluginMarketplaces({ enabled: true });
  const marketplaces = marketplacesQuery.data ?? [];

  const invalidate = () => invalidatePluginMarketplaces({ queryClient });

  const add = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (value: { source: string; subdirectory: string | null }) =>
      addPluginMarketplace(fetch, value),
    onSuccess: (marketplace) => {
      setSource("");
      setSubdirectory("");
      invalidate();
      appToast.success(
        t("settings.marketplaces.addedToast", "Added {name}", {
          name: marketplace.displayName,
        }),
        {
          description: t(
            "settings.marketplaces.addedDescription",
            "{plugins} listed. Adding a marketplace installs nothing.",
            {
              plugins: tp(
                "settings.marketplaces.pluginsCount",
                marketplace.entryCount,
                { one: "{count} plugin", other: "{count} plugins" },
                { count: marketplace.entryCount },
              ),
            },
          ),
        },
      );
    },
    onError: (error) => {
      appToast.error(
        t("settings.marketplaces.addError", "Adding the marketplace failed"),
        {
          description: pluginAdminErrorMessage(error),
        },
      );
    },
  });

  const refresh = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (name: string) => refreshPluginMarketplaces(fetch, name),
    onSuccess: (results) => {
      invalidate();
      const failed = results.filter((result) => !result.ok);
      if (failed.length === 0) {
        appToast.success(
          t("settings.marketplaces.refreshedToast", "Marketplace refreshed"),
        );
        return;
      }
      appToast.error(
        t(
          "settings.marketplaces.refreshError",
          "Refreshing the marketplace failed",
        ),
        {
          description: t(
            "settings.marketplaces.refreshErrorDescription",
            "{error}. The last catalog bb validated is still in use.",
            {
              error:
                failed[0]?.error ??
                t("settings.marketplaces.unknownError", "Unknown error"),
            },
          ),
        },
      );
    },
    onError: (error) => {
      appToast.error(
        t(
          "settings.marketplaces.refreshError",
          "Refreshing the marketplace failed",
        ),
        {
          description: pluginAdminErrorMessage(error),
        },
      );
    },
  });

  const setEnabled = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (value: { name: string; enabled: boolean }) =>
      setPluginMarketplaceEnabled(fetch, value),
    onSuccess: () => invalidate(),
    onError: (error, value) => {
      appToast.error(
        value.enabled
          ? t(
              "settings.marketplaces.enableError",
              "Enabling the marketplace failed",
            )
          : t(
              "settings.marketplaces.disableError",
              "Disabling the marketplace failed",
            ),
        { description: pluginAdminErrorMessage(error) },
      );
    },
  });

  const remove = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (name: string) => removePluginMarketplace(fetch, name),
    onSuccess: (result) => {
      setRemoving(null);
      invalidate();
      appToast.success(
        t("settings.marketplaces.removedToast", "Marketplace removed"),
        {
          description:
            result.convertedPluginIds.length === 0
              ? undefined
              : t(
                  "settings.marketplaces.removedKept",
                  "Kept as direct installs: {plugins}",
                  { plugins: result.convertedPluginIds.join(", ") },
                ),
        },
      );
    },
    onError: (error) => {
      appToast.error(
        t(
          "settings.marketplaces.removeError",
          "Removing the marketplace failed",
        ),
        {
          description: pluginAdminErrorMessage(error),
        },
      );
    },
  });

  return (
    <SettingsSection
      banner={
        <SettingsInfoNote
          ariaLabel="About plugin marketplaces"
          title="How marketplaces work"
        >
          <p>
            {t(
              "settings.marketplaces.description",
              "bb reads plugin catalogs from these marketplaces. Adding one validates and caches its catalog; it never installs, updates, or runs plugin code.",
            )}
          </p>
        </SettingsInfoNote>
      }
      bodyClassName="border-0 bg-transparent p-0"
    >
      <div className="space-y-1.5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Input
              value={source}
              aria-label={t(
                "settings.marketplaces.sourceAria",
                "Marketplace source",
              )}
              placeholder={SOURCE_PLACEHOLDER}
              className="h-8 font-mono text-xs"
              onChange={(event) => setSource(event.target.value)}
            />
            {isGitSource ? (
              <Input
                value={subdirectory}
                aria-label={t(
                  "settings.marketplaces.subdirectoryAria",
                  "Marketplace subdirectory",
                )}
                placeholder={t(
                  "settings.marketplaces.subdirectoryPlaceholder",
                  "Subdirectory (optional)",
                )}
                className="h-8 font-mono text-xs"
                onChange={(event) => setSubdirectory(event.target.value)}
              />
            ) : null}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={source.trim().length === 0 || add.isPending}
            onClick={() =>
              add.mutate({
                source: source.trim(),
                subdirectory:
                  isGitSource && subdirectory.trim().length > 0
                    ? subdirectory.trim()
                    : null,
              })
            }
          >
            {add.isPending
              ? t("settings.marketplaces.adding", "Adding…")
              : t("settings.marketplaces.add", "Add")}
          </Button>
        </div>
        <p className="text-2xs text-subtle-foreground">
          {t("settings.marketplaces.hintPrefix", "An https manifest URL,")}{" "}
          <code>git:&lt;url&gt;[@&lt;ref&gt;]</code>,{" "}
          {t("settings.marketplaces.hintOr", "or")}{" "}
          <code>path:&lt;directory&gt;</code>{" "}
          {t(
            "settings.marketplaces.hintOnServer",
            "on the bb server’s machine.",
          )}
          {isGitSource
            ? t(
                "settings.marketplaces.hintGitSubdir",
                " Set a subdirectory when the repository keeps marketplace.json outside its root.",
              )
            : null}
        </p>
      </div>

      <ul className="space-y-2 pt-3">
        {marketplaces.map((marketplace) => (
          <li
            key={marketplace.name}
            className="flex items-start gap-3 rounded-md border border-border p-3"
          >
            <div
              className={
                marketplace.enabled
                  ? "min-w-0 flex-1 space-y-1"
                  : "min-w-0 flex-1 space-y-1 opacity-60"
              }
            >
              <div className="flex items-center gap-2 text-sm text-foreground">
                {marketplace.displayName}
                <span className="font-mono text-2xs text-subtle-foreground">
                  {marketplace.name}
                </span>
                {marketplace.official ? (
                  <Badge variant="outline" className="text-2xs font-normal">
                    {t("settings.marketplaces.officialBadge", "Official")}
                  </Badge>
                ) : null}
              </div>
              <p className="truncate font-mono text-2xs text-subtle-foreground">
                {marketplace.source}
                {marketplace.subdirectory === null
                  ? null
                  : ` · ${t(
                      "settings.marketplaces.subdirectoryMeta",
                      "subdirectory {dir}",
                      { dir: marketplace.subdirectory },
                    )}`}
              </p>
              <p className="text-2xs text-subtle-foreground">
                {tp(
                  "settings.marketplaces.pluginsCount",
                  marketplace.entryCount,
                  { one: "{count} plugin", other: "{count} plugins" },
                  { count: marketplace.entryCount },
                )}{" "}
                · {formatRefreshedAt(marketplace)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {marketplace.canDisable ? (
                <Switch
                  checked={marketplace.enabled}
                  disabled={setEnabled.isPending}
                  aria-label={t(
                    "settings.marketplaces.enableAria",
                    "Enable {name}",
                    { name: marketplace.displayName },
                  )}
                  onCheckedChange={(enabled) =>
                    setEnabled.mutate({ name: marketplace.name, enabled })
                  }
                />
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={refresh.isPending || !marketplace.enabled}
                aria-label={t(
                  "settings.marketplaces.refreshAria",
                  "Refresh {name}",
                  { name: marketplace.displayName },
                )}
                onClick={() => refresh.mutate(marketplace.name)}
              >
                {t("settings.marketplaces.refresh", "Refresh")}
              </Button>
              {marketplace.official ? null : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={t(
                    "settings.marketplaces.removeAria",
                    "Remove {name}",
                    { name: marketplace.displayName },
                  )}
                  onClick={() => setRemoving(marketplace)}
                >
                  {t("settings.marketplaces.remove", "Remove")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDeleteDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoving(null);
        }}
      >
        <ConfirmDeleteDialogContent
          title={t("settings.marketplaces.removeDialogTitle", "Remove {name}?", {
            name:
              removing?.displayName ??
              t("settings.marketplaces.removeDialogFallback", "marketplace"),
          })}
          description={t(
            "settings.marketplaces.removeDialogDescription",
            "Its catalog and cached icons are deleted. Plugins installed from it keep running as direct installs and keep checking for updates from their recorded source.",
          )}
          confirmLabel={
            remove.isPending
              ? t("settings.marketplaces.removing", "Removing…")
              : t("settings.marketplaces.remove", "Remove")
          }
          pending={remove.isPending}
          onConfirm={() => {
            if (removing !== null) remove.mutate(removing.name);
          }}
          onCancel={() => setRemoving(null)}
        />
      </ConfirmDeleteDialog>
    </SettingsSection>
  );
}
