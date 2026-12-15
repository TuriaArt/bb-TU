import type { ContextSnapshot } from "@bb/domain";

export type ContextPressureLevel = "calm" | "recommended" | "critical";

export interface ContextUsageInput {
  usedTokens?: number | null;
  modelContextWindow?: number | null;
  contextWindowTokens?: number | null;
  estimated?: boolean | null;
  snapshot?: ContextSnapshot | null;
}

export interface AnalyzedContextCategory {
  id: string;
  label: string;
  tokens: number;
  shareOfWindow: number;
}

export interface ContextUsageAnalysis {
  usedTokens: number;
  contextWindowTokens: number;
  usedPercent: number;
  autoCompactAtTokens: number | null;
  autoCompactPercent: number | null;
  percentToAutoCompact: number | null;
  estimated: boolean;
  pressure: ContextPressureLevel;
  usedCategories: AnalyzedContextCategory[];
}

const HANDOFF_RECOMMEND_PERCENT = 25;
const HANDOFF_CRITICAL_PERCENT = 75;
const AUTO_COMPACT_RECOMMEND_RATIO = 0.6;
const AUTO_COMPACT_CRITICAL_RATIO = 0.85;

const CATEGORY_LABEL_MAP: Record<string, string> = {
  system: "Системный промпт",
  system_prompt: "Системный промпт",
  "system prompt": "Системный промпт",
  tools: "Инструменты",
  tool_definitions: "Инструменты",
  mcp_tools: "MCP-инструменты",
  messages: "История диалога",
  conversation: "История диалога",
  history: "История диалога",
  files: "Файлы и вложения",
  context_files: "Файлы и вложения",
  attachments: "Вложения",
  skills: "Навыки",
  memory: "Память",
  custom: "Инструкции",
  custom_instructions: "Инструкции",
};

export function formatCompactTokens(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens < 0) {
    return "0";
  }
  if (tokens >= 1_000_000) {
    return `${Number((tokens / 1_000_000).toFixed(1))}M`;
  }
  if (tokens >= 100_000) {
    return `${Math.round(tokens / 1_000)}k`;
  }
  if (tokens >= 1_000) {
    return `${Number((tokens / 1_000).toFixed(1))}k`;
  }
  return `${Math.round(tokens)}`;
}

function localizeCategoryLabel(id: string, label: string): string {
  const normalizedId = id.trim().toLowerCase();
  const normalizedLabel = label.trim().toLowerCase();
  return (
    CATEGORY_LABEL_MAP[normalizedId] ??
    CATEGORY_LABEL_MAP[normalizedLabel] ??
    label
  );
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function analyzeContextUsage(
  usage: ContextUsageInput | null | undefined,
): ContextUsageAnalysis | null {
  if (!usage) {
    return null;
  }

  const snapshot = usage.snapshot ?? null;
  const usedTokens = snapshot?.usedTokens ?? usage.usedTokens;
  const contextWindowTokens =
    snapshot?.contextWindowTokens ??
    usage.modelContextWindow ??
    usage.contextWindowTokens;

  if (
    typeof usedTokens !== "number" ||
    !Number.isFinite(usedTokens) ||
    usedTokens < 0 ||
    typeof contextWindowTokens !== "number" ||
    !Number.isFinite(contextWindowTokens) ||
    contextWindowTokens <= 0
  ) {
    return null;
  }

  const usedPercent = clampPercent((usedTokens / contextWindowTokens) * 100);

  const rawAutoCompact = snapshot?.autoCompactAtTokens ?? null;
  const autoCompactAtTokens =
    typeof rawAutoCompact === "number" &&
    Number.isFinite(rawAutoCompact) &&
    rawAutoCompact > 0
      ? rawAutoCompact
      : null;

  const autoCompactPercent =
    autoCompactAtTokens !== null
      ? clampPercent((autoCompactAtTokens / contextWindowTokens) * 100)
      : null;

  const autoCompactRatio =
    autoCompactAtTokens !== null ? usedTokens / autoCompactAtTokens : null;

  const percentToAutoCompact =
    autoCompactRatio !== null ? clampPercent(autoCompactRatio * 100) : null;

  let pressure: ContextPressureLevel = "calm";
  if (
    usedPercent >= HANDOFF_CRITICAL_PERCENT ||
    (autoCompactRatio !== null &&
      autoCompactRatio >= AUTO_COMPACT_CRITICAL_RATIO)
  ) {
    pressure = "critical";
  } else if (
    usedPercent >= HANDOFF_RECOMMEND_PERCENT ||
    (autoCompactRatio !== null &&
      autoCompactRatio >= AUTO_COMPACT_RECOMMEND_RATIO)
  ) {
    pressure = "recommended";
  }

  const usedCategories: AnalyzedContextCategory[] = (snapshot?.categories ?? [])
    .filter((category) => category.kind === "used" && category.tokens > 0)
    .slice()
    .sort((a, b) => b.tokens - a.tokens)
    .map((category) => ({
      id: category.id,
      label: localizeCategoryLabel(category.id, category.label),
      tokens: category.tokens,
      shareOfWindow: Number(
        ((category.tokens / contextWindowTokens) * 100).toFixed(1),
      ),
    }));

  return {
    usedTokens,
    contextWindowTokens,
    usedPercent,
    autoCompactAtTokens,
    autoCompactPercent,
    percentToAutoCompact,
    estimated: Boolean(snapshot?.estimated ?? usage.estimated ?? false),
    pressure,
    usedCategories,
  };
}
