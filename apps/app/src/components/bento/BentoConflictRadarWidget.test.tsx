// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BentoConflictRadarWidget } from "./BentoConflictRadarWidget";

const callPluginRpcMock = vi.fn();
const useSidebarNavigationMock = vi.fn();

vi.mock("@/lib/plugin-sdk-hooks", () => ({
  callPluginRpc: (...args: unknown[]) => callPluginRpcMock(...args),
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: () => useSidebarNavigationMock(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  callPluginRpcMock.mockReset();
  useSidebarNavigationMock.mockReset();
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{location.pathname}</div>;
}

function renderWidget(projectId = "proj_1") {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/projects/${projectId}`]}>
        <BentoConflictRadarWidget projectId={projectId} />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BentoConflictRadarWidget", () => {
  it("reports unavailable Git instead of a clean result", async () => {
    useSidebarNavigationMock.mockReturnValue({
      data: {
        projects: [
          {
            id: "proj_1",
            threads: ["a", "b"].map((id) => ({
              id,
              environmentId: id,
              status: "idle",
              updatedAt: 1,
            })),
          },
        ],
      },
    });
    callPluginRpcMock.mockRejectedValue(new Error("offline"));
    renderWidget();
    await screen.findByText("Не удалось проверить Git");
    expect(screen.queryByText(/Пересечений файлов/)).toBeNull();
  });
  it("renders calm empty state when there are no conflicts and allows manual refresh", async () => {
    useSidebarNavigationMock.mockReturnValue({
      data: {
        personalProject: undefined,
        projects: [
          {
            id: "proj_1",
            threads: [
              {
                id: "thr_1",
                projectId: "proj_1",
                title: "Feature A",
                titleFallback: null,
                status: "idle",
                environmentId: "env-a",
                updatedAt: 200,
                archivedAt: null,
              },
              {
                id: "thr_2",
                projectId: "proj_1",
                title: "Feature B",
                titleFallback: null,
                status: "idle",
                environmentId: "env-b",
                updatedAt: 100,
                archivedAt: null,
              },
            ],
          },
        ],
      },
    });

    callPluginRpcMock.mockResolvedValue({
      "env-a": {
        outcome: "available",
        workspace: {
          workingTree: { files: [{ path: "src/a.ts" }] },
          mergeBase: null,
        },
      },
      "env-b": {
        outcome: "available",
        workspace: {
          workingTree: { files: [{ path: "src/b.ts" }] },
          mergeBase: null,
        },
      },
    });

    renderWidget();

    expect(
      await screen.findByText(
        "Пересечений файлов между сессиями не обнаружено",
      ),
    ).toBeTruthy();

    await waitFor(() => {
      expect(callPluginRpcMock).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Обновить радар конфликтов" }),
    );

    await waitFor(() => {
      expect(callPluginRpcMock).toHaveBeenCalledTimes(2);
    });
  });

  it("renders shared-environment and file-overlap risks and navigates to thread on click", async () => {
    useSidebarNavigationMock.mockReturnValue({
      data: {
        personalProject: undefined,
        projects: [
          {
            id: "proj_1",
            threads: [
              {
                id: "thr_active_1",
                projectId: "proj_1",
                title: "Auth Refactor",
                titleFallback: null,
                status: "active",
                environmentId: "env-shared",
                updatedAt: 300,
                archivedAt: null,
              },
              {
                id: "thr_active_2",
                projectId: "proj_1",
                title: "API Routes",
                titleFallback: null,
                status: "starting",
                environmentId: "env-shared",
                updatedAt: 250,
                archivedAt: null,
              },
              {
                id: "thr_other",
                projectId: "proj_1",
                title: "UI Polish",
                titleFallback: null,
                status: "idle",
                environmentId: "env-worktree",
                updatedAt: 200,
                archivedAt: null,
              },
            ],
          },
        ],
      },
    });

    callPluginRpcMock.mockResolvedValue({
      "env-shared": {
        outcome: "available",
        workspace: {
          workingTree: { files: [{ path: "src/shared/auth.ts" }] },
          mergeBase: null,
        },
      },
      "env-worktree": {
        outcome: "available",
        workspace: {
          workingTree: { files: [] },
          mergeBase: { files: [{ path: "./src/shared/auth.ts" }] },
        },
      },
    });

    renderWidget();

    expect(await screen.findByTestId("bento-conflict-shared-env")).toBeTruthy();
    expect(screen.getByText("Общая рабочая директория")).toBeTruthy();
    expect(await screen.findByText("src/shared/auth.ts")).toBeTruthy();

    const uiPolishButtons = screen.getAllByRole("button", {
      name: "UI Polish",
    });
    fireEvent.click(uiPolishButtons[0]!);

    expect(screen.getByTestId("location-probe").textContent).toBe(
      "/projects/proj_1/threads/thr_other",
    );
  });
});
