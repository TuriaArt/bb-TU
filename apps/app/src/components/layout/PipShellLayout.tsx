import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { BbDesktopPipState } from "@bb/desktop-contract";
import { PERSONAL_PROJECT_ID, type ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { cn } from "@bb/shared-ui/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@bb/shared-ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@bb/shared-ui/tooltip";
import { listSidebarNavigationThreads } from "@/hooks/cache-owners/query-cache";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useThread } from "@/hooks/queries/thread-queries";
import { useRouteState } from "@/hooks/useRouteState";
import {
  getBbDesktopInfo,
  MACOS_WINDOW_DRAG_CLASS,
  MACOS_WINDOW_NO_DRAG_CLASS,
} from "@/lib/bb-desktop";
import {
  closeDesktopPipWindow,
  expandDesktopPipToMainWindow,
  setDesktopPipAlwaysOnTop,
  setDesktopPipCollapsed,
} from "@/lib/pip-surface";
import {
  APP_ROOT_ROUTE_PATH,
  getThreadLocationPath,
  isProjectlessProjectId,
} from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";

type PipSessionTone = "pending" | "running" | "idle" | "new";

function isThreadWorking(thread: ThreadListEntry): boolean {
  return (
    thread.status === "active" ||
    thread.status === "starting" ||
    thread.status === "pending" ||
    thread.activity.activeBackgroundAgentCount > 0 ||
    thread.activity.activeWorkflowCount > 0
  );
}

function resolveThreadTone(thread: ThreadListEntry | null | undefined): PipSessionTone {
  if (!thread) return "new";
  if (thread.hasPendingInteraction) return "pending";
  if (isThreadWorking(thread)) {
    return "running";
  }
  return "idle";
}

function getToneDotClass(tone: PipSessionTone): string {
  switch (tone) {
    case "pending":
      return "bg-amber-500 ring-2 ring-amber-500/30";
    case "running":
      return "bg-sky-500 ring-2 ring-sky-500/30";
    case "idle":
      return "bg-emerald-500/85";
    case "new":
      return "bg-muted-foreground/50";
  }
}

function getToneStatusLabel(tone: PipSessionTone): string {
  switch (tone) {
    case "pending":
      return "Ждёт ответа";
    case "running":
      return "Думает…";
    case "idle":
      return "Готово";
    case "new":
      return "Новая сессия";
  }
}

