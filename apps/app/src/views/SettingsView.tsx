import { ApplicationLinkApprovalsSettings } from "@/components/settings/ApplicationLinkApprovalsSettings";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { MobileAppSection } from "@/components/settings/MobileAppSection";
import { DevicesSettingsSection } from "@/components/settings/DevicesSettingsSection";
import { MachineEnvironmentSettings } from "@/components/settings/MachineEnvironmentSettings";
import { MachineAccessSettings } from "@/components/settings/MachineAccessSettings";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Navigate, useLocation, matchPath } from "react-router-dom";
import {
  useLocalePreference,
  useTranslation,
  type TranslatorFn,
} from "@bb/i18n/react";
import type { LocalePreference, TranslationKey } from "@bb/i18n";
import "@bb/shared-ui/icon-extended";
import {
  builtInThemes,
  defaultAppSettings,
  defaultAppTheme,
  defaultExperiments,
  earlyAdopterExperiments,
  experimentKeys,
  managedBranchPrefixSchema,
  type AppTheme,
  type ExperimentKey,
  type Experiments,
  type FaviconColorPreference,
  type PluginThemeMeta,
} from "@bb/domain";
import type {
  WorkspaceOpenTarget,
  WorkspaceOpenTargetId,
} from "@bb/host-daemon-contract";
import { Button } from "@bb/shared-ui/button";
import { Icon } from "@bb/shared-ui/icon";
import { Input } from "@bb/shared-ui/input";
import { Switch } from "@bb/shared-ui/switch";
import { COARSE_POINTER_ICON_SIZE_CLASS } from "@bb/shared-ui/coarse-pointer-sizing";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bb/shared-ui/dropdown-menu";
import { PageShell } from "@/components/ui/page-shell.js";
import {
  SettingsSection,
  SettingsWithControl,
} from "@bb/shared-ui/settings-section";
import { WorkspaceOpenTargetIcon } from "@/components/workspace-open-target/WorkspaceOpenTargetIcon";
import {
  setPreferredTheme,
  useThemePreference,
  type ThemePreference,
} from "@/hooks/useTheme";
import { useHostDaemon, useLocalHostDaemonAccess } from "@/hooks/useHostDaemon";
import { useAppThemePreview } from "@/hooks/useAppThemePreview";
import { ProvidersSettingsSection } from "@/components/settings/ProvidersSettingsSection";
import { AppIconSettingsControl } from "@/components/settings/AppIconSettingsControl";
import { SidebarFooterSettings } from "@/components/settings/SidebarFooterSettings";
import {
  MarkdownRendererChoicesSection,
  FileOpenerChoicesSection,
  PluginSlotChoiceRows,
} from "@/components/settings/PluginChoiceSettings";
import { SplitDimmingSetting } from "@/components/settings/SplitDimmingSetting";
import { useSettingsNavState } from "@/components/settings/settings-nav";
import {
  SettingsPage,
  settingsPageOwnsHeader,
} from "@/components/settings/SettingsPage";
import { useRevealSettingsSearchTarget } from "@/components/settings/useRevealSettingsSearchTarget";
import { PluginsOverview } from "@/components/plugin/PluginsOverview";
import { PluginDetailPaneView } from "@/views/ToolsView";
import { SETTINGS_PLUGIN_ROUTE_PATH } from "@/lib/route-paths";
import { PluginSettingsPage } from "@/components/plugin/PluginSettings";
import { SpeechSettingsSection } from "@/components/settings/SpeechSettingsSection";
import { VoiceInputSettingsSection } from "@/components/settings/VoiceInputSettingsSection";
import { AiServicesSettingsSection } from "@/components/settings/AiServicesSettingsSection";
import { CommunitySettingsSection } from "@/components/settings/CommunitySettingsSection";
import { ThemeBuilderSection } from "@/components/settings/ThemeBuilderSection";
import { UpdatesSettingsSection } from "@/components/settings/UpdatesSettingsSection";
import { KeyboardSettingsSection } from "@/components/settings/KeyboardSettingsSection";
import { BrowserSettingsSection } from "@/components/settings/BrowserSettingsSection";
import { MachinesSettingsSection } from "@/components/settings/MachinesSettingsSection";
import { ProjectsSettingsSection } from "@/components/settings/ProjectsSettingsSection";
import { ArchivedThreadsSettingsSection } from "@/components/settings/ArchivedThreadsSettingsSection";
import { CliCommandSettingsSection } from "@/components/settings/CliCommandSettingsSection";
import { CliSkillsSettingsSection } from "@/components/settings/CliSkillsSettingsSection";
import { MarketplacesSettingsSection } from "@/components/settings/MarketplacesSettingsSection";
import { useUpdateGeneralSettings } from "@/hooks/mutations/settings-mutations";
import {
  useUpdateAppearance,
  useUpdateExperiments,
} from "@/hooks/mutations/settings-page-mutations";
import { useSystemConfig } from "@/hooks/queries/system-queries";
import { useWorkspaceOpenTargets } from "@/hooks/useWorkspaceOpenTargets";
import { useIsDesktopLocalServerActive } from "@/hooks/useServerChoices";
import { isDesktopBrowserAvailable } from "@/lib/bb-desktop";
import { showMutationErrorToast } from "@/lib/mutation-errors";
import {
  FAVICON_COLOR_VALUES,
  getFaviconGlyphHref,
} from "@/lib/favicon-color-preference";
import { useOpenLinksInAppBrowserPreference } from "@/lib/in-app-browser-link-preference";
import { useRewriteLocalhostLinksPreference } from "@/lib/localhost-link-rewrite-preference";
import { localhostLinkRewriteDescription } from "@/lib/localhost-link-rewrite-description";
import { SETTINGS_ROUTE_PATH } from "@/lib/route-paths";
import { useNavigateToThreadAfterCreatePreference } from "@/lib/root-compose-create-preference";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  resolvePreferredWorkspaceOpenTarget,
  supportsWorkspaceOpenTargetCapability,
  useFileOpenTargetPreference,
  useWorkspaceOpenTargetPreference,
  type StoredWorkspaceOpenTargetPreference,
  type WorkspaceOpenTargetCapability,
} from "@/lib/workspace-open-target-preference";
import { getWorkspaceOpenTargetFallbackLabel } from "@/components/workspace-open-target/workspace-open-target-display";
import type { LocalHostDaemonAccessState } from "@/lib/local-host-daemon-access";
import { openUrlInExternalBrowser } from "@/lib/url-open-routing";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";

const LOCAL_EDITOR_INTEGRATION_DOCS_URL =
  "https://github.com/get-bb/bb/blob/main/docs/multiple-devices.md#open-bb-from-another-browser";

interface LocalOpenTargetPreferenceDefinition {
  capability: WorkspaceOpenTargetCapability;
  emptyDescription: string;
  emptyDescriptionKey: TranslationKey;
  label: string;
  labelKey: TranslationKey;
}

interface LocalOpenTargetPreferenceControlProps {
  definition: LocalOpenTargetPreferenceDefinition;
  onTargetChange: (targetId: WorkspaceOpenTargetId) => void;
  preferredTargetId: StoredWorkspaceOpenTargetPreference;
  targets: WorkspaceOpenTarget[];
}

export interface LocalOpenTargetSettingsSectionProps {
  accessState: LocalHostDaemonAccessState;
  directoryTargetId: StoredWorkspaceOpenTargetPreference;
  fileTargetId: StoredWorkspaceOpenTargetPreference;
  hasDaemon: boolean;
  onDirectoryTargetChange: (targetId: WorkspaceOpenTargetId) => void;
  onFileTargetChange: (targetId: WorkspaceOpenTargetId) => void;
  onRequestAccess: () => Promise<boolean>;
  targets: WorkspaceOpenTarget[];
}

