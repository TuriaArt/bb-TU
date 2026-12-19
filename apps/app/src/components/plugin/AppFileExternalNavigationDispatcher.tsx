import { useEffect, useRef } from "react";
import { useTranslation } from "@bb/i18n/react";
import type { ExperimentalFileOpenOptions } from "@get-bb/plugin-sdk";
import { appToast } from "@/components/ui/app-toast";
import { useLiveFileOpenTargets } from "@/hooks/useLiveFileOpenTargets";
import { resolveLiveFilePath } from "@/hooks/useResolvedLiveFileTarget";
import { getExperimentalFileLocationStart } from "@/lib/live-file-navigation";

export function AppFileExternalNavigationDispatcher({
  intent,
  mode,
  onSettled,
}: {
  intent: ExperimentalFileOpenOptions;
  mode: "open" | "reveal";
  onSettled: () => void;
}) {
  const { t } = useTranslation();
  const didSettleRef = useRef(false);
  const {
    canRevealInFileManager,
    isLoading: areLocalTargetsLoading,
    openPathInPreferredFileTarget,
    revealFileInFileManager,
    root,
  } = useLiveFileOpenTargets(intent.target);

  useEffect(() => {
    if (
      didSettleRef.current ||
      root.status === "loading" ||
      areLocalTargetsLoading
    ) {
      return;
    }
    didSettleRef.current = true;
    onSettled();
    if (root.status === "unavailable") {
      appToast.error(
        mode === "reveal"
          ? t(
              "pluginsUi.fileExternalNav.revealErrorTitle",
              "Failed to reveal file in file manager",
            )
          : t(
              "pluginsUi.fileExternalNav.openErrorTitle",
              "Failed to open file externally",
            ),
        {
          description: t(
            "pluginsUi.fileExternalNav.openErrorDescription",
            "The file target is not available on its declared host.",
          ),
        },
      );
      return;
    }
    if (mode === "reveal") {
      if (!canRevealInFileManager) {
        appToast.error(
          t(
            "pluginsUi.fileExternalNav.revealErrorTitle",
            "Failed to reveal file in file manager",
          ),
          {
            description: t(
              "pluginsUi.fileExternalNav.revealErrorDescription",
              "No local file manager is available for this host.",
            ),
          },
        );
        return;
      }
      revealFileInFileManager(intent.target.path);
      return;
    }
    const location = getExperimentalFileLocationStart(intent.location);
    void openPathInPreferredFileTarget({
      columnNumber: location.columnNumber,
      lineNumber: location.lineNumber,
      path: resolveLiveFilePath(root, intent.target.path),
    });
  }, [
    areLocalTargetsLoading,
    canRevealInFileManager,
    intent.location,
    intent.target.path,
    mode,
    onSettled,
    openPathInPreferredFileTarget,
    revealFileInFileManager,
    root,
    t,
  ]);

  return null;
}
