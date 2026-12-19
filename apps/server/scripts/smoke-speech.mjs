import { ensureSpeech, speechSetup } from "../src/speech-setup.ts";
import { synthesizeSpeech } from "../src/silero.ts";

const progress = setInterval(
  () => console.log(speechSetup(false).stage),
  10000,
);
try {
  const installation = ensureSpeech();
  if (installation !== ensureSpeech())
    throw new Error("Duplicate installation");
  await installation;
  for (const text of [
    "Проверяем русский голос.",
    "GG Desktop 0.52.1 для Windows и macOS.",
    "1.",
    "Вторая фраза.",
  ]) {
    const wav = Buffer.from(
      await synthesizeSpeech(text, new AbortController().signal),
      "base64",
    );
    if (wav.toString("ascii", 0, 4) !== "RIFF" || wav.length < 10000) {
      throw new Error("Invalid speech audio");
    }
    console.log("WAV bytes", wav.length);
  }
  clearInterval(progress);
  process.exit(0);
} catch (error) {
  console.error(error);
  process.exit(1);
}
