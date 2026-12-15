import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { transcribeVoiceInput } from "@/lib/api";
import { getMutationErrorMessage } from "@/lib/mutation-errors";
import { sdk } from "@/lib/sdk";
import { getThreadDisplayTitle } from "@/lib/thread-title";

export type SwarmDeliveryMode = "steer-if-active" | "queue-if-active";

export interface BentoSwarmConductorPopoverProps {
  scopeThreads: ThreadListEntry[];
  excludeThreadId?: string | null;
  initialDraft?: string;
  onRouteToOrchestrator: (text: string) => void;
}

interface DispatchErrorItem {
  threadId: string;
  title: string;
  reason: string;
}

interface DispatchSummary {
  sent: number;
  queued: number;
  errors: DispatchErrorItem[];
}

export function appendVoiceTranscript(current: string, transcript: string): string {
  const trimmed = transcript.trim();
  if (!trimmed) return current;
  if (!current) return trimmed;
  return /\s$/.test(current) ? `${current}${trimmed}` : `${current} ${trimmed}`;
}

export function resolveVoiceButtonAriaLabel(
  isRecording: boolean,
  isProcessing: boolean,
): string {
  if (isProcessing) return "Расшифровка…";
  if (isRecording) return "Остановить запись";
  return "Голосовой ввод";
}

function isThreadActive(thread: ThreadListEntry): boolean {
  return thread.status === "active" || thread.status === "starting";
}

function sortCandidateThreads(threads: ThreadListEntry[]): ThreadListEntry[] {
  return [...threads].sort((a, b) => {
    const aActive = isThreadActive(a);
    const bActive = isThreadActive(b);
    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }
    return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
  });
}

