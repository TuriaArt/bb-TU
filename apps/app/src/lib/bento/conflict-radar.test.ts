// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import {
  CONFLICT_RADAR_REFETCH_INTERVAL_MS,
  detectProjectConflicts,
  normalizeConflictPath,
  selectMonitoredEnvironmentIds,
  type ConflictRadarThread,
} from "./conflict-radar";

function makeThread(
  overrides: Partial<ConflictRadarThread> & { id: string },
): ConflictRadarThread {
  return {
    title: `Thread ${overrides.id}`,
    status: "idle",
    environmentId: "env-1",
    updatedAt: 1_700_000_000_000,
    archivedAt: null,
    ...overrides,
  };
}

describe("conflict-radar", () => {
  it("normalizes ./ prefixes and Windows backslashes", () => {
    expect(normalizeConflictPath("./src\\lib\\foo.ts")).toBe("src/lib/foo.ts");
    expect(normalizeConflictPath("././packages/domain/index.ts")).toBe(
      "packages/domain/index.ts",
    );
  });

  it("detects file-overlap across two environments with high vs medium severity and ignores non-overlapping files", () => {
    const threads = [
      makeThread({
        id: "thr-active",
        status: "active",
        environmentId: "env-a",
        updatedAt: 200,
      }),
      makeThread({
        id: "thr-idle-b",
        status: "idle",
        environmentId: "env-b",
        updatedAt: 150,
      }),
      makeThread({
        id: "thr-idle-c",
        status: "idle",
        environmentId: "env-c",
        updatedAt: 100,
      }),
    ];

    const changedFilesByEnv = {
      "env-a": ["./src/shared.ts", "src/only-a.ts"],
      "env-b": ["src\\shared.ts", "src/merge-only.ts", "src/only-b.ts"],
      "env-c": ["./src/merge-only.ts", "src/only-c.ts"],
    };

    const report = detectProjectConflicts(threads, changedFilesByEnv);

    expect(report.sharedEnvironmentRisks).toEqual([]);
    expect(report.fileConflicts).toHaveLength(2);
    expect(report.totalRiskCount).toBe(2);
    expect(report.highRiskCount).toBe(1);

    const [first, second] = report.fileConflicts;
    expect(first?.path).toBe("src/shared.ts");
    expect(first?.severity).toBe("high");
    expect(first?.environmentIds).toEqual(["env-a", "env-b"]);
    expect(first?.threads.map((t) => t.id)).toEqual([
      "thr-active",
      "thr-idle-b",
    ]);

    expect(second?.path).toBe("src/merge-only.ts");
    expect(second?.severity).toBe("medium");
    expect(second?.environmentIds).toEqual(["env-b", "env-c"]);
  });

  it("does not report file-overlap when the same file is only listed twice in one environment", () => {
    const threads = [
      makeThread({ id: "thr-1", status: "idle", environmentId: "env-1" }),
      makeThread({ id: "thr-2", status: "idle", environmentId: "env-1" }),
    ];

    const report = detectProjectConflicts(threads, {
      "env-1": ["./src/index.ts", "src/index.ts"],
    });

    expect(report.fileConflicts).toEqual([]);
    expect(report.sharedEnvironmentRisks).toEqual([]);
    expect(report.totalRiskCount).toBe(0);
  });

  it("detects shared-environment when >= 2 active/starting threads share one environmentId, and ignores idle threads", () => {
    const threads = [
      makeThread({
        id: "thr-active-1",
        status: "active",
        environmentId: "env-shared",
        updatedAt: 300,
      }),
      makeThread({
        id: "thr-starting-2",
        status: "starting",
        environmentId: "env-shared",
        updatedAt: 200,
      }),
      makeThread({
        id: "thr-idle-in-shared",
        status: "idle",
        environmentId: "env-shared",
        updatedAt: 100,
      }),
      makeThread({
        id: "thr-idle-a",
        status: "idle",
        environmentId: "env-idle-only",
        updatedAt: 400,
      }),
      makeThread({
        id: "thr-idle-b",
        status: "idle",
        environmentId: "env-idle-only",
        updatedAt: 350,
      }),
      makeThread({
        id: "thr-archived",
        status: "active",
        environmentId: "env-idle-only",
        updatedAt: 500,
        archivedAt: 999,
      }),
    ];

    const report = detectProjectConflicts(threads, {});

    expect(report.sharedEnvironmentRisks).toHaveLength(1);
    expect(report.sharedEnvironmentRisks[0]).toMatchObject({
      kind: "shared-environment",
      environmentId: "env-shared",
      severity: "high",
    });
    expect(report.sharedEnvironmentRisks[0]?.threads.map((t) => t.id)).toEqual([
      "thr-active-1",
      "thr-starting-2",
    ]);
    expect(report.totalRiskCount).toBe(1);
    expect(report.highRiskCount).toBe(1);
  });

  it("prioritizes active/starting environments and caps monitored environments at 8", () => {
    const threads: ConflictRadarThread[] = Array.from(
      { length: 10 },
      (_, index) =>
        makeThread({
          id: `thr-${index}`,
          status: index === 9 ? "active" : "idle",
          environmentId: `env-${index}`,
          updatedAt: index * 10,
        }),
    );

    const selected = selectMonitoredEnvironmentIds(threads);
    expect(selected).toHaveLength(8);
    expect(selected[0]).toBe("env-9");
    expect(selected).not.toContain("env-0");
    expect(selected).not.toContain("env-1");
  });

  it("uses a 60s foreground polling interval", () => {
    expect(CONFLICT_RADAR_REFETCH_INTERVAL_MS).toBe(60_000);
  });
});
