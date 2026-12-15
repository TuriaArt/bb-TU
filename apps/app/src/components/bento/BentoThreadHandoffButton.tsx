import { useCallback, useMemo, useState } from "react";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@bb/shared-ui/tooltip";
import { cn } from "@bb/shared-ui/lib/utils";
import { useSendThreadMessage } from "@/hooks/mutations/thread-runtime-mutations";
import { useThreadTimeline } from "@/hooks/queries/thread-detail-queries";
import { useThread } from "@/hooks/queries/thread-queries";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { getThreadDisplayTitle } from "@/lib/thread-title";

const HANDOFF_RECOMMEND_PERCENT = 25;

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

  const contextPercent = useMemo(() => {
    const usage = timelineQuery.data?.contextWindowUsage;
    const contextWindowTokens =
      usage?.snapshot?.contextWindowTokens ?? usage?.modelContextWindow;
    if (
      !usage ||
      typeof usage.usedTokens !== "number" ||
      typeof contextWindowTokens !== "number" ||
      contextWindowTokens <= 0
    ) {
      return null;
    }
    return Math.min(
      100,
      Math.max(0, Math.round((usage.usedTokens / contextWindowTokens) * 100)),
    );
  }, [timelineQuery.data?.contextWindowUsage]);

  const isRecommended =
    contextPercent !== null && contextPercent >= HANDOFF_RECOMMEND_PERCENT;

  const threadTitle = threadQuery.data
    ? getThreadDisplayTitle(threadQuery.data)
    : "Сессия";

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
  if (handoffBaselineCount !== null && threadQuery.data?.status === "idle") {
    for (let index = rows.length - 1; index >= handoffBaselineCount; index -= 1) {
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
      input: [{ type: "text", text: SMART_HANDOFF_SUMMARY_REQUEST, mentions: [] }],
      mode: "auto",
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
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
                <span className="text-[11px] font-medium">Бриф готов</span>
              ) : handoffBaselineCount !== null ? (
                <span className="text-[11px] text-muted-foreground">Бриф…</span>
              ) : isRecommended && contextPercent !== null ? (
                <span
                  data-testid="bento-handoff-percent"
                  className="rounded bg-primary/20 px-1 text-[10px] font-semibold tabular-nums text-primary"
                >
                  {contextPercent}%
                </span>
              ) : null}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>
          {isRecommended && contextPercent !== null
            ? `Контекст заполнен на ${contextPercent}% — удобно перенести в новую чистую сессию`
            : "Перенести задачу в новую чистую сессию (Handoff)"}
        </TooltipContent>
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
                  "rounded px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums",
                  isRecommended
                    ? "bg-primary/15 text-primary"
                    : "bg-secondary text-muted-foreground",
                )}
              >
                Контекст {contextPercent}%
              </span>
            ) : null}
          </div>

          <div className="space-y-1.5">
            {readySummaryText ? (
              <button
                type="button"
                data-testid="bento-handoff-continue-ready"
                onClick={handleOpenWithReadySummary}
                className="bb-bento-pressable flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-success/50 bg-success/15 p-2.5 text-left text-xs font-semibold text-success transition-colors hover:bg-success/20"
              >
                <span>Продолжить в новой сессии</span>
                <Icon name="ArrowUpRight" className="size-4 shrink-0" aria-hidden="true" />
              </button>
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
                <p className="text-[11px] leading-snug text-muted-foreground">
                  0 лишних токенов · сразу открывает чистый тред с последним итогом и ссылкой @thread.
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
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Просит агента сжать сессию в 10-строчный бриф (цель, файлы, баги, следующий шаг) для чистого переноса.
                </p>
              </div>
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
