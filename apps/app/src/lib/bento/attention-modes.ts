import { useEffect } from "react";
import { useSetAtom } from "jotai";
import { toast } from "sonner";
import {
  applyAttentionModeToPlacements,
  BENTO_ATTENTION_MODES,
  bentoAttentionModeSchema,
  getBentoAttentionModeSpec,
  type BentoAttentionModeId,
} from "@bb/domain/bento";
import { isImeComposing } from "@bb/shared-ui/lib/ime-keyboard";
import { createLastKnownLocalStorageStore } from "@/lib/bento/stage-atoms";
import { normalizeScopeDeviceLayouts } from "@/lib/bento/grid-math";
import type {
  BentoDeviceLayoutsMap,
  BentoScopeLayouts,
  BentoWidgetDefinition,
} from "@/lib/bento/types";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";

export const BENTO_ATTENTION_MODE_EVENT = "bb:bento-attention-mode";

function parseBentoAttentionMode(raw: unknown): BentoAttentionModeId | null {
  const parsed = bentoAttentionModeSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export const bentoAttentionModeAtom = createSyncedPreferenceAtom(
  "bento.attentionMode",
  createLastKnownLocalStorageStore<BentoAttentionModeId>(
    "bb.bento.attentionMode.v1",
    parseBentoAttentionMode,
  ),
);

const DIGIT_TO_MODE = new Map<string, BentoAttentionModeId>(
  BENTO_ATTENTION_MODES.map((spec) => [`Digit${spec.shortcutDigit}`, spec.id]),
);

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName;
  if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
    return true;
  }
  if (target.isContentEditable) return true;
  return target.closest("[contenteditable='true']") !== null;
}

export function resolveAttentionModeFromHotkey(
  event: KeyboardEvent,
): BentoAttentionModeId | null {
  if (isImeComposing(event)) return null;
  if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) {
    return null;
  }
  return DIGIT_TO_MODE.get(event.code) ?? null;
}

function parseModeFromEventDetail(
  detail: unknown,
): BentoAttentionModeId | null {
  if (typeof detail === "string") {
    return parseBentoAttentionMode(detail);
  }
  if (typeof detail === "object" && detail !== null && "mode" in detail) {
    return parseBentoAttentionMode((detail as { mode?: unknown }).mode);
  }
  return null;
}

export function dispatchBentoAttentionModeChange(
  mode: BentoAttentionModeId,
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(BENTO_ATTENTION_MODE_EVENT, { detail: { mode } }),
  );
}

export function useBentoAttentionModeHotkeys(): void {
  const setAttentionMode = useSetAtom(bentoAttentionModeAtom);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableKeyboardTarget(event.target)) return;
      const nextMode = resolveAttentionModeFromHotkey(event);
      if (!nextMode) return;
      event.preventDefault();
      setAttentionMode(nextMode);
      const spec = getBentoAttentionModeSpec(nextMode);
      toast.success(`Режим внимания: ${spec.label}`);
    };

    const handleCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      const nextMode = parseModeFromEventDetail(detail);
      if (!nextMode) return;
      setAttentionMode(nextMode);
      const spec = getBentoAttentionModeSpec(nextMode);
      toast.success(`Режим внимания: ${spec.label}`);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener(BENTO_ATTENTION_MODE_EVENT, handleCustomEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(BENTO_ATTENTION_MODE_EVENT, handleCustomEvent);
    };
  }, [setAttentionMode]);
}

export function projectScopeLayoutsForAttentionMode({
  scopeLayouts,
  defaultDeviceLayouts,
  mode,
  scope,
  widgetsById,
}: {
  scopeLayouts: BentoScopeLayouts | undefined;
  defaultDeviceLayouts: BentoDeviceLayoutsMap;
  mode: BentoAttentionModeId;
  scope: "office" | "project";
  widgetsById: ReadonlyMap<string, BentoWidgetDefinition>;
}): BentoScopeLayouts | undefined {
  if (mode === "default") {
    return scopeLayouts;
  }
  const normalized = normalizeScopeDeviceLayouts(
    scopeLayouts,
    defaultDeviceLayouts,
    widgetsById,
  );
  return {
    gridVersion: 2,
    mobile: applyAttentionModeToPlacements({
      placements: normalized.mobile,
      mode,
      scope,
      device: "mobile",
      widgetsById,
    }),
    tablet: applyAttentionModeToPlacements({
      placements: normalized.tablet,
      mode,
      scope,
      device: "tablet",
      widgetsById,
    }),
    desktop: applyAttentionModeToPlacements({
      placements: normalized.desktop,
      mode,
      scope,
      device: "desktop",
      widgetsById,
    }),
  };
}
