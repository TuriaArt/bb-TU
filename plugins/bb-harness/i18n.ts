export function isRussianLocale(): boolean {
  const maybeProcess = (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  if (maybeProcess?.env?.VITEST) return false;
  const metaEnv = (
    import.meta as { env?: { VITEST?: unknown; MODE?: string } }
  ).env;
  if (metaEnv?.VITEST || metaEnv?.MODE === "test") return false;
  try {
    const stored = globalThis.localStorage
      ?.getItem("bb.locale")
      ?.trim()
      .toLowerCase();
    if (
      stored === "en" ||
      stored?.startsWith("en-") ||
      stored?.startsWith("en_")
    ) {
      return false;
    }
    if (
      stored === "ru" ||
      stored?.startsWith("ru-") ||
      stored?.startsWith("ru_")
    ) {
      return true;
    }
    if (stored === "system") {
      return (
        typeof navigator !== "undefined" &&
        navigator.language?.toLowerCase().startsWith("ru") === true
      );
    }
  } catch {
    // Ignore storage access errors
  }
  return true;
}

export function tr(en: string, ru: string): string {
  return isRussianLocale() ? ru : en;
}

export function pluralRu(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const abs = Math.abs(count) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}
