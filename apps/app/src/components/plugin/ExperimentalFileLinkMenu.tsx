import { useTranslation } from "@bb/i18n/react";
import type { ExperimentalFileOpenOptions } from "@get-bb/plugin-sdk";
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@bb/shared-ui/context-menu";
import { useLiveFileOpenTargets } from "@/hooks/useLiveFileOpenTargets";
import { resolveLiveFilePath } from "@/hooks/useResolvedLiveFileTarget";
import { useAppNavigationHost } from "@/lib/app-navigation-host";
import { copyToClipboardWithToast } from "@/lib/clipboard";
import { getRevealInFileManagerLabels } from "@/lib/reveal-file-manager-label";
import {
  getFileBasename,
  getExperimentalFileLocationStart,
} from "@/lib/live-file-navigation";
import { getFileOpenerClaim } from "@/lib/plugin-slot-resolvers";
import { usePluginSlotKind } from "@/lib/plugin-slots";

export function ExperimentalFileLinkMenu({
  intent,
}: {
  intent: ExperimentalFileOpenOptions;
}) {
  const { t } = useTranslation();
  const navigation = useAppNavigationHost();
  const localTargets = useLiveFileOpenTargets(intent.target);
  const absolutePath =
    localTargets.root.status === "available"
      ? resolveLiveFilePath(localTargets.root, intent.target.path)
      : null;
  const fileOpeners = usePluginSlotKind("fileOpeners");
  const matchingOpeners =
    intent.target.kind === "workspace" &&
    intent.target.experimental_ref !== undefined
      ? []
      : (getFileOpenerClaim(fileOpeners, intent.target.path)?.claimants ?? []);
  const location = getExperimentalFileLocationStart(intent.location);

  return (
    <>
      <ContextMenuItem onSelect={() => navigation.openFilePreview(intent)}>
        {t("pluginsUi.fileLinkMenu.openPreview", "Open preview")}
      </ContextMenuItem>
      {matchingOpeners.length > 0 ? (
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            {t("pluginsUi.fileLinkMenu.openWith", "Open with")}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className="min-w-52">
            <ContextMenuItem
              onSelect={() =>
                navigation.openFilePreview({ ...intent, viewer: "builtin" })
              }
            >
              {t("pluginsUi.fileLinkMenu.bbPreview", "BB preview")}
            </ContextMenuItem>
            {matchingOpeners.map((opener) => (
              <ContextMenuItem
                key={`${opener.pluginId}:${opener.id}`}
                onSelect={() =>
                  navigation.openFilePreview({
                    ...intent,
                    viewer: {
                      pluginId: opener.pluginId,
                      openerId: opener.id,
                    },
                  })
                }
              >
                {opener.title}
              </ContextMenuItem>
            ))}
          </ContextMenuSubContent>
        </ContextMenuSub>
      ) : null}
      {absolutePath !== null &&
      localTargets.canRevealInFileManager &&
      localTargets.fileManagerTarget !== null ? (
        <ContextMenuItem
          onSelect={() => {
            localTargets.revealFileInFileManager(intent.target.path);
          }}
        >
          {
            getRevealInFileManagerLabels(t, localTargets.fileManagerTarget.label)
              .label
          }
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem
        disabled={!localTargets.canOpenExternally}
        onSelect={() => navigation.openFileExternally(intent)}
      >
        {t("pluginsUi.fileLinkMenu.openExternally", "Open externally")}
      </ContextMenuItem>
      {absolutePath !== null && localTargets.fileOpenTargets.length > 0 ? (
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            {t("pluginsUi.fileLinkMenu.openIn", "Open in")}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className="min-w-52">
            {localTargets.fileOpenTargets.map((target) => (
              <ContextMenuItem
                key={target.id}
                onSelect={() => {
                  void localTargets.openPathInFileTarget({
                    columnNumber: location.columnNumber,
                    lineNumber: location.lineNumber,
                    path: absolutePath,
                    rememberTarget: false,
                    targetId: target.id,
                  });
                }}
              >
                {target.label}
              </ContextMenuItem>
            ))}
          </ContextMenuSubContent>
        </ContextMenuSub>
      ) : null}
      <ContextMenuSeparator />
      <ContextMenuItem
        onSelect={() => {
          void copyToClipboardWithToast(absolutePath ?? intent.target.path, {
            successMessage: t(
              "pluginsUi.fileLinkMenu.filePathCopied",
              "File path copied",
            ),
            errorMessage: t(
              "pluginsUi.fileLinkMenu.filePathCopyError",
              "Failed to copy file path",
            ),
          });
        }}
      >
        {t("pluginsUi.fileLinkMenu.copyFilePath", "Copy file path")}
      </ContextMenuItem>
      <ContextMenuItem
        onSelect={() => {
          void copyToClipboardWithToast(getFileBasename(intent.target.path), {
            successMessage: t(
              "pluginsUi.fileLinkMenu.fileNameCopied",
              "File name copied",
            ),
            errorMessage: t(
              "pluginsUi.fileLinkMenu.fileNameCopyError",
              "Failed to copy file name",
            ),
          });
        }}
      >
        {t("pluginsUi.fileLinkMenu.copyFileName", "Copy file name")}
      </ContextMenuItem>
    </>
  );
}
