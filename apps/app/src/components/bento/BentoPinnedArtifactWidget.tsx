import { useQuery } from "@tanstack/react-query";
import { ActivityMotion } from "@bb/shared-ui/activity-motion";
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom, useSetAtom } from "jotai";
import { PERSONAL_PROJECT_ID, type BentoPinnedArtifact } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { bentoLayoutsAtom } from "@/lib/bento/atoms";
import {
  bentoPinnedArtifactsAtom,
  removePinnedArtifactFromLayouts,
} from "@/lib/bento/pinned-artifacts";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";
import { getThreadLocationPath } from "@/lib/route-paths";

const AUTO_REFRESH_OPTIONS = [
  { value: 0, label: "Выкл" },
  { value: 30, label: "30с" },
  { value: 60, label: "1м" },
  { value: 300, label: "5м" },
] as const;

type PreparePreviewResult =
  | { kind: "not-found"; file: string }
  | { kind: "html"; content: string; file: string }
  | { kind: "markdown"; content: string; file: string };

type LoadedArtifactContent =
  | { kind: "html"; content: string }
  | { kind: "markdown"; content: string };

export interface BentoPinnedArtifactWidgetProps {
  artifactId: string;
}

function resolveProjectIdFromScope(scopeKey: string): string {
  if (scopeKey.startsWith("project:")) {
    const id = scopeKey.slice("project:".length).trim();
    if (id.length > 0) return id;
  }
  return PERSONAL_PROJECT_ID;
}

function isHtmlFilePath(filePath: string | undefined): boolean {
  return Boolean(filePath && /\.html?$/i.test(filePath));
}

type PreviewLoadOutcome =
  | { kind: "loaded"; content: LoadedArtifactContent }
  | { kind: "error"; message: string }
  | { kind: "noop" };

