import { useCallback, useMemo } from "react";
import "./bento.css";
import { useNavigate } from "react-router-dom";
import { useAtom, useAtomValue } from "jotai";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  useAppCommandRunner,
  useAppCommandShortcut,
} from "@/components/commands/AppCommandProvider";
import { desktopAttentionThreads } from "@/components/layout/faviconAttentionDot";
import { PluginItemIcon } from "@/components/plugin/PluginIcon";
import { getSettingsTargetPath } from "@/components/settings/settings-sections";
import { ThreadStatusGlyph } from "@/components/thread/ThreadStatusGlyph";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { useThreadListEntryStatus } from "@/hooks/useThreadListEntryStatus";
import {
  bentoAttentionModeAtom,
  projectScopeLayoutsForAttentionMode,
} from "@/lib/bento/attention-modes";
import {
  bentoEditModeAtom,
  bentoLayoutsAtom,
  bentoOrchestratorThreadsAtom,
  updateScopeDevicePlacements,
} from "@/lib/bento/atoms";
import { useProjectConflictRadar } from "@/lib/bento/conflict-radar";
import { usePluginBentoWidgets } from "@/lib/bento/plugin-widgets";
import {
  bentoPinnedArtifactsAtom,
  createPinnedArtifactWidgetMeta,
} from "@/lib/bento/pinned-artifacts";
import {
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  getProjectScopeKey,
  PROJECT_WIDGET_META_BY_ID,
} from "@/lib/bento/project-catalog";
import type {
  BentoDeviceProfile,
  BentoTilePlacement,
  BentoWidgetDefinition,
} from "@/lib/bento/types";
import { useRelativeTimeNow } from "@/lib/bento/useRelativeTimeNow";
import { usePluginSlots } from "@/lib/plugin-slots";
import { formatRelativeTime } from "@/lib/relative-time";
import {
  APP_ROOT_ROUTE_PATH,
  getPluginPanelRoutePath,
  getThreadLocationPath,
  isProjectlessProjectId,
  PLUGINS_ROUTE_PATH,
  SETTINGS_ROUTE_PATH,
} from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { BentoGrid } from "./BentoGrid";
import { BentoConflictRadarWidget } from "./BentoConflictRadarWidget";
import { BentoMediaCoverWidget } from "./BentoMediaCoverWidget";
import { BentoNotesWidget } from "./BentoNotesWidget";
import { BentoOrchestratorWidget } from "./BentoOrchestratorWidget";
import { BentoPinnedArtifactWidget } from "./BentoPinnedArtifactWidget";
import { BentoProjectAnchorWidget } from "./BentoProjectAnchorWidget";

function useProjectEntry(projectId: string) {
  const { data, isLoading } = useSidebarNavigation();

  return useMemo(() => {
    if (!data) {
      return {
        project: undefined,
        threads: [] as ThreadListEntry[],
        isLoading,
      };
    }
    const matched = isProjectlessProjectId(projectId)
      ? data.personalProject
      : data.projects.find((candidate) => candidate.id === projectId);
    const activeThreads = (matched?.threads ?? [])
      .filter((thread) => thread.archivedAt == null)
      .sort((left, right) => right.updatedAt - left.updatedAt);

    return {
      project: matched,
      threads: activeThreads,
      isLoading,
    };
  }, [data, isLoading, projectId]);
}

function ProjectSessionRow({
  thread,
  now,
  onOpen,
}: {
  thread: ThreadListEntry;
  now: number;
  onOpen: (thread: ThreadListEntry) => void;
}) {
  const { indicator, rowStatus } = useThreadListEntryStatus(thread);

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(thread)}
        className="bb-bento-row w-full cursor-pointer justify-between"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-4 shrink-0 items-center justify-center">
            {indicator !== "none" || rowStatus !== null ? (
              <ThreadStatusGlyph
                indicator={indicator}
                rowStatus={rowStatus}
                size="compact"
              />
            ) : (
              <Icon
                name="MessageSquare"
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </span>
          <span className="truncate text-xs font-medium text-foreground">
            {getThreadDisplayTitle(thread)}
          </span>
        </div>
        <span className="bb-bento-hide-narrow shrink-0 text-2xs tabular-nums text-muted-foreground">
          {formatRelativeTime({ timestamp: thread.updatedAt, now })}
        </span>
      </button>
    </li>
  );
}

