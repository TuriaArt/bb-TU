import {
  permissionModeRank,
  type PermissionMode,
  type ProviderInfo,
} from "@bb/domain";
import { SERVER_PLACED_THREAD_ENVIRONMENT } from "@/components/promptbox/server-placed-provider";
import { sdk } from "@/lib/sdk";

export const BB_HARNESS_PROVIDER_ID = "bb-harness";
export const DEFAULT_PRIMARY_PROVIDER_ID = "acp-antigravity";
export const DEFAULT_PRIMARY_MODEL = "gemini-4-neon";
export const DEFAULT_FALLBACK_PROVIDER_ID = "codex";

export interface ProviderCandidateSpec {
  readonly providerId: string;
  readonly preferredModel?: string;
}

export const DEFAULT_AUTO_PROVIDER_CHAIN: readonly ProviderCandidateSpec[] = [
  {
    providerId: DEFAULT_PRIMARY_PROVIDER_ID,
    preferredModel: DEFAULT_PRIMARY_MODEL,
  },
  {
    providerId: DEFAULT_FALLBACK_PROVIDER_ID,
  },
];

export type ProviderSelectionMode = "auto" | "manual";

export interface ProviderModelCatalogItem {
  readonly model: string;
  readonly displayName?: string;
  readonly isDefault?: boolean;
}

export interface ProviderModelLoadError {
  readonly message?: string;
  readonly detail?: string | null;
  readonly code?: string;
}

export interface ProviderModelCatalogResult {
  readonly models: readonly ProviderModelCatalogItem[];
  readonly selectedOnlyModels?: readonly ProviderModelCatalogItem[];
  readonly modelLoadError?: ProviderModelLoadError | null;
  readonly permissionCeiling?: PermissionMode;
}

export type LoadProviderModelsFn = (args: {
  providerId: string;
  hostId?: string;
  projectId?: string;
}) => Promise<ProviderModelCatalogResult>;

export interface SkippedProviderCandidate {
  readonly providerId: string;
  readonly displayName: string;
  readonly reason: string;
}

export interface ResolvedProviderCandidate {
  readonly providerId: string;
  readonly providerDisplayName: string;
  readonly placement: ProviderInfo["placement"];
  readonly model: string;
  readonly permissionMode: PermissionMode;
  readonly environment:
    | typeof SERVER_PLACED_THREAD_ENVIRONMENT
    | {
        readonly type: "host";
        readonly hostId?: string;
        readonly workspace: { readonly type: "personal" };
      };
  readonly usedFallback: boolean;
  readonly fallbackFromProviderId?: string;
  readonly fallbackReason?: string;
  readonly skipped: readonly SkippedProviderCandidate[];
}

export type ResolveProviderCandidateResult =
  | ({ readonly ok: true } & ResolvedProviderCandidate)
  | {
      readonly ok: false;
      readonly error: string;
      readonly skipped: readonly SkippedProviderCandidate[];
    };

export function normalizeProviderCandidates(
  candidates: readonly ProviderCandidateSpec[],
): ProviderCandidateSpec[] {
  const result: ProviderCandidateSpec[] = [];
  const seen = new Set<string>();
  for (const candidate of candidates) {
    const providerId = candidate.providerId.trim();
    if (providerId.length === 0 || seen.has(providerId)) continue;
    seen.add(providerId);
    const preferredModel = candidate.preferredModel?.trim();
    result.push({
      providerId,
      ...(preferredModel ? { preferredModel } : {}),
    });
  }
  return result;
}

export function resolveProviderCandidates(args: {
  mode: ProviderSelectionMode;
  manualProviderId?: string;
  manualModel?: string;
  autoChain?: readonly ProviderCandidateSpec[];
}): ProviderCandidateSpec[] {
  if (args.mode === "manual") {
    const providerId = args.manualProviderId?.trim();
    if (!providerId) return [];
    const model = args.manualModel?.trim();
    return [
      {
        providerId,
        ...(model ? { preferredModel: model } : {}),
      },
    ];
  }
  return normalizeProviderCandidates(
    args.autoChain ?? DEFAULT_AUTO_PROVIDER_CHAIN,
  );
}

