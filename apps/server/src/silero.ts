import { ensureSpeech } from "./speech-setup.js";
import { spawnHostProcess } from "@bb/process-utils";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { ApiError } from "./errors.js";

function unavailable() {
  return new ApiError(
    503,
    "speech_unavailable",
    "Не удалось озвучить текст. Проверьте модель Silero и Python на сервере BB.",
  );
}

function startWorker(python: string) {
  const child = spawnHostProcess(python, [
    fileURLToPath(new URL("./assets/silero.py", import.meta.url)),
    "--status",
  ]);
  child.stderr.resume();
  const lines = createInterface({ input: child.stdout });
  let pending: ((audio: string) => void) | undefined;
  let timer: ReturnType<typeof setTimeout>;
  function close() {
    clearTimeout(timer);
    if (worker === instance) worker = undefined;
    pending?.("");
    child.kill();
  }
  const instance = {
    close,
    read(text: string) {
      clearTimeout(timer);
      return new Promise<string>((resolve, reject) => {
        pending = (audio) => {
          pending = undefined;
          clearTimeout(timer);
          if (worker === instance) {
            timer = setTimeout(
              close,
              python.endsWith("/gg-python") ? 5000 : 900000,
            );
          }
          if (audio === "!text")
            reject(
              new ApiError(
                422,
                "speech_unreadable",
                "В этом фрагменте нет текста, который может прочитать русский голос.",
              ),
            );
          else if (audio) resolve(audio);
          else reject(unavailable());
        };
        timer = setTimeout(close, 120000);
        child.stdin.write(JSON.stringify(text) + "\n");
      });
    },
  };
  lines.on("line", (line) => pending?.(line));
  child.once("error", close);
  child.stdin.once("error", close);
  child.once("exit", close);
  return instance;
}

let worker: ReturnType<typeof startWorker> | undefined;
let queue = Promise.resolve();
let count = 0;
export async function synthesizeSpeech(text: string, signal: AbortSignal) {
  if (count >= 8)
    throw new ApiError(429, "speech_busy", "Очередь озвучки заполнена");
  count++;
  const result = queue.then(async () => {
    signal.throwIfAborted();
    const python = await ensureSpeech();
    signal.throwIfAborted();
    worker ??= startWorker(python);
    return worker.read(text);
  });
  queue = result.then(
    () => {},
    () => {},
  );
  try {
    return await result;
  } finally {
    count--;
  }
}
