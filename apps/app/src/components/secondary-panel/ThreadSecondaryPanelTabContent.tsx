import { useMemo, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useEnvironment } from "@/hooks/queries/environment-queries";
import { useEnvironmentFilePreview } from "@/hooks/queries/file-preview-queries";
import {
  useProjectAttachmentPreview,
  useProjectFilePreview,
} from "@/hooks/queries/file-preview-queries";
import { useThreadStorageLocation } from "@/hooks/queries/thread-panel-queries";
import {
  useThreadHostFilePreview,
  useThreadStorageFilePreview,
} from "@/hooks/queries/file-preview-queries";
import { useHostFilePreview } from "@/hooks/queries/host-file-preview-query";
import { selectHosts, useHosts } from "@/hooks/queries/host-queries";
import { useSystemConfig } from "@/hooks/queries/system-queries";
import { TerminalHostSelector } from "./TerminalHostSelector";
import {
  buildEnvironmentFileContentUrl,
  buildProjectFileContentUrl,
  buildThreadHostFileContentUrl,
  buildThreadStorageRawContentUrl,
} from "@/lib/file-content-urls";
import {
  getEnvironmentFilePreviewSourceRef,
  type EnvironmentFilePreviewSource,
  type FilePreview,
  type FilePreviewLineRange,
} from "@bb/client-core";
import {
  canonicalProjectAttachmentPath,
  joinHostPath,
} from "@bb/domain";
import { SecondaryPanelFilePreview } from "./ThreadStorageFilePreview";
import { buildMarkdownFileRouting } from "@/components/ui/markdown-file-routing";
import { useAppNavigationHost } from "@/lib/app-navigation-host";
import { useLiveFileOpenTargets } from "@/hooks/useLiveFileOpenTargets";
import type { LiveFileRoot } from "@/hooks/useResolvedLiveFileTarget";
import {
  useLocalFileLinkOpener,
  useThreadFileLinkOpener,
} from "@/hooks/useLocalFileLinkOpener";
import {
  getAbsoluteDirname,
  isAbsoluteFilePathWithinRoot,
  resolveAbsoluteFilePath,
} from "@bb/shared-ui/lib/absolute-file-path";
import { buildHostFileContentUrl } from "@/lib/file-content-urls";

interface WorkspaceFilePreviewTabContentProps {
  activePath: string;
  isPanelOpen: boolean;
  copyPath?: string | null;
  environmentId?: string | null;
  lineRange: FilePreviewLineRange | null;
  onSelectionAddToChat?: (text: string) => void;
  onOpenInEditor?: (path: string) => void;
  onRevealInFileManager?: (path: string) => void;
  fileManagerLabel?: string | null;
  source: EnvironmentFilePreviewSource | null;
  threadId?: string | null;
}

interface ProjectFilePreviewTabContentProps {
  activePath: string;
  isPanelOpen: boolean;
  copyPath?: string | null;
  environmentId: string | null;
  hostId: string | null;
  lineRange: FilePreviewLineRange | null;
  onSelectionAddToChat?: (text: string) => void;
  onOpenInEditor?: (path: string) => void;
  onRevealInFileManager?: (path: string) => void;
  fileManagerLabel?: string | null;
  projectId: string;
  rootPath?: string | null;
  threadId?: string | null;
}

interface HostFilePreviewTabContentProps {
  activePath: string;
  isPanelOpen: boolean;
  copyPath: string;
  environmentId?: string | null;
  lineRange: FilePreviewLineRange | null;
  onSelectionAddToChat?: (text: string) => void;
  onOpenInEditor?: (path: string) => void;
  onRevealInFileManager?: (path: string) => void;
  fileManagerLabel?: string | null;
  threadId: string;
}

interface HostScopedFilePreviewTabContentProps {
  activePath: string;
  hostId: string;
  isPanelOpen: boolean;
  lineRange: FilePreviewLineRange | null;
  onOpenInEditor?: (path: string) => void;
  onRevealInFileManager?: (path: string) => void;
  fileManagerLabel?: string | null;
  onSwitchHost?: (hostId: string) => void;
}

interface AttachmentFilePreviewTabContentProps {
  isPanelOpen: boolean;
  name: string;
  onSelectionAddToChat?: (text: string) => void;
  path: string;
  projectId: string;
}

