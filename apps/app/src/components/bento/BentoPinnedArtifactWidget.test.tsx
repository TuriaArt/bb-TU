import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bentoLayoutsAtom } from "@/lib/bento/atoms";
import {
  BENTO_PIN_INLINE_VIS_EVENT,
  bentoPinnedArtifactsAtom,
  makePinnedArtifactWidgetId,
  useBentoPinInlineVisBridge,
  type BentoPinInlineVisEventDetail,
} from "@/lib/bento/pinned-artifacts";
import { BentoPinnedArtifactWidget } from "./BentoPinnedArtifactWidget";

const callPluginRpcMock = vi.fn();

vi.mock("@/lib/plugin-sdk-hooks", () => ({
  callPluginRpc: (...args: unknown[]) => callPluginRpcMock(...args),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  callPluginRpcMock.mockReset();
  window.localStorage.clear();
});

function BridgeHost() {
  useBentoPinInlineVisBridge();
  return null;
}

describe("BentoPinnedArtifactWidget", () => {
  it("renders html-inline in a sandboxed iframe without allow-same-origin", () => {
    const store = createStore();
    store.set(bentoPinnedArtifactsAtom, {
      art_1: {
        id: "art_1",
        scopeKey: "office",
        title: "Demo Chart",
        kind: "html-inline",
        htmlContent: "<h1>Revenue</h1>",
        sourceThreadId: "thr_1",
        autoRefreshSeconds: 0,
        pinnedAt: 1_700_000_000_000,
      },
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <Provider store={store}>
          <MemoryRouter>
            <BentoPinnedArtifactWidget artifactId="art_1" />
          </MemoryRouter>
        </Provider>
      </QueryClientProvider>,
    );

    const iframe = screen.getByTitle("Demo Chart") as HTMLIFrameElement;
    expect(iframe.tagName).toBe("IFRAME");
    expect(iframe.getAttribute("sandbox")).toBe("allow-scripts");
    expect(iframe.getAttribute("sandbox")).not.toContain("allow-same-origin");
    expect(iframe.getAttribute("srcdoc")).toContain("<h1>Revenue</h1>");
    expect(iframe.getAttribute("srcdoc")).toContain("default-src 'none'");
  });

  it("updates auto-refresh interval and unpins artifact + removes layout tile", async () => {
    callPluginRpcMock.mockResolvedValue({
      kind: "markdown",
      file: "notes.md",
      content: "# Hello",
    });

    const store = createStore();
    const widgetId = makePinnedArtifactWidgetId("art_file_1");
    store.set(bentoPinnedArtifactsAtom, {
      art_file_1: {
        id: "art_file_1",
        scopeKey: "project:proj_1",
        title: "notes.md",
        kind: "workspace-file",
        filePath: "notes.md",
        environmentId: "env_1",
        sourceThreadId: "thr_1",
        autoRefreshSeconds: 0,
        pinnedAt: 1_700_000_000_000,
      },
    });
    store.set(bentoLayoutsAtom, {
      "project:proj_1": {
        desktop: [
          {
            id: `tile-${widgetId}`,
            widgetId,
            x: 1,
            y: 1,
            w: 4,
            h: 2,
            order: 0,
          },
        ],
        tablet: [
          {
            id: `tile-${widgetId}`,
            widgetId,
            x: 1,
            y: 1,
            w: 3,
            h: 2,
            order: 0,
          },
        ],
        mobile: [
          {
            id: `tile-${widgetId}`,
            widgetId,
            x: 1,
            y: 1,
            w: 2,
            h: 2,
            order: 0,
          },
        ],
      },
    });

    render(
      <QueryClientProvider client={new QueryClient()}>
        <Provider store={store}>
          <MemoryRouter>
            <BentoPinnedArtifactWidget artifactId="art_file_1" />
          </MemoryRouter>
        </Provider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("# Hello")).toBeTruthy();
    });

    const select = screen.getByLabelText("Автообновление") as HTMLSelectElement;
    fireEvent.change(select, { target: { value: "60" } });
    expect(
      store.get(bentoPinnedArtifactsAtom).art_file_1?.autoRefreshSeconds,
    ).toBe(60);

    const unpinBtn = screen.getByRole("button", { name: "Открепить артефакт" });
    fireEvent.click(unpinBtn);

    expect(store.get(bentoPinnedArtifactsAtom).art_file_1).toBeUndefined();
    const layouts = store.get(bentoLayoutsAtom)["project:proj_1"];
    expect(layouts?.desktop?.some((t) => t.widgetId === widgetId)).toBe(false);
    expect(layouts?.tablet?.some((t) => t.widgetId === widgetId)).toBe(false);
    expect(layouts?.mobile?.some((t) => t.widgetId === widgetId)).toBe(false);
  });

  it("handles bb:bento-pin-inline-vis event bridge and deduplicates identical artifacts", () => {
    const store = createStore();

    render(
      <QueryClientProvider client={new QueryClient()}>
        <Provider store={store}>
          <BridgeHost />
        </Provider>
      </QueryClientProvider>,
    );

    const detail: BentoPinInlineVisEventDetail = {
      kind: "html-inline",
      title: "Metric Card",
      htmlContent: "<div>42</div>",
      sourceThreadId: "thr_9",
      projectId: "proj_alpha",
    };

    act(() => {
      window.dispatchEvent(
        new CustomEvent(BENTO_PIN_INLINE_VIS_EVENT, { detail }),
      );
    });

    const firstMap = store.get(bentoPinnedArtifactsAtom);
    const firstIds = Object.keys(firstMap);
    expect(firstIds).toHaveLength(1);
    const id = firstIds[0]!;
    expect(firstMap[id]?.scopeKey).toBe("project:proj_alpha");

    const widgetId = makePinnedArtifactWidgetId(id);
    const scopeLayout = store.get(bentoLayoutsAtom)["project:proj_alpha"];
    expect(
      scopeLayout?.desktop?.filter((t) => t.widgetId === widgetId),
    ).toHaveLength(1);
    expect(
      scopeLayout?.tablet?.filter((t) => t.widgetId === widgetId),
    ).toHaveLength(1);
    expect(
      scopeLayout?.mobile?.filter((t) => t.widgetId === widgetId),
    ).toHaveLength(1);

    act(() => {
      window.dispatchEvent(
        new CustomEvent(BENTO_PIN_INLINE_VIS_EVENT, {
          detail: { ...detail, title: "Metric Card Updated" },
        }),
      );
    });

    const secondMap = store.get(bentoPinnedArtifactsAtom);
    expect(Object.keys(secondMap)).toEqual([id]);
    expect(secondMap[id]?.title).toBe("Metric Card Updated");
    const updatedLayout = store.get(bentoLayoutsAtom)["project:proj_alpha"];
    expect(
      updatedLayout?.desktop?.filter((t) => t.widgetId === widgetId),
    ).toHaveLength(1);
  });
});
