import Database from "better-sqlite3";
import { describe, expect, it, vi } from "vitest";
import {
  createAutomation,
  createManualRun,
  getAutomation,
  listAutomationRuns,
  migrations,
  setAutomationRunThread,
  closeAutomationRun,
} from "./data.js";
import { assessFailedThreadForFallback } from "./provider-fallback.js";
import { executeAgentRun, type AgentRunApi } from "./run.js";
import { createScriptRunScope } from "./script-runner.js";
import { sweepDueAutomations } from "./sweep.js";

function createTestDb() {
  const db = new Database(":memory:");
  for (const sql of migrations) {
    db.exec(sql);
  }
  return db;
}

function makeLog() {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

describe("automations provider fallback and lifecycle safety", () => {
  it("uses primary provider on scheduled run when available, and returns to primary after recovery", async () => {
    const db = createTestDb();
    let primaryAvailable = false;

    const automation = createAutomation(db, {
      projectId: "__personal__",
      name: "Брифинг штаба GG",
      enabled: true,
      trigger: {
        triggerType: "schedule",
        cron: "0 9 * * 1-5",
        timezone: "UTC",
      },
      runMode: "agent",
      execution: {
        mode: "agent",
        prompt: "Собери брифинг",
        providerId: "acp-antigravity",
        model: "gemini-4-neon",
        reasoningLevel: "medium",
        permissionMode: "auto",
        environment: {
          type: "host",
          hostId: "host_local",
          workspace: { type: "personal" },
        },
        fallbackProviders: [{ providerId: "codex" }],
      },
      origin: "app",
      createdByThreadId: null,
      nextRunAt: 1_000,
    });

    const spawn = vi.fn(
      async (args: { providerId?: string; model?: string }) => ({
        id: `thr_${args.providerId ?? "unknown"}_${spawn.mock.calls.length}`,
        archivedAt: null,
        deletedAt: null,
        status: "starting" as const,
      }),
    );

    const bb: AgentRunApi = {
      log: makeLog(),
      realtime: { publish: vi.fn() },
      sdk: {
        threads: {
          get: vi.fn(),
          send: vi.fn(),
          spawn,
        },
        providers: {
          list: vi.fn(async () => [
            {
              id: "acp-antigravity",
              pluginId: "acp",
              displayName: "Antigravity",
              placement: "local" as const,
              available: primaryAvailable,
              capabilities: {
                permissionModes: ["auto" as const, "full" as const],
              },
            },
            {
              id: "codex",
              pluginId: "codex",
              displayName: "Codex",
              placement: "local" as const,
              available: true,
              capabilities: {
                permissionModes: ["full" as const],
              },
            },
          ]) as unknown as NonNullable<AgentRunApi["sdk"]["providers"]>["list"],
          models: vi.fn(async (args?: { providerId?: string }) => {
            if (args?.providerId === "acp-antigravity") {
              return {
                models: [{ model: "gemini-4-neon", isDefault: true }],
                selectedOnlyModels: [],
                modelLoadError: null,
              };
            }
            return {
              models: [{ model: "gpt-6.2-sol", isDefault: true }],
              selectedOnlyModels: [],
              modelLoadError: null,
            };
          }) as unknown as NonNullable<
            NonNullable<AgentRunApi["sdk"]["providers"]>["models"]
          >,
        },
      },
    };

    const run1 = createManualRun(db, {
      automationId: automation.id,
      runMode: "agent",
      now: 2_000,
    }).run;
    await executeAgentRun(bb, db, {
      automation,
      run: run1,
      execution: JSON.parse(automation.execution),
      onFailure: vi.fn(),
    });

    expect(spawn).toHaveBeenCalledTimes(1);
    expect(spawn).toHaveBeenLastCalledWith(
      expect.objectContaining({
        providerId: "codex",
        model: "gpt-6.2-sol",
        permissionMode: "full",
      }),
    );

    const [savedRun1] = listAutomationRuns(db, {
      automationId: automation.id,
      limit: 1,
    });
    expect(savedRun1?.providerId).toBe("codex");
    expect(savedRun1?.model).toBe("gpt-6.2-sol");
    expect(savedRun1?.fallbackReason).toContain("acp-antigravity");

    const persisted = getAutomation(db, automation.id)!;
    expect(JSON.parse(persisted.execution).providerId).toBe("acp-antigravity");

    closeAutomationRun(db, {
      runId: run1.id,
      status: "succeeded",
      now: 2_500,
    });

    primaryAvailable = true;
    const run2 = createManualRun(db, {
      automationId: automation.id,
      runMode: "agent",
      now: 3_000,
    }).run;
    await executeAgentRun(bb, db, {
      automation,
      run: run2,
      execution: JSON.parse(automation.execution),
      onFailure: vi.fn(),
    });

    expect(spawn).toHaveBeenCalledTimes(2);
    expect(spawn).toHaveBeenLastCalledWith(
      expect.objectContaining({
        providerId: "acp-antigravity",
        model: "gemini-4-neon",
        permissionMode: "auto",
      }),
    );
    const [savedRun2] = listAutomationRuns(db, {
      automationId: automation.id,
      limit: 1,
    });
    expect(savedRun2?.providerId).toBe("acp-antigravity");
    expect(savedRun2?.fallbackReason).toBeNull();
  });

  it("fails clearly when both primary and fallback providers are unavailable and never routes outside list", async () => {
    const db = createTestDb();
    const automation = createAutomation(db, {
      projectId: "__personal__",
      name: "Брифинг штаба GG",
      enabled: true,
      trigger: {
        triggerType: "schedule",
        cron: "0 9 * * 1-5",
        timezone: "UTC",
      },
      runMode: "agent",
      execution: {
        mode: "agent",
        prompt: "Собери брифинг",
        providerId: "acp-antigravity",
        model: "gemini-4-neon",
        reasoningLevel: "medium",
        permissionMode: "auto",
        environment: {
          type: "host",
          hostId: "host_local",
          workspace: { type: "personal" },
        },
        fallbackProviders: [{ providerId: "codex" }],
      },
      origin: "app",
      createdByThreadId: null,
      nextRunAt: 1_000,
    });

    const spawn = vi.fn();
    const onFailure = vi.fn();
    const bb: AgentRunApi = {
      log: makeLog(),
      realtime: { publish: vi.fn() },
      sdk: {
        threads: { get: vi.fn(), send: vi.fn(), spawn },
        providers: {
          list: vi.fn(async () => [
            {
              id: "claude",
              pluginId: "claude",
              displayName: "Claude",
              placement: "local" as const,
              available: true,
              capabilities: { permissionModes: ["auto" as const] },
            },
          ]) as unknown as NonNullable<AgentRunApi["sdk"]["providers"]>["list"],
          models: vi.fn(async () => ({
            models: [{ model: "claude-sonnet-4-6", isDefault: true }],
            selectedOnlyModels: [],
            modelLoadError: null,
          })) as unknown as NonNullable<
            NonNullable<AgentRunApi["sdk"]["providers"]>["models"]
          >,
        },
      },
    };

    const run = createManualRun(db, {
      automationId: automation.id,
      runMode: "agent",
      now: 2_000,
    }).run;
    await executeAgentRun(bb, db, {
      automation,
      run,
      execution: JSON.parse(automation.execution),
      onFailure,
    });

    expect(spawn).not.toHaveBeenCalled();
    expect(onFailure).toHaveBeenCalledTimes(1);
    const err = onFailure.mock.calls[0]?.[0] as Error;
    expect(err.message).toContain("acp-antigravity");
    expect(err.message).toContain("codex");
  });

  it("blocks fallback re-run in sweep when failed thread already accepted input (work started)", async () => {
    const db = createTestDb();
    const automation = createAutomation(db, {
      projectId: "__personal__",
      name: "Брифинг штаба GG",
      enabled: true,
      trigger: {
        triggerType: "schedule",
        cron: "0 9 * * 1-5",
        timezone: "UTC",
      },
      runMode: "agent",
      execution: {
        mode: "agent",
        prompt: "Собери брифинг",
        providerId: "acp-antigravity",
        model: "gemini-4-neon",
        reasoningLevel: "medium",
        permissionMode: "auto",
        environment: {
          type: "host",
          hostId: "host_local",
          workspace: { type: "personal" },
        },
        fallbackProviders: [{ providerId: "codex" }],
      },
      origin: "app",
      createdByThreadId: null,
      nextRunAt: 1_000,
    });

    const prevRun = createManualRun(db, {
      automationId: automation.id,
      runMode: "agent",
      now: 1_000,
    }).run;
    db.prepare(
      `UPDATE automation_runs SET trigger = 'schedule' WHERE id = ?`,
    ).run(prevRun.id);
    setAutomationRunThread(db, {
      runId: prevRun.id,
      threadId: "thr_started_1",
      providerId: "acp-antigravity",
      model: "gemini-4-neon",
    });
    closeAutomationRun(db, {
      runId: prevRun.id,
      status: "failed",
      error: "usage_limit_reached",
      now: 1_500,
    });
    db.prepare(`UPDATE automations SET next_run_at = 2000 WHERE id = ?`).run(
      automation.id,
    );

    const spawn = vi.fn();
    const bb = {
      log: makeLog(),
      realtime: { publish: vi.fn() },
      server: {
        loopbackBaseUrl: "http://127.0.0.1:0",
        experimental_dataDir: "/tmp",
      },
      sdk: {
        hosts: { list: vi.fn(async () => [{ status: "connected" }]) },
        projects: { get: vi.fn(), list: vi.fn() },
        plugins: {
          experimental_discoverRpc: vi.fn(async () => []),
          callRpc: vi.fn(),
        },
        threads: {
          get: vi.fn(async () => ({
            id: "thr_started_1",
            archivedAt: null,
            deletedAt: null,
            status: "error",
          })),
          send: vi.fn(),
          spawn,
          queue: { list: vi.fn(async () => []) },
          events: {
            list: vi.fn(async (args?: { types?: string[] }) => {
              if (args?.types?.includes("client/turn/requested")) {
                return [{ data: { requestId: "req_1" } }];
              }
              return [
                { type: "client/turn/requested" },
                { type: "turn/input/accepted" },
                { type: "provider/error" },
              ];
            }),
          },
        },
      },
    };

    const scriptRuns = createScriptRunScope();
    await sweepDueAutomations(
      bb as unknown as Parameters<typeof sweepDueAutomations>[0],
      db,
      {
        pluginDataDir: "/tmp",
        serverHostId: "host_local",
        scriptRuns,
        now: 100_000,
      },
    );

    expect(spawn).not.toHaveBeenCalled();
    const [latest] = listAutomationRuns(db, {
      automationId: automation.id,
      limit: 1,
    });
    expect(latest?.status).toBe("skipped");
    expect(latest?.skipReason).toContain("turn/input/accepted");
  });

  it("assessFailedThreadForFallback allows switch only on confirmed pre-execution refusal", async () => {
    const preExec = await assessFailedThreadForFallback({
      threadId: "thr_1",
      eventsList: vi.fn(async () => [
        { type: "client/turn/requested" },
        { type: "turn/rejected" },
      ]) as unknown as Parameters<
        typeof assessFailedThreadForFallback
      >[0]["eventsList"],
    });
    expect(preExec.safeToSwitchProvider).toBe(true);

    const afterStart = await assessFailedThreadForFallback({
      threadId: "thr_2",
      eventsList: vi.fn(async () => [
        { type: "client/turn/requested" },
        { type: "turn/input/accepted" },
      ]) as unknown as Parameters<
        typeof assessFailedThreadForFallback
      >[0]["eventsList"],
    });
    expect(afterStart.safeToSwitchProvider).toBe(false);
  });

  it("switches to fallback in sweep when previous thread failed BEFORE input acceptance and provider-retry declined", async () => {
    const db = createTestDb();
    const automation = createAutomation(db, {
      projectId: "__personal__",
      name: "Брифинг штаба GG",
      enabled: true,
      trigger: {
        triggerType: "schedule",
        cron: "0 9 * * 1-5",
        timezone: "UTC",
      },
      runMode: "agent",
      execution: {
        mode: "agent",
        prompt: "Собери брифинг",
        providerId: "acp-antigravity",
        model: "gemini-4-neon",
        reasoningLevel: "medium",
        permissionMode: "auto",
        environment: {
          type: "host",
          hostId: "host_local",
          workspace: { type: "personal" },
        },
        fallbackProviders: [{ providerId: "codex" }],
      },
      origin: "app",
      createdByThreadId: null,
      nextRunAt: 1_000,
    });

    const prevRun = createManualRun(db, {
      automationId: automation.id,
      runMode: "agent",
      now: 1_000,
    }).run;
    db.prepare(
      `UPDATE automation_runs SET trigger = 'schedule' WHERE id = ?`,
    ).run(prevRun.id);
    setAutomationRunThread(db, {
      runId: prevRun.id,
      threadId: "thr_rejected_1",
      providerId: "acp-antigravity",
      model: "gemini-4-neon",
    });
    closeAutomationRun(db, {
      runId: prevRun.id,
      status: "failed",
      error: "usage_limit_reached",
      now: 1_500,
    });
    db.prepare(`UPDATE automations SET next_run_at = 2000 WHERE id = ?`).run(
      automation.id,
    );

    const spawn = vi.fn(async () => ({
      id: "thr_codex_fallback_1",
      archivedAt: null,
      deletedAt: null,
      status: "starting" as const,
    }));

    const bb = {
      log: makeLog(),
      realtime: { publish: vi.fn() },
      server: {
        loopbackBaseUrl: "http://127.0.0.1:0",
        experimental_dataDir: "/tmp",
      },
      sdk: {
        hosts: { list: vi.fn(async () => [{ status: "connected" }]) },
        projects: { get: vi.fn(), list: vi.fn() },
        plugins: {
          experimental_discoverRpc: vi.fn(async () => []),
          callRpc: vi.fn(),
        },
        providers: {
          list: vi.fn(async () => [
            {
              id: "acp-antigravity",
              pluginId: "acp",
              displayName: "Antigravity",
              placement: "local" as const,
              available: true,
              capabilities: { permissionModes: ["auto" as const] },
            },
            {
              id: "codex",
              pluginId: "codex",
              displayName: "Codex",
              placement: "local" as const,
              available: true,
              capabilities: { permissionModes: ["full" as const] },
            },
          ]),
          models: vi.fn(async () => ({
            models: [{ model: "gpt-6.2-sol", isDefault: true }],
            selectedOnlyModels: [],
            modelLoadError: null,
          })),
        },
        threads: {
          get: vi.fn(async () => ({
            id: "thr_rejected_1",
            archivedAt: null,
            deletedAt: null,
            status: "error",
          })),
          send: vi.fn(),
          spawn,
          queue: { list: vi.fn(async () => []) },
          events: {
            list: vi.fn(async (args?: { types?: string[] }) => {
              if (args?.types?.includes("client/turn/requested")) {
                return [{ data: { requestId: "req_1" } }];
              }
              return [
                { type: "client/turn/requested" },
                { type: "turn/rejected" },
              ];
            }),
          },
        },
      },
    };

    const scriptRuns = createScriptRunScope();
    await sweepDueAutomations(
      bb as unknown as Parameters<typeof sweepDueAutomations>[0],
      db,
      {
        pluginDataDir: "/tmp",
        serverHostId: "host_local",
        scriptRuns,
        now: 100_000,
      },
    );

    expect(spawn).toHaveBeenCalledTimes(1);
    expect(spawn).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: "codex",
        model: "gpt-6.2-sol",
        permissionMode: "full",
      }),
    );
    const [latest] = listAutomationRuns(db, {
      automationId: automation.id,
      limit: 1,
    });
    expect(latest?.providerId).toBe("codex");
    expect(latest?.fallbackReason).toContain("usage_limit_reached");
  });
});