export function pickInitialAutoProvider(
  providers: readonly ProviderInfo[],
  chain: readonly ProviderCandidateSpec[] = DEFAULT_AUTO_PROVIDER_CHAIN,
): {
  readonly candidate: ProviderCandidateSpec | null;
  readonly usedFallback: boolean;
  readonly fallbackFromProviderId?: string;
  readonly fallbackReason?: string;
} {
  const normalized = normalizeProviderCandidates(chain);
  const skipped: SkippedProviderCandidate[] = [];

  for (let index = 0; index < normalized.length; index += 1) {
    const candidate = normalized[index]!;
    const provider = providers.find((item) => item.id === candidate.providerId);
    if (!provider) {
      skipped.push({
        providerId: candidate.providerId,
        displayName: candidate.providerId,
        reason: "провайдер не зарегистрирован",
      });
      continue;
    }
    if (provider.available === false) {
      skipped.push({
        providerId: candidate.providerId,
        displayName: provider.displayName || candidate.providerId,
        reason: "провайдер недоступен на хосте",
      });
      continue;
    }
    const primarySkipped = skipped[0];
    return {
      candidate,
      usedFallback: index > 0 && primarySkipped !== undefined,
      ...(index > 0 && primarySkipped
        ? {
            fallbackFromProviderId: primarySkipped.providerId,
            fallbackReason: `${primarySkipped.displayName}: ${primarySkipped.reason}`,
          }
        : {}),
    };
  }

  return {
    candidate: null,
    usedFallback: false,
  };
}

export function resolveCompatiblePermissionMode(
  provider: Pick<ProviderInfo, "capabilities">,
  preferredMode?: PermissionMode,
  ceiling?: PermissionMode,
): PermissionMode {
  const supported =
    provider.capabilities?.permissionModes &&
    provider.capabilities.permissionModes.length > 0
      ? provider.capabilities.permissionModes
      : (["full"] as readonly PermissionMode[]);

  const allowed =
    ceiling !== undefined
      ? supported.filter(
          (mode) => permissionModeRank(mode) <= permissionModeRank(ceiling),
        )
      : supported;
  const pool = allowed.length > 0 ? allowed : supported;

  if (preferredMode !== undefined && pool.includes(preferredMode)) {
    return preferredMode;
  }
  if (pool.includes("auto")) return "auto";
  if (pool.includes("full")) return "full";
  if (pool.includes("accept-edits")) return "accept-edits";
  return pool[0] ?? "full";
}

export function resolveModelFromCatalog(
  catalog: ProviderModelCatalogResult,
  preferredModel?: string,
):
  | { readonly ok: true; readonly model: string }
  | {
      readonly ok: false;
      readonly reason: string;
    } {
  if (catalog.modelLoadError) {
    const message = (
      catalog.modelLoadError.detail ??
      catalog.modelLoadError.message ??
      catalog.modelLoadError.code ??
      ""
    ).trim();
    return {
      ok: false,
      reason:
        message.length > 0
          ? `ошибка каталога моделей (${message})`
          : "ошибка загрузки каталога моделей",
    };
  }

  const allModels = [...catalog.models, ...(catalog.selectedOnlyModels ?? [])];
  if (allModels.length === 0) {
    return { ok: false, reason: "нет доступных моделей" };
  }

  const normalizedPreferred = preferredModel?.trim();
  if (normalizedPreferred) {
    const matched = allModels.find(
      (item) => item.model === normalizedPreferred,
    );
    if (matched) {
      return { ok: true, model: matched.model };
    }
  }

  const defaultModel =
    catalog.models.find((item) => item.isDefault)?.model ??
    catalog.models[0]?.model ??
    allModels[0]?.model;
  if (!defaultModel) {
    return { ok: false, reason: "нет доступных моделей" };
  }
  return { ok: true, model: defaultModel };
}

export function resolvePersonalRunEnvironment(args: {
  provider: Pick<ProviderInfo, "placement">;
  hostId?: string | null;
}): ResolvedProviderCandidate["environment"] {
  if (args.provider.placement === "server") {
    return SERVER_PLACED_THREAD_ENVIRONMENT;
  }
  return {
    type: "host",
    ...(args.hostId ? { hostId: args.hostId } : {}),
    workspace: { type: "personal" },
  };
}

