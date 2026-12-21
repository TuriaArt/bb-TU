import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createConnection } from "../../src/connection.js";
import type { DbConnection } from "../../src/connection.js";
import { getThreadEventRewriteGeneration } from "../../src/data/event-rewrite-generation.js";
import { migrate } from "../../src/migrate.js";
import { noopNotifier } from "../../src/notifier.js";
import {
  compactOversizedCompletedItemEvents,
  dropDeferredLegacyTables,
  getDatabaseAutoVacuumMode,
  getDatabaseFreelistStats,
  getDatabaseMaintenanceActivity,
  isDatabaseMaintenanceIdle,
  listDeferredLegacyTables,
  runIncrementalVacuum,
} from "../../src/data/maintenance.js";
import {
  COMPLETED_EVENT_OUTPUT_RETENTION_MS,
  COMPLETED_EVENT_OUTPUT_TRUNCATION_THRESHOLD_CHARS,
} from "../../src/retained-event-output.js";
import { events, retainedEventOutputs } from "../../src/schema.js";
import { upsertHost } from "../../src/data/hosts.js";
import { createProject } from "../../src/data/projects.js";
import { createThread, markThreadDeleted } from "../../src/data/threads.js";
import { createMigratedConnection } from "../../src/testing.js";

import { getOwnerUserId } from "../../src/data/users.js";
const TEST_INCREMENTAL_VACUUM_MAX_PAGES = 128;

interface TempDatabasePath {
  dbPath: string;
  cleanup(): void;
}

interface ProjectNameRow {
  name: string;
}

const TEST_DEFERRED_LEGACY_TABLE_NAMES = [
  "client_turn_requests",
  "environment_operations",
  "host_daemon_command_attempts",
  "host_daemon_commands",
  "project_operations",
  "thread_operations",
];

function setup() {
  const db = createMigratedConnection();
  const host = upsertHost(db, noopNotifier, {
    name: "maintenance-host",
  });
  const { project } = createProject(db, noopNotifier, {
    name: "maintenance-project",
    source: { type: "local_path", hostId: host.id, path: "/tmp/project" },
  });
  return { db, host, project };
}

function createTempDatabasePath(): TempDatabasePath {
  const dir = mkdtempSync(join(tmpdir(), "bb-db-maintenance-"));
  return {
    cleanup(): void {
      rmSync(dir, { force: true, recursive: true });
    },
    dbPath: join(dir, "bb.db"),
  };
}

function quoteSqlIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function createDeferredLegacyTables(db: DbConnection): void {
  for (const tableName of TEST_DEFERRED_LEGACY_TABLE_NAMES) {
    db.$client
      .prepare(
        `CREATE TABLE ${quoteSqlIdentifier(tableName)} (id TEXT PRIMARY KEY)`,
      )
      .run();
  }
}

function readProjectName(
  db: DbConnection,
  projectId: string,
): string | undefined {
  return db.$client
    .prepare<[string], ProjectNameRow>("SELECT name FROM projects WHERE id = ?")
    .get(projectId)?.name;
}

