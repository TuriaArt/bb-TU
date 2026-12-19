import { useQuery } from "@tanstack/react-query";
import {
  bentoOfficeBriefingSchema,
  PERSONAL_PROJECT_ID,
  type BentoOfficeBriefing,
  type ProviderInfo,
  type ThreadListEntry,
} from "@bb/domain";
import { desktopAttentionThreads } from "@/components/layout/faviconAttentionDot";
import { SERVER_PLACED_THREAD_ENVIRONMENT } from "@/components/promptbox/server-placed-provider";
import {
  DEFAULT_FALLBACK_PROVIDER_ID,
  DEFAULT_PRIMARY_MODEL,
  DEFAULT_PRIMARY_PROVIDER_ID,
  executeWithPreStartFallback,
  resolveCompatiblePermissionMode,
  resolvePersonalRunEnvironment,
  resolveProviderCandidates,
  selectAvailableProviderCandidate,
  type LoadProviderModelsFn,
  type ProviderCandidateSpec,
  type ProviderSelectionMode,
} from "@/lib/bento/provider-routing";
import { createLastKnownLocalStorageStore } from "@/lib/bento/stage-atoms";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";
import { isProjectlessProjectId } from "@/lib/route-paths";
import { sdk } from "@/lib/sdk";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";

export const OFFICE_BRIEFING_AUTOMATION_NAME = "Брифинг штаба GG";
export const OFFICE_BRIEFING_AUTOMATION_CRON = "0 9 * * 1-5";
export const OFFICE_BRIEFING_SCHEDULE_LABEL = "Будни в 09:00";
export const OFFICE_BRIEFING_STALE_TIME_MS = 60_000;