function ProjectSessionsWidget({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const { project, threads, isLoading } = useProjectEntry(projectId);
  const now = useRelativeTimeNow();
  const conflictRadar = useProjectConflictRadar(projectId, threads);

  const conflictTooltip = useMemo(() => {
    const parts: string[] = [];
    if (conflictRadar.sharedEnvironmentRisks.length > 0) {
      parts.push(
        `Общая директория: ${conflictRadar.sharedEnvironmentRisks.length}`,
      );
    }
    if (conflictRadar.fileConflicts.length > 0) {
      const preview = conflictRadar.fileConflicts
        .slice(0, 3)
        .map((c) => c.path)
        .join(", ");
      const extra =
        conflictRadar.fileConflicts.length > 3
          ? ` (+${conflictRadar.fileConflicts.length - 3})`
          : "";
      parts.push(`Файлы: ${preview}${extra}`);
    }
    return parts.join(" • ");
  }, [
    conflictRadar.fileConflicts,
    conflictRadar.sharedEnvironmentRisks.length,
  ]);

  const handleOpenThread = useCallback(
    (thread: ThreadListEntry) => {
      void navigate(
        getThreadLocationPath({
          projectId: thread.projectId,
          threadId: thread.id,
        }),
      );
    },
    [navigate],
  );

  const handleNewThread = useCallback(() => {
    openNewThread({
      projectId,
      focusPrompt: true,
    });
  }, [openNewThread, projectId]);

  if (isLoading && !project) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
        Загрузка сессий...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <Icon
          name="FolderX"
          className="size-5 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-xs font-medium text-foreground">Проект не найден</p>
        <button
          type="button"
          onClick={() => void navigate(APP_ROOT_ROUTE_PATH)}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          В Офис
        </button>
      </div>
    );
  }

  if (threads.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <Icon
          name="MessageSquarePlus"
          className="size-5 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-xs font-medium text-foreground">
          В проекте пока нет сессий
        </p>
        <button
          type="button"
          onClick={handleNewThread}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          <Icon name="Plus" className="size-3.5" aria-hidden="true" />
          <span>Новый тред</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex items-baseline gap-2">
            <span className="bb-bento-kpi">{threads.length}</span>
            <span className="text-xs text-muted-foreground">сессий</span>
          </div>
          {conflictRadar.totalRiskCount > 0 ? (
            <span
              data-testid="bento-project-conflict-badge"
              title={conflictTooltip}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-medium tabular-nums",
                conflictRadar.highRiskCount > 0
                  ? "border-destructive/40 bg-destructive/15 text-destructive"
                  : "border-primary/40 bg-primary/15 text-primary",
              )}
            >
              <Icon
                name="AlertTriangle"
                className="size-3 shrink-0"
                aria-hidden="true"
              />
              <span>Конфликты: {conflictRadar.totalRiskCount}</span>
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleNewThread}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-2 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          <Icon name="Plus" className="size-3.5" aria-hidden="true" />
          <span>Новый тред</span>
        </button>
      </div>
      <ul className="bb-bento-row-list px-1">
        {threads.map((thread) => (
          <ProjectSessionRow
            key={thread.id}
            thread={thread}
            now={now}
            onOpen={handleOpenThread}
          />
        ))}
      </ul>
    </div>
  );
}

