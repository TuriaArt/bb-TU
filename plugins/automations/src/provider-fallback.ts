import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { providerRoutingForEnvironment } from "./provider-permissions.js";
import type {
  AgentEnvironment,
  AutomationExecution,
  PermissionMode,
} from "./rpc-types.js";

export type AgentExecutionConfig = Extract<
  AutomationExecution,
  { mode: "agent" }
>;

export interface AutomationProviderCandidate {
  readonly providerId: string;
  readonly model?: string;
  readonly permissionMode?: PermissionMode;
  readonly environment: AgentEnvironment;
  readonly isPrimary: boolean;
}

export interface ResolvedAutomationCandidate {
  readonly providerId: string;
  readonly model: string;
  readonly permissionMode: PermissionMode;
  readonly environment: AgentEnvironment;
  readonly usedFallback: boolean;
  readonly fallbackReason: string | null;
}

export type AutomationProvidersSdk = {
  list: BbPluginApi["sdk"]["providers"]["list"];
  models?: BbPluginApi["sdk"]["providers"]["models"];
};

export interface ProviderCheckSkip {
  readonly providerId: string;
  readonly reason: string;
}

function resolveCompatibleMode(
  supported: readonly PermissionMode[],
  requested: PermissionMode | undefined,
): PermissionMode | null {
  if (requested !== undefined && supported.includes(requested)) {
    return requested;
  }
  if (supported.includes("auto")) return "auto";
  if (supported.includes("full")) return "full";
  if (supported.includes("accept-edits")) return "accept-edits";
  return supported[0] ?? null;
}

function resolveEnvironmentForCandidate(args: {
  placement: string | undefined;
  candidateEnvironment: AgentEnvironment;
  primaryEnvironment: AgentEnvironment;
}): AgentEnvironment {
  if (args.placement === "server") {
    return { type: "project-default" };
  }
  if (args.candidateEnvironment.type === "project-default") {
    if (args.primaryEnvironment.type !== "project-default") {
      return args.primaryEnvironment;
    }
    return { type: "host", workspace: { type: "personal" } };
  }
  return args.candidateEnvironment;
}

export function buildAutomationProviderCandidates(
  execution: AgentExecutionConfig,
  skipProviderIds: ReadonlySet<string> = new Set(),
): AutomationProviderCandidate[] {
  const candidates: AutomationProviderCandidate[] = [];
  const seen = new Set<string>();

  const pushCandidate = (candidate: AutomationProviderCandidate) => {
    const id = candidate.providerId.trim();
    if (id.length === 0 || seen.has(id) || skipProviderIds.has(id)) return;
    seen.add(id);
    candidates.push({ ...candidate, providerId: id });
  };

  pushCandidate({
    providerId: execution.providerId,
    model: execution.model,
    permissionMode: execution.permissionMode,
    environment: execution.environment,
    isPrimary: true,
  });

  for (const fallback of execution.fallbackProviders ?? []) {
    pushCandidate({
      providerId: fallback.providerId,
      model: fallback.model,
      permissionMode: fallback.permissionMode ?? execution.permissionMode,
      environment: fallback.environment ?? execution.environment,
      isPrimary: false,
    });
  }

  return candidates;
}

export async function checkAutomationCandidateAvailability(args: {
  providersSdk: AutomationProvidersSdk | undefined;
  projectId: string;
  candidate: AutomationProviderCandidate;
  primaryEnvironment: AgentEnvironment;
}): Promise<
  | {
      readonly ok: true;
      readonly providerId: string;
      readonly model: string;
      readonly permissionMode: PermissionMode;
      readonly environment: AgentEnvironment;
    }
  | { readonly ok: false; readonly reason: string }
