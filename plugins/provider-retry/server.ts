import {
  readRetryDiagnostic,
  retryDiagnosticContract,
  type RetryDiagnostic,
} from "./src/diagnostics.js";
import {
  parseFallbackModels,
  pickNextFallbackModel,
  type FallbackModelEntry,
} from "./src/failover.js";
import {
  retryAvailabilityMethod,
  retryAvailabilitySchema,
  type RetryAvailability,
} from "./src/retry-contract.js";
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { registerProviderRetryCli } from "./src/cli.js";
import {
  DEFAULT_MAXIMUM_WAIT_MS,
  decideRetry,
  isRateLimitFailure,
  type RetryDecision,
} from "./src/retry-policy.js";

const MAXIMUM_WAIT_OPTIONS = ["6 hours", "24 hours", "No limit"] as const;
const FAILOVER_RETRY_DELAY_MS = 1_500;
const FAILOVER_LONG_WAIT_THRESHOLD_MS = 120_000;
const FAILOVER_TTL_MS = 30 * 60 * 1_000;
const FAILOVER_ELIGIBLE_DECLINE_REASONS = new Set([
  "beyond-maximum-wait",
  "no-rate-limit-state",
  "not-resettable",
  "pool-unavailable",
]);

interface FailoverState {
  updatedAt: number;
  triedModels: string[];
}

function failoverKvKey(threadId: string): string {
  return `failover:${threadId}`;
}

function readFailoverState(raw: unknown, now: number): string[] {
  if (typeof raw !== "object" || raw === null) return [];
  const candidate = raw as Partial<FailoverState>;
  if (
    typeof candidate.updatedAt !== "number" ||
    now - candidate.updatedAt > FAILOVER_TTL_MS ||
    !Array.isArray(candidate.triedModels)
  ) {
    return [];
  }
  return candidate.triedModels.filter(
    (item): item is string => typeof item === "string",
  );
}

function maximumWaitMs(value: string): number | null {
  switch (value) {
    case "6 hours":
      return DEFAULT_MAXIMUM_WAIT_MS;
    case "24 hours":
      return 24 * 60 * 60 * 1_000;
    case "No limit":
      return null;
    default:
      throw new Error(
        `Unsupported maximum provider retry wait: ${String(value)}`,
      );
  }
}

