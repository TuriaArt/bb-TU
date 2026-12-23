// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bentoPreviewDeviceAtom } from "@/lib/bento/atoms";
import type { BentoWidgetDefinition } from "@/lib/bento/types";
import { BentoGrid } from "./BentoGrid";

vi.mock("@/hooks/useOpenNewThread", () => ({
  useOpenNewThread: () => vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const TEST_WIDGETS: ReadonlyMap<string, BentoWidgetDefinition> = new Map([
  [
    "w-main",
    {
      id: "w-main",
      title: "Главный",
      icon: "Folder",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [2, 2],
      ],
      minCols: 2,
      minRows: 1,
      render: () => <div>Main body</div>,
    },
  ],
  [
    "w-quick",
    {
      id: "w-quick",
      title: "Быстрые",
      icon: "Zap",
      scopes: ["office"],
      sizes: [
        [4, 1],
        [2, 2],
        [2, 3],
      ],
      minCols: 2,
      minRows: 1,
      render: () => <div>Quick body</div>,
    },
  ],
]);

const TEST_DEFAULT_LAYOUTS = {
  mobile: [],
  tablet: [],
  desktop: [],
};

describe("BentoGrid 2D placement, drag-to-move, and corner resize", () => {
  it("renders edit-mode background cell guides and supports 2D drag-to-move and corner drag-resize", () => {
    vi.stubGlobal("innerWidth", 1440);
    const store = createStore();
    const onUpdateDevicePlacements = vi.fn();

    render(
      <Provider store={store}>
        <BentoGrid
          scope="office"
          scopeKey="office"
          scopeLayouts={{
            gridVersion: 2,
            desktop: [
              { id: "t-main", widgetId: "w-main", x: 1, y: 1, w: 8, h: 4, order: 0 },
              { id: "t-quick", widgetId: "w-quick", x: 9, y: 1, w: 4, h: 2, order: 1 },
            ],
          }}
          defaultDeviceLayouts={TEST_DEFAULT_LAYOUTS}
          widgetsById={TEST_WIDGETS}
          isEditMode
          onUpdateDevicePlacements={onUpdateDevicePlacements}
        />
      </Provider>,
    );

    const gridEl = document.querySelector(".bb-bento-grid");
    if (!(gridEl instanceof HTMLElement)) {
      throw new Error("missing bento grid");
    }

    vi.spyOn(gridEl, "getBoundingClientRect").mockReturnValue({
      width: 1364,
      height: 900,
      top: 0,
      left: 0,
      right: 1364,
      bottom: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const guides = document.querySelectorAll('[data-bento-cell-guide="true"]');
    expect(guides.length).toBeGreaterThanOrEqual(6 * 8);

    const dragHandle = screen.getByTestId("bento-drag-handle-w-quick");
    fireEvent.pointerDown(dragHandle, { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { clientX: 100, clientY: 352 });
    expect(screen.getByTestId("bento-grid-preview")).toBeTruthy();
    fireEvent.pointerUp(window, { clientX: 100, clientY: 352 });

    expect(onUpdateDevicePlacements).toHaveBeenCalledTimes(1);
    expect(onUpdateDevicePlacements.mock.calls[0]?.[0]).toBe("desktop");
    const movedPlacements = onUpdateDevicePlacements.mock.calls[0]?.[1];
    expect(movedPlacements.find((p: { id: string }) => p.id === "t-quick")).toMatchObject({
      x: 9,
      y: 4,
    });
    expect(movedPlacements.find((p: { id: string }) => p.id === "t-main")).toMatchObject({
      x: 1,
      y: 1,
    });

    onUpdateDevicePlacements.mockClear();
    const resizeHandle = screen.getByTestId("bento-resize-handle-w-quick");
    fireEvent.pointerDown(resizeHandle, { button: 0, clientX: 200, clientY: 200 });
    fireEvent.pointerMove(window, { clientX: 286, clientY: 368 });
    fireEvent.pointerUp(window, { clientX: 286, clientY: 368 });

    expect(onUpdateDevicePlacements).toHaveBeenCalledTimes(1);
    const resizedPlacements = onUpdateDevicePlacements.mock.calls[0]?.[1];
    expect(resizedPlacements.find((p: { id: string }) => p.id === "t-quick")).toMatchObject({
      w: 5,
      h: 4,
    });
  });

  it("measures outer .bb-bento-grid-measure so previewing mobile does not trap measuredDevice", () => {
    vi.stubGlobal("innerWidth", 1440);

    const observedTargets: Element[] = [];
    let resizeCallback: ResizeObserverCallback | null = null;
    class MockResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }
      observe(target: Element) {
        observedTargets.push(target);
      }
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", MockResizeObserver);

    const makeRect = (width: number): DOMRect =>
      ({
        width,
        height: 900,
        top: 0,
        left: 0,
        right: width,
        bottom: 900,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        if (this.classList.contains("bb-bento-grid-measure")) {
          return makeRect(1440);
        }
        if (this.dataset.testid === "bento-grid-wrapper") {
          return makeRect(400);
        }
        return makeRect(1364);
      },
    );

    const store = createStore();

    render(
      <Provider store={store}>
        <BentoGrid
          scope="office"
          scopeKey="office"
          scopeLayouts={{
            desktop: [
              { id: "t-main", widgetId: "w-main", x: 1, y: 1, w: 4, h: 2, order: 0 },
            ],
            mobile: [
              { id: "t-main", widgetId: "w-main", x: 1, y: 1, w: 2, h: 2, order: 0 },
            ],
          }}
          defaultDeviceLayouts={TEST_DEFAULT_LAYOUTS}
          widgetsById={TEST_WIDGETS}
          isEditMode
          onUpdateDevicePlacements={vi.fn()}
        />
      </Provider>,
    );

    const measureEl = document.querySelector(".bb-bento-grid-measure");
    expect(measureEl).toBeTruthy();
    const wrapperEl = screen.getByTestId("bento-grid-wrapper");
    expect(wrapperEl.parentElement).toBe(measureEl);

    expect(observedTargets).toContain(measureEl);
    expect(observedTargets).not.toContain(wrapperEl);
    expect(wrapperEl.getAttribute("data-bento-device")).toBe("desktop");

    act(() => {
      store.set(bentoPreviewDeviceAtom, "mobile");
    });

    expect(wrapperEl.getAttribute("data-bento-device")).toBe("mobile");
    expect(wrapperEl.getAttribute("data-preview-device")).toBe("mobile");

    act(() => {
      resizeCallback?.(
        [{ target: measureEl as Element } as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    });

    act(() => {
      store.set(bentoPreviewDeviceAtom, null);
    });

    expect(wrapperEl.getAttribute("data-bento-device")).toBe("desktop");
    expect(wrapperEl.getAttribute("data-preview-device")).toBeNull();
  });
});
