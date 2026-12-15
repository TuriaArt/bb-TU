import { useCallback, useMemo, useState } from "react";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { Popover, PopoverContent, PopoverTrigger } from "@bb/shared-ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@bb/shared-ui/tooltip";
import { cn } from "@bb/shared-ui/lib/utils";
import { useSendThreadMessage } from "@/hooks/mutations/thread-runtime-mutations";
import { useThreadTimeline } from "@/hooks/queries/thread-detail-queries";
import { useThread } from "@/hooks/queries/thread-queries";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { sdk } from "@/lib/sdk";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { analyzeContextUsage, formatCompactTokens } from "./handoff-context";

export interface BentoThreadHandoffButtonProps {
  projectId: string;
  threadId: string;
}

export function buildFastHandoffPrompt(args: {
  threadId: string;
  title: string;
}): string {
  return [
    `Продолжаем работу из @thread:${args.threadId} («${args.title}») в чистой сессии.`,
    `Подхвати краткий итог прошлой сессии (не повторяя уже выполненные команды и действия) и продолжай со следующего шага:`,
  ].join("\n\n");
}

const SMART_HANDOFF_SUMMARY_REQUEST = [
  "Сделай максимально компактный Handoff-бриф (до 12 строк) для переноса в чистую сессию:",
  "1. Цель задачи",
  "2. Что уже сделано и какие файлы изменены",
  "3. Найденные баги / идеи на потом (если есть)",
  "4. Конкретный следующий шаг",
  "Без лишних вводных, только суть.",
].join("\n");

const MAX_BREAKDOWN_CATEGORIES = 5;

function getCompactErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return `Не удалось сжать контекст: ${error.message.trim()}`;
  }
  return "Не удалось сжать контекст: провайдер не поддерживает ручную компакцию или вернул ошибку.";
}