interface ThreadStorageFilePreviewTabContentProps {
  activePath: string;
  isPanelOpen: boolean;
  copyPath?: string | null;
  lineRange: FilePreviewLineRange | null;
  onSelectionAddToChat?: (text: string) => void;
  onOpenInEditor?: (path: string) => void;
  onRevealInFileManager?: (path: string) => void;
  fileManagerLabel?: string | null;
  threadId: string;
}

function resolveAttachmentAbsolutePath(
  dataDir: string | undefined,
  projectId: string,
  path: string,
): string | null {
  if (!dataDir) return null;
  let canonical: string;
  try {
    canonical = canonicalProjectAttachmentPath(path);
  } catch {
    return null;
  }
  return joinHostPath({
    rootPath: dataDir,
    relativePath: `attachments/${projectId}/${canonical}`,
  });
}

function useRevealFallback(
  isPanelOpen: boolean,
  fallbackRoot: LiveFileRoot | null,
  onRevealInFileManager?: (path: string) => void,
  fileManagerLabel?: string | null,
  revealPathOverride?: string | null,
): {
  onRevealInFileManager: ((path: string) => void) | undefined;
  fileManagerLabel: string | null;
} {
  const fallbackTargets = useLiveFileOpenTargets(
    isPanelOpen && onRevealInFileManager === undefined ? fallbackRoot : null,
  );
  if (onRevealInFileManager !== undefined) {
    return {
      onRevealInFileManager,
      fileManagerLabel: fileManagerLabel ?? null,
    };
  }
  return {
    onRevealInFileManager: fallbackTargets.canRevealInFileManager
      ? (path: string) =>
          fallbackTargets.revealFileInFileManager(revealPathOverride ?? path)
      : undefined,
    fileManagerLabel: fallbackTargets.fileManagerTarget?.label ?? null,
  };
}

function filePreviewQueryProps(query: UseQueryResult<FilePreview>) {
  return {
    contentUpdatedAt: query.dataUpdatedAt,
    error: query.error,
    filePreview: query.data,
    isLoading: query.isLoading,
    isRefreshing: query.isRefetching,
    onRefresh: () => void query.refetch(),
  };
}

export function WorkspaceFilePreviewTabContent({
  activePath,
  copyPath = null,
  environmentId,
  isPanelOpen,
  lineRange,
  onSelectionAddToChat,
  onOpenInEditor,
  onRevealInFileManager,
  fileManagerLabel,
  source,
  threadId,
}: WorkspaceFilePreviewTabContentProps) {
  const navigation = useAppNavigationHost();
  const environmentQuery = useEnvironment(environmentId ?? null, {
    staleTime: 5_000,
  });
  const workspaceFilePreviewQuery = useEnvironmentFilePreview(
    environmentId,
    activePath,
    source,
    { enabled: isPanelOpen },
  );
  const environmentHostId = environmentQuery.data?.hostId ?? null;
  const environmentRootPath = environmentQuery.data?.path ?? null;
  const revealFallback = useRevealFallback(
    isPanelOpen,
    environmentId ? { kind: "workspace", environmentId } : null,
    onRevealInFileManager,
    fileManagerLabel,
  );
  const { openLink } = useThreadFileLinkOpener({
    environment: environmentQuery.data,
    openFilePreview: navigation.openFilePreview,
    threadId: threadId ?? undefined,
  });
  const markdownLinkRouting = useMemo(() => {
    if (source === null || !environmentId) return undefined;
    return buildMarkdownFileRouting({
      hostId: environmentHostId,
      path: activePath,
      rootPath: environmentRootPath,
      threadId: threadId ?? null,
      resolveRelativeSrc: (path) =>
        buildEnvironmentFileContentUrl(environmentId, source, path),
      openLink,
    });
  }, [
    activePath,
    environmentHostId,
    environmentId,
    environmentRootPath,
    openLink,
    source,
    threadId,
  ]);

  return (
    <SecondaryPanelFilePreview
      {...filePreviewQueryProps(workspaceFilePreviewQuery)}
      activePath={activePath}
      copyPath={copyPath}
      htmlPreviewUrl={
        environmentId && source?.kind === "working-tree"
          ? buildEnvironmentFileContentUrl(environmentId, source, activePath)
          : null
      }
      lineRange={lineRange}
      markdownLinkRouting={markdownLinkRouting}
      onSelectionAddToChat={onSelectionAddToChat}
      onOpenInEditor={onOpenInEditor}
      onRevealInFileManager={revealFallback.onRevealInFileManager}
      fileManagerLabel={revealFallback.fileManagerLabel}
      statusLabel={
        source === null ? null : getEnvironmentFilePreviewSourceRef(source)
      }
    />
  );
}

