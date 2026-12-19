// @vitest-environment jsdom

import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PluginFileOpenerSource } from "@get-bb/plugin-sdk";
import { useFileOpenerRevealTarget } from "./useFileOpenerRevealTarget";

const revealMock = vi.fn();
const useLiveFileOpenTargetsMock = vi.fn();
const useSidebarNavigationMock = vi.fn();
const useSystemConfigMock = vi.fn();
const useEnvironmentMock = vi.fn();

vi.mock("@/hooks/useLiveFileOpenTargets", () => ({
  useLiveFileOpenTargets: (root: unknown) => useLiveFileOpenTargetsMock(root),
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: (options: unknown) => useSidebarNavigationMock(options),
}));

vi.mock("@/hooks/queries/system-queries", () => ({
  useSystemConfig: (options: unknown) => useSystemConfigMock(options),
}));

vi.mock("@/hooks/queries/environment-queries", () => ({
  useEnvironment: (id: unknown, options: unknown) =>
    useEnvironmentMock(id, options),
}));

beforeEach(() => {
  revealMock.mockReset();
  useLiveFileOpenTargetsMock.mockImplementation((root: unknown) => ({
    canRevealInFileManager: root !== null,
    fileManagerTarget: root !== null ? { id: "finder", label: "Finder" } : null,
    revealFileInFileManager: revealMock,
  }));
  useSidebarNavigationMock.mockReturnValue({
    data: {
      personalProject: {
        id: "proj_personal",
        sources: [
          {
            id: "src_p",
            projectId: "proj_personal",
            type: "local_path",
            hostId: "host_primary",
            path: "/Users/me/personal",
            isDefault: true,
            createdAt: 0,
            updatedAt: 0,
          },
        ],
      },
      projects: [
        {
          id: "proj_1",
          sources: [
            {
              id: "src_1",
              projectId: "proj_1",
              type: "local_path",
              hostId: "host_proj",
              path: "/Users/me/repo",
              isDefault: true,
              createdAt: 0,
              updatedAt: 0,
            },
          ],
        },
      ],
    },
  });
  useSystemConfigMock.mockReturnValue({
    data: { primaryHostId: "host_primary" },
  });
  useEnvironmentMock.mockReturnValue({
    data: { id: "env_1", hostId: "host_env" },
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("useFileOpenerRevealTarget", () => {
  it("resolves workspace files with an environmentId", () => {
    const source: PluginFileOpenerSource = {
      kind: "workspace",
      environmentId: "env_1",
      projectId: null,
      threadId: "thr_1",
    };
    const { result } = renderHook(() =>
      useFileOpenerRevealTarget({ path: "notes/call.txt", source }),
    );

    expect(useLiveFileOpenTargetsMock).toHaveBeenCalledWith({
      kind: "workspace",
      environmentId: "env_1",
    });
    expect(result.current.canRevealInFileManager).toBe(true);
    expect(result.current.fileManagerLabel).toBe("Finder");
    result.current.revealInFileManager();
    expect(revealMock).toHaveBeenCalledExactlyOnceWith("notes/call.txt");
    result.current.revealInFileManager("notes/other.txt");
    expect(revealMock).toHaveBeenLastCalledWith("notes/other.txt");
  });

  it("resolves project-backed workspace files without an environmentId", () => {
    const source: PluginFileOpenerSource = {
      kind: "workspace",
      environmentId: null,
      projectId: "proj_1",
      threadId: null,
      experimental_hostId: "host_proj",
    };
    const { result } = renderHook(() =>
      useFileOpenerRevealTarget({ path: "docs/spec.txt", source }),
    );

    expect(useLiveFileOpenTargetsMock).toHaveBeenCalledWith({
      kind: "host",
      hostId: "host_proj",
    });
    expect(result.current.canRevealInFileManager).toBe(true);
    result.current.revealInFileManager();
    expect(revealMock).toHaveBeenCalledExactlyOnceWith(
      "/Users/me/repo/docs/spec.txt",
    );
  });

  it("resolves host files with explicit experimental_hostId and via environment lookup", () => {
    const explicitSource: PluginFileOpenerSource = {
      kind: "host",
      environmentId: null,
      projectId: null,
      threadId: null,
      experimental_hostId: "host_explicit",
    };
    const explicit = renderHook(() =>
      useFileOpenerRevealTarget({
        path: "/tmp/transcript.txt",
        source: explicitSource,
      }),
    );
    expect(useLiveFileOpenTargetsMock).toHaveBeenCalledWith({
      kind: "host",
      hostId: "host_explicit",
    });
    explicit.result.current.revealInFileManager();
    expect(revealMock).toHaveBeenCalledWith("/tmp/transcript.txt");

    const envSource: PluginFileOpenerSource = {
      kind: "host",
      environmentId: "env_1",
      projectId: null,
      threadId: "thr_1",
    };
    const viaEnv = renderHook(() =>
      useFileOpenerRevealTarget({
        path: "/var/log/app.txt",
        source: envSource,
      }),
    );
    expect(useLiveFileOpenTargetsMock).toHaveBeenLastCalledWith({
      kind: "host",
      hostId: "host_env",
    });
    viaEnv.result.current.revealInFileManager();
    expect(revealMock).toHaveBeenLastCalledWith("/var/log/app.txt");
  });

  it("resolves thread-storage files", () => {
    const source: PluginFileOpenerSource = {
      kind: "thread-storage",
      environmentId: null,
      projectId: null,
      threadId: "thr_42",
    };
    const { result } = renderHook(() =>
      useFileOpenerRevealTarget({ path: "artifacts/out.txt", source }),
    );

    expect(useLiveFileOpenTargetsMock).toHaveBeenCalledWith({
      kind: "thread-storage",
      threadId: "thr_42",
    });
    expect(result.current.canRevealInFileManager).toBe(true);
    result.current.revealInFileManager();
    expect(revealMock).toHaveBeenCalledExactlyOnceWith("artifacts/out.txt");
  });
});