export function BentoThreadHandoffButton({
  projectId,
  threadId,
}: BentoThreadHandoffButtonProps) {
  const openNewThread = useOpenNewThread();
  const threadQuery = useThread(threadId);
  const timelineQuery = useThreadTimeline(threadId);
  const sendMessage = useSendThreadMessage();
  const [open, setOpen] = useState(false);
  const [handoffBaselineCount, setHandoffBaselineCount] = useState<
    number | null
  >(null);
  const [isCompacting, setIsCompacting] = useState(false);
  const [compactError, setCompactError] = useState<string | null>(null);
  const [compactSuccess, setCompactSuccess] = useState(false);

  const analysis = useMemo(
    () => analyzeContextUsage(timelineQuery.data?.contextWindowUsage),
    [timelineQuery.data?.contextWindowUsage],
  );

  const contextPercent = analysis?.usedPercent ?? null;
  const pressure = analysis?.pressure ?? "calm";
  const isCritical = pressure === "critical";
  const isRecommended = pressure === "recommended" || isCritical;

  const threadStatus = threadQuery.data?.status;
  const isThreadBusy = threadStatus === "active" || threadStatus === "starting";

  const threadTitle = threadQuery.data
    ? getThreadDisplayTitle(threadQuery.data)
    : "Сессия";

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setCompactError(null);
      setCompactSuccess(false);
    }
  }, []);

  const handleFastHandoff = useCallback(() => {
    const initialPrompt = buildFastHandoffPrompt({
      threadId,
      title: threadTitle,
    });
    setOpen(false);
    openNewThread({
      projectId,
      initialPrompt,
      focusPrompt: true,
    });
  }, [openNewThread, projectId, threadId, threadTitle]);

  const rows = timelineQuery.data?.rows ?? [];
  let readySummaryText: string | null = null;
  if (handoffBaselineCount !== null && threadStatus === "idle") {
    for (
      let index = rows.length - 1;
      index >= handoffBaselineCount;
      index -= 1
    ) {
      const row = rows[index];
      if (
        row &&
        row.kind === "conversation" &&
        row.role === "assistant" &&
        row.text.trim().length > 0
      ) {
        readySummaryText = row.text.trim();
        break;
      }
    }
  }

  const handleOpenWithReadySummary = () => {
    if (!readySummaryText) return;
    setOpen(false);
    setHandoffBaselineCount(null);
    openNewThread({
      projectId,
      initialPrompt: `Контекст из прошлой сессии (@thread:${threadId}):\n\n${readySummaryText}\n\nПродолжай с этого места.`,
      focusPrompt: true,
    });
  };

  const handleSmartHandoffSummary = () => {
    if (sendMessage.isPending) return;
    setHandoffBaselineCount(rows.length);
    setOpen(false);
    sendMessage.mutate({
      id: threadId,
      input: [
        { type: "text", text: SMART_HANDOFF_SUMMARY_REQUEST, mentions: [] },
      ],
      mode: "auto",
    });
  };

  const handleCompactInPlace = async () => {
    if (isCompacting || isThreadBusy) return;
    setIsCompacting(true);
    setCompactError(null);
    setCompactSuccess(false);
    try {
      await sdk.threads.compact({ threadId });
      setCompactSuccess(true);
    } catch (error) {
      setCompactError(getCompactErrorMessage(error));
    }
    setIsCompacting(false);
  };

  const tooltipText = useMemo(() => {
    if (isCritical && analysis) {
      if (analysis.autoCompactAtTokens !== null) {
        return `Контекст ${analysis.usedPercent}% — близко к порогу автосжатия (${formatCompactTokens(analysis.autoCompactAtTokens)}). Рекомендуется сжать или перенести сессию.`;
      }
      return `Контекст заполнен на ${analysis.usedPercent}% — критический уровень, рекомендуется сжать или перенести в новую сессию.`;
    }
    if (isRecommended && analysis) {
      return `Контекст заполнен на ${analysis.usedPercent}% — удобно перенести в новую чистую сессию`;
    }
    return "Перенести задачу в новую чистую сессию (Handoff)";
  }, [analysis, isCritical, isRecommended]);

  const visibleCategories = analysis
    ? analysis.usedCategories.slice(0, MAX_BREAKDOWN_CATEGORIES)
    : [];

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="bento-handoff-trigger"
              aria-label="Перенести в новую сессию (Handoff)"
              aria-expanded={open}
              className={cn(
                "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors",
                readySummaryText
                  ? "border-success/50 bg-success/15 text-success hover:bg-success/20"
                  : isCritical
                    ? "border-destructive/50 bg-destructive/12 text-destructive-text hover:bg-destructive/18"
                    : isRecommended
                      ? "border-primary/40 bg-primary/12 text-primary hover:bg-primary/18"
                      : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
              )}
            >
              <Icon
                name="ArrowUpRight"
                className="size-3.5 shrink-0"
                aria-hidden="true"
              />
              {readySummaryText ? (
                <span className="text-2xs font-medium">Бриф готов</span>
              ) : handoffBaselineCount !== null ? (
                <span className="text-2xs text-muted-foreground">Бриф…</span>
              ) : isRecommended && contextPercent !== null ? (
                <>
                  {isCritical ? (
                    <span
                      data-testid="bento-handoff-critical-dot"
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-destructive-text"
                    />
                  ) : null}
                  <span
                    data-testid="bento-handoff-percent"
                    className={cn(
                      "rounded px-1 text-2xs font-semibold tabular-nums",
                      isCritical
                        ? "bg-destructive/15 text-destructive-text"
                        : "bg-primary/20 text-primary",
                    )}
                  >
                    {contextPercent}%
                  </span>
                </>
              ) : null}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{tooltipText}</TooltipContent>
      </Tooltip>

      <PopoverContent
        align="end"
        sideOffset={6}
        mobileTitle="Перенос в новую сессию"
        data-testid="bento-handoff-popover"
        className="bb-bento-popover w-80 p-2.5"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="bb-bento-kicker">Перенос в новую сессию</span>
            {contextPercent !== null ? (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-2xs font-medium tabular-nums",
                  isCritical
                    ? "bg-destructive/15 text-destructive-text"
                    : isRecommended
                      ? "bg-primary/15 text-primary"
                      : "bg-secondary text-muted-foreground",
                )}
              >
                Контекст {contextPercent}%
              </span>
            ) : null}
          </div>

          {analysis ? (
            <div
              data-testid="bento-handoff-context-breakdown"
              className="space-y-1.5 rounded-lg border border-border/60 bg-background/40 p-2"
            >
              <div className="flex items-baseline justify-between gap-2 text-2xs tabular-nums">
                <span className="font-medium text-foreground">
                  {analysis.estimated ? "~" : ""}
                  {formatCompactTokens(analysis.usedTokens)} /{" "}
                  {formatCompactTokens(analysis.contextWindowTokens)}
                </span>
                {analysis.autoCompactAtTokens !== null ? (
                  <span
                    data-testid="bento-handoff-autocompact-label"
                    className="text-2xs text-muted-foreground"
                  >
                    Автосжатие:{" "}
                    {formatCompactTokens(analysis.autoCompactAtTokens)}
                  </span>
                ) : null}
              </div>

              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-200",
                    isCritical
                      ? "bg-destructive"
                      : isRecommended
                        ? "bg-primary"
                        : "bg-muted-foreground/60",
                  )}
                  style={{ width: `${analysis.usedPercent}%` }}
                />
                {analysis.autoCompactPercent !== null ? (
                  <span
                    data-testid="bento-handoff-autocompact-marker"
                    aria-hidden="true"
                    className="absolute inset-y-0 w-0.5 bg-foreground/70"
                    style={{ left: `${analysis.autoCompactPercent}%` }}
                  />
                ) : null}
              </div>

              {visibleCategories.length > 0 ? (
                <ul className="space-y-0.5 pt-0.5">
                  {visibleCategories.map((category) => (
                    <li
                      key={category.id}
                      className="flex items-center justify-between gap-2 text-2xs text-muted-foreground"
                    >
                      <span className="min-w-0 truncate">{category.label}</span>
                      <span className="shrink-0 tabular-nums text-foreground/85">
                        {formatCompactTokens(category.tokens)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            {readySummaryText ? (
              <button
                type="button"
                data-testid="bento-handoff-continue-ready"
                onClick={handleOpenWithReadySummary}
                className="bb-bento-pressable flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-success/50 bg-success/15 p-2.5 text-left text-xs font-semibold text-success transition-colors hover:bg-success/20"
              >
                <span>Продолжить в новой сессии</span>
                <Icon
                  name="ArrowUpRight"
                  className="size-4 shrink-0"
                  aria-hidden="true"
                />
              </button>
            ) : null}

            <button
              type="button"
              disabled={isCompacting || isThreadBusy}
              data-testid="bento-handoff-compact"
              onClick={() => void handleCompactInPlace()}
              className="bb-bento-pressable flex w-full cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-background/50 p-2.5 text-left transition-colors hover:border-primary/45 hover:bg-state-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon
                name="Minimize2"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  {isCompacting
                    ? "Сжатие контекста…"
                    : "Сжать на месте (Compact)"}
                </div>
                <p className="text-2xs leading-snug text-muted-foreground">
                  {isThreadBusy
                    ? "Дождитесь завершения активного шага, чтобы сжать историю."
                    : "Уплотняет текущую историю без открытия новой сессии."}
                </p>
              </div>
            </button>

            {compactError ? (
              <p
                data-testid="bento-handoff-compact-error"
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1.5 text-2xs leading-snug text-destructive-text"
              >
                {compactError}
              </p>
            ) : compactSuccess ? (
              <p
                data-testid="bento-handoff-compact-success"
                className="rounded-md border border-success/40 bg-success/12 px-2 py-1.5 text-2xs leading-snug text-success"
              >
                Контекст сжат
              </p>
            ) : null}

            <button
              type="button"
              data-testid="bento-handoff-fast"
              onClick={handleFastHandoff}
              className="bb-bento-pressable flex w-full cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-background/50 p-2.5 text-left transition-colors hover:border-primary/45 hover:bg-state-hover"
            >
              <Icon
                name="Zap"
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  Быстрый Handoff
                </div>
                <p className="text-2xs leading-snug text-muted-foreground">
                  0 лишних токенов · сразу открывает чистый тред с последним
                  итогом и ссылкой @thread.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={sendMessage.isPending}
              data-testid="bento-handoff-smart"
              onClick={handleSmartHandoffSummary}
              className="bb-bento-pressable flex w-full cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-background/50 p-2.5 text-left transition-colors hover:border-primary/45 hover:bg-state-hover disabled:opacity-50"
            >
              <Icon
                name="Bot"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-medium text-foreground">
                  Умный Handoff (сводка)
                </div>
                <p className="text-2xs leading-snug text-muted-foreground">
                  Просит агента сжать сессию в 10-строчный бриф (цель, файлы,
                  баги, следующий шаг) для чистого переноса.
                </p>
              </div>
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
