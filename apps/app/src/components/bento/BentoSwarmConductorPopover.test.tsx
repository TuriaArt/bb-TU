// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ThreadListEntry } from "@bb/domain";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BentoSwarmConductorPopover } from "./BentoSwarmConductorPopover";

const sendThreadMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/sdk", () => ({
  sdk: {
    threads: {
      send: (...args: unknown[]) => sendThreadMock(...args),
    },
  },
}));

function makeThread(
  overrides: Partial<ThreadListEntry> & { id: string },
): ThreadListEntry {
  return {
    projectId: "proj_alpha",
    title: `Thread ${overrides.id}`,
    updatedAt: 100,
    createdAt: 10,
    archivedAt: null,
    deletedAt: null,
    status: "idle",
    hasPendingInteraction: false,
    lastReadAt: 50,
    latestAttentionAt: 0,
    ...overrides,
  } as ThreadListEntry;
}

const sampleThreads: ThreadListEntry[] = [
  makeThread({
    id: "thr_orch",
    title: "Orchestrator",
    status: "active",
    updatedAt: 300,
  }),
  makeThread({
    id: "thr_worker_1",
    title: "Worker One",
    status: "active",
    updatedAt: 250,
  }),
  makeThread({
    id: "thr_worker_2",
    title: "Worker Two",
    status: "starting",
    updatedAt: 200,
  }),
  makeThread({
    id: "thr_worker_3",
    title: "Worker Idle",
    status: "idle",
    updatedAt: 150,
  }),
];

beforeEach(() => {
  sendThreadMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("BentoSwarmConductorPopover", () => {
  it("excludes orchestrator thread and selects only active/starting threads with quick chip", () => {
    render(
      <BentoSwarmConductorPopover
        scopeThreads={sampleThreads}
        excludeThreadId="thr_orch"
        onRouteToOrchestrator={vi.fn()}
      />,
    );

    expect(
      screen.getByTestId("bento-orchestrator-swarm-badge").textContent,
    ).toBe("2");

    fireEvent.click(screen.getByTestId("bento-orchestrator-swarm-trigger"));

    expect(screen.queryByTestId("bento-swarm-thread-thr_orch")).toBeNull();

    const w1 = screen.getByTestId(
      "bento-swarm-thread-thr_worker_1",
    ) as HTMLInputElement;
    const w2 = screen.getByTestId(
      "bento-swarm-thread-thr_worker_2",
    ) as HTMLInputElement;
    const w3 = screen.getByTestId(
      "bento-swarm-thread-thr_worker_3",
    ) as HTMLInputElement;

    expect(w1.checked).toBe(true);
    expect(w2.checked).toBe(true);
    expect(w3.checked).toBe(false);

    fireEvent.click(screen.getByTestId("bento-swarm-select-all"));
    expect(w3.checked).toBe(true);

    fireEvent.click(screen.getByTestId("bento-swarm-select-active"));
    expect(w1.checked).toBe(true);
    expect(w2.checked).toBe(true);
    expect(w3.checked).toBe(false);

    fireEvent.click(screen.getByTestId("bento-swarm-select-none"));
    expect(w1.checked).toBe(false);
    expect(w2.checked).toBe(false);
  });

  it("sends with mode steer-if-active and renders summary including partial errors", async () => {
    sendThreadMock.mockImplementation(async (args: { threadId: string }) => {
      if (args.threadId === "thr_worker_1") {
        return { ok: true, delivery: "sent", messageSequence: 10 };
      }
      if (args.threadId === "thr_worker_2") {
        throw new Error("Worker busy");
      }
      return { ok: true, delivery: "queued", queuedMessage: { id: "q1" } };
    });

    render(
      <BentoSwarmConductorPopover
        scopeThreads={sampleThreads}
        excludeThreadId="thr_orch"
        onRouteToOrchestrator={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId("bento-orchestrator-swarm-trigger"));
    fireEvent.click(screen.getByTestId("bento-swarm-select-all"));

    fireEvent.change(screen.getByTestId("bento-swarm-input"), {
      target: { value: "Сверься с контрактом" },
    });

    fireEvent.click(screen.getByTestId("bento-swarm-send"));

    await waitFor(() => {
      expect(sendThreadMock).toHaveBeenCalledTimes(3);
    });

    for (const call of sendThreadMock.mock.calls) {
      expect(call[0]).toMatchObject({
        mode: "steer-if-active",
        input: [{ type: "text", text: "Сверься с контрактом", mentions: [] }],
      });
    }

    const summary = await screen.findByTestId("bento-swarm-summary");
    expect(summary.textContent).toContain(
      "Отправлено: 1 · В очереди: 1 · Ошибок: 1",
    );
    expect(summary.textContent).toContain("Worker Two: Worker busy");
  });

  it("switches delivery mode to queue-if-active when selected", async () => {
    sendThreadMock.mockResolvedValue({
      ok: true,
      delivery: "queued",
      queuedMessage: { id: "q1" },
    });

    render(
      <BentoSwarmConductorPopover
        scopeThreads={sampleThreads}
        excludeThreadId="thr_orch"
        onRouteToOrchestrator={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId("bento-orchestrator-swarm-trigger"));
    fireEvent.click(screen.getByTestId("bento-swarm-mode-queue"));

    fireEvent.change(screen.getByTestId("bento-swarm-input"), {
      target: { value: "Следующий шаг" },
    });
    fireEvent.click(screen.getByTestId("bento-swarm-send"));

    await waitFor(() => {
      expect(sendThreadMock).toHaveBeenCalledTimes(2);
    });

    for (const call of sendThreadMock.mock.calls) {
      expect(call[0]).toMatchObject({
        mode: "queue-if-active",
        input: [{ type: "text", text: "Следующий шаг", mentions: [] }],
      });
    }
  });

  it("routes prompt with @thread:<id> mentions to orchestrator callback", () => {
    const onRouteToOrchestrator = vi.fn();

    render(
      <BentoSwarmConductorPopover
        scopeThreads={sampleThreads}
        excludeThreadId="thr_orch"
        onRouteToOrchestrator={onRouteToOrchestrator}
      />,
    );

    fireEvent.click(screen.getByTestId("bento-orchestrator-swarm-trigger"));
    fireEvent.change(screen.getByTestId("bento-swarm-input"), {
      target: { value: "Распредели задачи между воркерами" },
    });

    fireEvent.click(screen.getByTestId("bento-swarm-route-orchestrator"));

    expect(onRouteToOrchestrator).toHaveBeenCalledTimes(1);
    const routed = onRouteToOrchestrator.mock.calls[0]?.[0] as string;
    expect(routed).toContain("@thread:thr_worker_1");
    expect(routed).toContain("@thread:thr_worker_2");
    expect(routed).not.toContain("@thread:thr_orch");
    expect(routed).toContain("Распредели задачи между воркерами");
  });
});