export async function defaultLoadProviderModels(args: {
  providerId: string;
  hostId?: string;
  projectId?: string;
}): Promise<ProviderModelCatalogResult> {
  const response = await sdk.providers.models(
    args.hostId
      ? {
          providerId: args.providerId,
          hostId: args.hostId,
          ...(args.projectId ? { projectId: args.projectId } : {}),
        }
      : {
          providerId: args.providerId,
          ...(args.projectId ? { projectId: args.projectId } : {}),
        },
  );
  return {
    models: response.models ?? [],
    selectedOnlyModels: response.selectedOnlyModels ?? [],
    modelLoadError: response.modelLoadError ?? null,
    permissionCeiling: response.permissionCeiling,
  };
}

function formatErrorReason(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return String(error || "неизвестная ошибка");
}

function buildUnavailableSummaryError(
  skipped: readonly SkippedProviderCandidate[],
): string {
  if (skipped.length === 0) {
    return "Нет доступных провайдеров в выбранном списке";
  }
  if (
    skipped.length === 1 &&
    skipped[0]!.providerId === BB_HARNESS_PROVIDER_ID &&
    skipped[0]!.reason.includes("нет доступных моделей")
  ) {
    return "В bb harness не подключена ни одна модель — откройте Настройки → Плагины → bb harness или выберите другой провайдер";
  }
  const details = skipped
    .map((item) => `${item.displayName}: ${item.reason}`)
    .join("; ");
  return `Не удалось выбрать провайдер (${details})`;
}

export async function selectAvailableProviderCandidate(args: {
  providers: readonly ProviderInfo[];
  candidates: readonly ProviderCandidateSpec[];
  hostId?: string | null;
  projectId?: string;
  preferredPermissionMode?: PermissionMode;
  loadModels?: LoadProviderModelsFn;
}): Promise<ResolveProviderCandidateResult> {
  const normalized = normalizeProviderCandidates(args.candidates);
  const loadModels = args.loadModels ?? defaultLoadProviderModels;
  const skipped: SkippedProviderCandidate[] = [];

  for (let index = 0; index < normalized.length; index += 1) {
    const candidate = normalized[index]!;
    const provider = args.providers.find(
      (item) => item.id === candidate.providerId,
    );
    if (!provider) {
      skipped.push({
        providerId: candidate.providerId,
        displayName: candidate.providerId,
        reason: "провайдер недоступен в каталоге",
      });
      continue;
    }
    const displayName = provider.displayName || provider.id;
    if (provider.available === false) {
      skipped.push({
        providerId: provider.id,
        displayName,
        reason: "провайдер недоступен на хосте",
      });
      continue;
    }

    let catalog: ProviderModelCatalogResult;
    try {
      catalog = await loadModels({
        providerId: provider.id,
        ...(provider.placement !== "server" && args.hostId
          ? { hostId: args.hostId }
          : {}),
        ...(args.projectId ? { projectId: args.projectId } : {}),
      });
    } catch (error) {
      skipped.push({
        providerId: provider.id,
        displayName,
        reason: `ошибка проверки моделей (${formatErrorReason(error)})`,
      });
      continue;
    }

    const modelResult = resolveModelFromCatalog(
      catalog,
      candidate.preferredModel,
    );
    if (!modelResult.ok) {
      skipped.push({
        providerId: provider.id,
        displayName,
        reason: modelResult.reason,
      });
      continue;
    }

    const permissionMode = resolveCompatiblePermissionMode(
      provider,
      args.preferredPermissionMode,
      catalog.permissionCeiling,
    );
    const environment = resolvePersonalRunEnvironment({
      provider,
      hostId: args.hostId,
    });
    const firstSkipped = skipped[0];
    const usedFallback = index > 0 && firstSkipped !== undefined;

    return {
      ok: true,
      providerId: provider.id,
      providerDisplayName: displayName,
      placement: provider.placement,
      model: modelResult.model,
      permissionMode,
      environment,
      usedFallback,
      ...(usedFallback
        ? {
            fallbackFromProviderId: firstSkipped.providerId,
            fallbackReason: `${firstSkipped.displayName}: ${firstSkipped.reason}`,
          }
        : {}),
      skipped,
    };
  }

  return {
    ok: false,
    error: buildUnavailableSummaryError(skipped),
    skipped,
  };
}

