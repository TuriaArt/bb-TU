import { describe, expect, it, vi } from "vitest";
import type { ProviderInfo, ThreadListEntry } from "@bb/domain";
import {
  buildChiefOfStaffPrompt,
  fetchOfficeBriefingSignals,
  launchChiefOfStaffBriefingRun,
  OFFICE_BRIEFING_AUTOMATION_CRON,
  OFFICE_BRIEFING_AUTOMATION_NAME,
  setupDailyBriefingAutomation,
  synthesizeOfficePulse,
} from "./office-briefing";

function makeThread(
  overrides: Partial<ThreadListEntry> & { id: string },
): ThreadListEntry {
  return {
    projectId: "proj_1",
    title: overrides.title ?? `Thread ${overrides.id}`,
    titleFallback: null,
    status: "idle",
    hasPendingInteraction: false,
    lastReadAt: null,
    latestAttentionAt: null,
    environmentId: "env_1",
    createdAt: 1_000,
    updatedAt: 2_000,
    archivedAt: null,
    ...overrides,
  } as ThreadListEntry;
}

describe("synthesizeOfficePulse", () => {
  it("synthesizes attention threads, needs-me tasks, automations, and MCP signals", () => {
    const pulse = synthesizeOfficePulse({
      projects: [
        {
          id: "proj_1",
          name: "Alpha",
          threads: [
            makeThread({
              id: "thr_pending",
              hasPendingInteraction: true,
              latestAttentionAt: 5_000,
            }),
            makeThread({
              id: "thr_unread",
              lastReadAt: 1_000,
              latestAttentionAt: 4_000,
            }),
            makeThread({
              id: "thr_active",
              status: "active",
            }),
            makeThread({
              id: "thr_archived",
              hasPendingInteraction: true,
              archivedAt: 9_000,
            }),
          ],
        },
      ],
      personalProject: {
        id: "__personal__",
        name: "Личное",
        threads: [],
      },
      signals: {
        tasks: {
          available: true,
          items: [
            {
              id: "t1",
              key: "BB-12",
              title: "Подтвердить секрет",
              status: "needs_me",
            },
            {
              id: "t2",
              key: "BB-13",
              title: "Проверить PR",
              status: "in_progress",
            },
          ],
        },
        automations: {
          available: true,
          items: [
            {
              id: "auto_1",
              projectId: "__personal__",
              name: OFFICE_BRIEFING_AUTOMATION_NAME,
              enabled: true,
              lastRunStatus: "succeeded",
            },
            {
              id: "auto_2",
              projectId: "proj_1",
              name: "Nightly check",
              enabled: true,
              lastRunStatus: "failed",
            },
          ],
        },
        mcp: {
          available: true,
          connections: [
            { id: "reauth", signIn: { needsMoreAccess: true } },
            { id: "expired", signIn: { expiresAt: 1, renews: false } },
            { id: "m1", name: "Linear", enabled: true },
            { id: "m2", name: "Slack", enabled: true, error: "Token expired" },
          ],
        },
      },
    });

    expect(pulse.projectsCount).toBe(1);
    expect(pulse.activeThreadsCount).toBe(1);
    expect(pulse.pendingCount).toBe(1);
    expect(pulse.unreadCount).toBe(1);
    expect(pulse.attentionThreads.map((item) => item.thread.id)).toEqual([
      "thr_pending",
      "thr_unread",
    ]);
    expect(pulse.tasksAvailable).toBe(true);
    expect(pulse.needsMeCount).toBe(1);
    expect(pulse.needsMeTasks[0]?.key).toBe("BB-12");
    expect(pulse.automationsAvailable).toBe(true);
    expect(pulse.activeAutomationsCount).toBe(2);
    expect(pulse.failedAutomationsCount).toBe(1);
    expect(pulse.briefingAutomation?.id).toBe("auto_1");
    expect(pulse.mcpAvailable).toBe(true);
    expect(pulse.mcpConnectedCount).toBe(1);
    expect(pulse.mcpErrorCount).toBe(3);
  });
});

