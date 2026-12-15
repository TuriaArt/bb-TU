import { useCallback, useMemo, useState } from "react";
import "./bento.css";
import { useNavigate } from "react-router-dom";
import { useAtom, useAtomValue } from "jotai";
import { PERSONAL_PROJECT_ID, type ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  useAppCommandRunner,
  useAppCommandShortcut,
} from "@/components/commands/AppCommandProvider";
import { PluginItemIcon } from "@/components/plugin/PluginIcon";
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
  bentoFavoriteProjectIdsAtom,
  bentoLayoutsAtom,
  bentoOrchestratorThreadsAtom,
  updateScopeDevicePlacements,
} from "@/lib/bento/atoms";
import {
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  OFFICE_SCOPE_KEY,
  OFFICE_WIDGET_META_BY_ID,
} from "@/lib/bento/office-catalog";
import { usePluginBentoWidgets } from "@/lib/bento/plugin-widgets";
import {
  bentoPinnedArtifactsAtom,
  createPinnedArtifactWidgetMeta,
} from "@/lib/bento/pinned-artifacts";
import type {
  BentoDeviceProfile,
  BentoTilePlacement,
  BentoWidgetDefinition,
} from "@/lib/bento/types";
import { usePluginSlots } from "@/lib/plugin-slots";
import { formatRelativeTime } from "@/lib/relative-time";
import { useRelativeTimeNow } from "@/lib/bento/useRelativeTimeNow";
import {
  getLegacyProjectComposeRoutePath,
  getPluginPanelRoutePath,
  getThreadLocationPath,
  isProjectlessProjectId,
  PLUGINS_ROUTE_PATH,
  PROJECTS_ROUTE_PATH,
  SETTINGS_ROUTE_PATH,
  SKILLS_ROUTE_PATH,
} from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { BentoGrid } from "./BentoGrid";
import { BentoMediaCoverWidget } from "./BentoMediaCoverWidget";
import { BentoNotesWidget } from "./BentoNotesWidget";
import { BentoOfficeBriefingWidget } from "./BentoOfficeBriefingWidget";
import { BentoOrchestratorWidget } from "./BentoOrchestratorWidget";
import { BentoPinnedArtifactWidget } from "./BentoPinnedArtifactWidget";
import { useBentoAttentionItems } from "./BentoPulsePopover";
import { ProjectFolderCard } from "./ProjectFolderCard";

