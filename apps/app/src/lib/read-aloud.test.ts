// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import reading from "./read-aloud";
const { speechChunks, toggleReading } = reading;
it("speaks link labels and skips code and addresses", () => {
  expect(
    speechChunks(
      "**Привет!**\n[Ответ](https://example.org)\n```ts\nthrow 1\n```\nhttps://example.org",
    ),
  ).toEqual(["Привет!", "Ответ"]);
});
it("bounds long sentences even without spaces", () => {
  const text = "я".repeat(900);
  const phrases = speechChunks(text);
  expect(phrases.join("")).toBe(text);
  expect(phrases.every((x) => x.length <= 260)).toBe(true);
});
it("stops a pending synthesis on a second click", async () => {
  const load = vi.fn(
    (_text: string, signal: AbortSignal) =>
      new Promise<{ audio: string }>((_, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason)),
      ),
  );
  const first = toggleReading("1", "Привет!", load);
  await Promise.resolve();
  await toggleReading("1", "Привет!", load);
  await first;
  expect(load).toHaveBeenCalledTimes(1);
  expect(load.mock.calls[0]?.[1].aborted).toBe(true);
});

it("removes numbered list markers but keeps versions", () => {
  expect(speechChunks("1. Установите GG 0.52.1.\n2) Откройте Mac.")).toEqual([
    "Установите GG 0.52.1.",
    "Откройте Mac.",
  ]);
});
it("continues after an unreadable fragment", async () => {
  const load = vi.fn(async () => {
    throw Object.assign(new Error("unsupported"), {
      code: "speech_unreadable",
    });
  });
  await toggleReading("test", "一。\nДальше.", load);
  expect(load).toHaveBeenCalledTimes(2);
});