export function ProjectFilePreviewTabContent({
  activePath,
  copyPath = null,
  environmentId,
  hostId,
  isPanelOpen,
  lineRange,
  onSelectionAddToChat,
  onOpenInEditor,
  onRevealInFileManager,
  fileManagerLabel,
  projectId,
  rootPath = null,
  threadId = null,
}: ProjectFilePreviewTabContentProps) {
  const projectFilePreviewQuery = useProjectFilePreview(
    projectId,
    activePath,
    { environmentId, hostId },
    { enabled: isPanelOpen },
  );
  const resolvedProjectAbsolutePath =
    copyPath ?? resolveAbsoluteFilePath({ path: activePath, rootPath });
  const projectRevealFallbackRoot: LiveFileRoot | null = environmentId
    ? { kind: "workspace", environmentId }
    : hostId && resolvedProjectAbsolutePath !== null
      ? { kind: "host", hostId }
      : null;
  const revealFallback = useRevealFallback(
    isPanelOpen,
    projectRevealFallbackRoot,
    onRevealInFileManager,
    fileManagerLabel,
    environmentId ? null : resolvedProjectAbsolutePath,
  );
  const markdownLinkRouting = useMemo(
    () =>
      buildMarkdownFileRouting({
        hostId,
        path: activePath,
        rootPath,
        threadId,
        resolveRelativeSrc: (path) =>
          buildProjectFileContentUrl(projectId, path, {
            environmentId,
            hostId,
          }),
      }),
    [activePath, environmentId, hostId, projectId, rootPath, threadId],
  );

  return (
    <SecondaryPanelFilePreview
      {...filePreviewQueryProps(projectFilePreviewQuery)}
      activePath={activePath}
      copyPath={copyPath}
      htmlPreviewUrl={buildProjectFileContentUrl(projectId, activePath, {
        environmentId,
        hostId,
      })}
      lineRange={lineRange}
      markdownLinkRouting={markdownLinkRouting}
      onSelectionAddToChat={onSelectionAddToChat}
      onOpenInEditor={onOpenInEditor}
      onRevealInFileManager={revealFallback.onRevealInFileManager}
      fileManagerLabel={revealFallback.fileManagerLabel}
      statusLabel={null}
    />
  );
}

export function HostFilePreviewTabContent({
  activePath,
  copyPath,
  environmentId,
  isPanelOpen,
  lineRange,
  onSelectionAddToChat,
  onOpenInEditor,
  onRevealInFileManager,
  fileManagerLabel,
  threadId,
}: HostFilePreviewTabContentProps) {
  const navigation = useAppNavigationHost();
  const environment = useEnvironment(environmentId ?? null, {
    staleTime: 5_000,
  }).data;
  const { openLink } = useThreadFileLinkOpener({
    environment,
    openFilePreview: navigation.openFilePreview,
    threadId,
  });
  const hostFilePreviewQuery = useThreadHostFilePreview(
    threadId,
    environmentId,
    activePath,
    { enabled: isPanelOpen },
  );
  const environmentHostId = environment?.hostId ?? null;
  const workspaceRootPath = environment?.path ?? null;
  const revealFallback = useRevealFallback(
    isPanelOpen,
    environmentHostId ? { kind: "host", hostId: environmentHostId } : null,
    onRevealInFileManager,
    fileManagerLabel,
  );
  const markdownLinkRouting = useMemo(() => {
    return buildMarkdownFileRouting({
      hostId: environmentHostId,
      path: activePath,
      rootPath:
        workspaceRootPath !== null &&
        isAbsoluteFilePathWithinRoot({
          candidatePath: activePath,
          rootPath: workspaceRootPath,
        })
          ? workspaceRootPath
          : getAbsoluteDirname({ path: activePath }),
      threadId,
      resolveRelativeSrc: (_relativePath, path) =>
        buildThreadHostFileContentUrl(threadId, path),
      openLink,
    });
  }, [activePath, environmentHostId, openLink, threadId, workspaceRootPath]);

  return (
    <SecondaryPanelFilePreview
      {...filePreviewQueryProps(hostFilePreviewQuery)}
      activePath={activePath}
      copyPath={copyPath}
      htmlPreviewUrl={buildThreadHostFileContentUrl(threadId, activePath)}
      lineRange={lineRange}
      markdownLinkRouting={markdownLinkRouting}
      onSelectionAddToChat={onSelectionAddToChat}
      onOpenInEditor={onOpenInEditor}
      onRevealInFileManager={revealFallback.onRevealInFileManager}
      fileManagerLabel={revealFallback.fileManagerLabel}
      statusLabel={null}
    />
  );
}

