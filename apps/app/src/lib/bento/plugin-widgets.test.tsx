// @vitest-environment jsdom

import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectPluginAppRegistrations,
  definePluginApp,
} from "@/lib/plugin-app-definition";
import type { PluginBentoWidgetSlot, PluginNavPanelSlot } from "@/lib/plugin-slots";
import { buildPluginBentoWidgets } from "./plugin-widgets";

const navigateMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
});

function makeNavPanel(
  overrides: Partial<PluginNavPanelSlot> = {},
): PluginNavPanelSlot {
  return {
    pluginId: "docs",
    generation: 1,
    id: "docs-home",
    title: "Документация",
    icon: "Book",
    path: "docs",
    component: () => null,
    ...overrides,
  };
}

function makeBentoWidget(
  overrides: Partial<PluginBentoWidgetSlot> = {},
): PluginBentoWidgetSlot {
  return {
    pluginId: "hermes",
    generation: 1,
    id: "briefing",
    title: "Глава офиса",
    icon: "Bot",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [6, 2],
    ],
    minCols: 3,
    openTarget: "briefing",
    render: ({ scope, projectId, width, height }) => (
      <div data-testid="explicit-widget-body">
        {`${scope}:${projectId ?? "none"}:${width}x${height}`}
      </div>
    ),
    ...overrides,
  };
}

