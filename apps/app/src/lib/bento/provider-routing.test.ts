import { describe, expect, it, vi } from "vitest";
import type { AvailableModel, ProviderInfo } from "@bb/domain";
import {
  BB_HARNESS_PROVIDER_ID,
  classifyPostCreateFailureSafety,
  DEFAULT_AUTO_PROVIDER_CHAIN,
  DEFAULT_FALLBACK_PROVIDER_ID,
  DEFAULT_PRIMARY_MODEL,
  DEFAULT_PRIMARY_PROVIDER_ID,
  executeWithPreStartFallback,
  resolveCompatiblePermissionMode,
  resolveProviderCandidates,
  selectAvailableProviderCandidate,
} from "./provider-routing";

function makeProvider(
  overrides: Partial<ProviderInfo> & { id: string },
): ProviderInfo {
  return {
    pluginId: overrides.id,
    displayName: overrides.displayName ?? overrides.id,
    placement: "local",
    available: true,
    capabilities: {
      permissionModes: ["accept-edits", "auto", "full"],
      supportsServiceTier: false,
      supportsFork: false,
      supportsCompact: false,
      supportsReasoning: true,
    },
    ...overrides,
  } as ProviderInfo;
}

function makeModel(
  model: string,
  overrides: Partial<AvailableModel> = {},
): AvailableModel {
  return {
    model,
    displayName: model,
    isDefault: false,
    ...overrides,
  } as AvailableModel;
}