describe("fetchOfficeBriefingSignals", () => {
  it("gracefully falls back when plugins are disabled or return 404", async () => {
    const failingFetch = vi.fn(async () => {
      return new Response(JSON.stringify({ message: "Not found" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    });

    const signals = await fetchOfficeBriefingSignals(
      failingFetch as unknown as typeof fetch,
    );

    expect(signals.automations).toEqual({ available: false, items: [] });
    expect(signals.mcp).toEqual({ available: false, connections: [] });
    expect(signals.tasks).toEqual({ available: false, items: [] });
  });

  it("collects partial signals when only some plugins respond", async () => {
    const partialFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/plugins/tasks/")) {
        return new Response(
          JSON.stringify({
            ok: true,
            result: {
              tasks: [
                {
                  id: "t1",
                  key: "BB-99",
                  title: "Review migration",
                  status: "needs_me",
                },
              ],
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("Unavailable", { status: 503 });
    });

    const signals = await fetchOfficeBriefingSignals(
      partialFetch as unknown as typeof fetch,
    );

    expect(signals.tasks.available).toBe(true);
    expect(signals.tasks.items).toHaveLength(1);
    expect(signals.automations.available).toBe(false);
    expect(signals.mcp.available).toBe(false);
  });
});

describe("buildChiefOfStaffPrompt", () => {
  it("builds a concise prompt including pulse metrics", () => {
    const pulse = synthesizeOfficePulse({
      projects: [{ id: "proj_1", name: "Alpha", threads: [] }],
      signals: {
        tasks: {
          available: true,
          items: [
            {
              id: "t1",
              key: "BB-7",
              title: "Approve deploy",
              status: "needs_me",
            },
          ],
        },
      },
    });
    const prompt = buildChiefOfStaffPrompt(pulse);
    expect(prompt).toContain("Начальник Штаба GG");
    expect(prompt).toContain("BB-7: Approve deploy");
    expect(prompt).toContain("bb tasks list --needs-me");
  });
});

describe("launchChiefOfStaffBriefingRun", () => {
  it("runs on acp-antigravity (gemini-4-neon) without bb-harness authorization", async () => {
    const spawnThread = vi.fn(async () => ({
      id: "thr_brief_antigravity",
    })) as unknown as Parameters<
      typeof launchChiefOfStaffBriefingRun
    >[0]["spawnThread"];

    const providers: ProviderInfo[] = [
      {
        id: "bb-harness",
        pluginId: "bb-harness",
        displayName: "bb harness",
        placement: "server",
        capabilities: { permissionModes: ["auto", "full"] },
      } as unknown as ProviderInfo,
      {
        id: "acp-antigravity",
        pluginId: "acp",
        displayName: "Antigravity",
        placement: "local",
        capabilities: { permissionModes: ["full"] },
      } as unknown as ProviderInfo,
    ];

    const result = await launchChiefOfStaffBriefingRun({
      prompt: "Сводка",
      providers,
      hostId: "host_local",
      loadProviderModels: async ({ providerId }) => ({
        models:
          providerId === "acp-antigravity"
            ? [
                {
                  model: "gemini-4-neon",
                  displayName: "Gemini 4 Neon",
                  isDefault: true,
                },
              ]
            : [],
      }),
      spawnThread,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.threadId).toBe("thr_brief_antigravity");
      expect(result.providerId).toBe("acp-antigravity");
      expect(result.model).toBe("gemini-4-neon");
      expect(result.usedFallback).toBe(false);
      expect(result.briefing.providerId).toBe("acp-antigravity");
    }
    expect(spawnThread).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: "acp-antigravity",
        model: "gemini-4-neon",
        permissionMode: "full",
        environment: {
          type: "host",
          hostId: "host_local",
          workspace: { type: "personal" },
        },
      }),
    );
  });

  it("falls back to codex default model when acp-antigravity fails before execution", async () => {
    const spawnThread = vi.fn(async (args: { providerId?: string }) => {
      if (args.providerId === "acp-antigravity") {
        throw new Error("limit exceeded before start");
      }
      return { id: "thr_brief_codex" };
    }) as unknown as Parameters<
      typeof launchChiefOfStaffBriefingRun
    >[0]["spawnThread"];

    const providers: ProviderInfo[] = [
      {
        id: "acp-antigravity",
        pluginId: "acp",
        displayName: "Antigravity",
        placement: "local",
        capabilities: { permissionModes: ["full"] },
      } as unknown as ProviderInfo,
      {
        id: "codex",
        pluginId: "codex",
        displayName: "Codex",
        placement: "local",
        capabilities: { permissionModes: ["auto", "full"] },
      } as unknown as ProviderInfo,
    ];

    const result = await launchChiefOfStaffBriefingRun({
      prompt: "Сводка",
      providers,
      hostId: "host_local",
      loadProviderModels: async ({ providerId }) => ({
        models:
          providerId === "acp-antigravity"
            ? [
                {
                  model: "gemini-4-neon",
                  displayName: "Gemini 4 Neon",
                  isDefault: true,
                },
              ]
            : [
                {
                  model: "gpt-6.2-sol",
                  displayName: "GPT 6.2",
                  isDefault: true,
                },
              ],
      }),
      spawnThread,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.threadId).toBe("thr_brief_codex");
      expect(result.providerId).toBe("codex");
      expect(result.model).toBe("gpt-6.2-sol");
      expect(result.usedFallback).toBe(true);
      expect(result.fallbackReason).toContain("limit exceeded before start");
      expect(result.briefing.fallbackReason).toContain(
        "limit exceeded before start",
      );
    }
  });

  it("returns actionable error when manual bb-harness has 0 models", async () => {
    const providers: ProviderInfo[] = [
      {
        id: "bb-harness",
        pluginId: "bb-harness",
        displayName: "bb harness",
        placement: "server",
        capabilities: { permissionModes: ["auto"] },
      } as unknown as ProviderInfo,
    ];

    const result = await launchChiefOfStaffBriefingRun({
      prompt: "Сводка",
      selectionMode: "manual",
      providerId: "bb-harness",
      providers,
      loadProviderModels: async () => ({ models: [] }),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("bb harness");
    }
  });

  it("supports manual bb-harness with server-placed environment when a model is connected", async () => {
    const spawnThread = vi.fn(async () => ({
      id: "thr_brief_harness",
    })) as unknown as Parameters<
      typeof launchChiefOfStaffBriefingRun
    >[0]["spawnThread"];

    const providers: ProviderInfo[] = [
      {
        id: "bb-harness",
        pluginId: "bb-harness",
        displayName: "bb harness",
        placement: "server",
        capabilities: { permissionModes: ["auto"] },
      } as unknown as ProviderInfo,
    ];

    const result = await launchChiefOfStaffBriefingRun({
      prompt: "Сводка",
      selectionMode: "manual",
      providerId: "bb-harness",
      providers,
      loadProviderModels: async () => ({
        models: [
          {
            model: "claude-sonnet-4-6",
            displayName: "Claude",
            isDefault: true,
          },
        ],
      }),
      spawnThread,
    });

    expect(result.ok).toBe(true);
    expect(spawnThread).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: "bb-harness",
        environment: { type: "project-default" },
      }),
    );
  });
});

