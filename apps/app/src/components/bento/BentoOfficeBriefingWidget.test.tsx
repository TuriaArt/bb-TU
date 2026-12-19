// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createStore, Provider as JotaiProvider } from "jotai";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bentoOfficeBriefingAtom } from "@/lib/bento/office-briefing";
import { BentoOfficeBriefingWidget } from "./BentoOfficeBriefingWidget";

const callPluginRpcMock = vi.fn();
const useSidebarNavigationMock = vi.fn();
const useProviderDirectoryMock = vi.fn();
const useHostsMock = vi.fn();
const useSystemConfigMock = vi.fn();
const spawnThreadMock = vi.fn();
const providerModelsMock = vi.fn();

vi.mock("@/lib/plugin-sdk-hooks", () => ({
  callPluginRpc: (...args: unknown[]) => callPluginRpcMock(...args),
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: () => useSidebarNavigationMock(),
}));

vi.mock("@/hooks/queries/host-queries", () => ({
  useHosts: () => useHostsMock(),
  selectHosts: (hosts: unknown[] | undefined) => hosts ?? [],
  selectPrimaryHost: (
    hosts: Array<{ id: string }>,
    primaryHostId: string | null,
  ) => hosts.find((host) => host.id === primaryHostId) ?? hosts[0] ?? null,
}));

vi.mock("@/hooks/queries/system-queries", () => ({
  useProviderDirectory: () => useProviderDirectoryMock(),
  useSystemConfig: () => useSystemConfigMock(),
}));

