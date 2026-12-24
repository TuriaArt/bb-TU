import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table";
import { TableCell } from "@tiptap/extension-table";
import { TableHeader } from "@tiptap/extension-table";
import { renderAsync as renderDocxAsync } from "docx-preview";
import mammoth from "mammoth";
import { ActivityMotion } from "@/components/ui/activity-motion";
import { isNonImeKey } from "@/lib/ime-keyboard";
import {
  definePluginApp,
  experimental_copyToClipboard,
  experimental_Icon as Icon,
  useRpc,
  type PluginFileOpenerProps,
  type PluginFileOpenerSource,
} from "@get-bb/plugin-sdk/app";
import {
  base64ToUint8Array,
  buildSiblingPath,
  buildSpreadsheetBytes,
  columnIndexToLabel,
  extractOdtHtml,
  extractRtfHtml,
  getFileExtension,
  htmlToDocxBytes,
  htmlToMarkdown,
  htmlToPlainText,
  parseSpreadsheetBytes,
  sheetToCsv,
  sheetToReadableText,
  uint8ArrayToBase64,
  type SpreadsheetSheet,
} from "./office-converters.js";
import type { officeRpcContract } from "./server.js";

const GG_READ_ALOUD_EVENT = "gg:read-aloud";
const GG_READ_ALOUD_STATE_EVENT = "gg:read-aloud-state";
const INITIAL_VISIBLE_ROWS = 400;

function subscribeReadAloud(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(GG_READ_ALOUD_STATE_EVENT, callback);
  return () => window.removeEventListener(GG_READ_ALOUD_STATE_EVENT, callback);
}

function getReadAloudKeySnapshot(): string | null {
  if (typeof document === "undefined") return null;
  return document.documentElement.dataset.ggReadAloudKey ?? null;
}

function useReadAloudKey(): string | null {
  return useSyncExternalStore(
    subscribeReadAloud,
    getReadAloudKeySnapshot,
    () => null,
  );
}

function dispatchReadAloud(key: string, text: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(GG_READ_ALOUD_EVENT, {
      detail: { key, text },
    }),
  );
}

function normalizeSource(source: PluginFileOpenerSource) {
  return {
    kind: source.kind,
    threadId: source.threadId,
    environmentId: source.environmentId,
    projectId: source.projectId,
    ...(source.experimental_hostId !== undefined
      ? { experimental_hostId: source.experimental_hostId }
      : {}),
  };
}

function getOfficeLabels(fileManagerLabel: string | null | undefined) {
  const isRu =
    typeof document !== "undefined" &&
    document.documentElement.lang.toLowerCase().startsWith("ru");
  const revealLabel =
    fileManagerLabel === "File Explorer"
      ? isRu
        ? "Показать в Проводнике"
        : "Reveal in File Explorer"
      : fileManagerLabel
        ? isRu
          ? `Показать в ${fileManagerLabel}`
          : `Reveal in ${fileManagerLabel}`
        : isRu
          ? "Показать в папке"
          : "Reveal in folder";
  const revealShort =
    fileManagerLabel === "File Explorer"
      ? isRu
        ? "Проводник"
        : "Explorer"
      : (fileManagerLabel ?? (isRu ? "Папка" : "Folder"));
  return { isRu, revealLabel, revealShort };
}

