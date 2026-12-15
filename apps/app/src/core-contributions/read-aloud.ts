import { useSyncExternalStore } from "react";
import { toast } from "sonner";

function speechChunks(markdown: string) {
  const text = markdown
    .replace(/^`{3}[^\n]*[\s\S]*?^`{3}[^\n]*/gm, " ")
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[`*_#>|~]/g, " ")
    .replace(/\n+/g, "\n")
    .trim();
  const chunks: string[] = [];
  for (const sentence of text.split(/(?<=[.!?…])\s+|\n/u)) {
    let rest = sentence.trim();
    while (rest) {
      const limit = chunks.length ? 260 : 110;
      let end = Math.min(limit, rest.length);
      if (end < rest.length) {
        const space = rest.lastIndexOf(" ", end);
        if (space > 0) end = space;
        if (/[\uD800-\uDBFF]/.test(rest.charAt(end - 1))) end--;
      }
      const phrase = rest.slice(0, end).trim();
      if (/[\p{L}\p{N}]/u.test(phrase)) chunks.push(phrase);
      rest = rest.slice(end).trim();
    }
  }
  return chunks;
}

const listeners = new Set<() => void>();
let active:
  | { key: string; controller: AbortController; context: AudioContext }
  | undefined;
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function useReading() {
  return useSyncExternalStore(
    subscribe,
    () => active?.key,
    () => undefined,
  );
}
function stop() {
  const old = active;
  active = undefined;
  old?.controller.abort();
  void old?.context.close();
  listeners.forEach((fn) => fn());
}
if (typeof window !== "undefined") window.addEventListener("pagehide", stop);

async function toggleReading(
  key: string,
  text: string,
  load: (text: string, signal: AbortSignal) => Promise<{ audio: string }>,
) {
  const same = active?.key === key;
  stop();
  if (same) return;
  const chunks = speechChunks(text);
  if (!chunks.length) {
    toast.info("Нет текста для озвучки");
    return;
  }
  const controller = new AbortController();
  const { signal } = controller;
  try {
    const context = new AudioContext();
    active = { key, controller, context };
    listeners.forEach((fn) => fn());
    await context.resume();
    let next = 0;
    let previous = Promise.resolve();
    for (const chunk of chunks) {
      signal.throwIfAborted();
      const { audio } = await load(chunk, signal);
      signal.throwIfAborted();
      const buffer = await context.decodeAudioData(
        Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)).buffer,
      );
      signal.throwIfAborted();
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const ended = new Promise<void>((resolve) => {
        source.onended = () => resolve();
      });
      next = Math.max(next, context.currentTime);
      source.start(next);
      next += buffer.duration;
      await previous;
      previous = ended;
    }
    await previous;
  } catch (error) {
    if (!signal.aborted)
      toast.error(error instanceof Error ? error.message : "Ошибка озвучки");
  } finally {
    if (active?.controller === controller) stop();
  }
}

export default { speechChunks, useReading, toggleReading };
