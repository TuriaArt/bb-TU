// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@bb/shared-ui/tooltip";
import { BentoThreadHandoffButton } from "./BentoThreadHandoffButton";

const openNewThreadMock = vi.hoisted(() => vi.fn());
const sendMessageMutateMock = vi.hoisted(() => vi.fn());
const compactMock = vi.hoisted(() => vi.fn());
const useThreadMock = vi.hoisted(() => vi.fn());
const useThreadTimelineMock = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useOpenNewThread", () => ({
  useOpenNewThread: () => openNewThreadMock,
}));

vi.mock("@/hooks/mutations/thread-runtime-mutations", () => ({
  useSendThreadMessage: () => ({
    mutate: sendMessageMutateMock,
    isPending: false,
  }),
}));

vi.mock("@/hooks/queries/thread-queries", () => ({
  useThread: (...args: unknown[]) => useThreadMock(...args),
}));

vi.mock("@/hooks/queries/thread-detail-queries", () => ({
  useThreadTimeline: (...args: unknown[]) => useThreadTimelineMock(...args),
}));

vi.mock("@/lib/sdk", () => ({
  sdk: {
    threads: {
      compact: compactMock,
    },
  },
}));

function setDefaultMocks() {
  useThreadMock.mockReturnValue({
    data: {
      id: "thr_active_1",
      projectId: "proj_alpha",
      title: "Рефакторинг API",
      status: "idle",
    },
  });

  useThreadTimelineMock.mockReturnValue({
    data: {
      contextWindowUsage: {
        usedTokens: 64_000,
        contextWindowTokens: 200_000,
      },
      rows: [
        {
          id: "m1",
          kind: "conversation",
          role: "user",
          text: "Перевести авторизацию на новый протокол",
        },
        {
          id: "m2",
          kind: "conversation",
          role: "assistant",
          text: "Этап 1 завершён, тесты зелёные. Осталось подключить refresh-токен.",
        },
      ],
    },
  });
}

beforeEach(() => {
  setDefaultMocks();
});

afterEach(() => {
  cleanup();
  openNewThreadMock.mockReset();
  sendMessageMutateMock.mockReset();
  compactMock.mockReset();
  useThreadMock.mockReset();
  useThreadTimelineMock.mockReset();
});

