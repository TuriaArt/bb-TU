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
  const close = vi.fn();
  vi.stubGlobal(
    "AudioContext",
    class {
      resume = async () => {};
      close = close;
    },
  );
  try {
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
    expect(close).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});
