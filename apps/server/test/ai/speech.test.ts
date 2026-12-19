import { expect, it } from "vitest";
import { withTestHarness } from "../helpers/test-app.js";

function request(text: string) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  };
}
it("rejects empty or oversized phrases before starting Python", async () => {
  await withTestHarness({}, async ({ app }) => {
    for (const text of ["   ", "а".repeat(321)]) {
      const response = await app.request(
        "/api/v1/system/speech",
        request(text),
      );
      expect(response.status).toBe(400);
    }
  });
});
it.runIf(process.env.BB_TEST_SILERO === "1")(
  "serves real Russian WAV audio twice",
  async () => {
    await withTestHarness({}, async ({ app }) => {
      const unsupported = await app.request(
        "/api/v1/system/speech",
        request("🔊"),
      );
      expect(unsupported.status).toBe(422);
      for (const text of [
        "Привет! Проверяем звук.",
        "GG Desktop",
        "0.52.1",
        "Привет, Windows!",
        "Как установить GG на Mac?",
        "1.",
        "209 МБ",
        "Вторая фраза.",
      ]) {
        const response = await app.request(
          "/api/v1/system/speech",
          request(text),
        );
        expect(response.status).toBe(200);
        const body = await response.json();
        const wav = Buffer.from(body.audio, "base64");
        expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
        expect(wav.length).toBeGreaterThan(10000);
      }
    });
  },
  120000,
);

it.runIf(
  process.env.BB_TEST_SILERO === "1" &&
    process.env.BB_TTS_PYTHON?.endsWith("/gg-python"),
)("coordinates two playback owners without sending text", async () => {
  await withTestHarness({}, async ({ app }) => {
    async function owner(claim: boolean) {
      const response = await app.request("/api/v1/system/speech-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ start: false, claim }),
      });
      expect(response.status).toBe(200);
      return (await response.json()).owner;
    }
    const a = await owner(true);
    expect(a).toMatch(/^[a-f0-9-]{36}$/);
    expect(await owner(false)).toBe(a);
    const b = await owner(true);
    expect(b).not.toBe(a);
    expect(await owner(false)).toBe(b);
  });
});
