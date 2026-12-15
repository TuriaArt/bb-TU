import { appendFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findBuiltinWorkspaceBlueprint } from "@bb/domain/bento";
import type { BbSdk } from "@bb/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyWorkspaceBlueprint,
  exportWorkspaceBlueprint,
} from "./bento-blueprints.js";
import { scaffoldCustomBentoWidget } from "./bento-extensions.js";

let tempDir = "";

function createMockSdk() {
  const preferences: Record<string, { revision: number; value: unknown }> = {
    "bento.layouts": { revision: 1, value: {} },
    "bento.projectPresets": { revision: 1, value: {} },
  };

  const setPreference = vi.fn(
    async ({
      key,
      expectedRevision,
      value,
    }: {
      key: string;
      expectedRevision: number;
      value: unknown;
    }) => {
      const current = preferences[key]!;
      if (current.revision !== expectedRevision) {
        throw new Error("Revision mismatch");
      }
      preferences[key] = { revision: current.revision + 1, value };
      return preferences[key];
    },
  );

  const callRpc = vi.fn(
    async ({
      pluginId,
      method,
      input,
    }: {
      pluginId: string;
      method: string;
      input?: unknown;
    }) => {
      if (pluginId === "bb--mcp-gateway" && method === "connections.list") {
        return {
          connections: [{ id: "conn_gh", name: "github" }],
          projects: [],
        };
      }
      if (pluginId === "bb--mcp-gateway" && method === "access.project") {
        return {
          project: { id: "proj_1", name: "Demo" },
          connections: [
            { id: "conn_gh", name: "github", on: true },
            { id: "conn_sl", name: "slack", on: false },
          ],
        };
      }
      if (pluginId === "custom-instructions" && method === "listRoles") {
        return {
          roles: [
            {
              id: "developer",
              name: "Разработчик",
              tagline: "Builtin",
              icon: "Code",
              instructions: "",
              skills: [],
              providerId: null,
              modelId: null,
              builtin: true,
            },
            {
              id: "sprint-architect",
              name: "Архитектор спринта",
              tagline: "Контракты и ревью",
              icon: "Layers",
              instructions: "Проверяй .bb/decisions.md",
              skills: ["tasks"],
              providerId: null,
              modelId: null,
              builtin: false,
            },
          ],
        };
      }
      if (pluginId === "custom-instructions" && method === "getProjectMemory") {
        return {
          goal: "Собрать MVP",
          phase: "Этап 2 — Реализация",
        };
      }
      return { ok: true, input };
    },
  );

  const sdk = {
    system: {
      uiPreferences: {
        list: vi.fn(async () => ({ preferences })),
        set: setPreference,
      },
    },
    plugins: {
      list: vi.fn(async () => ({ plugins: [] })),
      callRpc,
    },
  } as unknown as BbSdk;

  return { sdk, preferences, setPreference, callRpc };
}

