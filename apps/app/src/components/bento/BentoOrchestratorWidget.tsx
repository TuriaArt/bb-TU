import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent as ReactChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useAtom, useSetAtom } from "jotai";
import { toast } from "sonner";
import {
  findLocalPathProjectSourceForHost,
  PERSONAL_PROJECT_ID,
  type ThreadListEntry,
} from "@bb/domain";
import {
  getBentoAttentionModeSpec,
  matchAttentionModeCommand,
} from "@bb/domain/bento";
import {
  PERSONAL_WORKSPACE_ENVIRONMENT_PROVIDER_ID,
  PROJECT_CHECKOUT_ENVIRONMENT_PROVIDER_ID,
  promptDraftToInput,
  type PromptDraftAttachment,
} from "@bb/client-core";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import { Popover, PopoverContent, PopoverTrigger } from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { desktopAttentionThreads } from "@/components/layout/faviconAttentionDot";
import {
  encodeProviderValue,
  parseEnvironmentValue,
} from "@/components/pickers/environment-picker-value";
import { useUploadPromptAttachment } from "@/hooks/mutations/project-mutations";
import {
  useCreateThread,
  useSendThreadMessage,
} from "@/hooks/mutations/thread-runtime-mutations";
import { useSystemEnvironmentProviders } from "@/hooks/queries/environment-provider-queries";
import {
  selectHosts,
  selectPrimaryHost,
  useHosts,
} from "@/hooks/queries/host-queries";
import { useProjectDefaultExecutionOptions } from "@/hooks/queries/project-default-execution-options-query";
import { stripProjectThreads } from "@/hooks/queries/project-queries";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useSystemConfig } from "@/hooks/queries/system-queries";
import { useThreadDefaultExecutionOptions } from "@/hooks/queries/thread-default-execution-options-query";
import { useThreadTimeline } from "@/hooks/queries/thread-detail-queries";
import { useThread } from "@/hooks/queries/thread-queries";
import { useThreadCreationOptions } from "@/hooks/useThreadCreationOptions";
import { bentoAttentionModeAtom } from "@/lib/bento/attention-modes";
import {
  DEFAULT_AUTO_PROVIDER_CHAIN,
  DEFAULT_PRIMARY_MODEL,
  DEFAULT_PRIMARY_PROVIDER_ID,
  defaultLoadProviderModels,
  executeWithPreStartFallback,
  pickInitialAutoProvider,
  type ProviderModelCatalogResult,
  type ResolvedProviderCandidate,
} from "@/lib/bento/provider-routing";
import {
  bentoOrchestratorThreadsAtom,
  createLastKnownLocalStorageStore,
  createMigratingLegacyStore,
} from "@/lib/bento/stage-atoms";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";
import {
  findServerPlacedProvider,
  resolveServerPlacedSignInPrompt,
  SERVER_PLACED_THREAD_ENVIRONMENT,
} from "@/components/promptbox/server-placed-provider";
import {
  BentoRolePicker,
  DEFAULT_PROJECT_ROLES,
  formatRoleAgentPrefix,
  type BentoProjectRole,
} from "./BentoRolePicker";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";
import { transcribeVoiceInput } from "@/lib/api";
import { buildProjectAttachmentContentUrl } from "@/lib/file-content-urls";
import { getMutationErrorMessage } from "@/lib/mutation-errors";
import { isProjectlessProjectId } from "@/lib/route-paths";
import { sdk } from "@/lib/sdk";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import {
  BentoSwarmConductorPopover,
  appendVoiceTranscript,
  resolveVoiceButtonAriaLabel,
} from "./BentoSwarmConductorPopover";
import {
  buildReuseThreadOptions,
  resolveRootComposeEffectiveEnvironmentValue,
} from "@/views/root-compose-environment-selection";
import { resolveRootComposeThreadEnvironment } from "@/views/root-compose-thread-environment";

const SUMMARY_ROTATION_INTERVAL_MS = 4_500;

export interface BentoOrchestratorModelPreference {
  providerId?: string;
  model?: string;
}

function parseBentoOrchestratorModelsMap(
  raw: unknown,
): Record<string, BentoOrchestratorModelPreference> | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const result: Record<string, BentoOrchestratorModelPreference> = {};
  for (const [scopeKey, entry] of Object.entries(raw)) {
    if (!scopeKey || typeof entry !== "object" || entry === null) continue;
    const candidate = entry as { providerId?: unknown; model?: unknown };
    const pref: BentoOrchestratorModelPreference = {};
    if (
      typeof candidate.providerId === "string" &&
      candidate.providerId.length > 0
    ) {
      pref.providerId = candidate.providerId;
    }
    if (typeof candidate.model === "string" && candidate.model.length > 0) {
      pref.model = candidate.model;
    }
    result[scopeKey] = pref;
  }
  return result;
}

export const bentoOrchestratorModelsAtom = createSyncedPreferenceAtom(
  "bento.orchestratorModels",
  createLastKnownLocalStorageStore<
    Record<string, BentoOrchestratorModelPreference>
  >("bb.bento.orchestratorModels.v1", parseBentoOrchestratorModelsMap),
  createMigratingLegacyStore<Record<string, BentoOrchestratorModelPreference>>(
    "bb.bento.orchestratorModels.v1",
    parseBentoOrchestratorModelsMap,
  ),
);

async function syncBoundThreadModel(
  threadId: string,
  model: string,
): Promise<void> {
  try {
    await sdk.threads.update({ threadId, model });
  } catch {
    return;
  }
}

interface OrchestratorRoutingNotice {
  readonly providerId: string;
  readonly providerDisplayName: string;
  readonly model: string;
  readonly reason: string;
}

async function createOrchestratorThreadWithAutoRouting<
  TCreated extends { id: string },
>(args: {
  providers: readonly import("@bb/domain").ProviderInfo[];
  hostId: string | null;
  projectId: string;
  selectedProviderId: string;
  selectedModel: string;
  selectedProviderModels: readonly { value: string; label: string }[];
  selectedProviderModelLoadFailed: boolean;
  preferredPermissionMode: import("@bb/domain").PermissionMode;
  launchForCandidate: (
    candidate: ResolvedProviderCandidate,
  ) => Promise<TCreated>;
}) {
  const loadModels = async (query: {
    providerId: string;
    hostId?: string;
    projectId?: string;
  }): Promise<ProviderModelCatalogResult> => {
    if (query.providerId === args.selectedProviderId) {
      if (args.selectedProviderModelLoadFailed) {
        return {
          models: [],
          modelLoadError: { message: "ошибка загрузки каталога моделей" },
        };
      }
      if (args.selectedProviderModels.length > 0) {
        return {
          models: args.selectedProviderModels.map((item) => ({
            model: item.value,
            displayName: item.label,
            isDefault: item.value === args.selectedModel,
          })) as import("@bb/domain").AvailableModel[],
        };
      }
    }
    return defaultLoadProviderModels(query);
  };

  return executeWithPreStartFallback({
    providers: args.providers,
    candidates: DEFAULT_AUTO_PROVIDER_CHAIN,
    hostId: args.hostId,
    projectId: args.projectId,
    preferredPermissionMode: args.preferredPermissionMode,
    loadModels,
    launch: args.launchForCandidate,
  });
}