function formatCompactRelativeTime(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return "сейчас";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}м`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}ч`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}д`;
}

const DEFAULT_PIP_STATE: BbDesktopPipState = {
  alwaysOnTop: true,
  collapsed: false,
  open: true,
  shortcut: null,
};

interface PipShellLayoutProps {
  children: ReactNode;
}

export function PipShellLayout({ children }: PipShellLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { threadId } = useRouteState();
  const sidebarQuery = useSidebarNavigation();

  const [pipState, setPipState] = useState<BbDesktopPipState>(DEFAULT_PIP_STATE);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const desktop = getBbDesktopInfo();
    if (!desktop) return;
    let active = true;
    const unsubscribeState = desktop.onPipStateChange?.((next) => {
      if (active) setPipState(next);
    });
    const unsubscribeNavigate = desktop.onPipNavigate?.((nextPath) => {
      if (active) {
        void navigate(nextPath);
      }
    });
    return () => {
      active = false;
      unsubscribeState?.();
      unsubscribeNavigate?.();
    };
  }, [navigate]);

  const sidebarData = sidebarQuery.data;
  const allThreads = useMemo(
    () => (sidebarData ? listSidebarNavigationThreads(sidebarData) : []),
    [sidebarData],
  );

  const currentListEntry = useMemo(() => {
    if (!threadId) return null;
    return allThreads.find((item) => item.id === threadId) ?? null;
  }, [allThreads, threadId]);

  const activeThreadQuery = useThread(threadId ?? "", {
    enabled:
      Boolean(threadId) && !pipState.collapsed && currentListEntry === null,
  });

  const projectNamesById = useMemo(() => {
    const map = new Map<string, string>();
    if (!pickerOpen) return map;
    const projects = sidebarData?.projects ?? [];
    for (const project of projects) {
      map.set(project.id, project.name);
    }
    return map;
  }, [pickerOpen, sidebarData?.projects]);

  const recentThreads = useMemo(() => {
    if (!pickerOpen) return [];
    const activeThreads = allThreads.filter((item) => !item.archivedAt);
    return [...activeThreads]
      .sort((a, b) => {
        if (a.hasPendingInteraction !== b.hasPendingInteraction) {
          return a.hasPendingInteraction ? -1 : 1;
        }
        const aRunning = isThreadWorking(a);
        const bRunning = isThreadWorking(b);
        if (aRunning !== bRunning) {
          return aRunning ? -1 : 1;
        }
        return (b.statusChangedAt || b.updatedAt) - (a.statusChangedAt || a.updatedAt);
      })
      .slice(0, 18);
  }, [allThreads, pickerOpen]);

  const filteredThreads = useMemo(() => {
    if (!pickerOpen) return [];
    const normalized = searchQuery.trim().toLowerCase();
    if (!normalized) return recentThreads;
    return recentThreads.filter((item) => {
      const title = getThreadDisplayTitle(item).toLowerCase();
      const projectName = (projectNamesById.get(item.projectId) ?? "").toLowerCase();
      return title.includes(normalized) || projectName.includes(normalized);
    });
  }, [pickerOpen, projectNamesById, recentThreads, searchQuery]);

  const currentTitle = useMemo(() => {
    if (currentListEntry) {
      return getThreadDisplayTitle(currentListEntry);
    }
    if (activeThreadQuery.data) {
      return getThreadDisplayTitle(activeThreadQuery.data);
    }
    return "Новая сессия";
  }, [activeThreadQuery.data, currentListEntry]);

  const currentTone = resolveThreadTone(currentListEntry);
  const anyPendingCount = useMemo(() => {
    let count = 0;
    for (const item of allThreads) {
      if (!item.archivedAt && item.hasPendingInteraction) {
        count += 1;
      }
    }
    return count;
  }, [allThreads]);
  const pillTone: PipSessionTone =
    currentTone === "pending" || anyPendingCount > 0
      ? "pending"
      : currentTone;

  const isMac = getBbDesktopInfo()?.platform === "macos";

  if (pipState.collapsed) {
    return (
      <div
        data-testid="pip-pill-shell"
        className={cn(
          "flex h-screen w-screen items-center justify-between gap-2 overflow-hidden border border-border/80 bg-background px-2.5 text-foreground shadow-xl",
          isMac ? "rounded-full" : "rounded-xl",
          MACOS_WINDOW_DRAG_CLASS,
        )}
      >
        <button
          type="button"
          data-testid="pip-pill-expand"
          onClick={() => {
            void setDesktopPipCollapsed(false);
          }}
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full py-1 text-left transition-opacity hover:opacity-90",
            MACOS_WINDOW_NO_DRAG_CLASS,
          )}
          title="Развернуть GG Mini"
        >
          <span
            className={cn("size-2.5 shrink-0 rounded-full", getToneDotClass(pillTone))}
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="truncate text-xs font-semibold text-foreground">
              {currentTitle}
            </span>
            <span className="truncate text-[10px] text-muted-foreground">
              {anyPendingCount > 0
                ? `Ждёт ответа (${anyPendingCount})`
                : getToneStatusLabel(currentTone)}
            </span>
          </div>
        </button>
        <button
          type="button"
          data-testid="pip-pill-close"
          onClick={() => {
            void closeDesktopPipWindow();
          }}
          aria-label="Закрыть GG Mini"
          className={cn(
            "inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground",
            MACOS_WINDOW_NO_DRAG_CLASS,
          )}
        >
          <Icon name="X" className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="pip-window-shell"
      className={cn(
        "flex h-screen w-screen flex-col overflow-hidden border border-border/80 bg-background text-foreground shadow-2xl",
        isMac ? "rounded-2xl" : "rounded-lg",
      )}
    >
      <header
        data-testid="pip-header"
        className={cn(
          "flex h-10 shrink-0 items-center justify-between gap-1.5 border-b border-border/60 bg-surface-raised px-2.5",
          MACOS_WINDOW_DRAG_CLASS,
        )}
      >
        <Popover
          open={pickerOpen}
          onOpenChange={(open) => {
            setPickerOpen(open);
            if (!open) setSearchQuery("");
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="pip-session-picker-trigger"
              className={cn(
                "flex h-7 min-w-0 max-w-[230px] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-state-hover",
                MACOS_WINDOW_NO_DRAG_CLASS,
              )}
              title="Переключить сессию или создать новую"
            >
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  getToneDotClass(currentTone),
                )}
                aria-hidden="true"
              />
              <span className="truncate">{currentTitle}</span>
              <Icon
                name="ChevronDown"
                className="size-3 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            sideOffset={6}
            className="w-[310px] overflow-hidden rounded-xl border border-border/80 bg-popover p-1.5 shadow-xl"
          >
            <div className="flex items-center gap-1.5 px-1 pb-1.5">
              <div className="relative flex-1">
                <Icon
                  name="Search"
                  className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Поиск сессии…"
                  className="h-7 w-full rounded-md border border-border/70 bg-background/80 pr-2 pl-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none"
                />
              </div>
              <button
                type="button"
                data-testid="pip-new-session-button"
                onClick={() => {
                  setPickerOpen(false);
                  setSearchQuery("");
                  void navigate(APP_ROOT_ROUTE_PATH);
                }}
                className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Icon name="Plus" className="size-3.5" aria-hidden="true" />
                <span>Новая</span>
              </button>
            </div>
            <div className="max-h-[300px] overflow-y-auto py-0.5">
              {filteredThreads.length === 0 ? (
                <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                  Нет подходящих сессий
                </div>
              ) : (
                filteredThreads.map((item) => {
                  const tone = resolveThreadTone(item);
                  const isCurrent = item.id === threadId;
                  const projectLabel = isProjectlessProjectId(item.projectId) ||
                    item.projectId === PERSONAL_PROJECT_ID
                    ? "Личное"
                    : projectNamesById.get(item.projectId) ?? "Проект";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setPickerOpen(false);
                        setSearchQuery("");
                        void navigate(
                          getThreadLocationPath({
                            projectId: item.projectId,
                            threadId: item.id,
                          }),
                        );
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
                        isCurrent
                          ? "bg-primary/12 text-foreground"
                          : "text-foreground/90 hover:bg-state-hover",
                      )}
                    >
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          getToneDotClass(tone),
                        )}
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-xs font-medium">
                          {getThreadDisplayTitle(item)}
                        </span>
                        <span className="truncate text-[10px] text-muted-foreground">
                          {projectLabel} ·{" "}
                          {formatCompactRelativeTime(
                            item.statusChangedAt || item.updatedAt,
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </PopoverContent>
        </Popover>

        <div
          className={cn(
            "flex shrink-0 items-center gap-0.5",
            MACOS_WINDOW_NO_DRAG_CLASS,
          )}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="pip-pin-toggle"
                onClick={() => {
                  void setDesktopPipAlwaysOnTop(!pipState.alwaysOnTop);
                }}
                aria-label={
                  pipState.alwaysOnTop
                    ? "Открепить поверх окон"
                    : "Закрепить поверх окон"
                }
                className={cn(
                  "inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors",
                  pipState.alwaysOnTop
                    ? "bg-primary/12 text-primary hover:bg-primary/20"
                    : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
                )}
              >
                <Icon
                  name={pipState.alwaysOnTop ? "Pin" : "PinOff"}
                  className="size-3.5"
                  aria-hidden="true"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {pipState.alwaysOnTop
                ? "Поверх всех окон (вкл)"
                : "Поверх всех окон (выкл)"}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="pip-collapse-pill"
                onClick={() => {
                  void setDesktopPipCollapsed(true);
                }}
                aria-label="Свернуть в пилюлю"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
              >
                <Icon name="Minus" className="size-3.5" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Свернуть в пилюлю</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="pip-expand-main"
                onClick={() => {
                  void expandDesktopPipToMainWindow(location.pathname);
                }}
                aria-label="Открыть в основной IDE"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
              >
                <Icon
                  name="ExternalLink"
                  className="size-3.5"
                  aria-hidden="true"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Открыть в основной IDE
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="pip-close"
                onClick={() => {
                  void closeDesktopPipWindow();
                }}
                aria-label="Закрыть мини-окно"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
              >
                <Icon name="X" className="size-3.5" aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Закрыть</TooltipContent>
          </Tooltip>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
}