interface FaviconColorSettingsControlProps {
  disabled: boolean;
  faviconColor: FaviconColorPreference;
  onFaviconColorChange: (faviconColor: FaviconColorPreference) => void;
}

interface AppearanceSettingsSectionProps {
  appearance: AppTheme;
  appearanceDisabled: boolean;
  customThemes: readonly string[];
  pluginThemes: readonly PluginThemeMeta[];
  faviconColor: FaviconColorPreference;
  onAppearanceThemeChange: (themeId: string) => void;
  onAppearanceThemePrefetch: (themeIds: readonly string[]) => void;
  onAppearanceThemePreview: (themeId: string | null) => void;
  onCreatePalette: () => void;
  onFaviconColorChange: (faviconColor: FaviconColorPreference) => void;
  onThemePreferenceChange: (themePreference: ThemePreference) => void;
  themePreference: ThemePreference;
}

interface GeneralSettingsSectionProps {
  confirmDesktopQuit: boolean;
  desktopQuitConfirmationAvailable: boolean;
  onConfirmDesktopQuitChange: (enabled: boolean) => void;
  confirmThreadArchive: boolean;
  onConfirmThreadArchiveChange: (enabled: boolean) => void;
  keepHistoryAfterContextClear: boolean;
  onKeepHistoryAfterContextClearChange: (enabled: boolean) => void;
  resumeThreadsAfterRestart: boolean;
  onResumeThreadsAfterRestartChange: (enabled: boolean) => void;
  summarizeShellCommands: boolean;
  onSummarizeShellCommandsChange: (enabled: boolean) => void;
  desktopBrowserAvailable: boolean;
  generalSettingsDisabled: boolean;
  managedBranchPrefix: string;
  navigateToThreadAfterCreate: boolean;
  onManagedBranchPrefixChange: (prefix: string) => Promise<void> | void;
  onNavigateToThreadAfterCreateChange: (enabled: boolean) => void;
  onOpenLinksInAppBrowserChange: (enabled: boolean) => void;
  onRewriteLocalhostLinksChange: (enabled: boolean) => void;
  onSteerActiveThreadOnEnterChange: (enabled: boolean) => void;
  onTerminalCopyOnSelectChange: (enabled: boolean) => void;
  terminalCopyOnSelect: boolean;
  openLinksInAppBrowser: boolean;
  rewriteLocalhostLinks: boolean;
  steerActiveThreadOnEnter: boolean;
}

interface PrivacySettingsSectionProps {
  onStreamerModeChange: (enabled: boolean) => void;
  streamerMode: boolean;
  telemetryEnabled: boolean;
  onTelemetryEnabledChange: (enabled: boolean) => void;
  disabled: boolean;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
}

function appPaletteLabel(
  appearance: AppTheme,
  pluginThemes: readonly PluginThemeMeta[],
): string {
  const meta = builtInThemes.find((entry) => entry.id === appearance.themeId);
  return (
    meta?.name ??
    pluginThemes.find((entry) => entry.id === appearance.themeId)?.name ??
    appearance.themeId
  );
}

interface ExperimentsSettingsSectionProps {
  performanceDiagnosticsAvailable: boolean;
  disabled: boolean;
  earlyAdopter: boolean;
  onEarlyAdopterChange: (enabled: boolean) => void;
  experiments: Experiments;
  onExperimentChange: (key: ExperimentKey, enabled: boolean) => void;
}

const THEME_PREFERENCE_OPTIONS: ReadonlyArray<{
  label: string;
  labelKey: TranslationKey;
  value: ThemePreference;
}> = [
  {
    label: "System",
    labelKey: "settings.appearance.theme.system",
    value: "system",
  },
  {
    label: "Light",
    labelKey: "settings.appearance.theme.light",
    value: "light",
  },
  { label: "Dark", labelKey: "settings.appearance.theme.dark", value: "dark" },
];

const THEME_PREFERENCE_LABEL_KEYS: Record<
  ThemePreference,
  { defaultMessage: string; key: TranslationKey }
> = {
  dark: { defaultMessage: "Dark", key: "settings.appearance.theme.dark" },
  light: { defaultMessage: "Light", key: "settings.appearance.theme.light" },
  system: { defaultMessage: "System", key: "settings.appearance.theme.system" },
};

const LOCALE_PREFERENCE_OPTIONS: ReadonlyArray<{
  label: string;
  labelKey: TranslationKey;
  value: LocalePreference;
}> = [
  { label: "System", labelKey: "settings.language.system", value: "system" },
  { label: "English", labelKey: "settings.language.en", value: "en" },
  { label: "Russian", labelKey: "settings.language.ru", value: "ru" },
];

const LOCALE_PREFERENCE_LABEL_KEYS: Record<
  LocalePreference,
  { defaultMessage: string; key: TranslationKey }
> = {
  system: { defaultMessage: "System", key: "settings.language.system" },
  en: { defaultMessage: "English", key: "settings.language.en" },
  ru: { defaultMessage: "Russian", key: "settings.language.ru" },
};

const FAVICON_COLOR_OPTIONS: ReadonlyArray<{
  label: string;
  labelKey: TranslationKey;
  value: FaviconColorPreference;
}> = [
  {
    label: "Default",
    labelKey: "settings.appearance.favicon.default",
    value: "default",
  },
  { label: "Red", labelKey: "settings.appearance.favicon.red", value: "red" },
  {
    label: "Orange",
    labelKey: "settings.appearance.favicon.orange",
    value: "orange",
  },
  {
    label: "Yellow",
    labelKey: "settings.appearance.favicon.yellow",
    value: "yellow",
  },
  {
    label: "Green",
    labelKey: "settings.appearance.favicon.green",
    value: "green",
  },
  {
    label: "Teal",
    labelKey: "settings.appearance.favicon.teal",
    value: "teal",
  },
  {
    label: "Blue",
    labelKey: "settings.appearance.favicon.blue",
    value: "blue",
  },
  {
    label: "Purple",
    labelKey: "settings.appearance.favicon.purple",
    value: "purple",
  },
  {
    label: "Pink",
    labelKey: "settings.appearance.favicon.pink",
    value: "pink",
  },
];

const FAVICON_COLOR_LABEL_KEYS: Record<
  FaviconColorPreference,
  { defaultMessage: string; key: TranslationKey }
> = {
  blue: { defaultMessage: "Blue", key: "settings.appearance.favicon.blue" },
  default: {
    defaultMessage: "Default",
    key: "settings.appearance.favicon.default",
  },
  green: { defaultMessage: "Green", key: "settings.appearance.favicon.green" },
  orange: {
    defaultMessage: "Orange",
    key: "settings.appearance.favicon.orange",
  },
  pink: { defaultMessage: "Pink", key: "settings.appearance.favicon.pink" },
  purple: {
    defaultMessage: "Purple",
    key: "settings.appearance.favicon.purple",
  },
  red: { defaultMessage: "Red", key: "settings.appearance.favicon.red" },
  teal: { defaultMessage: "Teal", key: "settings.appearance.favicon.teal" },
  yellow: {
    defaultMessage: "Yellow",
    key: "settings.appearance.favicon.yellow",
  },
};

const SETTINGS_DROPDOWN_TRIGGER_CLASS =
  "h-7 w-full justify-between border-border/60 bg-card px-2 text-xs @min-[36rem]/settings:w-36";
const SETTINGS_DROPDOWN_CONTENT_CLASS =
  "min-w-[var(--radix-dropdown-menu-trigger-width)]";

const CREATE_CUSTOM_PALETTE_PROMPT =
  "Create a custom bb palette. First run `bb theme dir` to find the custom theme directory. Ask me for the palette name and visual direction, then create `<theme-dir>/<name>/theme.css` with light and dark theme variables compatible with bb's theme tokens.";
const PALETTE_SETTING_DESCRIPTION =
  "Palettes change bb's colors, including syntax colors in diffs and file previews. Choose a built-in palette or create one from a prompt.";