export function BentoSwarmConductorPopover({
  scopeThreads,
  excludeThreadId,
  initialDraft,
  onRouteToOrchestrator,
}: BentoSwarmConductorPopoverProps) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mode, setMode] = useState<SwarmDeliveryMode>("steer-if-active");
  const [command, setCommand] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [summary, setSummary] = useState<DispatchSummary | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const candidateThreads = useMemo(() => {
    const filtered = scopeThreads.filter(
      (thread) => thread.id !== excludeThreadId,
    );
    return sortCandidateThreads(filtered);
  }, [excludeThreadId, scopeThreads]);

  const activeThreadIds = useMemo(
    () =>
      candidateThreads
        .filter((thread) => isThreadActive(thread))
        .map((thread) => thread.id),
    [candidateThreads],
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (nextOpen) {
        setSummary(null);
        setVoiceError(null);
        setSelectedIds((prev) => {
          const validPrev = prev.filter((id) =>
            candidateThreads.some((thread) => thread.id === id),
          );
          if (validPrev.length > 0) return validPrev;
          return activeThreadIds;
        });
        setMode(activeThreadIds.length > 0 ? "steer-if-active" : "queue-if-active");
        setCommand((prev) => {
          if (prev.trim().length > 0) return prev;
          return initialDraft?.trim() ? initialDraft : prev;
        });
      }
    },
    [activeThreadIds, candidateThreads, initialDraft],
  );

  const voice = useVoiceInput({
    recordingKey: null,
    onTranscribe: async ({ file, signal }) => {
      if (!mountedRef.current) {
        throw new DOMException("Cancelled", "AbortError");
      }
      const result = await transcribeVoiceInput(file, undefined, signal);
      if (!mountedRef.current) {
        throw new DOMException("Cancelled", "AbortError");
      }
      return result.text;
    },
    onTranscript: (transcript) => {
      if (!mountedRef.current) return;
      setVoiceError(null);
      setCommand((prev) => appendVoiceTranscript(prev, transcript));
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    },
  });

  const handleVoiceToggle = useCallback(() => {
    if (voice.isProcessing) return;
    if (voice.isRecording) {
      voice.stop("insert");
      return;
    }
    if (!voice.isSupported) {
      setVoiceError(
        voice.unsupportedReason === "insecure-origin"
          ? "Голосовой ввод требует HTTPS"
          : "Голосовой ввод недоступен в этом браузере",
      );
      return;
    }
    setVoiceError(null);
    void voice.start();
  }, [voice]);

  const toggleThreadSelection = useCallback((threadId: string) => {
    setSelectedIds((prev) =>
      prev.includes(threadId)
        ? prev.filter((id) => id !== threadId)
        : [...prev, threadId],
    );
  }, []);

  const handleSend = useCallback(async () => {
    const trimmed = command.trim();
    if (!trimmed || selectedIds.length === 0 || isSending) return;

    setIsSending(true);
    setSummary(null);

    const targets = selectedIds
      .map((id) => candidateThreads.find((thread) => thread.id === id))
      .filter((thread): thread is ThreadListEntry => Boolean(thread));

    const results = await Promise.allSettled(
      targets.map((thread) =>
        sdk.threads.send({
          threadId: thread.id,
          input: [{ type: "text", text: trimmed, mentions: [] }],
          mode,
        }),
      ),
    );

    if (!mountedRef.current) return;

    let sent = 0;
    let queued = 0;
    const errors: DispatchErrorItem[] = [];

    results.forEach((result, index) => {
      const target = targets[index]!;
      if (result.status === "fulfilled") {
        if (result.value.delivery === "queued") {
          queued += 1;
        } else {
          sent += 1;
        }
      } else {
        errors.push({
          threadId: target.id,
          title: getThreadDisplayTitle(target),
          reason: getMutationErrorMessage({
            error: result.reason,
            fallbackMessage: "Не удалось отправить сообщение",
          }),
        });
      }
    });

    setSummary({ sent, queued, errors });
    setIsSending(false);
  }, [candidateThreads, command, isSending, mode, selectedIds]);

  const handleRouteToOrchestrator = useCallback(() => {
    const trimmed = command.trim();
    if (!trimmed || selectedIds.length === 0 || isSending) return;

    const mentionsLine = selectedIds
      .map((id) => `@thread:${id}`)
      .join(", ");
    onRouteToOrchestrator(`Адресаты: ${mentionsLine}\n\n${trimmed}`);
    setOpen(false);
  }, [command, isSending, onRouteToOrchestrator, selectedIds]);

  const activeBadgeCount = activeThreadIds.length;
  const effectiveVoiceError = voiceError ?? voice.microphoneWarning;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="bento-orchestrator-swarm-trigger"
          aria-label="Пульт Дирижёра"
          title="Пульт Дирижёра — рассылка и подруливание воркеров"
          className={cn(
            "bb-bento-pressable inline-flex h-5 shrink-0 cursor-pointer items-center gap-1 rounded px-1.5 text-[10.5px] font-medium transition-colors",
            open
              ? "bg-primary/15 text-primary"
              : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
          )}
        >
          <Icon name="Megaphone02" className="size-3" aria-hidden="true" />
          {activeBadgeCount > 0 ? (
            <span
              data-testid="bento-orchestrator-swarm-badge"
              className="inline-flex min-w-[14px] items-center justify-center rounded-full bg-primary/18 px-1 text-[9.5px] font-semibold leading-tight text-primary"
            >
              {activeBadgeCount}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        mobileTitle="Пульт Дирижёра"
        className="bb-bento-popover w-80 p-3"
      >
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="bb-bento-kicker">Пульт Дирижёра</span>
            <span className="text-[10.5px] text-muted-foreground">
              Выбрано: {selectedIds.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              data-testid="bento-swarm-select-active"
              onClick={() => setSelectedIds(activeThreadIds)}
              className="bb-bento-pressable h-5 cursor-pointer rounded border border-border/70 bg-background/50 px-1.5 text-[10.5px] font-medium text-foreground/90 hover:bg-state-hover"
            >
              Активные ({activeThreadIds.length})
            </button>
            <button
              type="button"
              data-testid="bento-swarm-select-all"
              onClick={() =>
                setSelectedIds(candidateThreads.map((thread) => thread.id))
              }
              className="bb-bento-pressable h-5 cursor-pointer rounded border border-border/70 bg-background/50 px-1.5 text-[10.5px] font-medium text-foreground/90 hover:bg-state-hover"
            >
              Все ({candidateThreads.length})
            </button>
            <button
              type="button"
              data-testid="bento-swarm-select-none"
              onClick={() => setSelectedIds([])}
              className="bb-bento-pressable h-5 cursor-pointer rounded border border-border/70 bg-background/50 px-1.5 text-[10.5px] font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
            >
              Сбросить
            </button>
          </div>

          {candidateThreads.length === 0 ? (
            <p
              data-testid="bento-swarm-empty"
              className="rounded-md border border-dashed border-border/65 px-2.5 py-2 text-[11px] text-muted-foreground"
            >
              Нет доступных воркеров в текущем контуре
            </p>
          ) : (
            <ul className="bb-bento-row-list max-h-36 space-y-0.5 overflow-y-auto pr-0.5">
              {candidateThreads.map((thread) => {
                const checked = selectedIds.includes(thread.id);
                const active = isThreadActive(thread);
                const title = getThreadDisplayTitle(thread);
                return (
                  <li key={thread.id}>
                    <label
                      className={cn(
                        "bb-bento-row flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs transition-colors",
                        checked && "bg-primary/10 text-foreground",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleThreadSelection(thread.id)}
                        data-testid={`bento-swarm-thread-${thread.id}`}
                        className="size-3.5 shrink-0 accent-primary"
                      />
                      <span
                        title={active ? "Активен" : "Ждёт"}
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          active ? "bg-success" : "bg-muted-foreground/45",
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium">
                        {title}
                      </span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {active ? "активен" : "ждёт"}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          <div
            role="group"
            aria-label="Режим доставки"
            className="grid grid-cols-2 gap-1 rounded-md border border-border/70 bg-background/45 p-0.5"
          >
            <button
              type="button"
              data-testid="bento-swarm-mode-steer"
              aria-pressed={mode === "steer-if-active"}
              onClick={() => setMode("steer-if-active")}
              className={cn(
                "bb-bento-pressable h-6 cursor-pointer rounded px-2 text-[11px] font-medium transition-colors",
                mode === "steer-if-active"
                  ? "bg-primary/18 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Подрулить на лету
            </button>
            <button
              type="button"
              data-testid="bento-swarm-mode-queue"
              aria-pressed={mode === "queue-if-active"}
              onClick={() => setMode("queue-if-active")}
              className={cn(
                "bb-bento-pressable h-6 cursor-pointer rounded px-2 text-[11px] font-medium transition-colors",
                mode === "queue-if-active"
                  ? "bg-primary/18 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              В очередь
            </button>
          </div>

          <div className="relative flex items-end gap-1 rounded-lg border border-border/80 bg-background/60 p-1 focus-within:border-primary/50">
            <textarea
              ref={textareaRef}
              rows={2}
              value={command}
              onChange={(event) => setCommand(event.target.value)}
              disabled={isSending}
              data-testid="bento-swarm-input"
              aria-label="Команда для выбранных тредов"
              placeholder="Инструкция для выбранных воркеров..."
              className="max-h-24 min-h-[40px] flex-1 resize-none bg-transparent px-1.5 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              data-testid="bento-swarm-voice"
              aria-label={resolveVoiceButtonAriaLabel(
                voice.isRecording,
                voice.isProcessing,
              )}
              title={resolveVoiceButtonAriaLabel(
                voice.isRecording,
                voice.isProcessing,
              )}
              disabled={isSending || voice.isProcessing}
              onClick={handleVoiceToggle}
              className={cn(
                "bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                voice.isRecording
                  ? "bg-destructive/15 text-destructive-text"
                  : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
              )}
            >
              <Icon
                name={voice.isProcessing ? "Spinner" : "Mic"}
                className={cn(
                  "size-3.5",
                  voice.isProcessing && "animate-spin",
                )}
                aria-hidden="true"
              />
            </button>
          </div>

          {effectiveVoiceError ? (
            <p
              role="alert"
              data-testid="bento-swarm-voice-error"
              className="truncate text-[11px] text-destructive-text"
            >
              {effectiveVoiceError}
            </p>
          ) : null}

          {summary ? (
            <div
              data-testid="bento-swarm-summary"
              className="space-y-1 rounded-md border border-border/70 bg-background/50 px-2 py-1.5 text-[11px]"
            >
              <p className="font-medium text-foreground">
                Отправлено: {summary.sent} · В очереди: {summary.queued} · Ошибок:{" "}
                {summary.errors.length}
              </p>
              {summary.errors.length > 0 ? (
                <ul className="space-y-0.5 text-[10.5px] text-destructive-text">
                  {summary.errors.map((err) => (
                    <li key={err.threadId} className="truncate">
                      {err.title}: {err.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="bento-swarm-send"
              disabled={
                isSending ||
                selectedIds.length === 0 ||
                command.trim().length === 0
              }
              onClick={() => void handleSend()}
              className="bb-bento-pressable inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-2.5 text-[11.5px] font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSending ? (
                <Icon
                  name="Spinner"
                  className="size-3 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>Отправить в {selectedIds.length}</span>
            </button>
            <button
              type="button"
              data-testid="bento-swarm-route-orchestrator"
              disabled={
                isSending ||
                selectedIds.length === 0 ||
                command.trim().length === 0
              }
              onClick={handleRouteToOrchestrator}
              className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border/80 bg-surface-raised/85 px-2.5 text-[11px] font-medium text-foreground hover:bg-state-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              Через Оркестратора
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
