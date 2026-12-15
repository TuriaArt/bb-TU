import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  experimental_Icon as Icon,
  useRealtime,
  useRpc,
  type StandardSchemaV1InferOutput,
} from "@get-bb/plugin-sdk/app";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ConfirmDeleteDialog,
  ConfirmDeleteDialogContent,
} from "@/components/ui/confirm-delete-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SettingsList,
  SettingsListMessage,
} from "@/components/ui/settings-section";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  audienceOf,
  availableIn,
  planAudience,
  sameAudience,
} from "./access-text.js";
import type { Audience, AudiencePlan, ProjectName } from "./access-text.js";
import { Avatar } from "./avatar.js";
import { isRussianLocale, pluralRu, tr } from "./i18n.js";
import { ImportHeaders } from "./import/headers.js";
import { ImportTab } from "./import/tab.js";
import { ProjectAccessView } from "./project-access.js";
import type { rpcContract } from "./server.js";
import { addressLabel, nameFromAddress } from "./settings-text.js";
import { SignInRow } from "./sign-in-row.js";
import { ToolsTab } from "./tools-tab.js";
import { WhoCanUse } from "./who-can-use.js";

type Contract = typeof rpcContract;
type Connection = StandardSchemaV1InferOutput<
  Contract["connections.list"]["output"]
>["connections"][number];
type Probe = StandardSchemaV1InferOutput<
  Contract["connections.test"]["output"]
>;
type ToolList = StandardSchemaV1InferOutput<Contract["tools.list"]["output"]>;

type View =
  | { kind: "list" }
  | { kind: "add"; tab: "remote" | "import"; homeProjectId: string | null }
  | { kind: "connection"; id: string }
  | { kind: "projects"; projectId: string | null };

type Rpc = ReturnType<typeof useRpc<Contract>>;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function applyOverrides(
  rpc: Rpc,
  connectionId: string,
  overrides: AudiencePlan["overrides"],
): Promise<Connection | null> {
  let last: Connection | null = null;
  for (const { projectId, override } of overrides) {
    last = (
      await rpc.call("access.setProject", {
        projectId,
        connection: connectionId,
        override,
      })
    ).connection;
  }
  return last;
}

function Status({
  probe,
  imported,
  id,
}: {
  probe: Probe | undefined;
  imported: boolean;
  id?: string;
}) {
  const [tone, text] =
    probe === undefined
      ? ([
          "bg-muted-foreground/40",
          imported
            ? tr("Not tested", "Не проверено")
            : tr("Checking…", "Проверка…"),
        ] as const)
      : probe.ok
        ? (["bg-success", tr("Connected", "Подключено")] as const)
        : probe.reason === "needs_sign_in"
          ? (["bg-warning", tr("Needs sign-in", "Нужен вход")] as const)
          : (["bg-warning", tr("Can't reach", "Недоступен")] as const);
  return (
    <span
      id={id}
      className="flex items-center gap-2 whitespace-nowrap text-sm text-foreground"
    >
      <span aria-hidden className={`size-1.5 rounded-full ${tone}`} />
      {text}
    </span>
  );
}

function probeDetail(probe: Probe | undefined): string {
  if (probe === undefined)
    return tr("Checking the server…", "Проверка сервера…");
  if (!probe.ok) {
    return probe.reason === "needs_sign_in"
      ? tr("The server asks you to sign in.", "Сервер запрашивает вход.")
      : probe.error;
  }
  const tools = isRussianLocale()
    ? `${probe.toolCount} ${pluralRu(probe.toolCount, "инструмент", "инструмента", "инструментов")}`
    : probe.toolCount === 1
      ? "1 tool"
      : `${probe.toolCount} tools`;
  const protocol = tr("protocol", "протокол");
  return `${probe.serverName} ${probe.serverVersion} · ${protocol} ${probe.protocolVersion} · ${tools}`;
}

