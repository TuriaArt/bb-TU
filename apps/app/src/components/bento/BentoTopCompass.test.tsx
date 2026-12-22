// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { MemoryRouter, Router } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClientTestHarness } from "@/test/queryClientTestHarness";
import { TooltipProvider } from "@bb/shared-ui/tooltip";
import {
  bentoActiveDeviceAtom,
  bentoEditModeAtom,
  bentoLayoutsAtom,
  bentoPreviewDeviceAtom,
  bentoSessionStageAtom,
  bentoWorkspaceEnabledAtom,
} from "@/lib/bento/atoms";
import { OFFICE_SCOPE_KEY } from "@/lib/bento/office-catalog";
import { selectRootComposeProject } from "@/lib/root-compose-selection";
import { BentoTopCompass } from "./BentoTopCompass";

const navigateMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock("@/components/commands/AppCommandProvider", () => ({
  useAppCommandRunner: () => ({ dispatch: vi.fn() }),
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: () => ({
    data: {
      sections: [],
      personalProject: {
        id: "proj_personal",
        kind: "personal",
        name: "Personal",
        sources: [],
        threads: [],
        defaultExecutionOptions: null,
        createdAt: 1,
        updatedAt: 1,
      },
      projects: [
        {
          id: "proj_alpha",
          kind: "project",
          name: "Alpha Studio",
          sources: [],
          threads: [
            {
              id: "thr_1",
              projectId: "proj_alpha",
              title: "Концепция релиза",
              updatedAt: 100,
              createdAt: 10,
              archivedAt: null,
              deletedAt: null,
              status: "idle",
              hasPendingInteraction: false,
              lastReadAt: 100,
              latestAttentionAt: 0,
            },
          ],
          defaultExecutionOptions: null,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "proj_beta",
          kind: "project",
          name: "Beta Docs",
          sources: [],
          threads: [],
          defaultExecutionOptions: null,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    },
  }),
}));

vi.mock("@/hooks/queries/thread-queries", () => ({
  useThread: () => ({ data: undefined }),
}));

vi.mock("./BentoPulsePopover", () => ({
  BentoPulsePopover: () => <div data-testid="pulse-stub" />,
}));

vi.mock("@/components/ui/sidebar.js", () => ({
  SidebarTrigger: (props: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props} />
  ),
  useIsSidebarFramed: () => false,
  useIsSidebarShowing: () => true,
  useSidebarKeepsCollapsedRail: () => false,
}));

vi.mock("@/hooks/useDesktopWindowState", () => ({
  useDesktopWindowState: () => ({ isFullScreen: false }),
}));

vi.mock("@/lib/bb-desktop", () => ({
  getBbDesktopInfo: () => null,
  MACOS_CHROME_CONTROL_NO_DRAG_CLASS: "",
  MACOS_TRAFFIC_LIGHT_RESERVE_PADDING_CLASS: "",
  MACOS_WINDOW_DRAG_CLASS: "",
  shouldReserveMacosTrafficLights: () => false,
  shouldUseMacosDesktopChrome: () => false,
}));

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
  window.localStorage.clear();
});