export interface BentoOrchestratorWidgetProps {
  scope: "office" | "project";
  projectId?: string;
  rows?: number;
}

interface OrchestratorMessagePreview {
  id: string;
  role: "user" | "assistant";
  text: string;
}

interface SummaryHighlight {
  id: string;
  label: string;
  tone: "default" | "accent" | "success";
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

function cleanMessagePreviewText(raw: string): string {
  const withoutRolePrefix = raw
    .replace(/^\[Роль:[^\]]+\]\s*/u, "")
    .replace(/\s+/g, " ")
    .trim();
  return withoutRolePrefix;
}

function toTimestampMs(
  value: number | string | null | undefined,
): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string" && value.length > 0) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function isFromPreviousCalendarDay(
  timestampMs: number | null,
  nowMs: number = Date.now(),
): boolean {
  if (timestampMs === null) return false;
  const target = new Date(timestampMs);
  const now = new Date(nowMs);
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  return target.getTime() < startOfToday;
}

function buildOrchestratorContextPrefix(args: {
  scope: "office" | "project";
  projectId?: string;
  projectName?: string;
  projectCount: number;
  sessionCount: number;
  isServerPlaced?: boolean;
}): string {
  const targetProjectId = args.projectId ?? PERSONAL_PROJECT_ID;
  const cliCheatSheet = [
    "Быстрая шпаргалка CLI (действуй сразу, не читай длинные SKILL.md и справки без необходимости):",
    ...(args.isServerPlaced
      ? [
          "- Режим движка: быстрый серверный bb-harness без локальной среды и ворктри; файловые и кодовые задачи делегируй в дочерние сессии через bb thread spawn.",
        ]
      : []),
    `- Создать дочернюю сессию: bb thread spawn --parent-self --project ${targetProjectId} [--provider <id>] [--model <id>] --prompt "..."`,
    "- Список провайдеров/моделей (только если пользователь назвал конкретную модель): bb provider models",
    '- Список тредов / написать в тред: bb thread list | bb thread tell <id> "..."',
    '- Широковещательная рассылка и live steering воркеров: bb bulk-reply send --thread <id1> --thread <id2> --mode steer-if-active "..."',
    "- Плагины: bb plugin list --json | bb plugin enable <id> (сторонние из bb-community — только после подтверждения пользователя)",
    "- Bento (3 устройства) и заметки: bb bento widgets | bb bento layout show/add/remove/auto-layout/preset | bb bento notes",
    "- Роли, память, темы, автоматизации: bb instructions roles/memory | bb theme | bb automation | bb tasks",
    "- Саморасширение (виджеты/вкладки/тулы без пересборки): bb bento init-extensions --install и скилл bb-workspace-architect",
    "После запуска сессии верни короткий ответ со ссылкой @thread:<id>.",
  ].join("\n");

  if (args.scope === "office") {
    return `[Роль: Глава офиса — верхнеуровневый AI-оркестратор BB поверх всех проектов (${args.projectCount} проектов, ${args.sessionCount} сессий).]\n${cliCheatSheet}`;
  }
  const label = args.projectName ?? targetProjectId;
  return `[Роль: Оркестратор проекта «${label}» (${targetProjectId}, ${args.sessionCount} сессий).]\n${cliCheatSheet}`;
}