function OfficeProjectsWidget() {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const { data, isLoading } = useSidebarNavigation();
  const favoriteIds = useAtomValue(bentoFavoriteProjectIdsAtom);

  const entries = useMemo(() => {
    if (!data) return [];
    const standard = data.projects.map((project) => ({
      id: project.id,
      name: project.name,
      threads: project.threads,
      isPersonal: false,
    }));
    if (data.personalProject.threads.length > 0) {
      standard.push({
        id: data.personalProject.id,
        name: data.personalProject.name,
        threads: data.personalProject.threads,
        isPersonal: true,
      });
    }
    return standard;
  }, [data]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const visibleEntries = useMemo(() => {
    if (entries.length === 0) return [];
    const matchedFavorites = entries.filter((project) =>
      favoriteSet.has(project.id),
    );
    const source = matchedFavorites.length > 0 ? matchedFavorites : entries;
    return source.slice(0, 5);
  }, [entries, favoriteSet]);

  const totalThreads = useMemo(
    () => entries.reduce((sum, project) => sum + project.threads.length, 0),
    [entries],
  );

  if (isLoading && !data) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">
        Загрузка проектов...
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <Icon
          name="FolderPlus"
          className="size-5 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-xs font-medium text-foreground">Пока нет проектов</p>
        <button
          type="button"
          onClick={() => openNewThread({ focusPrompt: true })}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          Создать тред
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="bb-bento-kpi">{entries.length}</span>
          <span className="text-xs text-muted-foreground">проектов</span>
        </div>
        <span className="bb-bento-hide-narrow text-xs tabular-nums text-muted-foreground">
          {totalThreads} тредов
        </span>
      </div>
      <div className="bb-bento-office-folders-grid min-h-0 flex-1 overflow-y-auto pt-1 pb-1">
        {visibleEntries.map((project) => {
          const activeThreads = project.threads.filter(
            (thread) => thread.archivedAt == null,
          );
          const hasPending = activeThreads.some(
            (thread) => thread.hasPendingInteraction,
          );
          const hasRuntime = activeThreads.some(
            (thread) =>
              thread.status === "active" || thread.status === "starting",
          );
          return (
            <ProjectFolderCard
              key={project.id}
              projectId={project.id}
              name={project.name}
              threadCount={activeThreads.length}
              hasPending={hasPending}
              hasRuntime={hasRuntime}
              isFavorite={favoriteSet.has(project.id)}
              compact
              editable={false}
              onOpen={() => {
                void navigate(getLegacyProjectComposeRoutePath(project.id));
              }}
            />
          );
        })}
      </div>
      <div className="mt-auto flex shrink-0 items-center justify-end border-t border-border/40 pt-1.5">
        <button
          type="button"
          data-testid="office-projects-all-link"
          onClick={() => void navigate(PROJECTS_ROUTE_PATH)}
          className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-2xs font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
        >
          <span>Все проекты</span>
          <Icon name="ArrowRight" className="size-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function OfficePulseWidget() {
  const navigate = useNavigate();
  const { items, pendingCount, unreadCount, totalCount } =
    useBentoAttentionItems();
  const now = useRelativeTimeNow();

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
          <span>Все активные агенты синхронизированы</span>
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
        {items.map(({ thread, projectName, kind }) => (
          <li key={thread.id}>
            <button
              type="button"
              onClick={() => {
                void navigate(
                  getThreadLocationPath({
                    projectId: thread.projectId,
                    threadId: thread.id,
                  }),
                );
              }}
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
                    {projectName} ·{" "}
                    {kind === "pending" ? "Ждёт ответа" : "Готов"}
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

function RecentThreadRow({
  thread,
  projectName,
  now,
  onOpen,
}: {
  thread: ThreadListEntry;
  projectName: string;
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
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-foreground">
              {getThreadDisplayTitle(thread)}
            </div>
            <div className="truncate text-2xs text-muted-foreground">
              {projectName}
            </div>
          </div>
        </div>
        <span className="bb-bento-hide-narrow shrink-0 text-2xs tabular-nums text-muted-foreground">
          {formatRelativeTime({ timestamp: thread.updatedAt, now })}
        </span>
      </button>
    </li>
  );
}

function OfficeRecentWidget() {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const { data } = useSidebarNavigation();
  const now = useRelativeTimeNow();

  const { threads, projectNameById } = useMemo(() => {
    if (!data) {
      return {
        threads: [] as ThreadListEntry[],
        projectNameById: new Map<string, string>(),
      };
    }
    const nameMap = new Map<string, string>();
    nameMap.set(data.personalProject.id, data.personalProject.name);
    for (const project of data.projects) {
      nameMap.set(project.id, project.name);
    }
    const all = [
      ...data.projects.flatMap((project) => project.threads),
      ...data.personalProject.threads,
    ]
      .filter((thread) => thread.archivedAt == null)
      .sort((left, right) => right.updatedAt - left.updatedAt)
      .slice(0, 12);
    return { threads: all, projectNameById: nameMap };
  }, [data]);

  const handleOpen = useCallback(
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

  if (threads.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <Icon
          name="MessageSquarePlus"
          className="size-5 text-muted-foreground"
          aria-hidden="true"
        />
        <p className="text-xs font-medium text-foreground">
          Нет активных сессий
        </p>
        <button
          type="button"
          onClick={() => openNewThread({ focusPrompt: true })}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
        >
          Новый тред
        </button>
      </div>
    );
  }

  return (
    <ul className="bb-bento-row-list px-1">
      {threads.map((thread) => (
        <RecentThreadRow
          key={thread.id}
          thread={thread}
          projectName={
            projectNameById.get(thread.projectId) ??
            (isProjectlessProjectId(thread.projectId)
              ? (data?.personalProject.name ?? "Personal")
              : thread.projectId)
          }
          now={now}
          onOpen={handleOpen}
        />
      ))}
    </ul>
  );
}

function OfficePluginsWidget() {
  const navigate = useNavigate();
  const { navPanels } = usePluginSlots();

  if (navPanels.length === 0) {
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
      {navPanels.map((panel) => {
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
          </button>
        );
      })}
    </div>
  );
}

function OfficeQuickActionsWidget() {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const runner = useAppCommandRunner();
  const newThreadShortcut = useAppCommandShortcut("thread.new");
  const paletteShortcut = useAppCommandShortcut("palette.open");
  const settingsShortcut = useAppCommandShortcut("settings.open");

  const actions = [
    {
      id: "new-thread",
      label: "Новый тред",
      icon: "MessageCirclePlus",
      shortcut: newThreadShortcut?.label,
      onClick: () => openNewThread({ focusPrompt: true }),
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
        void navigate(SETTINGS_ROUTE_PATH);
      },
    },
    {
      id: "skills",
      label: "Навыки",
      icon: "Zap",
      shortcut: undefined,
      onClick: () => {
        void navigate(SKILLS_ROUTE_PATH);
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

function OfficeErrorDemoWidget() {
  const [broken, setBroken] = useState(false);

  if (broken) {
    throw new Error("Тестовый сбой виджета (изоляция ErrorBoundary)");
  }

  return (
    <div className="flex flex-1 items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">
        Проверка изоляции ошибок внутри плитки
      </span>
      <button
        type="button"
        onClick={() => setBroken(true)}
        className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-destructive/30 bg-surface-destructive px-2.5 text-xs font-medium text-destructive-text hover:opacity-90"
      >
        <Icon name="Bug" className="size-3.5" aria-hidden="true" />
        <span>Сломать виджет</span>
      </button>
    </div>
  );
}

function buildOfficeWidgetRegistry(): ReadonlyMap<
  string,
  BentoWidgetDefinition
> {
  const map = new Map<string, BentoWidgetDefinition>();
  const register = (id: string, render: BentoWidgetDefinition["render"]) => {
    const meta = OFFICE_WIDGET_META_BY_ID.get(id);
    if (!meta) return;
    map.set(id, { ...meta, render });
  };

  register("office-orchestrator", ({ h }) => (
    <BentoOrchestratorWidget scope="office" rows={h} />
  ));
  register("office-projects", () => <OfficeProjectsWidget />);
  register("office-pulse", () => <OfficePulseWidget />);
  register("office-briefing", () => <BentoOfficeBriefingWidget />);
  register("office-recent", () => <OfficeRecentWidget />);
  register("office-plugins", () => <OfficePluginsWidget />);
  register("office-quick-actions", () => <OfficeQuickActionsWidget />);
  register("office-media-cover", ({ scopeKey, tileId, isEditMode }) => (
    <BentoMediaCoverWidget
      storageKey={`${scopeKey}:${tileId}`}
      isEditMode={isEditMode}
    />
  ));
  register("office-notes", ({ scopeKey }) => (
    <BentoNotesWidget scopeKey={scopeKey} />
  ));
  register("office-error-demo", () => <OfficeErrorDemoWidget />);
  return map;
}

const OFFICE_WIDGET_REGISTRY = buildOfficeWidgetRegistry();

export function OfficeBentoView() {
  const navigate = useNavigate();
  const openNewThread = useOpenNewThread();
  const isEditMode = useAtomValue(bentoEditModeAtom);
  const [layouts, setLayouts] = useAtom(bentoLayoutsAtom);
  const attentionMode = useAtomValue(bentoAttentionModeAtom);
  const orchestratorThreads = useAtomValue(bentoOrchestratorThreadsAtom);
  const { data: sidebarData } = useSidebarNavigation();
  const pluginWidgets = usePluginBentoWidgets("office");
  const pinnedArtifacts = useAtomValue(bentoPinnedArtifactsAtom);

  const widgetsById = useMemo<
    ReadonlyMap<string, BentoWidgetDefinition>
  >(() => {
    const map = new Map(OFFICE_WIDGET_REGISTRY);
    for (const widget of pluginWidgets) {
      map.set(widget.id, widget);
    }
    for (const artifact of Object.values(pinnedArtifacts)) {
      if (artifact.scopeKey !== OFFICE_SCOPE_KEY) continue;
      const meta = createPinnedArtifactWidgetMeta(artifact);
      map.set(meta.id, {
        ...meta,
        render: () => <BentoPinnedArtifactWidget artifactId={artifact.id} />,
      });
    }
    return map;
  }, [pinnedArtifacts, pluginWidgets]);

  const handleUpdateDevicePlacements = useCallback(
    (device: BentoDeviceProfile, nextPlacements: BentoTilePlacement[]) => {
      setLayouts((current) =>
        updateScopeDevicePlacements(
          current,
          OFFICE_SCOPE_KEY,
          DEFAULT_OFFICE_DEVICE_LAYOUTS,
          widgetsById,
          device,
          nextPlacements,
        ),
      );
    },
    [setLayouts, widgetsById],
  );

  const handleExpandWidget = useCallback(
    (widget: BentoWidgetDefinition) => {
      if (widget.id === "office-orchestrator") {
        const boundThreadId = orchestratorThreads.office;
        if (boundThreadId) {
          const allThreads = sidebarData
            ? [
                ...sidebarData.projects.flatMap((project) => project.threads),
                ...sidebarData.personalProject.threads,
              ]
            : [];
          const matched = allThreads.find((t) => t.id === boundThreadId);
          void navigate(
            getThreadLocationPath({
              projectId: matched?.projectId ?? PERSONAL_PROJECT_ID,
              threadId: boundThreadId,
            }),
          );
        } else {
          openNewThread({ focusPrompt: true });
        }
        return;
      }
      if (widget.openTarget) {
        void navigate(widget.openTarget);
      }
    },
    [navigate, openNewThread, orchestratorThreads.office, sidebarData],
  );

  const effectiveScopeLayouts = useMemo(
    () =>
      isEditMode
        ? layouts[OFFICE_SCOPE_KEY]
        : projectScopeLayoutsForAttentionMode({
            scopeLayouts: layouts[OFFICE_SCOPE_KEY],
            defaultDeviceLayouts: DEFAULT_OFFICE_DEVICE_LAYOUTS,
            mode: attentionMode,
            scope: "office",
            widgetsById,
          }),
    [attentionMode, isEditMode, layouts, widgetsById],
  );

  return (
    <div
      data-testid="office-bento-view"
      className="bb-bento-shell min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4 sm:py-4 md:px-6 md:py-5"
    >
      <BentoGrid
        scope="office"
        scopeKey={OFFICE_SCOPE_KEY}
        scopeLayouts={effectiveScopeLayouts}
        defaultDeviceLayouts={DEFAULT_OFFICE_DEVICE_LAYOUTS}
        widgetsById={widgetsById}
        isEditMode={isEditMode}
        onUpdateDevicePlacements={handleUpdateDevicePlacements}
        onExpandWidget={handleExpandWidget}
      />
    </div>
  );
}