function ProjectPulseWidget({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const { threads } = useProjectEntry(projectId);
  const now = useRelativeTimeNow();

  const { items, pendingCount, unreadCount, totalCount } = useMemo(() => {
    const threadById = new Map(threads.map((thread) => [thread.id, thread]));
    const attention = desktopAttentionThreads(threads);
    const collected: Array<{
      thread: ThreadListEntry;
      kind: "pending" | "unread";
    }> = [];
    for (const id of attention.pendingThreadIds) {
      const thread = threadById.get(id);
      if (thread) collected.push({ thread, kind: "pending" });
    }
    for (const id of attention.unreadThreadIds) {
      const thread = threadById.get(id);
      if (thread) collected.push({ thread, kind: "unread" });
    }
    return {
      items: collected,
      pendingCount: attention.pendingThreadIds.length,
      unreadCount: attention.unreadThreadIds.length,
      totalCount: collected.length,
    };
  }, [threads]);

  if (totalCount === 0) {
    return (
      <div className="flex flex-1 flex-col justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="bb-bento-kpi">0</span>
          <span className="text-xs text-muted-foreground">требуют ответа</span>
        </div>
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-dashed border-border/70 px-3 py-2 text-xs text-muted-foreground">
          <Icon
            name="CircleCheck"
            className="size-4 shrink-0"
            aria-hidden="true"
          />
          <span>Все агенты проекта синхронизированы</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="bb-bento-kpi">{totalCount}</span>
          <span className="text-xs text-muted-foreground">в очереди</span>
        </div>
        <div className="bb-bento-hide-narrow flex items-center gap-2 text-2xs tabular-nums text-muted-foreground">
          <span>ждут: {pendingCount}</span>
          <span>непрочит.: {unreadCount}</span>
        </div>
      </div>
      <ul className="bb-bento-row-list px-1">
        {items.map(({ thread, kind }) => (
          <li key={thread.id}>
            <button
              type="button"
              onClick={() =>
                void navigate(
                  getThreadLocationPath({
                    projectId: thread.projectId,
                    threadId: thread.id,
                  }),
                )
              }
              className="bb-bento-row w-full cursor-pointer justify-between"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    kind === "pending" ? "bg-primary" : "bg-success",
                  )}
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-foreground">
                    {getThreadDisplayTitle(thread)}
                  </div>
                  <div className="truncate text-2xs text-muted-foreground">
                    {kind === "pending" ? "Ждёт ответа" : "Готов к просмотру"}
                  </div>
                </div>
              </div>
              <span className="bb-bento-hide-narrow shrink-0 text-2xs tabular-nums text-muted-foreground">
                {formatRelativeTime({
                  timestamp: thread.latestAttentionAt ?? thread.updatedAt,
                  now,
                })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProjectPluginsWidget() {
  const navigate = useNavigate();
  const { navPanels } = usePluginSlots();
  const visiblePanels = useMemo(
    () =>
      navPanels.filter(
        (panel) => panel.experimental_hideFromNavigation !== true,
      ),
    [navPanels],
  );

  if (visiblePanels.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Нет подключённых панелей плагинов</span>
        <button
          type="button"
          onClick={() => void navigate(PLUGINS_ROUTE_PATH)}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-2 text-2xs font-medium text-foreground hover:bg-state-hover"
        >
          Каталог
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-wrap content-start gap-1.5 overflow-y-auto">
      {visiblePanels.map((panel) => {
        const route = getPluginPanelRoutePath({
          pluginId: panel.pluginId,
          path: panel.path,
        });
        return (
          <button
            key={`${panel.pluginId}:${panel.id}`}
            type="button"
            onClick={() => void navigate(route)}
            className="bb-bento-pressable inline-flex h-8 max-w-full cursor-pointer items-center gap-2 rounded-lg border border-border/80 bg-background/40 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
          >
            <PluginItemIcon
              pluginId={panel.pluginId}
              icon={panel.icon}
              className="size-3.5 text-muted-foreground"
            />
            <span className="truncate">{panel.title}</span>
            <Icon
              name="ArrowUpRight"
              className="size-3 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}

function ProjectQuickActionsWidget({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const runner = useAppCommandRunner();
  const newThreadShortcut = useAppCommandShortcut("thread.new");
  const paletteShortcut = useAppCommandShortcut("palette.open");
  const settingsShortcut = useAppCommandShortcut("settings.open");
  const isPersonal = isProjectlessProjectId(projectId);

  const actions = [
    {
      id: "new-session",
      label: "Новый тред",
      icon: "MessageCirclePlus",
      shortcut: newThreadShortcut?.label,
      onClick: () =>
        openNewThread({
          projectId,
          focusPrompt: true,
        }),
    },
    {
      id: "palette",
      label: "Команды",
      icon: "Search",
      shortcut: paletteShortcut?.label,
      onClick: () => {
        runner.dispatch("palette.open", null);
      },
    },
    {
      id: "settings",
      label: "Настройки",
      icon: "Settings",
      shortcut: settingsShortcut?.label,
      onClick: () => {
        void navigate(
          isPersonal
            ? SETTINGS_ROUTE_PATH
            : getSettingsTargetPath({ projectId }),
        );
      },
    },
    {
      id: "office",
      label: "В Офис",
      icon: "Home",
      shortcut: undefined,
      onClick: () => {
        void navigate(APP_ROOT_ROUTE_PATH);
      },
    },
  ] as const;

  return (
    <div className="bb-bento-quick-grid min-h-0 flex-1">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={action.onClick}
          className="bb-bento-pressable flex h-[38px] min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border/75 bg-background/40 px-2.5 text-left text-xs font-medium text-foreground hover:bg-state-hover"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Icon
              name={action.icon}
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="truncate">{action.label}</span>
          </span>
          {action.shortcut ? (
            <kbd className="bb-bento-hide-narrow shrink-0 rounded border border-border/70 bg-background/60 px-1 py-0.5 text-2xs font-medium leading-none text-muted-foreground">
              {action.shortcut}
            </kbd>
          ) : null}
        </button>
      ))}
    </div>
  );
}

function buildBuiltinProjectWidgetRegistry(
  projectId: string,
): Map<string, BentoWidgetDefinition> {
  const map = new Map<string, BentoWidgetDefinition>();
  const register = (id: string, render: BentoWidgetDefinition["render"]) => {
    const meta = PROJECT_WIDGET_META_BY_ID.get(id);
    if (!meta) return;
    map.set(id, { ...meta, render });
  };

  register("project-anchor", () => (
    <BentoProjectAnchorWidget projectId={projectId} />
  ));
  register("project-orchestrator", ({ h }) => (
    <BentoOrchestratorWidget scope="project" projectId={projectId} rows={h} />
  ));
  register("project-sessions", () => (
    <ProjectSessionsWidget projectId={projectId} />
  ));
  register("project-conflict-radar", () => (
    <BentoConflictRadarWidget projectId={projectId} />
  ));
  register("project-pulse", () => <ProjectPulseWidget projectId={projectId} />);
  register("project-plugins", () => <ProjectPluginsWidget />);
  register("project-quick-actions", () => (
    <ProjectQuickActionsWidget projectId={projectId} />
  ));
  register("project-media-cover", ({ scopeKey, tileId, isEditMode }) => (
    <BentoMediaCoverWidget
      storageKey={`${scopeKey}:${tileId}`}
      isEditMode={isEditMode}
    />
  ));
  register("project-notes", ({ scopeKey }) => (
    <BentoNotesWidget scopeKey={scopeKey} />
  ));
  return map;
}

export function ProjectBentoView({ projectId }: { projectId: string }) {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const isEditMode = useAtomValue(bentoEditModeAtom);
  const [layouts, setLayouts] = useAtom(bentoLayoutsAtom);
  const attentionMode = useAtomValue(bentoAttentionModeAtom);
  const orchestratorThreads = useAtomValue(bentoOrchestratorThreadsAtom);
  const scopeKey = getProjectScopeKey(projectId);
  const pluginWidgets = usePluginBentoWidgets("project", { projectId });
  const pinnedArtifacts = useAtomValue(bentoPinnedArtifactsAtom);

  const widgetsById = useMemo<
    ReadonlyMap<string, BentoWidgetDefinition>
  >(() => {
    const map = buildBuiltinProjectWidgetRegistry(projectId);
    for (const widget of pluginWidgets) {
      map.set(widget.id, widget);
    }
    for (const artifact of Object.values(pinnedArtifacts)) {
      if (artifact.scopeKey !== scopeKey) continue;
      const meta = createPinnedArtifactWidgetMeta(artifact);
      map.set(meta.id, {
        ...meta,
        render: () => <BentoPinnedArtifactWidget artifactId={artifact.id} />,
      });
    }
    return map;
  }, [pinnedArtifacts, pluginWidgets, projectId, scopeKey]);

  const handleUpdateDevicePlacements = useCallback(
    (device: BentoDeviceProfile, nextPlacements: BentoTilePlacement[]) => {
      setLayouts((current) =>
        updateScopeDevicePlacements(
          current,
          scopeKey,
          DEFAULT_PROJECT_DEVICE_LAYOUTS,
          widgetsById,
          device,
          nextPlacements,
        ),
      );
    },
    [scopeKey, setLayouts, widgetsById],
  );

  const handleExpandWidget = useCallback(
    (widget: BentoWidgetDefinition) => {
      if (widget.id === "project-orchestrator") {
        const boundThreadId = orchestratorThreads.projects[projectId];
        if (boundThreadId) {
          void navigate(
            getThreadLocationPath({
              projectId,
              threadId: boundThreadId,
            }),
          );
        } else {
          openNewThread({ projectId, focusPrompt: true });
        }
        return;
      }
      if (widget.openTarget) {
        void navigate(widget.openTarget);
      }
    },
    [navigate, openNewThread, orchestratorThreads.projects, projectId],
  );

  const effectiveScopeLayouts = useMemo(
    () =>
      isEditMode
        ? layouts[scopeKey]
        : projectScopeLayoutsForAttentionMode({
            scopeLayouts: layouts[scopeKey],
            defaultDeviceLayouts: DEFAULT_PROJECT_DEVICE_LAYOUTS,
            mode: attentionMode,
            scope: "project",
            widgetsById,
          }),
    [attentionMode, isEditMode, layouts, scopeKey, widgetsById],
  );

  return (
    <div
      data-testid="project-bento-view"
      data-project-id={projectId}
      className="bb-bento-shell min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4 sm:py-4 md:px-6 md:py-5"
    >
      <BentoGrid
        scope="project"
        scopeKey={scopeKey}
        scopeLayouts={effectiveScopeLayouts}
        defaultDeviceLayouts={DEFAULT_PROJECT_DEVICE_LAYOUTS}
        widgetsById={widgetsById}
        isEditMode={isEditMode}
        onUpdateDevicePlacements={handleUpdateDevicePlacements}
        onExpandWidget={handleExpandWidget}
      />
    </div>
  );
}
