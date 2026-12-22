import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import type { BbDesktopPipState } from "@bb/desktop-contract";
import { cn } from "@bb/shared-ui/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@bb/shared-ui/tooltip";
import { getBbDesktopInfo } from "@/lib/bb-desktop";
import {
  isDesktopPipSupported,
  openDesktopPipWindow,
  resolvePipOpenPathFromLocation,
} from "@/lib/pip-surface";

interface PipLaunchButtonProps {
  className?: string;
}

function PipIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="1.75" y="2.5" width="12.5" height="11" rx="2.2" />
      <rect
        x="7.5"
        y="7.75"
        width="5"
        height="4"
        rx="1"
        fill="currentColor"
        fillOpacity="0.24"
      />
    </svg>
  );
}

export function PipLaunchButton({ className }: PipLaunchButtonProps) {
  const location = useLocation();
  const [supported] = useState(isDesktopPipSupported);
  const [pipOpen, setPipOpen] = useState(false);

  useEffect(() => {
    const desktop = getBbDesktopInfo();
    if (!desktop?.onPipStateChange) return;
    return desktop.onPipStateChange((state: BbDesktopPipState) => {
      setPipOpen(state.open);
    });
  }, []);

  if (!supported) {
    return null;
  }

  const isMac = getBbDesktopInfo()?.platform === "macos";
  const shortcutLabel = isMac ? "⌘⇧G" : "Ctrl+Shift+G";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          data-testid="desktop-pip-launch-button"
          onClick={() => {
            const path = resolvePipOpenPathFromLocation(location.pathname);
            void openDesktopPipWindow(path ? { path } : undefined);
          }}
          aria-label="Мини-окно поверх всех окон"
          className={cn(
            "inline-flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors",
            pipOpen
              ? "bg-primary/15 text-primary hover:bg-primary/20"
              : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
            className,
          )}
        >
          <PipIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <span>Мини-окно поверх всех окон</span>
        <span className="ml-1.5 text-muted-foreground">{shortcutLabel}</span>
      </TooltipContent>
    </Tooltip>
  );
}
