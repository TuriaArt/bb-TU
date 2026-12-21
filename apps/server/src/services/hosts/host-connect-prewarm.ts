import { getHost } from "@bb/db";
import type { LoggedWorkSessionDeps } from "../../types.js";
import { runtimeErrorLogFields } from "../lib/error-log-fields.js";
import { isServerMoveFrozen } from "../server-move/freeze-state.js";

export interface HostConnectPrewarmPass {
  hostId: string;
  isCurrent(): boolean;
}

export function installHostConnectPrewarm(
  deps: LoggedWorkSessionDeps,
  args: {
    failureMessage: string;
    initialDelayMs?: number;
    runPass(pass: HostConnectPrewarmPass): Promise<void>;
  },
): { stop(): void } {
  const pendingHosts = new Set<string>();
  const runningHosts = new Set<string>();
  const delayedTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const scheduledInitialHosts = new Set<string>();
  const initialDelayMs = Math.max(0, args.initialDelayMs ?? 0);
  let stopped = false;

  function schedulePass(hostId: string): void {
    if (stopped || runningHosts.has(hostId) || delayedTimers.has(hostId)) {
      return;
    }
    const delayMs = scheduledInitialHosts.has(hostId) ? 0 : initialDelayMs;
    scheduledInitialHosts.add(hostId);
    if (delayMs === 0) {
      void runPasses(hostId);
      return;
    }
    const timer = setTimeout(() => {
      delayedTimers.delete(hostId);
      if (!stopped && !runningHosts.has(hostId)) {
        void runPasses(hostId);
      }
    }, delayMs);
    timer.unref?.();
    delayedTimers.set(hostId, timer);
  }

  function request(hostId: string): void {
    if (stopped) {
      return;
    }
    pendingHosts.add(hostId);
    schedulePass(hostId);
  }

  async function runPasses(hostId: string): Promise<void> {
    runningHosts.add(hostId);
    try {
      while (!stopped && pendingHosts.delete(hostId)) {
        try {
          await runPass(hostId);
        } catch (error) {
          deps.logger.error(
            { hostId, ...runtimeErrorLogFields(deps.config, error) },
            args.failureMessage,
          );
        }
      }
    } finally {
      runningHosts.delete(hostId);
    }
  }

  async function runPass(hostId: string): Promise<void> {
    await deps.providerRegistry.whenRegistrationsSettled();
    const sessionId = deps.hub.getDaemonSessionIdForHost(hostId);
    const host = getHost(deps.db, hostId);
    if (
      stopped ||
      isServerMoveFrozen(deps.db) ||
      sessionId === null ||
      host === null ||
      host.destroyedAt !== null ||
      host.type === "ephemeral" ||
      host.phase !== "active"
    ) {
      return;
    }
    await args.runPass({
      hostId,
      isCurrent: () =>
        !stopped &&
        !isServerMoveFrozen(deps.db) &&
        deps.hub.getDaemonSessionIdForHost(hostId) === sessionId,
    });
  }

  const unsubscribe = deps.hub.onChangedMessage((message) => {
    if (
      message.entity === "host" &&
      message.changes.includes("host-connected")
    ) {
      request(message.id);
    } else if (
      message.entity === "system" &&
      message.changes.includes("provider-registrations-changed")
    ) {
      for (const hostId of deps.hub.listConnectedHostIds()) {
        request(hostId);
      }
    }
  });
  for (const hostId of deps.hub.listConnectedHostIds()) {
    request(hostId);
  }

  return {
    stop() {
      stopped = true;
      unsubscribe();
      for (const timer of delayedTimers.values()) {
        clearTimeout(timer);
      }
      delayedTimers.clear();
      pendingHosts.clear();
      scheduledInitialHosts.clear();
    },
  };
}