export function BentoOrchestratorWidget({
  scope,
  projectId,
}: BentoOrchestratorWidgetProps) {
  const [orchestratorThreads, setOrchestratorThreads] = useAtom(
    bentoOrchestratorThreadsAtom,
  );
  const [orchestratorModels, setOrchestratorModels] = useAtom(
    bentoOrchestratorModelsAtom,
  );
  const setAttentionMode = useSetAtom(bentoAttentionModeAtom);
  const [selectedRole, setSelectedRole] = useState<BentoProjectRole>(
    () =>
      DEFAULT_PROJECT_ROLES.find((role) => role.id === "partner") ??
      DEFAULT_PROJECT_ROLES[0]!,
  );
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<PromptDraftAttachment[]>([]);
  const [isUploadingAttachments, setIsUploadingAttachments] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [routingNotice, setRoutingNotice] =
    useState<OrchestratorRoutingNotice | null>(null);
  const [summaryIndex, setSummaryIndex] = useState(0);
  const [isStripPaused, setIsStripPaused] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [dismissedNewDayThreadId, setDismissedNewDayThreadId] = useState<
    string | null
  >(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const voice = useVoiceInput({
    recordingKey: null,
    onTranscribe: async ({ file, signal }) => {
      if (!mountedRef.current) {
        throw new DOMException("Cancelled", "AbortError");
      }
      const result = await transcribeVoiceInput(file, undefined, signal);
      if (!mountedRef.current) {
        throw new DOMException("Cancelled", "AbortError");
      }
      return result.text;
    },
    onTranscript: (transcript) => {
      if (!mountedRef.current) return;
      setSubmitError(null);
      const currentInput = inputRef.current?.value ?? "";
      const matchedMode =
        currentInput.trim().length === 0
          ? matchAttentionModeCommand(transcript)
          : null;
      if (matchedMode) {
        setAttentionMode(matchedMode);
        const spec = getBentoAttentionModeSpec(matchedMode);
        toast.success(`Режим внимания: ${spec.label}`);
        return;
      }
      setPrompt((prev) => appendVoiceTranscript(prev, transcript));
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    },
  });

  const handleVoiceToggle = useCallback(() => {
    if (voice.isProcessing) return;
    if (voice.isRecording) {
      voice.stop("insert");
      return;
    }
    if (!voice.isSupported) {
      setSubmitError(
        voice.unsupportedReason === "insecure-origin"
          ? "Голосовой ввод требует HTTPS"
          : "Голосовой ввод недоступен в этом браузере",
      );
      return;
    }
    setSubmitError(null);
    void voice.start();
  }, [voice]);

  const effectiveProjectId =
    scope === "project" && projectId ? projectId : PERSONAL_PROJECT_ID;
  const isProjectless = isProjectlessProjectId(effectiveProjectId);
  const modelScopeKey =
    scope === "office" ? "office" : `project:${effectiveProjectId}`;
  const savedModelPref = orchestratorModels[modelScopeKey];

  const boundThreadId =
    scope === "office"
      ? orchestratorThreads.office
      : projectId
        ? (orchestratorThreads.projects[projectId] ?? null)
        : null;

  const { data: sidebarData } = useSidebarNavigation();
  const threadQuery = useThread(boundThreadId ?? "", {
    enabled: Boolean(boundThreadId),
  });
  const timelineQuery = useThreadTimeline(boundThreadId ?? "", {
    enabled: Boolean(boundThreadId),
  });

  const isBoundThreadValid =
    Boolean(boundThreadId) &&
    !threadQuery.isError &&
    threadQuery.data?.deletedAt == null;
  const activeThreadId = isBoundThreadValid ? boundThreadId : null;
  const boundThreadDefaultsQuery = useThreadDefaultExecutionOptions(
    boundThreadId ?? "",
    {
      enabled: Boolean(activeThreadId),
    },
  );
  const boundThreadProviderId = activeThreadId
    ? threadQuery.data?.providerId
    : undefined;
  const boundThreadModel = activeThreadId
    ? boundThreadDefaultsQuery.data?.model
    : undefined;

  const currentProject = useMemo(() => {
    if (!sidebarData) return undefined;
    if (isProjectless) {
      return stripProjectThreads(sidebarData.personalProject);
    }
    const found = sidebarData.projects.find(
      (candidate) => candidate.id === effectiveProjectId,
    );
    return found ? stripProjectThreads(found) : undefined;
  }, [effectiveProjectId, isProjectless, sidebarData]);

  const { scopeThreads, projectCount } = useMemo(() => {
    if (!sidebarData) {
      return {
        scopeThreads: [] as ThreadListEntry[],
        projectCount: 0,
      };
    }
    if (scope === "office") {
      const all = [
        ...sidebarData.projects.flatMap((project) => project.threads),
        ...sidebarData.personalProject.threads,
      ].filter(
        (thread) => thread.archivedAt == null && thread.deletedAt == null,
      );
      return {
        scopeThreads: all,
        projectCount: sidebarData.projects.length,
      };
    }
    const matched = isProjectless
      ? sidebarData.personalProject
      : sidebarData.projects.find(
          (candidate) => candidate.id === effectiveProjectId,
        );
    const projectThreads = (matched?.threads ?? []).filter(
      (thread) => thread.archivedAt == null && thread.deletedAt == null,
    );
    return {
      scopeThreads: projectThreads,
      projectCount: sidebarData.projects.length,
    };
  }, [effectiveProjectId, isProjectless, scope, sidebarData]);

  const attention = useMemo(
    () => desktopAttentionThreads(scopeThreads),
    [scopeThreads],
  );
  const activeRuntimeCount = useMemo(
    () =>
      scopeThreads.filter(
        (thread) => thread.status === "active" || thread.status === "starting",
      ).length,
    [scopeThreads],
  );

  const conversationMessages = useMemo<OrchestratorMessagePreview[]>(() => {
    const timelineRows = timelineQuery.data?.rows;
    if (!timelineRows || timelineRows.length === 0) return [];
    const collected: OrchestratorMessagePreview[] = [];
    for (const row of timelineRows) {
      if (row.kind !== "conversation") continue;
      const cleaned = cleanMessagePreviewText(row.text);
      if (!cleaned) continue;
      collected.push({
        id: row.id,
        role: row.role,
        text: cleaned,
      });
    }
    return collected;
  }, [timelineQuery.data?.rows]);

  const latestAssistantMessage = useMemo(() => {
    for (let index = conversationMessages.length - 1; index >= 0; index -= 1) {
      if (conversationMessages[index]!.role === "assistant") {
        return conversationMessages[index]!;
      }
    }
    return null;
  }, [conversationMessages]);

  const summaryHighlights = useMemo<SummaryHighlight[]>(() => {
    const items: SummaryHighlight[] = [];
    const pendingCount = attention.pendingThreadIds.length;
    const unreadCount = attention.unreadThreadIds.length;

    if (pendingCount > 0) {
      items.push({
        id: "pending",
        label: `Ждут ответа: ${pendingCount}${unreadCount > 0 ? ` · Непрочит.: ${unreadCount}` : ""}`,
        tone: "accent",
      });
    } else if (unreadCount > 0) {
      items.push({
        id: "unread",
        label: `Новые результаты: ${unreadCount} готово к просмотру`,
        tone: "success",
      });
    } else {
      items.push({
        id: "calm",
        label:
          scope === "office"
            ? "Офис спокоен · нет ожидающих подтверждения"
            : "Проект спокоен · нет ожидающих сессий",
        tone: "default",
      });
    }

    items.push({
      id: "activity",
      label:
        scope === "office"
          ? `Проектов: ${projectCount} · В работе: ${activeRuntimeCount} из ${scopeThreads.length}`
          : `Сессий проекта: ${scopeThreads.length} · Активных: ${activeRuntimeCount}`,
      tone: activeRuntimeCount > 0 ? "success" : "default",
    });

    if (latestAssistantMessage) {
      items.push({
        id: "reply",
        label: `Ответ: ${latestAssistantMessage.text}`,
        tone: "default",
      });
    } else if (activeThreadId && threadQuery.data) {
      items.push({
        id: "thread",
        label: `Оркестратор: ${getThreadDisplayTitle(threadQuery.data)}`,
        tone: "default",
      });
    }

    return items;
  }, [
    activeRuntimeCount,
    activeThreadId,
    attention.pendingThreadIds.length,
    attention.unreadThreadIds.length,
    latestAssistantMessage,
    projectCount,
    scope,
    scopeThreads.length,
    threadQuery.data,
  ]);

  const safeSummaryIndex =
    summaryHighlights.length > 0 ? summaryIndex % summaryHighlights.length : 0;

  useEffect(() => {
    if (
      summaryHighlights.length <= 1 ||
      isStripPaused ||
      prefersReducedMotion
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSummaryIndex((current) => (current + 1) % summaryHighlights.length);
    }, SUMMARY_ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isStripPaused, prefersReducedMotion, summaryHighlights.length]);

  const hostsQuery = useHosts();
  const availableHosts = useMemo(
    () => selectHosts(hostsQuery.data, "persistent"),
    [hostsQuery.data],
  );
  const systemConfigQuery = useSystemConfig();
  const primaryHostId =
    selectPrimaryHost(
      availableHosts,
      systemConfigQuery.data?.primaryHostId ?? null,
    )?.id ?? null;
  const knownHostIds = useMemo(
    () => new Set(availableHosts.map((host) => host.id)),
    [availableHosts],
  );
  const { providers: registeredEnvironmentProviders } =
    useSystemEnvironmentProviders();
  const environmentProviders = useMemo(
    () =>
      registeredEnvironmentProviders?.filter((provider) =>
        isProjectless
          ? !provider.requires.projectCheckout && !provider.requires.gitRemote
          : !provider.requires.projectless,
      ),
    [isProjectless, registeredEnvironmentProviders],
  );
  const projectSources = useMemo(
    () => currentProject?.sources ?? [],
    [currentProject?.sources],
  );
  const reuseThreadOptions = useMemo(
    () => buildReuseThreadOptions(scopeThreads),
    [scopeThreads],
  );
  const projectDefaultsQuery = useProjectDefaultExecutionOptions(
    { projectId: effectiveProjectId },
    {
      enabled:
        currentProject !== undefined &&
        currentProject.defaultExecutionOptions === null,
    },
  );
  const projectDefaults =
    currentProject?.defaultExecutionOptions ??
    projectDefaultsQuery.data ??
    null;

  const resolveProviderRouting = useCallback(
    (environmentSelectionValue: string) => {
      const effectiveValue = resolveRootComposeEffectiveEnvironmentValue({
        environmentSelectionValue,
        environmentProviders,
        isProjectless,
        knownHostIds,
        primaryHostId,
        projectSources,
        reuseThreadOptions,
        reuseThreadOptionsLoading: false,
        selectedReuseEnvironment: null,
      });
      const parsed = parseEnvironmentValue(effectiveValue);
      if (parsed?.type === "reuse" && parsed.environmentId !== null) {
        return {
          query: { environmentId: parsed.environmentId },
          newMachine: false,
        };
      }
      return {
        query: primaryHostId !== null ? { hostId: primaryHostId } : {},
        newMachine: false,
      };
    },
    [
      environmentProviders,
      isProjectless,
      knownHostIds,
      primaryHostId,
      projectSources,
      reuseThreadOptions,
    ],
  );

  const isAutoRouting =
    boundThreadProviderId == null &&
    savedModelPref?.providerId == null &&
    projectDefaults?.providerId == null;

  const creationOptions = useThreadCreationOptions({
    scope: "component-local",
    preferenceProjectId: effectiveProjectId,
    catalogProjectId: isProjectless ? undefined : effectiveProjectId,
    resetKey: `orchestrator:${scope}:${effectiveProjectId}:${activeThreadId ?? "new"}`,
    resolveProviderRouting,
    initialProviderId:
      boundThreadProviderId ??
      savedModelPref?.providerId ??
      projectDefaults?.providerId ??
      DEFAULT_PRIMARY_PROVIDER_ID,
    preferReadyProviderWhenUnset: false,
    initialModel:
      boundThreadModel ??
      (boundThreadProviderId
        ? undefined
        : (savedModelPref?.model ??
          projectDefaults?.model ??
          (isAutoRouting ? DEFAULT_PRIMARY_MODEL : undefined))),
    initialServiceTier:
      (activeThreadId
        ? boundThreadDefaultsQuery.data?.serviceTier
        : undefined) ?? projectDefaults?.serviceTier,
    initialReasoningLevel:
      (activeThreadId
        ? boundThreadDefaultsQuery.data?.reasoningLevel
        : undefined) ?? projectDefaults?.reasoningLevel,
    initialPermissionMode:
      (activeThreadId
        ? boundThreadDefaultsQuery.data?.permissionMode
        : undefined) ?? projectDefaults?.permissionMode,
  });

  const allModelOptions = useMemo(
    () => [
      ...(creationOptions.modelOptions ?? []),
      ...(creationOptions.moreModelOptions ?? []),
    ],
    [creationOptions.modelOptions, creationOptions.moreModelOptions],
  );
  const providersList = useMemo(
    () => creationOptions.providers ?? [],
    [creationOptions.providers],
  );
  const serverPlacedProvider = useMemo(
    () =>
      findServerPlacedProvider(
        providersList,
        creationOptions.selectedProviderId,
      ),
    [providersList, creationOptions.selectedProviderId],
  );
  const isServerPlaced = serverPlacedProvider !== null;
  const serverPlacedSignInPrompt = useMemo(
    () =>
      resolveServerPlacedSignInPrompt({
        provider: serverPlacedProvider,
        isLoadingModels: creationOptions.isLoadingModels ?? false,
        modelLoadFailed: creationOptions.modelLoadFailed ?? false,
        modelCount: allModelOptions.length,
      }),
    [
      allModelOptions.length,
      creationOptions.isLoadingModels,
      creationOptions.modelLoadFailed,
      serverPlacedProvider,
    ],
  );
  const autoProviderHint = useMemo(() => {
    if (!isAutoRouting || providersList.length === 0) return null;
    return pickInitialAutoProvider(providersList, DEFAULT_AUTO_PROVIDER_CHAIN);
  }, [isAutoRouting, providersList]);
  const officeDispatcherRole = useMemo(
    () =>
      DEFAULT_PROJECT_ROLES.find((role) => role.id === "office-dispatcher") ??
      null,
    [],
  );
  const activeModelDisplayLabel =
    creationOptions.activeModel?.displayName ||
    allModelOptions.find(
      (option) => option.value === creationOptions.selectedModel,
    )?.label ||
    creationOptions.selectedModel ||
    "Модель";

  const handleSelectProvider = useCallback(
    (nextProviderId: string) => {
      creationOptions.setSelectedProviderId(nextProviderId);
      setOrchestratorModels((current) => ({
        ...current,
        [modelScopeKey]: {
          providerId: nextProviderId,
          model: undefined,
        },
      }));
      if (
        activeThreadId &&
        boundThreadProviderId &&
        nextProviderId !== boundThreadProviderId
      ) {
        setOrchestratorThreads((current) => {
          if (scope === "office") {
            return { ...current, office: null };
          }
          const nextProjects = { ...current.projects };
          delete nextProjects[projectId ?? effectiveProjectId];
          return { ...current, projects: nextProjects };
        });
      }
    },
    [
      activeThreadId,
      boundThreadProviderId,
      creationOptions,
      effectiveProjectId,
      modelScopeKey,
      projectId,
      scope,
      setOrchestratorModels,
      setOrchestratorThreads,
    ],
  );

  const handleSelectModel = useCallback(
    (nextModel: string) => {
      creationOptions.setSelectedModel(nextModel);
      setOrchestratorModels((current) => ({
        ...current,
        [modelScopeKey]: {
          providerId: creationOptions.selectedProviderId || undefined,
          model: nextModel,
        },
      }));
      if (activeThreadId) {
        void syncBoundThreadModel(activeThreadId, nextModel);
      }
      setModelPickerOpen(false);
    },
    [activeThreadId, creationOptions, modelScopeKey, setOrchestratorModels],
  );

  const handleResetToAutoProvider = useCallback(() => {
    setOrchestratorModels((current) => {
      if (!(modelScopeKey in current)) return current;
      const next = { ...current };
      delete next[modelScopeKey];
      return next;
    });
    const picked = pickInitialAutoProvider(
      providersList,
      DEFAULT_AUTO_PROVIDER_CHAIN,
    );
    if (picked.candidate) {
      creationOptions.setSelectedProviderId(picked.candidate.providerId);
      if (picked.candidate.preferredModel) {
        creationOptions.setSelectedModel(picked.candidate.preferredModel);
      }
    }
    setRoutingNotice(null);
    setSubmitError(null);
  }, [creationOptions, modelScopeKey, providersList, setOrchestratorModels]);

  const handleResetBoundThread = useCallback(() => {
    setOrchestratorThreads((current) => {
      if (scope === "office") {
        return { ...current, office: null };
      }
      const nextProjects = { ...current.projects };
      delete nextProjects[projectId ?? effectiveProjectId];
      return { ...current, projects: nextProjects };
    });
    setSubmitError(null);
    setRoutingNotice(null);
    setAttachments([]);
    setDismissedNewDayThreadId(null);
    setModelPickerOpen(false);
    inputRef.current?.focus();
  }, [effectiveProjectId, projectId, scope, setOrchestratorThreads]);

  const uploadPromptAttachment = useUploadPromptAttachment();

  const handleAttachFiles = useCallback(
    async (files: readonly File[]) => {
      if (files.length === 0) return;
      setSubmitError(null);
      setIsUploadingAttachments(true);
      const uploaded: PromptDraftAttachment[] = [];
      const failedNames: string[] = [];
      for (const file of files) {
        try {
          const item = await uploadPromptAttachment.mutateAsync({
            projectId: effectiveProjectId,
            file,
          });
          uploaded.push(item);
        } catch {
          failedNames.push(file.name || "файл");
        }
      }
      if (uploaded.length > 0) {
        setAttachments((current) => [...current, ...uploaded]);
      }
      if (failedNames.length > 0) {
        setSubmitError(`Не удалось прикрепить: ${failedNames.join(", ")}`);
      }
      setIsUploadingAttachments(false);
    },
    [effectiveProjectId, uploadPromptAttachment],
  );

  const handleRemoveAttachment = useCallback((pathToRemove: string) => {
    setAttachments((current) =>
      current.filter((item) => item.path !== pathToRemove),
    );
  }, []);

  const handlePaste = useCallback(
    (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
      const clipboard = event.clipboardData;
      if (!clipboard) return;
      const files: File[] = [];
      for (const item of Array.from(clipboard.items ?? [])) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length === 0 && clipboard.files && clipboard.files.length > 0) {
        files.push(...Array.from(clipboard.files));
      }
      if (files.length === 0) return;
      const text = clipboard.getData("text/plain");
      if (!text) {
        event.preventDefault();
      }
      void handleAttachFiles(files);
    },
    [handleAttachFiles],
  );

  const handleDragOver = useCallback(
    (event: ReactDragEvent<HTMLFormElement>) => {
      if (!Array.from(event.dataTransfer.types ?? []).includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setIsDraggingFiles(true);
    },
    [],
  );

  const handleDragLeave = useCallback(
    (event: ReactDragEvent<HTMLFormElement>) => {
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      ) {
        return;
      }
      setIsDraggingFiles(false);
    },
    [],
  );

  const handleDrop = useCallback(
    (event: ReactDragEvent<HTMLFormElement>) => {
      const files = Array.from(event.dataTransfer.files ?? []);
      setIsDraggingFiles(false);
      if (files.length === 0) return;
      event.preventDefault();
      void handleAttachFiles(files);
    },
    [handleAttachFiles],
  );

  const handleFileInputChange = useCallback(
    (event: ReactChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = "";
      if (files.length > 0) {
        void handleAttachFiles(files);
      }
    },
    [handleAttachFiles],
  );

  const resolvedEnvironment = useMemo(() => {
    const effectiveValue = resolveRootComposeEffectiveEnvironmentValue({
      environmentSelectionValue: creationOptions.environmentSelectionValue,
      environmentProviders,
      isProjectless,
      knownHostIds,
      primaryHostId,
      projectSources,
      reuseThreadOptions,
      reuseThreadOptionsLoading: false,
      selectedReuseEnvironment: null,
    });
    const direct = resolveRootComposeThreadEnvironment({
      environmentValue: effectiveValue,
      projectId: effectiveProjectId,
      environmentProviders,
      providerHostId: primaryHostId,
      providerInputs: {},
    });
    if (direct !== null) return direct;

    if (
      !isProjectless &&
      primaryHostId !== null &&
      findLocalPathProjectSourceForHost(projectSources, primaryHostId) !==
        undefined &&
      environmentProviders?.some(
        (candidate) =>
          candidate.id === PROJECT_CHECKOUT_ENVIRONMENT_PROVIDER_ID,
      )
    ) {
      return {
        type: "provider" as const,
        environmentProviderId: PROJECT_CHECKOUT_ENVIRONMENT_PROVIDER_ID,
        machine: { type: "existing" as const, hostId: primaryHostId },
        inputs: {},
      };
    }

    if (reuseThreadOptions.length > 0) {
      return {
        type: "reuse" as const,
        environmentId: reuseThreadOptions[0]!.environmentId,
      };
    }

    if (
      isProjectless &&
      primaryHostId !== null &&
      environmentProviders?.some(
        (candidate) =>
          candidate.id === PERSONAL_WORKSPACE_ENVIRONMENT_PROVIDER_ID,
      )
    ) {
      return resolveRootComposeThreadEnvironment({
        environmentValue: encodeProviderValue(
          PERSONAL_WORKSPACE_ENVIRONMENT_PROVIDER_ID,
        ),
        projectId: effectiveProjectId,
        environmentProviders,
        providerHostId: primaryHostId,
        providerInputs: {},
      });
    }

    return null;
  }, [
    creationOptions.environmentSelectionValue,
    effectiveProjectId,
    environmentProviders,
    isProjectless,
    knownHostIds,
    primaryHostId,
    projectSources,
    reuseThreadOptions,
  ]);

  const effectiveSubmissionEnvironment = useMemo(() => {
    if (isServerPlaced) {
      return scope === "office" || isProjectless
        ? SERVER_PLACED_THREAD_ENVIRONMENT
        : (resolvedEnvironment ?? SERVER_PLACED_THREAD_ENVIRONMENT);
    }
    return resolvedEnvironment;
  }, [isProjectless, isServerPlaced, resolvedEnvironment, scope]);

  const createThread = useCreateThread();
  const sendMessage = useSendThreadMessage();
  const isSending = createThread.isPending || sendMessage.isPending;

  const isThreadRunning =
    threadQuery.data?.status === "active" ||
    threadQuery.data?.status === "starting";

  const boundThreadLastActivityMs = toTimestampMs(
    threadQuery.data?.updatedAt ?? threadQuery.data?.createdAt,
  );
  const showNewDayBanner =
    Boolean(activeThreadId) &&
    !isThreadRunning &&
    dismissedNewDayThreadId !== activeThreadId &&
    isFromPreviousCalendarDay(boundThreadLastActivityMs);

  const handleSubmit = useCallback(async () => {
    const trimmed = prompt.trim();
    if (
      (!trimmed && attachments.length === 0) ||
      isSending ||
      isUploadingAttachments
    ) {
      return;
    }
    setSubmitError(null);

    const matchedMode =
      attachments.length === 0 ? matchAttentionModeCommand(trimmed) : null;
    if (matchedMode) {
      setAttentionMode(matchedMode);
      setPrompt("");
      const spec = getBentoAttentionModeSpec(matchedMode);
      toast.success(`Режим внимания: ${spec.label}`);
      return;
    }

    const userInput = promptDraftToInput({
      text: prompt,
      attachments,
      mentions: [],
    });
    if (userInput.length === 0) return;

    const resolvedProviderId = creationOptions.selectedProviderId || undefined;
    const resolvedModel =
      creationOptions.activeModel?.model ||
      creationOptions.selectedModel ||
      undefined;

    if (activeThreadId) {
      const sendPayload = {
        id: activeThreadId,
        input: userInput,
        mode: "auto" as const,
        ...(resolvedModel ? { model: resolvedModel } : {}),
        ...(resolvedModel
          ? {
              executionInputSources: {
                ...creationOptions.executionInputSources,
                model: "explicit" as const,
              },
            }
          : {}),
      };
      try {
        await sendMessage.mutateAsync(sendPayload);
        setPrompt("");
        setAttachments([]);
      } catch (error) {
        setSubmitError(
          getMutationErrorMessage({
            error,
            fallbackMessage: "Не удалось отправить сообщение оркестратору",
          }),
        );
      }
      return;
    }

    if (serverPlacedSignInPrompt !== null) {
      setSubmitError(
        "В bb harness ещё не подключена модель — откройте Настройки → Плагины → bb harness",
      );
      return;
    }

    if (effectiveSubmissionEnvironment === null) {
      setSubmitError(
        "Нет готовой среды запуска — откройте полный экран ↗ для выбора хоста",
      );
      return;
    }

    const projectName = currentProject?.name;
    const basePrefix = buildOrchestratorContextPrefix({
      scope,
      projectId: effectiveProjectId,
      projectName,
      projectCount,
      sessionCount: scopeThreads.length,
      isServerPlaced,
    });
    const rolePrefix = formatRoleAgentPrefix(selectedRole);
    const contextPrefix = rolePrefix
      ? `${basePrefix}\n\n${rolePrefix}`
      : basePrefix;
    const explicitExecutionInputSources = {
      ...creationOptions.executionInputSources,
      ...(resolvedProviderId ? { providerId: "explicit" as const } : {}),
      ...(resolvedModel ? { model: "explicit" as const } : {}),
    };
    const createPayload = {
      projectId: effectiveProjectId,
      title:
        scope === "office"
          ? "Глава офиса"
          : `Оркестратор · ${projectName ?? effectiveProjectId}`,
      ...(resolvedProviderId ? { providerId: resolvedProviderId } : {}),
      ...(resolvedModel ? { model: resolvedModel } : {}),
      reasoningLevel: creationOptions.reasoningLevel,
      permissionMode: creationOptions.permissionMode,
      ...(!isServerPlaced &&
      creationOptions.supportsServiceTier &&
      creationOptions.serviceTier
        ? { serviceTier: creationOptions.serviceTier }
        : {}),
      executionInputSources: explicitExecutionInputSources,
      environment: effectiveSubmissionEnvironment,
      input: [
        {
          type: "text" as const,
          text: contextPrefix,
          mentions: [],
          visibility: "agent-only" as const,
        },
        ...userInput,
      ],
    };
    const scopeKey = projectId ?? effectiveProjectId;

    const shouldUseAutoRouting =
      isAutoRouting && !isServerPlaced && providersList.length > 0;

    if (shouldUseAutoRouting) {
      const outcome = await createOrchestratorThreadWithAutoRouting({
        providers: providersList,
        hostId: primaryHostId,
        projectId: effectiveProjectId,
        selectedProviderId: creationOptions.selectedProviderId,
        selectedModel:
          creationOptions.activeModel?.model ||
          creationOptions.selectedModel ||
          "",
        selectedProviderModels: allModelOptions,
        selectedProviderModelLoadFailed:
          creationOptions.modelLoadFailed ?? false,
        preferredPermissionMode: creationOptions.permissionMode,
        launchForCandidate: (candidate) =>
          createThread.mutateAsync({
            ...createPayload,
            providerId: candidate.providerId,
            model: candidate.model,
            permissionMode: candidate.permissionMode,
            executionInputSources: {
              ...creationOptions.executionInputSources,
              providerId: "explicit" as const,
              model: "explicit" as const,
            },
          }),
      });

      if (!outcome.ok) {
        setSubmitError(outcome.error);
        return;
      }

      const created = outcome.result;
      if (outcome.candidate.usedFallback && outcome.candidate.fallbackReason) {
        setRoutingNotice({
          providerId: outcome.candidate.providerId,
          providerDisplayName: outcome.candidate.providerDisplayName,
          model: outcome.candidate.model,
          reason: outcome.candidate.fallbackReason,
        });
      } else {
        setRoutingNotice(null);
      }
      void callPluginRpc(fetch, "custom-instructions", "setThreadRole", {
        threadId: created.id,
        roleId: selectedRole.id,
      }).catch(() => {});
      setOrchestratorThreads((current) => {
        if (scope === "office") {
          return { ...current, office: created.id };
        }
        return {
          ...current,
          projects: {
            ...current.projects,
            [scopeKey]: created.id,
          },
        };
      });
      setPrompt("");
      setAttachments([]);
      return;
    }

    try {
      const created = await createThread.mutateAsync(createPayload);
      setRoutingNotice(null);
      void callPluginRpc(fetch, "custom-instructions", "setThreadRole", {
        threadId: created.id,
        roleId: selectedRole.id,
      }).catch(() => {});
      setOrchestratorThreads((current) => {
        if (scope === "office") {
          return { ...current, office: created.id };
        }
        return {
          ...current,
          projects: {
            ...current.projects,
            [scopeKey]: created.id,
          },
        };
      });
      setPrompt("");
      setAttachments([]);
    } catch (error) {
      setSubmitError(
        getMutationErrorMessage({
          error,
          fallbackMessage: "Не удалось отправить сообщение оркестратору",
        }),
      );
    }
  }, [
    activeThreadId,
    allModelOptions,
    attachments,
    setAttentionMode,
    createThread,
    creationOptions.activeModel,
    creationOptions.executionInputSources,
    creationOptions.modelLoadFailed,
    creationOptions.permissionMode,
    creationOptions.reasoningLevel,
    creationOptions.selectedModel,
    creationOptions.selectedProviderId,
    creationOptions.serviceTier,
    creationOptions.supportsServiceTier,
    currentProject,
    effectiveProjectId,
    effectiveSubmissionEnvironment,
    isAutoRouting,
    isSending,
    isServerPlaced,
    isUploadingAttachments,
    primaryHostId,
    projectCount,
    projectId,
    prompt,
    providersList,
    scope,
    scopeThreads.length,
    selectedRole,
    sendMessage,
    serverPlacedSignInPrompt,
    setOrchestratorThreads,
  ]);

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (isNonImeKey(event, "Enter") && !event.shiftKey) {
        event.preventDefault();
        void handleSubmit();
      }
    },
    [handleSubmit],
  );

  const visibleMessages = useMemo(
    () => conversationMessages.slice(-16),
    [conversationMessages],
  );

  useEffect(() => {
    const container = chatScrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [visibleMessages.length, isThreadRunning]);

  const currentHighlight = summaryHighlights[safeSummaryIndex];
  const emptyHint =
    scope === "office"
      ? "Глава офиса · управляет всеми проектами и сессиями"
      : "Оркестратор проекта · видит сессии и запускает задачи";

  return (
    <div
      data-testid={`bento-orchestrator-widget-${scope}`}
      className="flex min-h-0 flex-1 flex-col justify-between gap-2"
    >
      <div
        data-testid="bento-orchestrator-summary-strip"
        onMouseEnter={() => setIsStripPaused(true)}
        onMouseLeave={() => setIsStripPaused(false)}
        onFocus={() => setIsStripPaused(true)}
        onBlur={() => setIsStripPaused(false)}
        className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border/65 bg-background/45 px-2.5 py-1.5"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              currentHighlight?.tone === "accent"
                ? "bg-primary"
                : currentHighlight?.tone === "success"
                  ? "bg-success"
                  : "bg-muted-foreground/50",
            )}
          />
          <span
            data-testid="bento-orchestrator-summary-text"
            className="truncate text-xs font-medium text-foreground/90"
          >
            {currentHighlight?.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {summaryHighlights.length > 1 ? (
            <div
              className="flex shrink-0 items-center gap-1"
              role="tablist"
              aria-label="Сводки оркестратора"
            >
              {summaryHighlights.map((item, index) => {
                const isActive = index === safeSummaryIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Сводка ${index + 1}`}
                    data-testid={`bento-orchestrator-dot-${index}`}
                    onClick={() => setSummaryIndex(index)}
                    className={cn(
                      "h-1.5 cursor-pointer rounded-full transition-all",
                      isActive
                        ? "w-3.5 bg-primary"
                        : "w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/65",
                    )}
                  />
                );
              })}
            </div>
          ) : null}
          <BentoSwarmConductorPopover
            scopeThreads={scopeThreads}
            excludeThreadId={activeThreadId}
            initialDraft={prompt}
            onRouteToOrchestrator={(text) => {
              setPrompt(text);
              requestAnimationFrame(() => {
                inputRef.current?.focus();
              });
            }}
          />
          {activeThreadId ? (
            <button
              type="button"
              data-testid="bento-orchestrator-new-dialog"
              aria-label="Новый диалог"
              onClick={handleResetBoundThread}
              className="bb-bento-pressable inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
            >
              <Icon name="RotateCcw" className="size-3" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {showNewDayBanner ? (
        <div
          data-testid="bento-orchestrator-new-day-banner"
          className="flex shrink-0 items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/8 px-2.5 py-1 text-2xs"
        >
          <span className="truncate text-foreground/85">
            Диалог за прошлый день · долгая память сохранена
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              data-testid="bento-orchestrator-new-day-button"
              onClick={handleResetBoundThread}
              className="bb-bento-pressable inline-flex h-5 cursor-pointer items-center gap-1 rounded bg-primary/15 px-2 text-2xs font-medium text-primary hover:bg-primary/25"
            >
              <Icon name="RotateCcw" className="size-2.5" aria-hidden="true" />
              <span>Начать новый день</span>
            </button>
            <button
              type="button"
              data-testid="bento-orchestrator-new-day-dismiss"
              aria-label="Скрыть напоминание"
              onClick={() => setDismissedNewDayThreadId(activeThreadId)}
              className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-state-hover hover:text-foreground"
            >
              <Icon name="X" className="size-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {visibleMessages.length > 0 ? (
          <div
            ref={chatScrollRef}
            data-testid="bento-orchestrator-preview"
            className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto rounded-lg border border-border/55 bg-background/30 px-2.5 py-2 select-text"
          >
            {visibleMessages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex min-w-0 flex-col gap-0.5 rounded-md px-2 py-1 text-xs leading-relaxed",
                  message.role === "user"
                    ? "ml-6 bg-secondary/75 text-foreground"
                    : "mr-2 bg-surface-raised/60 text-foreground/95",
                )}
              >
                <span
                  className={cn(
                    "text-2xs font-semibold uppercase tracking-wide",
                    message.role === "assistant"
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {message.role === "assistant" ? "Оркестратор" : "Вы"}
                </span>
                <span className="whitespace-pre-wrap break-words">
                  {message.text}
                </span>
              </div>
            ))}
            {isThreadRunning ? (
              <div className="flex items-center gap-1.5 px-1 text-2xs text-primary">
                <ActivityMotion
                  motion="spin"
                  icon="Spinner"
                  className="size-3"
                  aria-hidden="true"
                />
                <span>Оркестратор работает...</span>
              </div>
            ) : null}
          </div>
        ) : activeThreadId && timelineQuery.isLoading ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/65 px-2.5 py-2 text-xs text-muted-foreground">
            <ActivityMotion
              motion="spin"
              icon="Spinner"
              className="size-3.5"
              aria-hidden="true"
            />
            <span>Загрузка диалога оркестратора...</span>
          </div>
        ) : (
          <div
            data-testid="bento-orchestrator-empty-hint"
            className="flex items-center gap-2 rounded-lg border border-dashed border-border/65 px-2.5 py-2 text-xs text-muted-foreground"
          >
            <Icon name="Bot" className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{emptyHint}</span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-1">
        {activeThreadId && threadQuery.data?.status === "error" ? (
          <div
            role="status"
            data-testid="bento-orchestrator-post-create-error"
            className="flex items-start gap-1.5 rounded-md border border-warning/35 bg-warning/10 px-2 py-1 text-2xs text-foreground/90"
          >
            <Icon
              name="AlertCircle"
              className="mt-0.5 size-3 shrink-0 text-warning"
              aria-hidden="true"
            />
            <span>
              Сбой после создания треда (возможен лимит провайдера). Автопереход
              на резерв отключён, чтобы не потерять контекст и не дублировать
              работу — дождитесь автоповтора или начните новый диалог.
            </span>
          </div>
        ) : null}
        {routingNotice ||
        (autoProviderHint?.usedFallback && autoProviderHint.fallbackReason) ? (
          <div
            data-testid="bento-orchestrator-routing-notice"
            className="flex items-center justify-between gap-2 rounded-md border border-primary/25 bg-primary/8 px-2 py-1 text-2xs text-foreground/90"
          >
            <span className="truncate">
              {routingNotice
                ? `Резерв: ${routingNotice.providerDisplayName} (${routingNotice.model}) · ${routingNotice.reason}`
                : `Авто-резерв: ${autoProviderHint?.candidate?.providerId ?? ""} · ${autoProviderHint?.fallbackReason ?? ""}`}
            </span>
            {routingNotice ? (
              <button
                type="button"
                aria-label="Скрыть уведомление о резерве"
                onClick={() => setRoutingNotice(null)}
                className="inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground"
              >
                <Icon name="X" className="size-2.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
        {(submitError ?? voice.microphoneWarning) ? (
          <p
            role="alert"
            data-testid="bento-orchestrator-error"
            className="truncate text-2xs text-destructive-text"
          >
            {submitError ?? voice.microphoneWarning}
          </p>
        ) : null}
        {attachments.length > 0 || isUploadingAttachments ? (
          <div
            data-testid="bento-orchestrator-attachments"
            className="flex flex-wrap items-center gap-1.5 px-0.5"
          >
            {attachments.map((attachment) => (
              <div
                key={attachment.path}
                data-testid="bento-orchestrator-attachment-item"
                className="group relative inline-flex items-center gap-1.5 rounded-md border border-border/75 bg-surface-raised/85 p-1 pr-5 text-2xs text-foreground"
              >
                {attachment.type === "localImage" ? (
                  <img
                    src={buildProjectAttachmentContentUrl(
                      effectiveProjectId,
                      attachment.path,
                    )}
                    alt={attachment.name}
                    className="size-8 rounded object-cover"
                  />
                ) : (
                  <Icon
                    name="File"
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
                <span className="max-w-[110px] truncate text-2xs">
                  {attachment.name}
                </span>
                <button
                  type="button"
                  data-testid="bento-orchestrator-attachment-remove"
                  aria-label={`Удалить ${attachment.name}`}
                  onClick={() => handleRemoveAttachment(attachment.path)}
                  className="absolute right-0.5 top-0.5 inline-flex size-4 cursor-pointer items-center justify-center rounded-full bg-background/80 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                >
                  <Icon name="X" className="size-2.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            {isUploadingAttachments ? (
              <div className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-border/70 px-2 text-2xs text-muted-foreground">
                <ActivityMotion
                  motion="spin"
                  icon="Spinner"
                  className="size-3"
                  aria-hidden="true"
                />
                <span>Загрузка...</span>
              </div>
            ) : null}
          </div>
        ) : null}
        <form
          data-testid="bento-orchestrator-form"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
          className={cn(
            "flex items-end gap-1.5 rounded-lg border bg-background/60 p-1 transition-colors focus-within:border-primary/50",
            isDraggingFiles
              ? "border-primary bg-primary/8"
              : "border-border/80",
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,*/*"
            data-testid="bento-orchestrator-file-input"
            onChange={handleFileInputChange}
            className="hidden"
          />
          <button
            type="button"
            data-testid="bento-orchestrator-attach-button"
            aria-label="Прикрепить фото или файл"
            disabled={isSending || isUploadingAttachments}
            onClick={() => fileInputRef.current?.click()}
            className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="Paperclip" className="size-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="bento-orchestrator-voice"
            aria-label={resolveVoiceButtonAriaLabel(
              voice.isRecording,
              voice.isProcessing,
            )}
            disabled={isSending || voice.isProcessing}
            onClick={handleVoiceToggle}
            className={cn(
              "bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40",
              voice.isRecording
                ? "bg-destructive/15 text-destructive-text"
                : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
            )}
          >
            <ActivityMotion
              motion="spin"
              active={voice.isProcessing}
              icon={voice.isProcessing ? "Spinner" : "Mic"}
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
          <textarea
            ref={inputRef}
            rows={1}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={isSending}
            data-testid="bento-orchestrator-input"
            aria-label={
              scope === "office"
                ? "Сообщение главе офиса"
                : "Сообщение оркестратору проекта"
            }
            placeholder={
              activeThreadId
                ? "Ответить оркестратору..."
                : scope === "office"
                  ? "Поручить задачу главе офиса..."
                  : "Поручить задачу оркестратору..."
            }
            className="max-h-20 min-h-[28px] flex-1 resize-none bg-transparent px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-60"
          />
          <BentoRolePicker
            compact
            selectedRoleId={selectedRole.id}
            onSelectRole={(role) => {
              setSelectedRole(role);
              if (activeThreadId) {
                void callPluginRpc(
                  fetch,
                  "custom-instructions",
                  "setThreadRole",
                  { threadId: activeThreadId, roleId: role.id },
                ).catch(() => {});
              }
            }}
            testId="bento-orchestrator-role-trigger"
          />
          <Popover open={modelPickerOpen} onOpenChange={setModelPickerOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="bento-orchestrator-model-trigger"
                title={`Модель оркестратора: ${activeModelDisplayLabel}${isServerPlaced ? " (быстрый серверный движок)" : ""}`}
                className="bb-bento-pressable inline-flex h-7 max-w-[140px] shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/70 bg-surface-raised/80 px-2 text-2xs font-medium text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
              >
                {isServerPlaced ? (
                  <span
                    data-testid="bento-orchestrator-server-badge"
                    className="inline-flex shrink-0 items-center text-primary"
                    aria-hidden="true"
                  >
                    <Icon name="Zap" className="size-3" />
                  </span>
                ) : null}
                <span className="truncate">{activeModelDisplayLabel}</span>
                <Icon
                  name="ChevronDown"
                  className="size-3 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={6}
              mobileTitle="Модель оркестратора"
              className="bb-bento-popover w-72 p-2.5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="bb-bento-kicker">Модель оркестратора</span>
                  {activeThreadId ? (
                    <button
                      type="button"
                      data-testid="bento-orchestrator-reset-thread"
                      onClick={handleResetBoundThread}
                      className="bb-bento-pressable inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-2xs font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
                    >
                      <Icon name="Plus" className="size-3" aria-hidden="true" />
                      <span>Новый чат</span>
                    </button>
                  ) : null}
                </div>

                {officeDispatcherRole ? (
                  <button
                    type="button"
                    data-testid="bento-orchestrator-dispatcher-preset"
                    onClick={() => {
                      setSelectedRole(officeDispatcherRole);
                      setSubmitError(null);
                      if (activeThreadId) {
                        void callPluginRpc(
                          fetch,
                          "custom-instructions",
                          "setThreadRole",
                          {
                            threadId: activeThreadId,
                            roleId: officeDispatcherRole.id,
                          },
                        ).catch(() => {});
                      }
                    }}
                    className={cn(
                      "bb-bento-pressable flex h-7 w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2 text-2xs font-medium transition-colors",
                      selectedRole.id === "office-dispatcher"
                        ? "border-primary/45 bg-primary/15 text-primary"
                        : "border-border/70 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground",
                    )}
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <Icon
                        name="Zap"
                        className="size-3 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span className="truncate">Офисный диспетчер</span>
                    </span>
                    {selectedRole.id === "office-dispatcher" ? (
                      <Icon
                        name="Check"
                        className="size-3 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                ) : null}

                {savedModelPref?.providerId && !activeThreadId ? (
                  <button
                    type="button"
                    data-testid="bento-orchestrator-auto-provider"
                    onClick={handleResetToAutoProvider}
                    className="bb-bento-pressable flex h-6 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border/70 bg-background/40 px-2 text-2xs font-medium text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
                  >
                    <span className="truncate">
                      Вернуть авто (Antigravity → Codex)
                    </span>
                    <Icon name="RotateCcw" className="size-3 shrink-0" />
                  </button>
                ) : null}

                {(creationOptions.providerOptions?.length ?? 0) > 1 ? (
                  <div className="flex flex-wrap gap-1">
                    {creationOptions.providerOptions.map((providerOption) => {
                      const isCurrent =
                        providerOption.value ===
                        creationOptions.selectedProviderId;
                      return (
                        <button
                          key={providerOption.value}
                          type="button"
                          onClick={() =>
                            handleSelectProvider(providerOption.value)
                          }
                          className={cn(
                            "bb-bento-pressable h-6 cursor-pointer rounded-md border px-2 text-2xs font-medium transition-colors",
                            isCurrent
                              ? "border-primary/45 bg-primary/15 text-primary"
                              : "border-border/70 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground",
                          )}
                        >
                          {providerOption.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {creationOptions.isLoadingModels ? (
                  <div className="flex items-center gap-1.5 px-2 py-3 text-xs text-muted-foreground">
                    <ActivityMotion
                      motion="spin"
                      icon="Spinner"
                      className="size-3.5"
                      aria-hidden="true"
                    />
                    <span>Загрузка моделей...</span>
                  </div>
                ) : serverPlacedSignInPrompt !== null ? (
                  <div
                    data-testid="bento-orchestrator-server-signin-hint"
                    className="rounded-md border border-border/70 bg-background/50 px-2.5 py-2 text-xs text-muted-foreground"
                  >
                    <p className="font-medium text-foreground">
                      Подключите аккаунт/модель в Настройки → Плагины → bb
                      harness
                    </p>
                  </div>
                ) : allModelOptions.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-muted-foreground">
                    Нет доступных моделей для выбранного провайдера
                  </p>
                ) : (
                  <ul className="bb-bento-row-list max-h-56 px-0.5">
                    {allModelOptions.map((option) => {
                      const isSelected =
                        option.value === creationOptions.selectedModel;
                      return (
                        <li key={option.value}>
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleSelectModel(option.value)}
                            className={cn(
                              "bb-bento-row w-full cursor-pointer justify-between",
                              isSelected && "bg-primary/12 text-primary",
                            )}
                          >
                            <span className="truncate text-xs font-medium">
                              {option.label}
                            </span>
                            {isSelected ? (
                              <Icon
                                name="Check"
                                className="size-3.5 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </PopoverContent>
          </Popover>
          <button
            type="submit"
            disabled={
              isSending ||
              isUploadingAttachments ||
              (prompt.trim().length === 0 && attachments.length === 0)
            }
            data-testid="bento-orchestrator-send"
            aria-label="Отправить оркестратору"
            className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ActivityMotion
              motion="spin"
              active={isSending}
              icon={isSending ? "Spinner" : "Sent"}
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
        </form>
      </div>
    </div>
  );
}