describe("setupDailyBriefingAutomation", () => {
  it("creates a weekday 09:00 automation with primary acp-antigravity and configurable codex fallback", async () => {
    const fetchMock = vi.fn(
      async (url: RequestInfo | URL, init?: RequestInit) => {
        expect(String(url)).toContain(
          "/plugins/automations/rpc/automations_create",
        );
        const input = JSON.parse(String(init?.body ?? "{}")) as {
          execution: {
            providerId: string;
            model: string;
            permissionMode: string;
            environment: { type: string; hostId?: string };
            fallbackProviders?: Array<{ providerId: string }>;
          };
          trigger?: { cron?: string };
        };
        expect(input.execution.providerId).toBe("acp-antigravity");
        expect(input.execution.model).toBe("gemini-4-neon");
        expect(input.execution.permissionMode).toBe("full");
        expect(input.execution.environment).toEqual({
          type: "host",
          hostId: "host_local",
          workspace: { type: "personal" },
        });
        expect(input.execution.fallbackProviders).toEqual([
          { providerId: "codex" },
        ]);
        expect(input.trigger?.cron).toBe(OFFICE_BRIEFING_AUTOMATION_CRON);
        return new Response(
          JSON.stringify({ ok: true, result: { id: "auto_new" } }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      },
    );

    const result = await setupDailyBriefingAutomation({
      prompt: "Сводка",
      hostId: "host_local",
      providers: [
        {
          id: "acp-antigravity",
          pluginId: "acp",
          displayName: "Antigravity",
          placement: "local",
          capabilities: { permissionModes: ["full"] },
        } as unknown as ProviderInfo,
      ],
      loadProviderModels: async () => ({
        models: [
          {
            model: "gemini-4-neon",
            displayName: "Gemini 4 Neon",
            isDefault: true,
          },
        ],
      }),
      timezone: "Europe/Moscow",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.automationId).toBe("auto_new");
      expect(result.alreadyExists).toBe(false);
      expect(result.providerId).toBe("acp-antigravity");
      expect(result.fallbackProviders).toEqual([{ providerId: "codex" }]);
    }
  });
});
