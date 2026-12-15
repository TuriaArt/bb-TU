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
      for (const text of ["Привет! Проверяем звук.", "Вторая фраза."]) {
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
  60000,
);
