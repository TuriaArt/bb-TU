import { spawnHostProcess } from "@bb/process-utils";
import { createHash, randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import {
  readFile,
  writeFile,
  mkdir,
  rename,
  unlink,
  chmod,
} from "node:fs/promises";
import { ApiError } from "./errors.js";

const windows = process.platform === "win32";
const root = join(homedir(), ".bb", "models");
const runtime = join(root, "speech-5.2", process.platform + "-" + process.arch);
const model = join(root, "v5_2_ru.pt");
const managed = join(
  runtime,
  "env",
  windows ? "Scripts/python.exe" : "bin/python",
);
const manifest = new Map([
  [
    "darwin-x64",
    [
      "https://files.pythonhosted.org/packages/81/b1/b0e5808e05acb54aa118c625d9f7b117df614703b0cbb89d419d03d117f3/uv-0.9.18-py3-none-macosx_10_12_x86_64.whl",
      "d91abfd2649987996e3778729140c305ef0f6ff5909f55aac35c3c372544a24f",
    ],
  ],
  [
    "darwin-arm64",
    [
      "https://files.pythonhosted.org/packages/b7/0b/9487d83adf5b7fd1e20ced33f78adf84cb18239c3d7e91f224cedba46c08/uv-0.9.18-py3-none-macosx_11_0_arm64.whl",
      "cf33f4146fd97e94cdebe6afc5122208eea8c55b65ca4127f5a5643c9717c8b8",
    ],
  ],
  [
    "win32-x64",
    [
      "https://files.pythonhosted.org/packages/11/0b/50e13ebc1eedb36d88524b7740f78351be33213073e3faf81ac8925d0c6e/uv-0.9.18-py3-none-win_amd64.whl",
      "c82b0e2e36b33e2146fba5f0ae6906b9679b3b5fe6a712e5d624e45e441e58e9",
    ],
  ],
]);
let stage = "Установится при первой озвучке";
let python: string | undefined;
let pending: Promise<string> | undefined;
let failed = false;

function run(command: string, args: string[], timeout = 600000) {
  return new Promise<void>((resolve, reject) => {
    const child = spawnHostProcess(command, args, {
      cwd: runtime,
      timeout,
      env: {
        ...process.env,
        UV_PYTHON_INSTALL_DIR: join(runtime, "python"),
        UV_CACHE_DIR: join(runtime, "cache"),
        UV_HTTP_TIMEOUT: "90",
      },
    });
    child.stdin.end();
    child.stdout.resume();
    child.stderr.resume();
    child.once("error", reject);
    child.once("close", (code) =>
      code === 0 ? resolve() : reject(new Error("Speech setup failed")),
    );
  });
}
async function probe(path: string) {
  try {
    await run(
      path,
      ["-c", "import torch, numpy; torch.zeros(1).numpy()"],
      120000,
    );
    return true;
  } catch {
    return false;
  }
}
async function verified(path: string, hash: string) {
  const digest = createHash("sha256");
  try {
    for await (const data of createReadStream(path)) digest.update(data);
    return digest.digest("hex") === hash;
  } catch {
    return false;
  }
}
async function download(url: string, path: string, hash: string) {
  if (await verified(path, hash)) return;
  for (let attempt = 0; attempt < 3; attempt++) {
    const temp = path + "." + randomUUID();
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(240000),
      });
      if (!response.ok || !response.body) throw new Error("Download failed");
      await pipeline(
        response.body,
        createWriteStream(temp, { flags: "wx", mode: 0o600 }),
      );
      if (!(await verified(temp, hash))) throw new Error("Checksum mismatch");
      await rename(temp, path);
      return;
    } catch (error) {
      if (attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    } finally {
      await unlink(temp).catch(() => {});
    }
  }
}

