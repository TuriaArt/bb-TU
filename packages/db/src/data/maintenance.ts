import type { ThreadEventItemType } from "@bb/domain";
import type Database from "better-sqlite3";
import { and, count, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { DbConnection } from "../connection.js";
import {
  COMPLETED_EVENT_OUTPUT_RETENTION_MS,
  COMPLETED_EVENT_OUTPUT_TRUNCATION_THRESHOLD_CHARS,
  RETAINED_EVENT_OUTPUT_TARGETS,
} from "../retained-event-output.js";
import {
  environments,
  events,
  pendingInteractions,
  projects,
  threads,
} from "../schema.js";
import { bumpThreadEventRewriteGeneration } from "./event-rewrite-generation.js";
import {
  insertPreparedRetainedEventOutput,
  prepareCompletedEventOutputData,
} from "./retained-event-outputs.js";

export const DATABASE_INCREMENTAL_VACUUM_MIN_FREELIST_PAGES = 1_024;
export const DATABASE_INCREMENTAL_VACUUM_MAX_PAGES = 20_000;
export const DATABASE_MAINTENANCE_BUSY_TIMEOUT_MS = 100;

export const ACTIVE_THREAD_STATUSES = ["active", "starting"] as const;
export const ACTIVE_PENDING_INTERACTION_STATUSES = [
  "pending",
  "resolving",
] as const;

interface CountRow {
  value: number;
}

interface PageCountRow {
  page_count: number;
}

interface PageSizeRow {
  page_size: number;
}

interface FreelistCountRow {
  freelist_count: number;
}

interface BusyTimeoutRow {
  timeout: number;
}

interface ForeignKeysRow {
  foreign_keys: number;
}

interface SqliteTableNameRow {
  name: string;
}

export interface DatabaseMaintenanceActivity {
  activeEnvironmentProvisioningCount: number;
  activePendingInteractionCount: number;
  activeProjectDeletionCount: number;
  activeThreadCount: number;
  activeThreadProvisioningCount: number;
}

export interface DatabaseFreelistStats {
  databaseBytes: number;
  freelistBytes: number;
  freelistCount: number;
  pageCount: number;
  pageSize: number;
}

export interface DatabaseIncrementalVacuumDecisionArgs {
  minFreelistPages: number;
  stats: DatabaseFreelistStats;
}

export interface IncrementalVacuumResult {
  after: DatabaseFreelistStats;
  before: DatabaseFreelistStats;
}

export interface RunIncrementalVacuumArgs {
  maxPages: number;
}

export interface DropDeferredLegacyTablesResult {
  droppedTables: string[];
}

interface RunWithMaintenanceBusyTimeoutArgs<TValue> {
  client: Database.Database;
  work: () => TValue;
}

const DEFERRED_LEGACY_TABLE_NAMES = [
  "client_turn_requests",
  "environment_operations",
  "host_daemon_command_attempts",
  "host_daemon_commands",
  "project_operations",
  "thread_operations",
] as const;
const DEFERRED_LEGACY_TABLE_NAME_SET = new Set<string>(
  DEFERRED_LEGACY_TABLE_NAMES,
);
const DEFERRED_LEGACY_TABLE_NAME_LIST_SQL = DEFERRED_LEGACY_TABLE_NAMES.map(
  quoteSqlString,
).join(", ");

function quoteSqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

function quoteSqlIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function countValue(row: CountRow | undefined): number {
  return row?.value ?? 0;
}

function readPageCount(client: Database.Database): number {
  return (
    client.prepare<[], PageCountRow>("PRAGMA page_count").get()
      ?.page_count ?? 0
  );
}

function readPageSize(client: Database.Database): number {
  return (
    client.prepare<[], PageSizeRow>("PRAGMA page_size").get()?.page_size ??
    0
  );
}

function readFreelistCount(client: Database.Database): number {
  return (
    client
      .prepare<[], FreelistCountRow>("PRAGMA freelist_count")
      .get()?.freelist_count ?? 0
  );
}

function readBusyTimeoutMs(client: Database.Database): number {
  return (
    client.prepare<[], BusyTimeoutRow>("PRAGMA busy_timeout").get()
      ?.timeout ?? 0
  );
}

function readForeignKeysEnabled(client: Database.Database): boolean {
  return (
    client.prepare<[], ForeignKeysRow>("PRAGMA foreign_keys").get()
      ?.foreign_keys === 1
  );
}

function runWithMaintenanceBusyTimeout<TValue>(
  args: RunWithMaintenanceBusyTimeoutArgs<TValue>,
): TValue {
  const originalBusyTimeoutMs = readBusyTimeoutMs(args.client);
  args.client.exec(
    `PRAGMA busy_timeout = ${DATABASE_MAINTENANCE_BUSY_TIMEOUT_MS}`,
  );
  try {
    return args.work();
  } finally {
    args.client.exec(`PRAGMA busy_timeout = ${originalBusyTimeoutMs}`);
  }
}

export function getDatabaseMaintenanceActivity(
  db: DbConnection,
): DatabaseMaintenanceActivity {
  const activeThreadCount = countValue(
    db
      .select({ value: count() })
      .from(threads)
      .where(
        and(
          inArray(threads.status, [...ACTIVE_THREAD_STATUSES]),
          isNull(threads.deletedAt),
        ),
      )
      .get(),
  );
  const activeProjectDeletionCount = countValue(
    db
      .select({ value: count() })
      .from(projects)
      .where(isNotNull(projects.deletedAt))
      .get(),
  );
  const activeEnvironmentProvisioningCount = countValue(
    db
      .select({ value: count() })
      .from(environments)
      .where(eq(environments.status, "provisioning"))
      .get(),
  );
  const activeThreadProvisioningCount = countValue(
    db
      .select({ value: count() })
      .from(threads)
      .where(eq(threads.status, "starting"))
      .get(),
  );
  const activePendingInteractionCount = countValue(
    db
      .select({ value: count() })
      .from(pendingInteractions)
      .where(
        inArray(pendingInteractions.status, [
          ...ACTIVE_PENDING_INTERACTION_STATUSES,
        ]),
      )
      .get(),
  );

  return {
    activeEnvironmentProvisioningCount,
    activePendingInteractionCount,
    activeProjectDeletionCount,
    activeThreadCount,
    activeThreadProvisioningCount,
  };
}

export function isDatabaseMaintenanceIdle(
  activity: DatabaseMaintenanceActivity,
): boolean {
  return (
    activity.activeEnvironmentProvisioningCount === 0 &&
    activity.activePendingInteractionCount === 0 &&
    activity.activeProjectDeletionCount === 0 &&
    activity.activeThreadCount === 0 &&
    activity.activeThreadProvisioningCount === 0
  );
}

export function listDeferredLegacyTables(db: DbConnection): string[] {
  return db.$client
    .prepare<[], SqliteTableNameRow>(
      `
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
          AND name IN (${DEFERRED_LEGACY_TABLE_NAME_LIST_SQL})
        ORDER BY name
      `,
    )
    .all()
    .map((row) => row.name)
    .filter((name) => DEFERRED_LEGACY_TABLE_NAME_SET.has(name));
}

export function dropDeferredLegacyTables(
  db: DbConnection,
): DropDeferredLegacyTablesResult {
  return runWithMaintenanceBusyTimeout({
    client: db.$client,
    work: () => {
      const droppedTables = listDeferredLegacyTables(db);
      if (droppedTables.length === 0) {
        return { droppedTables };
      }

      const foreignKeysEnabled = readForeignKeysEnabled(db.$client);
      db.$client.pragma("foreign_keys = OFF");
      try {
        for (const tableName of droppedTables) {
          db.$client.prepare(
            `DROP TABLE IF EXISTS ${quoteSqlIdentifier(tableName)}`,
          ).run();
        }
      } finally {
        db.$client.pragma(
          `foreign_keys = ${foreignKeysEnabled ? "ON" : "OFF"}`,
        );
      }

      return { droppedTables };
    },
  });
}

export function getDatabaseFreelistStats(
  client: Database.Database,
): DatabaseFreelistStats {
  const pageCount = readPageCount(client);
  const pageSize = readPageSize(client);
  const freelistCount = readFreelistCount(client);
  const databaseBytes = pageCount * pageSize;
  const freelistBytes = freelistCount * pageSize;

  return {
    databaseBytes,
    freelistBytes,
    freelistCount,
    pageCount,
    pageSize,
  };
}

export function shouldRunIncrementalVacuum(
  args: DatabaseIncrementalVacuumDecisionArgs,
): boolean {
  return args.stats.freelistCount >= args.minFreelistPages;
}

export type DatabaseAutoVacuumMode = "none" | "full" | "incremental";

interface AutoVacuumModeRow {
  auto_vacuum: number;
}

export function getDatabaseAutoVacuumMode(
  client: Database.Database,
): DatabaseAutoVacuumMode {
  const mode =
    client
      .prepare<[], AutoVacuumModeRow>("PRAGMA auto_vacuum")
      .get()?.auto_vacuum ?? 0;
  switch (mode) {
    case 1:
      return "full";
    case 2:
      return "incremental";
    default:
      return "none";
  }
}

export function runIncrementalVacuum(
  client: Database.Database,
  args: RunIncrementalVacuumArgs,
): IncrementalVacuumResult {
  return runWithMaintenanceBusyTimeout({
    client,
    work: () => {
      const before = getDatabaseFreelistStats(client);

      client.exec(`PRAGMA incremental_vacuum(${args.maxPages})`);

      return {
        after: getDatabaseFreelistStats(client),
        before,
      };
    },
  });
}

const COMPACTABLE_COMPLETED_ITEM_KINDS: readonly ThreadEventItemType[] = [
  ...RETAINED_EVENT_OUTPUT_TARGETS.map((target) => target.itemKind),
  "fileChange",
];

export interface CompactOversizedCompletedItemEventsOptions {
  /** Preview without modifying the database. Defaults to true. */
  dryRun?: boolean;
  /** Minimum age in ms before a completed item event is eligible. Defaults to 7 days. */
  minAgeMs?: number;
  /** Maximum oversized candidate rows inspected in this call. Defaults to 200. */
  limit?: number;
  /** Reference epoch timestamp in ms. Defaults to Date.now(). */
  now?: number;
  /** Run PRAGMA incremental_vacuum after apply when auto_vacuum=incremental. Defaults to false. */
  vacuum?: boolean;
  /** Max freelist pages to reclaim when vacuum is true. Defaults to DATABASE_INCREMENTAL_VACUUM_MAX_PAGES. */
  vacuumMaxPages?: number;
}

export interface CompactOversizedCompletedItemEventsResult {
  dryRun: boolean;
  scanned: number;
  eligible: number;
  compacted: number;
  skipped: {
    activeThread: number;
    latestEvent: number;
    unchanged: number;
  };
  bytesBefore: number;
  bytesAfter: number;
  bytesSaved: number;
  retainedOutputsWritten: number;
  touchedThreadIds: string[];
  vacuum: IncrementalVacuumResult | null;
}

/**
 * Opt-in maintenance helper that compacts oversized historical `item/completed`
 * outputs (> 32 KiB) using BB's canonical `item.truncation` format.
 *
 * Safety guarantees:
 * - Defaults to `dryRun: true` and is never wired into startup or automatic sweeps.
 * - Only targets `RETAINED_EVENT_OUTPUT_TARGETS` and `fileChange` via
 *   `prepareCompletedEventOutputData`; never touches `agentMessage`, `userMessage`,
 *   `reasoning`, `plan`, `toolCall.arguments`, or deletes any event rows.
 * - Skips active/starting threads, threads with active pending interactions, and
 *   each thread's latest event row.
 * - Writes full output to `retained_event_outputs` only if its 7-day retention
 *   window has not yet expired relative to `now`.
 * - Bumps `event-rewrite-generation` for every modified thread.
 */
export function compactOversizedCompletedItemEvents(
  db: DbConnection,
  options: CompactOversizedCompletedItemEventsOptions = {},
): CompactOversizedCompletedItemEventsResult {
  const dryRun = options.dryRun ?? true;
  const now = options.now ?? Date.now();
  const minAgeMs = options.minAgeMs ?? COMPLETED_EVENT_OUTPUT_RETENTION_MS;
  const limit = Math.max(0, Math.floor(options.limit ?? 200));
  const vacuum = options.vacuum ?? false;
  const vacuumMaxPages =
    options.vacuumMaxPages ?? DATABASE_INCREMENTAL_VACUUM_MAX_PAGES;

  const empty: CompactOversizedCompletedItemEventsResult = {
    dryRun,
    scanned: 0,
    eligible: 0,
    compacted: 0,
    skipped: { activeThread: 0, latestEvent: 0, unchanged: 0 },
    bytesBefore: 0,
    bytesAfter: 0,
    bytesSaved: 0,
    retainedOutputsWritten: 0,
    touchedThreadIds: [],
    vacuum: null,
  };
  if (limit === 0) return empty;

  const cutoff = now - Math.max(0, minAgeMs);
  const candidates = db
    .select({
      createdAt: events.createdAt,
      data: events.data,
      id: events.id,
      itemKind: events.itemKind,
      sequence: events.sequence,
      threadId: events.threadId,
    })
    .from(events)
    .where(
      and(
        eq(events.type, "item/completed"),
        inArray(events.itemKind, [...COMPACTABLE_COMPLETED_ITEM_KINDS]),
        lte(events.createdAt, cutoff),
        sql`octet_length(${events.data}) > ${COMPLETED_EVENT_OUTPUT_TRUNCATION_THRESHOLD_CHARS}`,
      ),
    )
    .orderBy(events.createdAt, events.id)
    .limit(limit)
    .all();

  if (candidates.length === 0) return empty;

  const candidateThreadIds = [...new Set(candidates.map((row) => row.threadId))];
  const activeThreadIds = new Set<string>([
    ...db
      .select({ id: threads.id })
      .from(threads)
      .where(
        and(
          inArray(threads.id, candidateThreadIds),
          inArray(threads.status, [...ACTIVE_THREAD_STATUSES]),
        ),
      )
      .all()
      .map((row) => row.id),
    ...db
      .select({ threadId: pendingInteractions.threadId })
      .from(pendingInteractions)
      .where(
        and(
          inArray(pendingInteractions.threadId, candidateThreadIds),
          inArray(pendingInteractions.status, [
            ...ACTIVE_PENDING_INTERACTION_STATUSES,
          ]),
        ),
      )
      .all()
      .map((row) => row.threadId),
  ]);

  const latestSequenceByThread = new Map<string, number>();
  for (const row of db
    .select({
      maxSequence: sql<number>`MAX(${events.sequence})`,
      threadId: events.threadId,
    })
    .from(events)
    .where(inArray(events.threadId, candidateThreadIds))
    .groupBy(events.threadId)
    .all()) {
    latestSequenceByThread.set(row.threadId, row.maxSequence);
  }

  let eligible = 0;
  let compacted = 0;
  let bytesBefore = 0;
  let bytesAfter = 0;
  let retainedOutputsWritten = 0;
  const skipped = { activeThread: 0, latestEvent: 0, unchanged: 0 };
  const pendingUpdates: Array<{
    afterBytes: number;
    beforeBytes: number;
    data: string;
    originalData: string;
    id: string;
    retainedOutput: NonNullable<
      ReturnType<typeof prepareCompletedEventOutputData>["retainedOutput"]
    >;
    threadId: string;
  }> = [];

  for (const row of candidates) {
    if (activeThreadIds.has(row.threadId)) {
      skipped.activeThread += 1;
      continue;
    }
    const latestSequence = latestSequenceByThread.get(row.threadId) ?? 0;
    if (row.sequence >= latestSequence) {
      skipped.latestEvent += 1;
      continue;
    }
    const prepared = prepareCompletedEventOutputData({
      createdAt: row.createdAt,
      data: row.data,
      itemKind: row.itemKind,
      type: "item/completed",
    });
    if (prepared.retainedOutput === null || prepared.data === row.data) {
      skipped.unchanged += 1;
      continue;
    }
    const beforeBytes = Buffer.byteLength(row.data, "utf8");
    const afterBytes = Buffer.byteLength(prepared.data, "utf8");
    if (afterBytes >= beforeBytes) {
      skipped.unchanged += 1;
      continue;
    }
    eligible += 1;
    bytesBefore += beforeBytes;
    bytesAfter += afterBytes;
    pendingUpdates.push({
      afterBytes,
      beforeBytes,
      data: prepared.data,
      originalData: row.data,
      id: row.id,
      retainedOutput: prepared.retainedOutput,
      threadId: row.threadId,
    });
  }

  const touchedThreadIds = new Set<string>();
  if (!dryRun && pendingUpdates.length > 0) {
    let appliedBytesBefore = 0;
    let appliedBytesAfter = 0;
    db.transaction((tx) => {
      for (const update of pendingUpdates) {
        const result = tx
          .update(events)
          .set({ data: update.data })
          .where(
            and(eq(events.id, update.id), eq(events.data, update.originalData)),
          )
          .run();
        if (result.changes === 0) continue;
        compacted += 1;
        appliedBytesBefore += update.beforeBytes;
        appliedBytesAfter += update.afterBytes;
        touchedThreadIds.add(update.threadId);
        if (update.retainedOutput.expiresAt > now) {
          insertPreparedRetainedEventOutput(tx, {
            eventId: update.id,
            output: update.retainedOutput,
          });
          retainedOutputsWritten += 1;
        }
      }
      for (const threadId of touchedThreadIds) {
        bumpThreadEventRewriteGeneration(tx, threadId);
      }
    });
    bytesBefore = appliedBytesBefore;
    bytesAfter = appliedBytesAfter;
  }

  let vacuumResult: IncrementalVacuumResult | null = null;
  if (
    !dryRun &&
    vacuum &&
    compacted > 0 &&
    getDatabaseAutoVacuumMode(db.$client) === "incremental" &&
    getDatabaseFreelistStats(db.$client).freelistCount > 0
  ) {
    vacuumResult = runIncrementalVacuum(db.$client, {
      maxPages: vacuumMaxPages,
    });
  }

  return {
    dryRun,
    scanned: candidates.length,
    eligible,
    compacted,
    skipped,
    bytesBefore,
    bytesAfter,
    bytesSaved: bytesBefore - bytesAfter,
    retainedOutputsWritten,
    touchedThreadIds: [...touchedThreadIds],
    vacuum: vacuumResult,
  };
}
