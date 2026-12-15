import { useEffect, useState } from "react";
import {
  definePluginApp,
  useRpc,
  type StandardSchemaV1InferOutput,
} from "@get-bb/plugin-sdk/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  SettingsList,
  SettingsListItem,
  SettingsListMessage,
} from "@/components/ui/settings-section";
import { Switch } from "@/components/ui/switch";
import type { vpnProxyRpcContract } from "./server.js";

type VpnStateView = StandardSchemaV1InferOutput<
  (typeof vpnProxyRpcContract)["getState"]["output"]
>;
type TestResultView = StandardSchemaV1InferOutput<
  (typeof vpnProxyRpcContract)["testConnection"]["output"]
>;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 Б";
  const units = ["Б", "КБ", "МБ", "ГБ", "ТБ"];
  let value = bytes;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatExpireDate(unixSeconds: number | null): string | null {
  if (!unixSeconds) return null;
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function VpnProxySettings() {
  const rpc = useRpc<typeof vpnProxyRpcContract>();
  const [state, setState] = useState<VpnStateView | null>(null);
  const [inputUrl, setInputUrl] = useState("");
  const [bypassInput, setBypassInput] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<TestResultView | null>(null);

  useEffect(() => {
    let active = true;
    void rpc
      .call("getState")
      .then((loaded) => {
        if (!active) return;
        setState(loaded);
        setInputUrl(loaded.subscriptionInput);
        setBypassInput(loaded.bypassDomains);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [rpc]);

  const isBusy = busyAction !== null;

  async function runAction(
    actionName: string,
    fn: () => Promise<VpnStateView>,
  ): Promise<void> {
    setBusyAction(actionName);
    setError(null);
    try {
      const next = await fn();
      setState(next);
      setInputUrl(next.subscriptionInput);
      setBypassInput(next.bypassDomains);
      if (!next.running) setTestResult(null);
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTest(): Promise<void> {
    setBusyAction("test");
    setError(null);
    try {
      const res = await rpc.call("testConnection");
      setTestResult(res);
      if (!res.ok && res.error) {
        setError(res.error);
      }
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  }

  if (state === null) {
    return (
      <div className="space-y-4">
        <SettingsList>
          <SettingsListMessage>
            {error ?? "Загрузка настроек VPN Proxy…"}
          </SettingsListMessage>
        </SettingsList>
      </div>
    );
  }

  const usedBytes = state.userinfo
    ? state.userinfo.upload + state.userinfo.download
    : 0;
  const expireStr = state.userinfo
    ? formatExpireDate(state.userinfo.expire)
    : null;

  const statusMeta: string[] = [];
  if (state.running) {
    statusMeta.push(`Активен · http://127.0.0.1:${state.httpPort}`);
    if (state.serverProxyActive) {
      statusMeta.push("Серверный контур активен");
    }
  } else if (busyAction === "connect") {
    statusMeta.push(
      state.xrayInstalled
        ? "Подключение…"
        : "Загрузка Xray-core и подключение…",
    );
  } else {
    statusMeta.push("Отключён");
  }
  if (!state.xrayInstalled && !state.running) {
    statusMeta.push("Xray-core скачается автоматически при подключении");
  }

  return (
    <div className="space-y-4">
      <SettingsList>
        <SettingsListItem
          title="VPN для AI-провайдеров"
          description="Направляет только CLI и API-запросы AI-провайдеров (Claude Code, Antigravity, Codex, ACP) через локальный Xray-туннель. Браузер, обычные сайты и терминалы работают напрямую."
          meta={statusMeta}
          control={
            <div className="flex items-center gap-2">
              {state.running ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void handleTest()}
                >
                  {busyAction === "test" ? "Проверка…" : "Проверить IP"}
                </Button>
              ) : null}
              <Switch
                checked={state.running}
                disabled={isBusy || state.nodes.length === 0}
                aria-label="Включить VPN для AI-провайдеров"
                onCheckedChange={(checked) => {
                  if (checked) {
                    void runAction("connect", () => rpc.call("connect"));
                  } else {
                    void runAction("disconnect", () => rpc.call("disconnect"));
                  }
                }}
              />
            </div>
          }
        />
        <SettingsListItem
          title="Серверный трафик (bb-harness, MCP, Skills, Whisper)"
          description="Направляет серверные HTTP/fetch-запросы через Xray-туннель. Локальные адреса (localhost, LAN, Tailscale) идут напрямую (split-tunneling)."
          control={
            <Switch
              checked={state.routeServerTraffic}
              disabled={isBusy}
              aria-label="Маршрутизировать серверный трафик через VPN"
              onCheckedChange={(checked) => {
                void runAction("routing", () =>
                  rpc.call("updateRouting", { routeServerTraffic: checked }),
                );
              }}
            />
          }
        />
      </SettingsList>

      <div className="space-y-2 rounded-lg border border-border p-3">
        <div className="text-sm font-medium text-foreground">
          Исключения (NO_PROXY)
        </div>
        <p className="text-xs text-muted-foreground">
          Домены и хосты через запятую, которые всегда идут напрямую в обход
          VPN.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            value={bypassInput}
            disabled={isBusy}
            placeholder="corp.internal, my-mcp.local"
            aria-label="Исключения (NO_PROXY)"
            className="h-8 min-w-56 flex-1 font-mono text-xs"
            onChange={(event) => {
              setBypassInput(event.target.value);
              if (error !== null) setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void runAction("bypass", () =>
                  rpc.call("updateRouting", { bypassDomains: bypassInput }),
                );
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy || bypassInput === state.bypassDomains}
            onClick={() =>
              void runAction("bypass", () =>
                rpc.call("updateRouting", { bypassDomains: bypassInput }),
              )
            }
          >
            {busyAction === "bypass" ? "Сохранение…" : "Сохранить"}
          </Button>
        </div>
      </div>

      {testResult?.ok ? (
        <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-foreground">
          Туннель работает: внешний IP{" "}
          <span className="font-mono font-medium">{testResult.ip}</span>
          {testResult.location ? ` (${testResult.location})` : ""} ·{" "}
          {testResult.latencyMs} мс
        </div>
      ) : null}

      <div className="space-y-2 rounded-lg border border-border p-3">
        <div className="text-sm font-medium text-foreground">
          Подписка или ключ
        </div>
        <p className="text-xs text-muted-foreground">
          Вставьте ссылку подписки (https://…) или прямой ключ (vless://,
          trojan://, vmess://, ss://).
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="text"
            value={inputUrl}
            disabled={isBusy}
            placeholder="https://... или vless://..."
            aria-label="Ссылка подписки или ключ"
            className="h-8 min-w-56 flex-1 font-mono text-xs"
            onChange={(event) => {
              setInputUrl(event.target.value);
              if (error !== null) setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && inputUrl.trim().length > 0) {
                event.preventDefault();
                void runAction("import", () =>
                  rpc.call("importSubscription", { input: inputUrl.trim() }),
                );
              }
            }}
          />
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isBusy || inputUrl.trim().length === 0}
            onClick={() =>
              void runAction("import", () =>
                rpc.call("importSubscription", { input: inputUrl.trim() }),
              )
            }
          >
            {busyAction === "import" ? "Загрузка…" : "Загрузить"}
          </Button>
          {state.subscriptionInput.startsWith("http") ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                void runAction("refresh", () =>
                  rpc.call("refreshSubscription"),
                )
              }
            >
              {busyAction === "refresh" ? "Обновление…" : "Обновить"}
            </Button>
          ) : null}
          {state.nodes.length > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                void runAction("clear", () => rpc.call("clearSubscription"))
              }
            >
              Очистить
            </Button>
          ) : null}
        </div>

        {state.profileTitle || state.userinfo ? (
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
            {state.profileTitle ? (
              <span>
                Профиль:{" "}
                <strong className="font-medium text-foreground">
                  {state.profileTitle}
                </strong>
              </span>
            ) : null}
            {state.userinfo && state.userinfo.total > 0 ? (
              <span>
                Трафик: {formatBytes(usedBytes)} /{" "}
                {formatBytes(state.userinfo.total)}
              </span>
            ) : null}
            {expireStr ? <span>До: {expireStr}</span> : null}
          </div>
        ) : null}
      </div>

      {state.nodes.length > 0 ? (
        <RadioGroup
          value={state.selectedNodeId ?? state.nodes[0]?.id ?? ""}
          onValueChange={(nodeId) => {
            if (isBusy) return;
            void runAction("select", () =>
              rpc.call("selectNode", { nodeId }),
            );
          }}
        >
          <SettingsList>
            {state.nodes.map((node) => (
              <SettingsListItem
                key={node.id}
                leading={
                  <RadioGroupItem
                    value={node.id}
                    disabled={isBusy}
                    aria-label={node.name}
                  />
                }
                title={node.name}
                meta={[
                  node.protocol.toUpperCase(),
                  node.security !== "none"
                    ? node.security.toUpperCase()
                    : "PLAIN",
                  `${node.host}:${node.port}`,
                ]}
              />
            ))}
          </SettingsList>
        </RadioGroup>
      ) : (
        <SettingsList>
          <SettingsListMessage>
            Нет добавленных серверов. Вставьте ссылку подписки выше и нажмите
            «Загрузить».
          </SettingsListMessage>
        </SettingsList>
      )}

      {error || state.lastError ? (
        <div
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          role="alert"
        >
          {error ?? state.lastError}
        </div>
      ) : null}
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.settingsSection({
    id: "configuration",
    component: VpnProxySettings,
  });
});