function SwitchableHostScopedFilePreview({
  onSwitchHost,
  ...props
}: HostScopedFilePreviewTabContentProps & {
  onSwitchHost: (hostId: string) => void;
}) {
  const hostsQuery = useHosts();
  const hosts = selectHosts(hostsQuery.data, "persistent");
  const hostName =
    hosts.find((host) => host.id === props.hostId)?.name ?? "this machine";
  return (
    <HostScopedFilePreview
      {...props}
      headerAccessory={
        <TerminalHostSelector
          hosts={hosts}
          isLoading={hostsQuery.isLoading}
          onChange={(nextHostId) => {
            if (nextHostId !== props.hostId) onSwitchHost(nextHostId);
          }}
          selectedHostId={props.hostId}
        />
      }
      notFoundMessage={`Not found on ${hostName}. Pick another machine above.`}
    />
  );
}

export function HostScopedFilePreviewTabContent({
  onSwitchHost,
  ...props
}: HostScopedFilePreviewTabContentProps) {
  return onSwitchHost === undefined ? (
    <HostScopedFilePreview {...props} />
  ) : (
    <SwitchableHostScopedFilePreview {...props} onSwitchHost={onSwitchHost} />
  );
}

function HostScopedFilePreview({
  activePath,
  headerAccessory = null,
  hostId,
  isPanelOpen,
  lineRange,
  notFoundMessage,
  onOpenInEditor,
  onRevealInFileManager,
  fileManagerLabel,
}: Omit<HostScopedFilePreviewTabContentProps, "onSwitchHost"> & {
  headerAccessory?: ReactNode;
  notFoundMessage?: string;
}) {
  const hostFilePreviewQuery = useHostFilePreview(hostId, activePath, {
    enabled: isPanelOpen,
  });
  const navigation = useAppNavigationHost();
  const fallbackTargets = useLiveFileOpenTargets(
    isPanelOpen &&
      (onRevealInFileManager === undefined || onOpenInEditor === undefined)
      ? { kind: "host", hostId }
      : null,
  );
  const effectiveOnRevealInFileManager =
    onRevealInFileManager ??
    (fallbackTargets.canRevealInFileManager
      ? fallbackTargets.revealFileInFileManager
      : undefined);
  const effectiveFileManagerLabel =
    onRevealInFileManager !== undefined
      ? (fileManagerLabel ?? null)
      : (fallbackTargets.fileManagerTarget?.label ?? null);
  const effectiveOnOpenInEditor =
    onOpenInEditor ??
    (fallbackTargets.canOpenExternally
      ? (path: string) => {
          navigation.openFileExternally({
            target: { kind: "host", hostId, path },
            location: null,
          });
        }
      : undefined);
  const { openLink } = useLocalFileLinkOpener({
    canOpenInEditor: true,
    hostId,
    openFilePreview: navigation.openFilePreview,
    threadStorage: null,
    workspace: null,
  });
  const markdownLinkRouting = useMemo(
    () =>
      buildMarkdownFileRouting({
        hostId,
        path: activePath,
        rootPath: getAbsoluteDirname({ path: activePath }),
        threadId: null,
        resolveRelativeSrc: (_relativePath, path) =>
          buildHostFileContentUrl(hostId, path),
        openLink,
      }),
    [activePath, hostId, openLink],
  );
  return (
    <SecondaryPanelFilePreview
      {...filePreviewQueryProps(hostFilePreviewQuery)}
      activePath={activePath}
      copyPath={activePath}
      headerAccessory={headerAccessory}
      htmlPreviewUrl={hostFilePreviewQuery.data?.url ?? null}
      lineRange={lineRange}
      markdownLinkRouting={markdownLinkRouting}
      {...(notFoundMessage === undefined ? {} : { notFoundMessage })}
      onOpenInEditor={effectiveOnOpenInEditor}
      onRevealInFileManager={effectiveOnRevealInFileManager}
      fileManagerLabel={effectiveFileManagerLabel}
      statusLabel={null}
    />
  );
}

