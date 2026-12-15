// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, describe, expect, it } from "vitest";
import {
  bentoAttentionModeAtom,
  useBentoAttentionModeHotkeys,
} from "@/lib/bento/attention-modes";
import { BentoAttentionModePicker } from "./BentoAttentionModePicker";

function HotkeyHarness() {
  useBentoAttentionModeHotkeys();
  return (
    <div>
      <BentoAttentionModePicker />
      <textarea data-testid="hotkey-ignored-textarea" />
    </div>
  );
}

describe("BentoAttentionModePicker", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("opens popover and switches attention mode", () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <BentoAttentionModePicker />
      </Provider>,
    );

    const trigger = screen.getByTestId("bento-attention-mode-trigger");
    fireEvent.click(trigger);

    const triageOption = screen.getByTestId("bento-attention-mode-triage");
    expect(triageOption).toBeDefined();
    fireEvent.click(triageOption);

    expect(store.get(bentoAttentionModeAtom)).toBe("triage");
    expect(
      screen.getByTestId("bento-attention-mode-trigger").textContent,
    ).toContain("Триаж");
  });

  it("handles Alt+Shift+Digit2 hotkey and ignores hotkeys inside textarea", () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <HotkeyHarness />
      </Provider>,
    );

    const textarea = screen.getByTestId("hotkey-ignored-textarea");
    fireEvent.keyDown(textarea, {
      code: "Digit2",
      key: "2",
      altKey: true,
      shiftKey: true,
    });
    expect(store.get(bentoAttentionModeAtom)).toBe("default");

    fireEvent.keyDown(window, {
      code: "Digit2",
      key: "2",
      altKey: true,
      shiftKey: true,
    });
    expect(store.get(bentoAttentionModeAtom)).toBe("focus");
  });
});
