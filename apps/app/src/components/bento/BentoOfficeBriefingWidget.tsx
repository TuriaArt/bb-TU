import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { PERSONAL_PROJECT_ID } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  selectHosts,
  selectPrimaryHost,
  useHosts,
} from "@/hooks/queries/host-queries";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import {
  useProviderDirectory,
  useSystemConfig,
} from "@/hooks/queries/system-queries";
import {
  bentoOfficeBriefingAtom,
  buildChiefOfStaffPrompt,
  launchChiefOfStaffBriefingRun,
  setupDailyBriefingAutomation,
  synthesizeOfficePulse,
  useOfficeBriefingSignals,
} from "@/lib/bento/office-briefing";
import { useRelativeTimeNow } from "@/lib/bento/useRelativeTimeNow";
import { formatRelativeTime } from "@/lib/relative-time";
import { getThreadLocationPath, PLUGINS_ROUTE_PATH } from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";

const MAX_ATTENTION_ROWS = 4;

export function BentoOfficeBriefingWidget() {
  const navigate = useNavigate();
  const { data: sidebarData } = useSidebarNavigation();
  const providerDirectory = useProviderDirectory();
  const hostsQuery = useHosts();
  const systemConfigQuery = useSystemConfig();
  const primaryHostId = useMemo(() => {
    const persistent = selectHosts(hostsQuery.data, "persistent");
    return (
      selectPrimaryHost(
        persistent,
        systemConfigQuery.data?.primaryHostId ?? null,
      )?.id ?? null
    );
  }, [hostsQuery.data, systemConfigQuery.data?.primaryHostId]);
  const signalsQuery = useOfficeBriefingSignals();
  const [briefing, setBriefing] = useAtom(bentoOfficeBriefingAtom);
  const now = useRelativeTimeNow();

  const [isRunning, setIsRunning] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const pulse = useMemo(
    () =>
      synthesizeOfficePulse({
        projects: sidebarData?.projects ?? [],
        personalProject: sidebarData?.personalProject ?? null,
        signals: signalsQuery.data,
      }),
    [sidebarData, signalsQuery.data],
  );

  const decisionCount = pulse.pendingCount + pulse.unreadCount;
  const hasAutomation = Boolean(
    pulse.briefingAutomation || briefing?.automationId,
  );
  const scheduleBadgeLabel =
    briefing?.scheduleLabel ??
    (pulse.briefingAutomation ? "Авто: 09:00" : "Авто-брифинг 09:00");

  const attentionThreads = useMemo(
    () => pulse.attentionThreads.slice(0, MAX_ATTENTION_ROWS),
    [pulse.attentionThreads],
  );
  const remainingSlots = Math.max(
    0,
    MAX_ATTENTION_ROWS - attentionThreads.length,
  );
  const attentionTasks = useMemo(
    () => pulse.needsMeTasks.slice(0, remainingSlots),
    [pulse.needsMeTasks, remainingSlots],
  );

  const handleRefresh = useCallback(() => {
    setActionError(null);
    void signalsQuery.refetch();
  }, [signalsQuery]);

  const handleRunBriefing = useCallback(async () => {
    setActionError(null);
    setIsRunning(true);

    const prompt = buildChiefOfStaffPrompt(pulse);
    const result = await launchChiefOfStaffBriefingRun({
      prompt,
      providers: providerDirectory.data,
      hostId: primaryHostId,
      selectionMode: "auto",
      currentBriefing: briefing,
    });

    setIsRunning(false);

    if (!result.ok) {
      setActionError(result.error);
      return;
    }

    setBriefing(result.briefing);
    void navigate(
      getThreadLocationPath({
        projectId: PERSONAL_PROJECT_ID,
        threadId: result.threadId,
      }),
    );
  }, [
    briefing,
    navigate,
    primaryHostId,
    providerDirectory.data,
    pulse,
    setBriefing,
  ]);

  const handleScheduleBriefing = useCallback(async () => {
    if (hasAutomation) {
      void navigate(`${PLUGINS_ROUTE_PATH}/automations`);
      return;
    }

    setActionError(null);
    setIsScheduling(true);

    const prompt = buildChiefOfStaffPrompt(pulse);
    const result = await setupDailyBriefingAutomation({
      prompt,
      providers: providerDirectory.data,
      hostId: primaryHostId,
      selectionMode: "auto",
      existingAutomation: pulse.briefingAutomation,
      currentBriefing: briefing,
    });

    setIsScheduling(false);

    if (!result.ok) {
      setActionError(result.error);
      return;
    }

    setBriefing(result.briefing);
    void signalsQuery.refetch();
  }, [
    briefing,
    hasAutomation,
    navigate,
    primaryHostId,
    providerDirectory.data,
    pulse,
    setBriefing,
    signalsQuery,
  ]);

  return (
    <div
      data-testid="bento-office-briefing-widget"
      className="flex min-h-0 flex-1 flex-col gap-2"
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-2xs tabular-nums">
          <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/50 px-1.5 py-0.5 font-medium text-foreground">
            <span>Ждут решения:</span>
            <span>{decisionCount}</span>
          </span>
          {pulse.tasksAvailable ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/50 px-1.5 py-0.5 font-medium text-foreground">
              <span>Задачи мне:</span>
              <span>{pulse.needsMeCount}</span>
            </span>
          ) : null}
          {pulse.mcpAvailable ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-background/50 px-1.5 py-0.5 font-medium text-foreground">
              <span>MCP:</span>
              <span>{pulse.mcpConnectedCount}</span>
              {pulse.mcpErrorCount > 0 ? (
                <span className="text-destructive-text">
                  ({pulse.mcpErrorCount} ош.)
                </span>
              ) : null}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={signalsQuery.isFetching}
          aria-label="Обновить брифинг"
          data-testid="bento-briefing-refresh"
          className="bb-bento-pressable inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border/60 bg-background/40 text-muted-foreground hover:bg-state-hover hover:text-foreground disabled:opacity-50"
        >
          <ActivityMotion
            motion="spin"
            active={signalsQuery.isFetching}
            icon="ArrowReloadHorizontal"
            className="size-3.5"
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
        {briefing && (briefing.summary || briefing.highlights.length > 0) ? (
          <div className="rounded-lg border border-border/70 bg-background/40 px-2.5 py-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-2xs font-medium uppercase tracking-wide text-muted-foreground">
                Сводка штаба
              </span>
              <div className="flex items-center gap-2 text-2xs tabular-nums text-muted-foreground">
                <span>
                  {formatRelativeTime({ timestamp: briefing.updatedAt, now })}
                </span>
                {briefing.sourceThreadId ? (
                  <button
                    type="button"
                    onClick={() => {
                      void navigate(
                        getThreadLocationPath({
                          projectId: PERSONAL_PROJECT_ID,
                          threadId: briefing.sourceThreadId!,
                        }),
                      );
                    }}
                    className="cursor-pointer font-medium text-primary hover:underline"
                  >
                    Тред
                  </button>
                ) : null}
              </div>
            </div>
            {briefing.summary ? (
              <p className="text-xs leading-relaxed text-foreground">
                {briefing.summary}
              </p>
            ) : null}
            {briefing.providerId || briefing.fallbackReason ? (
              <div
                data-testid="bento-briefing-provider-meta"
                className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground"
              >
                {briefing.providerId ? (
                  <span className="rounded bg-background/60 px-1.5 py-0.5 font-medium text-foreground/85">
                    {briefing.providerDisplayName ?? briefing.providerId}
                    {briefing.model ? ` · ${briefing.model}` : ""}
                  </span>
                ) : null}
                {briefing.fallbackReason ? (
                  <span className="text-warning">
                    Резерв: {briefing.fallbackReason}
                  </span>
                ) : null}
              </div>
            ) : null}
            {briefing.highlights.length > 0 ? (
              <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                {briefing.highlights.map((highlight, index) => (
                  <li key={`${index}-${highlight}`} className="flex gap-1.5">
                    <span aria-hidden="true" className="text-primary">
                      •
                    </span>
                    <span className="min-w-0 flex-1">{highlight}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {attentionThreads.length > 0 || attentionTasks.length > 0 ? (
          <div className="flex flex-col gap-1">
            <span className="text-2xs font-medium uppercase tracking-wide text-muted-foreground">
              Требуют внимания
            </span>
            <ul className="bb-bento-row-list">
              {attentionThreads.map(({ thread, projectName, kind }) => (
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
                  </button>
                </li>
              ))}
              {attentionTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => {
                      void navigate(`${PLUGINS_ROUTE_PATH}/tasks`);
                    }}
                    className="bb-bento-row w-full cursor-pointer justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full bg-warning"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-foreground">
                          {task.key}: {task.title}
                        </div>
                        <div className="truncate text-2xs text-muted-foreground">
                          Задача · needs-me
                        </div>
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : !briefing ? (
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-dashed border-border/70 px-3 py-2 text-xs text-muted-foreground">
            <Icon
              name="CircleCheck"
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            <span>Всё под контролем — активных блокеров нет</span>
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="flex items-start gap-1.5 rounded-md border border-destructive/30 bg-surface-destructive px-2 py-1.5 text-2xs text-destructive-text"
          >
            <Icon
              name="AlertCircle"
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{actionError}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-border/40 pt-1.5">
        <button
          type="button"
          data-testid="bento-briefing-run"
          disabled={isRunning}
          onClick={() => {
            void handleRunBriefing();
          }}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background/60 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover disabled:opacity-50"
        >
          <Icon name="Bot" className="size-3.5" aria-hidden="true" />
          <span>{isRunning ? "Запуск..." : "Собрать сводку"}</span>
        </button>

        <button
          type="button"
          data-testid="bento-briefing-schedule"
          disabled={isScheduling}
          onClick={() => {
            void handleScheduleBriefing();
          }}
          className={cn(
            "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium disabled:opacity-50",
            hasAutomation
              ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/15"
              : "border-border/70 bg-background/40 text-muted-foreground hover:bg-state-hover hover:text-foreground",
          )}
        >
          <Icon name="Calendar" className="size-3.5" aria-hidden="true" />
          <span>
            {isScheduling
              ? "Настройка..."
              : hasAutomation
                ? "Авто: 09:00"
                : scheduleBadgeLabel}
          </span>
        </button>
      </div>
    </div>
  );
}