export function ThreadStorageFilePreviewTabContent({
  activePath,
  copyPath = null,
  isPanelOpen,
  lineRange,
  onSelectionAddToChat,
  onOpenInEditor,
  onRevealInFileManager,
  fileManagerLabel,
  threadId,
}: ThreadStorageFilePreviewTabContentProps) {
  const navigation = useAppNavigationHost();
  const storageLocation = useThreadStorageLocation(threadId).data;
  const storageHostId = storageLocation?.hostId ?? null;
  const storageRootPath = storageLocation?.storageRootPath ?? null;
  const revealFallback = useRevealFallback(
    isPanelOpen,
    { kind: "thread-storage", threadId },
    onRevealInFileManager,
    fileManagerLabel,
  );
  const { openLink } = useLocalFileLinkOpener({
    canOpenInEditor: true,
    hostId: storageHostId,
    openFilePreview: navigation.openFilePreview,
    threadStorage:
      storageRootPath === null ? null : { rootPath: storageRootPath, threadId },
    workspace: null,
  });
  const threadStorageFilePreviewQuery = useThreadStorageFilePreview(
    threadId,
    activePath,
    { enabled: isPanelOpen },
  );
  const markdownLinkRouting = useMemo(
    () =>
      buildMarkdownFileRouting({
        hostId: storageHostId,
        path: activePath,
        rootPath: storageRootPath,
        threadId,
        resolveRelativeSrc: (path) =>
          buildThreadStorageRawContentUrl(threadId, path),
        openLink,
      }),
    [activePath, openLink, storageHostId, storageRootPath, threadId],
  );

  return (
    <SecondaryPanelFilePreview
      {...filePreviewQueryProps(threadStorageFilePreviewQuery)}
      activePath={activePath}
      copyPath={copyPath}
      htmlPreviewUrl={buildThreadStorageRawContentUrl(threadId, activePath)}
      lineRange={lineRange}
      markdownLinkRouting={markdownLinkRouting}
      onSelectionAddToChat={onSelectionAddToChat}
      onOpenInEditor={onOpenInEditor}
      onRevealInFileManager={revealFallback.onRevealInFileManager}
      fileManagerLabel={revealFallback.fileManagerLabel}
      statusLabel={null}
    />
  );
}

export function AttachmentFilePreviewTabContent({
  isPanelOpen,
  name,
  onSelectionAddToChat,
  path,
  projectId,
}: AttachmentFilePreviewTabContentProps) {
  const attachmentPreviewQuery = useProjectAttachmentPreview(
    projectId,
    path,
    name,
    { enabled: isPanelOpen },
  );
  const systemConfig = useSystemConfig({ enabled: isPanelOpen }).data;
  const primaryHostId = systemConfig?.primaryHostId ?? null;
  const attachmentAbsolutePath = resolveAttachmentAbsolutePath(
    systemConfig?.dataDir,
    projectId,
    path,
  );
  const attachmentTargets = useLiveFileOpenTargets(
    primaryHostId !== null && attachmentAbsolutePath !== null
      ? { kind: "host", hostId: primaryHostId }
      : null,
  );
  const onRevealInFileManager =
    attachmentAbsolutePath !== null && attachmentTargets.canRevealInFileManager
      ? () => attachmentTargets.revealFileInFileManager(attachmentAbsolutePath)
      : undefined;

  return (
    <SecondaryPanelFilePreview
      {...filePreviewQueryProps(attachmentPreviewQuery)}
      activePath={name}
      copyPath={attachmentAbsolutePath}
      lineRange={null}
      onRevealInFileManager={onRevealInFileManager}
      fileManagerLabel={attachmentTargets.fileManagerTarget?.label ?? null}
      onSelectionAddToChat={onSelectionAddToChat}
      statusLabel={null}
    />
  );
}
