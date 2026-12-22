import { useEffect, useMemo, useState } from "react";
import "./bento.css";
import { Link, matchPath, useLocation, useNavigate } from "react-router-dom";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { PERSONAL_PROJECT_ID } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { useIsCompactViewport } from "@bb/shared-ui/hooks/use-compact-viewport";
import { Popover, PopoverContent, PopoverTrigger } from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import { Tooltip, TooltipContent, TooltipTrigger } from "@bb/shared-ui/tooltip";
import { useAppCommandRunner } from "@/components/commands/AppCommandProvider";
import { preloadThreadSecondaryPanel } from "@/components/secondary-panel/lazySecondaryPanelComponents";
import { RIGHT_PANEL_TOGGLE_ICON_NAME } from "@/components/secondary-panel/panelToggleControlState";
import {
  SidebarTrigger,
  useIsSidebarFramed,
  useIsSidebarShowing,
  useSidebarKeepsCollapsedRail,
} from "@/components/ui/sidebar.js";
import { useDesktopWindowState } from "@/hooks/useDesktopWindowState";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useThread } from "@/hooks/queries/thread-queries";
import { useRouteState } from "@/hooks/useRouteState";
import {
  getBbDesktopInfo,
  MACOS_CHROME_CONTROL_NO_DRAG_CLASS,
  MACOS_TRAFFIC_LIGHT_RESERVE_PADDING_CLASS,
  MACOS_WINDOW_DRAG_CLASS,
  shouldReserveMacosTrafficLights,
  shouldUseMacosDesktopChrome,
} from "@/lib/bb-desktop";
import { useBentoAttentionModeHotkeys } from "@/lib/bento/attention-modes";
import {
  bentoActiveDeviceAtom,
  bentoEditModeAtom,
  bentoFavoriteProjectIdsAtom,
  bentoLayoutsAtom,
  bentoPreviewDeviceAtom,
  bentoProjectPresetsAtom,
  bentoSessionStageAtom,
  bentoWorkspaceEnabledAtom,
  resetScopeLayouts,
  updateScopeDevicePlacements,
} from "@/lib/bento/atoms";
import { isBentoComposeLocation } from "@/lib/bento/compose-route";
import {
  addWidgetToScopeLayouts,
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  getColsForDevice,
  normalizeScopeDeviceLayouts,
  removeTileFromScopeLayouts,
} from "@/lib/bento/grid-math";
import {
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  OFFICE_SCOPE_KEY,
  OFFICE_WIDGET_CATALOG,
} from "@/lib/bento/office-catalog";
import { usePluginBentoWidgets } from "@/lib/bento/plugin-widgets";
import {
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  getProjectScopeKey,
  PROJECT_WIDGET_CATALOG,
} from "@/lib/bento/project-catalog";
import {
  buildProjectPresetDeviceLayouts,
  PROJECT_WORKSPACE_PRESETS,
  type ProjectPresetId,
} from "@/lib/bento/project-presets";
import { setSessionMode } from "@/lib/bento/session-stage";
import { useResolvedBentoSessionMode } from "@/lib/bento/useResolvedBentoSessionMode";
import type { BentoDeviceProfile, BentoWidgetMeta } from "@/lib/bento/types";
import { usePluginDisplayName } from "@/lib/plugin-logos";
import { usePluginSlots } from "@/lib/plugin-slots";
import { useRootComposeProjectId } from "@/lib/root-compose-selection";
import {
  APP_ROOT_ROUTE_PATH,
  getLegacyProjectComposeRoutePath,
  isPluginsRoutePath,
  isProjectlessProjectId,
  isSkillsRoutePath,
  LEGACY_PROJECT_COMPOSE_ROUTE_PATH,
  PLUGIN_PANEL_ROUTE_PATH,
  PROJECTS_ROUTE_PATH,
  SETTINGS_ROUTE_PATH,
} from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { BentoAttentionModePicker } from "./BentoAttentionModePicker";
import { PipLaunchButton } from "@/components/layout/PipLaunchButton";
import { BentoPulsePopover } from "./BentoPulsePopover";
import { BentoQuickInboxPopover } from "./BentoQuickInboxPopover";
import { BentoThreadSplitControls } from "./BentoThreadSplitControls";

const DEVICE_PREVIEW_OPTIONS: readonly {
  device: BentoDeviceProfile;
  label: string;
  icon: "Laptop" | "AppWindow" | "Smartphone";
}[] = [
  { device: "desktop", label: "Десктоп", icon: "Laptop" },
  { device: "tablet", label: "Планшет", icon: "AppWindow" },
  { device: "mobile", label: "Телефон", icon: "Smartphone" },
];

