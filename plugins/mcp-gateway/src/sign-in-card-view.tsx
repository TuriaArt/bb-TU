import { useEffect, useMemo, useRef, useState } from "react";
import {
  experimental_Icon as Icon,
  useBbNavigate,
  useRealtime,
  useRpc,
  type PluginPendingInteractionProps,
} from "@get-bb/plugin-sdk/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { rpcContract } from "./server.js";
import { signInEvent } from "./settings-text.js";
import { signInCardPayloadSchema } from "./sign-in-card.js";
import { tr } from "./i18n.js";

type Contract = typeof rpcContract;

type Phase = "idle" | "starting" | "waiting" | "finishing" | "done";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function SignInCard({
  interaction,
  submit,
  cancel,
}: PluginPendingInteractionProps) {
  const parsed = useMemo(
    () => signInCardPayloadSchema.safeParse(interaction.payload),
    [interaction.payload],
  );
  const rpc = useRpc<Contract>();
  const navigate = useBbNavigate();
  const [phase, setPhase] = useState<Phase>("idle");
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsClient, setNeedsClient] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const payload = parsed.success ? parsed.data : null;
  const connectionId = payload?.connectionId ?? null;

  const done = async (): Promise<void> => {
    setPhase("done");
    try {
      await submit({ signedIn: true });
    } catch (submitError) {
      setError(errorMessage(submitError));
      setPhase("idle");
    }
  };

  const finish = useRef(done);
  useEffect(() => {
    finish.current = done;
  });
  const need = payload?.need ?? null;

  useRealtime("sign-in", (event) => {
    const parsedEvent = signInEvent(event);
    if (parsedEvent === null || parsedEvent.connectionId !== connectionId)
      return;
    if (parsedEvent.outcome === "signed_in") void done();
    else if (parsedEvent.outcome === "failed") {
      setError(parsedEvent.message);
      setPhase("idle");
    }
  });

  useEffect(() => {
    if (connectionId === null || need !== "sign_in") return;
    let current = true;
    void rpc
      .call("connections.list", null)
      .then(({ connections }) => {
        const found = connections.find((entry) => entry.id === connectionId);
        if (
          current &&
          found?.signIn !== null &&
          found?.signIn !== undefined &&
          !found.signIn.needsMoreAccess
        )
          void finish.current();
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [connectionId, need, rpc]);

  if (payload === null) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {tr(
            "This sign-in request is invalid.",
            "Этот запрос на вход некорректен.",
          )}
        </p>
        <Button
          variant="outline"
          onClick={() => void cancel().catch(() => undefined)}
        >
          {tr("Dismiss", "Закрыть")}
        </Button>
      </div>
    );
  }

  const start = async (): Promise<void> => {
    setPhase("starting");
    setError(null);
    try {
      const started = await rpc.call("connections.signIn", {
        connection: payload.connectionId,
        origin: window.location.origin,
      });
      if (started.status === "needs_client") {
        setNeedsClient(started.message);
        setPhase("idle");
        return;
      }
      setUrl(started.authorizationUrl);
      navigate.openUrl(started.authorizationUrl);
      setPhase("waiting");
    } catch (startError) {
      setError(errorMessage(startError));
      setPhase("idle");
    }
  };

  const finishPasted = async (): Promise<void> => {
    setPhase("finishing");
    setError(null);
    try {
      await rpc.call("connections.finishSignIn", {
        callbackUrl: pasted.trim(),
      });
    } catch (finishError) {
      setError(errorMessage(finishError));
      setPhase("waiting");
    }
  };

  const waiting = phase === "waiting" || phase === "finishing";
  const busy =
    phase === "starting" || phase === "finishing" || phase === "done";
  const title =
    payload.need === "more_access"
      ? tr(
          `${payload.name} needs more access`,
          `${payload.name} требует больше прав`,
        )
      : tr(`Sign in to ${payload.name}`, `Войти в ${payload.name}`);

  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="flex size-5 items-center justify-center rounded bg-muted text-2xs font-medium text-foreground">
          {payload.name.charAt(0).toUpperCase()}
        </span>
        <span className="truncate">{payload.name}</span>
        <span className="truncate font-mono">{payload.address}</span>
      </div>
      <div className="space-y-1">
        <p className="font-medium text-foreground">{title}</p>
        <p className="text-muted-foreground">
          {payload.reason === null ? "" : `${payload.reason} `}
          {tr(
            "bb keeps the token; the agent never sees it.",
            "bb хранит токен у себя; агент его никогда не видит.",
          )}
        </p>
      </div>

      {waiting ? (
        <div className="space-y-2 text-xs text-muted-foreground">
          <p>
            {tr(
              "Finish signing in in the tab that opened.",
              "Завершите вход в открывшейся вкладке.",
            )}
          </p>
          <p>
            <a
              className="text-foreground underline underline-offset-2"
              href={url ?? undefined}
              target="_blank"
              rel="noreferrer"
            >
              {tr(
                "Open the sign-in page again",
                "Открыть страницу входа снова",
              )}
            </a>
            {" · "}
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => setPasting((value) => !value)}
            >
              {tr("It did not come back to bb", "Не вернулось в bb")}
            </button>
          </p>
          {pasting ? (
            <form
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void finishPasted();
              }}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor={`mcp-sign-in-pasted-${interaction.id}`}>
                  {tr(
                    "Paste the address the browser ended on",
                    "Вставьте адрес, на котором остановился браузер",
                  )}
                </Label>
                <Input
                  id={`mcp-sign-in-pasted-${interaction.id}`}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono"
                  value={pasted}
                  onChange={(event) => setPasted(event.target.value)}
                />
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={phase === "finishing" || pasted.trim() === ""}
              >
                {phase === "finishing"
                  ? tr("Finishing…", "Завершение…")
                  : tr("Finish", "Завершить")}
              </Button>
            </form>
          ) : null}
        </div>
      ) : null}

      {needsClient === null ? null : (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p className="break-words">{needsClient}</p>
          <button
            type="button"
            className="text-foreground underline underline-offset-2"
            onClick={() => navigate.experimental_toSettings()}
          >
            {tr(
              "Use your own OAuth app in Settings",
              "Использовать своё OAuth-приложение в Настройках",
            )}
          </button>
        </div>
      )}

      {error === null ? null : (
        <p className="break-words text-xs text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={phase === "done"}
          onClick={() => void cancel().catch(() => undefined)}
        >
          {tr("Not now", "Не сейчас")}
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={busy}
          onClick={() => void start()}
        >
          {phase === "starting"
            ? tr("Opening…", "Открытие…")
            : phase === "done"
              ? tr("Signed in", "Вход выполнен")
              : waiting
                ? tr("Start again", "Начать заново")
                : payload.need === "more_access"
                  ? tr("Sign in again", "Войти снова")
                  : tr(`Sign in to ${payload.name}`, `Войти в ${payload.name}`)}
          <Icon name="ExternalLink" className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