describe("BentoThreadHandoffButton", () => {
  it("highlights context percentage at >= 25% and supports Fast and Smart handoff", () => {
    render(
      <TooltipProvider>
        <BentoThreadHandoffButton
          projectId="proj_alpha"
          threadId="thr_active_1"
        />
      </TooltipProvider>,
    );

    expect(screen.getByTestId("bento-handoff-percent").textContent).toBe("32%");
    expect(screen.queryByTestId("bento-handoff-critical-dot")).toBeNull();

    fireEvent.click(screen.getByTestId("bento-handoff-trigger"));
    fireEvent.click(screen.getByTestId("bento-handoff-fast"));

    expect(openNewThreadMock).toHaveBeenCalledTimes(1);
    const fastCall = openNewThreadMock.mock.calls[0]?.[0];
    expect(fastCall.projectId).toBe("proj_alpha");
    expect(fastCall.initialPrompt).toContain("@thread:thr_active_1");
    expect(fastCall.initialPrompt).toContain("Рефакторинг API");
    expect(fastCall.initialPrompt).not.toContain("Перевести авторизацию");

    fireEvent.click(screen.getByTestId("bento-handoff-trigger"));
    fireEvent.click(screen.getByTestId("bento-handoff-smart"));

    expect(sendMessageMutateMock).toHaveBeenCalledTimes(1);
    expect(sendMessageMutateMock.mock.calls[0]?.[0].id).toBe("thr_active_1");
    expect(sendMessageMutateMock.mock.calls[0]?.[0].input[0].text).toContain(
      "Handoff-бриф",
    );
  });

  it("renders snapshot.categories breakdown and autoCompactAtTokens marker in popover", () => {
    useThreadTimelineMock.mockReturnValue({
      data: {
        contextWindowUsage: {
          usedTokens: 70_000,
          modelContextWindow: 200_000,
          estimated: true,
          snapshot: {
            capturedAt: "2026-12-15T18:00:00.000Z",
            providerSessionId: "sess_1",
            providerTurnId: null,
            model: "claude-sonnet-4-5",
            usedTokens: 70_000,
            contextWindowTokens: 200_000,
            autoCompactAtTokens: 150_000,
            estimated: true,
            categories: [
              {
                id: "system",
                label: "System prompt",
                kind: "used",
                tokens: 18_000,
                entries: [],
              },
              {
                id: "messages",
                label: "Messages",
                kind: "used",
                tokens: 42_000,
                entries: [],
              },
              {
                id: "tools",
                label: "Tools",
                kind: "used",
                tokens: 10_000,
                entries: [],
              },
              {
                id: "free",
                label: "Free space",
                kind: "free",
                tokens: 130_000,
                entries: [],
              },
            ],
          },
        },
        rows: [],
      },
    });

    render(
      <TooltipProvider>
        <BentoThreadHandoffButton
          projectId="proj_alpha"
          threadId="thr_active_1"
        />
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByTestId("bento-handoff-trigger"));

    const breakdown = screen.getByTestId("bento-handoff-context-breakdown");
    expect(breakdown.textContent).toContain("~70k / 200k");
    expect(
      screen.getByTestId("bento-handoff-autocompact-label").textContent,
    ).toContain("150k");
    expect(
      screen.getByTestId("bento-handoff-autocompact-marker"),
    ).toBeTruthy();

    expect(breakdown.textContent).toContain("История диалога");
    expect(breakdown.textContent).toContain("42k");
    expect(breakdown.textContent).toContain("Системный промпт");
    expect(breakdown.textContent).toContain("18k");
    expect(breakdown.textContent).toContain("Инструменты");
    expect(breakdown.textContent).toContain("10k");
    expect(breakdown.textContent).not.toContain("Free space");
  });

  it("shows critical indicator dot when approaching autoCompactAtTokens (>= 85%) or window (>= 75%)", () => {
    useThreadTimelineMock.mockReturnValue({
      data: {
        contextWindowUsage: {
          usedTokens: 90_000,
          modelContextWindow: 200_000,
          estimated: false,
          snapshot: {
            capturedAt: "2026-12-15T18:00:00.000Z",
            providerSessionId: "sess_1",
            providerTurnId: null,
            model: "claude-sonnet-4-5",
            usedTokens: 90_000,
            contextWindowTokens: 200_000,
            autoCompactAtTokens: 100_000,
            estimated: false,
            categories: [],
          },
        },
        rows: [],
      },
    });

    const { rerender } = render(
      <TooltipProvider>
        <BentoThreadHandoffButton
          projectId="proj_alpha"
          threadId="thr_active_1"
        />
      </TooltipProvider>,
    );

    expect(screen.getByTestId("bento-handoff-critical-dot")).toBeTruthy();
    expect(screen.getByTestId("bento-handoff-percent").textContent).toBe("45%");

    useThreadTimelineMock.mockReturnValue({
      data: {
        contextWindowUsage: {
          usedTokens: 155_000,
          modelContextWindow: 200_000,
          estimated: false,
        },
        rows: [],
      },
    });

    rerender(
      <TooltipProvider>
        <BentoThreadHandoffButton
          projectId="proj_alpha"
          threadId="thr_active_1"
        />
      </TooltipProvider>,
    );

    expect(screen.getByTestId("bento-handoff-critical-dot")).toBeTruthy();
    expect(screen.getByTestId("bento-handoff-percent").textContent).toBe("78%");
  });

  it("calls sdk.threads.compact on Compact click and handles errors gracefully", async () => {
    compactMock.mockResolvedValueOnce({ ok: true });

    render(
      <TooltipProvider>
        <BentoThreadHandoffButton
          projectId="proj_alpha"
          threadId="thr_active_1"
        />
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByTestId("bento-handoff-trigger"));
    fireEvent.click(screen.getByTestId("bento-handoff-compact"));

    await waitFor(() => {
      expect(compactMock).toHaveBeenCalledWith({ threadId: "thr_active_1" });
    });
    expect(
      screen.getByTestId("bento-handoff-compact-success").textContent,
    ).toContain("Контекст сжат");

    compactMock.mockRejectedValueOnce(new Error("Unsupported by provider"));
    fireEvent.click(screen.getByTestId("bento-handoff-compact"));

    await waitFor(() => {
      expect(
        screen.getByTestId("bento-handoff-compact-error").textContent,
      ).toContain("Unsupported by provider");
    });
  });
});
