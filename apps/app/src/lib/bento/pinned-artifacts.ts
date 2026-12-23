import { useEffect } from "react";
import { useStore } from "jotai";
import { toast } from "sonner";
import {
  BENTO_PINNED_ARTIFACTS_MAX_ENTRIES,
  bentoPinnedArtifactSchema,
  type BentoPinnedArtifact,
  type BentoPinnedArtifactsMap,
} from "@bb/domain";
import {
  addWidgetToScopeLayouts,
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  getProjectScopeKey,
  OFFICE_SCOPE_KEY,
  OFFICE_WIDGET_META_BY_ID,
  PROJECT_WIDGET_META_BY_ID,
  removeTileFromScopeLayouts,
  type BentoWidgetCatalogMeta,
  type BentoWidgetSize,
  type BentoWidgetSizingMeta,
} from "@bb/domain/bento";
import { bentoLayoutsAtom } from "@/lib/bento/atoms";
import { createLastKnownLocalStorageStore } from "@/lib/bento/stage-atoms";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";

export const BENTO_PIN_INLINE_VIS_EVENT = "bb:bento-pin-inline-vis";
export const PINNED_ARTIFACT_WIDGET_PREFIX = "pinned-artifact:";

export const PINNED_ARTIFACT_SIZES: readonly BentoWidgetSize[] = [
  [8, 4],
  [6, 4],
  [8, 6],
  [12, 6],
  [4, 4],
];

export const PINNED_ARTIFACT_SIZING_META: BentoWidgetSizingMeta = {
  sizes: PINNED_ARTIFACT_SIZES,
  minCols: 4,
  minRows: 4,
  mobilePriority: 2,
  mobileSize: [4, 4],
  allowMultiple: false,
};

export interface BentoPinInlineVisEventDetail {
  kind: BentoPinnedArtifact["kind"];
  title: string;
  htmlContent?: string;
  filePath?: string;
  environmentId?: string;
  sourceThreadId?: string;
  projectId?: string;
  targetScope?: "office" | "project";
}

function parseBentoPinnedArtifactsMap(
  raw: unknown,
): BentoPinnedArtifactsMap | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const result: BentoPinnedArtifactsMap = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (!key) continue;
    const parsed = bentoPinnedArtifactSchema.safeParse(entry);
    if (parsed.success) {
      result[key] = parsed.data;
    }
    if (Object.keys(result).length >= BENTO_PINNED_ARTIFACTS_MAX_ENTRIES) {
      break;
    }
  }
  return result;
}

export const bentoPinnedArtifactsAtom = createSyncedPreferenceAtom(
  "bento.pinnedArtifacts",
  createLastKnownLocalStorageStore<BentoPinnedArtifactsMap>(
    "bb.bento.pinnedArtifacts.v1",
    parseBentoPinnedArtifactsMap,
  ),
);

export function makePinnedArtifactWidgetId(id: string): string {
  return `${PINNED_ARTIFACT_WIDGET_PREFIX}${id}`;
}

export function parsePinnedArtifactWidgetId(widgetId: string): string | null {
  if (!widgetId.startsWith(PINNED_ARTIFACT_WIDGET_PREFIX)) {
    return null;
  }
  const id = widgetId.slice(PINNED_ARTIFACT_WIDGET_PREFIX.length);
  return id.length > 0 ? id : null;
}

export function createPinnedArtifactWidgetMeta(
  artifact: BentoPinnedArtifact,
): BentoWidgetCatalogMeta {
  return {
    id: makePinnedArtifactWidgetId(artifact.id),
    title: artifact.title,
    icon: artifact.kind === "html-inline" ? "AppWindow" : "FileText",
    scopes: [artifact.scopeKey === OFFICE_SCOPE_KEY ? "office" : "project"],
    sizes: PINNED_ARTIFACT_SIZES,
    minCols: PINNED_ARTIFACT_SIZING_META.minCols,
    minRows: PINNED_ARTIFACT_SIZING_META.minRows,
    mobilePriority: PINNED_ARTIFACT_SIZING_META.mobilePriority,
    mobileSize: PINNED_ARTIFACT_SIZING_META.mobileSize,
    allowMultiple: false,
  };
}