it("keeps a single player, docks offscreen, restores position and clears on end", async () => {
  vi.useFakeTimers();
  let instance: HTMLAudioElement | undefined;
  class Media {
    currentTime = 0;
    src = "";
    play = vi.fn(async () => {});
    pause = vi.fn();
    removeAttribute = vi.fn();
    constructor() {
      instance = this as unknown as HTMLAudioElement;
    }
  }
  vi.stubGlobal("Audio", Media);
  vi.stubGlobal("CSS", { escape: (text: string) => text });
  vi.stubGlobal(
    "URL",
    class {
      static createObjectURL() {
        return "blob:test";
      }
      static revokeObjectURL() {}
    },
  );
  const disconnect = vi.fn();
  const observe = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = observe;
      disconnect = disconnect;
    },
  );
  const row = document.createElement("div");
  row.dataset.timelineRowId = "row";
  document.body.append(row);
  let y = 20;
  row.getBoundingClientRect = () => new DOMRect(10, y, 500, 40);
  row.scrollIntoView = vi.fn();
  const load = async () => ({ audio: btoa("a".repeat(480044)) });
  try {
    await toggleReading("thread:1", "Текст", load, "row");
    const groups = () =>
      document.querySelectorAll('[aria-label="Озвучка ответа"]');
    expect(groups()).toHaveLength(1);
    const bar = groups()[0];
    const time = bar?.querySelector("span");
    const slider = bar?.querySelector<HTMLInputElement>('input[type="range"]');
    const buttons = Array.from(bar?.querySelectorAll("button") ?? []);
    const pauseButton = buttons.find((btn) => btn.textContent === "Пауза");
    const plusTenButton = buttons.find((btn) => btn.textContent === "+10");
    expect(time?.textContent).toBe("0:00 / 0:10");
    expect(slider?.max).toBe("10");
    pauseButton?.click();
    plusTenButton?.click();
    expect(time?.textContent).toBe("0:09 / 0:10");
    pauseButton?.click();
    const jump = groups()[0]?.querySelector("button");
    expect(jump?.hidden).toBe(true);
    expect(observe).toHaveBeenCalled();
    y = -100;
    window.dispatchEvent(new Event("scroll"));
    expect(jump?.hidden).toBe(false);
    jump?.click();
    expect(row.scrollIntoView).toHaveBeenCalledOnce();
    if (!instance) throw new Error("Missing audio");
    instance.currentTime = 4;
    await toggleReading("thread:2", "Другой", load, "row");
    expect(groups()).toHaveLength(1);
    await toggleReading("thread:1", "Текст", load, "row");
    expect(instance.currentTime).toBe(4);
    instance.onended?.(new Event("ended"));
    expect(groups()).toHaveLength(0);
    expect(disconnect).toHaveBeenCalled();
    expect(localStorage.getItem("gg.voice.thread:1")).toBeNull();
  } finally {
    reading.stop();
    row.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
it("removes technical values before splitting but retains prose and labels", () => {
  const link = "https://example.org/" + "abc123".repeat(90);
  expect(speechChunks("До " + link + " после")).toEqual(["До после"]);
  expect(
    speechChunks("[Инструкция](https://example.org/page_(1)) 0.52.1, 209 МБ"),
  ).toEqual(["Инструкция 0.52.1, 209 МБ"]);
  expect(
    speechChunks(
      "t.me/example 1234567890123 0123456789abcdef thr_ABx0123456789xyzQW817 123e4567-e89b-12d3-a456-426614174000",
    ),
  ).toEqual([]);
});

it("advances cleanly across multi-chunk tracks without IEEE-754 looping", async () => {
  const { default: reading } = await import("./read-aloud");
  const { toggleReading } = reading;
  const urls: string[] = [];
  let urlCounter = 0;
  vi.stubGlobal("CSS", { escape: (text: string) => text });
  vi.stubGlobal("URL", {
    createObjectURL: () => {
      const next = `blob:chunk-${++urlCounter}`;
      urls.push(next);
      return next;
    },
    revokeObjectURL: vi.fn(),
  });
  let instance:
    | {
        src: string;
        currentTime: number;
        playbackRate: number;
        preservesPitch: boolean;
        onended: ((ev: Event) => void) | null;
        ontimeupdate: ((ev: Event) => void) | null;
        play: ReturnType<typeof vi.fn>;
        pause: ReturnType<typeof vi.fn>;
        removeAttribute: ReturnType<typeof vi.fn>;
      }
    | undefined;
  vi.stubGlobal(
    "Audio",
    class {
      src = "";
      currentTime = 0;
      playbackRate = 1;
      preservesPitch = true;
      onended: ((ev: Event) => void) | null = null;
      ontimeupdate: ((ev: Event) => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      removeAttribute = vi.fn();
      constructor() {
        instance = this;
      }
    },
  );
  const sizes = [14400, 28800, 33600, 480000];
  let callIndex = 0;
  const load = async () => {
    const size = sizes[callIndex++] ?? 48000;
    return { audio: btoa("a".repeat(size + 44)) };
  };
  try {
    await toggleReading(
      "thread:loop-check",
      "Первое предложение. Второе предложение. Третье предложение. Четвертое предложение.",
      load,
      "row-loop",
    );
    if (!instance) throw new Error("Missing audio instance");
    const playedSrcs: string[] = [instance.src];
    for (let i = 0; i < 3; i++) {
      instance.onended?.(new Event("ended"));
      playedSrcs.push(instance.src);
    }
    expect(playedSrcs).toEqual([
      "blob:chunk-1",
      "blob:chunk-2",
      "blob:chunk-3",
      "blob:chunk-4",
    ]);
    instance.onended?.(new Event("ended"));
    expect(
      document.querySelectorAll('[aria-label="Озвучка ответа"]'),
    ).toHaveLength(0);
  } finally {
    reading.stop();
    vi.unstubAllGlobals();
  }
});

it("syncs dataset.ggReadAloudKey, emits gg:read-aloud-state, and hides jump button for file/doc keys", async () => {
  const { default: reading } = await import("./read-aloud");
  const { toggleReading } = reading;
  const events: (string | null)[] = [];
  const onState = (event: Event) => {
    events.push(
      (event as CustomEvent<{ key: string | null }>).detail?.key ?? null,
    );
  };
  window.addEventListener("gg:read-aloud-state", onState);
  vi.stubGlobal("CSS", { escape: (text: string) => text });
  vi.stubGlobal("URL", {
    createObjectURL: () => "blob:doc-chunk-1",
    revokeObjectURL: vi.fn(),
  });
  vi.stubGlobal(
    "Audio",
    class {
      src = "";
      currentTime = 0;
      playbackRate = 1;
      preservesPitch = true;
      onended: ((ev: Event) => void) | null = null;
      ontimeupdate: ((ev: Event) => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
      removeAttribute = vi.fn();
    },
  );
  try {
    await toggleReading("file:notes/readme.md", "Привет из файла.", async () => ({
      audio: btoa("a".repeat(48044)),
    }));
    expect(document.documentElement.dataset.ggReadAloudKey).toBe(
      "file:notes/readme.md",
    );
    expect(events).toContain("file:notes/readme.md");
    const bar = document.querySelector('[aria-label="Озвучка ответа"]');
    const jump = Array.from(bar?.querySelectorAll("button") ?? []).find((btn) =>
      btn.textContent?.includes("К ответу"),
    );
    expect(jump?.hidden).toBe(true);

    reading.stop();
    expect(document.documentElement.dataset.ggReadAloudKey).toBeUndefined();
    expect(events[events.length - 1]).toBeNull();
  } finally {
    reading.stop();
    window.removeEventListener("gg:read-aloud-state", onState);
    vi.unstubAllGlobals();
  }
});
