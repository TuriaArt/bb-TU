import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";

export type ConflictSeverity = "high" | "medium";

export interface ConflictRadarThread {
  readonly id: string;
  readonly projectId?: string;
  readonly title: string | null;
  readonly titleFallback?: string | null;
  readonly status: string;
  readonly environmentId: string | null;
  readonly updatedAt: number;
  readonly archivedAt?: number | null;
}

export interface FileOverlapConflict {
  readonly kind: "file-overlap";
  readonly path: string;
  readonly severity: ConflictSeverity;
  readonly environmentIds: readonly string[];
  readonly threads: readonly ConflictRadarThread[];
}

export interface SharedEnvironmentRisk {
  readonly kind: "shared-environment";
  readonly environmentId: string;
  readonly severity: "high";
  readonly threads: readonly ConflictRadarThread[];
}

export interface ProjectConflictReport {
  readonly fileConflicts: readonly FileOverlapConflict[];
  readonly sharedEnvironmentRisks: readonly SharedEnvironmentRisk[];
  readonly totalRiskCount: number;
  readonly highRiskCount: number;
}

export interface UseProjectConflictRadarResult extends ProjectConflictReport {
  readonly isLoading: boolean;
  readonly isFetching: boolean;
  readonly monitoredEnvironmentCount: number;
  readonly refetch: () => Promise<unknown>;
}

const MAX_MONITORED_ENVIRONMENTS = 8;
const CONFLICT_RADAR_STALE_TIME_MS = 15_000;
const CONFLICT_RADAR_REFETCH_INTERVAL_MS = 30_000;

interface GitStatusFileEntry {
  readonly path?: unknown;
}

interface GitStatusWorkspacePayload {
  readonly workingTree?: {
    readonly files?: readonly GitStatusFileEntry[];
  };
  readonly mergeBase?: {
    readonly files?: readonly GitStatusFileEntry[];
  } | null;
}

interface GitStatusRowPayload {
  readonly outcome?: unknown;
  readonly workspace?: GitStatusWorkspacePayload;
}

/** Normalize a workspace-relative path for cross-environment comparison. */
export function normalizeConflictPath(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/\\/g, "/")
    .replace(/^(?:\.\/)+/, "");
}

export function isThreadActiveOrStarting(status: string): boolean {
  return status === "active" || status === "starting";
}

function compareThreadsByPriority(
  left: ConflictRadarThread,
  right: ConflictRadarThread,
): number {
  const leftActive = isThreadActiveOrStarting(left.status) ? 1 : 0;
  const rightActive = isThreadActiveOrStarting(right.status) ? 1 : 0;
  if (leftActive !== rightActive) {
    return rightActive - leftActive;
  }
  return right.updatedAt - left.updatedAt;
}

/**
 * Detect file overlaps across different environments and concurrent active threads
 * sharing a single working directory.
 */
export function detectProjectConflicts(
  threads: readonly ConflictRadarThread[],
  changedFilesByEnv: Readonly<Record<string, readonly string[]>>,
): ProjectConflictReport {
  const nonArchivedThreads = threads.filter(
    (thread) =>
      thread.archivedAt == null &&
      typeof thread.environmentId === "string" &&
      thread.environmentId.length > 0,
  );

  const threadsByEnv = new Map<string, ConflictRadarThread[]>();
  for (const thread of nonArchivedThreads) {
    const envId = thread.environmentId as string;
    const list = threadsByEnv.get(envId);
    if (list) {
      list.push(thread);
    } else {
      threadsByEnv.set(envId, [thread]);
    }
  }

  // Type 2: Shared working directory with >= 2 concurrently active/starting threads
  const sharedEnvironmentRisks: SharedEnvironmentRisk[] = [];
  for (const [environmentId, envThreads] of threadsByEnv.entries()) {
    const activeThreads = envThreads
      .filter((thread) => isThreadActiveOrStarting(thread.status))
      .sort(compareThreadsByPriority);
    if (activeThreads.length >= 2) {
      sharedEnvironmentRisks.push({
        kind: "shared-environment",
        environmentId,
        severity: "high",
        threads: activeThreads,
      });
    }
  }
  sharedEnvironmentRisks.sort((left, right) => {
    if (right.threads.length !== left.threads.length) {
      return right.threads.length - left.threads.length;
    }
    return left.environmentId.localeCompare(right.environmentId);
  });

  // Type 1: Overlapping changed files across >= 2 distinct environments
  const envsByFilePath = new Map<string, Set<string>>();
  for (const [environmentId, rawPaths] of Object.entries(changedFilesByEnv)) {
    if (!threadsByEnv.has(environmentId)) continue;
    for (const rawPath of rawPaths) {
      const normalized = normalizeConflictPath(rawPath);
      if (normalized.length === 0) continue;
      let envSet = envsByFilePath.get(normalized);
      if (!envSet) {
        envSet = new Set<string>();
        envsByFilePath.set(normalized, envSet);
      }
      envSet.add(environmentId);
    }
  }

  const fileConflicts: FileOverlapConflict[] = [];
  for (const [path, envSet] of envsByFilePath.entries()) {
    if (envSet.size < 2) continue;
    const environmentIds = Array.from(envSet).sort();
    const affectedThreads: ConflictRadarThread[] = [];
    const seenThreadIds = new Set<string>();
    for (const envId of environmentIds) {
      const envThreads = threadsByEnv.get(envId) ?? [];
      for (const thread of envThreads) {
        if (seenThreadIds.has(thread.id)) continue;
        seenThreadIds.add(thread.id);
        affectedThreads.push(thread);
      }
    }
    affectedThreads.sort(compareThreadsByPriority);

    const hasActiveThread = affectedThreads.some((thread) =>
      isThreadActiveOrStarting(thread.status),
    );
    const severity: ConflictSeverity = hasActiveThread ? "high" : "medium";

    fileConflicts.push({
      kind: "file-overlap",
      path,
      severity,
      environmentIds,
      threads: affectedThreads,
    });
  }

  fileConflicts.sort((left, right) => {
    if (left.severity !== right.severity) {
      return left.severity === "high" ? -1 : 1;
    }
    if (right.threads.length !== left.threads.length) {
      return right.threads.length - left.threads.length;
    }
    return left.path.localeCompare(right.path);
  });

  const highFileCount = fileConflicts.filter(
    (conflict) => conflict.severity === "high",
  ).length;
  const totalRiskCount =
    fileConflicts.length + sharedEnvironmentRisks.length;
  const highRiskCount = highFileCount + sharedEnvironmentRisks.length;

  return {
    fileConflicts,
    sharedEnvironmentRisks,
    totalRiskCount,
    highRiskCount,
  };
}