describe("bento blueprints CLI & widget scaffolder", () => {
  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "bb-blueprint-test-"));
  });

  afterEach(() => {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  it("scaffolds a custom widget idempotently without try/finally", async () => {
    const first = await scaffoldCustomBentoWidget({
      id: "sprint-pulse",
      template: "kpi-pulse",
      title: "Пульс спринта",
      description: "Метрики спринта",
      scopes: ["project"],
      projectIds: ["proj_1"],
      mobilePriority: 1,
      dir: tempDir,
      install: false,
    });

    expect(first.widgetId).toBe("plugin:user-bento-widgets:sprint-pulse");
    expect(first.indexUpdated).toBe(true);
    expect(first.built).toBe(false);

    const widgetSource = readFileSync(first.filePath, "utf8");
    expect(widgetSource).toContain("var(--surface-raised)");
    expect(widgetSource).toContain("height === 1");
    expect(widgetSource).not.toContain("try {");
    expect(widgetSource).not.toContain("finally {");

    const indexPath = join(tempDir, "widgets", "index.ts");
    const indexAfterFirst = readFileSync(indexPath, "utf8");
    expect(indexAfterFirst).toContain(
      'import { sprintPulseWidget } from "./sprint-pulse.js";',
    );

    appendFileSync(first.filePath, "\nexport const custom = true;\n");
    const second = await scaffoldCustomBentoWidget({
      id: "sprint-pulse",
      template: "kpi-pulse",
      title: "Пульс спринта",
      description: "Метрики спринта",
      scopes: ["project"],
      dir: tempDir,
      install: false,
    });

    expect(readFileSync(first.filePath, "utf8")).toContain(
      "export const custom",
    );
    await scaffoldCustomBentoWidget({
      id: "sprint-pulse",
      template: "kpi-pulse",
      title: "Пульс",
      scopes: ["project"],
      dir: tempDir,
      install: false,
      projectIds: ["proj_2", "proj_1"],
    });
    const merged = readFileSync(first.filePath, "utf8");
    expect(merged).toContain('projectIds: ["proj_1","proj_2"]');
    expect(merged).toContain("export const custom");
    expect(second.indexUpdated).toBe(false);
    const indexAfterSecond = readFileSync(indexPath, "utf8");
    expect(indexAfterSecond).toBe(indexAfterFirst);
  });

  it("supports apply --dry-run without mutating preferences or RPC state", async () => {
    const { sdk, setPreference, callRpc } = createMockSdk();
    const bp = findBuiltinWorkspaceBlueprint("fullstack-engineering")!;

    const report = await applyWorkspaceBlueprint(sdk, bp, {
      projectId: "proj_1",
      withWidget: true,
      dryRun: true,
    });

    expect(report.dryRun).toBe(true);
    expect(report.layout.applied).toBe(false);
    expect(report.roles.status).toBe("planned");
    expect(report.memory.status).toBe("planned");
    expect(report.mcp.status).toBe("planned");
    expect(report.mcp.enabledConnections).toEqual(["conn_gh"]);
    expect(report.recommendations.mcp).toEqual(["linear"]);
    expect(report.customWidget.status).toBe("planned");
    expect(setPreference).not.toHaveBeenCalled();
    expect(callRpc).toHaveBeenCalledTimes(1);
  });

  it("applies layout, roles, memory, matched MCP, and scaffolded widget", async () => {
    const { sdk, preferences, setPreference, callRpc } = createMockSdk();
    const bp = findBuiltinWorkspaceBlueprint("fullstack-engineering")!;

    const report = await applyWorkspaceBlueprint(
      sdk,
      bp,
      {
        projectId: "proj_1",
        withWidget: true,
        dir: tempDir,
      },
      {
        scaffoldWidget: async (opts) =>
          scaffoldCustomBentoWidget({ ...opts, install: false }),
      },
    );

    expect(report.dryRun).toBe(false);
    expect(report.layout.applied).toBe(true);
    expect(setPreference).toHaveBeenCalledTimes(2);
    expect(
      (preferences["bento.projectPresets"]!.value as Record<string, string>)
        .proj_1,
    ).toBe("code");
    expect(report.roles.status).toBe("applied");
    expect(report.roles.savedIds).toEqual([
      "sprint-architect",
      "sprint-reviewer",
      "sprint-engineer",
    ]);
    expect(report.memory.status).toBe("applied");
    expect(report.mcp.enabledConnections).toEqual(["conn_gh"]);
    expect(report.recommendations.mcp).toEqual(["linear"]);
    expect(report.customWidget.status).toBe("scaffolded");
    expect(callRpc).toHaveBeenCalledWith(
      expect.objectContaining({
        pluginId: "bb--mcp-gateway",
        method: "access.setProject",
        input: { projectId: "proj_1", connection: "conn_gh", override: "on" },
      }),
    );
  });

  it("exports current project state into a valid blueprint", async () => {
    const { sdk, preferences } = createMockSdk();
    preferences["bento.projectPresets"]!.value = { proj_1: "ops" };
    preferences["bento.layouts"]!.value = {
      "project:proj_1": {
        desktop: [
          {
            id: "t1",
            widgetId: "project-orchestrator",
            x: 1,
            y: 1,
            w: 5,
            h: 2,
            order: 0,
          },
          {
            id: "t2",
            widgetId: "plugin:user-bento-widgets:sprint-pulse",
            x: 1,
            y: 3,
            w: 4,
            h: 2,
            order: 1,
          },
        ],
      },
    };

    const exported = await exportWorkspaceBlueprint(sdk, {
      projectId: "proj_1",
      id: "demo-export",
      name: "Demo Export",
    });

    expect(exported.id).toBe("demo-export");
    expect(exported.preset).toBe("ops");
    expect(exported.extraWidgets).toEqual([
      {
        widgetId: "plugin:user-bento-widgets:sprint-pulse",
        wDesktop: 4,
        h: 2,
      },
    ]);
    expect(exported.roles.map((role) => role.id)).toEqual(["sprint-architect"]);
    expect(exported.mcp.recommendedServers).toEqual(["github"]);
    expect(exported.memoryTemplate).toEqual({
      goal: "Собрать MVP",
      phase: "Этап 2 — Реализация",
    });
  });
});
