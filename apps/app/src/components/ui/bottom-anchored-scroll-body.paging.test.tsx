// @vitest-environment jsdom

import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it } from "vitest";
import { BottomAnchoredScrollBody } from "./bottom-anchored-scroll-body";

function renderBody(footer: ReactNode) {
  return render(
    <BottomAnchoredScrollBody footer={footer} maxWidthClassName="max-w-none">
      <p tabIndex={-1}>Transcript</p>
      <div contentEditable suppressContentEditableWarning>
        Inline edit
      </div>
    </BottomAnchoredScrollBody>,
  );
}

function getScrollArea(container: HTMLElement) {
  const scrollArea = container.querySelector<HTMLElement>(
    "[data-page-scroll-viewport]",
  );
  if (!scrollArea) throw new Error("Missing scroll viewport");
  return scrollArea;
}

afterEach(() => {
  cleanup();
});

it("renders the footer outside the scroll viewport so native paging never overlaps it", () => {
  const view = renderBody(<textarea aria-label="Composer" />);
  const scrollArea = getScrollArea(view.container);
  const footer = view.container.querySelector<HTMLElement>(
    "[data-scroll-footer]",
  );
  if (!footer) throw new Error("Missing scroll footer");

  expect(scrollArea.contains(footer)).toBe(false);
  expect(
    footer.parentElement?.hasAttribute("data-bottom-anchored-scroll-shell"),
  ).toBe(true);
  expect(scrollArea.hasAttribute("data-bottom-fade")).toBe(true);

  const transcript = view.getByText("Transcript");
  for (const key of ["PageDown", "PageUp", " "]) {
    fireEvent.keyDown(transcript, { key });
    expect(scrollArea.style.scrollPaddingBottom).toBe("");
  }

  view.rerender(
    <BottomAnchoredScrollBody footer={null} maxWidthClassName="max-w-none">
      <p tabIndex={-1}>Transcript</p>
    </BottomAnchoredScrollBody>,
  );
  expect(view.container.querySelector("[data-scroll-footer]")).toBeNull();
  expect(scrollArea.hasAttribute("data-bottom-fade")).toBe(false);
});