describe("provider-routing", () => {
  it("uses acp-antigravity (gemini-4-neon) when primary is available even if bb-harness has 0 models", async () => {
    const providers = [
      makeProvider({
        id: BB_HARNESS_PROVIDER_ID,
        displayName: "bb harness",
        placement: "server",
      }),
      makeProvider({
        id: DEFAULT_PRIMARY_PROVIDER_ID,
        displayName: "Antigravity",
        capabilities: {
          permissionModes: ["full"],
        } as unknown as ProviderInfo["capabilities"],
      }),
      makeProvider({
        id: DEFAULT_FALLBACK_PROVIDER_ID,
        displayName: "Codex",
      }),
    ];

    const loadModels = vi.fn(async ({ providerId }: { providerId: string }) => {
      if (providerId === BB_HARNESS_PROVIDER_ID) {
        return { models: [] };
      }
      if (providerId === DEFAULT_PRIMARY_PROVIDER_ID) {
        return {
          models: [makeModel(DEFAULT_PRIMARY_MODEL, { isDefault: true })],
        };
      }
      return { models: [makeModel("gpt-6.2-sol", { isDefault: true })] };
    });

    const result = await selectAvailableProviderCandidate({
      providers,
      candidates: DEFAULT_AUTO_PROVIDER_CHAIN,
      hostId: "host_local",
      preferredPermissionMode: "auto",
      loadModels,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.providerId).toBe(DEFAULT_PRIMARY_PROVIDER_ID);
      expect(result.model).toBe(DEFAULT_PRIMARY_MODEL);
      expect(result.permissionMode).toBe("full");
      expect(result.environment).toEqual({
        type: "host",
        hostId: "host_local",
        workspace: { type: "personal" },
      });
      expect(result.usedFallback).toBe(false);
    }
    expect(loadModels).toHaveBeenCalledTimes(1);
    expect(loadModels).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: DEFAULT_PRIMARY_PROVIDER_ID,
        hostId: "host_local",
      }),
    );
  });

  it("falls back from acp-antigravity to codex default model on pre-start refusal and reports reason", async () => {
    const providers = [
      makeProvider({
        id: DEFAULT_PRIMARY_PROVIDER_ID,
        displayName: "Antigravity",
      }),
      makeProvider({
        id: DEFAULT_FALLBACK_PROVIDER_ID,
        displayName: "Codex",
      }),
      makeProvider({
        id: "claude",
        displayName: "Claude",
      }),
    ];

    const loadModels = vi.fn(async ({ providerId }: { providerId: string }) => {
      if (providerId === DEFAULT_PRIMARY_PROVIDER_ID) {
        return {
          models: [makeModel(DEFAULT_PRIMARY_MODEL, { isDefault: true })],
        };
      }
      if (providerId === DEFAULT_FALLBACK_PROVIDER_ID) {
        return { models: [makeModel("gpt-6.2-sol", { isDefault: true })] };
      }
      return { models: [makeModel("claude-sonnet-4-6", { isDefault: true })] };
    });

    const launch = vi.fn(async (candidate: { providerId: string }) => {
      if (candidate.providerId === DEFAULT_PRIMARY_PROVIDER_ID) {
        throw new Error("usage_limit_reached before start");
      }
      return { id: "thr_codex_1" };
    });

    const outcome = await executeWithPreStartFallback({
      providers,
      candidates: DEFAULT_AUTO_PROVIDER_CHAIN,
      hostId: "host_local",
      loadModels,
      launch,
    });

    expect(outcome.ok).toBe(true);
    if (outcome.ok) {
      expect(outcome.result.id).toBe("thr_codex_1");
      expect(outcome.candidate.providerId).toBe(DEFAULT_FALLBACK_PROVIDER_ID);
      expect(outcome.candidate.model).toBe("gpt-6.2-sol");
      expect(outcome.candidate.usedFallback).toBe(true);
      expect(outcome.candidate.fallbackFromProviderId).toBe(
        DEFAULT_PRIMARY_PROVIDER_ID,
      );
      expect(outcome.candidate.fallbackReason).toContain(
        "usage_limit_reached before start",
      );
    }
    expect(launch).toHaveBeenCalledTimes(2);
  });

  it("fails explicitly when both auto providers are unavailable and never routes outside the selected list", async () => {
    const providers = [
      makeProvider({
        id: DEFAULT_PRIMARY_PROVIDER_ID,
        displayName: "Antigravity",
        available: false,
      }),
      makeProvider({
        id: DEFAULT_FALLBACK_PROVIDER_ID,
        displayName: "Codex",
      }),
      makeProvider({
        id: "claude",
        displayName: "Claude",
      }),
    ];

    const loadModels = vi.fn(async ({ providerId }: { providerId: string }) => {
      if (providerId === DEFAULT_FALLBACK_PROVIDER_ID) {
        return { models: [] };
      }
      return { models: [makeModel("claude-sonnet-4-6", { isDefault: true })] };
    });

    const launch = vi.fn(async () => ({ id: "thr_should_not_run" }));

    const outcome = await executeWithPreStartFallback({
      providers,
      candidates: DEFAULT_AUTO_PROVIDER_CHAIN,
      hostId: "host_local",
      loadModels,
      launch,
    });

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.error).toContain("Antigravity");
      expect(outcome.error).toContain("Codex");
      expect(outcome.skipped.map((s) => s.providerId)).toEqual([
        DEFAULT_PRIMARY_PROVIDER_ID,
        DEFAULT_FALLBACK_PROVIDER_ID,
      ]);
    }
    expect(launch).not.toHaveBeenCalled();
  });

  it("respects manual selection (including bb-harness with 0 models) and never falls back outside it", async () => {
    const providers = [
      makeProvider({
        id: BB_HARNESS_PROVIDER_ID,
        displayName: "bb harness",
        placement: "server",
      }),
      makeProvider({
        id: DEFAULT_FALLBACK_PROVIDER_ID,
        displayName: "Codex",
      }),
    ];

    const candidates = resolveProviderCandidates({
      mode: "manual",
      manualProviderId: BB_HARNESS_PROVIDER_ID,
    });
    expect(candidates).toEqual([{ providerId: BB_HARNESS_PROVIDER_ID }]);

    const outcome = await selectAvailableProviderCandidate({
      providers,
      candidates,
      loadModels: async ({ providerId }) => ({
        models:
          providerId === BB_HARNESS_PROVIDER_ID
            ? []
            : [makeModel("gpt-6.2-sol", { isDefault: true })],
      }),
    });

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.error).toContain("bb harness");
    }
  });

  it("prevents duplicate launches and loops when candidates contain duplicates", async () => {
    const providers = [
      makeProvider({
        id: DEFAULT_PRIMARY_PROVIDER_ID,
        displayName: "Antigravity",
      }),
      makeProvider({
        id: DEFAULT_FALLBACK_PROVIDER_ID,
        displayName: "Codex",
      }),
    ];

    const launch = vi.fn(async () => ({ id: "thr_once" }));

    const outcome = await executeWithPreStartFallback({
      providers,
      candidates: [
        {
          providerId: DEFAULT_PRIMARY_PROVIDER_ID,
          preferredModel: "gemini-4-neon",
        },
        {
          providerId: DEFAULT_PRIMARY_PROVIDER_ID,
          preferredModel: "gemini-4-neon",
        },
        { providerId: DEFAULT_FALLBACK_PROVIDER_ID },
      ],
      loadModels: async () => ({
        models: [makeModel("gemini-4-neon", { isDefault: true })],
      }),
      launch,
    });

    expect(outcome.ok).toBe(true);
    expect(launch).toHaveBeenCalledTimes(1);
  });

  it("blocks post-create provider switch when work started, context exists, or provider-retry is queued", () => {
    expect(
      classifyPostCreateFailureSafety({
        hasInputAccepted: true,
        hasAssistantOrToolActivity: false,
        hasQueuedRetry: false,
        turnRequestCount: 1,
      }).safeToSwitchProvider,
    ).toBe(false);

    expect(
      classifyPostCreateFailureSafety({
        hasInputAccepted: false,
        hasAssistantOrToolActivity: false,
        hasQueuedRetry: true,
        turnRequestCount: 1,
      }).safeToSwitchProvider,
    ).toBe(false);

    expect(
      classifyPostCreateFailureSafety({
        hasInputAccepted: false,
        hasAssistantOrToolActivity: false,
        hasQueuedRetry: false,
        turnRequestCount: 2,
      }).safeToSwitchProvider,
    ).toBe(false);

    expect(
      classifyPostCreateFailureSafety({
        hasInputAccepted: false,
        hasAssistantOrToolActivity: false,
        hasQueuedRetry: false,
        turnRequestCount: 1,
      }).safeToSwitchProvider,
    ).toBe(true);
  });

  it("picks compatible permission mode respecting provider capabilities and host ceiling", () => {
    const provider = makeProvider({
      id: "codex",
      capabilities: {
        permissionModes: ["accept-edits", "auto", "full"],
      } as unknown as ProviderInfo["capabilities"],
    });
    expect(resolveCompatiblePermissionMode(provider, "full", "auto")).toBe(
      "auto",
    );
    expect(
      resolveCompatiblePermissionMode(provider, "auto", "accept-edits"),
    ).toBe("accept-edits");
  });
});