function AddConnection({
  projects,
  homeProjectId,
  onCancel,
  onAdded,
}: {
  projects: readonly ProjectName[];
  homeProjectId: string | null;
  onCancel(): void;
  onAdded(connection: Connection, probe: Probe, warning: string | null): void;
}) {
  const rpc = useRpc<Contract>();
  const homeProject =
    homeProjectId === null
      ? null
      : (projects.find((project) => project.id === homeProjectId) ?? {
          id: homeProjectId,
          name: tr("this project", "этом проекте"),
        });
  const [audience, setAudience] = useState<Audience>(
    homeProject === null
      ? { kind: "all" }
      : { kind: "project", projectId: homeProject.id },
  );
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [withHeader, setWithHeader] = useState(false);
  const [headerName, setHeaderName] = useState("Authorization");
  const [headerValue, setHeaderValue] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const plan = planAudience(
        { enabled: true, homeProjectId: null, projects: [] },
        audience,
      );
      const added = await rpc.call("connections.add", {
        url: url.trim(),
        name: name.trim() === "" ? nameFromAddress(url) : name.trim(),
        ...(withHeader && headerValue !== ""
          ? { headers: { [headerName.trim()]: headerValue } }
          : {}),
        ...(plan.update === null ? {} : plan.update),
      });
      let warning: string | null = null;
      let connection = added.connection;
      try {
        connection =
          (await applyOverrides(rpc, connection.id, plan.overrides)) ??
          connection;
      } catch (overrideError) {
        warning = errorMessage(overrideError);
      }
      onAdded(connection, added.probe, warning);
    } catch (addError) {
      setError(errorMessage(addError));
      setBusy(false);
    }
  };

  return (
    <form
      className="flex max-w-xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="mcp-connection-url">
          {tr("Server address", "Адрес сервера")}
        </Label>
        <Input
          id="mcp-connection-url"
          type="url"
          required
          autoFocus
          spellCheck={false}
          autoCapitalize="none"
          placeholder="https://mcp.example.com/mcp"
          className="font-mono"
          value={url}
          disabled={busy}
          onChange={(event) => setUrl(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {tr(
            "bb checks the address when you add it.",
            "bb проверит адрес при добавлении.",
          )}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mcp-connection-name">{tr("Name", "Название")}</Label>
        <Input
          id="mcp-connection-name"
          maxLength={80}
          placeholder={nameFromAddress(url) || tr("Name", "Название")}
          value={name}
          disabled={busy}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <Collapsible open={withHeader} onOpenChange={setWithHeader}>
        <CollapsibleTrigger className="flex items-center gap-1.5 text-sm text-foreground">
          <Icon
            name={withHeader ? "ChevronDown" : "ChevronRight"}
            className="size-3.5 text-muted-foreground"
          />
          {tr(
            "Use an API key or header",
            "Использовать API-ключ или заголовок",
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3 space-y-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="mcp-connection-header">
                {tr("Header", "Заголовок")}
              </Label>
              <Input
                id="mcp-connection-header"
                spellCheck={false}
                className="font-mono"
                value={headerName}
                disabled={busy}
                onChange={(event) => setHeaderName(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mcp-connection-header-value">
                {tr("Value", "Значение")}
              </Label>
              <div className="relative">
                <Input
                  id="mcp-connection-header-value"
                  type={revealed ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Bearer …"
                  className="pr-10 font-mono"
                  value={headerValue}
                  disabled={busy}
                  onChange={(event) => setHeaderValue(event.target.value)}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="absolute right-1 top-1/2 size-7 -translate-y-1/2 text-muted-foreground"
                  aria-label={
                    revealed
                      ? tr("Hide value", "Скрыть значение")
                      : tr("Show value", "Показать значение")
                  }
                  aria-pressed={revealed}
                  onClick={() => setRevealed((current) => !current)}
                >
                  <Icon name={revealed ? "EyeOff" : "Eye"} className="size-4" />
                </Button>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {tr(
              "Sealed on this bb server. Never shown again and never sent to an agent.",
              "Хранится на этом сервере bb в зашифрованном виде. Больше не отображается и не передаётся агенту.",
            )}
          </p>
        </CollapsibleContent>
      </Collapsible>
      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 text-sm font-medium text-foreground">
          {tr("Who can use it", "Кому доступно")}
        </legend>
        <WhoCanUse
          id="mcp-add-audience"
          value={audience}
          onChange={setAudience}
          projects={projects}
          homeProject={homeProject}
          disabled={busy}
        />
      </fieldset>
      {error === null ? null : (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={onCancel}
        >
          {tr("Cancel", "Отмена")}
        </Button>
        <Button
          type="submit"
          disabled={
            busy ||
            url.trim() === "" ||
            (audience.kind === "some" && audience.projectIds.length === 0)
          }
        >
          {busy
            ? tr("Adding…", "Добавление…")
            : tr("Add connection", "Добавить подключение")}
        </Button>
      </div>
    </form>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-3 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function WhoCanUseRow({
  connection,
  projects,
  onChanged,
}: {
  connection: Connection;
  projects: readonly ProjectName[];
  onChanged(connection: Connection): void;
}) {
  const rpc = useRpc<Contract>();
  const current = audienceOf(connection);
  const [changing, setChanging] = useState(false);
  const [audience, setAudience] = useState<Audience>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const homeProject =
    connection.homeProjectId === null
      ? null
      : (projects.find(
          (project) => project.id === connection.homeProjectId,
        ) ?? {
          id: connection.homeProjectId,
          name: tr("its project", "его проекте"),
        });

  const save = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const plan = planAudience(connection, audience);
      if (plan.update !== null) {
        const updated = await rpc.call("connections.update", {
          connection: connection.id,
          update: plan.update,
        });
        onChanged(updated.connection);
      }
      const last = await applyOverrides(rpc, connection.id, plan.overrides);
      if (last !== null) onChanged(last);
      setChanging(false);
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Detail label={tr("Who can use it", "Кому доступно")}>
        <span className="min-w-0 break-words text-foreground">
          {availableIn(connection, projects)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          aria-expanded={changing}
          onClick={() => {
            setAudience(current);
            setError(null);
            setChanging((open) => !open);
          }}
        >
          {changing ? tr("Cancel", "Отмена") : tr("Change", "Изменить")}
        </Button>
      </Detail>
      {changing ? (
        <form
          aria-label={tr(
            `Who can use ${connection.name}`,
            `Кому доступно ${connection.name}`,
          )}
          className="flex flex-col gap-3 border-b border-border py-3 pl-[9.75rem]"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <WhoCanUse
            id="mcp-audience"
            value={audience}
            onChange={setAudience}
            projects={projects}
            homeProject={homeProject}
            disabled={busy}
          />
          {error === null ? null : (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
          <div>
            <Button
              type="submit"
              size="sm"
              disabled={
                busy ||
                sameAudience(audience, current) ||
                (audience.kind === "some" && audience.projectIds.length === 0)
              }
            >
              {busy ? tr("Saving…", "Сохранение…") : tr("Save", "Сохранить")}
            </Button>
          </div>
        </form>
      ) : null}
    </>
  );
}

function ConnectionPage({
  connection,
  probe,
  projects,
  warning,
  onBack,
  onChanged,
  onRemoved,
  onTest,
  onSignInChanged,
}: {
  connection: Connection;
  probe: Probe | undefined;
  projects: readonly ProjectName[];
  warning: string | null;
  onBack(): void;
  onChanged(connection: Connection): void;
  onRemoved(): void;
  onTest(): Promise<void>;
  onSignInChanged(): void;
}) {
  const rpc = useRpc<Contract>();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(warning);
  const [confirming, setConfirming] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: string;
    listing: ToolList;
  } | null>(null);
  const toolsKey = `${connection.id}:${revision}:${probe === undefined ? "" : JSON.stringify(probe)}`;
  const tools = loaded?.listing ?? null;
  const [advanced, setAdvanced] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [headerName, setHeaderName] = useState("Authorization");
  const [headerValue, setHeaderValue] = useState("");

  useRealtime("access", () => setRevision((current) => current + 1));

  const run = async (key: string, work: () => Promise<void>): Promise<void> => {
    setBusy(key);
    setError(null);
    try {
      await work();
    } catch (workError) {
      setError(errorMessage(workError));
    } finally {
      setBusy(null);
    }
  };
  const update = (
    key: string,
    change: { headers?: Record<string, string> },
  ): Promise<void> =>
    run(key, async () => {
      const result = await rpc.call("connections.update", {
        connection: connection.id,
        update: change,
      });
      onChanged(result.connection);
    });

  useEffect(() => {
    let active = true;
    rpc
      .call("tools.list", { connection: connection.id })
      .then((listing) => {
        if (active) setLoaded({ key: toolsKey, listing });
      })
      .catch((listError: unknown) => {
        if (active) {
          setLoaded({
            key: toolsKey,
            listing: {
              tools: [],
              failed: [
                { connection: connection.slug, error: errorMessage(listError) },
              ],
            },
          });
        }
      });
    return () => {
      active = false;
    };
  }, [rpc, connection.id, connection.slug, toolsKey]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          onClick={onBack}
        >
          <Icon name="ArrowLeft" className="size-3.5" />
          {tr("Connections", "Подключения")}
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <Avatar name={connection.name} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-foreground">
            {connection.name}
          </h3>
          <p className="truncate font-mono text-xs text-muted-foreground">
            {addressLabel(connection.url)}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => void run("test", onTest)}
        >
          {busy === "test"
            ? tr("Testing…", "Проверка…")
            : tr("Test", "Проверить")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => setConfirming(true)}
        >
          {tr("Remove", "Удалить")}
        </Button>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{tr("Overview", "Обзор")}</TabsTrigger>
          <TabsTrigger value="tools">{tr("Tools", "Инструменты")}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <div>
            <Detail label={tr("Status", "Статус")}>
              <div className="min-w-0">
                <Status
                  probe={probe}
                  imported={connection.importedFrom !== null}
                />
                <p className="mt-0.5 break-words text-xs text-muted-foreground">
                  {connection.importedFrom !== null && probe === undefined
                    ? tr(
                        "Use Test to check this server.",
                        "Нажмите «Проверить», чтобы проверить этот сервер.",
                      )
                    : probeDetail(probe)}
                </p>
              </div>
              <span />
            </Detail>
            <WhoCanUseRow
              key={connection.id}
              connection={connection}
              projects={projects}
              onChanged={onChanged}
            />
            <SignInRow
              connection={connection}
              needsSignIn={
                probe?.ok === false && probe.reason === "needs_sign_in"
              }
              onChanged={onSignInChanged}
            />
            {connection.importedFrom === null ? null : (
              <ImportHeaders connection={connection} onChanged={onChanged} />
            )}
          </div>
          <Collapsible
            open={advanced}
            onOpenChange={setAdvanced}
            className="mt-3"
          >
            <CollapsibleTrigger className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <Icon
                name={advanced ? "ChevronDown" : "ChevronRight"}
                className="size-3.5"
              />
              {tr("Advanced", "Дополнительно")}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-1">
              <Detail label={tr("Request headers", "Заголовки запроса")}>
                <span className="min-w-0 break-words font-mono text-xs text-foreground">
                  {connection.headerNames.length === 0
                    ? tr("None", "Нет")
                    : connection.headerNames.join(", ")}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => setReplacing((current) => !current)}
                >
                  {replacing
                    ? tr("Cancel", "Отмена")
                    : tr("Replace", "Заменить")}
                </Button>
              </Detail>
              {replacing ? (
                <form
                  className="flex flex-col gap-2 border-b border-border py-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void update("headers", {
                      headers:
                        headerValue === ""
                          ? {}
                          : { [headerName.trim()]: headerValue },
                    }).then(() => {
                      setReplacing(false);
                      setHeaderValue("");
                    });
                  }}
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] items-end gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="mcp-replace-header">
                        {tr("Header", "Заголовок")}
                      </Label>
                      <Input
                        id="mcp-replace-header"
                        spellCheck={false}
                        className="font-mono"
                        value={headerName}
                        onChange={(event) => setHeaderName(event.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="mcp-replace-header-value">
                        {tr("Value", "Значение")}
                      </Label>
                      <Input
                        id="mcp-replace-header-value"
                        type="password"
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono"
                        value={headerValue}
                        onChange={(event) => setHeaderValue(event.target.value)}
                      />
                    </div>
                    <Button type="submit" size="sm" disabled={busy !== null}>
                      {tr("Save", "Сохранить")}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {tr(
                      "This replaces every stored header. Leave the value empty to send none.",
                      "Это заменит все сохранённые заголовки. Оставьте значение пустым, чтобы не отправлять заголовки.",
                    )}
                  </p>
                </form>
              ) : null}
              <Detail label={tr("Short name", "Короткое имя")}>
                <span className="min-w-0 text-xs text-muted-foreground">
                  <span className="font-mono text-foreground">
                    {connection.slug}
                  </span>{" "}
                  ·{" "}
                  {tr(
                    "the start of every tool name, as in",
                    "префикс каждого инструмента, например",
                  )}{" "}
                  <span className="font-mono">{connection.slug}__tool</span>
                </span>
                <span />
              </Detail>
            </CollapsibleContent>
          </Collapsible>
        </TabsContent>
        <TabsContent value="tools">
          <ToolsTab
            connectionId={connection.id}
            listing={tools}
            onSwitched={(tool, enabled) =>
              setLoaded((current) =>
                current === null
                  ? null
                  : {
                      ...current,
                      listing: {
                        ...current.listing,
                        tools: current.listing.tools.map((candidate) =>
                          candidate.tool === tool
                            ? { ...candidate, enabled }
                            : candidate,
                        ),
                      },
                    },
              )
            }
          />
        </TabsContent>
      </Tabs>

      {error === null ? null : (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}

      <ConfirmDeleteDialog open={confirming} onOpenChange={setConfirming}>
        <ConfirmDeleteDialogContent
          title={tr(
            `Remove ${connection.name}?`,
            `Удалить ${connection.name}?`,
          )}
          description={tr(
            "Agents lose its tools at once. Its stored headers are deleted.",
            "Агенты сразу потеряют доступ к его инструментам. Сохранённые заголовки будут удалены.",
          )}
          confirmLabel={tr("Remove", "Удалить")}
          pending={busy === "remove"}
          onCancel={() => setConfirming(false)}
          onConfirm={() =>
            void run("remove", async () => {
              await rpc.call("connections.remove", {
                connection: connection.id,
              });
              setConfirming(false);
              onRemoved();
            })
          }
        />
      </ConfirmDeleteDialog>
    </div>
  );
}

const ROW_COLUMNS =
  "grid-cols-[2rem_minmax(0,1fr)_1rem] items-center gap-x-3 gap-y-1 @min-[34rem]/connections:grid-cols-[2rem_minmax(0,1fr)_8.5rem_10rem_1rem]";

function ConnectionRow({
  connection,
  probe,
  projects,
  onOpen,
}: {
  connection: Connection;
  probe: Probe | undefined;
  projects: readonly ProjectName[];
  onOpen(): void;
}) {
  const statusId = `mcp-row-status-${connection.id}`;
  const whereId = `mcp-row-where-${connection.id}`;
  return (
    <li>
      <button
        type="button"
        aria-label={tr(`Open ${connection.name}`, `Открыть ${connection.name}`)}
        aria-describedby={`${statusId} ${whereId}`}
        className={`grid ${ROW_COLUMNS} w-full px-4 py-3 text-left outline-none hover:bg-state-hover focus-visible:bg-state-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`}
        onClick={onOpen}
      >
        <span className="row-span-2 @min-[34rem]/connections:row-span-1">
          <Avatar name={connection.name} />
        </span>
        <span className="col-start-2 min-w-0">
          <span className="block truncate text-sm font-medium text-foreground">
            {connection.name}
          </span>
          <span className="block truncate font-mono text-xs text-muted-foreground">
            {addressLabel(connection.url)}
          </span>
        </span>
        <span className="col-start-2 flex flex-wrap items-center gap-x-3 @min-[34rem]/connections:contents">
          <Status
            probe={probe}
            imported={connection.importedFrom !== null}
            id={statusId}
          />
          <span
            id={whereId}
            className="min-w-0 truncate text-sm text-foreground"
          >
            {availableIn(connection, projects)}
          </span>
        </span>
        <Icon
          name="ChevronRight"
          className="col-start-3 row-span-2 row-start-1 size-4 text-muted-foreground @min-[34rem]/connections:col-start-5 @min-[34rem]/connections:row-span-1"
          aria-hidden
        />
      </button>
    </li>
  );
}

export function ConnectionsSettings() {
  const rpc = useRpc<Contract>();
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [projects, setProjects] = useState<ProjectName[]>([]);
  const [probes, setProbes] = useState<Record<string, Probe>>({});
  const [view, setView] = useState<View>({ kind: "list" });
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const active = useRef(true);
  const [importBusy, setImportBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const test = useCallback(
    async (connection: Connection): Promise<void> => {
      setProbes(({ [connection.id]: _dropped, ...rest }) => rest);
      let probe: Probe;
      try {
        probe = await rpc.call("connections.test", {
          connection: connection.id,
        });
      } catch (testError) {
        probe = {
          ok: false,
          reason: "unreachable",
          error: errorMessage(testError),
        };
      }
      if (active.current) {
        setProbes((current) => ({ ...current, [connection.id]: probe }));
      }
      if (
        !probe.ok &&
        probe.reason === "needs_sign_in" &&
        connection.signIn !== null
      ) {
        const listing = await rpc
          .call("connections.list", null)
          .catch(() => null);
        if (listing !== null && active.current) {
          setConnections(listing.connections);
        }
      }
    },
    [rpc],
  );

  const refresh = useCallback(
    (): Promise<Connection[] | null> =>
      rpc.call("connections.list", null).then(
        (listing) => {
          if (!active.current) return null;
          setConnections(listing.connections);
          setProjects(listing.projects);
          return listing.connections;
        },
        (listError: unknown) => {
          if (active.current) setError(errorMessage(listError));
          return null;
        },
      ),
    [rpc],
  );

  const load = useCallback((): void => {
    void refresh().then((listed) => {
      for (const connection of listed ?? []) void test(connection);
    });
  }, [refresh, test]);

  useEffect(() => {
    active.current = true;
    load();
    return () => {
      active.current = false;
    };
  }, [load]);

  useRealtime("access", () => void refresh());

  if (view.kind === "add") {
    const leave = (): void =>
      setView(
        view.homeProjectId === null
          ? { kind: "list" }
          : { kind: "projects", projectId: view.homeProjectId },
      );
    return (
      <div className="flex max-w-xl flex-col gap-3">
        <h3 className="text-base font-semibold text-foreground">
          {tr("Add connection", "Добавить подключение")}
        </h3>
        <Tabs defaultValue={view.tab}>
          <TabsList>
            <TabsTrigger disabled={importBusy} value="remote">
              {tr("Remote server", "Удалённый сервер")}
            </TabsTrigger>
            <TabsTrigger value="import">{tr("Import", "Импорт")}</TabsTrigger>
          </TabsList>
          <TabsContent value="remote">
            <AddConnection
              projects={projects}
              homeProjectId={view.homeProjectId}
              onCancel={leave}
              onAdded={(connection, probe, addWarning) => {
                setConnections((current) => [...(current ?? []), connection]);
                setProbes((current) => ({
                  ...current,
                  [connection.id]: probe,
                }));
                setWarning(addWarning);
                setView({ kind: "connection", id: connection.id });
              }}
            />
          </TabsContent>
          <TabsContent value="import">
            <ImportTab
              busy={importBusy}
              setBusy={setImportBusy}
              onCancel={leave}
              onImported={(result) => {
                setConnections((current) => [
                  ...(current ?? []),
                  ...result.added.map((entry) => entry.connection),
                ]);
                setNotice(
                  [
                    tr(
                      `Imported ${result.added.length}.`,
                      `Импортировано: ${result.added.length}.`,
                    ),
                    ...result.added
                      .filter((e) => e.needsValues.length)
                      .map((e) =>
                        tr(
                          `${e.connection.name}: re-enter ${e.needsValues.join(", ")}.`,
                          `${e.connection.name}: введите заново ${e.needsValues.join(", ")}.`,
                        ),
                      ),
                    ...result.skipped.map((e) =>
                      tr(`Skipped: ${e.reason}`, `Пропущено: ${e.reason}`),
                    ),
                  ].join(" "),
                );
                setView({ kind: "list" });
              }}
            />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  if (view.kind === "projects") {
    return (
      <ProjectAccessView
        projects={projects}
        initialProjectId={view.projectId}
        onBack={() => setView({ kind: "list" })}
        onAddForProject={(projectId) =>
          setView({ kind: "add", tab: "remote", homeProjectId: projectId })
        }
      />
    );
  }

  const open =
    view.kind === "connection"
      ? connections?.find((connection) => connection.id === view.id)
      : undefined;
  if (open !== undefined) {
    return (
      <ConnectionPage
        key={open.id}
        connection={open}
        probe={probes[open.id]}
        projects={projects}
        warning={warning}
        onBack={() => {
          setWarning(null);
          setView({ kind: "list" });
        }}
        onTest={() => test(open)}
        onSignInChanged={load}
        onChanged={(changed) => {
          setConnections(
            (current) =>
              current?.map((connection) =>
                connection.id === changed.id ? changed : connection,
              ) ?? null,
          );
        }}
        onRemoved={() => {
          setConnections(
            (current) =>
              current?.filter((connection) => connection.id !== open.id) ??
              null,
          );
          setView({ kind: "list" });
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setNotice("");
            setView({ kind: "projects", projectId: null });
          }}
        >
          {tr("By project", "По проектам")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setNotice("");
            setView({ kind: "add", tab: "import", homeProjectId: null });
          }}
        >
          {tr("Import", "Импорт")}
        </Button>
        <Button
          type="button"
          onClick={() => {
            setNotice("");
            setView({ kind: "add", tab: "remote", homeProjectId: null });
          }}
        >
          <Icon name="Plus" className="size-4" />
          {tr("Add connection", "Добавить подключение")}
        </Button>
      </div>
      {connections === null || connections.length === 0 ? (
        <SettingsList label={tr("Connections", "Подключения")}>
          <SettingsListMessage>
            {connections === null
              ? (error ??
                tr("Loading the connections…", "Загрузка подключений…"))
              : tr(
                  "No connections yet. Add an MCP server and every agent in bb can use its tools.",
                  "Подключений пока нет. Добавьте MCP-сервер, чтобы все агенты в bb могли пользоваться его инструментами.",
                )}
          </SettingsListMessage>
        </SettingsList>
      ) : (
        <div className="@container/connections overflow-hidden rounded-lg border border-border bg-card">
          <div
            aria-hidden
            className={`hidden ${ROW_COLUMNS} border-b border-border px-4 py-2 text-xs text-muted-foreground @min-[34rem]/connections:grid`}
          >
            <span className="col-span-2">
              {tr("Connection", "Подключение")}
            </span>
            <span>{tr("Status", "Статус")}</span>
            <span>{tr("Available in", "Доступно в")}</span>
            <span />
          </div>
          <ul
            aria-label={tr("Connections", "Подключения")}
            className="divide-y divide-border"
          >
            {connections.map((connection) => (
              <ConnectionRow
                key={connection.id}
                connection={connection}
                probe={probes[connection.id]}
                projects={projects}
                onOpen={() =>
                  setView({ kind: "connection", id: connection.id })
                }
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