async function install() {
  stage = "Проверяем компоненты озвучки";
  await mkdir(runtime, { recursive: true });
  const explicit = process.env.BB_TTS_PYTHON;
  if (explicit?.endsWith("/gg-python") && process.platform === "darwin") {
    stage = "Проверяем локальный GG Voice";
    if (
      !(await probe(explicit)) ||
      !(await verified(
        model,
        "2e637606092c9947617004a19c55782e59393a368cff52a2aec5ccdaf9810ada",
      ))
    )
      throw new Error(stage);
    python = explicit;
    stage = "GG Voice · локально";
    return explicit;
  }
  let path = explicit || managed;
  if (!(await probe(path))) {
    if (explicit) throw new Error("BB_TTS_PYTHON");
    if (process.platform === "darwin" && (await probe("/usr/bin/python3")))
      path = "/usr/bin/python3";
    else {
      const entry = manifest.get(process.platform + "-" + process.arch);
      if (!entry) {
        stage = "Для этой системы укажите BB_TTS_PYTHON";
        throw new Error(stage);
      }
      stage = "Загружаем установщик Python";
      const wheel = join(runtime, "uv.whl");
      await download(entry[0], wheel, entry[1]);
      const script = "uv-0.9.18.data/scripts/" + (windows ? "uv.exe" : "uv");
      const uv = join(runtime, script);
      await run(
        windows
          ? join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe")
          : "/usr/bin/tar",
        ["-xf", wheel, script],
      );
      if (!windows) await chmod(uv, 0o700);
      stage = "Устанавливаем отдельный Python";
      await run(uv, [
        "--no-config",
        "venv",
        "--managed-python",
        "--python",
        "3.11",
        "--clear",
        join(runtime, "env"),
      ]);
      stage = "Устанавливаем PyTorch для процессора";
      const torch = windows
        ? "https://download.pytorch.org/whl/cpu/torch-2.8.0%2Bcpu-cp311-cp311-win_amd64.whl#sha256=7631ef49fbd38d382909525b83696dc12a55d68492ade4ace3883c62b9fc140f"
        : process.arch === "x64"
          ? "torch==2.2.2"
          : "torch==2.8.0";
      await run(uv, [
        "--no-config",
        "pip",
        "install",
        "--only-binary",
        ":all:",
        "--python",
        managed,
        "numpy==1.26.4",
        torch,
      ]);
      stage = "Проверяем PyTorch";
      if (!(await probe(managed))) throw new Error(stage);
    }
  }
  stage = "Проверяем и загружаем русский голос Silero (139 МиБ)";
  await download(
    "https://models.silero.ai/models/tts/ru/v5_2_ru.pt",
    model,
    "2e637606092c9947617004a19c55782e59393a368cff52a2aec5ccdaf9810ada",
  );
  python = path;
  stage = "Готово · Ксения, русский язык";
  return path;
}
export function ensureSpeech() {
  if (python) return Promise.resolve(python);
  if (!pending) {
    failed = false;
    pending = install()
      .catch(() => {
        failed = true;
        stage =
          "Ошибка на этапе «" + stage + "». Проверьте подключение и повторите.";
        throw new ApiError(503, "speech_setup_failed", stage);
      })
      .finally(() => {
        pending = undefined;
      });
  }
  return pending;
}
export async function playbackSetup(start: boolean, claim = false) {
  let owner: string | undefined;
  if (
    process.platform === "darwin" &&
    process.env.BB_TTS_PYTHON?.endsWith("/gg-python")
  ) {
    const dir = join(homedir(), ".bb", "gg-voice");
    const file = join(dir, "owner");
    if (claim) {
      await mkdir(dir, { recursive: true, mode: 0o700 });
      owner = randomUUID();
      const temp = join(dir, owner);
      await writeFile(temp, owner, { mode: 0o600, flag: "wx" });
      await rename(temp, file);
    } else {
      const value = await readFile(file, "utf8").catch(() => "");
      if (/^[a-f0-9-]{36}$/i.test(value)) owner = value;
    }
  }
  return { ...speechSetup(start), ...(owner ? { owner } : {}) };
}
export function speechSetup(start: boolean) {
  if (start) void ensureSpeech().catch(() => {});
  return { stage, ready: Boolean(python), busy: Boolean(pending), failed };
}
