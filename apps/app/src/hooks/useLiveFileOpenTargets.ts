import { useCallback, useMemo } from "react";
import { useHostDaemon } from "@/hooks/useHostDaemon";
import { useLocalOpenTargets } from "@/hooks/useLocalOpenTargets";
import {
  getLiveFileOpenContext,
  resolveLiveFilePath,
  useResolvedLiveFileRoot,
  type LiveFileRoot,
} from "@/hooks/useResolvedLiveFileTarget";

export function useLiveFileOpenTargets(root: LiveFileRoot | null) {
  const resolved = useResolvedLiveFileRoot(root);
  const { isLocalDaemonHost } = useHostDaemon();
  const localTargets = useLocalOpenTargets({
    enabled: resolved.status === "available",
    ...(resolved.status === "available"
      ? {
          openContext: getLiveFileOpenContext({
            hostId: resolved.hostId,
            isLocalDaemonHost,
            serverOrigin: window.location.origin,
          }),
        }
      : {}),
  });
  const fileManagerTarget = useMemo(
    () =>
      localTargets.fileOpenTargets?.find(
        (target) => target.kind === "file-manager",
      ) ?? null,
    [localTargets.fileOpenTargets],
  );
  const canRevealInFileManager =
    resolved.status === "available" && fileManagerTarget !== null;
  const openPathInFileTarget = localTargets.openPathInFileTarget;
  const revealFileInFileManager = useCallback(
    (path: string) => {
      if (resolved.status !== "available" || fileManagerTarget === null) {
        return;
      }
      void openPathInFileTarget({
        path: resolveLiveFilePath(resolved, path),
        lineNumber: null,
        rememberTarget: false,
        targetId: fileManagerTarget.id,
      });
    },
    [fileManagerTarget, openPathInFileTarget, resolved],
  );
  return {
    ...localTargets,
    root: resolved,
    canOpenExternally:
      resolved.status === "available" &&
      localTargets.canOpenPreferredFileTarget,
    fileManagerTarget,
    canRevealInFileManager,
    revealFileInFileManager,
  };
}
