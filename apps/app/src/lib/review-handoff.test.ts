import { describe, expect, it } from "vitest";
import {
  buildReviewFollowUpDraft,
  buildReviewFollowUpPrompt,
  stripLeadingThreadReviewCommand,
  THREAD_REVIEW_COMMAND_SUGGESTION,
} from "./review-handoff";

describe("review-handoff", () => {
  it("builds a thorough blast-radius review prompt for a whole session or a specific message wave", () => {
    const whole = buildReviewFollowUpPrompt();
    expect(whole).toContain("НЕ продолжать разработку");
    expect(whole).toContain("blast radius");
    expect(whole).toContain("oxlint");
    expect(whole).toContain("Блокеры → Высокий → Средний → Мелочи");

    const wave = buildReviewFollowUpPrompt({
      sourceThreadId: "thr_abc123",
      messageSeq: 42,
      userFocus: "проверь Windows",
    });
    expect(wave).toContain("@thread:thr_abc123#msg=42");
    expect(wave).toContain("Дополнительный фокус от меня: проверь Windows");
  });

  it("strips a leading /review builtin command mention and preserves trailing focus text", () => {
    const stripped = stripLeadingThreadReviewCommand({
      text: "/review проверь утечки",
      mentions: [
        {
          start: 0,
          end: 7,
          resource: {
            kind: "command",
            trigger: "/",
            name: THREAD_REVIEW_COMMAND_SUGGESTION.name,
            source: "command",
            origin: "builtin",
            label: "/review",
            argumentHint: "[focus]",
          },
        },
      ],
      attachments: [],
    });

    expect(stripped).toEqual({
      text: "проверь утечки",
      mentions: [],
      attachments: [],
    });

    const draft = buildReviewFollowUpDraft(stripped ?? undefined);
    expect(draft.text).toContain("проверь утечки");
  });

  it("preserves baseDraft mentions and shifts their offsets into the focus block", () => {
    const rawText = "  проверь @server.ts и @app.tsx  ";
    const firstStart = rawText.indexOf("@server.ts");
    const firstEnd = firstStart + "@server.ts".length;
    const secondStart = rawText.indexOf("@app.tsx");
    const secondEnd = secondStart + "@app.tsx".length;

    const draft = buildReviewFollowUpDraft(
      {
        text: rawText,
        mentions: [
          {
            start: firstStart,
            end: firstEnd,
            resource: {
              kind: "path",
              source: "workspace",
              entryKind: "file",
              path: "plugins/office-preview/server.ts",
              label: "@server.ts",
            },
          },
          {
            start: secondStart,
            end: secondEnd,
            resource: {
              kind: "path",
              source: "workspace",
              entryKind: "file",
              path: "plugins/office-preview/app.tsx",
              label: "@app.tsx",
            },
          },
        ],
        attachments: [],
      },
      { sourceThreadId: "thr_123", messageSeq: 7 },
    );

    expect(draft.mentions).toHaveLength(2);
    expect(draft.text.slice(draft.mentions[0]!.start, draft.mentions[0]!.end)).toBe(
      "@server.ts",
    );
    expect(draft.text.slice(draft.mentions[1]!.start, draft.mentions[1]!.end)).toBe(
      "@app.tsx",
    );
  });
});