async function loadPinnedArtifactPreview(
  artifact: BentoPinnedArtifact,
): Promise<PreviewLoadOutcome> {
  if (!artifact.filePath || !artifact.sourceThreadId) {
    return {
      kind: "error",
      message: "Недостаточно данных для загрузки файла",
    };
  }
  const source =
    artifact.kind === "thread-storage-file" ? "thread-storage" : "workspace";
  try {
    const result = (await callPluginRpc(fetch, "inline-vis", "preparePreview", {
      threadId: artifact.sourceThreadId,
      file: artifact.filePath,
      source,
      embedAssets: true,
    })) as PreparePreviewResult;

    if (result.kind === "not-found") {
      return { kind: "error", message: `Файл не найден: ${result.file}` };
    }
    if (result.kind === "html") {
      return {
        kind: "loaded",
        content: { kind: "html", content: result.content },
      };
    }
    if (result.kind === "markdown") {
      return {
        kind: "loaded",
        content: { kind: "markdown", content: result.content },
      };
    }
    return { kind: "noop" };
  } catch (err) {
    return {
      kind: "error",
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

export function BentoPinnedArtifactWidget({
  artifactId,
}: BentoPinnedArtifactWidgetProps) {
  const navigate = useNavigate();
  const [artifacts, setArtifacts] = useAtom(bentoPinnedArtifactsAtom);
  const setLayouts = useSetAtom(bentoLayoutsAtom);

  const artifact: BentoPinnedArtifact | undefined = artifacts[artifactId];

  const isFileArtifact =
    artifact !== undefined && artifact.kind !== "html-inline";

  const interval = artifact?.autoRefreshSeconds ?? 0;
  const {
    data,
    isFetching: loading,
    refetch: fetchFileContent,
  } = useQuery({
    queryKey: [
      "bento",
      "pinned-preview",
      artifactId,
      artifact?.kind,
      artifact?.sourceThreadId,
      artifact?.filePath,
    ],
    enabled: isFileArtifact,
    queryFn: () => (artifact ? loadPinnedArtifactPreview(artifact) : null),
    refetchInterval: interval > 0 ? interval * 1000 : false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const error = data?.kind === "error" ? data.message : null;
  const loaded: LoadedArtifactContent | null =
    data?.kind === "loaded"
      ? data.content
      : artifact &&
          (artifact.kind === "html-inline" ||
            (artifact.htmlContent !== undefined &&
              isHtmlFilePath(artifact.filePath)))
        ? { kind: "html", content: artifact.htmlContent ?? "" }
        : null;

  const handleAutoRefreshChange = useCallback(
    (nextSeconds: number) => {
      if (!artifact) return;
      setArtifacts((current) => {
        const existing = current[artifactId];
        if (!existing) return current;
        return {
          ...current,
          [artifactId]: {
            ...existing,
            autoRefreshSeconds: nextSeconds,
          },
        };
      });
    },
    [artifact, artifactId, setArtifacts],
  );

  const handleUnpin = useCallback(() => {
    const scopeKey = artifact?.scopeKey;
    setArtifacts((current) => {
      if (!(artifactId in current)) return current;
      const next = { ...current };
      delete next[artifactId];
      return next;
    });
    if (scopeKey) {
      setLayouts((currentLayouts) => ({
        ...currentLayouts,
        [scopeKey]: removePinnedArtifactFromLayouts(
          currentLayouts[scopeKey],
          scopeKey,
          artifactId,
        ),
      }));
    }
  }, [artifact?.scopeKey, artifactId, setArtifacts, setLayouts]);

  const handleOpenSourceThread = useCallback(() => {
    if (!artifact?.sourceThreadId) return;
    void navigate(
      getThreadLocationPath({
        projectId: resolveProjectIdFromScope(artifact.scopeKey),
        threadId: artifact.sourceThreadId,
      }),
    );
  }, [artifact, navigate]);

  if (!artifact) {
    return (
      <div className="flex flex-1 items-center justify-center p-3 text-xs text-muted-foreground">
        Артефакт не найден
      </div>
    );
  }

  return (
    <div
      data-testid={`bento-pinned-artifact-${artifact.id}`}
      className="flex min-h-0 flex-1 flex-col gap-1.5"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-border/70 bg-background/50">
        {error ? (
          <div
            role="alert"
            className="flex h-full items-center justify-center p-3 text-center text-xs text-destructive"
          >
            {error}
          </div>
        ) : loaded?.kind === "html" ? (
          <iframe
            title={artifact.title}
            sandbox="allow-scripts"
            srcDoc={`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'">${loaded.content}`}
            className="block size-full border-0 bg-background"
          />
        ) : loaded?.kind === "markdown" ? (
          <div className="size-full overflow-auto p-3 text-xs leading-relaxed text-foreground">
            <pre className="whitespace-pre-wrap break-words font-sans">
              {loaded.content}
            </pre>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            {loading ? "Загрузка…" : "Нет содержимого"}
          </div>
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-1.5 pt-0.5 text-2xs text-muted-foreground">
        <div className="flex min-w-0 items-center gap-1">
          {isFileArtifact ? (
            <>
              <button
                type="button"
                aria-label="Обновить артефакт"
                disabled={loading}
                onClick={() => {
                  void fetchFileContent();
                }}
                className="bb-bento-pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border/70 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground disabled:opacity-50"
              >
                <ActivityMotion
                  motion="spin"
                  active={loading}
                  icon="RefreshCw"
                  className="size-3"
                  aria-hidden="true"
                />
              </button>
              <label className="inline-flex items-center gap-1">
                <span className="sr-only">Автообновление</span>
                <select
                  aria-label="Автообновление"
                  value={artifact.autoRefreshSeconds ?? 0}
                  onChange={(event) =>
                    handleAutoRefreshChange(Number(event.target.value))
                  }
                  className="h-6 cursor-pointer rounded-md border border-border/70 bg-background/50 px-1.5 text-2xs text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {AUTO_REFRESH_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <span className="truncate text-2xs uppercase tracking-wider text-muted-foreground/80">
              HTML
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {artifact.sourceThreadId ? (
            <button
              type="button"
              aria-label="Перейти к исходному треду"
              onClick={handleOpenSourceThread}
              className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border/70 bg-background/50 px-1.5 text-2xs text-muted-foreground hover:bg-state-hover hover:text-foreground"
            >
              <Icon name="ExternalLink" className="size-3" aria-hidden="true" />
              <span className="bb-bento-hide-narrow">Тред</span>
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Открепить артефакт"
            onClick={handleUnpin}
            className="bb-bento-pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border/70 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-destructive"
          >
            <Icon name="PinOff" className="size-3" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>
  );
}
