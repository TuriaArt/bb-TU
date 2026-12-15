import { useState } from "react";
import { useAtom } from "jotai";
import { toast } from "sonner";
import {
  BENTO_ATTENTION_MODES,
  getBentoAttentionModeSpec,
  type BentoAttentionModeId,
} from "@bb/domain/bento";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { bentoAttentionModeAtom } from "@/lib/bento/attention-modes";

export function BentoAttentionModePicker({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [activeMode, setActiveMode] = useAtom(bentoAttentionModeAtom);
  const activeSpec = getBentoAttentionModeSpec(activeMode);
  const isNonDefault = activeMode !== "default";

  const handleSelectMode = (mode: BentoAttentionModeId) => {
    setActiveMode(mode);
    setOpen(false);
    const spec = getBentoAttentionModeSpec(mode);
    toast.success(`Режим внимания: ${spec.label}`);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="bento-attention-mode-trigger"
          aria-label={`Режим внимания: ${activeSpec.label}`}
          title={`Режим внимания: ${activeSpec.label} (⌥⇧${activeSpec.shortcutDigit})`}
          className={cn(
            "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium",
            isNonDefault
              ? "border-primary/35 bg-primary/15 text-primary hover:bg-primary/20"
              : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
            className,
          )}
        >
          <Icon
            name={activeSpec.icon}
            className="size-3.5 shrink-0"
            aria-hidden="true"
          />
          {isNonDefault ? (
            <span className="hidden sm:inline">{activeSpec.shortLabel}</span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        mobileTitle="Режим внимания"
        className="w-80 p-2"
      >
        <div className="mb-1.5 flex items-center justify-between px-2 py-1">
          <span className="text-xs font-semibold text-foreground">
            Режим внимания
          </span>
          <span className="text-[11px] tabular-nums text-muted-foreground">
            ⌥⇧0–4
          </span>
        </div>
        <ul className="space-y-0.5" role="listbox" aria-label="Режимы внимания">
          {BENTO_ATTENTION_MODES.map((spec) => {
            const selected = spec.id === activeMode;
            return (
              <li key={spec.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-testid={`bento-attention-mode-${spec.id}`}
                  onClick={() => handleSelectMode(spec.id)}
                  className={cn(
                    "bb-bento-row w-full cursor-pointer items-start justify-between gap-2 rounded-md px-2 py-1.5 text-left",
                    selected
                      ? "bg-primary/12 text-foreground"
                      : "hover:bg-state-hover",
                  )}
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <Icon
                      name={spec.icon}
                      className={cn(
                        "mt-0.5 size-3.5 shrink-0",
                        selected ? "text-primary" : "text-muted-foreground",
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-foreground">
                          {spec.label}
                        </span>
                        {selected ? (
                          <Icon
                            name="Check"
                            className="size-3 text-primary"
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>
                      <p className="text-[11px] leading-snug text-muted-foreground">
                        {spec.description}
                      </p>
                    </div>
                  </div>
                  <kbd className="mt-0.5 shrink-0 rounded border border-border/70 bg-surface-raised px-1 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                    ⌥⇧{spec.shortcutDigit}
                  </kbd>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 border-t border-border/50 px-2 pt-2 text-[11px] leading-snug text-muted-foreground">
          Ваша раскладка сохранена — выбор «Обычный» вернёт её без изменений.
        </p>
      </PopoverContent>
    </Popover>
  );
}