> {
  const { candidate, providersSdk } = args;
  if (providersSdk === undefined) {
    if (!candidate.model) {
      return {
        ok: false,
        reason: `для провайдера ${candidate.providerId} не задана модель и каталог моделей недоступен`,
      };
    }
    return {
      ok: true,
      providerId: candidate.providerId,
      model: candidate.model,
      permissionMode: candidate.permissionMode ?? "auto",
      environment: candidate.environment,
    };
  }

  const routing = providerRoutingForEnvironment(candidate.environment);
  let providers;
  try {
    providers = await providersSdk.list(routing);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      reason: `ошибка проверки провайдеров (${message})`,
    };
  }

  const provider = providers.find((item) => item.id === candidate.providerId);
  if (!provider || provider.available === false) {
    return {
      ok: false,
      reason: "провайдер недоступен",
    };
  }

  const permissionMode = resolveCompatibleMode(
    provider.capabilities.permissionModes,
    candidate.permissionMode,
  );
  if (permissionMode === null) {
    return {
      ok: false,
      reason: "нет совместимого режима разрешений",
    };
  }

  const environment = resolveEnvironmentForCandidate({
    placement: provider.placement,
    candidateEnvironment: candidate.environment,
    primaryEnvironment: args.primaryEnvironment,
  });

  if (typeof providersSdk.models === "function") {
    let catalog;
    try {
      catalog = await providersSdk.models({
        ...(provider.placement !== "server" ? routing : {}),
        providerId: candidate.providerId,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        reason: `ошибка загрузки каталога моделей (${message})`,
      };
    }

    if (
      catalog.modelLoadError !== null &&
      catalog.modelLoadError !== undefined
    ) {
      return {
        ok: false,
        reason: `ошибка каталога моделей (${catalog.modelLoadError.detail ?? catalog.modelLoadError.code})`,
      };
    }

    const allModels = [
      ...(catalog.models ?? []),
      ...(catalog.selectedOnlyModels ?? []),
    ];
    if (allModels.length === 0) {
      return {
        ok: false,
        reason: "нет доступных моделей",
      };
    }

    const preferred = candidate.model?.trim();
    const matched = preferred
      ? allModels.find((item) => item.model === preferred)
      : undefined;
    const resolvedModel =
      matched?.model ??
      catalog.models.find((item) => item.isDefault)?.model ??
      catalog.models[0]?.model ??
      allModels[0]?.model;

    if (!resolvedModel) {
      return {
        ok: false,
        reason: "нет доступных моделей",
      };
    }

    return {
      ok: true,
      providerId: candidate.providerId,
      model: resolvedModel,
      permissionMode,
      environment,
    };
  }

  if (!candidate.model) {
    return {
      ok: false,
      reason: "не задана модель и каталог моделей недоступен",
    };
  }

  return {
    ok: true,
    providerId: candidate.providerId,
    model: candidate.model,
    permissionMode,
    environment,
  };
}

export interface FailedThreadFallbackAssessment {
  readonly safeToSwitchProvider: boolean;
  readonly reason: string;
}

const EXECUTION_STARTED_EVENT_TYPES = new Set([
  "turn/input/accepted",
  "turn/completed",
  "assistant/message",
  "assistant/message/delta",
  "tool/call",
  "tool/result",
  "tool/use",
]);

export async function assessFailedThreadForFallback(args: {
  eventsList: BbPluginApi["sdk"]["threads"]["events"]["list"];
  threadId: string;
}): Promise<FailedThreadFallbackAssessment> {
  let events: ReadonlyArray<{ type: string }>;
  try {
    events = await args.eventsList({
      threadId: args.threadId,
      order: "asc",
      limit: "50",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      safeToSwitchProvider: false,
      reason: `Не удалось подтвердить отсутствие начатой работы в треде ${args.threadId}: ${message}`,
    };
  }

  let turnRequestCount = 0;
  for (const event of events) {
    if (event.type === "client/turn/requested") {
      turnRequestCount += 1;
      continue;
    }
    if (
      EXECUTION_STARTED_EVENT_TYPES.has(event.type) ||
      event.type.startsWith("assistant/") ||
      event.type.startsWith("tool/")
    ) {
      return {
        safeToSwitchProvider: false,
        reason: `Работа уже началась в треде ${args.threadId} (${event.type}); автоматический переход на резервный провайдер заблокирован во избежание дублирования`,
      };
    }
  }

  if (turnRequestCount > 1) {
    return {
      safeToSwitchProvider: false,
      reason: `В треде ${args.threadId} выполнено более одного запроса (${turnRequestCount}); автоматический переход на резервный провайдер заблокирован во избежание потери контекста`,
    };
  }

  return {
    safeToSwitchProvider: true,
    reason: `Подтверждённый отказ до начала выполнения в треде ${args.threadId}`,
  };
}