vi.mock("@/lib/sdk", () => ({
  sdk: {
    projects: {
      newThreadExecution: async () => ({ model: "gemini-4-neon" }),
    },
    providers: {
      models: (...args: unknown[]) => providerModelsMock(...args),
      list: async () => [],
    },
    threads: {
      spawn: (...args: unknown[]) => spawnThreadMock(...args),
    },
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  callPluginRpcMock.mockReset();
  useSidebarNavigationMock.mockReset();
  useProviderDirectoryMock.mockReset();
  useHostsMock.mockReset();
  useSystemConfigMock.mockReset();
  spawnThreadMock.mockReset();
  providerModelsMock.mockReset();
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{location.pathname}</div>;
}

function renderWidget() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  const store = createStore();
  store.set(bentoOfficeBriefingAtom, null);

  return {
    store,
    ...render(
      <JotaiProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={["/"]}>
            <BentoOfficeBriefingWidget />
            <LocationProbe />
          </MemoryRouter>
        </QueryClientProvider>
      </JotaiProvider>,
    ),
  };
}

describe("BentoOfficeBriefingWidget", () => {
  it("renders KPI chips, attention items, and handles disabled plugins gracefully", async () => {
    useHostsMock.mockReturnValue({ data: [{ id: "host_local" }] });
    useSystemConfigMock.mockReturnValue({
      data: { primaryHostId: "host_local" },
    });
    useSidebarNavigationMock.mockReturnValue({
      data: {
        projects: [
          {
            id: "proj_1",
            name: "Alpha",
            threads: [
              {
                id: "thr_1",
                projectId: "proj_1",
                title: "Fix release build",
                titleFallback: null,
                status: "idle",
                hasPendingInteraction: true,
                lastReadAt: null,
                latestAttentionAt: Date.now() - 60_000,
                environmentId: "env_1",
                createdAt: 1_000,
                updatedAt: 2_000,
                archivedAt: null,
              },
            ],
          },
        ],
        personalProject: {
          id: "__personal__",
          name: "Личное",
          threads: [],
        },
      },
    });
    useProviderDirectoryMock.mockReturnValue({
      data: [
        {
          id: "bb-harness",
          pluginId: "bb-harness",
          displayName: "bb harness",
          placement: "server",
        },
      ],
    });
    callPluginRpcMock.mockImplementation(
      async (_fetch: unknown, pluginId: string, method: string) => {
        if (pluginId === "tasks" && method === "listAllTasks") {
          return {
            tasks: [
              {
                id: "task_1",
                key: "BB-42",
                title: "Confirm API key",
                status: "needs_me",
              },
            ],
          };
        }
        if (pluginId === "bb--mcp-gateway" && method === "connections.list") {
          return {
            connections: [{ id: "conn_1", name: "GitHub", enabled: true }],
            projects: [],
          };
        }
        throw new Error("Plugin disabled");
      },
    );

    renderWidget();

    expect(await screen.findByText("Ждут решения:")).toBeTruthy();
    expect(await screen.findByText("Задачи мне:")).toBeTruthy();
    expect(await screen.findByText("MCP:")).toBeTruthy();
    expect(screen.getByText("Fix release build")).toBeTruthy();
    expect(screen.getByText("BB-42: Confirm API key")).toBeTruthy();
  });

  it("launches briefing run via acp-antigravity without bb-harness auth when clicking 'Собрать сводку'", async () => {
    useHostsMock.mockReturnValue({ data: [{ id: "host_local" }] });
    useSystemConfigMock.mockReturnValue({
      data: { primaryHostId: "host_local" },
    });
    useSidebarNavigationMock.mockReturnValue({
      data: {
        projects: [],
        personalProject: { id: "__personal__", name: "Личное", threads: [] },
      },
    });
    useProviderDirectoryMock.mockReturnValue({
      data: [
        {
          id: "bb-harness",
          pluginId: "bb-harness",
          displayName: "bb harness",
          placement: "server",
          capabilities: { permissionModes: ["auto"] },
        },
        {
          id: "acp-antigravity",
          pluginId: "acp",
          displayName: "Antigravity",
          placement: "local",
          capabilities: { permissionModes: ["full"] },
        },
      ],
    });
    providerModelsMock.mockImplementation(
      async ({ providerId }: { providerId: string }) => ({
        models:
          providerId === "acp-antigravity"
            ? [
                {
                  model: "gemini-4-neon",
                  displayName: "Gemini 4 Neon",
                  isDefault: true,
                },
              ]
            : [],
        selectedOnlyModels: [],
        modelLoadError: null,
      }),
    );
    callPluginRpcMock.mockRejectedValue(new Error("Offline"));
    spawnThreadMock.mockResolvedValue({ id: "thr_brief_99" });

    renderWidget();

    const runButton = screen.getByTestId("bento-briefing-run");
    fireEvent.click(runButton);

    await waitFor(() => {
      expect(spawnThreadMock).toHaveBeenCalledTimes(1);
      expect(spawnThreadMock).toHaveBeenCalledWith(
        expect.objectContaining({
          providerId: "acp-antigravity",
          model: "gemini-4-neon",
        }),
      );
      expect(screen.getByTestId("location-probe").textContent).toContain(
        "thr_brief_99",
      );
    });
  });

  it("schedules 09:00 automation with acp-antigravity primary and codex fallback", async () => {
    useHostsMock.mockReturnValue({ data: [{ id: "host_local" }] });
    useSystemConfigMock.mockReturnValue({
      data: { primaryHostId: "host_local" },
    });
    useSidebarNavigationMock.mockReturnValue({
      data: {
        projects: [],
        personalProject: { id: "__personal__", name: "Личное", threads: [] },
      },
    });
    useProviderDirectoryMock.mockReturnValue({
      data: [
        {
          id: "acp-antigravity",
          pluginId: "acp",
          displayName: "Antigravity",
          placement: "local",
          capabilities: { permissionModes: ["full"] },
        },
      ],
    });
    providerModelsMock.mockResolvedValue({
      models: [
        {
          model: "gemini-4-neon",
          displayName: "Gemini 4 Neon",
          isDefault: true,
        },
      ],
      selectedOnlyModels: [],
      modelLoadError: null,
    });
    callPluginRpcMock.mockImplementation(
      async (_fetch: unknown, pluginId: string, method: string) => {
        if (pluginId === "automations" && method === "automations_create") {
          return { id: "auto_created_1" };
        }
        throw new Error("Unavailable");
      },
    );

    renderWidget();

    const scheduleButton = screen.getByTestId("bento-briefing-schedule");
    fireEvent.click(scheduleButton);

    await waitFor(() => {
      expect(callPluginRpcMock).toHaveBeenCalledWith(
        expect.anything(),
        "automations",
        "automations_create",
        expect.objectContaining({
          name: "Брифинг штаба GG",
          trigger: expect.objectContaining({
            triggerType: "schedule",
            cron: "0 9 * * 1-5",
          }),
          execution: expect.objectContaining({
            providerId: "acp-antigravity",
            model: "gemini-4-neon",
            fallbackProviders: [{ providerId: "codex" }],
          }),
        }),
      );
      expect(scheduleButton.textContent).toContain("Авто: 09:00");
    });
  });
});
