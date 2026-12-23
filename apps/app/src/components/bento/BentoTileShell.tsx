import {
  Component,
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ErrorInfo,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Icon } from "@bb/shared-ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { PluginItemIcon } from "@/components/plugin/PluginIcon";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import type { BentoWidgetSize } from "@/lib/bento/types";

interface BentoTileErrorBoundaryProps {
  tileId: string;
  widgetTitle: string;
  rows?: number;
  onFixWithAgent?: (error: Error, widgetTitle: string) => void;
  children: ReactNode;
}

interface BentoTileErrorBoundaryState {
  error: Error | null;
}

function DefaultTileErrorFallback({
  error,
  widgetTitle,
  rows = 4,
  onRetry,
  onFixWithAgent,
}: {
  error: Error;
  widgetTitle: string;
  rows?: number;
  onRetry: () => void;
  onFixWithAgent?: (error: Error, widgetTitle: string) => void;
}) {
  const openNewThread = useOpenNewThread();

  const handleFixWithAgent = useCallback(() => {
    if (onFixWithAgent) {
      onFixWithAgent(error, widgetTitle);
      return;
    }
    const prompt = [
      `Исправь ошибку в Bento-виджете "${widgetTitle}":`,
      error.message,
      error.stack ? `\n${error.stack.split("\n").slice(0, 6).join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(prompt).then(
        () => {
          toast.success("Стек ошибки скопирован для агента");
        },
        () => {
          toast.info("Открыт новый тред для диагностики");
        },
      );
    }
    openNewThread({ focusPrompt: true });
  }, [error, onFixWithAgent, openNewThread, widgetTitle]);

  if (rows <= 2) {
    return (
      <div
        role="alert"
        data-compact-error="true"
        className="flex min-h-0 flex-1 items-center justify-between gap-2 rounded-lg border border-destructive/25 bg-surface-destructive px-2.5 py-2 text-xs"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Icon
            name="AlertTriangle"
            className="size-3.5 shrink-0 text-destructive-text"
            aria-hidden="true"
          />
          <p className="bb-bento-mono min-w-0 truncate text-[11px] text-foreground">
            {error.message || `Ошибка виджета «${widgetTitle}»`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleFixWithAgent}
            className="bb-bento-pressable inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-md bg-primary px-2 text-[11px] font-medium text-primary-foreground hover:opacity-90"
          >
            <Icon name="Bot" className="size-3" aria-hidden="true" />
            <span>Починить</span>
          </button>
          <button
            type="button"
            onClick={onRetry}
            aria-label="Повторить"
            className="bb-bento-pressable inline-flex size-6.5 cursor-pointer items-center justify-center rounded-md border border-border bg-background/60 text-foreground hover:bg-state-hover"
          >
            <Icon name="RotateCcw" className="size-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="flex min-h-0 flex-1 flex-col justify-between gap-2 rounded-lg border border-destructive/25 bg-surface-destructive p-3 text-xs"
    >
      <div className="flex items-start gap-2">
        <Icon
          name="AlertTriangle"
          className="mt-0.5 size-4 shrink-0 text-destructive-text"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="font-medium text-foreground">
            Виджет «{widgetTitle}» не смог отрисоваться
          </p>
          <p className="bb-bento-mono truncate text-[11px] text-muted-foreground">
            {error.message || "Неизвестная ошибка"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleFixWithAgent}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-2.5 text-[11px] font-medium text-primary-foreground hover:opacity-90"
        >
          <Icon name="Bot" className="size-3.5" aria-hidden="true" />
          <span>Починить агентом</span>
        </button>
        <button
          type="button"
          onClick={onRetry}
          className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/60 px-2 text-[11px] font-medium text-foreground hover:bg-state-hover"
        >
          <Icon name="RotateCcw" className="size-3" aria-hidden="true" />
          <span>Повторить</span>
        </button>
      </div>
    </div>
  );
}

export class BentoTileErrorBoundary extends Component<
  BentoTileErrorBoundaryProps,
  BentoTileErrorBoundaryState
> {
  override state: BentoTileErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BentoTileErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      `[bento] widget "${this.props.widgetTitle}" (${this.props.tileId}) crashed`,
      error,
      info.componentStack,
    );
  }

  override componentDidUpdate(prevProps: BentoTileErrorBoundaryProps): void {
    if (prevProps.tileId !== this.props.tileId && this.state.error !== null) {
      this.setState({ error: null });
    }
  }

  private readonly handleRetry = () => {
    this.setState({ error: null });
  };

  override render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <DefaultTileErrorFallback
          error={this.state.error}
          widgetTitle={this.props.widgetTitle}
          rows={this.props.rows}
          onRetry={this.handleRetry}
          onFixWithAgent={this.props.onFixWithAgent}
        />
      );
    }
    return this.props.children;
  }
}

export interface BentoTileShellProps {
  tileId: string;
  widgetId: string;
  pluginId?: string;
  title: string;
  icon: string;
  x?: number;
  y?: number;
  w: number;
  h: number;
  displayW?: number;
  displayH?: number;
  isEditMode: boolean;
  isDragging?: boolean;
  isResizing?: boolean;
  frameless?: boolean;
  dragTransform?: { x: number; y: number } | null;
  headerMeta?: ReactNode;
  onExpand?: () => void;
  expandLabel?: string;
  availableSizes?: readonly BentoWidgetSize[];
  onSelectSize?: (w: number, h: number) => void;
  onDragHandlePointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
  onDragHandleKeyDown?: (event: ReactKeyboardEvent<HTMLElement>) => void;
  onResizeHandlePointerDown?: (
    event: ReactPointerEvent<HTMLButtonElement>,
  ) => void;
  onRemove?: () => void;
  onFixWithAgent?: (error: Error, widgetTitle: string) => void;
  children: ReactNode;
}

export function BentoTileShell({
  tileId,
  widgetId,
  pluginId,
  title,
  icon,
  x,
  y,
  w,
  h,
  displayW,
  displayH,
  isEditMode,
  isDragging = false,
  isResizing = false,
  frameless = false,
  dragTransform = null,
  headerMeta,
  onExpand,
  expandLabel,
  availableSizes,
  onSelectSize,
  onDragHandlePointerDown,
  onDragHandleKeyDown,
  onResizeHandlePointerDown,
  onRemove,
  onFixWithAgent,
  children,
}: BentoTileShellProps) {
  const [errorResetKey, setErrorResetKey] = useState(0);
  const [sizePopoverOpen, setSizePopoverOpen] = useState(false);
  const sizeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const skipFocusRestoreRef = useRef(false);

  if (!isEditMode && sizePopoverOpen) {
    setSizePopoverOpen(false);
  }

  const effectiveW = displayW ?? w;
  const effectiveH = displayH ?? h;

  const tileStyle = useMemo<CSSProperties>(
    () => ({
      gridColumn:
        x !== undefined ? `${x} / span ${effectiveW}` : `span ${effectiveW} / span ${effectiveW}`,
      gridRow:
        y !== undefined ? `${y} / span ${effectiveH}` : `span ${effectiveH} / span ${effectiveH}`,
      ...(dragTransform
        ? {
            transform: `translate3d(${dragTransform.x}px, ${dragTransform.y}px, 0)`,
          }
        : {}),
    }),
    [dragTransform, effectiveH, effectiveW, x, y],
  );

  const canChangeSize = Boolean(
    onSelectSize && availableSizes && availableSizes.length > 1,
  );

  return (
    <section
      style={tileStyle}
      data-bento-tile=""
      data-tile-id={tileId}
      data-widget-id={widgetId}
      data-col={x}
      data-row={y}
      data-cols={effectiveW}
      data-rows={effectiveH}
      data-dragging={isDragging ? "true" : undefined}
      data-resizing={isResizing ? "true" : undefined}
      data-edit-mode={isEditMode ? "true" : undefined}
      data-frameless={frameless ? "true" : undefined}
      aria-label={title}
      className="bb-bento-tile"
    >
      {!frameless || isEditMode ? (
        <header
          data-testid={isEditMode ? `bento-drag-handle-${widgetId}` : undefined}
          aria-label={isEditMode ? `Переместить ${title}` : undefined}
          onPointerDown={isEditMode ? onDragHandlePointerDown : undefined}
          onKeyDown={isEditMode ? onDragHandleKeyDown : undefined}
          className={cn(
            "bb-bento-tile-header",
            isEditMode && "touch-none cursor-grab active:cursor-grabbing",
            frameless && isEditMode && "bb-bento-tile-header-floating",
          )}
        >
        <div className="flex min-w-0 items-center gap-2">
          {pluginId ? (
            <PluginItemIcon
              pluginId={pluginId}
              icon={icon}
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          ) : (
            <Icon
              name={icon}
              className="size-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <span className="bb-bento-kicker truncate">{title}</span>
          {headerMeta}
        </div>
        <div
          className="flex shrink-0 items-center gap-1"
          onPointerDown={isEditMode ? (event) => event.stopPropagation() : undefined}
        >
          {isEditMode ? (
            <>
              {canChangeSize && availableSizes && onSelectSize ? (
                <Popover
                  open={sizePopoverOpen}
                  onOpenChange={(open) => {
                    if (open) {
                      skipFocusRestoreRef.current = false;
                    }
                    setSizePopoverOpen(open);
                  }}
                >
                  <PopoverTrigger asChild>
                    <button
                      ref={sizeTriggerRef}
                      type="button"
                      data-testid={`bento-size-trigger-${widgetId}`}
                      aria-label={`Изменить размер ${title} (${effectiveW} на ${effectiveH})`}
                      className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border bg-background/50 px-1.5 text-[11px] font-medium tabular-nums text-muted-foreground hover:bg-state-hover hover:text-foreground"
                    >
                      <span>
                        {effectiveW}×{effectiveH}
                      </span>
                      <Icon
                        name="ChevronDown"
                        className="size-2.5 opacity-70"
                        aria-hidden="true"
                      />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent
                    align="end"
                    sideOffset={6}
                    mobileTitle={`Размер · ${title}`}
                    className="bb-bento-popover w-44 p-1.5"
                    onCloseAutoFocus={(event) => {
                      if (skipFocusRestoreRef.current) {
                        event.preventDefault();
                        skipFocusRestoreRef.current = false;
                      }
                    }}
                  >
                    <div className="mb-1 px-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Размер плитки
                    </div>
                    <ul className="space-y-0.5">
                      {availableSizes.map(([sizeW, sizeH]) => {
                        const isCurrent = sizeW === w && sizeH === h;
                        return (
                          <li key={`${sizeW}x${sizeH}`}>
                            <button
                              type="button"
                              aria-pressed={isCurrent}
                              data-testid={`bento-size-option-${widgetId}-${sizeW}x${sizeH}`}
                              onClick={() => {
                                skipFocusRestoreRef.current = true;
                                onSelectSize(sizeW, sizeH);
                                setSizePopoverOpen(false);
                                sizeTriggerRef.current?.blur();
                              }}
                              className={cn(
                                "bb-bento-pressable flex h-7 w-full cursor-pointer items-center justify-between rounded-md px-2 text-xs font-medium tabular-nums transition-colors",
                                isCurrent
                                  ? "bg-primary/15 text-primary"
                                  : "text-foreground hover:bg-state-hover",
                              )}
                            >
                              <span>
                                {sizeW}×{sizeH}
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="text-[11px] font-normal text-muted-foreground">
                                  {sizeW} кол. · {sizeH} стр.
                                </span>
                                {isCurrent ? (
                                  <Icon
                                    name="Check"
                                    className="size-3.5 text-primary"
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </PopoverContent>
                </Popover>
              ) : null}
              {onRemove ? (
                <button
                  type="button"
                  onClick={onRemove}
                  aria-label={`Скрыть ${title}`}
                  className="bb-bento-pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-surface-destructive hover:text-destructive-text"
                >
                  <Icon name="X" className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </>
          ) : onExpand ? (
            <button
              type="button"
              onClick={onExpand}
              aria-label={expandLabel ?? `Открыть ${title}`}
              className="bb-bento-expand-btn bb-bento-pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-state-hover hover:text-foreground"
            >
              <Icon
                name="ArrowUpRight"
                className="bb-bento-expand-icon size-3.5"
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>
      </header>
      ) : null}

      <div
        className={cn(
          "bb-bento-tile-body",
          frameless && "bb-bento-tile-body-frameless",
        )}
      >
        <BentoTileErrorBoundary
          key={errorResetKey}
          tileId={tileId}
          widgetTitle={title}
          rows={effectiveH}
          onFixWithAgent={(error, name) => {
            if (onFixWithAgent) {
              onFixWithAgent(error, name);
            } else {
              setErrorResetKey((k) => k + 1);
            }
          }}
        >
          {children}
        </BentoTileErrorBoundary>
      </div>

      {isEditMode && onResizeHandlePointerDown ? (
        <button
          type="button"
          data-testid={`bento-resize-handle-${widgetId}`}
          aria-label={`Растянуть размер ${title}`}
          onPointerDown={onResizeHandlePointerDown}
          className="bb-bento-resize-handle"
        >
          <svg
            width="10"
            height="10"
            viewBox="0 0 10 10"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M9 3.5V9H3.5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M9 6.5L6.5 9"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </svg>
        </button>
      ) : null}
    </section>
  );
}
