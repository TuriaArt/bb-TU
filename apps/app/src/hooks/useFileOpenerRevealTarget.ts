import { useCallback } from "react";
import {
  findLocalPathProjectSourceForHost,
  joinHostPath,
  PERSONAL_PROJECT_ID,
} from "@bb/domain";
import type { PluginFileOpenerSource } from "@get-bb/plugin-sdk";
import { useEnvironment } from "@/hooks/queries/environment-queries";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useSystemConfig } from "@/hooks/queries/system-queries";
import { useLiveFileOpenTargets } from "@/hooks/useLiveFileOpenTargets";
import type { LiveFileRoot } from "@/hooks/useResolvedLiveFileTarget";

export interface UseFileOpenerRevealTargetResult {
  canRevealInFileManager: boolean;
  fileManagerLabel: string | null;
  revealInFileManager: (overridePath?: string) => void;
}

export function useFileOpenerRevealTarget(
  file: { path: string; source: PluginFileOpenerSource } | null,
): UseFileOpenerRevealTargetResult {
  const source = file?.source ?? null;
  const needsProjectLookup =
    source !== null &&
    source.kind === "workspace" &&
    source.environmentId === null &&
    source.projectId !== null;
  const needsHostEnvLookup =
    source !== null &&
    source.kind === "host" &&
    !source.experimental_hostId &&
    source.environmentId !== null;
  const needsPrimaryHostLookup =
    needsProjectLookup ||
    (source !== null &&
      source.kind === "host" &&
      !source.experimental_hostId &&
      source.environmentId === null);

  const sidebarNav = useSidebarNavigation({ enabled: needsProjectLookup });
  const systemConfig = useSystemConfig({ enabled: needsPrimaryHostLookup });
  const hostEnvironment = useEnvironment(
    needsHostEnvLookup ? source.environmentId : null,
    {
      enabled: needsHostEnvLookup,
      staleTime: 5_000,
    },
  );

  const primaryHostId = systemConfig.data?.primaryHostId ?? null;

  let projectCheckout: { hostId: string; path: string } | null = null;
  if (needsProjectLookup && sidebarNav.data) {
    const projectId = source.projectId;
    const project =
      projectId === PERSONAL_PROJECT_ID
        ? sidebarNav.data.personalProject
        : sidebarNav.data.projects.find((entry) => entry.id === projectId);
    if (project) {
      const preferredHostId = source.experimental_hostId ?? primaryHostId;
      const matched =
        (preferredHostId
          ? findLocalPathProjectSourceForHost(project.sources, preferredHostId)
          : undefined) ??
        project.sources.find(
          (entry) => entry.type === "local_path" && entry.isDefault,
        ) ??
        project.sources.find((entry) => entry.type === "local_path");
      if (matched) {
        projectCheckout = { hostId: matched.hostId, path: matched.path };
      }
    }
  }

  let liveRoot: LiveFileRoot | null = null;
  let projectRootPath: string | null = null;
  if (source !== null) {
    if (source.kind === "workspace") {
      if (source.environmentId !== null) {
        liveRoot = { kind: "workspace", environmentId: source.environmentId };
      } else if (projectCheckout !== null) {
        liveRoot = { kind: "host", hostId: projectCheckout.hostId };
        projectRootPath = projectCheckout.path;
      }
    } else if (source.kind === "host") {
      const resolvedHostId =
        source.experimental_hostId ??
        (source.environmentId !== null
          ? (hostEnvironment.data?.hostId ?? null)
          : primaryHostId);
      if (resolvedHostId) {
        liveRoot = { kind: "host", hostId: resolvedHostId };
      }
    } else if (source.kind === "thread-storage" && source.threadId !== null) {
      liveRoot = { kind: "thread-storage", threadId: source.threadId };
    }
  }

  const liveTargets = useLiveFileOpenTargets(liveRoot);
  const {
    canRevealInFileManager: rootCanReveal,
    fileManagerTarget,
    revealFileInFileManager,
  } = liveTargets;

  const canRevealInFileManager =
    file !== null &&
    rootCanReveal &&
    (projectRootPath === null ||
      joinHostPath({ rootPath: projectRootPath, relativePath: file.path }) !==
        null);

  const filePath = file?.path ?? null;
  const revealInFileManager = useCallback(
    (overridePath?: string) => {
      const candidatePath = overridePath ?? filePath;
      if (candidatePath === null) return;
      if (projectRootPath !== null) {
        const joined = joinHostPath({
          rootPath: projectRootPath,
          relativePath: candidatePath,
        });
        if (joined === null) return;
        revealFileInFileManager(joined);
        return;
      }
      revealFileInFileManager(candidatePath);
    },
    [filePath, projectRootPath, revealFileInFileManager],
  );

  return {
    canRevealInFileManager,
    fileManagerLabel: fileManagerTarget?.label ?? null,
    revealInFileManager,
  };
}
