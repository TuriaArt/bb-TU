import { useCallback, useEffect, useState } from "react";
import {
  experimental_Icon as Icon,
  useRealtime,
  useRpc,
  type StandardSchemaV1InferOutput,
} from "@get-bb/plugin-sdk/app";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SettingsList,
  SettingsListMessage,
} from "@/components/ui/settings-section";
import { overrideLabel } from "./access-text.js";
import type { ProjectName } from "./access-text.js";
import { Avatar } from "./avatar.js";
import { tr } from "./i18n.js";
import type { rpcContract } from "./server.js";

type Contract = typeof rpcContract;
type ProjectAccess = StandardSchemaV1InferOutput<
  Contract["access.project"]["output"]
>;
type Entry = ProjectAccess["connections"][number];

const CHOICES = ["default", "on", "off"] as const;
type ChoiceValue = (typeof CHOICES)[number];

function isChoice(value: string): value is ChoiceValue {
  return CHOICES.some((choice) => choice === value);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function ProjectSwitch({
  entry,
  projectName,
  busy,
  onChange,
}: {
  entry: Entry;
  projectName: string;
  busy: boolean;
  onChange(override: "on" | "off" | null): void;
}) {
  return (
    <Select
      value={entry.override ?? "default"}
      disabled={busy}
      onValueChange={(next) => {
        if (isChoice(next)) onChange(next === "default" ? null : next);
      }}
    >
      <SelectTrigger
        aria-label={tr(
          `${entry.name} in ${projectName}`,
          `${entry.name} в ${projectName}`,
        )}
        className="h-8 w-36"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="default">
          {overrideLabel(null, entry.enabled)}
        </SelectItem>
        <SelectItem value="on">{tr("On", "Вкл")}</SelectItem>
        <SelectItem value="off">{tr("Off", "Выкл")}</SelectItem>
      </SelectContent>
    </Select>
  );
}

export function ProjectAccessView({
  projects,
  initialProjectId,
  onBack,
  onAddForProject,
}: {
  projects: readonly ProjectName[];
  initialProjectId: string | null;
  onBack(): void;
  onAddForProject(projectId: string): void;
}) {
  const rpc = useRpc<Contract>();
  const [projectId, setProjectId] = useState<string | null>(
    initialProjectId ?? projects[0]?.id ?? null,
  );
  const [loaded, setLoaded] = useState<ProjectAccess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    (wanted: string): void => {
      rpc
        .call("access.project", { projectId: wanted })
        .then((access) => {
          setLoaded(access);
          setError(null);
        })
        .catch((loadError: unknown) => setError(errorMessage(loadError)));
    },
    [rpc],
  );

  useEffect(() => {
    if (projectId !== null) load(projectId);
  }, [load, projectId]);

  useRealtime("access", () => {
    if (projectId !== null) load(projectId);
  });

  const set = async (
    entry: Entry,
    override: "on" | "off" | null,
  ): Promise<void> => {
    if (projectId === null) return;
    setBusy(entry.id);
    setError(null);
    setLoaded((current) =>
      current === null
        ? null
        : {
            ...current,
            connections: current.connections.map((candidate) =>
              candidate.id === entry.id
                ? { ...candidate, override }
                : candidate,
            ),
          },
    );
    try {
      await rpc.call("access.setProject", {
        projectId,
        connection: entry.id,
        override,
      });
    } catch (setError_) {
      setError(errorMessage(setError_));
    } finally {
      setBusy(null);
      load(projectId);
    }
  };

  const project =
    projects.find((candidate) => candidate.id === projectId) ?? null;
  const shown =
    loaded !== null && loaded.project.id === projectId
      ? loaded.connections
      : null;
  const own = shown?.filter((entry) => entry.homeProjectId !== null) ?? [];
  const shared = shown?.filter((entry) => entry.homeProjectId === null) ?? [];
  const row = (entry: Entry) => (
    <li key={entry.id} className="flex items-center gap-3 px-4 py-3">
      <Avatar name={entry.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">
          {entry.name}
        </p>
        {entry.homeProjectId === null ? null : (
          <p className="text-xs text-muted-foreground">
            {tr("This project only", "Только этот проект")}
          </p>
        )}
      </div>
      <ProjectSwitch
        entry={entry}
        projectName={project?.name ?? ""}
        busy={busy === entry.id}
        onChange={(override) => void set(entry, override)}
      />
    </li>
  );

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
      {projects.length === 0 || projectId === null ? (
        <SettingsList label={tr("Projects", "Проекты")}>
          <SettingsListMessage>
            {tr("No projects yet.", "Проектов пока нет.")}
          </SettingsListMessage>
        </SettingsList>
      ) : (
        <>
          <div>
            <div className="flex items-center gap-1">
              <h3 className="text-base font-semibold text-foreground">
                <span className="sr-only">
                  {tr(
                    `MCP in ${project?.name ?? "this project"}`,
                    `MCP в ${project?.name ?? "этом проекте"}`,
                  )}
                </span>
                <span aria-hidden>{tr("MCP in", "MCP в")}</span>
              </h3>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger
                  aria-label={tr("Project", "Проект")}
                  className="h-8 w-auto gap-1.5 border-transparent px-1.5 text-base font-semibold shadow-none hover:bg-state-hover data-[state=open]:bg-state-hover"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((candidate) => (
                    <SelectItem key={candidate.id} value={candidate.id}>
                      {candidate.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-sm text-muted-foreground">
              {tr(
                "Which connections agents can use in this project. A thread can still switch one off for itself.",
                "Какие подключения агенты могут использовать в этом проекте. Тред всё равно может отключить любое из них для себя.",
              )}
            </p>
          </div>
          {shown === null || shown.length === 0 ? (
            <SettingsList
              label={tr(
                `Connections in ${project?.name ?? ""}`,
                `Подключения в ${project?.name ?? ""}`,
              )}
            >
              <SettingsListMessage>
                {shown === null
                  ? (error ??
                    tr("Loading the connections…", "Загрузка подключений…"))
                  : tr("No connections yet.", "Подключений пока нет.")}
              </SettingsListMessage>
            </SettingsList>
          ) : (
            <ul
              aria-label={tr(
                `Connections in ${project?.name ?? ""}`,
                `Подключения в ${project?.name ?? ""}`,
              )}
              className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card"
            >
              {[...shared, ...own].map(row)}
            </ul>
          )}
          {shown !== null && error !== null ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div>
            <button
              type="button"
              className="text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
              onClick={() => onAddForProject(projectId)}
            >
              {tr(
                "Add a connection for this project only",
                "Добавить подключение только для этого проекта",
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