interface PaletteMenuItemProps {
  active: boolean;
  children: ReactNode;
  onPreview: (themeId: string | null) => void;
  onSelect: (themeId: string) => void;
  themeId: string;
}

function PaletteMenuItem({
  active,
  children,
  onPreview,
  onSelect,
  themeId,
}: PaletteMenuItemProps) {
  return (
    <DropdownMenuItem
      onFocus={() => onPreview(themeId)}
      onBlur={() => onPreview(null)}
      onSelect={() => onSelect(themeId)}
    >
      {children}
      <Icon
        name="Check"
        className={cn(
          "ml-auto",
          !active && "opacity-0",
          COARSE_POINTER_ICON_SIZE_CLASS,
        )}
      />
    </DropdownMenuItem>
  );
}

function FaviconColorPreview({ value }: { value: FaviconColorPreference }) {
  return (
    <span
      aria-hidden
      className={cn("size-4 shrink-0", value === "default" && "bg-foreground")}
      style={{
        mask: `url("${getFaviconGlyphHref()}") center / contain no-repeat`,
        ...(value === "default"
          ? undefined
          : { backgroundColor: FAVICON_COLOR_VALUES[value] }),
      }}
    />
  );
}

function FaviconColorSettingsControl({
  disabled,
  faviconColor,
  onFaviconColorChange,
}: FaviconColorSettingsControlProps) {
  const { t } = useTranslation();
  const faviconLabel = t("settings.appearance.favicon.label", "Favicon color");
  const currentColorMeta = FAVICON_COLOR_LABEL_KEYS[faviconColor];
  return (
    <SettingsWithControl
      label={faviconLabel}
      description={t(
        "settings.appearance.favicon.description",
        "Tint browser tabs to tell instances apart.",
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
            aria-label={faviconLabel}
            disabled={disabled}
          >
            <span className="flex min-w-0 items-center gap-2">
              <FaviconColorPreview value={faviconColor} />
              <span className="min-w-0 truncate">
                {t(currentColorMeta.key, currentColorMeta.defaultMessage)}
              </span>
            </span>
            <Icon
              name="ChevronDown"
              className="size-3.5 text-muted-foreground"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className={SETTINGS_DROPDOWN_CONTENT_CLASS}
        >
          {FAVICON_COLOR_OPTIONS.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onSelect={() => onFaviconColorChange(option.value)}
            >
              <FaviconColorPreview value={option.value} />
              {t(option.labelKey, option.label)}
              <Icon
                name="Check"
                className={cn(
                  "ml-auto",
                  faviconColor !== option.value && "opacity-0",
                  COARSE_POINTER_ICON_SIZE_CLASS,
                )}
              />
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </SettingsWithControl>
  );
}

const DIRECTORY_TARGET_PREFERENCE: LocalOpenTargetPreferenceDefinition = {
  capability: "openDirectory",
  emptyDescription: "No local app can open directories.",
  emptyDescriptionKey: "settings.files.emptyDirectory",
  label: "Directory default",
  labelKey: "settings.files.directoryDefault",
};

const FILE_TARGET_PREFERENCE: LocalOpenTargetPreferenceDefinition = {
  capability: "openFile",
  emptyDescription: "No local app can open files.",
  emptyDescriptionKey: "settings.files.emptyFile",
  label: "File default",
  labelKey: "settings.files.fileDefault",
};

function LocalOpenTargetPreferenceControl({
  definition,
  onTargetChange,
  preferredTargetId,
  targets,
}: LocalOpenTargetPreferenceControlProps) {
  const { t } = useTranslation();
  const compatibleTargets = useMemo(
    () =>
      targets.filter((target) =>
        supportsWorkspaceOpenTargetCapability({
          capability: definition.capability,
          target,
        }),
      ),
    [definition.capability, targets],
  );
  const resolvedTarget = useMemo(
    () =>
      resolvePreferredWorkspaceOpenTarget({
        capability: definition.capability,
        preferredTargetId,
        targets,
      }),
    [definition.capability, preferredTargetId, targets],
  );
  const unavailableMessage =
    compatibleTargets.length === 0
      ? t(definition.emptyDescriptionKey, definition.emptyDescription)
      : null;
  const selectedTargetId = resolvedTarget?.id ?? preferredTargetId;
  const buttonLabel =
    resolvedTarget?.label ??
    (preferredTargetId
      ? getWorkspaceOpenTargetFallbackLabel(preferredTargetId)
      : t("settings.files.unavailable", "Unavailable"));
  const definitionLabel = t(definition.labelKey, definition.label);

  return (
    <SettingsWithControl label={definitionLabel}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
            aria-label={definitionLabel}
          >
            <span className="flex min-w-0 items-center gap-2">
              {selectedTargetId ? (
                <WorkspaceOpenTargetIcon
                  {...(resolvedTarget
                    ? { target: resolvedTarget }
                    : { targetId: selectedTargetId })}
                  className="size-5"
                />
              ) : null}
              <span className="min-w-0 truncate">{buttonLabel}</span>
            </span>
            <Icon
              name="ChevronDown"
              className="size-3.5 text-muted-foreground"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className={SETTINGS_DROPDOWN_CONTENT_CLASS}
        >
          {unavailableMessage ? (
            <div
              role="note"
              className="px-2 py-[0.3125rem] text-xs leading-snug text-foreground"
            >
              {unavailableMessage}
            </div>
          ) : (
            compatibleTargets.map((target) => (
              <DropdownMenuItem
                key={target.id}
                onSelect={() => onTargetChange(target.id)}
              >
                <WorkspaceOpenTargetIcon target={target} className="size-5" />
                <span className="min-w-0 truncate">{target.label}</span>
                <Icon
                  name="Check"
                  className={cn(
                    "ml-auto",
                    resolvedTarget?.id !== target.id && "opacity-0",
                    COARSE_POINTER_ICON_SIZE_CLASS,
                  )}
                />
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </SettingsWithControl>
  );
}

async function requestLocalOpenTargetAccess(
  onRequestAccess: () => Promise<boolean>,
  setPending: (pending: boolean) => void,
  t: TranslatorFn,
): Promise<void> {
  setPending(true);
  try {
    await onRequestAccess();
  } catch (error) {
    showMutationErrorToast({
      error,
      fallbackMessage: t(
        "settings.files.localEditor.connectError",
        "Failed to connect to bb on this device",
      ),
    });
  } finally {
    setPending(false);
  }
}

export function LocalOpenTargetSettingsSection({
  accessState,
  directoryTargetId,
  fileTargetId,
  hasDaemon,
  onDirectoryTargetChange,
  onFileTargetChange,
  onRequestAccess,
  targets,
}: LocalOpenTargetSettingsSectionProps) {
  const { t } = useTranslation();
  const [accessRequestPending, setAccessRequestPending] = useState(false);

  if (accessState === "unavailable") {
    return null;
  }

  const handleRequestAccess = () =>
    requestLocalOpenTargetAccess(onRequestAccess, setAccessRequestPending, t);

  const sectionTitle = t("settings.files.title", "File preferences");

  if (!hasDaemon) {
    const accessDenied = accessState === "denied";
    const accessAvailable = accessState === "available";
    const descriptionText = accessDenied
      ? t(
          "settings.files.localEditor.denied",
          "Your browser blocked access to bb on this device. Allow local network access for this site in browser settings, then reload bb.",
        )
      : accessAvailable
        ? t(
            "settings.files.localEditor.available",
            "bb couldn’t connect to its local editor helper. Make sure the bb desktop app or CLI is running on this device, then retry. If it is already running, a remote browser origin may need to be configured.",
          )
        : t(
            "settings.files.localEditor.default",
            "Connect this browser to bb on this device so it can discover installed editors. bb only contacts the local helper after you choose Enable; your browser may ask for local network access.",
          );
    const buttonLabel = accessRequestPending
      ? accessAvailable
        ? t("settings.files.localEditor.retrying", "Retrying…")
        : t("settings.files.localEditor.enabling", "Enabling…")
      : accessDenied
        ? t("settings.files.localEditor.blocked", "Blocked")
        : accessAvailable
          ? t("settings.files.localEditor.retry", "Retry")
          : t("settings.files.localEditor.enable", "Enable");

    return (
      <SettingsSection title={sectionTitle}>
        <SettingsWithControl
          label={t(
            "settings.files.localEditor.label",
            "Local editor integration",
          )}
          description={
            <>
              {descriptionText}{" "}
              <a
                href={LOCAL_EDITOR_INTEGRATION_DOCS_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={(event) => {
                  event.preventDefault();
                  openUrlInExternalBrowser(LOCAL_EDITOR_INTEGRATION_DOCS_URL);
                }}
              >
                {t("settings.files.localEditor.setupGuide", "Setup guide")}
                <Icon
                  name="ExternalLink"
                  className="size-3 shrink-0"
                  aria-hidden
                />
              </a>
            </>
          }
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={accessRequestPending || accessDenied}
            onClick={() => void handleRequestAccess()}
          >
            {buttonLabel}
          </Button>
        </SettingsWithControl>
      </SettingsSection>
    );
  }

  return (
    <SettingsSection title={sectionTitle}>
      <div className="space-y-5">
        <LocalOpenTargetPreferenceControl
          definition={DIRECTORY_TARGET_PREFERENCE}
          onTargetChange={onDirectoryTargetChange}
          preferredTargetId={directoryTargetId}
          targets={targets}
        />
        <LocalOpenTargetPreferenceControl
          definition={FILE_TARGET_PREFERENCE}
          onTargetChange={onFileTargetChange}
          preferredTargetId={fileTargetId}
          targets={targets}
        />
      </div>
    </SettingsSection>
  );
}

const FOLLOW_UP_BEHAVIOR_OPTIONS = [
  {
    steerOnEnter: false,
    label: "Queue",
    labelKey: "settings.general.followup.queue.label" as const,
    description:
      "Enter adds a follow-up. It runs when the agent stops. Command+Enter (Ctrl+Enter on Windows and Linux) steers the run.",
    descriptionKey: "settings.general.followup.queue.description" as const,
  },
  {
    steerOnEnter: true,
    label: "Steer",
    labelKey: "settings.general.followup.steer.label" as const,
    description:
      "Enter steers the run now. Command+Enter (Ctrl+Enter on Windows and Linux) adds a follow-up for later.",
    descriptionKey: "settings.general.followup.steer.description" as const,
  },
] as const;
const MANAGED_BRANCH_PREFIX_EXAMPLE_SLUG = "fix-login-flow-thr_ab12cd34ef";

interface ManagedBranchPrefixSettingProps {
  disabled: boolean;
  onChange: (prefix: string) => Promise<void> | void;
  value: string;
}

function ManagedBranchPrefixSetting({
  disabled,
  onChange,
  value,
}: ManagedBranchPrefixSettingProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  const [committedValue, setCommittedValue] = useState(value);
  if (value !== committedValue) {
    setCommittedValue(value);
    setDraft(value);
  }

  const valid = managedBranchPrefixSchema.safeParse(draft).success;
  const commit = () => {
    if (!valid) {
      setDraft(value);
      return;
    }
    if (draft !== value) {
      void Promise.resolve(onChange(draft)).catch(() => setDraft(value));
    }
  };
  const label = t("settings.general.branchPrefix.label", "New branch prefix");

  return (
    <SettingsWithControl
      label={label}
      description={
        valid ? (
          t(
            "settings.general.branchPrefix.description",
            "bb puts this in front of every branch it creates for a worktree, such as {example}. Leave it empty for no prefix.",
            { example: `${draft}${MANAGED_BRANCH_PREFIX_EXAMPLE_SLUG}` },
          )
        ) : (
          <span className="text-destructive" role="alert">
            {t(
              "settings.general.branchPrefix.invalid",
              "This prefix cannot start a valid git branch name.",
            )}
          </span>
        )
      }
      controlPlacement="below"
    >
      <Input
        value={draft}
        aria-label={label}
        aria-invalid={!valid}
        disabled={disabled}
        placeholder={t(
          "settings.general.branchPrefix.placeholder",
          "No prefix",
        )}
        className={cn(
          "h-8 font-mono text-xs",
          !valid && "border-destructive focus-visible:ring-destructive",
        )}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (isNonImeKey(event, "Enter")) {
            event.preventDefault();
            commit();
          }
          if (isNonImeKey(event, "Escape")) {
            event.preventDefault();
            setDraft(value);
          }
        }}
      />
    </SettingsWithControl>
  );
}

export function AppearanceSettingsSection({
  appearance,
  appearanceDisabled,
  customThemes,
  pluginThemes,
  faviconColor,
  onAppearanceThemeChange,
  onAppearanceThemePrefetch,
  onAppearanceThemePreview,
  onFaviconColorChange,
  onCreatePalette,
  onThemePreferenceChange,
  themePreference,
}: AppearanceSettingsSectionProps) {
  const { t } = useTranslation();
  const paletteSelectedRef = useRef(false);
  const previewPalette = (themeId: string | null) => {
    if (themeId === null && paletteSelectedRef.current) return;
    onAppearanceThemePreview(themeId);
  };
  const selectPalette = (themeId: string) => {
    paletteSelectedRef.current = true;
    onAppearanceThemeChange(themeId);
  };
  const themeLabel = t("settings.appearance.theme.label", "Theme");
  const currentThemeMeta = THEME_PREFERENCE_LABEL_KEYS[themePreference];
  const paletteLabel = t("settings.appearance.palette.label", "Palette");
  return (
    <>
      <SettingsSection title={t("settings.appearance.theme.label", "Theme")}>
        <div className="space-y-5">
          <SettingsWithControl label={themeLabel}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
                  aria-label={themeLabel}
                >
                  {t(currentThemeMeta.key, currentThemeMeta.defaultMessage)}
                  <Icon
                    name="ChevronDown"
                    className="size-3.5 text-muted-foreground"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={SETTINGS_DROPDOWN_CONTENT_CLASS}
              >
                {THEME_PREFERENCE_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    onSelect={() => onThemePreferenceChange(option.value)}
                  >
                    {t(option.labelKey, option.label)}
                    <Icon
                      name="Check"
                      className={cn(
                        "ml-auto",
                        themePreference !== option.value && "opacity-0",
                        COARSE_POINTER_ICON_SIZE_CLASS,
                      )}
                    />
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </SettingsWithControl>

          <SettingsWithControl
            label={paletteLabel}
            description={t(
              "settings.appearance.palette.description",
              PALETTE_SETTING_DESCRIPTION,
            )}
          >
            <DropdownMenu
              onOpenChange={(open) => {
                if (open) {
                  paletteSelectedRef.current = false;
                  onAppearanceThemePrefetch([
                    ...builtInThemes.map((entry) => entry.id),
                    ...customThemes,
                    ...pluginThemes.map((theme) => theme.id),
                  ]);
                  return;
                }
                previewPalette(null);
              }}
            >
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
                  aria-label={paletteLabel}
                  disabled={appearanceDisabled}
                >
                  <span className="min-w-0 truncate">
                    {appPaletteLabel(appearance, pluginThemes)}
                  </span>
                  <Icon
                    name="ChevronDown"
                    className="size-3.5 text-muted-foreground"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={SETTINGS_DROPDOWN_CONTENT_CLASS}
              >
                {builtInThemes.map((entry) => (
                  <PaletteMenuItem
                    key={entry.id}
                    themeId={entry.id}
                    active={appearance.themeId === entry.id}
                    onPreview={previewPalette}
                    onSelect={selectPalette}
                  >
                    {entry.name}
                  </PaletteMenuItem>
                ))}
                {customThemes.map((name) => (
                  <PaletteMenuItem
                    key={`custom:${name}`}
                    themeId={name}
                    active={appearance.themeId === name}
                    onPreview={previewPalette}
                    onSelect={selectPalette}
                  >
                    {name}
                  </PaletteMenuItem>
                ))}
                {pluginThemes.map((theme) => (
                  <PaletteMenuItem
                    key={theme.id}
                    themeId={theme.id}
                    active={appearance.themeId === theme.id}
                    onPreview={previewPalette}
                    onSelect={selectPalette}
                  >
                    {theme.name}
                    <span className="text-muted-foreground">
                      ({theme.pluginId})
                    </span>
                  </PaletteMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onCreatePalette}>
                  <Icon
                    name="Plus"
                    className={COARSE_POINTER_ICON_SIZE_CLASS}
                  />
                  {t("settings.appearance.palette.create", "Create")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SettingsWithControl>

          <FaviconColorSettingsControl
            disabled={appearanceDisabled}
            faviconColor={faviconColor}
            onFaviconColorChange={onFaviconColorChange}
          />
          <AppIconSettingsControl />
        </div>
      </SettingsSection>
      <ThemeBuilderSection
        appearance={appearance}
        faviconColor={faviconColor}
        disabled={appearanceDisabled}
      />
      <SettingsSection
        title={t("settings.appearance.interface.title", "Interface")}
      >
        <div className="space-y-5">
          <SplitDimmingSetting />
          <PluginSlotChoiceRows />
          <SidebarFooterSettings />
        </div>
      </SettingsSection>
      <MarkdownRendererChoicesSection />
    </>
  );
}

export function GeneralSettingsSection({
  confirmDesktopQuit,
  desktopQuitConfirmationAvailable,
  onConfirmDesktopQuitChange,
  confirmThreadArchive,
  onConfirmThreadArchiveChange,
  keepHistoryAfterContextClear,
  onKeepHistoryAfterContextClearChange,
  summarizeShellCommands,
  onSummarizeShellCommandsChange,
  resumeThreadsAfterRestart,
  onResumeThreadsAfterRestartChange,
  desktopBrowserAvailable,
  generalSettingsDisabled,
  managedBranchPrefix,
  navigateToThreadAfterCreate,
  onManagedBranchPrefixChange,
  onNavigateToThreadAfterCreateChange,
  onOpenLinksInAppBrowserChange,
  onRewriteLocalhostLinksChange,
  onSteerActiveThreadOnEnterChange,
  onTerminalCopyOnSelectChange,
  terminalCopyOnSelect,
  openLinksInAppBrowser,
  rewriteLocalhostLinks,
  steerActiveThreadOnEnter,
}: GeneralSettingsSectionProps) {
  const { t } = useTranslation();
  const [localePreference, setLocalePreference] = useLocalePreference();
  const localhostRewriteDescription = localhostLinkRewriteDescription(
    typeof window === "undefined" ? undefined : window.location.hostname,
  );
  const languageLabel = t("settings.language.title", "Interface language");
  const currentLocaleMeta = LOCALE_PREFERENCE_LABEL_KEYS[localePreference];
  const navigateToThreadLabel = t(
    "settings.general.navigateToThread.label",
    "Navigate to threads on creation",
  );
  const followupLabel = t(
    "settings.general.followup.label",
    "Default thread followup behavior",
  );
  const confirmDesktopQuitLabel = t(
    "settings.general.confirmDesktopQuit.label",
    "Ask before quitting",
  );
  const confirmThreadArchiveLabel = t(
    "settings.general.confirmThreadArchive.label",
    "Thread archive confirmation",
  );
  const keepHistoryLabel = t(
    "settings.general.keepHistoryAfterContextClear.label",
    "Show messages from before a context clear",
  );
  const resumeThreadsLabel = t(
    "settings.general.resumeThreadsAfterRestart.label",
    "Resume interrupted threads after a restart",
  );
  const summarizeShellLabel = t(
    "settings.general.summarizeShellCommands.label",
    "Summarize shell commands",
  );
  const inAppBrowserLabel = t(
    "settings.general.inAppBrowser.label",
    "Open links in the in-app browser",
  );
  const rewriteLocalhostLabel = t(
    "settings.general.rewriteLocalhost.label",
    "Rewrite localhost links",
  );
  const copyOnSelectLabel = t(
    "settings.general.terminalCopyOnSelect.label",
    "Copy on select",
  );

  return (
    <>
      <SettingsSection title={t("settings.language.sectionTitle", "Language")}>
        <SettingsWithControl
          label={languageLabel}
          description={t(
            "settings.language.description",
            "Choose the display language for bb.",
          )}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
                aria-label={languageLabel}
              >
                {t(currentLocaleMeta.key, currentLocaleMeta.defaultMessage)}
                <Icon
                  name="ChevronDown"
                  className="size-3.5 text-muted-foreground"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className={SETTINGS_DROPDOWN_CONTENT_CLASS}
            >
              {LOCALE_PREFERENCE_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onSelect={() => setLocalePreference(option.value)}
                >
                  {t(option.labelKey, option.label)}
                  <Icon
                    name="Check"
                    className={cn(
                      "ml-auto",
                      localePreference !== option.value && "opacity-0",
                      COARSE_POINTER_ICON_SIZE_CLASS,
                    )}
                  />
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </SettingsWithControl>
      </SettingsSection>
      <SettingsSection
        title={t("settings.general.threadsAndEditing.title", "Threads")}
      >
        <div className="space-y-5">
          <SettingsWithControl label={navigateToThreadLabel}>
            <Switch
              checked={navigateToThreadAfterCreate}
              onCheckedChange={onNavigateToThreadAfterCreateChange}
              aria-label={navigateToThreadLabel}
            />
          </SettingsWithControl>

          <SettingsWithControl
            label={followupLabel}
            description={t(
              "settings.general.followup.description",
              "What Enter does in the prompt box while the thread runs.",
            )}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
                  disabled={generalSettingsDisabled}
                  aria-label={followupLabel}
                >
                  {steerActiveThreadOnEnter
                    ? t("settings.general.followup.steer.label", "Steer")
                    : t("settings.general.followup.queue.label", "Queue")}
                  <Icon
                    name="ChevronDown"
                    className="size-3.5 text-muted-foreground"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={cn(SETTINGS_DROPDOWN_CONTENT_CLASS, "max-w-72")}
              >
                {FOLLOW_UP_BEHAVIOR_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option.label}
                    className="items-start"
                    onSelect={() =>
                      onSteerActiveThreadOnEnterChange(option.steerOnEnter)
                    }
                  >
                    <span className="min-w-0">
                      <span className="block">
                        {t(option.labelKey, option.label)}
                      </span>
                      <span className="block text-2xs leading-snug text-subtle-foreground">
                        {t(option.descriptionKey, option.description)}
                      </span>
                    </span>
                    <Icon
                      name="Check"
                      className={cn(
                        "ml-auto",
                        steerActiveThreadOnEnter !== option.steerOnEnter &&
                          "opacity-0",
                        COARSE_POINTER_ICON_SIZE_CLASS,
                      )}
                    />
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </SettingsWithControl>

          {desktopQuitConfirmationAvailable ? (
            <SettingsWithControl
              label={confirmDesktopQuitLabel}
              description={t(
                "settings.general.confirmDesktopQuit.description",
                "Ask first when quitting the desktop app would stop agents working on this computer's bb server. Shown only while this window uses that server.",
              )}
            >
              <Switch
                checked={confirmDesktopQuit}
                disabled={generalSettingsDisabled}
                onCheckedChange={onConfirmDesktopQuitChange}
                aria-label={confirmDesktopQuitLabel}
              />
            </SettingsWithControl>
          ) : null}

          <SettingsWithControl
            label={confirmThreadArchiveLabel}
            description={t(
              "settings.general.confirmThreadArchive.description",
              "Ask before archiving a thread with unarchived child threads.",
            )}
          >
            <Switch
              checked={confirmThreadArchive}
              disabled={generalSettingsDisabled}
              onCheckedChange={onConfirmThreadArchiveChange}
              aria-label={confirmThreadArchiveLabel}
            />
          </SettingsWithControl>

          <SettingsWithControl
            label={keepHistoryLabel}
            description={t(
              "settings.general.keepHistoryAfterContextClear.description",
              "Earlier messages stay in the thread for you to read. The agent doesn't see them.",
            )}
          >
            <Switch
              checked={keepHistoryAfterContextClear}
              disabled={generalSettingsDisabled}
              onCheckedChange={onKeepHistoryAfterContextClearChange}
              aria-label={keepHistoryLabel}
            />
          </SettingsWithControl>

          <SettingsWithControl
            label={resumeThreadsLabel}
            description={t(
              "settings.general.resumeThreadsAfterRestart.description",
              "Resume threads interrupted by an update, crash or restart, and tell the agent what was cut off. Queued messages send afterward.",
            )}
          >
            <Switch
              checked={resumeThreadsAfterRestart}
              disabled={generalSettingsDisabled}
              onCheckedChange={onResumeThreadsAfterRestartChange}
              aria-label={resumeThreadsLabel}
            />
          </SettingsWithControl>

          <SettingsWithControl
            label={summarizeShellLabel}
            description={t(
              "settings.general.summarizeShellCommands.description",
              "Show short summaries for commands that read, list, or search files. Turn off to show command text and let you expand each command to view its output.",
            )}
          >
            <Switch
              checked={summarizeShellCommands}
              disabled={generalSettingsDisabled}
              onCheckedChange={onSummarizeShellCommandsChange}
              aria-label={summarizeShellLabel}
            />
          </SettingsWithControl>
        </div>
      </SettingsSection>
      <SettingsSection title={t("settings.general.links.title", "Links")}>
        <div className="space-y-5">
          {desktopBrowserAvailable ? (
            <SettingsWithControl
              label={inAppBrowserLabel}
              description={t(
                "settings.general.inAppBrowser.description",
                "Open web links inside bb.",
              )}
            >
              <Switch
                checked={openLinksInAppBrowser}
                onCheckedChange={onOpenLinksInAppBrowserChange}
                aria-label={inAppBrowserLabel}
              />
            </SettingsWithControl>
          ) : null}

          {localhostRewriteDescription !== null ? (
            <SettingsWithControl
              label={rewriteLocalhostLabel}
              description={
                <span className="break-words [overflow-wrap:anywhere]">
                  {localhostRewriteDescription}
                </span>
              }
            >
              <Switch
                checked={rewriteLocalhostLinks}
                onCheckedChange={onRewriteLocalhostLinksChange}
                aria-label={rewriteLocalhostLabel}
              />
            </SettingsWithControl>
          ) : null}
          <ApplicationLinkApprovalsSettings />
        </div>
      </SettingsSection>
      <SettingsSection
        title={t("settings.general.terminals.title", "Terminals")}
      >
        <SettingsWithControl
          label={copyOnSelectLabel}
          description={t(
            "settings.general.terminalCopyOnSelect.description",
            "Automatically copy selected terminal text and show a notification. Does not affect text elsewhere in the app. Linux middle-click paste uses the primary selection independently.",
          )}
        >
          <Switch
            checked={terminalCopyOnSelect}
            disabled={generalSettingsDisabled}
            onCheckedChange={onTerminalCopyOnSelectChange}
            aria-label={copyOnSelectLabel}
          />
        </SettingsWithControl>
      </SettingsSection>
      <SettingsSection title={t("settings.general.git.title", "Git")}>
        <div className="space-y-5">
          <ManagedBranchPrefixSetting
            value={managedBranchPrefix}
            disabled={generalSettingsDisabled}
            onChange={onManagedBranchPrefixChange}
          />
        </div>
      </SettingsSection>
    </>
  );
}

export function PrivacySettingsSection({
  disabled,
  enabled,
  onEnabledChange,
  streamerMode,
  onStreamerModeChange,
  telemetryEnabled,
  onTelemetryEnabledChange,
}: PrivacySettingsSectionProps) {
  const { t } = useTranslation();
  const streamerModeLabel = t(
    "settings.privacy.streamerMode.label",
    "Streamer mode",
  );
  const telemetryLabel = t(
    "settings.privacy.telemetry.label",
    "Share anonymous usage data",
  );
  const diagnosticEventsLabel = t(
    "settings.privacy.diagnosticEvents.label",
    "Show diagnostic events",
  );
  return (
    <SettingsSection
      title={t("settings.privacy.title", "Privacy & diagnostics")}
    >
      <div className="space-y-5">
        <SettingsWithControl
          label={streamerModeLabel}
          description={t(
            "settings.privacy.streamerMode.description",
            "Hide the custom models from config.json in every model picker, so a screen share does not show them.",
          )}
        >
          <Switch
            checked={streamerMode}
            disabled={disabled}
            onCheckedChange={onStreamerModeChange}
            aria-label={streamerModeLabel}
          />
        </SettingsWithControl>

        <SettingsWithControl
          label={telemetryLabel}
          description={t(
            "settings.privacy.telemetry.description",
            "Send anonymous usage data, such as app starts, setup progress and feature use, to help improve bb. Turning this off takes effect immediately for this server.",
          )}
        >
          <Switch
            checked={telemetryEnabled}
            disabled={disabled}
            onCheckedChange={onTelemetryEnabledChange}
            aria-label={telemetryLabel}
          />
        </SettingsWithControl>

        <SettingsWithControl
          label={diagnosticEventsLabel}
          description={t(
            "settings.privacy.diagnosticEvents.description",
            "Show provider environment resolution and unhandled provider events for troubleshooting.",
          )}
        >
          <Switch
            checked={enabled}
            disabled={disabled}
            onCheckedChange={onEnabledChange}
            aria-label={diagnosticEventsLabel}
          />
        </SettingsWithControl>
      </div>
    </SettingsSection>
  );
}

const EXPERIMENT_DEFINITIONS: Record<
  ExperimentKey,
  {
    description: string;
    descriptionKey?: TranslationKey;
    label: string;
    labelKey?: TranslationKey;
  }
> = {
  compactExpiredCache: {
    label: "Compact before resuming expired sessions",
    labelKey: "settings.experiments.compactExpiredCache.label",
    description:
      "When an idle thread holds at least 100k tokens and its prompt cache has expired, the composer offers to compact before your next send. Works with supported providers (e.g. Claude Code, Pi).",
    descriptionKey: "settings.experiments.compactExpiredCache.description",
  },
  performanceDiagnostics: {
    label: "Server performance diagnostics",
    labelKey: "settings.experiments.performanceDiagnostics.label",
    description:
      "Collect CPU profiles and detailed performance logs while the server was launched with --perf-diagnostics. Turning this off stops collection; saved profiles remain.",
    descriptionKey: "settings.experiments.performanceDiagnostics.description",
  },
  pluginUpdates: {
    label: "Plugin updates",
    labelKey: "settings.experiments.pluginUpdates.label",
    description:
      "List plugins with updates on the Updates page, update them one by one or all at once, and count them in the sidebar updates badge.",
    descriptionKey: "settings.experiments.pluginUpdates.description",
  },
  serverRoutes: {
    label: "Multiple server routes and device sign-in",
    labelKey: "settings.experiments.serverRoutes.label",
    description:
      "Machines learn every route in Settings → Machines (such as bb connect, Tailscale, the local network or your own address) and connect over the highest one in your order that answers. Adds Settings → Devices, where you sign in other browsers, phones and computers and can require sign-in, which the Local network route needs. Turning this off also turns off Require sign-in.",
    descriptionKey: "settings.experiments.serverRoutes.description",
  },
  inlineVisEmbedAssets: {
    label: "Show images in remote inline visualizations",
    labelKey: "settings.experiments.inlineVisEmbedAssets.label",
    description:
      "Inline visualizations of HTML files carry the images, stylesheets, scripts and media they reference, so those load when you use bb through bb connect. A page with many or large files takes longer to appear.",
    descriptionKey: "settings.experiments.inlineVisEmbedAssets.description",
  },
  replyToThreads: {
    label: "Reply to several threads",
    labelKey: "settings.experiments.replyToThreads.label",
    description:
      "Select threads in the sidebar and choose Reply to N threads to send one follow-up to all of them from a single composer. Threads that are working queue it or take it now, following your follow-up setting.",
    descriptionKey: "settings.experiments.replyToThreads.description",
  },
  bbHarness: {
    label: "bb harness",
    labelKey: "settings.experiments.bbHarness.label",
    description:
      "An agent that runs inside the bb server and reaches your machines through its tools, so a thread needs no project and no machine to start. Adds bb harness to the model picker; sign in to a model provider under Settings → Plugins → bb harness. While this is off, bb harness threads can be read but not continued.",
    descriptionKey: "settings.experiments.bbHarness.description",
  },
  mcpGateway: {
    label: "MCP connections",
    labelKey: "settings.experiments.mcpGateway.label",
    description:
      "Connect an MCP server to bb once and its tools are there for agents. Manage connections with bb mcp-gateway; header values such as API keys are stored encrypted on this server and are never shown again.",
    descriptionKey: "settings.experiments.mcpGateway.description",
  },
  sidebarPagination: {
    label: "Sidebar pagination",
    labelKey: "settings.experiments.sidebarPagination.label",
    description:
      "Load the Custom thread list in pages on desktop and mobile when using default sorting and grouping. Pinned threads are always shown.",
    descriptionKey: "settings.experiments.sidebarPagination.description",
  },
  serverMove: {
    label: "Server move",
    labelKey: "settings.experiments.serverMove.label",
    description:
      "Move the bb server to another machine from Settings → Machines, and export or import server data with bb server.",
    descriptionKey: "settings.experiments.serverMove.description",
  },
};
export function visibleExperimentKeys(
  performanceDiagnosticsAvailable: boolean,
): ExperimentKey[] {
  return experimentKeys.filter(
    (experimentKey) =>
      experimentKey !== "performanceDiagnostics" ||
      performanceDiagnosticsAvailable,
  );
}

export function ExperimentsSettingsSection({
  performanceDiagnosticsAvailable,
  disabled,
  earlyAdopter,
  onEarlyAdopterChange,
  experiments,
  onExperimentChange,
}: ExperimentsSettingsSectionProps) {
  const { t } = useTranslation();
  const earlyAdopterBadge = t(
    "settings.experiments.earlyAdopter.badge",
    "Early adopter",
  );
  return (
    <>
      <SettingsSection
        banner={
          <section
            data-settings-anchor={earlyAdopterBadge}
            aria-label={earlyAdopterBadge}
            className="flex scroll-mt-4 items-start gap-3 rounded-lg border border-border bg-accent px-4 py-3.5"
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-background">
              <Icon
                name="Beaker"
                className="size-4 text-foreground"
                aria-hidden
              />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-foreground">
                {t(
                  "settings.experiments.earlyAdopter.title",
                  "Become an early adopter",
                )}
              </h3>
              <p className="mt-0.5 text-xs leading-snug text-subtle-foreground">
                {t(
                  "settings.experiments.earlyAdopter.description",
                  "Get new experiments turned on by default sooner and help us try out features before they reach everyone. Turn this off anytime; experiments you switch yourself keep your choice.",
                )}
              </p>
            </div>
            <Switch
              checked={earlyAdopter}
              disabled={disabled}
              onCheckedChange={onEarlyAdopterChange}
              aria-label={earlyAdopterBadge}
            />
          </section>
        }
      >
        <div className="space-y-5">
          {visibleExperimentKeys(performanceDiagnosticsAvailable).map(
            (experimentKey) => {
              const definition = EXPERIMENT_DEFINITIONS[experimentKey];
              const label = definition.labelKey
                ? t(definition.labelKey, definition.label)
                : definition.label;
              return (
                <SettingsWithControl
                  key={experimentKey}
                  label={label}
                  labelBadge={
                    earlyAdopterExperiments[experimentKey]
                      ? earlyAdopterBadge
                      : undefined
                  }
                  description={
                    definition.descriptionKey
                      ? t(definition.descriptionKey, definition.description)
                      : definition.description
                  }
                >
                  <Switch
                    checked={experiments[experimentKey]}
                    disabled={disabled}
                    onCheckedChange={(enabled) =>
                      onExperimentChange(experimentKey, enabled)
                    }
                    aria-label={label}
                  />
                </SettingsWithControl>
              );
            },
          )}
        </div>
      </SettingsSection>
    </>
  );
}

export function SettingsView() {
  const { t } = useTranslation();
  const openNewThread = useOpenNewThread();
  const themePreference = useThemePreference();
  const systemConfigQuery = useSystemConfig();
  const { hasDaemon } = useHostDaemon();
  const { accessState, requestAccess } = useLocalHostDaemonAccess();
  const { workspaceOpenTargets } = useWorkspaceOpenTargets({
    enabled: hasDaemon,
  });
  const [directoryTargetId, setDirectoryTargetId] =
    useWorkspaceOpenTargetPreference(workspaceOpenTargets);
  const [fileTargetId, setFileTargetId] =
    useFileOpenTargetPreference(workspaceOpenTargets);
  const [openLinksInAppBrowser, setOpenLinksInAppBrowser] =
    useOpenLinksInAppBrowserPreference();
  const [rewriteLocalhostLinks, setRewriteLocalhostLinks] =
    useRewriteLocalhostLinksPreference();
  const [navigateToThreadAfterCreate, setNavigateToThreadAfterCreate] =
    useNavigateToThreadAfterCreatePreference();
  const [desktopBrowserAvailable] = useState(isDesktopBrowserAvailable);
  const desktopQuitConfirmationAvailable = useIsDesktopLocalServerActive();
  const experiments = systemConfigQuery.data?.experiments ?? defaultExperiments;
  const updateExperimentsMutation = useUpdateExperiments();
  const generalSettings =
    systemConfigQuery.data?.generalSettings ?? defaultAppSettings;
  const updateGeneralSettingsMutation = useUpdateGeneralSettings();
  const appearance = systemConfigQuery.data?.appearance ?? defaultAppTheme;
  const updateAppearanceMutation = useUpdateAppearance();
  const appThemePreview = useAppThemePreview();
  const location = useLocation();
  const { activePluginId, activeSection, hasUnknownSection } =
    useSettingsNavState();
  useRevealSettingsSearchTarget();
  if (hasUnknownSection) {
    return <Navigate to={SETTINGS_ROUTE_PATH} replace />;
  }
  if (
    activeSection === "devices" &&
    systemConfigQuery.data?.experiments.serverRoutes === false
  ) {
    return <Navigate to={SETTINGS_ROUTE_PATH} replace />;
  }

  if (activeSection === "plugins") {
    const pluginId = matchPath(SETTINGS_PLUGIN_ROUTE_PATH, location.pathname)
      ?.params.pluginId;
    return (
      <div className="-mx-4 -mt-4 flex min-h-0 flex-1 flex-col overflow-hidden md:-mx-5 md:-mt-5">
        {pluginId ? (
          <PluginDetailPaneView pluginId={pluginId} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col pt-4 md:pt-5">
            <PluginsOverview mode="installed" />
          </div>
        )}
      </div>
    );
  }

  let content: ReactNode = null;
  if (activePluginId !== null) {
    content = <PluginSettingsPage pluginId={activePluginId} />;
  } else if (activeSection === "providers") {
    content = (
      <ProvidersSettingsSection
        disabled={systemConfigQuery.data === undefined}
        generalSettings={generalSettings}
        onGeneralSettingsChange={(next) =>
          updateGeneralSettingsMutation.mutateAsync(next).catch(() => undefined)
        }
      />
    );
  } else if (activeSection === "ai-services") {
    content = <AiServicesSettingsSection />;
  } else if (activeSection === "appearance") {
    content = (
      <AppearanceSettingsSection
        appearance={appearance}
        appearanceDisabled={
          systemConfigQuery.data === undefined ||
          updateAppearanceMutation.isPending
        }
        customThemes={systemConfigQuery.data?.customThemes ?? []}
        pluginThemes={systemConfigQuery.data?.pluginThemes ?? []}
        faviconColor={appearance.faviconColor}
        themePreference={themePreference}
        onAppearanceThemeChange={(themeId) =>
          updateAppearanceMutation.mutate(
            {
              themeId,
              faviconColor: appearance.faviconColor,
            },
            { onError: () => appThemePreview.previewTheme(null) },
          )
        }
        onAppearanceThemePrefetch={appThemePreview.prefetchThemes}
        onAppearanceThemePreview={appThemePreview.previewTheme}
        onCreatePalette={() =>
          openNewThread({
            focusPrompt: true,
            initialPrompt: t(
              "settings.appearance.palette.createPrompt",
              CREATE_CUSTOM_PALETTE_PROMPT,
            ),
          })
        }
        onFaviconColorChange={(faviconColor) =>
          updateAppearanceMutation.mutate({
            themeId: appearance.themeId,
            faviconColor,
          })
        }
        onThemePreferenceChange={setPreferredTheme}
      />
    );
  } else if (activeSection === "keyboard") {
    content = <KeyboardSettingsSection />;
  } else if (activeSection === "browser") {
    content = <BrowserSettingsSection />;
  } else if (activeSection === "files") {
    content = (
      <>
        <LocalOpenTargetSettingsSection
          accessState={accessState}
          directoryTargetId={directoryTargetId}
          fileTargetId={fileTargetId}
          hasDaemon={hasDaemon}
          onDirectoryTargetChange={setDirectoryTargetId}
          onFileTargetChange={setFileTargetId}
          onRequestAccess={requestAccess}
          targets={workspaceOpenTargets}
        />
        <FileOpenerChoicesSection />
      </>
    );
  } else if (activeSection === "projects") {
    content = <ProjectsSettingsSection />;
  } else if (activeSection === "machines") {
    content = (
      <MachinesSettingsSection>
        <MachineAccessSettings />
      </MachinesSettingsSection>
    );
  } else if (activeSection === "environment-variables") {
    content = <MachineEnvironmentSettings />;
  } else if (activeSection === "updates") {
    content = <UpdatesSettingsSection />;
  } else if (activeSection === "mobile") {
    content = <MobileAppSection />;
  } else if (activeSection === "devices") {
    content = <DevicesSettingsSection />;
  } else if (activeSection === "experiments") {
    content = (
      <ExperimentsSettingsSection
        disabled={systemConfigQuery.data === undefined}
        earlyAdopter={generalSettings.earlyAdopter}
        onEarlyAdopterChange={(enabled) =>
          updateGeneralSettingsMutation.mutate({ earlyAdopter: enabled })
        }
        experiments={experiments}
        performanceDiagnosticsAvailable={
          systemConfigQuery.data?.performanceDiagnosticsAvailable ?? false
        }
        onExperimentChange={(key, enabled) =>
          updateExperimentsMutation.mutate({ [key]: enabled })
        }
      />
    );
  } else if (activeSection === "marketplaces") {
    content = <MarketplacesSettingsSection />;
  } else if (activeSection === "community") {
    content = (
      <CommunitySettingsSection
        setupGuideDisabled={systemConfigQuery.data === undefined}
        onReplaySetupGuide={() =>
          updateGeneralSettingsMutation.mutate({
            ...generalSettings,
            onboardingCompletedAt: null,
          })
        }
      />
    );
  } else if (activeSection === "archived") {
    content = <ArchivedThreadsSettingsSection />;
  } else {
    content = (
      <>
        <GeneralSettingsSection
          confirmDesktopQuit={generalSettings.confirmDesktopQuit}
          desktopQuitConfirmationAvailable={desktopQuitConfirmationAvailable}
          onConfirmDesktopQuitChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              confirmDesktopQuit: enabled,
            })
          }
          confirmThreadArchive={generalSettings.confirmThreadArchive}
          onConfirmThreadArchiveChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              confirmThreadArchive: enabled,
            })
          }
          keepHistoryAfterContextClear={
            generalSettings.keepHistoryAfterContextClear
          }
          onKeepHistoryAfterContextClearChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              ...generalSettings,
              keepHistoryAfterContextClear: enabled,
            })
          }
          resumeThreadsAfterRestart={generalSettings.resumeThreadsAfterRestart}
          onResumeThreadsAfterRestartChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              resumeThreadsAfterRestart: enabled,
            })
          }
          summarizeShellCommands={generalSettings.summarizeShellCommands}
          onSummarizeShellCommandsChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              summarizeShellCommands: enabled,
            })
          }
          desktopBrowserAvailable={desktopBrowserAvailable}
          generalSettingsDisabled={systemConfigQuery.data === undefined}
          managedBranchPrefix={generalSettings.managedBranchPrefix}
          onManagedBranchPrefixChange={async (prefix) => {
            await updateGeneralSettingsMutation.mutateAsync({
              managedBranchPrefix: prefix,
            });
          }}
          navigateToThreadAfterCreate={navigateToThreadAfterCreate}
          openLinksInAppBrowser={openLinksInAppBrowser}
          rewriteLocalhostLinks={rewriteLocalhostLinks}
          steerActiveThreadOnEnter={generalSettings.steerActiveThreadOnEnter}
          terminalCopyOnSelect={generalSettings.terminalCopyOnSelect}
          onTerminalCopyOnSelectChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              ...generalSettings,
              terminalCopyOnSelect: enabled,
            })
          }
          onNavigateToThreadAfterCreateChange={setNavigateToThreadAfterCreate}
          onOpenLinksInAppBrowserChange={setOpenLinksInAppBrowser}
          onRewriteLocalhostLinksChange={setRewriteLocalhostLinks}
          onSteerActiveThreadOnEnterChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              steerActiveThreadOnEnter: enabled,
            })
          }
        />
        <CliCommandSettingsSection />
        <CliSkillsSettingsSection />
        <VoiceInputSettingsSection />
        <SpeechSettingsSection />
        <PrivacySettingsSection
          telemetryEnabled={generalSettings.telemetryEnabled}
          onTelemetryEnabledChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              telemetryEnabled: enabled,
            })
          }
          streamerMode={generalSettings.streamerMode}
          onStreamerModeChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              streamerMode: enabled,
            })
          }
          enabled={generalSettings.showDiagnosticEvents}
          disabled={systemConfigQuery.data === undefined}
          onEnabledChange={(enabled) =>
            updateGeneralSettingsMutation.mutate({
              showDiagnosticEvents: enabled,
            })
          }
        />
      </>
    );
  }

  return (
    <PageShell contentClassName="pt-4 md:pt-5">
      <div className="mx-auto w-full max-w-3xl pb-10">
        {activeSection === null || settingsPageOwnsHeader(activeSection) ? (
          content
        ) : (
          <SettingsPage section={activeSection}>{content}</SettingsPage>
        )}
      </div>
    </PageShell>
  );
}