function parseBentoOfficeBriefing(raw: unknown): BentoOfficeBriefing | null {
  if (raw === null || raw === undefined) return null;
  const parsed = bentoOfficeBriefingSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export const bentoOfficeBriefingAtom = createSyncedPreferenceAtom(
  "bento.officeBriefing",
  createLastKnownLocalStorageStore<BentoOfficeBriefing | null>(
    "bb.bento.officeBriefing.v1",
    parseBentoOfficeBriefing,
  ),
);

export interface OfficeBriefingProjectInput {
  readonly id: string;
  readonly name: string;
  readonly threads: readonly ThreadListEntry[];
}

export interface OfficeBriefingTaskItem {
  readonly id: string;
  readonly key: string;
  readonly title: string;
  readonly status: string;
  readonly priority?: string;
  readonly projectId?: string;
  readonly updatedAt?: string;
}

export interface OfficeBriefingAutomationItem {
  readonly id: string;
  readonly projectId: string;
  readonly name: string;
  readonly enabled: boolean;
  readonly trigger?: {
    readonly triggerType?: string;
    readonly cron?: string;
    readonly timezone?: string;
  };
  readonly lastRunStatus?: string | null;
  readonly lastRunAt?: number | null;
  readonly nextRunAt?: number | null;
}

export interface OfficeBriefingMcpConnection {
  readonly id?: string;
  readonly name?: string;
  readonly enabled?: boolean;
  readonly status?: string;
  readonly error?: string | null;
  readonly signIn?: {
    readonly needsMoreAccess?: boolean;
    readonly expiresAt?: number | null;
    readonly renews?: boolean;
    readonly status?: string;
  } | null;
}

export interface OfficeBriefingSignals {
  readonly automations: {
    readonly available: boolean;
    readonly items: readonly OfficeBriefingAutomationItem[];
  };
  readonly mcp: {
    readonly available: boolean;
    readonly connections: readonly OfficeBriefingMcpConnection[];
  };
  readonly tasks: {
    readonly available: boolean;
    readonly items: readonly OfficeBriefingTaskItem[];
  };
}

export interface OfficePulseAttentionThread {
  readonly thread: ThreadListEntry;
  readonly projectName: string;
  readonly kind: "pending" | "unread";
}

export interface SynthesizedOfficePulse {
  readonly attentionThreads: readonly OfficePulseAttentionThread[];
  readonly pendingCount: number;
  readonly unreadCount: number;
  readonly activeThreadsCount: number;
  readonly projectsCount: number;
  readonly tasksAvailable: boolean;
  readonly needsMeCount: number;
  readonly needsMeTasks: readonly OfficeBriefingTaskItem[];
  readonly openTasksCount: number;
  readonly automationsAvailable: boolean;
  readonly activeAutomationsCount: number;
  readonly failedAutomationsCount: number;
  readonly briefingAutomation: OfficeBriefingAutomationItem | null;
  readonly mcpAvailable: boolean;
  readonly mcpConnectedCount: number;
  readonly mcpErrorCount: number;
}

export interface SynthesizeOfficePulseInput {
  readonly projects: readonly OfficeBriefingProjectInput[];
  readonly personalProject?: OfficeBriefingProjectInput | null;
  readonly signals?: Partial<OfficeBriefingSignals>;
}

function toTimestampMs(value: number | string | null | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string" && value.length > 0) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function isBriefingAutomation(item: OfficeBriefingAutomationItem): boolean {
  const normalized = item.name.trim().toLowerCase();
  return (
    normalized === OFFICE_BRIEFING_AUTOMATION_NAME.toLowerCase() ||
    normalized.includes("брифинг штаба") ||
    normalized.includes("gg-office-briefing")
  );
}

function isMcpConnectionErrored(conn: OfficeBriefingMcpConnection): boolean {
  if (typeof conn.error === "string" && conn.error.length > 0) return true;
  if (conn.status === "error" || conn.status === "failed") return true;
  if (
    conn.signIn?.needsMoreAccess ||
    (conn.signIn?.expiresAt != null &&
      !conn.signIn.renews &&
      conn.signIn.expiresAt <= Date.now()) ||
    conn.signIn?.status === "error"
  )
    return true;
  return false;
}

function isMcpConnectionConnected(conn: OfficeBriefingMcpConnection): boolean {
  if (isMcpConnectionErrored(conn)) return false;
  if (conn.enabled === false) return false;
  if (conn.status === "disconnected" || conn.status === "disabled") {
    return false;
  }
  return true;
}

export function synthesizeOfficePulse(
  input: SynthesizeOfficePulseInput,
): SynthesizedOfficePulse {
  const projectNameById = new Map<string, string>();
  for (const project of input.projects) {
    projectNameById.set(project.id, project.name);
  }
  if (input.personalProject) {
    projectNameById.set(input.personalProject.id, input.personalProject.name);
  }

  const resolveProjectName = (projectId: string): string => {
    const known = projectNameById.get(projectId);
    if (known) return known;
    if (isProjectlessProjectId(projectId)) {
      return input.personalProject?.name ?? "Личное";
    }
    return projectId;
  };

  const allThreads: ThreadListEntry[] = [
    ...input.projects.flatMap((project) => project.threads),
    ...(input.personalProject?.threads ?? []),
  ].filter((thread) => thread.archivedAt == null);

  const attention = desktopAttentionThreads(allThreads);
  const pendingIds = new Set(attention.pendingThreadIds);
  const unreadIds = new Set(attention.unreadThreadIds);
  const attentionThreads: OfficePulseAttentionThread[] = [];
  for (const thread of allThreads) {
    if (pendingIds.has(thread.id)) {
      attentionThreads.push({
        thread,
        projectName: resolveProjectName(thread.projectId),
        kind: "pending",
      });
    } else if (unreadIds.has(thread.id)) {
      attentionThreads.push({
        thread,
        projectName: resolveProjectName(thread.projectId),
        kind: "unread",
      });
    }
  }

  attentionThreads.sort((left, right) => {
    if (left.kind !== right.kind) {
      return left.kind === "pending" ? -1 : 1;
    }
    const leftTs = toTimestampMs(
      left.thread.latestAttentionAt ??
        left.thread.updatedAt ??
        left.thread.createdAt,
    );
    const rightTs = toTimestampMs(
      right.thread.latestAttentionAt ??
        right.thread.updatedAt ??
        right.thread.createdAt,
    );
    return rightTs - leftTs;
  });

  const activeThreadsCount = allThreads.filter(
    (thread) => thread.status === "active" || thread.status === "starting",
  ).length;

  const projectsCount =
    input.projects.length +
    (input.personalProject && input.personalProject.threads.length > 0 ? 1 : 0);

  const tasksAvailable = input.signals?.tasks?.available ?? false;
  const taskItems = input.signals?.tasks?.items ?? [];
  const needsMeAll = taskItems.filter((task) => task.status === "needs_me");
  const openTasksCount = taskItems.filter(
    (task) => task.status !== "done" && task.status !== "canceled",
  ).length;

  const automationsAvailable = input.signals?.automations?.available ?? false;
  const automationItems = input.signals?.automations?.items ?? [];
  const activeAutomationsCount = automationItems.filter(
    (item) => item.enabled,
  ).length;
  const failedAutomationsCount = automationItems.filter(
    (item) => item.lastRunStatus === "failed",
  ).length;
  const briefingAutomation =
    automationItems.find((item) => isBriefingAutomation(item)) ?? null;

  const mcpAvailable = input.signals?.mcp?.available ?? false;
  const mcpConnections = input.signals?.mcp?.connections ?? [];
  const mcpConnectedCount = mcpConnections.filter(
    isMcpConnectionConnected,
  ).length;
  const mcpErrorCount = mcpConnections.filter(isMcpConnectionErrored).length;

  return {
    attentionThreads,
    pendingCount: pendingIds.size,
    unreadCount: unreadIds.size,
    activeThreadsCount,
    projectsCount,
    tasksAvailable,
    needsMeCount: needsMeAll.length,
    needsMeTasks: needsMeAll.slice(0, 5),
    openTasksCount,
    automationsAvailable,
    activeAutomationsCount,
    failedAutomationsCount,
    briefingAutomation,
    mcpAvailable,
    mcpConnectedCount,
    mcpErrorCount,
  };
}

type FetchLike = Parameters<typeof callPluginRpc>[0];

async function fetchAutomationsSignal(
  fetchImpl: FetchLike,
): Promise<OfficeBriefingSignals["automations"]> {
  try {
    const result = (await callPluginRpc(
      fetchImpl,
      "automations",
      "automations_overview",
      null,
    )) as {
      automations?: Array<{
        automation?: Partial<OfficeBriefingAutomationItem> & {
          problem?: unknown;
        };
      }>;
    };
    const entries = Array.isArray(result?.automations)
      ? result.automations
      : [];
    const items: OfficeBriefingAutomationItem[] = [];
    for (const entry of entries) {
      const auto = entry?.automation;
      if (
        !auto ||
        typeof auto.id !== "string" ||
        typeof auto.name !== "string" ||
        typeof auto.projectId !== "string" ||
        auto.problem !== undefined
      ) {
        continue;
      }
      items.push({
        id: auto.id,
        projectId: auto.projectId,
        name: auto.name,
        enabled: Boolean(auto.enabled),
        trigger: auto.trigger,
        lastRunStatus: auto.lastRunStatus ?? null,
        lastRunAt: auto.lastRunAt ?? null,
        nextRunAt: auto.nextRunAt ?? null,
      });
    }
    return { available: true, items };
  } catch {
    return { available: false, items: [] };
  }
}

async function fetchMcpSignal(
  fetchImpl: FetchLike,
): Promise<OfficeBriefingSignals["mcp"]> {
  try {
    const result = (await callPluginRpc(
      fetchImpl,
      "bb--mcp-gateway",
      "connections.list",
      null,
    )) as {
      connections?: readonly OfficeBriefingMcpConnection[];
    };
    const connections = Array.isArray(result?.connections)
      ? result.connections
      : [];
    return { available: true, connections };
  } catch {
    return { available: false, connections: [] };
  }
}

async function fetchTasksSignal(
  fetchImpl: FetchLike,
): Promise<OfficeBriefingSignals["tasks"]> {
  try {
    const result = (await callPluginRpc(fetchImpl, "tasks", "listAllTasks", {
      statuses: ["needs_me"],
    })) as {
      tasks?: readonly OfficeBriefingTaskItem[];
    };
    const items = Array.isArray(result?.tasks) ? result.tasks : [];
    return { available: true, items };
  } catch {
    return { available: false, items: [] };
  }
}

export async function fetchOfficeBriefingSignals(
  fetchImpl: FetchLike = fetch,
): Promise<OfficeBriefingSignals> {
  const [automationsResult, mcpResult, tasksResult] = await Promise.allSettled([
    fetchAutomationsSignal(fetchImpl),
    fetchMcpSignal(fetchImpl),
    fetchTasksSignal(fetchImpl),
  ]);

  return {
    automations:
      automationsResult.status === "fulfilled"
        ? automationsResult.value
        : { available: false, items: [] },
    mcp:
      mcpResult.status === "fulfilled"
        ? mcpResult.value
        : { available: false, connections: [] },
    tasks:
      tasksResult.status === "fulfilled"
        ? tasksResult.value
        : { available: false, items: [] },
  };
}

export function buildChiefOfStaffPrompt(pulse: SynthesizedOfficePulse): string {
  const lines: string[] = [
    "Ты — Начальник Штаба GG. Собери короткий, прагматичный брифинг Офиса.",
    "",
    "Текущий срез сигналов:",
    `- Проектов: ${pulse.projectsCount}, активных сессий: ${pulse.activeThreadsCount}`,
    `- Требуют решения: ${pulse.pendingCount} ждут ответа, ${pulse.unreadCount} с непрочитанным результатом`,
  ];

  if (pulse.attentionThreads.length > 0) {
    const topThreads = pulse.attentionThreads
      .slice(0, 4)
      .map(
        (item) =>
          `  • [${item.projectName}] ${item.thread.title ?? item.thread.id} (${item.kind === "pending" ? "ждёт ответа" : "готов"})`,
      );
    lines.push(...topThreads);
  }

  if (pulse.tasksAvailable) {
    lines.push(`- Задачи needs-me: ${pulse.needsMeCount}`);
    for (const task of pulse.needsMeTasks.slice(0, 4)) {
      lines.push(`  • ${task.key}: ${task.title}`);
    }
  }

  if (pulse.automationsAvailable) {
    lines.push(
      `- Автоматизации: активных ${pulse.activeAutomationsCount}, ошибок ${pulse.failedAutomationsCount}`,
    );
  }

  if (pulse.mcpAvailable) {
    lines.push(
      `- MCP-шлюз: подключено ${pulse.mcpConnectedCount}, ошибок ${pulse.mcpErrorCount}`,
    );
  }

  lines.push(
    "",
    "Проверь пульс проектов, открытые PR/ветки, `bb tasks list --needs-me` и сигналы `mcp-gateway`.",
    "Верни короткий структурированный брифинг: до 5 буллитов по фактам и 1 главный фокус дня.",
  );

  return lines.join("\n");
}

export type BriefingActionResult<T> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

export interface LaunchBriefingRunArgs {
  readonly prompt: string;
  readonly providers?: readonly ProviderInfo[];
  readonly hostId?: string | null;
  readonly selectionMode?: ProviderSelectionMode;
  readonly providerId?: string;
  readonly model?: string;
  readonly autoChain?: readonly ProviderCandidateSpec[];
  readonly loadProviderModels?: LoadProviderModelsFn;
  readonly currentBriefing?: BentoOfficeBriefing | null;
  readonly spawnThread?: typeof sdk.threads.spawn;
}

async function resolveProvidersList(
  provided: readonly ProviderInfo[] | undefined,
  hostId?: string | null,
): Promise<readonly ProviderInfo[]> {
  if (provided !== undefined) return provided;
  try {
    return await sdk.providers.list(hostId ? { hostId } : {});
  } catch {
    return [];
  }
}

export async function launchChiefOfStaffBriefingRun(
  args: LaunchBriefingRunArgs,
): Promise<
  BriefingActionResult<{
    threadId: string;
    providerId: string;
    providerDisplayName: string;
    model: string;
    usedFallback: boolean;
    fallbackFromProviderId?: string;
    fallbackReason?: string;
    briefing: BentoOfficeBriefing;
  }>
> {
  const mode: ProviderSelectionMode =
    args.selectionMode ?? (args.providerId ? "manual" : "auto");
  const candidates = resolveProviderCandidates({
    mode,
    manualProviderId: args.providerId,
    manualModel: args.model,
    autoChain: args.autoChain,
  });

  if (candidates.length === 0) {
    return {
      ok: false,
      error: "Не выбран провайдер для запуска брифинга",
    };
  }

  const providers = await resolveProvidersList(args.providers, args.hostId);
  const spawn = args.spawnThread ?? sdk.threads.spawn;

  const outcome = await executeWithPreStartFallback({
    providers,
    candidates,
    hostId: args.hostId,
    projectId: PERSONAL_PROJECT_ID,
    preferredPermissionMode: "auto",
    loadModels: args.loadProviderModels,
    launch: async (candidate) => {
      const thread = await spawn({
        projectId: PERSONAL_PROJECT_ID,
        providerId: candidate.providerId,
        model: candidate.model,
        permissionMode: candidate.permissionMode,
        title: OFFICE_BRIEFING_AUTOMATION_NAME,
        prompt: args.prompt,
        environment: candidate.environment,
        origin: "app",
      });
      return thread;
    },
  });

  if (!outcome.ok) {
    return {
      ok: false,
      error: outcome.error,
    };
  }

  const { result: thread, candidate } = outcome;
  const now = Date.now();
  const defaultSummary = candidate.usedFallback
    ? `Запрос на брифинг отправлен в ${candidate.providerDisplayName} (${candidate.model}) — резерв (${candidate.fallbackReason ?? "основной недоступен"}).`
    : `Запрос на брифинг отправлен в ${candidate.providerDisplayName} (${candidate.model}). Откройте тред, чтобы посмотреть разбор штаба.`;

  const briefing: BentoOfficeBriefing = {
    summary: args.currentBriefing?.summary || defaultSummary,
    highlights: args.currentBriefing?.highlights ?? [],
    updatedAt: now,
    sourceThreadId: thread.id,
    providerId: candidate.providerId,
    providerDisplayName: candidate.providerDisplayName,
    model: candidate.model,
    ...(candidate.usedFallback && candidate.fallbackFromProviderId
      ? { fallbackFromProviderId: candidate.fallbackFromProviderId }
      : {}),
    ...(candidate.usedFallback && candidate.fallbackReason
      ? { fallbackReason: candidate.fallbackReason }
      : {}),
    ...(args.currentBriefing?.automationId
      ? { automationId: args.currentBriefing.automationId }
      : {}),
    ...(args.currentBriefing?.scheduleLabel
      ? { scheduleLabel: args.currentBriefing.scheduleLabel }
      : {}),
  };

  return {
    ok: true,
    threadId: thread.id,
    providerId: candidate.providerId,
    providerDisplayName: candidate.providerDisplayName,
    model: candidate.model,
    usedFallback: candidate.usedFallback,
    ...(candidate.fallbackFromProviderId
      ? { fallbackFromProviderId: candidate.fallbackFromProviderId }
      : {}),
    ...(candidate.fallbackReason
      ? { fallbackReason: candidate.fallbackReason }
      : {}),
    briefing,
  };
}

export interface BriefingAutomationFallbackSpec {
  readonly providerId: string;
  readonly model?: string;
}

export interface SetupBriefingAutomationArgs {
  readonly prompt: string;
  readonly projectId?: string;
  readonly providers?: readonly ProviderInfo[];
  readonly hostId?: string | null;
  readonly selectionMode?: ProviderSelectionMode;
  readonly providerId?: string;
  readonly model?: string;
  readonly fallbackProviders?: readonly BriefingAutomationFallbackSpec[];
  readonly loadProviderModels?: LoadProviderModelsFn;
  readonly timezone?: string;
  readonly existingAutomation?: OfficeBriefingAutomationItem | null;
  readonly currentBriefing?: BentoOfficeBriefing | null;
  readonly fetchImpl?: FetchLike;
}

export async function setupDailyBriefingAutomation(
  args: SetupBriefingAutomationArgs,
): Promise<
  BriefingActionResult<{
    automationId: string;
    alreadyExists: boolean;
    scheduleLabel: string;
    providerId: string;
    model: string;
    fallbackProviders: readonly BriefingAutomationFallbackSpec[];
    briefing: BentoOfficeBriefing;
  }>
> {
  if (args.existingAutomation) {
    const briefing: BentoOfficeBriefing = {
      summary: args.currentBriefing?.summary ?? "",
      highlights: args.currentBriefing?.highlights ?? [],
      updatedAt: args.currentBriefing?.updatedAt ?? Date.now(),
      ...(args.currentBriefing?.sourceThreadId
        ? { sourceThreadId: args.currentBriefing.sourceThreadId }
        : {}),
      ...(args.currentBriefing?.providerId
        ? { providerId: args.currentBriefing.providerId }
        : {}),
      ...(args.currentBriefing?.providerDisplayName
        ? { providerDisplayName: args.currentBriefing.providerDisplayName }
        : {}),
      ...(args.currentBriefing?.model
        ? { model: args.currentBriefing.model }
        : {}),
      automationId: args.existingAutomation.id,
      scheduleLabel: OFFICE_BRIEFING_SCHEDULE_LABEL,
    };
    return {
      ok: true,
      automationId: args.existingAutomation.id,
      alreadyExists: true,
      scheduleLabel: OFFICE_BRIEFING_SCHEDULE_LABEL,
      providerId:
        args.currentBriefing?.providerId ?? DEFAULT_PRIMARY_PROVIDER_ID,
      model: args.currentBriefing?.model ?? DEFAULT_PRIMARY_MODEL,
      fallbackProviders: [],
      briefing,
    };
  }

  const fetchImpl = args.fetchImpl ?? fetch;
  const resolvedTimezone =
    args.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const projectId = args.projectId ?? PERSONAL_PROJECT_ID;
  const mode: ProviderSelectionMode =
    args.selectionMode ?? (args.providerId ? "manual" : "auto");

  const primaryProviderId =
    mode === "manual"
      ? (args.providerId?.trim() ?? "")
      : DEFAULT_PRIMARY_PROVIDER_ID;
  if (!primaryProviderId) {
    return {
      ok: false,
      error: "Не выбран основной провайдер для расписания брифинга",
    };
  }

  const primaryPreferredModel =
    args.model?.trim() ||
    (primaryProviderId === DEFAULT_PRIMARY_PROVIDER_ID
      ? DEFAULT_PRIMARY_MODEL
      : undefined);

  const fallbackProviders: BriefingAutomationFallbackSpec[] =
    args.fallbackProviders !== undefined
      ? args.fallbackProviders
          .filter(
            (item) =>
              item.providerId.trim().length > 0 &&
              item.providerId.trim() !== primaryProviderId,
          )
          .map((item) => ({
            providerId: item.providerId.trim(),
            ...(item.model?.trim() ? { model: item.model.trim() } : {}),
          }))
      : mode === "auto"
        ? [{ providerId: DEFAULT_FALLBACK_PROVIDER_ID }]
        : [];

  const providers = await resolveProvidersList(args.providers, args.hostId);
  const primaryProviderInfo =
    providers.find((item) => item.id === primaryProviderId) ?? null;

  const primaryCheck =
    providers.length > 0
      ? await selectAvailableProviderCandidate({
          providers,
          candidates: [
            {
              providerId: primaryProviderId,
              ...(primaryPreferredModel
                ? { preferredModel: primaryPreferredModel }
                : {}),
            },
          ],
          hostId: args.hostId,
          projectId,
          preferredPermissionMode: "auto",
          loadModels: args.loadProviderModels,
        })
      : null;

  if (
    mode === "manual" &&
    primaryCheck !== null &&
    !primaryCheck.ok &&
    fallbackProviders.length === 0
  ) {
    return { ok: false, error: primaryCheck.error };
  }

  let resolvedModel = primaryCheck?.ok
    ? primaryCheck.model
    : primaryPreferredModel;
  let resolvedPermissionMode = primaryCheck?.ok
    ? primaryCheck.permissionMode
    : primaryProviderInfo
      ? resolveCompatiblePermissionMode(primaryProviderInfo, "auto")
      : ("auto" as const);
  const resolvedEnvironment = primaryCheck?.ok
    ? primaryCheck.environment
    : primaryProviderInfo
      ? resolvePersonalRunEnvironment({
          provider: primaryProviderInfo,
          hostId: args.hostId,
        })
      : primaryProviderId === "bb-harness"
        ? SERVER_PLACED_THREAD_ENVIRONMENT
        : {
            type: "host" as const,
            ...(args.hostId ? { hostId: args.hostId } : {}),
            workspace: { type: "personal" as const },
          };

  try {
    if (!resolvedModel) {
      resolvedModel = (
        await sdk.projects.newThreadExecution({
          projectId,
          providerId: primaryProviderId,
        })
      ).model;
    }

    const created = (await callPluginRpc(
      fetchImpl,
      "automations",
      "automations_create",
      {
        projectId,
        name: OFFICE_BRIEFING_AUTOMATION_NAME,
        enabled: true,
        trigger: {
          triggerType: "schedule",
          cron: OFFICE_BRIEFING_AUTOMATION_CRON,
          timezone: resolvedTimezone,
        },
        execution: {
          mode: "agent",
          prompt: args.prompt,
          providerId: primaryProviderId,
          model: resolvedModel,
          reasoningLevel: "medium",
          permissionMode: resolvedPermissionMode,
          environment: resolvedEnvironment,
          ...(fallbackProviders.length > 0 ? { fallbackProviders } : {}),
        },
        origin: "app",
      },
    )) as { id?: string };

    if (!created?.id)
      throw new Error("Сервис не вернул идентификатор автоматизации");
    const automationId = created.id;
    const briefing: BentoOfficeBriefing = {
      summary: args.currentBriefing?.summary ?? "",
      highlights: args.currentBriefing?.highlights ?? [],
      updatedAt: args.currentBriefing?.updatedAt ?? Date.now(),
      ...(args.currentBriefing?.sourceThreadId
        ? { sourceThreadId: args.currentBriefing.sourceThreadId }
        : {}),
      providerId: primaryProviderId,
      providerDisplayName:
        primaryProviderInfo?.displayName ?? primaryProviderId,
      model: resolvedModel,
      automationId,
      scheduleLabel: OFFICE_BRIEFING_SCHEDULE_LABEL,
    };

    return {
      ok: true,
      automationId,
      alreadyExists: false,
      scheduleLabel: OFFICE_BRIEFING_SCHEDULE_LABEL,
      providerId: primaryProviderId,
      model: resolvedModel,
      fallbackProviders,
      briefing,
    };
  } catch (error) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : "Не удалось создать расписание автоматизации";
    return { ok: false, error: message };
  }
}

export function useOfficeBriefingSignals() {
  return useQuery({
    queryKey: ["bento", "office-briefing-signals"],
    queryFn: () => fetchOfficeBriefingSignals(),
    staleTime: OFFICE_BRIEFING_STALE_TIME_MS,
    refetchOnWindowFocus: false,
  });
}
