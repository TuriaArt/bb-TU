import { eq } from "drizzle-orm";
import { appSettingsValues, type DbConnection as AppDatabase } from "@bb/db";
import type { AiServiceRegistration } from "./ai-service-registry.js";

export type WhisperApiProvider = "groq" | "openai" | "custom";

export interface WhisperApiConfig {
  provider: WhisperApiProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
  language?: string;
}

export interface WhisperApiPublicConfig {
  configured: boolean;
  provider: WhisperApiProvider;
  baseUrl: string;
  model: string;
  language: string;
  keyPreview: string | null;
}

export const GROQ_WHISPER_BASE_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions";
export const GROQ_WHISPER_DEFAULT_MODEL = "whisper-large-v3-turbo";

export const OPENAI_WHISPER_BASE_URL =
  "https://api.openai.com/v1/audio/transcriptions";
export const OPENAI_WHISPER_DEFAULT_MODEL = "whisper-1";

const SETTING_KEY = "voice.whisperApi";
const DEFAULT_WHISPER_LANGUAGE = "ru";
const DEFAULT_WHISPER_PROMPT =
  "GG, BB, Bento, сайдбар, виджет, сетка, колонки, ячейки, провайдер, модель, коммит, релиз, сборка, деплой, плагин, PR, API.";

export function validateWhisperBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Некорректный URL эндпоинта Whisper API");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("URL эндпоинта Whisper API должен использовать http:// или https://");
  }
  const host = parsed.hostname.toLowerCase();
  if (host === "169.254.169.254" || host === "metadata.google.internal") {
    throw new Error("Запрещённый адрес эндпоинта Whisper API");
  }
  return parsed.toString();
}

function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 8) return "••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function readWhisperApiConfig(db: AppDatabase): WhisperApiConfig | null {
  const row = db
    .select({ value: appSettingsValues.value })
    .from(appSettingsValues)
    .where(eq(appSettingsValues.key, SETTING_KEY))
    .get();
  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value) as Partial<WhisperApiConfig>;
      const apiKey = typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "";
      if (apiKey.length > 0) {
        const provider: WhisperApiProvider =
          parsed.provider === "openai" || parsed.provider === "custom"
            ? parsed.provider
            : "groq";
        const baseUrl =
          typeof parsed.baseUrl === "string" && parsed.baseUrl.trim().length > 0
            ? parsed.baseUrl.trim()
            : provider === "openai"
              ? OPENAI_WHISPER_BASE_URL
              : GROQ_WHISPER_BASE_URL;
        const model =
          typeof parsed.model === "string" && parsed.model.trim().length > 0
            ? parsed.model.trim()
            : provider === "openai"
              ? OPENAI_WHISPER_DEFAULT_MODEL
              : GROQ_WHISPER_DEFAULT_MODEL;
        const language =
          typeof parsed.language === "string" && parsed.language.trim().length > 0
            ? parsed.language.trim()
            : undefined;
        return { provider, apiKey, baseUrl, model, language };
      }
    } catch {
      return null;
    }
  }

  const envGroqKey = process.env.GROQ_API_KEY?.trim() ?? "";
  if (envGroqKey.length > 0) {
    return {
      provider: "groq",
      apiKey: envGroqKey,
      baseUrl: GROQ_WHISPER_BASE_URL,
      model: GROQ_WHISPER_DEFAULT_MODEL,
    };
  }
  return null;
}

export function readWhisperApiPublicConfig(
  db: AppDatabase,
): WhisperApiPublicConfig {
  const current = readWhisperApiConfig(db);
  if (current === null) {
    return {
      configured: false,
      provider: "groq",
      baseUrl: GROQ_WHISPER_BASE_URL,
      model: GROQ_WHISPER_DEFAULT_MODEL,
      language: "",
      keyPreview: null,
    };
  }
  return {
    configured: true,
    provider: current.provider,
    baseUrl: current.baseUrl,
    model: current.model,
    language: current.language ?? "",
    keyPreview: maskApiKey(current.apiKey),
  };
}