export default async function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({
    maximumWait: {
      type: "select",
      label: "Maximum automatic wait",
      description:
        "Do not schedule a subscription-limit retry when its reset is farther away than this.",
      options: [...MAXIMUM_WAIT_OPTIONS],
      default: "6 hours",
    },
    fastAccountSwitch: {
      type: "boolean",
      label: "Fast account switch",
      description:
        "Retry within 1-3 seconds when the Account Pooler reports another account is immediately ready.",
      default: true,
    },
    fallbackModels: {
      type: "string",
      label: "Fallback models",
      description:
        "Comma-separated fallback models in priority order (supports model-id or providerId:model-id).",
      default: "",
    },
  });
  const initialSettings = await settings.get();
  let maximumWait = maximumWaitMs(initialSettings.maximumWait);
  let fastAccountSwitch = initialSettings.fastAccountSwitch;
  let fallbackEntries: FallbackModelEntry[] = parseFallbackModels(
    initialSettings.fallbackModels,
  );
  settings.onChange((next) => {
    maximumWait = maximumWaitMs(next.maximumWait);
    fastAccountSwitch = next.fastAccountSwitch;
    fallbackEntries = parseFallbackModels(next.fallbackModels);
  });

  bb.rpc.register(
    retryDiagnosticContract,
    {
      "decision.get": ({ threadId }) => readRetryDiagnostic(bb, threadId),
    },
    {
      experimental_discoverable: true,
      experimental_description:
        "The last automatic retry decision for a thread, recorded after a scheduled retry is queued. A plugin that re-runs failed work waits for the decision on its failed request before re-running it.",
    },
  );
  bb.events.on("thread.idle", async (event) => {
    await bb.storage.kv.delete(failoverKvKey(event.thread.id));
  });

  bb.events.on("turn.failed", async (event) => {
    let availability: RetryAvailability = { kind: "not-routed" };
    if (isRateLimitFailure(event)) {
      const sources = await bb.sdk.plugins.experimental_discoverRpc({
        method: retryAvailabilityMethod,
      });
      for (const source of sources) {
        try {
          const result = await bb.sdk.plugins.callRpc({
            pluginId: source.pluginId,
            method: retryAvailabilityMethod,
            input: { threadId: event.threadId, requestId: event.requestId },
            outputSchema: retryAvailabilitySchema,
            signal: AbortSignal.timeout(5_000),
          });
          if (result.kind !== "not-routed") {
            availability = result;
            break;
          }
        } catch (error) {
          bb.log.warn(
            `Retry availability failed for ${event.threadId}: ${String(error)}`,
          );
          availability = { kind: "unavailable", reason: "source-unavailable" };
        }
      }
    }
    const now = Date.now();
    const decision = decideRetry({
      availability,
      failure: event,
      maximumWaitMs: maximumWait,
      fastAccountSwitch,
      now,
      random: Math.random(),
    });
    const recordDecision = (
      recordedDecision: RetryDiagnostic["decision"] = decision,
      failover?: RetryDiagnostic["failover"],
    ) =>
      bb.storage.kv.set(`decision:${event.threadId}`, {
        requestId: event.requestId,
        observedAt: Date.now(),
        availability,
        decision: recordedDecision,
        ...(failover !== undefined ? { failover } : {}),
      });

    const shouldTryFailover =
      isRateLimitFailure(event) &&
      fallbackEntries.length > 0 &&
      ((decision.kind === "decline" &&
        FAILOVER_ELIGIBLE_DECLINE_REASONS.has(decision.reason)) ||
        (decision.kind === "retry" &&
          availability.kind !== "ready" &&
          decision.sendAt - now > FAILOVER_LONG_WAIT_THRESHOLD_MS));

    if (shouldTryFailover) {
      let providerId: string | null = event.rateLimits?.providerId ?? null;
      let currentModel: string | null = null;
      let threadLookupOk = false;
      try {
        const thread = await bb.sdk.threads.get({ threadId: event.threadId });
        providerId = thread.providerId ?? providerId;
        threadLookupOk = true;
        if (typeof bb.sdk.threads.defaultExecutionOptions === "function") {
          try {
            const execOpts = await bb.sdk.threads.defaultExecutionOptions({
              threadId: event.threadId,
            });
            currentModel = execOpts?.model ?? null;
          } catch {
            // Optional lookup; proceed without currentModel if unavailable.
          }
        }
      } catch (error) {
        bb.log.warn(
          `Model failover thread lookup failed for ${event.threadId}: ${String(error)}`,
        );
      }

      if (threadLookupOk) {
        const triedModels = readFailoverState(
          await bb.storage.kv.get(failoverKvKey(event.threadId)),
          now,
        );
        const nextModel = pickNextFallbackModel({
          entries: fallbackEntries,
          providerId,
          currentModel,
          triedModels,
        });
        if (nextModel !== null) {
          try {
            await bb.sdk.threads.update({
              threadId: event.threadId,
              model: nextModel,
            });
            const nextTriedModels = [
              ...new Set([
                ...triedModels,
                ...(currentModel !== null ? [currentModel] : []),
                nextModel,
              ]),
            ];
            await bb.storage.kv.set(failoverKvKey(event.threadId), {
              updatedAt: now,
              triedModels: nextTriedModels,
            });
            const sendAt = now + FAILOVER_RETRY_DELAY_MS;
            const reason = `Model failover to ${nextModel}`;
            await bb.sdk.threads.retry({
              threadId: event.threadId,
              turnRequestId: event.requestId,
              sendAt,
              reason,
            });
            await recordDecision(
              { kind: "retry", sendAt, reason },
              { fromModel: currentModel, toModel: nextModel },
            );
            return;
          } catch (error) {
            bb.log.warn(
              `Model failover update/retry failed for ${event.threadId} (${nextModel}): ${String(error)}`,
            );
          }
        }
      }
    }

    if (decision.kind === "decline") {
      await recordDecision();
      bb.log.info(
        `Automatic retry skipped for ${event.threadId}: ${decision.reason}${availability.kind === "unavailable" ? ` (${availability.reason})` : ""}.`,
      );
      return;
    }
    await bb.sdk.threads.retry({
      threadId: event.threadId,
      turnRequestId: event.requestId,
      sendAt: decision.sendAt,
      reason: decision.reason,
    });
    await recordDecision();
  });

  registerProviderRetryCli(bb);
}
