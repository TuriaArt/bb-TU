import { outputJson } from "../command-result.js";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { Command } from "commander";
import { action } from "../action.js";
import { createCliBbSdk } from "../client.js";

interface VoiceTranscribeOptions {
  json?: boolean;
  prompt?: string;
  type?: string;
}

export function registerVoiceCommands(
  program: Command,
  getUrl: () => string,
): void {
  const voice = program.command("voice").description("Voice input utilities");
  voice
    .command("setup")
    .description("Check or install the Russian voice runtime")
    .option("--install", "Start installation")
    .action(
      action(async (opts: { install?: boolean }) => {
        const system = createCliBbSdk(getUrl()).system;
        let state = await system.speechSetup(Boolean(opts.install));
        while (opts.install && state.busy) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          state = await system.speechSetup(false);
        }
        if (state.failed) throw new Error(state.stage);
        console.log(state.stage);
      }),
    );
  voice
    .command("speak <text> <output>")
    .description(
      "Synthesize up to 320 characters of Russian speech to a new WAV file",
    )
    .action(
      action(async (text: string, output: string) => {
        const { audio } = await createCliBbSdk(
          getUrl(),
        ).system.synthesizeSpeech({ text });
        await writeFile(output, Buffer.from(audio, "base64"), { flag: "wx" });
      }),
    );
  voice
    .command("transcribe <file>")
    .description("Transcribe an audio file with BB's configured voice service")
    .option("--prompt <text>", "Optional transcription context")
    .option("--type <mime>", "Audio MIME type", "audio/webm")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (path: string, opts: VoiceTranscribeOptions) => {
        const bytes = await readFile(path);
        const blob = new File([bytes], basename(path), {
          type: opts.type ?? "audio/webm",
        });
        const result = await createCliBbSdk(getUrl()).system.transcribeVoice({
          file: blob,
          ...(opts.prompt ? { prompt: opts.prompt } : {}),
        });
        if (outputJson(opts, result)) return;
        console.log(result.text);
      }),
    );
}
