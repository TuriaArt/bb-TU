import { useEffect, useState } from "react";
import { Button } from "@bb/shared-ui/button";
import { Input } from "@bb/shared-ui/input";
import { cn } from "@bb/shared-ui/lib/utils";
import { invalidateSystemConfig } from "@/hooks/cache-owners/system-cache-effects";
import { appQueryClient } from "@/lib/app-query-client";
import { fetchWithAppSurface } from "@/lib/app-surface";

type WhisperApiProvider = "groq" | "openai" | "custom";

interface WhisperApiPublicConfig {
  configured: boolean;
  provider: WhisperApiProvider;
  baseUrl: string;
  model: string;
  language: string;
  keyPreview: string | null;
}

const PROVIDER_DEFAULTS: Record<
  WhisperApiProvider,
  { label: string; baseUrl: string; model: string }
> = {
  groq: {
    label: "Groq Whisper",
    baseUrl: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3-turbo",
  },
  openai: {
    label: "OpenAI Whisper",
    baseUrl: "https://api.openai.com/v1/audio/transcriptions",
    model: "whisper-1",
  },
  custom: {
    label: "Свой URL",
    baseUrl: "https://api.groq.com/openai/v1/audio/transcriptions",
    model: "whisper-large-v3-turbo",
  },
};

async function putWhisperApiConfig(
  payload: Record<string, unknown>,
): Promise<WhisperApiPublicConfig> {
  const response = await fetchWithAppSurface("/api/v1/system/voice/whisper-api", {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as {
        message?: string;
        error?: { message?: string } | string;
      };
      const msg =
        typeof body.message === "string"
          ? body.message
          : typeof body.error === "string"
            ? body.error
            : body.error?.message;
      if (msg) detail = msg;
    } catch {
      // keep HTTP status fallback
    }
    throw new Error(detail);
  }
  return (await response.json()) as WhisperApiPublicConfig;
}

type WhisperApiSubmitResult =
  | { ok: true; data: WhisperApiPublicConfig }
  | { ok: false; message: string };

async function submitWhisperApiConfig(
  payload: Record<string, unknown>,
  fallbackError: string,
): Promise<WhisperApiSubmitResult> {
  try {
    const data = await putWhisperApiConfig(payload);
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : fallbackError,
    };
  }
}
export function WhisperApiSettingsCard() {
  const [provider, setProvider] = useState<WhisperApiProvider>("groq");
  const [savedProvider, setSavedProvider] = useState<WhisperApiProvider | null>(
    null,
  );
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(PROVIDER_DEFAULTS.groq.baseUrl);
  const [model, setModel] = useState(PROVIDER_DEFAULTS.groq.model);
  const [language, setLanguage] = useState("ru");
  const [configured, setConfigured] = useState(false);
  const [keyPreview, setKeyPreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchWithAppSurface("/api/v1/system/voice/whisper-api", {
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WhisperApiPublicConfig | null) => {
        if (!active || !data) return;
        setConfigured(data.configured);
        setKeyPreview(data.keyPreview);
        setProvider(data.provider);
        setSavedProvider(data.configured ? data.provider : null);
        setBaseUrl(data.baseUrl);
        setModel(data.model);
        setLanguage(data.language || "ru");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleProviderSelect = (next: WhisperApiProvider) => {
    setProvider(next);
    if (next !== "custom") {
      setBaseUrl(PROVIDER_DEFAULTS[next].baseUrl);
      setModel(PROVIDER_DEFAULTS[next].model);
    }
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    const trimmedKey = apiKey.trim();
    const switchedProvider =
      configured && savedProvider !== null && savedProvider !== provider;
    if ((!configured || switchedProvider) && trimmedKey.length === 0) {
      setErrorMessage(
        switchedProvider
          ? "Введите API-ключ для нового провайдера"
          : "Вставьте API-ключ (например, gsk_... для Groq)",
      );
      return;
    }
    const payload: Record<string, unknown> = {
      provider,
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      language: language.trim(),
    };
    if (trimmedKey.length > 0) {
      payload.apiKey = trimmedKey;
    }
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const result = await submitWhisperApiConfig(
      payload,
      "Не удалось сохранить ключ",
    );
    if (result.ok) {
      setConfigured(result.data.configured);
      setKeyPreview(result.data.keyPreview);
      setSavedProvider(result.data.configured ? result.data.provider : null);
      setApiKey("");
      setStatusMessage("Сохранено · распознавание голоса активно");
      invalidateSystemConfig({ queryClient: appQueryClient });
    } else {
      setErrorMessage(result.message);
    }
    setIsSaving(false);
  };

  const handleClear = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    const result = await submitWhisperApiConfig(
      { clear: true },
      "Не удалось удалить ключ",
    );
    if (result.ok) {
      setConfigured(result.data.configured);
      setKeyPreview(result.data.keyPreview);
      setSavedProvider(result.data.configured ? result.data.provider : null);
      setApiKey("");
      setStatusMessage(
        result.data.configured
          ? "Сохранённый ключ удалён (активен ключ из GROQ_API_KEY)"
          : "Ключ удалён",
      );
      invalidateSystemConfig({ queryClient: appQueryClient });
    } else {
      setErrorMessage(result.message);
    }
    setIsSaving(false);
  };

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-border bg-surface-raised/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-medium text-foreground">
            Облачный Whisper по API-ключу (Groq / OpenAI)
          </div>
          <p className="text-[11px] text-muted-foreground">
            Без установки локальных моделей — быстрое распознавание через Groq Whisper или любой OpenAI-совместимый API.
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-medium",
            configured
              ? "bg-success/15 text-success"
              : "bg-secondary text-muted-foreground",
          )}
        >
          {configured ? `Активен · ${keyPreview ?? "ключ"}` : "Не настроен"}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(["groq", "openai", "custom"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => handleProviderSelect(item)}
            className={cn(
              "h-7 cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors",
              provider === item
                ? "border-primary/50 bg-primary/15 text-primary"
                : "border-border bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground",
            )}
          >
            {PROVIDER_DEFAULTS[item].label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">API-ключ</span>
          <Input
            type="password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={
              configured
                ? `Сохранён (${keyPreview ?? "••••"}) — введите новый для замены`
                : provider === "groq"
                  ? "gsk_..."
                  : "sk-..."
            }
            className="h-8 text-xs"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Модель</span>
            <Input
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="whisper-large-v3-turbo"
              className="h-8 text-xs"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Язык (ru / auto)</span>
            <Input
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              placeholder="ru (или auto)"
              className="h-8 text-xs"
            />
          </label>
        </div>
      </div>

      {provider === "custom" ? (
        <label className="flex flex-col gap-1 text-xs">
          <span className="text-muted-foreground">Endpoint URL</span>
          <Input
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            placeholder="https://api.groq.com/openai/v1/audio/transcriptions"
            className="h-8 text-xs"
          />
        </label>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={isSaving}
          onClick={() => void handleSave()}
        >
          {isSaving ? "Сохранение..." : "Сохранить"}
        </Button>
        {configured ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isSaving}
            onClick={() => void handleClear()}
          >
            Удалить ключ
          </Button>
        ) : null}
        {statusMessage ? (
          <span className="text-xs text-success">{statusMessage}</span>
        ) : null}
        {errorMessage ? (
          <span role="alert" className="text-xs text-destructive-text">
            {errorMessage}
          </span>
        ) : null}
      </div>
    </div>
  );
}