function DocxOriginalCanvas({ bytes }: { bytes: Uint8Array }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [renderErrorState, setRenderErrorState] = useState<{
    bytes: Uint8Array;
    message: string;
  } | null>(null);
  const renderError =
    renderErrorState?.bytes === bytes ? renderErrorState.message : null;

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;
    let cancelled = false;
    const staging = document.createElement("div");
    const buffer = bytes.slice().buffer;
    void renderDocxAsync(buffer, staging, undefined, {
      className: "gg-docx-preview",
      inWrapper: true,
      ignoreWidth: false,
      ignoreHeight: false,
      breakPages: true,
      useBase64URL: true,
    })
      .then(() => {
        if (cancelled) return;
        container.replaceChildren(...Array.from(staging.childNodes));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setRenderErrorState({
          bytes,
          message: error instanceof Error ? error.message : String(error),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [bytes]);

  if (renderError) {
    return (
      <div className="p-6 text-sm text-destructive" role="alert">
        {renderError}
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-muted/30 p-3">
      <style>{`
        .gg-docx-preview-wrapper {
          background: transparent !important;
          padding: 8px 0 !important;
        }
        .gg-docx-preview-wrapper > section.gg-docx-preview {
          background: #ffffff !important;
          color: #111827 !important;
          box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12) !important;
          border-radius: 6px;
          margin: 0 auto 16px auto !important;
          max-width: 100%;
          box-sizing: border-box;
        }
      `}</style>
      <div ref={hostRef} />
    </div>
  );
}

function RichDocumentEditor({
  initialHtml,
  isRu,
  onChangeHtml,
  onSaveShortcut,
}: {
  initialHtml: string;
  isRu: boolean;
  onChangeHtml: (html: string) => void;
  onSaveShortcut: () => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm dark:prose-invert max-w-none min-h-full px-6 py-5 focus:outline-none [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-border [&_th]:bg-muted/50 [&_th]:px-2 [&_th]:py-1",
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
          event.preventDefault();
          onSaveShortcut();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      onChangeHtml(activeEditor.getHTML());
    },
  });

  if (!editor) return null;

  const toolbarBtn = (active: boolean) =>
    `inline-flex h-6 cursor-pointer items-center justify-center rounded px-1.5 text-xs font-medium transition-colors hover:bg-state-hover ${
      active
        ? "bg-primary/15 text-primary"
        : "text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b border-border/60 bg-surface-raised/60 px-3 py-1">
        <button
          type="button"
          className={toolbarBtn(editor.isActive("bold"))}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title={isRu ? "Жирный" : "Bold"}
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          className={toolbarBtn(editor.isActive("italic"))}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title={isRu ? "Курсив" : "Italic"}
        >
          <em>I</em>
        </button>
        <button
          type="button"
          className={toolbarBtn(editor.isActive("strike"))}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title={isRu ? "Зачёркнутый" : "Strikethrough"}
        >
          <s>S</s>
        </button>
        <span className="mx-1 h-4 border-l border-border/70" />
        <button
          type="button"
          className={toolbarBtn(editor.isActive("heading", { level: 1 }))}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        >
          H1
        </button>
        <button
          type="button"
          className={toolbarBtn(editor.isActive("heading", { level: 2 }))}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          H2
        </button>
        <button
          type="button"
          className={toolbarBtn(editor.isActive("heading", { level: 3 }))}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          H3
        </button>
        <span className="mx-1 h-4 border-l border-border/70" />
        <button
          type="button"
          className={toolbarBtn(editor.isActive("bulletList"))}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title={isRu ? "Маркированный список" : "Bullet list"}
        >
          •
        </button>
        <button
          type="button"
          className={toolbarBtn(editor.isActive("orderedList"))}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title={isRu ? "Нумерованный список" : "Ordered list"}
        >
          1.
        </button>
        <button
          type="button"
          className={toolbarBtn(editor.isActive("blockquote"))}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title={isRu ? "Цитата" : "Quote"}
        >
          “
        </button>
        <span className="mx-1 h-4 border-l border-border/70" />
        <button
          type="button"
          className={toolbarBtn(false)}
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
          title={isRu ? "Отменить" : "Undo"}
        >
          ↶
        </button>
        <button
          type="button"
          className={toolbarBtn(false)}
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
          title={isRu ? "Повторить" : "Redo"}
        >
          ↷
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-background">
        <EditorContent editor={editor} className="h-full" />
      </div>
    </div>
  );
}

function SpreadsheetEditor({
  sheets,
  activeSheetIndex,
  isRu,
  onSelectSheet,
  onUpdateCell,
  onAddRow,
  onAddColumn,
}: {
  sheets: SpreadsheetSheet[];
  activeSheetIndex: number;
  isRu: boolean;
  onSelectSheet: (index: number) => void;
  onUpdateCell: (rowIdx: number, colIdx: number, value: string) => void;
  onAddRow: () => void;
  onAddColumn: () => void;
}) {
  const [showAllRows, setShowAllRows] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    row: number;
    col: number;
  } | null>(null);
  const sheet = sheets[activeSheetIndex] ?? { name: "Sheet1", rows: [] };
  const totalRows = sheet.rows.length;
  const colCount = Math.max(
    1,
    sheet.rows.reduce((max, row) => Math.max(max, row.length), 0),
  );
  const visibleRows = showAllRows
    ? sheet.rows
    : sheet.rows.slice(0, INITIAL_VISIBLE_ROWS);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-surface-raised/60 px-3 py-1 text-xs">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
          {sheets.map((entry, idx) => (
            <button
              key={`${entry.name}-${idx}`}
              type="button"
              onClick={() => {
                onSelectSheet(idx);
                setEditingCell(null);
                setShowAllRows(false);
              }}
              className={`shrink-0 cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors ${
                idx === activeSheetIndex
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-state-hover hover:text-foreground"
              }`}
            >
              {entry.name}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onAddRow}
            className="cursor-pointer rounded border border-border/70 px-1.5 py-0.5 text-muted-foreground hover:bg-state-hover hover:text-foreground"
          >
            {isRu ? "+ Строка" : "+ Row"}
          </button>
          <button
            type="button"
            onClick={onAddColumn}
            className="cursor-pointer rounded border border-border/70 px-1.5 py-0.5 text-muted-foreground hover:bg-state-hover hover:text-foreground"
          >
            {isRu ? "+ Столбец" : "+ Col"}
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-background">
        <table className="w-max min-w-full border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-surface-raised">
            <tr>
              <th className="sticky left-0 z-20 w-10 border border-border/70 bg-surface-raised px-2 py-1 text-center font-mono text-[11px] text-muted-foreground">
                #
              </th>
              {Array.from({ length: colCount }, (_, colIdx) => (
                <th
                  key={colIdx}
                  className="min-w-28 border border-border/70 px-2 py-1 text-left font-mono text-[11px] font-medium text-muted-foreground"
                >
                  {columnIndexToLabel(colIdx)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, rowIdx) => (
              <tr key={rowIdx} className="hover:bg-muted/20">
                <td className="sticky left-0 z-10 border border-border/60 bg-surface-raised/90 px-2 py-1 text-center font-mono text-[11px] text-muted-foreground">
                  {rowIdx + 1}
                </td>
                {Array.from({ length: colCount }, (_, colIdx) => {
                  const cellValue = row[colIdx] ?? "";
                  const isEditing =
                    editingCell?.row === rowIdx && editingCell?.col === colIdx;
                  return (
                    <td
                      key={colIdx}
                      onClick={() => setEditingCell({ row: rowIdx, col: colIdx })}
                      className="max-w-72 border border-border/60 p-0 align-top"
                    >
                      {isEditing ? (
                        <input
                          autoFocus
                          type="text"
                          value={cellValue}
                          onChange={(event) =>
                            onUpdateCell(rowIdx, colIdx, event.target.value)
                          }
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(event) => {
                            if (
                              isNonImeKey(event, "Enter") ||
                              isNonImeKey(event, "Escape")
                            ) {
                              setEditingCell(null);
                            }
                          }}
                          className="h-full w-full min-w-28 bg-background px-2 py-1 text-xs text-foreground outline-1 outline-primary"
                        />
                      ) : (
                        <div className="min-h-6 truncate px-2 py-1 text-foreground">
                          {cellValue}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!showAllRows && totalRows > INITIAL_VISIBLE_ROWS ? (
          <div className="flex items-center justify-center border-t border-border/60 py-3">
            <button
              type="button"
              onClick={() => setShowAllRows(true)}
              className="cursor-pointer rounded-md border border-border bg-surface-raised px-3 py-1 text-xs font-medium text-foreground hover:bg-state-hover"
            >
              {isRu
                ? `Показать все строки (${totalRows})`
                : `Show all rows (${totalRows})`}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

type LoadedDocument =
  | {
      kind: "document";
      ext: string;
      sha256: string;
      bytes: Uint8Array;
      html: string;
    }
  | {
      kind: "spreadsheet";
      ext: string;
      sha256: string;
      sheets: SpreadsheetSheet[];
    };

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; doc: LoadedDocument };

function OfficeFileOpener(props: PluginFileOpenerProps) {
  const [reloadNonce, setReloadNonce] = useState(0);
  const sourceScope =
    props.source.environmentId ??
    props.source.projectId ??
    props.source.threadId ??
    "local";
  const instanceKey = `${props.source.kind}:${sourceScope}:${props.source.experimental_hostId ?? ""}:${props.path}:${reloadNonce}`;
  return (
    <OfficeFileOpenerInstance
      key={instanceKey}
      {...props}
      sourceScope={sourceScope}
      onReload={() => setReloadNonce((n) => n + 1)}
    />
  );
}

function OfficeFileOpenerInstance({
  path,
  source,
  sourceScope,
  onReload,
  experimental_revealInFileManager,
  experimental_fileManagerLabel,
}: PluginFileOpenerProps & {
  sourceScope: string;
  onReload: () => void;
}) {
  const rpc = useRpc<typeof officeRpcContract>();
  const normalizedSource = useMemo(
    () => normalizeSource(source),
    // oxlint-disable-next-line react/exhaustive-deps
    [
      source.environmentId,
      source.experimental_hostId,
      source.kind,
      source.projectId,
      source.threadId,
    ],
  );
  const ext = useMemo(() => getFileExtension(path), [path]);
  const labels = getOfficeLabels(experimental_fileManagerLabel);
  const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
  const [viewMode, setViewMode] = useState<"original" | "editor">("original");
  const [editedHtml, setEditedHtml] = useState<string>("");
  const [sheets, setSheets] = useState<SpreadsheetSheet[]>([]);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedPathTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const copiedTextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const activeReadAloudKey = useReadAloudKey();
  const readAloudKey = `doc:${source.kind}:${sourceScope}:${path}`;
  const isReadingThis = activeReadAloudKey === readAloudKey;

  const flashNotice = useCallback((message: string) => {
    setStatusNotice(message);
    if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setStatusNotice(null), 3200);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) clearTimeout(noticeTimerRef.current);
      if (copiedPathTimerRef.current !== null)
        clearTimeout(copiedPathTimerRef.current);
      if (copiedTextTimerRef.current !== null)
        clearTimeout(copiedTextTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    void rpc
      .call("read", { path, source: normalizedSource })
      .then(async (result) => {
        if (cancelled) return;
        const bytes = base64ToUint8Array(result.base64);
        if (ext === "xlsx" || ext === "xls" || ext === "ods") {
          const parsedSheets = parseSpreadsheetBytes(bytes);
          if (cancelled) return;
          setSheets(parsedSheets);
          setActiveSheetIndex(0);
          setLoadState({
            status: "ready",
            doc: {
              kind: "spreadsheet",
              ext,
              sha256: result.sha256,
              sheets: parsedSheets,
            },
          });
          return;
        }
        let html = "<p></p>";
        if (ext === "docx") {
          const converted = await mammoth.convertToHtml({
            arrayBuffer: bytes.slice().buffer,
          });
          html = converted.value || "<p></p>";
        } else if (ext === "odt") {
          html = await extractOdtHtml(bytes);
        } else if (ext === "rtf") {
          html = extractRtfHtml(bytes);
        }
        if (cancelled) return;
        setEditedHtml(html);
        setViewMode(ext === "docx" ? "original" : "editor");
        setLoadState({
          status: "ready",
          doc: {
            kind: "document",
            ext,
            sha256: result.sha256,
            bytes,
            html,
          },
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadState({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [ext, normalizedSource, path, rpc]);

  const handleSave = useCallback(
    async (asCopy = false) => {
      if (loadState.status !== "ready" || saving) return;
      setSaving(true);
      try {
        if (loadState.doc.kind === "spreadsheet") {
          const nextBytes = buildSpreadsheetBytes(sheets);
          const targetPath =
            asCopy || ext !== "xlsx"
              ? buildSiblingPath(path, asCopy ? ".edited" : "", "xlsx")
              : path;
          const isNewSibling = targetPath !== path;
          const result = await rpc.call("write", {
            path: targetPath,
            source: normalizedSource,
            content: uint8ArrayToBase64(nextBytes),
            contentEncoding: "base64",
            expectedSha256: isNewSibling ? null : loadState.doc.sha256,
            ...(isNewSibling ? { createUnique: true } : {}),
          });
          if (result.outcome === "conflict") {
            flashNotice(
              isNewSibling
                ? labels.isRu
                  ? "Не удалось подобрать свободное имя файла для сохранения"
                  : "Could not find an unused filename to save"
                : labels.isRu
                  ? "Файл изменился извне — обновите перед сохранением"
                  : "File changed on disk — reload before saving",
            );
            return;
          }
          setDirty(false);
          if (!isNewSibling) {
            setLoadState({
              status: "ready",
              doc: { ...loadState.doc, sha256: result.sha256, sheets },
            });
            flashNotice(labels.isRu ? "Сохранено" : "Saved");
          } else {
            flashNotice(
              labels.isRu
                ? `Сохранено в ${result.path}`
                : `Saved to ${result.path}`,
            );
          }
          return;
        }

        const nextBytes = await htmlToDocxBytes(editedHtml);
        const targetPath =
          asCopy || ext !== "docx"
            ? buildSiblingPath(path, asCopy ? ".edited" : "", "docx")
            : path;
        const isNewSibling = targetPath !== path;
        const result = await rpc.call("write", {
          path: targetPath,
          source: normalizedSource,
          content: uint8ArrayToBase64(nextBytes),
          contentEncoding: "base64",
          expectedSha256: isNewSibling ? null : loadState.doc.sha256,
          ...(isNewSibling ? { createUnique: true } : {}),
        });
        if (result.outcome === "conflict") {
          flashNotice(
            isNewSibling
              ? labels.isRu
                ? "Не удалось подобрать свободное имя файла для сохранения"
                : "Could not find an unused filename to save"
              : labels.isRu
                ? "Файл изменился извне — обновите перед сохранением"
                : "File changed on disk — reload before saving",
          );
          return;
        }
        setDirty(false);
        if (!isNewSibling) {
          setLoadState({
            status: "ready",
            doc: {
              ...loadState.doc,
              sha256: result.sha256,
              bytes: nextBytes,
              html: editedHtml,
            },
          });
          flashNotice(labels.isRu ? "Сохранено" : "Saved");
        } else {
          flashNotice(
            labels.isRu
              ? `Сохранено в ${result.path}`
              : `Saved to ${result.path}`,
          );
        }
      } catch (error: unknown) {
        flashNotice(error instanceof Error ? error.message : String(error));
      } finally {
        setSaving(false);
      }
    },
    [
      editedHtml,
      ext,
      flashNotice,
      labels.isRu,
      loadState,
      normalizedSource,
      path,
      rpc,
      saving,
      sheets,
    ],
  );

  const handleExportTextFormat = useCallback(async () => {
    if (loadState.status !== "ready" || saving) return;
    setSaving(true);
    try {
      if (loadState.doc.kind === "spreadsheet") {
        const currentSheet = sheets[activeSheetIndex];
        if (!currentSheet) return;
        const targetPath = buildSiblingPath(path, "", "csv");
        const result = await rpc.call("write", {
          path: targetPath,
          source: normalizedSource,
          content: sheetToCsv(currentSheet.rows),
          contentEncoding: "utf8",
          expectedSha256: null,
          createUnique: true,
        });
        if (result.outcome === "conflict") {
          flashNotice(
            labels.isRu
              ? "Не удалось подобрать свободное имя файла для экспорта"
              : "Could not find an unused filename to export",
          );
          return;
        }
        flashNotice(
          labels.isRu ? `Экспорт: ${result.path}` : `Exported: ${result.path}`,
        );
        return;
      }
      const targetPath = buildSiblingPath(path, "", "md");
      const result = await rpc.call("write", {
        path: targetPath,
        source: normalizedSource,
        content: htmlToMarkdown(editedHtml),
        contentEncoding: "utf8",
        expectedSha256: null,
        createUnique: true,
      });
      if (result.outcome === "conflict") {
        flashNotice(
          labels.isRu
            ? "Не удалось подобрать свободное имя файла для экспорта"
            : "Could not find an unused filename to export",
        );
        return;
      }
      flashNotice(
        labels.isRu ? `Экспорт: ${result.path}` : `Exported: ${result.path}`,
      );
    } catch (error: unknown) {
      flashNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }, [
    activeSheetIndex,
    editedHtml,
    flashNotice,
    labels.isRu,
    loadState,
    normalizedSource,
    path,
    rpc,
    saving,
    sheets,
  ]);

  const readableText = useMemo(() => {
    if (loadState.status !== "ready") return "";
    if (loadState.doc.kind === "spreadsheet") {
      const activeSheet = sheets[activeSheetIndex];
      return activeSheet
        ? sheetToReadableText(activeSheet.name, activeSheet.rows)
        : "";
    }
    return htmlToPlainText(editedHtml);
  }, [activeSheetIndex, editedHtml, loadState, sheets]);

  const handleCopyPath = useCallback(() => {
    void experimental_copyToClipboard({ text: path }).then((ok) => {
      if (!ok) return;
      setCopiedPath(true);
      if (copiedPathTimerRef.current !== null)
        clearTimeout(copiedPathTimerRef.current);
      copiedPathTimerRef.current = setTimeout(() => setCopiedPath(false), 1500);
    });
  }, [path]);

  const handleCopyText = useCallback(() => {
    if (!readableText.trim()) return;
    void experimental_copyToClipboard({ text: readableText }).then((ok) => {
      if (!ok) return;
      setCopiedText(true);
      if (copiedTextTimerRef.current !== null)
        clearTimeout(copiedTextTimerRef.current);
      copiedTextTimerRef.current = setTimeout(() => setCopiedText(false), 1500);
    });
  }, [readableText]);

  const handleUpdateCell = useCallback(
    (rowIdx: number, colIdx: number, value: string) => {
      setSheets((current) =>
        current.map((sheet, idx) => {
          if (idx !== activeSheetIndex) return sheet;
          const nextRows = sheet.rows.map((row, r) => {
            if (r !== rowIdx) return row;
            const copy = [...row];
            while (copy.length <= colIdx) copy.push("");
            copy[colIdx] = value;
            return copy;
          });
          return { ...sheet, rows: nextRows };
        }),
      );
      setDirty(true);
    },
    [activeSheetIndex],
  );

  const handleAddRow = useCallback(() => {
    setSheets((current) =>
      current.map((sheet, idx) => {
        if (idx !== activeSheetIndex) return sheet;
        const cols = Math.max(
          1,
          sheet.rows.reduce((m, r) => Math.max(m, r.length), 0),
        );
        return {
          ...sheet,
          rows: [...sheet.rows, Array.from({ length: cols }, () => "")],
        };
      }),
    );
    setDirty(true);
  }, [activeSheetIndex]);

  const handleAddColumn = useCallback(() => {
    setSheets((current) =>
      current.map((sheet, idx) => {
        if (idx !== activeSheetIndex) return sheet;
        const nextRows =
          sheet.rows.length === 0
            ? [[""]]
            : sheet.rows.map((row) => [...row, ""]);
        return { ...sheet, rows: nextRows };
      }),
    );
    setDirty(true);
  }, [activeSheetIndex]);

  const isDocx = ext === "docx";

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex min-h-9 shrink-0 flex-wrap items-center justify-between gap-x-1.5 gap-y-1 border-b border-border/60 bg-surface-raised px-3 py-1">
        <div className="flex min-w-[120px] flex-1 items-center gap-1.5">
          <Icon
            name="File"
            className="size-3.5 shrink-0 text-subtle-foreground"
            aria-hidden
          />
          <button
            type="button"
            onClick={handleCopyPath}
            title={
              copiedPath
                ? labels.isRu
                  ? "Скопировано"
                  : "Copied"
                : labels.isRu
                  ? "Копировать путь к файлу"
                  : "Copy file path"
            }
            className="min-w-0 cursor-pointer truncate rounded-sm text-left font-mono text-xs font-medium leading-5 text-file-accent underline-offset-2 hover:underline"
            style={{ direction: "rtl", textAlign: "left" }}
          >
            <bdi>{path}</bdi>
          </button>
          <button
            type="button"
            onClick={onReload}
            title={labels.isRu ? "Обновить файл" : "Reload file"}
            aria-label={labels.isRu ? "Обновить файл" : "Reload file"}
            className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-state-hover hover:text-foreground"
          >
            <Icon name="RotateCcw" className="size-3.5" aria-hidden />
          </button>
        </div>

        <div className="flex max-w-full shrink-0 items-center gap-1 overflow-x-auto">
          {loadState.status === "ready" ? (
            <>
              {loadState.doc.kind === "document" && isDocx ? (
                <div className="inline-flex shrink-0 items-center rounded-md border border-border/70 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewMode("original")}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-medium transition-colors ${
                      viewMode === "original"
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {labels.isRu ? "Оригинал" : "View"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("editor")}
                    className={`cursor-pointer rounded px-1.5 py-0.5 font-medium transition-colors ${
                      viewMode === "editor"
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {labels.isRu ? "Редактор" : "Edit"}
                  </button>
                </div>
              ) : null}

              {dirty ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(false)}
                  className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
                >
                  {saving
                    ? labels.isRu
                      ? "Сохраняю…"
                      : "Saving…"
                    : labels.isRu
                      ? "Сохранить"
                      : "Save"}
                </button>
              ) : null}

              {readableText.trim().length > 0 ? (
                <button
                  type="button"
                  onClick={() => dispatchReadAloud(readAloudKey, readableText)}
                  title={
                    isReadingThis
                      ? labels.isRu
                        ? "Остановить озвучку"
                        : "Stop reading"
                      : labels.isRu
                        ? "Озвучить документ"
                        : "Read aloud"
                  }
                  aria-label={
                    isReadingThis
                      ? labels.isRu
                        ? "Остановить озвучку"
                        : "Stop reading"
                      : labels.isRu
                        ? "Озвучить документ"
                        : "Read aloud"
                  }
                  className={`inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-1.5 text-xs font-medium transition-colors hover:bg-state-hover ${
                    isReadingThis
                      ? "border-primary/50 bg-background/60 text-primary"
                      : "border-border/70 bg-background/60 text-foreground/90"
                  }`}
                >
                  <Icon
                    name={isReadingThis ? "StopSpeech" : "VolumeHigh"}
                    className="size-3.5 shrink-0"
                    aria-hidden
                  />
                  <span className="hidden sm:inline">
                    {isReadingThis
                      ? labels.isRu
                        ? "Стоп"
                        : "Stop"
                      : labels.isRu
                        ? "Озвучить"
                        : "Read"}
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleCopyText}
                title={
                  copiedText
                    ? labels.isRu
                      ? "Текст скопирован"
                      : "Text copied"
                    : labels.isRu
                      ? "Копировать текст"
                      : "Copy text"
                }
                aria-label={labels.isRu ? "Копировать текст" : "Copy text"}
                className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-state-hover hover:text-foreground"
              >
                <Icon
                  name={copiedText ? "Check" : "Copy"}
                  className="size-3.5"
                  aria-hidden
                />
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleExportTextFormat()}
                title={
                  loadState.doc.kind === "spreadsheet"
                    ? labels.isRu
                      ? "Экспорт в .csv"
                      : "Export .csv"
                    : labels.isRu
                      ? "Экспорт в .md"
                      : "Export .md"
                }
                className="inline-flex h-6 shrink-0 cursor-pointer items-center rounded-md border border-border/70 bg-background/60 px-1.5 text-[11px] font-medium text-foreground/90 hover:bg-state-hover disabled:opacity-60"
              >
                {loadState.doc.kind === "spreadsheet" ? ".csv" : ".md"}
              </button>
            </>
          ) : null}

          {experimental_revealInFileManager ? (
            <button
              type="button"
              onClick={() => experimental_revealInFileManager()}
              title={labels.revealLabel}
              aria-label={labels.revealLabel}
              className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/70 bg-background/60 px-1.5 text-xs font-medium text-foreground/90 hover:bg-state-hover"
            >
              <Icon
                name="FolderOpen"
                className="size-3.5 shrink-0"
                aria-hidden
              />
              <span className="hidden sm:inline">{labels.revealShort}</span>
            </button>
          ) : null}
        </div>
      </div>

      {statusNotice ? (
        <div className="flex items-center justify-between border-b border-border/60 bg-primary/10 px-3 py-1 text-xs text-foreground">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="cursor-pointer text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>
        </div>
      ) : null}

      <div className="relative min-h-0 flex-1 overflow-hidden bg-background">
        {loadState.status === "loading" ? (
          <div
            className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground"
            role="status"
          >
            <ActivityMotion
              motion="spin"
              icon="Spinner"
              iconClassName="size-4"
              aria-hidden
            />
            {labels.isRu ? "Открываю документ…" : "Opening document…"}
          </div>
        ) : loadState.status === "error" ? (
          <div className="flex h-full items-center justify-center p-6">
            <div className="max-w-md space-y-3 text-center" role="alert">
              <p className="text-sm text-destructive">{loadState.message}</p>
              <button
                type="button"
                onClick={onReload}
                className="inline-flex h-8 cursor-pointer items-center justify-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-state-hover"
              >
                {labels.isRu ? "Повторить" : "Retry"}
              </button>
            </div>
          </div>
        ) : loadState.doc.kind === "spreadsheet" ? (
          <SpreadsheetEditor
            sheets={sheets}
            activeSheetIndex={activeSheetIndex}
            isRu={labels.isRu}
            onSelectSheet={setActiveSheetIndex}
            onUpdateCell={handleUpdateCell}
            onAddRow={handleAddRow}
            onAddColumn={handleAddColumn}
          />
        ) : viewMode === "original" && isDocx ? (
          <DocxOriginalCanvas bytes={loadState.doc.bytes} />
        ) : (
          <div className="flex h-full min-h-0 flex-col">
            {isDocx && dirty ? (
              <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/40 px-3 py-1 text-[11px] text-muted-foreground">
                <span>
                  {labels.isRu
                    ? "Сохранение пересоберёт .docx из редактора (текст, заголовки, списки, таблицы)."
                    : "Saving rebuilds .docx from the rich-text editor (text, headings, lists, tables)."}
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(true)}
                  className="shrink-0 cursor-pointer rounded border border-border px-1.5 py-0.5 text-foreground hover:bg-state-hover"
                >
                  {labels.isRu ? "Сохранить копию" : "Save copy"}
                </button>
              </div>
            ) : null}
            <RichDocumentEditor
              key={`${path}:${loadState.doc.sha256}`}
              initialHtml={editedHtml}
              isRu={labels.isRu}
              onChangeHtml={(html) => {
                setEditedHtml(html);
                setDirty(true);
              }}
              onSaveShortcut={() => {
                void handleSave(false);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.fileOpener({
    id: "office",
    title: "Office documents",
    extensions: ["docx", "xlsx", "xls", "ods", "rtf", "odt"],
    component: OfficeFileOpener,
  });
});
