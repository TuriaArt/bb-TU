export interface FallbackModelEntry {
  providerId: string | null;
  model: string;
}

/**
 * Parses a comma-separated list of fallback models (`model-id` or `providerId:model-id`),
 * trimming whitespace, dropping empty entries, and deduplicating by `(providerId, model)`.
 */
export function parseFallbackModels(raw: string): FallbackModelEntry[] {
  const entries: FallbackModelEntry[] = [];
  const seen = new Set<string>();

  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (trimmed.length === 0) continue;

    const colonIndex = trimmed.indexOf(":");
    let providerId: string | null = null;
    let model: string;

    if (colonIndex !== -1) {
      const prefix = trimmed.slice(0, colonIndex).trim();
      const suffix = trimmed.slice(colonIndex + 1).trim();
      if (suffix.length === 0) continue;
      providerId = prefix.length > 0 ? prefix : null;
      model = suffix;
    } else {
      model = trimmed;
    }

    const key = `${providerId ?? ""}:${model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ providerId, model });
  }

  return entries;
}

export interface PickNextFallbackModelInput {
  entries: FallbackModelEntry[];
  providerId: string | null;
  currentModel: string | null;
  triedModels: readonly string[];
}

/**
 * Picks the next unused fallback model matching `providerId` and not equal to `currentModel`.
 */
export function pickNextFallbackModel(
  input: PickNextFallbackModelInput,
): string | null {
  const tried = new Set(input.triedModels);
  for (const entry of input.entries) {
    if (entry.providerId !== null && entry.providerId !== input.providerId) {
      continue;
    }
    if (input.currentModel !== null && entry.model === input.currentModel) {
      continue;
    }
    if (tried.has(entry.model)) {
      continue;
    }
    return entry.model;
  }
  return null;
}
