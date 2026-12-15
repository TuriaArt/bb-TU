import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import type {
  ServerMoveStatus,
  ServerMoveStep,
  ServerMoveStepStatus,
} from "@bb/server-contract";
import { Button } from "@bb/shared-ui/button";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { type IconName } from "@bb/shared-ui/icon";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  serverMoveStepLabel,
  type ServerMoveOverlayContent,
} from "./server-move";

type VisibleServerMoveOverlayContent = Exclude<
  ServerMoveOverlayContent,
  { kind: "arrived" }
>;

function stepStatusPresentation(status: ServerMoveStepStatus): {
  icon: IconName;
  iconClassName: string;
  label: string;
} {
  switch (status) {
    case "pending":
      return {
        icon: "Circle",
        iconClassName: "text-subtle-foreground/60",
        label: t("machines.moveOverlay.stepStatus.pending", "Waiting"),
      };
    case "running":
      return {
        icon: "Spinner",
        iconClassName: "text-foreground",
        label: t("machines.moveOverlay.stepStatus.running", "In progress"),
      };
    case "done":
      return {
        icon: "CircleCheck",
        iconClassName: "text-foreground",
        label: t("machines.moveOverlay.stepStatus.done", "Done"),
      };
    case "failed":
      return {
        icon: "CircleX",
        iconClassName: "text-destructive-text",
        label: t("machines.moveOverlay.stepStatus.failed", "Failed"),
      };
    case "skipped":
      return {
        icon: "Circle",
        iconClassName: "text-subtle-foreground/40",
        label: t("machines.moveOverlay.stepStatus.skipped", "Skipped"),
      };
  }
}

export interface ServerMoveOverlayViewProps {
  content: VisibleServerMoveOverlayContent;
  cancelPending: boolean;
  cancelError: string | null;
  onCancel: () => void;
  onClose: () => void;
  presentation?: "overlay" | "inline";
}

export function ServerMoveOverlayView({
  content,
  cancelPending,
  cancelError,
  onCancel,
  onClose,
  presentation = "overlay",
}: ServerMoveOverlayViewProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { move } = content;
  const failed = content.kind === "ended" && move.state === "failed";
  const note = overlayNote(content);

  const card = (
    <div className="grid w-full max-w-md grid-cols-[minmax(0,1fr)] gap-4 rounded-lg border border-border bg-background p-6 shadow-lg">
      <div className="space-y-1.5">
        <h2
          id={titleId}
          className="text-base leading-tight font-semibold tracking-tight text-foreground"
        >
          {overlayTitle(content)}
        </h2>
        <p
          id={descriptionId}
          className={cn(
            "text-sm break-words",
            failed ? "text-destructive-text" : "text-muted-foreground",
          )}
        >
          {overlayDescription(content)}
        </p>
        {note === null ? null : (
          <p className="text-sm text-muted-foreground">{note}</p>
        )}
      </div>
      {move.steps.length === 0 ? null : (
        <ServerMoveStepList
          steps={move.steps}
          targetHostName={move.targetHostName}
        />
      )}
      {cancelError === null ? null : (
        <p role="alert" className="text-sm text-destructive-text">
          {cancelError}
        </p>
      )}
      <ServerMoveOverlayActions
        content={content}
        cancelPending={cancelPending}
        onCancel={onCancel}
        onClose={onClose}
      />
    </div>
  );

  if (presentation === "inline") {
    return (
      <div role="group" aria-labelledby={titleId} className="w-full max-w-md">
        {card}
      </div>
    );
  }

  return (
    <ServerMoveOverlayLayer titleId={titleId} descriptionId={descriptionId}>
      {card}
    </ServerMoveOverlayLayer>
  );
}

function ServerMoveOverlayLayer({
  titleId,
  descriptionId,
  children,
}: {
  titleId: string;
  descriptionId: string;
  children: ReactNode;
}) {
  const layerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    layerRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={layerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      data-server-move-overlay
      className="fixed inset-0 z-60 flex items-center justify-center overflow-y-auto bg-surface-scrim p-4 outline-none"
    >
      {children}
    </div>
  );
}

