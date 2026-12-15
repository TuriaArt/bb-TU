import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import { cn } from "@bb/shared-ui/lib/utils";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import {
  useProjectConflictRadar,
  type ConflictRadarThread,
} from "@/lib/bento/conflict-radar";
import {
  getThreadLocationPath,
  isProjectlessProjectId,
} from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";

function formatThreadLabel(thread: ConflictRadarThread): string {
  return getThreadDisplayTitle({
    id: thread.id,
    title: thread.title,
    titleFallback: thread.titleFallback ?? null,
  });
}

export interface BentoConflictRadarWidgetProps {
  projectId: string;
}

function formatRiskCountLabel(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return "рисков конфликта";
  if (mod10 === 1) return "риск конфликта";
  if (mod10 >= 2 && mod10 <= 4) return "риска конфликта";
  return "рисков конфликта";
}

export function BentoConflictRadarWidget({
  projectId,
}: BentoConflictRadarWidgetProps) {
  const navigate = useNavigate();
  const { data } = useSidebarNavigation();

  const threads = useMemo<ThreadListEntry[]>(() => {
    if (!data) return [];
    const matched = isProjectlessProjectId(projectId)
      ? data.personalProject
      : data.projects.find((candidate) => candidate.id === projectId);
    return (matched?.threads ?? [])
      .filter((thread) => thread.archivedAt == null)
      .sort((left, right) => right.updatedAt - left.updatedAt);
  }, [data, projectId]);

  const {
    fileConflicts,
    sharedEnvironmentRisks,
    totalRiskCount,
    isError,
    isLoading,
    isFetching,
    refetch,
  } = useProjectConflictRadar(projectId, threads);

  const handleOpenThread = useCallback(
    (thread: ConflictRadarThread) => {
      void navigate(
        getThreadLocationPath({
          projectId: thread.projectId ?? projectId,
          threadId: thread.id,
        }),
      );
    },
    [navigate, projectId],
  );

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  if (isError || isLoading || totalRiskCount === 0) {
    return (
      <div
        data-testid="bento-conflict-radar-empty"
        className="flex flex-1 flex-col justify-center"
      >
        <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-border/75 bg-background/30 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {!isError && !isLoading && (
              <>
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full bg-success"
                />
                <Icon
                  name="Check"
                  className="size-3.5 shrink-0 text-success"
                  aria-hidden="true"
                />
              </>
            )}
            <span className="truncate text-xs text-muted-foreground">
              {isError
                ? "Не удалось проверить Git"
                : isLoading
                  ? "Проверяем Git…"
                  : "Пересечений файлов между сессиями не обнаружено"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isFetching}
            aria-label="Обновить радар конфликтов"
            className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border/75 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground disabled:opacity-50"
          >
            <ActivityMotion
              motion="spin"
              active={isFetching}
              icon="RotateCcw"
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="bento-conflict-radar-risks"
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="bb-bento-kpi">{totalRiskCount}</span>
          <span className="text-xs text-muted-foreground">
            {formatRiskCountLabel(totalRiskCount)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={isFetching}
          aria-label="Обновить радар конфликтов"
          className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/75 bg-background/50 px-2 text-2xs font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground disabled:opacity-50"
        >
          <ActivityMotion
            motion="spin"
            active={isFetching}
            icon="RotateCcw"
            className="size-3"
            aria-hidden="true"
          />
          <span className="bb-bento-hide-narrow">Обновить</span>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
        {sharedEnvironmentRisks.map((risk) => (
          <div
            key={`shared:${risk.environmentId}`}
            data-testid="bento-conflict-shared-env"
            className="flex flex-col gap-1.5 rounded-lg border border-destructive/35 bg-destructive/10 p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Icon
                  name="AlertTriangle"
                  className="size-3.5 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <span className="truncate text-xs font-medium text-foreground">
                  Общая рабочая директория
                </span>
              </div>
              <span className="shrink-0 rounded-full border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 text-2xs font-medium leading-none text-destructive">
                Высокий
              </span>
            </div>
            <p className="text-2xs leading-snug text-muted-foreground">
              Активные сессии работают в одной директории и могут перезаписать
              файлы друг друга.
            </p>
            <div className="flex flex-wrap gap-1">
              {risk.threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => handleOpenThread(thread)}
                  className="bb-bento-pressable inline-flex max-w-full cursor-pointer items-center gap-1 rounded-md border border-destructive/30 bg-background/60 px-2 py-0.5 text-2xs font-medium text-foreground hover:bg-state-hover"
                >
                  <span className="truncate">{formatThreadLabel(thread)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}

        {fileConflicts.map((conflict) => (
          <div
            key={`file:${conflict.path}`}
            data-testid="bento-conflict-file-row"
            className="flex flex-col gap-1.5 rounded-lg border border-border/80 bg-background/40 p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                title={conflict.path}
                className="min-w-0 truncate font-mono text-xs text-foreground"
              >
                {conflict.path}
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full border px-1.5 py-0.5 text-2xs font-medium leading-none",
                  conflict.severity === "high"
                    ? "border-destructive/40 bg-destructive/15 text-destructive"
                    : "border-primary/40 bg-primary/15 text-primary",
                )}
              >
                {conflict.severity === "high" ? "Высокий" : "Риск мержа"}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {conflict.threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => handleOpenThread(thread)}
                  className="bb-bento-pressable inline-flex max-w-full cursor-pointer items-center gap-1 rounded-md border border-border/75 bg-background/60 px-2 py-0.5 text-2xs font-medium text-foreground hover:bg-state-hover"
                >
                  <span className="truncate">{formatThreadLabel(thread)}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