export function writeWhisperApiConfig(
  db: AppDatabase,
  input: {
    provider?: WhisperApiProvider;
    apiKey?: string;
    baseUrl?: string;
    model?: string;
    language?: string;
    clear?: boolean;
  },
): WhisperApiPublicConfig {
  if (input.clear === true) {
    db.delete(appSettingsValues)
      .where(eq(appSettingsValues.key, SETTING_KEY))
      .run();
    return readWhisperApiPublicConfig(db);
  }

  const existing = readWhisperApiConfig(db);
  const apiKey =
    typeof input.apiKey === "string" && input.apiKey.trim().length > 0
      ? input.apiKey.trim()
      : (existing?.apiKey ?? "");

  if (apiKey.length === 0) {
    db.delete(appSettingsValues)
      .where(eq(appSettingsValues.key, SETTING_KEY))
      .run();
    return readWhisperApiPublicConfig(db);
  }

  const provider: WhisperApiProvider =
    input.provider === "openai" || input.provider === "custom"
      ? input.provider
      : input.provider === "groq"
        ? "groq"
        : (existing?.provider ?? "groq");
  const providerChanged = existing !== null && existing.provider !== provider;
  const defaultUrl =
    provider === "openai" ? OPENAI_WHISPER_BASE_URL : GROQ_WHISPER_BASE_URL;
  const defaultModel =
    provider === "openai"
      ? OPENAI_WHISPER_DEFAULT_MODEL
      : GROQ_WHISPER_DEFAULT_MODEL;
  const rawBaseUrl =
    typeof input.baseUrl === "string" && input.baseUrl.trim().length > 0
      ? input.baseUrl.trim()
      : providerChanged
        ? defaultUrl
        : (existing?.baseUrl ?? defaultUrl);
  const baseUrl = validateWhisperBaseUrl(rawBaseUrl);
  const model =
    typeof input.model === "string" && input.model.trim().length > 0
      ? input.model.trim()
      : providerChanged
        ? defaultModel
        : (existing?.model ?? defaultModel);
  const language =
    typeof input.language === "string"
      ? input.language.trim()
      : (existing?.language ?? "");

  const payload: WhisperApiConfig = {
    provider,
    apiKey,
    baseUrl,
    model,
    ...(language.length > 0 ? { language } : {}),
  };
  const now = Date.now();
  db.insert(appSettingsValues)
    .values({
      key: SETTING_KEY,
      value: JSON.stringify(payload),
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: appSettingsValues.key,
      set: {
        value: JSON.stringify(payload),
        updatedAt: now,
      },
    })
    .run();
  return readWhisperApiPublicConfig(db);
}

export function createWhisperApiRegistration(
  db: AppDatabase,
): AiServiceRegistration {
  return {
    pluginId: "bb--core",
    id: "whisper-api",
    displayName: "Groq / Whisper API",
    builtin: true,
    complete: null,
    status: async () => {
      const cfg = readWhisperApiConfig(db);
      if (cfg === null) {
        return {
          ready: false,
          message: "Добавьте API-ключ Groq или OpenAI в Настройки → Голосовой ввод",
        };
      }
      return {
        ready: true,
      };
    },
    transcribe: async (file, options) => {
      const cfg = readWhisperApiConfig(db);
      if (cfg === null) {
        throw new Error("Whisper API key is not configured");
      }

      const form = new FormData();
      const fileName =
        file.name && file.name.trim().length > 0 ? file.name : "voice.webm";
      form.append("file", file, fileName);
      form.append("model", cfg.model);
      const normalizedLang = cfg.language?.trim().toLowerCase();
      const resolvedLanguage =
        normalizedLang === "auto"
          ? undefined
          : cfg.language?.trim() || DEFAULT_WHISPER_LANGUAGE;
      if (resolvedLanguage) {
        form.append("language", resolvedLanguage);
      }
      const explicitHint = options.hint?.trim();
      const promptHint =
        explicitHint ||
        (resolvedLanguage?.toLowerCase() === "ru"
          ? DEFAULT_WHISPER_PROMPT
          : undefined);
      if (promptHint) {
        form.append("prompt", promptHint);
      }

      const trimmedBase = cfg.baseUrl.replace(/\/+$/, "");
      const endpointUrl = trimmedBase.endsWith("/v1")
        ? `${trimmedBase}/audio/transcriptions`
        : cfg.baseUrl;

      const response = await fetch(endpointUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: form,
        signal: options.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw new Error(
          `Whisper API HTTP ${response.status}: ${errorText.slice(0, 240) || response.statusText}`,
        );
      }

      const bodyText = await response.text();
      let json: { text?: unknown };
      try {
        json = JSON.parse(bodyText) as { text?: unknown };
      } catch {
        throw new Error(
          `Whisper API returned non-JSON payload: ${bodyText.slice(0, 120)}`,
        );
      }
      if (typeof json.text !== "string") {
        throw new Error("Whisper API returned an unexpected payload");
      }
      return json.text.trim();
    },
  };
}
