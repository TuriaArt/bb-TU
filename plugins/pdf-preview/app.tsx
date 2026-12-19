import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityMotion } from "@/components/ui/activity-motion";
import {
  definePluginApp,
  experimental_copyToClipboard,
  experimental_Icon as Icon,
  type PluginFileOpenerProps,
} from "@get-bb/plugin-sdk/app";
import { loadPdfBlob, resolvePdfUrl } from "./pdf-source.js";

type PreviewState =
  | { status: "loading" }
  | { status: "ready"; frameLoaded: boolean; url: string }
  | { status: "error"; message: string };

function getPdfRevealLabels(fileManagerLabel: string | null | undefined): {
  label: string;
  shortLabel: string;
  isRu: boolean;
} {
  const isRu =
    typeof document !== "undefined" &&
    document.documentElement.lang.toLowerCase().startsWith("ru");
  if (fileManagerLabel === "File Explorer") {
    return {
      label: isRu ? "Показать в Проводнике" : "Reveal in File Explorer",
      shortLabel: isRu ? "Проводник" : "Explorer",
      isRu,
    };
  }
  if (fileManagerLabel) {
    return {
      label: isRu
        ? `Показать в ${fileManagerLabel}`
        : `Reveal in ${fileManagerLabel}`,
      shortLabel: fileManagerLabel,
      isRu,
    };
  }
  return {
    label: isRu ? "Показать в папке" : "Reveal in folder",
    shortLabel: isRu ? "Папка" : "Folder",
    isRu,
  };
}

function PdfFileOpener({
  path,
  source,
  Original,
  experimental_revealInFileManager,
  experimental_fileManagerLabel,
}: PluginFileOpenerProps) {
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<PreviewState>({ status: "loading" });
  const url = useMemo(
    () => resolvePdfUrl(path, source),
    // oxlint-disable-next-line react/exhaustive-deps
    [
      path,
      source.environmentId,
      source.experimental_hostId,
      source.kind,
      source.projectId,
      source.threadId,
    ],
  );

  useEffect(
    () => () => {
      if (copiedTimerRef.current !== null) clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const copyPath = useCallback(() => {
    void experimental_copyToClipboard({ text: path }).then((ok) => {
      if (!ok) return;
      setCopied(true);
      if (copiedTimerRef.current !== null) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 1500);
    });
  }, [path]);

  useEffect(() => {
    if (url === null) return;

    const controller = new AbortController();
    let objectUrl: string | null = null;
    setState({ status: "loading" });

    void loadPdfBlob(url, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ status: "ready", frameLoaded: false, url: objectUrl });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      });

    return () => {
      controller.abort();
      if (objectUrl !== null) URL.revokeObjectURL(objectUrl);
    };
  }, [reloadNonce, url]);

  if (url === null) return <Original />;

  const revealLabels = getPdfRevealLabels(experimental_fileManagerLabel);
  const copyTitle = copied
    ? revealLabels.isRu
      ? "Скопировано"
      : "Copied"
    : revealLabels.isRu
      ? "Копировать путь к файлу"
      : "Copy file path";
  const reloadLabel = revealLabels.isRu ? "Обновить файл" : "Reload file";

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border/60 bg-surface-raised px-4">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Icon
            name="File"
            className="size-3.5 shrink-0 text-subtle-foreground"
            aria-hidden
          />
          <button
            type="button"
            onClick={copyPath}
            title={copyTitle}
            aria-label={
              revealLabels.isRu ? "Копировать путь к файлу" : "Copy file path"
            }
            className="min-w-0 cursor-pointer truncate rounded-sm text-left font-mono text-sm font-medium leading-5 text-file-accent underline-offset-2 hover:underline focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
            style={{ direction: "rtl", textAlign: "left" }}
          >
            <bdi>{path}</bdi>
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((current) => current + 1)}
            title={reloadLabel}
            aria-label={reloadLabel}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Icon name="RotateCcw" className="size-3.5" aria-hidden />
          </button>
        </div>
        {experimental_revealInFileManager ? (
          <button
            type="button"
            onClick={() => experimental_revealInFileManager()}
            title={revealLabels.label}
            aria-label={revealLabels.label}
            className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/70 bg-background/60 px-1.5 text-xs font-medium text-foreground/90 transition-colors hover:bg-state-hover hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Icon name="FolderOpen" className="size-3.5 shrink-0" aria-hidden />
            <span>{revealLabels.shortLabel}</span>
          </button>
        ) : null}
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
        {state.status === "error" ? (
          <div className="flex h-full min-h-0 items-center justify-center p-6">
            <div className="max-w-md space-y-3 text-center" role="alert">
              <p className="text-sm text-destructive">
                Failed to load PDF: {state.message}
              </p>
              <button
                type="button"
                className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-state-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => setReloadNonce((current) => current + 1)}
              >
                Retry
              </button>
            </div>
          </div>
        ) : state.status === "loading" ? (
          <div
            className="flex h-full min-h-0 items-center justify-center gap-2 text-sm text-muted-foreground"
            role="status"
            aria-label={`Loading ${path}`}
          >
            <ActivityMotion
              motion="spin"
              icon="Spinner"
              iconClassName="size-4"
              aria-hidden
            />
            Loading PDF…
          </div>
        ) : (
          <>
            {state.frameLoaded ? null : (
              <div
                className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-background text-sm text-muted-foreground"
                role="status"
                aria-label={`Rendering ${path}`}
              >
                <ActivityMotion
                  motion="spin"
                  icon="Spinner"
                  iconClassName="size-4"
                  aria-hidden
                />
                Rendering PDF…
              </div>
            )}
            <iframe
              src={state.url}
              title={path}
              className="block h-full w-full border-0"
              onLoad={() => {
                setState((current) =>
                  current.status === "ready"
                    ? { ...current, frameLoaded: true }
                    : current,
                );
              }}
              onError={() => {
                setState({
                  status: "error",
                  message: "The browser could not open the PDF viewer.",
                });
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.fileOpener({
    id: "pdf",
    title: "PDF viewer",
    extensions: ["pdf"],
    component: PdfFileOpener,
  });
});
