import { describe, expect, it } from "vitest";
import { parseFallbackModels, pickNextFallbackModel } from "./failover.js";

describe("parseFallbackModels", () => {
  it("parses model-id and providerId:model-id entries, trimming and deduplicating", () => {
    expect(
      parseFallbackModels(
        " gpt-4.1 , codex:gpt-5-mini , , gpt-4.1 , claude:claude-3-5-haiku , codex:gpt-5-mini ",
      ),
    ).toEqual([
      { providerId: null, model: "gpt-4.1" },
      { providerId: "codex", model: "gpt-5-mini" },
      { providerId: "claude", model: "claude-3-5-haiku" },
    ]);
  });

  it("ignores empty or malformed entries with empty model after colon", () => {
    expect(parseFallbackModels(" , : , codex: , :gpt-4o ")).toEqual([
      { providerId: null, model: "gpt-4o" },
    ]);
  });

  it("preserves colons inside model id after the first providerId colon", () => {
    expect(parseFallbackModels("ollama:llama3:8b")).toEqual([
      { providerId: "ollama", model: "llama3:8b" },
    ]);
  });
});

describe("pickNextFallbackModel", () => {
  const entries = parseFallbackModels(
    "codex:gpt-5-mini, claude:claude-3-5-haiku, gpt-4.1",
  );

  it("selects the first matching entry for providerId that is not current or tried", () => {
    expect(
      pickNextFallbackModel({
        entries,
        providerId: "codex",
        currentModel: "gpt-5",
        triedModels: [],
      }),
    ).toBe("gpt-5-mini");
  });

  it("skips currentModel and already triedModels", () => {
    expect(
      pickNextFallbackModel({
        entries,
        providerId: "codex",
        currentModel: "gpt-5-mini",
        triedModels: [],
      }),
    ).toBe("gpt-4.1");

    expect(
      pickNextFallbackModel({
        entries,
        providerId: "codex",
        currentModel: "gpt-5",
        triedModels: ["gpt-5-mini"],
      }),
    ).toBe("gpt-4.1");
  });

  it("skips provider-scoped entries when providerId is null or different", () => {
    expect(
      pickNextFallbackModel({
        entries,
        providerId: null,
        currentModel: null,
        triedModels: [],
      }),
    ).toBe("gpt-4.1");
  });

  it("returns null when all eligible models are exhausted", () => {
    expect(
      pickNextFallbackModel({
        entries,
        providerId: "claude",
        currentModel: "claude-3-5-haiku",
        triedModels: ["gpt-4.1"],
      }),
    ).toBeNull();
  });
});