const DEVICE_LABELS: Readonly<Record<BentoDeviceProfile, string>> = {
  desktop: "Десктоп",
  tablet: "Планшет",
  mobile: "Телефон",
};

function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function BentoTopCompass() {
  const navigate = useNavigate();
  const location = useLocation();
  const runner = useAppCommandRunner();
  const openNewThread = useOpenNewThread();
  const { projectId, threadId, isRootView, isThreadView } = useRouteState();
  const { data: sidebarData } = useSidebarNavigation();
  const { navPanels } = usePluginSlots();
  const [bentoEnabled, setBentoEnabled] = useAtom(bentoWorkspaceEnabledAtom);
  const [isEditMode, setIsEditMode] = useAtom(bentoEditModeAtom);
  const favoriteProjectIds = useAtomValue(bentoFavoriteProjectIdsAtom);
  const [layouts, setLayouts] = useAtom(bentoLayoutsAtom);
  const [projectPresets, setProjectPresets] = useAtom(bentoProjectPresetsAtom);
  const setSessionStage = useSetAtom(bentoSessionStageAtom);
  const activeDevice = useAtomValue(bentoActiveDeviceAtom);
  const [previewDevice, setPreviewDevice] = useAtom(bentoPreviewDeviceAtom);
  const [composeProjectId] = useRootComposeProjectId();
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [projectSwitcherOpen, setProjectSwitcherOpen] = useState(false);
  useBentoAttentionModeHotkeys();

  const currentEditDevice: BentoDeviceProfile =
    isEditMode && previewDevice !== null ? previewDevice : activeDevice;

  const isBentoComposeRoute =
    bentoEnabled && isRootView && isBentoComposeLocation(location);
  const isProjectsIndexRoute = location.pathname === PROJECTS_ROUTE_PATH;
  const isProjectBentoRoute =
    !isBentoComposeRoute &&
    !isProjectsIndexRoute &&
    matchPath(LEGACY_PROJECT_COMPOSE_ROUTE_PATH, location.pathname) !== null;
  const pluginDetailMatch = matchPath(
    "/plugins/:pluginId/*",
    location.pathname,
  );
  const pluginPanelMatch = matchPath(
    PLUGIN_PANEL_ROUTE_PATH,
    location.pathname,
  );
  const isPluginRoute = pluginDetailMatch !== null;
  const isAnyPluginRoute =
    isPluginsRoutePath(location.pathname) || isPluginRoute;
  const isAnySkillsRoute = isSkillsRoutePath(location.pathname);
  const pluginRouteId = pluginDetailMatch?.params.pluginId
    ? decodeParam(pluginDetailMatch.params.pluginId)
    : null;
  const pluginPanelPath = pluginPanelMatch?.params.panelPath
    ? decodeParam(pluginPanelMatch.params.panelPath)
    : null;

  const isBentoCanvas =
    bentoEnabled &&
    ((isRootView && !isBentoComposeRoute) || isProjectBentoRoute);
  const isBentoSidebarHidden = false;
  const composeSearchProjectId = isBentoComposeRoute
    ? new URLSearchParams(location.search).get("projectId")?.trim() || null
    : null;
  const effectiveProjectId = isBentoComposeRoute
    ? (composeSearchProjectId ?? composeProjectId)
    : projectId;

  const [desktopInfo] = useState(getBbDesktopInfo);
  const desktopWindowState = useDesktopWindowState();
  const usesDesktopChrome = shouldUseMacosDesktopChrome(desktopInfo);
  const reserveMacosTrafficLights = shouldReserveMacosTrafficLights({
    desktopInfo,
    windowState: desktopWindowState,
  });
  const isCompactViewport = useIsCompactViewport();
  const isSidebarShowing = useIsSidebarShowing();
  const sidebarKeepsCollapsedRail = useSidebarKeepsCollapsedRail();
  const isFramed = useIsSidebarFramed();

  const activeProject = useMemo(() => {
    if (!effectiveProjectId || !sidebarData) return undefined;
    if (isProjectlessProjectId(effectiveProjectId)) {
      return sidebarData.personalProject;
    }
    return sidebarData.projects.find(
      (project) => project.id === effectiveProjectId,
    );
  }, [effectiveProjectId, sidebarData]);

  const activeProjectLabel = activeProject
    ? activeProject.name
    : effectiveProjectId
      ? isProjectlessProjectId(effectiveProjectId)
        ? (sidebarData?.personalProject.name ?? "Personal")
        : effectiveProjectId
      : undefined;

  const favoriteProjectSet = useMemo(
    () => new Set(favoriteProjectIds),
    [favoriteProjectIds],
  );

  const projectSwitcherEntries = useMemo(() => {
    if (!sidebarData) return [];
    const list = sidebarData.projects.map((project) => ({
      id: project.id,
      name: project.name,
      threadCount: project.threads.length,
      isFavorite: favoriteProjectSet.has(project.id),
    }));
    if (
      sidebarData.personalProject.threads.length > 0 ||
      (effectiveProjectId !== undefined &&
        isProjectlessProjectId(effectiveProjectId))
    ) {
      list.push({
        id: sidebarData.personalProject.id,
        name: sidebarData.personalProject.name,
        threadCount: sidebarData.personalProject.threads.length,
        isFavorite: favoriteProjectSet.has(sidebarData.personalProject.id),
      });
    }
    list.sort((left, right) => {
      if (left.isFavorite !== right.isFavorite) {
        return left.isFavorite ? -1 : 1;
      }
      return 0;
    });
    return list;
  }, [effectiveProjectId, favoriteProjectSet, sidebarData]);

  const { data: activeThreadData } = useThread(threadId ?? "", {
    enabled: isThreadView && Boolean(threadId),
  });

  const activeThreadTitle = useMemo(() => {
    if (!threadId) return undefined;
    if (sidebarData) {
      const allThreads = [
        ...sidebarData.projects.flatMap((project) => project.threads),
        ...sidebarData.personalProject.threads,
      ];
      const match = allThreads.find((thread) => thread.id === threadId);
      if (match) return getThreadDisplayTitle(match);
    }
    if (activeThreadData) {
      return getThreadDisplayTitle(activeThreadData);
    }
    return threadId.slice(0, 8);
  }, [activeThreadData, sidebarData, threadId]);

  const activeSessionMode = useResolvedBentoSessionMode(
    effectiveProjectId,
    threadId,
  );
  const isThreadPanelOpen = activeSessionMode !== "chat";

  const pluginDisplayName = usePluginDisplayName(pluginRouteId ?? "");
  const pluginBreadcrumbLabel = useMemo(() => {
    if (!pluginRouteId) return undefined;
    if (pluginPanelPath) {
      const panel = navPanels.find(
        (candidate) =>
          candidate.pluginId === pluginRouteId &&
          candidate.path === pluginPanelPath,
      );
      if (panel) return panel.title;
    }
    return pluginDisplayName;
  }, [navPanels, pluginDisplayName, pluginPanelPath, pluginRouteId]);

  const officePluginWidgets = usePluginBentoWidgets("office");
  const projectPluginWidgets = usePluginBentoWidgets(
    "project",
    projectId ? { projectId } : undefined,
  );

  const activeScopeKey =
    isProjectBentoRoute && projectId
      ? getProjectScopeKey(projectId)
      : OFFICE_SCOPE_KEY;

  const activeCatalog: readonly BentoWidgetMeta[] = useMemo(() => {
    if (isProjectBentoRoute) {
      return [...PROJECT_WIDGET_CATALOG, ...projectPluginWidgets];
    }
    return [...OFFICE_WIDGET_CATALOG, ...officePluginWidgets];
  }, [isProjectBentoRoute, officePluginWidgets, projectPluginWidgets]);

  const activeCatalogById = useMemo(
    () => new Map(activeCatalog.map((widget) => [widget.id, widget])),
    [activeCatalog],
  );
  const activeDefaultDeviceLayouts = isProjectBentoRoute
    ? DEFAULT_PROJECT_DEVICE_LAYOUTS
    : DEFAULT_OFFICE_DEVICE_LAYOUTS;

  const activeScopeLayouts = useMemo(
    () =>
      normalizeScopeDeviceLayouts(
        layouts[activeScopeKey],
        activeDefaultDeviceLayouts,
        activeCatalogById,
      ),
    [activeCatalogById, activeDefaultDeviceLayouts, activeScopeKey, layouts],
  );

  const activePlacements = activeScopeLayouts[currentEditDevice];

  const activeWidgetIds = useMemo(
    () => new Set(activePlacements.map((placement) => placement.widgetId)),
    [activePlacements],
  );

  useEffect(() => {
    if (!isEditMode || !isBentoCanvas) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const isEscape = isNonImeKey(event, "Escape");
      const isEnter = isNonImeKey(event, "Enter");
      if (!isEscape && !isEnter) return;
      if (
        isEnter &&
        (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      ) {
        return;
      }
      if (catalogOpen || projectSwitcherOpen) return;

      const openOverlay = document.querySelector(
        '[data-slot="popover-content"][data-state="open"], [data-slot="dialog-content"][data-state="open"], [data-slot="dropdown-menu-content"][data-state="open"], [role="dialog"][data-state="open"], [role="menu"][data-state="open"]',
      );
      if (openOverlay !== null) return;

      const target =
        event.target instanceof Element
          ? event.target
          : document.activeElement instanceof Element
            ? document.activeElement
            : null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="menuitem"], [role="option"]',
        ) !== null
      ) {
        return;
      }
      if (
        isEnter &&
        target?.closest(
          '[data-testid="bento-top-compass"] button:not([data-testid="bento-edit-mode-toggle"]), [data-testid="bento-top-compass"] a',
        ) !== null
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setCatalogOpen(false);
      setPreviewDevice(null);
      setIsEditMode(false);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [
    catalogOpen,
    isBentoCanvas,
    isEditMode,
    projectSwitcherOpen,
    setIsEditMode,
    setPreviewDevice,
  ]);

  if (!isBentoCanvas && catalogOpen) {
    setCatalogOpen(false);
  }

  useEffect(() => {
    if (isBentoCanvas) return;
    setIsEditMode(false);
    setPreviewDevice(null);
  }, [isBentoCanvas, setIsEditMode, setPreviewDevice]);

  useEffect(() => {
    setPreviewDevice(null);
  }, [activeScopeKey, setPreviewDevice]);

  const toggleWidgetInScope = (widgetId: string) => {
    const widget = activeCatalog.find((item) => item.id === widgetId);
    if (!widget) return;

    if (activeWidgetIds.has(widgetId) && !widget.allowMultiple) {
      setLayouts((current) => ({
        ...current,
        [activeScopeKey]: removeTileFromScopeLayouts(
          current[activeScopeKey],
          activeDefaultDeviceLayouts,
          activeCatalogById,
          { widgetId },
          currentEditDevice,
        ),
      }));
      return;
    }

    const existsOnAnyOtherDevice =
      activeScopeLayouts.desktop.some((p) => p.widgetId === widgetId) ||
      activeScopeLayouts.tablet.some((p) => p.widgetId === widgetId) ||
      activeScopeLayouts.mobile.some((p) => p.widgetId === widgetId);
    const targetDevice =
      existsOnAnyOtherDevice ||
      (currentEditDevice === "mobile" && widget.mobilePriority === "hidden")
        ? currentEditDevice
        : "all";

    setLayouts((current) => ({
      ...current,
      [activeScopeKey]: addWidgetToScopeLayouts(
        current[activeScopeKey],
        activeDefaultDeviceLayouts,
        activeCatalogById,
        widgetId,
        { device: targetDevice },
      ),
    }));
  };

  const handleAutoLayout = () => {
    const packed =
      currentEditDevice === "mobile"
        ? autoLayoutMobileByPriority(activePlacements, activeCatalogById, {
            byPriority: true,
            preserveSizes: false,
          })
        : autoLayoutPlacements(
            activePlacements,
            activeCatalogById,
            getColsForDevice(currentEditDevice),
          );
    setLayouts((current) =>
      updateScopeDevicePlacements(
        current,
        activeScopeKey,
        activeDefaultDeviceLayouts,
        activeCatalogById,
        currentEditDevice,
        packed,
      ),
    );
  };

  const activeProjectPresetId: ProjectPresetId =
    effectiveProjectId && projectPresets[effectiveProjectId]
      ? projectPresets[effectiveProjectId]!
      : "code";

  const handleApplyProjectPreset = (presetId: ProjectPresetId) => {
    if (!effectiveProjectId) return;
    const nextDeviceLayouts = buildProjectPresetDeviceLayouts(
      presetId,
      activeCatalogById,
    );
    setLayouts((current) => ({
      ...current,
      [activeScopeKey]: nextDeviceLayouts,
    }));
    setProjectPresets((current) => ({
      ...current,
      [effectiveProjectId]: presetId,
    }));
  };

  const needsCollapsedTriggerReserve =
    !isBentoSidebarHidden &&
    !sidebarKeepsCollapsedRail &&
    (isCompactViewport || !isSidebarShowing);

  const leftReserveClass = reserveMacosTrafficLights
    ? isBentoSidebarHidden || needsCollapsedTriggerReserve
      ? MACOS_TRAFFIC_LIGHT_RESERVE_PADDING_CLASS
      : undefined
    : needsCollapsedTriggerReserve
      ? isFramed
        ? "pl-16"
        : "pl-11"
      : undefined;

  const projectSwitcherPopoverContent = (
    <PopoverContent
      align="start"
      sideOffset={6}
      mobileTitle="Проекты"
      onOpenAutoFocus={(event) => event.preventDefault()}
      className="bb-bento-popover w-72 p-2.5"
    >
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="bb-bento-kicker">Переключить проект</span>
        <span className="text-2xs tabular-nums text-muted-foreground">
          {projectSwitcherEntries.length}
        </span>
      </div>
      {projectSwitcherEntries.length === 0 ? (
        <p className="px-2 py-3 text-xs text-muted-foreground">
          Нет доступных проектов
        </p>
      ) : (
        <ul className="bb-bento-row-list max-h-64 px-1">
          {projectSwitcherEntries.map((entry) => {
            const isCurrent = entry.id === effectiveProjectId;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => {
                    setProjectSwitcherOpen(false);
                    void navigate(getLegacyProjectComposeRoutePath(entry.id));
                  }}
                  className="bb-bento-row w-full cursor-pointer justify-between"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {entry.isFavorite ? (
                      <Icon
                        name="Star"
                        className={cn(
                          "size-3 shrink-0",
                          isCurrent ? "text-primary" : "text-amber-400",
                        )}
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          isCurrent ? "bg-primary" : "bg-muted-foreground/35",
                        )}
                      />
                    )}
                    <span className="truncate text-xs font-medium text-foreground">
                      {entry.name}
                    </span>
                  </div>
                  <span className="shrink-0 rounded bg-secondary/70 px-1.5 py-0.5 text-2xs tabular-nums text-muted-foreground">
                    {entry.threadCount}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </PopoverContent>
  );

  return (
    <header
      data-testid="bento-top-compass"
      className={cn(
        "bb-bento-compass sticky top-0 z-20 flex w-full shrink-0 items-center justify-between gap-1 px-2 select-none sm:gap-2 sm:px-3",
        usesDesktopChrome && MACOS_WINDOW_DRAG_CLASS,
        leftReserveClass,
      )}
    >
      <nav
        aria-label="Навигация по уровням"
        className={cn(
          "flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-xs font-medium",
          usesDesktopChrome && MACOS_CHROME_CONTROL_NO_DRAG_CLASS,
        )}
      >
        <div className="mr-0.5 flex shrink-0 items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <SidebarTrigger
                data-testid="bento-sidebar-toggle"
                aria-label={
                  isSidebarShowing
                    ? "Скрыть боковую панель"
                    : "Показать боковую панель"
                }
                className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
              />
            </TooltipTrigger>
            <TooltipContent>
              {isSidebarShowing
                ? "Скрыть боковую панель"
                : "Показать боковую панель"}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="bento-nav-back"
                aria-label="Назад"
                onClick={() => void navigate(-1)}
                className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
              >
                <Icon
                  name="ArrowLeft"
                  className="size-3.5"
                  aria-hidden="true"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent>Назад</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="bento-nav-forward"
                aria-label="Вперёд"
                onClick={() => void navigate(1)}
                className="bb-bento-pressable hidden size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground sm:inline-flex"
              >
                <Icon
                  name="ArrowRight"
                  className="size-3.5"
                  aria-hidden="true"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent>Вперёд</TooltipContent>
          </Tooltip>
        </div>

        <Link
          to={APP_ROOT_ROUTE_PATH}
          aria-label="Офис"
          onClick={() => {
            setProjectSwitcherOpen(false);
            setCatalogOpen(false);
          }}
          className={cn(
            "bb-bento-pressable inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md px-1.5 transition-colors sm:px-2",
            isRootView && !isBentoComposeRoute
              ? "bg-surface-raised text-foreground"
              : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
          )}
        >
          <Icon name="Home" className="size-3.5" aria-hidden="true" />
          <span
            className={cn(
              !(isRootView && !isBentoComposeRoute) && "hidden sm:inline",
            )}
          >
            Офис
          </span>
        </Link>

        {isProjectBentoRoute && effectiveProjectId ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <Popover
              open={projectSwitcherOpen}
              onOpenChange={setProjectSwitcherOpen}
            >
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-testid="bento-project-switcher-trigger"
                  className="bb-bento-pressable inline-flex h-7 max-w-[116px] cursor-pointer items-center gap-1.5 rounded-md bg-surface-raised px-2 text-foreground hover:bg-state-hover sm:max-w-52"
                >
                  <Icon
                    name="Folder"
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {activeProjectLabel ?? effectiveProjectId}
                  </span>
                  <Icon
                    name="ChevronDown"
                    className="size-3 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              </PopoverTrigger>
              {projectSwitcherPopoverContent}
            </Popover>
          </>
        ) : effectiveProjectId && activeProjectLabel ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <div className="inline-flex h-7 min-w-0 max-w-full items-center rounded-md">
              <Link
                to={getLegacyProjectComposeRoutePath(effectiveProjectId)}
                data-testid="bento-project-breadcrumb-link"
                onClick={() => {
                  setProjectSwitcherOpen(false);
                  setCatalogOpen(false);
                }}
                className={cn(
                  "bb-bento-pressable inline-flex h-7 min-w-0 max-w-[140px] items-center gap-1.5 truncate rounded-l-md px-1.5 transition-colors sm:max-w-48 sm:px-2",
                  !threadId && !isBentoComposeRoute
                    ? "bg-surface-raised text-foreground"
                    : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
                )}
              >
                <Icon
                  name="Folder"
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="truncate">{activeProjectLabel}</span>
              </Link>
              <Popover
                open={projectSwitcherOpen}
                onOpenChange={setProjectSwitcherOpen}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-testid="bento-project-switcher-trigger"
                    aria-label="Переключить проект"
                    className="bb-bento-pressable hidden h-7 w-6 shrink-0 cursor-pointer items-center justify-center rounded-r-md text-muted-foreground hover:bg-state-hover hover:text-foreground sm:inline-flex"
                  >
                    <Icon
                      name="ChevronDown"
                      className="size-3"
                      aria-hidden="true"
                    />
                  </button>
                </PopoverTrigger>
                {projectSwitcherPopoverContent}
              </Popover>
            </div>
          </>
        ) : null}

        {isThreadView && activeThreadTitle ? (
          <>
            <Icon
              name="ChevronRight"
              className="hidden size-3.5 shrink-0 text-muted-foreground/55 sm:inline-block"
              aria-hidden="true"
            />
            <span
              data-testid="bento-thread-breadcrumb"
              className="hidden max-w-56 truncate rounded-md bg-surface-raised px-2 py-1 text-foreground sm:inline-block"
            >
              {activeThreadTitle}
            </span>
          </>
        ) : null}

        {isBentoComposeRoute ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <span
              data-testid="bento-compose-breadcrumb"
              className="min-w-0 max-w-[110px] truncate rounded-md bg-surface-raised px-2 py-1 text-foreground sm:max-w-56"
            >
              Новый тред
            </span>
          </>
        ) : null}

        {isProjectsIndexRoute ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <span
              data-testid="bento-projects-breadcrumb"
              className="max-w-56 truncate rounded-md bg-surface-raised px-2 py-1 text-foreground"
            >
              Все проекты
            </span>
          </>
        ) : null}

        {isAnySkillsRoute ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <span
              data-testid="bento-skills-breadcrumb"
              className="max-w-56 truncate rounded-md bg-surface-raised px-2 py-1 text-foreground"
            >
              Навыки
            </span>
          </>
        ) : null}

        {matchPath(`${SETTINGS_ROUTE_PATH}/*`, location.pathname) !== null ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <span
              data-testid="bento-settings-breadcrumb"
              className="max-w-56 truncate rounded-md bg-surface-raised px-2 py-1 text-foreground"
            >
              Настройки
            </span>
          </>
        ) : null}

        {isAnyPluginRoute ? (
          <>
            <Icon
              name="ChevronRight"
              className="size-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <span
              data-testid="bento-plugin-breadcrumb"
              className="max-w-56 truncate rounded-md bg-surface-raised px-2 py-1 text-foreground"
            >
              {isPluginRoute && pluginBreadcrumbLabel
                ? pluginBreadcrumbLabel
                : "Плагины"}
            </span>
          </>
        ) : null}
      </nav>

      <div
        className={cn(
          "flex shrink-0 items-center gap-1 sm:gap-1.5",
          usesDesktopChrome && MACOS_CHROME_CONTROL_NO_DRAG_CLASS,
        )}
      >
        {bentoEnabled && isThreadView && threadId ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="bento-new-session-button"
                  aria-label="Новая сессия"
                  onClick={() => {
                    openNewThread({
                      projectId: effectiveProjectId ?? PERSONAL_PROJECT_ID,
                      focusPrompt: true,
                    });
                  }}
                  className="bb-bento-pressable inline-flex size-7 cursor-pointer items-center justify-center gap-1 rounded-md border border-border/70 bg-surface-raised text-xs font-medium text-foreground hover:bg-state-hover sm:w-auto sm:px-2"
                >
                  <Icon
                    name="Plus"
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Новая сессия</span>
                </button>
              </TooltipTrigger>
              <TooltipContent>Новая сессия в этом проекте</TooltipContent>
            </Tooltip>
            <div className="hidden items-center gap-1.5 sm:flex">
              <BentoThreadSplitControls
                projectId={effectiveProjectId ?? PERSONAL_PROJECT_ID}
                threadId={threadId}
              />
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  data-testid="bento-right-panel-toggle"
                  aria-label={
                    isThreadPanelOpen ? "Скрыть панель" : "Показать панель"
                  }
                  aria-pressed={isThreadPanelOpen}
                  aria-expanded={isThreadPanelOpen}
                  data-active={isThreadPanelOpen ? "true" : undefined}
                  onPointerEnter={preloadThreadSecondaryPanel}
                  onFocus={preloadThreadSecondaryPanel}
                  onPointerDown={preloadThreadSecondaryPanel}
                  onClick={() => {
                    setSessionStage((current) =>
                      setSessionMode(
                        current,
                        threadId,
                        isThreadPanelOpen ? "chat" : "split",
                      ),
                    );
                  }}
                  className={cn(
                    "bb-bento-pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md border transition-colors",
                    isThreadPanelOpen
                      ? "border-border bg-surface-raised text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
                  )}
                >
                  <Icon
                    name={RIGHT_PANEL_TOGGLE_ICON_NAME}
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {isThreadPanelOpen ? "Скрыть панель" : "Показать панель"}
              </TooltipContent>
            </Tooltip>
          </>
        ) : null}

        <BentoPulsePopover />
        {isBentoCanvas ? <BentoAttentionModePicker /> : null}

        {isBentoCanvas ? (
          <>
            {isEditMode ? (
              <>
                {!isCompactViewport ? (
                  <div
                    role="group"
                    aria-label="Превью ширины экрана"
                    data-testid="bento-device-preview-switcher"
                    className="bb-bento-segmented hidden md:inline-flex"
                  >
                    {DEVICE_PREVIEW_OPTIONS.map((opt) => {
                      const isActive = currentEditDevice === opt.device;
                      return (
                        <button
                          key={opt.device}
                          type="button"
                          data-testid={`bento-device-preview-${opt.device}`}
                          aria-pressed={isActive}
                          data-active={isActive ? "true" : undefined}
                          onClick={() => setPreviewDevice(opt.device)}
                          className="bb-bento-segment cursor-pointer"
                        >
                          <Icon
                            name={opt.icon}
                            className="size-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="hidden lg:inline">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <button
                  type="button"
                  data-testid="bento-autolayout-btn"
                  aria-label="Автолайаут"
                  onClick={handleAutoLayout}
                  className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface-raised px-2 text-xs font-medium text-foreground hover:bg-state-hover"
                >
                  <Icon name="Clean" className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Автолайаут</span>
                </button>
                <Popover open={catalogOpen} onOpenChange={setCatalogOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      data-testid="bento-add-widget-button"
                      aria-label="Виджеты"
                      className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface-raised px-2 text-xs font-medium text-foreground hover:bg-state-hover"
                    >
                      <Icon
                        name="Plus"
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      <span className="hidden sm:inline">Виджет</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    sideOffset={6}
                    mobileTitle="Каталог виджетов"
                    className="bb-bento-popover w-80 p-3"
                  >
                    {isProjectBentoRoute && effectiveProjectId ? (
                      <div className="mb-3 border-b border-border/60 pb-2.5">
                        <span className="bb-bento-kicker mb-1.5 block">
                          Пресет кабинета
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                          {PROJECT_WORKSPACE_PRESETS.map((preset) => {
                            const isSelected =
                              activeProjectPresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                data-testid={`bento-project-preset-${preset.id}`}
                                aria-pressed={isSelected}
                                title={preset.description}
                                onClick={() =>
                                  handleApplyProjectPreset(preset.id)
                                }
                                className={cn(
                                  "bb-bento-pressable flex cursor-pointer flex-col items-center gap-1 rounded-md border px-1.5 py-1.5 text-2xs font-medium transition-colors",
                                  isSelected
                                    ? "border-primary/45 bg-primary/12 text-primary"
                                    : "border-border/60 bg-background/40 text-muted-foreground hover:bg-state-hover hover:text-foreground",
                                )}
                              >
                                <Icon
                                  name={preset.icon}
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{preset.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                    <div className="mb-2 flex items-center justify-between">
                      <span className="bb-bento-kicker">
                        {isProjectBentoRoute
                          ? `Виджеты проекта · ${DEVICE_LABELS[currentEditDevice]}`
                          : `Виджеты Офиса · ${DEVICE_LABELS[currentEditDevice]}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLayouts((current) =>
                            resetScopeLayouts(current, activeScopeKey),
                          );
                          setCatalogOpen(false);
                        }}
                        className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-2xs font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
                      >
                        <Icon
                          name="RotateCcw"
                          className="size-3"
                          aria-hidden="true"
                        />
                        <span>Сбросить</span>
                      </button>
                    </div>
                    <ul className="bb-bento-row-list max-h-72 px-1">
                      {activeCatalog.map((widget) => {
                        const active = activeWidgetIds.has(widget.id);
                        return (
                          <li key={widget.id}>
                            <button
                              type="button"
                              onClick={() => toggleWidgetInScope(widget.id)}
                              className="bb-bento-row w-full cursor-pointer justify-between"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <Icon
                                  name={widget.icon}
                                  className="size-3.5 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-medium text-foreground">
                                    {widget.title}
                                  </div>
                                  {widget.description ? (
                                    <div className="truncate text-2xs text-muted-foreground">
                                      {widget.description}
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                              <span
                                className={cn(
                                  "shrink-0 rounded px-1.5 py-0.5 text-2xs font-medium",
                                  active
                                    ? "bg-primary/15 text-primary"
                                    : "bg-secondary text-muted-foreground",
                                )}
                              >
                                {widget.allowMultiple
                                  ? active
                                    ? "+ Ещё"
                                    : "Добавить"
                                  : active
                                    ? "На сетке"
                                    : "Добавить"}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </PopoverContent>
                </Popover>
              </>
            ) : null}

            <button
              type="button"
              data-testid="bento-edit-mode-toggle"
              aria-label={isEditMode ? "Готово" : "Сетка"}
              aria-pressed={isEditMode}
              onClick={() => {
                setCatalogOpen(false);
                if (isEditMode) {
                  setPreviewDevice(null);
                  setIsEditMode(false);
                } else {
                  setIsEditMode(true);
                }
              }}
              className={cn(
                "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium",
                isEditMode
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
              )}
            >
              <Icon name="GridView" className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isEditMode ? "Готово" : "Сетка"}
              </span>
            </button>
          </>
        ) : null}

        <div className={cn(isThreadView && "hidden sm:block")}>
          <BentoQuickInboxPopover
            activeProjectId={effectiveProjectId ?? null}
          />
        </div>

        <PipLaunchButton className="bb-bento-pressable" />

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="bento-system-menu-trigger"
              aria-label="Меню системы"
              className="bb-bento-pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-state-hover hover:text-foreground"
            >
              <Icon name="Settings" className="size-3.5" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={6}
            className="bb-bento-popover w-52 p-1.5"
          >
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                data-testid="bento-settings-trigger"
                onClick={() => {
                  void navigate(SETTINGS_ROUTE_PATH);
                }}
                className="bb-bento-pressable flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-xs font-medium text-foreground hover:bg-state-hover"
              >
                <Icon
                  name="Settings"
                  className="size-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>Настройки</span>
              </button>
              <button
                type="button"
                data-testid="bento-command-palette-trigger"
                onClick={() => {
                  runner.dispatch("palette.open", null);
                }}
                className="bb-bento-pressable flex h-8 w-full cursor-pointer items-center justify-between rounded-md px-2 text-xs font-medium text-foreground hover:bg-state-hover"
              >
                <span className="flex items-center gap-2">
                  <Icon
                    name="Search"
                    className="size-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span>Палитра команд</span>
                </span>
                <span className="text-2xs text-muted-foreground">⌘P</span>
              </button>
              <div className="my-1 h-px bg-border/60" />
              <button
                type="button"
                data-testid="bento-mode-toggle"
                onClick={() => {
                  setPreviewDevice(null);
                  setIsEditMode(false);
                  setBentoEnabled((current) => !current);
                }}
                className="bb-bento-pressable flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
              >
                <Icon name="Layers" className="size-3.5" aria-hidden="true" />
                <span>
                  {bentoEnabled ? "Классический режим v1" : "Включить Bento v2"}
                </span>
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