describe("BentoTopCompass (Level 3 & Compose)", () => {
  it("renders 3-level breadcrumbs, project switcher, and right-panel toggle on thread routes", () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/projects/proj_alpha/threads/thr_1"]}>
              <BentoTopCompass />
            </MemoryRouter>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    const projectLink = screen.getByTestId("bento-project-breadcrumb-link");
    expect(projectLink.textContent).toContain("Alpha Studio");
    expect(projectLink.getAttribute("href")).toBe("/projects/proj_alpha");
    expect(screen.getByTestId("bento-thread-breadcrumb").textContent).toBe(
      "Концепция релиза",
    );

    expect(screen.queryByTestId("bento-session-mode-switcher")).toBeNull();
    const panelToggle = screen.getByTestId("bento-right-panel-toggle");
    expect(panelToggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(panelToggle);
    expect(store.get(bentoSessionStageAtom).threadOverrides.thr_1).toBe(
      "split",
    );
    expect(panelToggle.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(panelToggle);
    expect(store.get(bentoSessionStageAtom).threadOverrides.thr_1).toBe(
      "chat",
    );
    expect(panelToggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByTestId("bento-project-switcher-trigger"));
    fireEvent.click(screen.getByRole("button", { name: /Beta Docs/ }));
    expect(navigateMock).toHaveBeenCalledWith("/projects/proj_beta");
  });

  it("renders compose breadcrumb without Back to Bento and triggers history back/forward arrows", () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    selectRootComposeProject(store, "proj_alpha");
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/?compose=1"]}>
              <BentoTopCompass />
            </MemoryRouter>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    expect(
      screen.getByTestId("bento-project-breadcrumb-link").textContent,
    ).toContain("Alpha Studio");
    expect(screen.getByTestId("bento-compose-breadcrumb").textContent).toBe(
      "Новый тред",
    );
    expect(screen.queryByTestId("bento-back-to-bento")).toBeNull();

    fireEvent.click(screen.getByTestId("bento-nav-back"));
    expect(navigateMock).toHaveBeenCalledWith(-1);

    fireEvent.click(screen.getByTestId("bento-nav-forward"));
    expect(navigateMock).toHaveBeenCalledWith(1);
  });

  it("renders Автолайаут button in edit mode, device preview switcher, and packs active device placements cleanly", () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    store.set(bentoEditModeAtom, true);
    store.set(bentoActiveDeviceAtom, "desktop");
    store.set(bentoLayoutsAtom, {
      [OFFICE_SCOPE_KEY]: {
        desktop: [
          { id: "t1", widgetId: "office-projects", x: 1, y: 1, w: 3, h: 2, order: 0 },
          { id: "t2", widgetId: "office-pulse", x: 2, y: 5, w: 3, h: 2, order: 1 },
        ],
      },
    });
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/"]}>
              <BentoTopCompass />
            </MemoryRouter>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    const autoBtn = screen.getByTestId("bento-autolayout-btn");
    fireEvent.click(autoBtn);

    const updated = store.get(bentoLayoutsAtom)[OFFICE_SCOPE_KEY]?.desktop ?? [];
    expect(updated).toEqual([
      { id: "t1", widgetId: "office-projects", x: 1, y: 1, w: 4, h: 2, order: 0 },
      { id: "t2", widgetId: "office-pulse", x: 5, y: 1, w: 4, h: 2, order: 1 },
    ]);

    fireEvent.click(screen.getByTestId("bento-device-preview-mobile"));
    expect(store.get(bentoPreviewDeviceAtom)).toBe("mobile");

    fireEvent.click(screen.getByTestId("bento-edit-mode-toggle"));
    expect(store.get(bentoEditModeAtom)).toBe(false);
    expect(store.get(bentoPreviewDeviceAtom)).toBeNull();
  });

  it("renders Все проекты and Навыки breadcrumbs on /projects and /skills/*", () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    const { unmount } = render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/projects"]}>
              <BentoTopCompass />
            </MemoryRouter>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );
    expect(screen.getByTestId("bento-projects-breadcrumb").textContent).toBe(
      "Все проекты",
    );
    unmount();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/skills/registry"]}>
              <BentoTopCompass />
            </MemoryRouter>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );
    expect(screen.getByTestId("bento-skills-breadcrumb").textContent).toBe(
      "Навыки",
    );
  });

  it("exits edit mode on Escape or Enter when no popover or input is active", () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    store.set(bentoEditModeAtom, true);
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <MemoryRouter initialEntries={["/"]}>
              <BentoTopCompass />
            </MemoryRouter>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    expect(store.get(bentoEditModeAtom)).toBe(true);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(store.get(bentoEditModeAtom)).toBe(false);

    act(() => {
      store.set(bentoEditModeAtom, true);
    });
    fireEvent.keyDown(window, { key: "Enter" });
    expect(store.get(bentoEditModeAtom)).toBe(false);
  });

  it("resets edit mode and preview device when navigating away from Bento or switching scope", () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    store.set(bentoEditModeAtom, true);
    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    const navigatorStub = {
      createHref: (to: string | { pathname?: string }) =>
        typeof to === "string" ? to : (to.pathname ?? "/"),
      push: vi.fn(),
      replace: vi.fn(),
      go: vi.fn(),
    };

    const { rerender } = render(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <Router location="/" navigator={navigatorStub}>
              <BentoTopCompass />
            </Router>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    fireEvent.click(screen.getByTestId("bento-device-preview-mobile"));
    expect(store.get(bentoEditModeAtom)).toBe(true);
    expect(store.get(bentoPreviewDeviceAtom)).toBe("mobile");

    rerender(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <Router location="/projects/proj_alpha" navigator={navigatorStub}>
              <BentoTopCompass />
            </Router>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    expect(store.get(bentoPreviewDeviceAtom)).toBeNull();
    expect(store.get(bentoEditModeAtom)).toBe(true);

    fireEvent.click(screen.getByTestId("bento-device-preview-tablet"));
    expect(store.get(bentoPreviewDeviceAtom)).toBe("tablet");

    rerender(
      <QueryWrapper>
        <Provider store={store}>
          <TooltipProvider>
            <Router
              location="/projects/proj_alpha/threads/thr_1"
              navigator={navigatorStub}
            >
              <BentoTopCompass />
            </Router>
          </TooltipProvider>
        </Provider>
      </QueryWrapper>,
    );

    expect(store.get(bentoEditModeAtom)).toBe(false);
    expect(store.get(bentoPreviewDeviceAtom)).toBeNull();
  });
});