/**
 * Select up to 8 unique environment IDs from non-archived project threads,
 * prioritizing active/starting threads and then most recently updated.
 */
export function selectMonitoredEnvironmentIds(
  threads: readonly ConflictRadarThread[],
): readonly string[] {
  const bestThreadByEnv = new Map<string, ConflictRadarThread>();
  for (const thread of threads) {
    if (
      thread.archivedAt != null ||
      typeof thread.environmentId !== "string" ||
      thread.environmentId.length === 0
    ) {
      continue;
    }
    const existing = bestThreadByEnv.get(thread.environmentId);
    if (!existing || compareThreadsByPriority(thread, existing) < 0) {
      bestThreadByEnv.set(thread.environmentId, thread);
    }
  }

  return Array.from(bestThreadByEnv.entries())
    .sort(([, left], [, right]) => compareThreadsByPriority(left, right))
    .slice(0, MAX_MONITORED_ENVIRONMENTS)
    .map(([envId]) => envId);
}

function extractChangedPathsFromStatusRow(row: unknown): string[] {
  if (typeof row !== "object" || row === null) return [];
  const candidate = row as GitStatusRowPayload;
  if (candidate.outcome !== "available" || !candidate.workspace) {
    return [];
  }

  const paths = new Set<string>();
  const collect = (files: readonly GitStatusFileEntry[] | undefined) => {
    if (!Array.isArray(files)) return;
    for (const entry of files) {
      if (typeof entry?.path === "string" && entry.path.length > 0) {
        paths.add(entry.path);
      }
    }
  };

  collect(candidate.workspace.workingTree?.files);
  collect(candidate.workspace.mergeBase?.files);
  return Array.from(paths);
}

async function fetchChangedFilesByEnvironment(
  environmentIds: readonly string[],
): Promise<Record<string, readonly string[]>> {
  if (environmentIds.length < 2) {
    return {};
  }

  try {
    const response = (await callPluginRpc(fetch, "git", "status", {
      keys: [...environmentIds],
    })) as Record<string, unknown> | null | undefined;

    if (typeof response !== "object" || response === null) {
      return {};
    }

    const result: Record<string, readonly string[]> = {};
    for (const envId of environmentIds) {
      const paths = extractChangedPathsFromStatusRow(response[envId]);
      if (paths.length > 0) {
        result[envId] = paths;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function useProjectConflictRadar(
  projectId: string,
  threads: readonly ConflictRadarThread[],
): UseProjectConflictRadarResult {
  const monitoredEnvironmentIds = useMemo(
    () => selectMonitoredEnvironmentIds(threads),
    [threads],
  );

  const hasActiveThreads = useMemo(
    () =>
      threads.some(
        (thread) =>
          thread.archivedAt == null && isThreadActiveOrStarting(thread.status),
      ),
    [threads],
  );

  const shouldQueryGit = monitoredEnvironmentIds.length >= 2;

  const query = useQuery({
    queryKey: [
      "bento",
      "conflict-radar",
      projectId,
      monitoredEnvironmentIds,
    ] as const,
    queryFn: () => fetchChangedFilesByEnvironment(monitoredEnvironmentIds),
    enabled: shouldQueryGit,
    staleTime: CONFLICT_RADAR_STALE_TIME_MS,
    refetchOnWindowFocus: false,
    refetchInterval: () => {
      if (!hasActiveThreads) return false;
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return false;
      }
      return CONFLICT_RADAR_REFETCH_INTERVAL_MS;
    },
  });

  const changedFilesByEnv = query.data ?? EMPTY_CHANGED_FILES;

  const report = useMemo(
    () => detectProjectConflicts(threads, changedFilesByEnv),
    [changedFilesByEnv, threads],
  );

  return {
    ...report,
    isLoading: shouldQueryGit && query.isLoading,
    isFetching: shouldQueryGit && query.isFetching,
    monitoredEnvironmentCount: monitoredEnvironmentIds.length,
    refetch: () => query.refetch(),
  };
}

const EMPTY_CHANGED_FILES: Readonly<Record<string, readonly string[]>> = {};
