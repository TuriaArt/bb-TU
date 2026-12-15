import { useMemo, useState } from "react";
import { useSystemConfig } from "@/hooks/queries/system-queries";
import { useCliCommandStatus } from "@/hooks/queries/system-settings-queries";
import { useLocalHostDaemonAccess } from "@/hooks/useHostDaemon";
import { useIsDesktopLocalServerActive } from "@/hooks/useServerChoices";
import { isDesktopBrowserAvailable } from "@/lib/bb-desktop";
import { localhostLinkRewriteDescription } from "@/lib/localhost-link-rewrite-description";
import { hasKeyedChoices, usePluginChoices } from "./PluginChoiceSettings";
import type { SettingsSearchCondition } from "./settings-search";

export function useSettingsSearchConditions(): ReadonlySet<SettingsSearchCondition> {
  const pluginChoices = usePluginChoices();
  const choiceIds = new Set(
    pluginChoices.slots.map((choice) => choice.id),
  );
  const { accessState } = useLocalHostDaemonAccess();
  const cliCommandSupported = useCliCommandStatus().data?.supported ?? false;
  const systemConfig = useSystemConfig().data;
  const performanceDiagnosticsAvailable =
    systemConfig?.performanceDiagnosticsAvailable ?? false;
  const pluginUpdatesEnabled = systemConfig?.experiments.pluginUpdates ?? false;
  const [desktopBrowserAvailable] = useState(isDesktopBrowserAvailable);
  const desktopQuitConfirmationAvailable = useIsDesktopLocalServerActive();
  const [rewritesLocalhostLinks] = useState(
    () =>
      localhostLinkRewriteDescription(
        typeof window === "undefined" ? undefined : window.location.hostname,
      ) !== null,
  );
  const hasFileOpeners =
    hasKeyedChoices(pluginChoices.fileOpeners) ||
    hasKeyedChoices(pluginChoices.fileOpenerFilenames);
  const hasMarkdownRendererChoices =
    hasKeyedChoices(pluginChoices.codeFences) ||
    hasKeyedChoices(pluginChoices.directives);
  const hasComposers = choiceIds.has("composer");
  const hasDiffRenderers = choiceIds.has("diffs");
  const hasSourceCodeRenderers = choiceIds.has("sourceCode");
  const hasThreadLists = choiceIds.has("threadList");
  const hasSidebarNavigations = choiceIds.has("navigation");
  const hasThreadHeaderTitles = choiceIds.has("threadHeaderTitle");
  const hasThreadRailOutlines = choiceIds.has("threadOutline");
  const hasFilePreferences = accessState !== "unavailable";

  return useMemo(() => {
    const conditions: [SettingsSearchCondition, boolean][] = [
      ["markdownRendererChoices", hasMarkdownRendererChoices],
      ["cliCommand", cliCommandSupported],
      ["composers", hasComposers],
      ["desktopBrowser", desktopBrowserAvailable],
      ["desktopQuitConfirmation", desktopQuitConfirmationAvailable],
      ["diffRenderers", hasDiffRenderers],
      ["fileOpeners", hasFileOpeners],
      ["filePreferences", hasFilePreferences],
      ["localhostLinkRewrite", rewritesLocalhostLinks],
      ["performanceDiagnostics", performanceDiagnosticsAvailable],
      ["pluginUpdates", pluginUpdatesEnabled],
      ["sidebarNavigations", hasSidebarNavigations],
      ["sourceCodeRenderers", hasSourceCodeRenderers],
      ["threadHeaderTitles", hasThreadHeaderTitles],
      ["threadRailOutlines", hasThreadRailOutlines],
      ["threadLists", hasThreadLists],
    ];
    return new Set(
      conditions.flatMap(([condition, met]) => (met ? [condition] : [])),
    );
  }, [
    cliCommandSupported,
    hasMarkdownRendererChoices,
    hasFileOpeners,
    desktopBrowserAvailable,
    desktopQuitConfirmationAvailable,
    hasComposers,
    hasDiffRenderers,
    hasFilePreferences,
    hasSidebarNavigations,
    hasSourceCodeRenderers,
    hasThreadHeaderTitles,
    hasThreadRailOutlines,
    hasThreadLists,
    performanceDiagnosticsAvailable,
    pluginUpdatesEnabled,
    rewritesLocalhostLinks,
  ]);
}