function ServerMoveOverlayActions({
  content,
  cancelPending,
  onCancel,
  onClose,
}: {
  content: VisibleServerMoveOverlayContent;
  cancelPending: boolean;
  onCancel: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  if (content.kind === "progress") {
    if (!content.move.cancellable) return null;
    return (
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={cancelPending}
          onClick={onCancel}
        >
          {cancelPending
            ? t("machines.moveOverlay.cancelling", "Cancelling…")
            : t("machines.moveOverlay.cancelMove", "Cancel move")}
        </Button>
      </div>
    );
  }
  if (content.kind === "recovery") {
    return (
      <ServerMoveRecoveryActions
        targetHostName={content.move.targetHostName}
        cancelPending={cancelPending}
        onAbandon={onCancel}
      />
    );
  }
  if (content.kind === "redirecting") {
    return (
      <div className="flex justify-end">
        <Button asChild variant="outline">
          <a href={content.destination}>
            {t("machines.moveOverlay.openNewAddress", "Open the new address")}
          </a>
        </Button>
      </div>
    );
  }
  if (content.kind === "reconnecting" || content.kind === "waiting") {
    return null;
  }
  return (
    <div className="flex justify-end">
      <Button type="button" onClick={onClose}>
        {t("machines.moveOverlay.close", "Close")}
      </Button>
    </div>
  );
}

function ServerMoveRecoveryActions({
  targetHostName,
  cancelPending,
  onAbandon,
}: {
  targetHostName: string;
  cancelPending: boolean;
  onAbandon: () => void;
}) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={() => setConfirming(true)}
        >
          {t("machines.moveOverlay.abandonMoveEllipsis", "Abandon move…")}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-destructive-text">
        {t(
          "machines.moveOverlay.abandonWarning",
          "Abandon only if {name} isn't running the server. If it already took over, two servers will run with the same data.",
          { name: targetHostName },
        )}
      </p>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={cancelPending}
          onClick={() => setConfirming(false)}
        >
          {t("machines.moveOverlay.keepWaiting", "Keep waiting")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={cancelPending}
          onClick={onAbandon}
        >
          {cancelPending
            ? t("machines.moveOverlay.abandoning", "Abandoning…")
            : t("machines.moveOverlay.abandonMove", "Abandon move")}
        </Button>
      </div>
    </div>
  );
}

function isAbandonedSwitch(move: ServerMoveStatus): boolean {
  return move.state === "cancelled" && move.error?.step === "switch";
}

function overlayTitle(content: VisibleServerMoveOverlayContent): string {
  const name = content.move.targetHostName;
  switch (content.kind) {
    case "progress":
      return t(
        "machines.moveOverlay.title.progress",
        "Moving server to {name}",
        { name },
      );
    case "recovery":
      return t(
        "machines.moveOverlay.title.recovery",
        "Couldn't confirm the switch to {name}",
        { name },
      );
    case "waiting":
      return t(
        "machines.moveOverlay.title.waiting",
        "Starting the server on {name}…",
        { name },
      );
    case "redirecting":
      return t(
        "machines.moveOverlay.title.redirecting",
        "Server moved to {name}",
        { name },
      );
    case "reconnecting":
      return t(
        "machines.moveOverlay.title.reconnecting",
        "Reconnecting to {name}…",
        { name },
      );
    case "ended":
      if (isAbandonedSwitch(content.move)) {
        return t(
          "machines.moveOverlay.title.abandonedSwitch",
          "Server move abandoned",
        );
      }
      return content.move.state === "cancelled"
        ? t("machines.moveOverlay.title.cancelled", "Server move cancelled")
        : t(
            "machines.moveOverlay.title.failed",
            "Couldn't move the server to {name}",
            { name },
          );
    case "abandoned":
      return t(
        "machines.moveOverlay.title.abandoned",
        "Server move stopped",
      );
  }
}