describe("database maintenance", () => {
  it("detects active work that should block maintenance", () => {
    const { db, project } = setup();
    const idleActivity = getDatabaseMaintenanceActivity(db);
    expect(isDatabaseMaintenanceIdle(idleActivity)).toBe(true);

    const activeThread = createThread(db, noopNotifier, {
      createdByUserId: getOwnerUserId(db),
      projectId: project.id,
      providerId: "codex",
      status: "active",
    });
    const threadActivity = getDatabaseMaintenanceActivity(db);
    expect(threadActivity.activeThreadCount).toBe(1);
    expect(isDatabaseMaintenanceIdle(threadActivity)).toBe(false);

    markThreadDeleted(db, noopNotifier, { threadId: activeThread.id });
    expect(isDatabaseMaintenanceIdle(getDatabaseMaintenanceActivity(db))).toBe(
      true,
    );
  });

  it("drops deferred legacy queue tables without touching current data", () => {
    const { db, project } = setup();
    createDeferredLegacyTables(db);
    expect(listDeferredLegacyTables(db)).toEqual(
      [...TEST_DEFERRED_LEGACY_TABLE_NAMES].sort(),
    );

    const result = dropDeferredLegacyTables(db);

    expect(result.droppedTables).toEqual(
      [...TEST_DEFERRED_LEGACY_TABLE_NAMES].sort(),
    );
    expect(listDeferredLegacyTables(db)).toEqual([]);
    expect(readProjectName(db, project.id)).toBe("maintenance-project");
  });

  it("keeps fresh file-backed databases in incremental auto-vacuum mode after reopen", () => {
    const tempDatabase = createTempDatabasePath();
    try {
      const db = createConnection(tempDatabase.dbPath);
      try {
        migrate(db);
        expect(getDatabaseAutoVacuumMode(db.$client)).toBe("incremental");
      } finally {
        db.$client.close();
      }

      const reopenedDb = createConnection(tempDatabase.dbPath);
      try {
        migrate(reopenedDb);
        expect(getDatabaseAutoVacuumMode(reopenedDb.$client)).toBe("incremental");
      } finally {
        reopenedDb.$client.close();
      }
    } finally {
      tempDatabase.cleanup();
    }
  });

  it("reclaims freed pages incrementally without a full VACUUM", () => {
    const { db } = setup();
    expect(getDatabaseAutoVacuumMode(db.$client)).toBe("incremental");

    db.$client.exec(
      "CREATE TABLE scratch_blobs (id INTEGER PRIMARY KEY, blob TEXT)",
    );
    const insert = db.$client.prepare(
      "INSERT INTO scratch_blobs (blob) VALUES (?)",
    );
    const blob = "x".repeat(8 * 1024);
    const insertMany = db.$client.transaction((count: number) => {
      for (let index = 0; index < count; index += 1) {
        insert.run(blob);
      }
    });
    insertMany(3_000);
    db.$client.exec("DELETE FROM scratch_blobs");

    const before = getDatabaseFreelistStats(db.$client);
    expect(before.freelistCount).toBeGreaterThan(0);

    const preparedSql: string[] = [];
    const raw = db.$client;
    const originalPrepare = raw.prepare.bind(raw);
    Object.defineProperty(raw, "prepare", {
      configurable: true,
      value: (source: string) => {
        preparedSql.push(source);
        return originalPrepare(source);
      },
      writable: true,
    });
    let result: ReturnType<typeof runIncrementalVacuum>;
    try {
      result = runIncrementalVacuum(db.$client, {
        maxPages: TEST_INCREMENTAL_VACUUM_MAX_PAGES,
      });
    } finally {
      Object.defineProperty(raw, "prepare", {
        configurable: true,
        value: originalPrepare,
        writable: true,
      });
    }
    const reclaimedPages =
      result.before.freelistCount - result.after.freelistCount;

    expect(result.before.freelistCount).toBe(before.freelistCount);
    expect(result.after.freelistCount).toBeLessThan(before.freelistCount);
    expect(reclaimedPages).toBeLessThanOrEqual(
      TEST_INCREMENTAL_VACUUM_MAX_PAGES,
    );
    expect(getDatabaseFreelistStats(db.$client).freelistCount).toBeLessThan(
      before.freelistCount,
    );
    expect(preparedSql.some((source) => source.includes("dbstat"))).toBe(false);
    expect(getDatabaseAutoVacuumMode(db.$client)).toBe("incremental");
  });

  it("compacts oversized completed item outputs only when dryRun is false and preserves replay safety", () => {
    const { db, project } = setup();
    const now = 1_800_000_000_000;
    const oldCreatedAt = now - COMPLETED_EVENT_OUTPUT_RETENTION_MS - 60_000;
    const hugeOutput = "x".repeat(
      COMPLETED_EVENT_OUTPUT_TRUNCATION_THRESHOLD_CHARS + 8_192,
    );

    const idleThread = createThread(db, noopNotifier, {
      createdByUserId: getOwnerUserId(db),
      projectId: project.id,
      providerId: "codex",
      status: "idle",
    });
    const activeThread = createThread(db, noopNotifier, {
      createdByUserId: getOwnerUserId(db),
      projectId: project.id,
      providerId: "codex",
      status: "active",
    });

    const insertCompleted = (args: {
      createdAt: number;
      data: string;
      id: string;
      itemKind: "agentMessage" | "commandExecution";
      sequence: number;
      threadId: string;
    }) => {
      db.insert(events)
        .values({
          id: args.id,
          threadId: args.threadId,
          turnId: "turn-1",
          itemId: `${args.id}-item`,
          sequence: args.sequence,
          type: "item/completed",
          itemKind: args.itemKind,
          scopeKind: "turn",
          data: args.data,
          createdAt: args.createdAt,
        })
        .run();
    };

    const commandPayload = JSON.stringify({
      item: {
        type: "commandExecution",
        id: "cmd-1",
        command: "cat big.log",
        cwd: "/tmp",
        status: "completed",
        approvalStatus: "none",
        aggregatedOutput: hugeOutput,
      },
    });
    const latestPayload = JSON.stringify({
      item: {
        type: "commandExecution",
        id: "cmd-latest",
        command: "tail big.log",
        cwd: "/tmp",
        status: "completed",
        approvalStatus: "none",
        aggregatedOutput: hugeOutput,
      },
    });
    const messagePayload = JSON.stringify({
      item: {
        type: "agentMessage",
        id: "msg-1",
        text: hugeOutput,
      },
    });

    // Eligible historical commandExecution output (followed by a later event).
    insertCompleted({
      id: "ev-compact",
      threadId: idleThread.id,
      sequence: 1,
      itemKind: "commandExecution",
      data: commandPayload,
      createdAt: oldCreatedAt,
    });
    // Conversation text must never be touched.
    insertCompleted({
      id: "ev-agent-msg",
      threadId: idleThread.id,
      sequence: 2,
      itemKind: "agentMessage",
      data: messagePayload,
      createdAt: oldCreatedAt,
    });
    // Latest event in thread must be skipped.
    insertCompleted({
      id: "ev-latest",
      threadId: idleThread.id,
      sequence: 3,
      itemKind: "commandExecution",
      data: latestPayload,
      createdAt: oldCreatedAt,
    });
    // Active thread must be skipped.
    insertCompleted({
      id: "ev-active",
      threadId: activeThread.id,
      sequence: 1,
      itemKind: "commandExecution",
      data: commandPayload,
      createdAt: oldCreatedAt,
    });
    insertCompleted({
      id: "ev-active-tail",
      threadId: activeThread.id,
      sequence: 2,
      itemKind: "agentMessage",
      data: JSON.stringify({ item: { type: "agentMessage", id: "m2", text: "ok" } }),
      createdAt: oldCreatedAt,
    });

    // Default call is dryRun: true and mutates nothing.
    const dryRun = compactOversizedCompletedItemEvents(db, { now });
    expect(dryRun.dryRun).toBe(true);
    expect(dryRun.scanned).toBe(3);
    expect(dryRun.eligible).toBe(1);
    expect(dryRun.compacted).toBe(0);
    expect(dryRun.skipped).toEqual({
      activeThread: 1,
      latestEvent: 1,
      unchanged: 0,
    });
    expect(dryRun.bytesSaved).toBeGreaterThan(
      COMPLETED_EVENT_OUTPUT_TRUNCATION_THRESHOLD_CHARS,
    );
    const unchangedRow = db
      .select({ data: events.data })
      .from(events)
      .where(eq(events.id, "ev-compact"))
      .get();
    expect(unchangedRow?.data).toBe(commandPayload);

    const beforeGeneration = getThreadEventRewriteGeneration(idleThread.id);
    const applied = compactOversizedCompletedItemEvents(db, {
      dryRun: false,
      now,
      vacuum: true,
    });
    expect(applied.dryRun).toBe(false);
    expect(applied.compacted).toBe(1);
    expect(applied.retainedOutputsWritten).toBe(0);
    expect(applied.touchedThreadIds).toEqual([idleThread.id]);
    expect(applied.bytesSaved).toBe(dryRun.bytesSaved);
    expect(getThreadEventRewriteGeneration(idleThread.id)).toBe(
      beforeGeneration + 1,
    );

    const compactedRow = db
      .select({ data: events.data })
      .from(events)
      .where(eq(events.id, "ev-compact"))
      .get();
    const parsed = JSON.parse(compactedRow?.data ?? "{}") as {
      item: {
        aggregatedOutput: string;
        truncation?: {
          aggregatedOutput?: { originalLength: number; truncatedAt: number };
        };
      };
    };
    expect(parsed.item.aggregatedOutput.length).toBeLessThan(
      hugeOutput.length,
    );
    expect(parsed.item.truncation?.aggregatedOutput?.originalLength).toBe(
      hugeOutput.length,
    );
    expect(parsed.item.truncation?.aggregatedOutput?.truncatedAt).toBe(
      oldCreatedAt + COMPLETED_EVENT_OUTPUT_RETENTION_MS,
    );

    // Unrelated / protected rows remain intact.
    expect(
      db.select({ data: events.data }).from(events).where(eq(events.id, "ev-agent-msg")).get()?.data,
    ).toBe(messagePayload);
    expect(
      db.select({ data: events.data }).from(events).where(eq(events.id, "ev-latest")).get()?.data,
    ).toBe(latestPayload);
    expect(
      db.select({ data: events.data }).from(events).where(eq(events.id, "ev-active")).get()?.data,
    ).toBe(commandPayload);
    expect(db.select().from(retainedEventOutputs).all()).toHaveLength(0);

    // Running again is a no-op because the compacted row is now below threshold.
    const secondPass = compactOversizedCompletedItemEvents(db, {
      dryRun: false,
      now,
    });
    expect(secondPass.compacted).toBe(0);
  });

  it("retains full output in retained_event_outputs when event is within retention window", () => {
    const { db, project } = setup();
    const now = 1_800_000_000_000;
    const recentCreatedAt = now - 60_000;
    const hugeOutput = "y".repeat(
      COMPLETED_EVENT_OUTPUT_TRUNCATION_THRESHOLD_CHARS + 4_096,
    );
    const thread = createThread(db, noopNotifier, {
      createdByUserId: getOwnerUserId(db),
      projectId: project.id,
      providerId: "codex",
      status: "idle",
    });

    db.insert(events)
      .values([
        {
          id: "ev-recent",
          threadId: thread.id,
          turnId: "turn-1",
          itemId: "cmd-recent",
          sequence: 1,
          type: "item/completed",
          itemKind: "commandExecution",
          scopeKind: "turn",
          data: JSON.stringify({
            item: {
              type: "commandExecution",
              id: "cmd-recent",
              command: "cat recent.log",
              cwd: "/tmp",
              status: "completed",
              approvalStatus: "none",
              aggregatedOutput: hugeOutput,
            },
          }),
          createdAt: recentCreatedAt,
        },
        {
          id: "ev-recent-tail",
          threadId: thread.id,
          turnId: "turn-1",
          itemId: "msg-tail",
          sequence: 2,
          type: "item/completed",
          itemKind: "agentMessage",
          scopeKind: "turn",
          data: JSON.stringify({
            item: { type: "agentMessage", id: "msg-tail", text: "done" },
          }),
          createdAt: recentCreatedAt,
        },
      ])
      .run();

    const result = compactOversizedCompletedItemEvents(db, {
      dryRun: false,
      minAgeMs: 0,
      now,
    });
    expect(result.compacted).toBe(1);
    expect(result.retainedOutputsWritten).toBe(1);
    const retained = db
      .select()
      .from(retainedEventOutputs)
      .where(eq(retainedEventOutputs.eventId, "ev-recent"))
      .get();
    expect(retained?.outputPath).toBe("aggregatedOutput");
    expect(retained?.expiresAt).toBe(
      recentCreatedAt + COMPLETED_EVENT_OUTPUT_RETENTION_MS,
    );
  });
});
