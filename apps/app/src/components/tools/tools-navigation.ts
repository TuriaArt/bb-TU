import { t } from "@bb/i18n";
import { matchPath } from "react-router-dom";
import {
  getPluginsRoutePath,
  PLUGIN_DETAIL_ROUTE_PATH,
  SETTINGS_PLUGINS_ROUTE_PATH,
  isPluginsRoutePath,
} from "@/lib/route-paths";

const PLUGINS_SECTION = { label: "Plugins", to: getPluginsRoutePath() };
const INSTALLED_VIEW = "installed";

export function getInstalledPluginsCollectionRoutePath(): string {
  return SETTINGS_PLUGINS_ROUTE_PATH;
}

interface ToolsBreadcrumbSegment {
  label: string;
  to?: string;
}

function resolvePluginCreateBreadcrumbs(
  pathname: string,
  search: string,
): ToolsBreadcrumbSegment[] | null {
  if (
    pathname !== PLUGINS_SECTION.to ||
    new URLSearchParams(search).get("view") !== "create"
  ) {
    return null;
  }
  return [
    { label: t("tools.nav.plugins", "Plugins"), to: getPluginsRoutePath() },
    { label: t("tools.nav.createPlugin", "Create a plugin") },
  ];
}

function routeResourceLabel(value: string | undefined, fallback: string) {
  if (!value) return fallback;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {}
  const segments = decoded.split("/").filter(Boolean);
  return segments.at(-1) ?? fallback;
}

function sectionCrumb(): ToolsBreadcrumbSegment {
  return {
    label: t("tools.nav.plugins", "Plugins"),
    to: PLUGINS_SECTION.to,
  };
}

export function resolveToolsBreadcrumbs(
  pathname: string,
  search = "",
  resourceLabel?: string | null,
): ToolsBreadcrumbSegment[] | null {
  const view = new URLSearchParams(search).get("view");
  const pluginCreateBreadcrumbs = resolvePluginCreateBreadcrumbs(
    pathname,
    search,
  );
  if (pluginCreateBreadcrumbs !== null) {
    return pluginCreateBreadcrumbs;
  }
  if (pathname === PLUGINS_SECTION.to) {
    return [
      sectionCrumb(),
      {
        label:
          view === INSTALLED_VIEW
            ? t("tools.nav.installed", "Installed")
            : t("tools.nav.browse", "Browse"),
      },
    ];
  }
  const match = matchPath(PLUGIN_DETAIL_ROUTE_PATH, pathname);
  if (!match) return null;
  const collection =
    view === INSTALLED_VIEW
      ? {
          label: t("tools.nav.installed", "Installed"),
          to: getInstalledPluginsCollectionRoutePath(),
        }
      : {
          label: t("tools.nav.browse", "Browse"),
          to: getPluginsRoutePath(),
        };
  return [
    sectionCrumb(),
    collection,
    {
      label:
        resourceLabel ??
        routeResourceLabel(
          match.params.pluginId,
          t("tools.nav.pluginFallback", "Plugin"),
        ),
    },
  ];
}

interface ResourcePageDefinition {
  id: "plugins-browse" | "plugins-installed";
  label: string;
  to: string;
}

export const PLUGIN_PAGES: readonly ResourcePageDefinition[] = [
  {
    id: "plugins-browse",
    label: t("tools.nav.browsePlugins", "Browse plugins"),
    to: PLUGINS_SECTION.to,
  },
  {
    id: "plugins-installed",
    label: t("tools.nav.installedPlugins", "Installed plugins"),
    to: `${PLUGINS_SECTION.to}?view=${INSTALLED_VIEW}`,
  },
];

export function resolveToolsActivePage(
  _pathname: string,
  search = "",
): ResourcePageDefinition["id"] {
  return new URLSearchParams(search).get("view") === INSTALLED_VIEW
    ? "plugins-installed"
    : "plugins-browse";
}

type ResourceWorkspaceHeaderMeta =
  | { kind: "section-title"; title: string }
  | { kind: "breadcrumbs"; breadcrumbs: ToolsBreadcrumbSegment[] };

export function resolvePluginsWorkspaceHeaderMeta(
  pathname: string,
  search = "",
): ResourceWorkspaceHeaderMeta | null {
  if (!isPluginsRoutePath(pathname)) return null;
  const pluginCreateBreadcrumbs = resolvePluginCreateBreadcrumbs(
    pathname,
    search,
  );
  if (pluginCreateBreadcrumbs !== null) {
    return { kind: "breadcrumbs", breadcrumbs: pluginCreateBreadcrumbs };
  }
  return { kind: "section-title", title: t("tools.nav.plugins", "Plugins") };
}

