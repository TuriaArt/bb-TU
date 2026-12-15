import type { TranslationKey } from "@bb/i18n";
import type { IconName } from "@bb/shared-ui/icon";
import type { ExperimentalSettingsSection } from "@get-bb/plugin-sdk";
import { SETTINGS_ROUTE_PATH } from "@/lib/route-paths";

export const SETTINGS_NAV_SECTIONS = [
  {
    icon: "Settings",
    id: "general",
    label: "General",
    labelKey: "settings.nav.general",
  },
  {
    icon: "Bot",
    id: "providers",
    label: "Providers",
    labelKey: "settings.nav.providers",
  },
  {
    icon: "AiBrain01",
    id: "ai-services",
    label: "AI services",
    labelKey: "settings.nav.aiServices",
  },
  {
    icon: "Palette",
    id: "appearance",
    label: "Appearance",
    labelKey: "settings.nav.appearance",
  },
  {
    icon: "SlidersHorizontal",
    id: "keyboard",
    label: "Keyboard",
    labelKey: "settings.nav.keyboard",
  },
  {
    icon: "Browser",
    id: "browser",
    label: "Browser",
    labelKey: "settings.nav.browser",
  },
  {
    icon: "File",
    id: "files",
    label: "Files",
    labelKey: "settings.nav.files",
  },
  {
    icon: "FolderGit",
    id: "projects",
    label: "Projects",
    labelKey: "settings.nav.projects",
  },
  {
    icon: "Laptop",
    id: "machines",
    label: "Machines",
    labelKey: "settings.nav.machines",
  },
  {
    icon: "Smartphone",
    id: "mobile",
    label: "Mobile",
    labelKey: "settings.nav.mobile",
  },
  {
    icon: "SquareUnlock02",
    id: "devices",
    label: "Devices",
    labelKey: "onboarding.step.devices",
  },
  {
    icon: "Lock",
    id: "environment-variables",
    label: "Environment variables",
    labelKey: "settings.nav.environmentVariables",
  },
  {
    icon: "PackageReceive",
    id: "updates",
    label: "Updates",
    labelKey: "settings.nav.updates",
  },
  {
    icon: "Plug02",
    id: "plugins",
    label: "Installed plugins",
    labelKey: "settings.nav.plugins",
  },
  {
    icon: "Puzzle",
    id: "marketplaces",
    label: "Plugin marketplaces",
    labelKey: "settings.nav.marketplaces",
  },
  {
    icon: "Beaker",
    id: "experiments",
    label: "Experiments",
    labelKey: "settings.nav.experiments",
  },
  {
    icon: "MessageSquare",
    id: "community",
    label: "Help & community",
    labelKey: "settings.nav.community",
  },
  {
    icon: "Archive",
    id: "archived",
    label: "Archived threads",
    labelKey: "settings.nav.archived",
  },
] as const satisfies readonly {
  icon: IconName;
  id: ExperimentalSettingsSection;
  label: string;
  labelKey: TranslationKey;
}[];

export type SettingsNavSection = (typeof SETTINGS_NAV_SECTIONS)[number];

export type SettingsSectionId = SettingsNavSection["id"];

export function isSettingsSectionId(value: string): value is SettingsSectionId {
  return SETTINGS_NAV_SECTIONS.some((section) => section.id === value);
}

export function getSettingsSectionLabel(id: SettingsSectionId): string {
  const section = SETTINGS_NAV_SECTIONS.find((entry) => entry.id === id);
  if (section === undefined) throw new Error(`Unknown settings section ${id}`);
  return section.label;
}

export type SettingsTarget =
  | { section: SettingsSectionId }
  | { pluginId: string }
  | { machineId: string }
  | { projectId: string };

export function getSettingsTargetPath(target: SettingsTarget): string {
  if ("section" in target) {
    return target.section === "general"
      ? SETTINGS_ROUTE_PATH
      : `${SETTINGS_ROUTE_PATH}/${encodeURIComponent(target.section)}`;
  }
  if ("pluginId" in target) {
    return `${SETTINGS_ROUTE_PATH}/plugins/${encodeURIComponent(target.pluginId)}`;
  }
  if ("machineId" in target) {
    return `${SETTINGS_ROUTE_PATH}/machines/${encodeURIComponent(target.machineId)}`;
  }
  return `${SETTINGS_ROUTE_PATH}/projects/${encodeURIComponent(target.projectId)}`;
}