export function hashHtmlContent(html: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < html.length; i += 1) {
    hash ^= html.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function generateArtifactId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID().slice(0, 12);
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function resolvePinnedArtifactScopeKey(
  detail: Pick<BentoPinInlineVisEventDetail, "projectId" | "targetScope">,
): string {
  const projectId = detail.projectId?.trim();
  if (projectId && detail.targetScope !== "office") {
    return getProjectScopeKey(projectId);
  }
  return OFFICE_SCOPE_KEY;
}

function buildScopeSizingMap(
  scopeKey: string,
  extraWidgetIds: readonly string[],
): ReadonlyMap<string, Partial<BentoWidgetSizingMeta>> {
  const baseCatalog =
    scopeKey === OFFICE_SCOPE_KEY
      ? OFFICE_WIDGET_META_BY_ID
      : PROJECT_WIDGET_META_BY_ID;
  const map = new Map<string, Partial<BentoWidgetSizingMeta>>(baseCatalog);
  for (const widgetId of extraWidgetIds) {
    map.set(widgetId, PINNED_ARTIFACT_SIZING_META);
  }
  return map;
}

export function findMatchingPinnedArtifact(
  artifacts: BentoPinnedArtifactsMap,
  scopeKey: string,
  detail: BentoPinInlineVisEventDetail,
): BentoPinnedArtifact | undefined {
  const incomingHash =
    detail.kind === "html-inline" && detail.htmlContent !== undefined
      ? hashHtmlContent(detail.htmlContent)
      : null;

  for (const existing of Object.values(artifacts)) {
    if (existing.scopeKey !== scopeKey || existing.kind !== detail.kind) {
      continue;
    }
    if (detail.kind === "html-inline") {
      if (
        incomingHash !== null &&
        existing.htmlContent !== undefined &&
        hashHtmlContent(existing.htmlContent) === incomingHash
      ) {
        return existing;
      }
    } else if (detail.filePath && existing.filePath === detail.filePath) {
      return existing;
    }
  }
  return undefined;
}

export function upsertPinnedArtifact(
  current: BentoPinnedArtifactsMap,
  detail: BentoPinInlineVisEventDetail,
): {
  next: BentoPinnedArtifactsMap;
  artifact: BentoPinnedArtifact;
  created: boolean;
} | null {
  const scopeKey = resolvePinnedArtifactScopeKey(detail);
  const existing = findMatchingPinnedArtifact(current, scopeKey, detail);
  const id = existing?.id ?? generateArtifactId();

  if (
    !existing &&
    Object.keys(current).length >= BENTO_PINNED_ARTIFACTS_MAX_ENTRIES
  ) {
    return null;
  }

  const normalizedTitle =
    detail.title.trim().slice(0, 160) || "Закреплённый артефакт";
  const normalizedHtml =
    detail.htmlContent !== undefined
      ? detail.htmlContent.slice(0, 150_000)
      : existing?.htmlContent;

  const artifact: BentoPinnedArtifact = {
    id,
    scopeKey,
    title: normalizedTitle,
    kind: detail.kind,
    ...(normalizedHtml !== undefined ? { htmlContent: normalizedHtml } : {}),
    ...(detail.filePath !== undefined
      ? { filePath: detail.filePath.slice(0, 500) }
      : existing?.filePath !== undefined
        ? { filePath: existing.filePath }
        : {}),
    ...(detail.environmentId !== undefined
      ? { environmentId: detail.environmentId.slice(0, 160) }
      : existing?.environmentId !== undefined
        ? { environmentId: existing.environmentId }
        : {}),
    ...(detail.sourceThreadId !== undefined
      ? { sourceThreadId: detail.sourceThreadId.slice(0, 160) }
      : existing?.sourceThreadId !== undefined
        ? { sourceThreadId: existing.sourceThreadId }
        : {}),
    autoRefreshSeconds: existing?.autoRefreshSeconds ?? 0,
    pinnedAt: existing?.pinnedAt ?? Date.now(),
  };

  return {
    next: {
      ...current,
      [id]: artifact,
    },
    artifact,
    created: !existing,
  };
}

export function useBentoPinInlineVisBridge(): void {
  const store = useStore();

  useEffect(() => {
    const handlePinEvent = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const detail = event.detail as BentoPinInlineVisEventDetail | undefined;
      if (!detail || !detail.kind || !detail.title) return;

      const current = store.get(bentoPinnedArtifactsAtom);
      const upserted = upsertPinnedArtifact(current, detail);
      if (!upserted) {
        toast.error(
          `Достигнут лимит (${BENTO_PINNED_ARTIFACTS_MAX_ENTRIES}) закреплённых артефактов`,
        );
        return;
      }

      store.set(bentoPinnedArtifactsAtom, upserted.next);
      const pinned = upserted.artifact;
      const widgetId = makePinnedArtifactWidgetId(pinned.id);

      const currentLayouts = store.get(bentoLayoutsAtom);
      const defaultLayouts =
        pinned.scopeKey === OFFICE_SCOPE_KEY
          ? DEFAULT_OFFICE_DEVICE_LAYOUTS
          : DEFAULT_PROJECT_DEVICE_LAYOUTS;
      const currentScope = currentLayouts[pinned.scopeKey];
      const existingWidgetIds = new Set<string>([widgetId]);
      for (const deviceList of [
        currentScope?.desktop,
        currentScope?.tablet,
        currentScope?.mobile,
      ]) {
        if (!deviceList) continue;
        for (const placement of deviceList) {
          if (parsePinnedArtifactWidgetId(placement.widgetId) !== null) {
            existingWidgetIds.add(placement.widgetId);
          }
        }
      }
      const sizingMap = buildScopeSizingMap(pinned.scopeKey, [
        ...existingWidgetIds,
      ]);
      const nextScope = addWidgetToScopeLayouts(
        currentScope,
        defaultLayouts,
        sizingMap,
        widgetId,
        {
          device: "all",
          tileId: `tile-${widgetId}`,
        },
      );
      store.set(bentoLayoutsAtom, {
        ...currentLayouts,
        [pinned.scopeKey]: nextScope,
      });

      toast.success("Закреплено на доску Bento");
    };

    window.addEventListener(BENTO_PIN_INLINE_VIS_EVENT, handlePinEvent);
    return () => {
      window.removeEventListener(BENTO_PIN_INLINE_VIS_EVENT, handlePinEvent);
    };
  }, [store]);
}

export function removePinnedArtifactFromLayouts(
  currentLayouts: Parameters<typeof removeTileFromScopeLayouts>[0],
  scopeKey: string,
  artifactId: string,
) {
  const widgetId = makePinnedArtifactWidgetId(artifactId);
  const defaultLayouts =
    scopeKey === OFFICE_SCOPE_KEY
      ? DEFAULT_OFFICE_DEVICE_LAYOUTS
      : DEFAULT_PROJECT_DEVICE_LAYOUTS;
  const sizingMap = buildScopeSizingMap(scopeKey, [widgetId]);
  return removeTileFromScopeLayouts(
    currentLayouts,
    defaultLayouts,
    sizingMap,
    { widgetId },
    "all",
  );
}