function overlayDescription(content: VisibleServerMoveOverlayContent): string {
  const name = content.move.targetHostName;
  switch (content.kind) {
    case "progress":
      return content.move.state === "switching"
        ? t(
            "machines.moveOverlay.desc.switching",
            "Every machine and app is switching over to {name}. The move can't be cancelled now.",
            { name },
          )
        : t(
            "machines.moveOverlay.desc.copying",
            "bb is copying the server to {name}.",
            { name },
          );
    case "recovery":
      return t(
        "machines.moveOverlay.desc.recovery",
        "{name} didn't confirm that it took over, so this server stays up but read-only. bb keeps checking and finishes the move as soon as {name} answers.",
        { name },
      );
    case "waiting":
      return content.destinationState === "activating"
        ? t(
            "machines.moveOverlay.desc.waitingActivating",
            "{name} is switching over to the new server. This page opens it as soon as it's ready.",
            { name },
          )
        : t(
            "machines.moveOverlay.desc.waitingStarting",
            "The server on {name} is starting. This page opens {serverUrl} as soon as it answers.",
            { name, serverUrl: content.move.serverUrl },
          );
    case "redirecting":
      return t(
        "machines.moveOverlay.desc.redirecting",
        "Opening the server at {serverUrl}…",
        { serverUrl: content.move.serverUrl },
      );
    case "reconnecting":
      return t(
        "machines.moveOverlay.desc.reconnecting",
        "The server on {name} is starting. This page reconnects as soon as it answers.",
        { name },
      );
    case "ended":
      if (isAbandonedSwitch(content.move)) {
        return t(
          "machines.moveOverlay.desc.abandonedSwitch",
          "The server keeps running here. If {name} took over anyway, stop the server there.",
          { name },
        );
      }
      return content.move.state === "cancelled"
        ? t(
            "machines.moveOverlay.desc.cancelled",
            "The server keeps running where it was.",
          )
        : (content.move.error?.message ??
            t(
              "machines.moveOverlay.desc.failedDefault",
              "The move stopped before it finished.",
            ));
    case "abandoned":
      return t(
        "machines.moveOverlay.desc.abandoned",
        "The server restarted before the move to {name} finished, so nothing switched over.",
        { name },
      );
  }
}

function overlayNote(content: VisibleServerMoveOverlayContent): string | null {
  if (content.kind === "recovery") {
    const name = content.move.targetHostName;
    return t(
      "machines.moveOverlay.note.recovery",
      "If {name} isn't running the server, abandon the move to keep the server here. If this server stops, run bb server unlock on this computer.",
      { name },
    );
  }
  if (
    content.kind === "ended" &&
    content.move.state === "failed" &&
    content.move.error?.step !== "switch"
  ) {
    return t(
      "machines.moveOverlay.note.failed",
      "The server keeps running where it was.",
    );
  }
  return null;
}

export function ServerMoveStepList({
  steps,
  targetHostName,
}: {
  steps: readonly ServerMoveStep[];
  targetHostName: string;
}) {
  const { t } = useTranslation();
  return (
    <ol
      className="space-y-2"
      aria-label={t("machines.moveOverlay.stepsAriaLabel", "Move steps")}
    >
      {steps.map((step) => {
        const presentation = stepStatusPresentation(step.status);
        return (
          <li
            key={step.id}
            data-step={step.id}
            data-status={step.status}
            className="flex items-start gap-2.5"
          >
            <ActivityMotion
              motion="spin"
              active={step.status === "running"}
              icon={presentation.icon}
              className="mt-0.5"
              iconClassName={cn("size-4 shrink-0", presentation.iconClassName)}
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm",
                  step.status === "failed"
                    ? "text-destructive-text"
                    : step.status === "pending" || step.status === "skipped"
                      ? "text-muted-foreground"
                      : "text-foreground",
                )}
              >
                <span>{serverMoveStepLabel(step.id, targetHostName)}</span>
                <span className="sr-only">{`, ${presentation.label}`}</span>
              </p>
              {step.status === "skipped" ? (
                <p className="text-xs text-subtle-foreground">
                  {t("machines.moveOverlay.stepStatus.skipped", "Skipped")}
                </p>
              ) : step.message === null ? null : (
                <p className="text-xs break-words text-subtle-foreground">
                  {step.message}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
