import { useTranslation } from "@bb/i18n/react";
import { useCallback, useState } from "react";
import type {
  WorkspaceOpenTarget,
  WorkspaceOpenTargetId,
} from "@bb/host-daemon-contract";
import {
  SplitButton,
  type SplitButtonAction,
  type SplitButtonMenuAction,
} from "@/components/ui/split-button.js";
import { WorkspaceOpenTargetIcon } from "@/components/workspace-open-target/WorkspaceOpenTargetIcon";
import { useAppCommandShortcut } from "@/components/commands/AppCommandProvider";
import { AppCommandShortcutHint } from "@/components/commands/AppCommandShortcutHint";
import { CHROME_SUBTLE_ICON_BUTTON_FOREGROUND_CLASS } from "@bb/shared-ui/chrome-style-tokens";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { cn } from "@bb/shared-ui/lib/utils";

interface ThreadWorkspaceOpenButtonProps {
  onOpenPreferredTarget: () => Promise<void>;
  onOpenTarget: (targetId: WorkspaceOpenTargetId) => Promise<void>;
  preferredTarget: WorkspaceOpenTarget | null;
  targets: WorkspaceOpenTarget[];
}

async function runWorkspaceOpen(
  targetId: WorkspaceOpenTargetId,
  action: () => Promise<void>,
  setPendingTargetId: (targetId: WorkspaceOpenTargetId | null) => void,
): Promise<void> {
  setPendingTargetId(targetId);
  try {
    await action();
  } finally {
    setPendingTargetId(null);
  }
}

export function ThreadWorkspaceOpenButton({
  onOpenPreferredTarget,
  onOpenTarget,
  preferredTarget,
  targets,
}: ThreadWorkspaceOpenButtonProps) {
  const { t } = useTranslation();
  const [pendingTargetId, setPendingTargetId] =
    useState<WorkspaceOpenTargetId | null>(null);
  const shortcut = useAppCommandShortcut("workspace.openPreferred");
  const isPending = pendingTargetId !== null;

  const openTarget = useCallback(
    async (target: WorkspaceOpenTarget, action: () => Promise<void>) => {
      if (pendingTargetId !== null) {
        return;
      }

      await runWorkspaceOpen(target.id, action, setPendingTargetId);
    },
    [pendingTargetId],
  );

  if (!preferredTarget) {
    return null;
  }

  const openWorkspaceLabel = t(
    "threadDetail.view.openWorkspaceIn",
    "Open workspace in {target}",
    { target: preferredTarget.label },
  );
  const primaryAction: SplitButtonAction = {
    ariaKeyshortcuts: shortcut?.ariaKeyshortcuts,
    label: shortcut
      ? t("threadDetail.panelToggleWithShortcut", "{label} ({shortcut})", {
          label: openWorkspaceLabel,
          shortcut: shortcut.label,
        })
      : openWorkspaceLabel,
    onSelect: () => {
      void openTarget(preferredTarget, onOpenPreferredTarget);
    },
    content: (
      <ActivityMotion
        motion="shine"
        active={isPending}
        className="inline-flex shrink-0"
      >
        <WorkspaceOpenTargetIcon target={preferredTarget} className="size-4" />
      </ActivityMotion>
    ),
  };
  const secondaryActions: SplitButtonMenuAction[] = targets.map((target) => ({
    id: target.id,
    label: target.label,
    onSelect: () => {
      void openTarget(target, () => onOpenTarget(target.id));
    },
    content: (
      <>
        <WorkspaceOpenTargetIcon target={target} className="size-5" />
        <span className="min-w-0 flex-1">{target.label}</span>
      </>
    ),
  }));

  return (
    <span className="inline-flex items-center gap-1.5">
      <AppCommandShortcutHint shortcut={shortcut} />
      <SplitButton
        disabled={isPending}
        className={cn(
          "border-border/70 bg-transparent px-1 shadow-none",
          CHROME_SUBTLE_ICON_BUTTON_FOREGROUND_CLASS,
        )}
        primaryAction={primaryAction}
        primaryTooltip={t("thread.workspace.openIn", "Open in {target}", {
          target: preferredTarget.label,
        })}
        secondaryActions={secondaryActions}
        triggerLabel={t(
          "thread.workspace.chooseAnotherApp",
          "Choose another app to open workspace",
        )}
        triggerTooltip={t(
          "thread.workspace.chooseAnotherAppTooltip",
          "Choose another app",
        )}
        mobileTitle={t("thread.workspace.openWorkspace", "Open Workspace")}
      />
    </span>
  );
}