export interface LaunchWithFallbackSuccess<T> {
  readonly ok: true;
  readonly result: T;
  readonly candidate: ResolvedProviderCandidate;
}

export interface LaunchWithFallbackFailure {
  readonly ok: false;
  readonly error: string;
  readonly skipped: readonly SkippedProviderCandidate[];
}

export type LaunchWithFallbackOutcome<T> =
  | LaunchWithFallbackSuccess<T>
  | LaunchWithFallbackFailure;

export async function executeWithPreStartFallback<T>(args: {
  providers: readonly ProviderInfo[];
  candidates: readonly ProviderCandidateSpec[];
  hostId?: string | null;
  projectId?: string;
  preferredPermissionMode?: PermissionMode;
  loadModels?: LoadProviderModelsFn;
  launch: (candidate: ResolvedProviderCandidate) => Promise<T>;
}): Promise<LaunchWithFallbackOutcome<T>> {
  const normalized = normalizeProviderCandidates(args.candidates);
  const loadModels = args.loadModels ?? defaultLoadProviderModels;
  const skipped: SkippedProviderCandidate[] = [];

  for (let index = 0; index < normalized.length; index += 1) {
    const candidateSpec = normalized[index]!;
    const selection = await selectAvailableProviderCandidate({
      providers: args.providers,
      candidates: [candidateSpec],
      hostId: args.hostId,
      projectId: args.projectId,
      preferredPermissionMode: args.preferredPermissionMode,
      loadModels,
    });

    if (!selection.ok) {
      skipped.push(...selection.skipped);
      continue;
    }

    const firstSkipped = skipped[0];
    const usedFallback = skipped.length > 0 && firstSkipped !== undefined;
    const effectiveCandidate: ResolvedProviderCandidate = {
      ...selection,
      usedFallback,
      ...(usedFallback
        ? {
            fallbackFromProviderId: firstSkipped.providerId,
            fallbackReason: `${firstSkipped.displayName}: ${firstSkipped.reason}`,
          }
        : {}),
      skipped: [...skipped],
    };

    try {
      const result = await args.launch(effectiveCandidate);
      return {
        ok: true,
        result,
        candidate: effectiveCandidate,
      };
    } catch (error) {
      skipped.push({
        providerId: effectiveCandidate.providerId,
        displayName: effectiveCandidate.providerDisplayName,
        reason: `отказ до запуска (${formatErrorReason(error)})`,
      });
    }
  }

  return {
    ok: false,
    error: buildUnavailableSummaryError(skipped),
    skipped,
  };
}

export interface PostCreateFailureSafetyInput {
  readonly hasInputAccepted: boolean;
  readonly hasAssistantOrToolActivity: boolean;
  readonly hasQueuedRetry: boolean;
  readonly turnRequestCount: number;
}

export interface PostCreateFailureSafetyDecision {
  readonly safeToSwitchProvider: boolean;
  readonly reason: string;
}

export function classifyPostCreateFailureSafety(
  input: PostCreateFailureSafetyInput,
): PostCreateFailureSafetyDecision {
  if (input.hasQueuedRetry) {
    return {
      safeToSwitchProvider: false,
      reason:
        "Автоповтор уже запланирован (provider-retry) — переключение провайдера заблокировано во избежание дублей и конфликта",
    };
  }
  if (input.turnRequestCount > 1) {
    return {
      safeToSwitchProvider: false,
      reason:
        "В треде уже есть история диалога — автоматическое переключение провайдера невозможно без потери контекста",
    };
  }
  if (input.hasInputAccepted || input.hasAssistantOrToolActivity) {
    return {
      safeToSwitchProvider: false,
      reason:
        "Работа уже началась у основного провайдера — автоматический переход на резерв заблокирован, чтобы не запускать задачу повторно",
    };
  }
  return {
    safeToSwitchProvider: true,
    reason: "Подтверждённый отказ до начала выполнения",
  };
}
