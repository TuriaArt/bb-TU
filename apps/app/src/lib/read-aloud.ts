import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { observeSharedResize } from "@bb/shared-ui/lib/shared-resize-observer";

function speechChunks(markdown: string) {
  const text = markdown
    .replace(/^`{3}[^\n]*[\s\S]*?^`{3}[^\n]*/gm, " ")
    .replace(/!?\[([^\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g, "$1")
    .replace(
      /(?<![a-z0-9.-])(?:https?:\/\/|ftp:\/\/|www\.|(?:[a-zа-яё0-9-]{1,63}\.)+(?:com|org|io|net|dev|app|ai|ru|by|me|co|info|рф)(?![\p{L}\d-])|(?:[a-zа-яё0-9-]{1,63}\.)+[a-z]{2,24}\/)[^\s<>"«»]*/giu,
      " ",
    )
    .replace(
      /(?<![\p{L}\d_])(?:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|[a-f0-9]{12,}|\d{10,}|(?=[a-z0-9_-]*\d)(?=[a-z0-9_-]*[a-z])[a-z0-9][a-z0-9_-]{19,})(?![\p{L}\d_])/giu,
      " ",
    )
    .replace(/[ \t]+/g, " ")
    .replace(/[`*_#>|~]/g, " ")
    .replace(/^\s*\d{1,3}[.)](?=\s)/gm, "")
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
  | { key: string; controller: AbortController; dispose: () => void }
  | undefined;
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function useReading() {
  return useSyncExternalStore(
    subscribe,
    () => active?.key,
    () => undefined,
  );
}
function notifyListeners() {
  const currentKey = active?.key ?? null;
  if (typeof document !== "undefined") {
    if (currentKey) {
      document.documentElement.dataset.ggReadAloudKey = currentKey;
    } else {
      delete document.documentElement.dataset.ggReadAloudKey;
    }
  }
  listeners.forEach((fn) => fn());
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("gg:read-aloud-state", { detail: { key: currentKey } }),
    );
  }
}
function stop() {
  const old = active;
  active = undefined;
  old?.controller.abort();
  old?.dispose();
  notifyListeners();
}
if (typeof window !== "undefined") window.addEventListener("pagehide", stop);

function player(key: string, rowId: string, signal: AbortSignal) {
  const audio = new Audio();
  audio.preservesPitch = true;
  const bookmark = "gg.voice." + key;
  const tracks: { url: string; duration: number }[] = [];
  let index = 0,
    paused = false,
    done = false,
    waiting = true,
    total = 0;
  let resume = Number(localStorage.getItem(bookmark)) || 0;
  const elapsed = () =>
    tracks.slice(0, index).reduce((n, t) => n + t.duration, 0) +
    (waiting ? 0 : audio.currentTime);
  const bar = document.createElement("div");
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Озвучка ответа");
  bar.style.cssText =
    "display:flex;align-items:center;gap:8px;position:fixed;z-index:60;padding:8px 12px;border:1px solid var(--border);border-radius:14px;background:var(--background,Canvas);color:var(--foreground,CanvasText);box-shadow:0 3px 14px #0002;font-size:13px;max-width:96vw";
  function button(label: string, run: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = run;
    b.style.whiteSpace = "nowrap";
    bar.append(b);
    return b;
  }
  const row = () =>
    document.querySelector<HTMLElement>(
      '[data-timeline-row-id="' + CSS.escape(rowId) + '"]',
    );
  const jump = button("↑ К ответу", () => {
    const target = row();
    if (target) target.scrollIntoView({ block: "center" });
    else {
      const [thread, seq] = key.split(":");
      location.assign(
        "/threads/" + encodeURIComponent(thread ?? "") + "#msg=" + seq,
      );
    }
  });
  function play() {
    void audio.play().catch((error) => {
      if (!signal.aborted && error.name !== "AbortError") {
        toast.error("Не удалось воспроизвести звук");
        stop();
      }
    });
  }
  const toggle = button("Пауза", () => {
    paused = !paused;
    if (paused) audio.pause();
    else if (!waiting) play();
    toggle.textContent = paused ? "Продолжить" : "Пауза";
  });
  function playTrack(trackIndex: number, offset: number) {
    const track = tracks[trackIndex];
    if (!track) return;
    index = trackIndex;
    waiting = false;
    resume = 0;
    if (audio.src !== track.url) audio.src = track.url;
    const maxOffset = Math.max(0, track.duration - 0.05);
    audio.currentTime = Math.max(0, Math.min(offset, maxOffset));
    audio.playbackRate = Number(rate.value);
    if (!paused) play();
    layout();
  }
  function seek(t: number) {
    if (!tracks.length) return;
    let left = Math.max(0, Math.min(t, total - 0.01));
    let targetIndex = 0;
    for (const track of tracks) {
      if (left < track.duration) {
        playTrack(targetIndex, left);
        return;
      }
      left -= track.duration;
      targetIndex++;
    }
    playTrack(tracks.length - 1, Math.max(0, tracks[tracks.length - 1]!.duration - 0.05));
  }
  button("−10", () => seek(elapsed() - 10));
  const slider = document.createElement("input");
  slider.type = "range";
  slider.step = "0.1";
  slider.min = "0";
  slider.value = "0";
  slider.ariaLabel = "Позиция";
  slider.style.minWidth = "32px";
  slider.oninput = () => seek(slider.valueAsNumber);
  bar.append(slider);
  button("+10", () => seek(elapsed() + 10));
  const time = document.createElement("span");
  time.style.whiteSpace = "nowrap";
  bar.append(time);
  const rate = document.createElement("select");
  rate.ariaLabel = "Скорость";
  for (const n of [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2])
    rate.add(new Option(n + "×", String(n)));
  rate.value = localStorage.getItem("gg.voice.rate") || "1";
  rate.onchange = () => {
    audio.playbackRate = Number(rate.value);
    localStorage.setItem("gg.voice.rate", rate.value);
  };
  bar.append(rate);
  button("Закрыть", stop);
  document.body.append(bar);
  function layout() {
    const rect = row()?.getBoundingClientRect();
    const composer = document
      .querySelector("[data-composer-box]")
      ?.getBoundingClientRect();
    const floor = composer?.top || innerHeight;
    const visible = rect && rect.bottom > 0 && rect.top < floor;
    const isThreadMessage = !key.startsWith("file:") && !key.startsWith("doc:");
    jump.hidden = !isThreadMessage || !!visible;
    const anchor = visible ? rect : composer;
    bar.style.left =
      Math.max(
        4,
        Math.min(anchor?.left ?? 12, innerWidth - bar.offsetWidth - 6),
      ) + "px";
    bar.style.top =
      Math.max(
        4,
        Math.min(visible ? rect.bottom : floor, floor - bar.offsetHeight - 8),
      ) + "px";
    slider.max = String(total);
    slider.value = String(elapsed());
    const clock = (n: number) =>
      Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
    time.textContent =
      clock(elapsed()) + " / " + clock(total) + (done ? "" : " …");
  }
  layout();
  const observedElements = [
    bar,
    row(),
    document.querySelector("[data-composer-box]"),
  ].filter((el): el is HTMLElement => el instanceof HTMLElement);
  const unobserveResize = observeSharedResize(observedElements, {
    read: () => undefined,
    write: layout,
  });
  const scrollOptions: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener("resize", layout);
  window.addEventListener("scroll", layout, scrollOptions);
  audio.ontimeupdate = layout;
  function finish() {
    localStorage.removeItem(bookmark);
    resume = -1;
    stop();
  }
  audio.onended = () => {
    index++;
    waiting = true;
    if (index < tracks.length) playTrack(index, 0);
    else if (done) finish();
  };
  return {
    async waitForSpace() {
      while (!signal.aborted && total - Math.max(elapsed(), resume) > 30) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      signal.throwIfAborted();
    },
    append(base64: string) {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const duration = (bytes.length - 44) / 48000;
      if (duration <= 0) throw new Error("Повреждён WAV");
      const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      tracks.push({ url, duration });
      total += duration;
      if (waiting) {
        if (resume > 0) {
          if (resume < total) seek(resume);
          else layout();
        } else if (index < tracks.length) {
          playTrack(index, 0);
        } else {
          layout();
        }
      } else {
        layout();
      }
    },
    complete() {
      done = true;
      if (waiting) finish();
      else layout();
    },
    dispose() {
      if (resume === 0 && elapsed() > 0)
        localStorage.setItem(bookmark, String(elapsed()));
      unobserveResize();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", layout, scrollOptions);
      audio.ontimeupdate = null;
      bar.remove();
      audio.pause();
      audio.removeAttribute("src");
      tracks.forEach((t) => URL.revokeObjectURL(t.url));
    },
  };
}
async function toggleReading(
  key: string,
  text: string,
  load: (text: string, signal: AbortSignal) => Promise<{ audio: string }>,
  rowId = key,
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
  let view: ReturnType<typeof player> | undefined;
  active = { key, controller, dispose: () => view?.dispose() };
  notifyListeners();
  try {
    let skipped = 0;
    for (const chunk of chunks) {
      signal.throwIfAborted();
      try {
        if (view) await view.waitForSpace();
        const { audio } = await load(chunk, signal);
        signal.throwIfAborted();
        view ??= player(key, rowId, signal);
        view.append(audio);
      } catch (error) {
        if (
          error instanceof Error &&
          "code" in error &&
          error.code === "speech_unreadable"
        ) {
          skipped++;
          continue;
        }
        throw error;
      }
    }
    if (skipped && !signal.aborted)
      toast.info(
        view
          ? "Часть текста не удалось озвучить"
          : "Нет текста для русского голоса",
      );
    if (view) view.complete();
    else if (!signal.aborted) stop();
  } catch (error) {
    if (!signal.aborted) {
      toast.error(error instanceof Error ? error.message : "Ошибка озвучки");
      stop();
    }
  }
}
export default { speechChunks, useReading, toggleReading, stop };
