import { useEffect } from "react";
import { useTranslation } from "@bb/i18n/react";
import type { Host } from "@bb/domain";
import { Button } from "@bb/shared-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { MachineLaunchCommand } from "@/components/dialogs/AddMachineDialog";
import { MachineStatusDot } from "@/components/machines/MachineStatusDot";
import { useReconnectHost } from "@/hooks/mutations/host-mutations";
import { getMutationErrorMessage } from "@/lib/mutation-errors";

export function MachineReconnectDialog({
  target,
  onOpenChange,
}: {
  target: Host | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const reconnectHost = useReconnectHost();
  const hostId = target?.id ?? null;
  const { mutate, reset } = reconnectHost;
  useEffect(() => {
    if (hostId === null) {
      reset();
      return;
    }
    mutate(hostId);
  }, [hostId, mutate, reset]);

  const prepared = reconnectHost.data ?? null;
  const reconnected = target !== null && target.status === "connected";
  const errorMessage = reconnectHost.isError
    ? getMutationErrorMessage({
        error: reconnectHost.error,
        fallbackMessage: t(
          "machines.reconnect.prepareError",
          "Couldn't prepare a reconnect command.",
        ),
      })
    : null;

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>
            {t("machines.reconnect.title", "Reconnect machine")}
          </DialogTitle>
          <DialogDescription
            className={
              errorMessage === null ? undefined : "text-destructive-text"
            }
          >
            {errorMessage ??
              t(
                "machines.reconnect.description",
                "Run this command on {name} to bring it back online. It keeps the machine's projects, environments and history.",
                {
                  name:
                    target?.name ??
                    t("machines.reconnect.machineFallback", "the machine"),
                },
              )}
          </DialogDescription>
        </DialogHeader>
        {errorMessage === null ? null : (
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (hostId !== null) mutate(hostId);
              }}
            >
              {t("machines.reconnect.tryAgain", "Try again")}
            </Button>
          </div>
        )}
        {prepared === null ? null : (
          <MachineLaunchCommand
            key={prepared.command}
            command={prepared.command}
            windowsCommand={prepared.windowsCommand}
            expiresAt={prepared.expiresAt}
            onRegenerate={() => {
              if (hostId !== null) mutate(hostId);
            }}
          />
        )}
        {errorMessage === null ? (
          <div className="flex items-center gap-2.5 rounded-md bg-muted/40 px-3 py-2.5">
            {reconnected ? (
              <>
                <MachineStatusDot connected />
                <span
                  role="status"
                  className="min-w-0 flex-1 truncate text-sm text-foreground"
                >
                  {t(
                    "machines.reconnect.reconnectedStatus",
                    "{name} reconnected",
                    { name: target?.name ?? "" },
                  )}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 px-2 text-xs"
                  onClick={() => onOpenChange(false)}
                >
                  {t("machines.reconnect.done", "Done")}
                </Button>
              </>
            ) : (
              <>
                <ActivityMotion
                  motion="spin"
                  icon="Spinner"
                  className="shrink-0 text-muted-foreground"
                  iconClassName="size-4"
                />
                <span role="status" className="text-sm text-muted-foreground">
                  {prepared === null
                    ? t(
                        "machines.reconnect.preparingCommand",
                        "Preparing a reconnect command…",
                      )
                    : t(
                        "machines.reconnect.waitingForMachine",
                        "Waiting for the machine to reconnect…",
                      )}
                </span>
              </>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