describe("plugin bentoWidgets contract & auto-adapter", () => {
  it("collects declarative bentoWidget registrations in plugin-app-definition", () => {
    const def = definePluginApp((app) => {
      app.slots.bentoWidget({
        id: "summary",
        title: "Summary",
        description: "Short project digest",
        icon: "Sparkles",
        scopes: ["office", "project"],
        projectIds: ["proj_alpha", "proj_beta"],
        sizes: [[4, 2]],
        minCols: 2,
        minRows: 2,
        mobilePriority: 1,
        mobileSize: [2, 2],
        openTarget: "summary",
        render: () => <div>ok</div>,
      });
    });

    const collected = collectPluginAppRegistrations(def);
    expect(collected.bentoWidgets).toHaveLength(1);
    expect(collected.bentoWidgets[0]).toMatchObject({
      id: "summary",
      title: "Summary",
      description: "Short project digest",
      icon: "Sparkles",
      scopes: ["office", "project"],
      projectIds: ["proj_alpha", "proj_beta"],
      sizes: [[4, 2]],
      minCols: 2,
      minRows: 2,
      mobilePriority: 1,
      mobileSize: [2, 2],
      openTarget: "summary",
    });
  });

  it("filters explicit bentoWidgets by projectIds and sets mobile priority metadata", () => {
    const scopedWidget = makeBentoWidget({
      pluginId: "deploy",
      id: "deploy-status",
      title: "Deploy Status",
      description: "Live release status",
      scopes: ["office", "project"],
      projectIds: ["proj_alpha"],
      mobilePriority: 1,
      mobileSize: [2, 2],
    });
    const docsPanel = makeNavPanel();

    const alphaWidgets = buildPluginBentoWidgets({
      scope: "project",
      context: { projectId: "proj_alpha" },
      bentoWidgets: [scopedWidget],
      navPanels: [docsPanel],
    });
    expect(alphaWidgets.map((w) => w.id)).toEqual([
      "plugin:deploy:deploy-status",
      "plugin-auto:docs:docs-home",
    ]);
    expect(alphaWidgets[0]).toMatchObject({
      description: "Live release status",
      mobilePriority: 1,
      mobileSize: [4, 4],
      projectIds: ["proj_alpha"],
    });
    expect(alphaWidgets[1]).toMatchObject({
      mobilePriority: 3,
      mobileSize: [4, 2],
    });

    const betaWidgets = buildPluginBentoWidgets({
      scope: "project",
      context: { projectId: "proj_beta" },
      bentoWidgets: [scopedWidget],
      navPanels: [docsPanel],
    });
    expect(betaWidgets.map((w) => w.id)).toEqual([
      "plugin-auto:docs:docs-home",
    ]);

    const officeWidgets = buildPluginBentoWidgets({
      scope: "office",
      bentoWidgets: [scopedWidget],
      navPanels: [docsPanel],
    });
    expect(officeWidgets.map((w) => w.id)).toEqual([
      "plugin:deploy:deploy-status",
      "plugin-auto:docs:docs-home",
    ]);
  });

  it("combines explicit bentoWidgets matching scope with auto-adapted navPanels", () => {
    const explicit = makeBentoWidget({
      pluginId: "hermes",
      id: "office-briefing",
      scopes: ["office"],
    });
    const hermesPanel = makeNavPanel({
      pluginId: "hermes",
      id: "hermes-panel",
      title: "Hermes Full",
      path: "hermes",
    });
    const docsPanel = makeNavPanel({
      pluginId: "docs",
      id: "docs-panel",
      title: "База знаний",
      path: "docs",
    });
    const hiddenPanel = makeNavPanel({
      pluginId: "internal",
      id: "hidden",
      title: "Hidden",
      path: "hidden",
      experimental_hideFromNavigation: true,
    });

    const officeWidgets = buildPluginBentoWidgets({
      scope: "office",
      bentoWidgets: [explicit],
      navPanels: [hermesPanel, docsPanel, hiddenPanel],
    });

    expect(officeWidgets.map((w) => w.id)).toEqual([
      "plugin:hermes:office-briefing",
      "plugin-auto:docs:docs-panel",
    ]);
    expect(officeWidgets[0]?.openTarget).toBe("/plugins/hermes/briefing");
    expect(officeWidgets[1]).toMatchObject({
      id: "plugin-auto:docs:docs-panel",
      pluginId: "docs",
      title: "База знаний",
      icon: "Book",
      sizes: [
        [4, 2],
        [6, 2],
        [8, 2],
        [6, 4],
      ],
      openTarget: "/plugins/docs/docs",
    });

    const projectWidgets = buildPluginBentoWidgets({
      scope: "project",
      context: { projectId: "proj_1" },
      bentoWidgets: [explicit],
      navPanels: [hermesPanel, docsPanel],
    });
    expect(projectWidgets.map((w) => w.id)).toEqual([
      "plugin-auto:hermes:hermes-panel",
      "plugin-auto:docs:docs-panel",
    ]);
  });

  it("renders explicit widget inside PluginSlotMount and auto-adapted card with open button", () => {
    const explicit = makeBentoWidget({
      scopes: ["project"],
    });
    const docsPanel = makeNavPanel();
    const widgets = buildPluginBentoWidgets({
      scope: "project",
      context: { projectId: "proj_42" },
      bentoWidgets: [explicit],
      navPanels: [docsPanel],
    });

    render(
      <MemoryRouter>
        <div>
          {widgets[0]?.render({
            scope: "project",
            scopeKey: "project:proj_42",
            tileId: "tile-1",
            w: 4,
            h: 2,
            isEditMode: false,
          })}
          {widgets[1]?.render({
            scope: "project",
            scopeKey: "project:proj_42",
            tileId: "tile-2",
            w: 3,
            h: 1,
            isEditMode: false,
          })}
        </div>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("explicit-widget-body").textContent).toBe(
      "project:proj_42:4x2",
    );
    expect(
      document.querySelector('[data-compact-plugin-tile="true"]'),
    ).not.toBeNull();
    expect(screen.getByText("Документация")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Открыть" }));
    expect(navigateMock).toHaveBeenCalledWith("/plugins/docs/docs");
  });

  it("re-renders explicit plugin widget when async query resolves without prop changes", async () => {
    let resolveQuery!: (value: string) => void;
    const pendingPromise = new Promise<string>((resolve) => {
      resolveQuery = resolve;
    });

    function AsyncPluginWidget() {
      const { data, isLoading } = useQuery({
        queryKey: ["plugin-rpc", "tasks", "listTasks", { activeOnly: true }],
        queryFn: () => pendingPromise,
      });
      if (isLoading && !data) {
        return <div data-testid="async-widget-status">Загрузка задач...</div>;
      }
      return <div data-testid="async-widget-status">{data}</div>;
    }

    const explicit = makeBentoWidget({
      pluginId: "tasks",
      id: "tasks-overview",
      scopes: ["office"],
      render: AsyncPluginWidget,
    });

    const widgets = buildPluginBentoWidgets({
      scope: "office",
      bentoWidgets: [explicit],
      navPanels: [],
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          {widgets[0]?.render({
            scope: "office",
            scopeKey: "office",
            tileId: "tile-tasks",
            w: 4,
            h: 2,
            isEditMode: false,
          })}
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByTestId("async-widget-status").textContent).toBe(
      "Загрузка задач...",
    );

    resolveQuery("Готово: 3 задачи");

    await waitFor(() => {
      expect(screen.getByTestId("async-widget-status").textContent).toBe(
        "Готово: 3 задачи",
      );
    });
  });
});
