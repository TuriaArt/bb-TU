import { describe, expect, it } from "vitest";
import {
  applyAttentionModeToPlacements,
  BENTO_ATTENTION_MODE_IDS,
  BENTO_ATTENTION_MODES,
  BUILTIN_OFFICE_WIDGET_CATALOG,
  BUILTIN_PROJECT_WIDGET_CATALOG,
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  matchAttentionModeCommand,
  type BentoTilePlacement,
  type BentoWidgetCatalogMeta,
} from "../src/bento.js";
import {
  defaultUiPreferences,
  parseUiPreferenceValue,
} from "../src/ui-preferences.js";

const OFFICE_WIDGETS_BY_ID = new Map<string, BentoWidgetCatalogMeta>(
  BUILTIN_OFFICE_WIDGET_CATALOG.map((meta) => [meta.id, meta]),
);

const PROJECT_WIDGETS_BY_ID = new Map<string, BentoWidgetCatalogMeta>(
  BUILTIN_PROJECT_WIDGET_CATALOG.map((meta) => [meta.id, meta]),
);

describe("bento attention modes", () => {
  it("registers all 5 modes and ui preference default", () => {
    expect(BENTO_ATTENTION_MODE_IDS).toEqual([
      "default",
      "triage",
      "focus",
      "review",
      "mobile-remote",
    ]);
    expect(BENTO_ATTENTION_MODES.map((m) => m.id)).toEqual([
      "default",
      "triage",
      "focus",
      "review",
      "mobile-remote",
    ]);
    expect(defaultUiPreferences["bento.attentionMode"]).toBe("default");
    expect(parseUiPreferenceValue("bento.attentionMode", "focus")).toEqual({
      success: true,
      value: "focus",
    });
    expect(
      parseUiPreferenceValue("bento.attentionMode", "invalid").success,
    ).toBe(false);
  });

  it("returns original placements untouched in default mode", () => {
    const original = DEFAULT_OFFICE_DEVICE_LAYOUTS.desktop;
    const snapshot = structuredClone(original);
    const projected = applyAttentionModeToPlacements({
      placements: original,
      mode: "default",
      scope: "office",
      device: "desktop",
      widgetsById: OFFICE_WIDGETS_BY_ID,
    });
    expect(projected).toEqual(snapshot);
    expect(original).toEqual(snapshot);
  });

  it("projects all 5 modes for office and project on desktop and mobile without mutating input", () => {
    const officeDesktop = DEFAULT_OFFICE_DEVICE_LAYOUTS.desktop;
    const officeMobile = DEFAULT_OFFICE_DEVICE_LAYOUTS.mobile;
    const projectDesktop = DEFAULT_PROJECT_DEVICE_LAYOUTS.desktop;
    const projectMobile = DEFAULT_PROJECT_DEVICE_LAYOUTS.mobile;

    const officeDesktopSnapshot = structuredClone(officeDesktop);
    const projectMobileSnapshot = structuredClone(projectMobile);

    for (const mode of BENTO_ATTENTION_MODE_IDS) {
      const resOfficeDesktop = applyAttentionModeToPlacements({
        placements: officeDesktop,
        mode,
        scope: "office",
        device: "desktop",
        widgetsById: OFFICE_WIDGETS_BY_ID,
      });
      expect(resOfficeDesktop.length).toBeGreaterThan(0);

      const resOfficeMobile = applyAttentionModeToPlacements({
        placements: officeMobile,
        mode,
        scope: "office",
        device: "mobile",
        widgetsById: OFFICE_WIDGETS_BY_ID,
      });
      expect(resOfficeMobile.length).toBeGreaterThan(0);
      for (const tile of resOfficeMobile) {
        expect(tile.w).toBeLessThanOrEqual(2);
      }

      const resProjectDesktop = applyAttentionModeToPlacements({
        placements: projectDesktop,
        mode,
        scope: "project",
        device: "desktop",
        widgetsById: PROJECT_WIDGETS_BY_ID,
      });
      expect(resProjectDesktop.length).toBeGreaterThan(0);

      const resProjectMobile = applyAttentionModeToPlacements({
        placements: projectMobile,
        mode,
        scope: "project",
        device: "mobile",
        widgetsById: PROJECT_WIDGETS_BY_ID,
      });
      expect(resProjectMobile.length).toBeGreaterThan(0);
    }

    expect(officeDesktop).toEqual(officeDesktopSnapshot);
    expect(projectMobile).toEqual(projectMobileSnapshot);
  });

  it("soft-projects missing key widgets and includes pinned artifacts in review mode", () => {
    const minimalOffice: BentoTilePlacement[] = [
      {
        id: "tile-1",
        widgetId: "office-recent",
        x: 1,
        y: 1,
        w: 4,
        h: 2,
        order: 0,
      },
      {
        id: "tile-pin",
        widgetId: "pinned-artifact:art-1",
        x: 5,
        y: 1,
        w: 4,
        h: 2,
        order: 1,
      },
    ];

    const triageProjected = applyAttentionModeToPlacements({
      placements: minimalOffice,
      mode: "triage",
      scope: "office",
      device: "desktop",
      widgetsById: OFFICE_WIDGETS_BY_ID,
    });
    expect(triageProjected.some((t) => t.widgetId === "office-briefing")).toBe(
      true,
    );
    expect(
      triageProjected.some((t) => t.id === "mode-triage-office-briefing"),
    ).toBe(true);

    const reviewProjected = applyAttentionModeToPlacements({
      placements: minimalOffice,
      mode: "review",
      scope: "office",
      device: "desktop",
      widgetsById: OFFICE_WIDGETS_BY_ID,
    });
    expect(
      reviewProjected.some((t) => t.widgetId === "pinned-artifact:art-1"),
    ).toBe(true);
    expect(reviewProjected.some((t) => t.widgetId === "office-recent")).toBe(
      true,
    );
  });

  it("never returns an empty board if no widgets match", () => {
    const customOnly: BentoTilePlacement[] = [
      {
        id: "custom-1",
        widgetId: "office-media-cover",
        x: 1,
        y: 1,
        w: 4,
        h: 2,
        order: 0,
      },
    ];
    const projected = applyAttentionModeToPlacements({
      placements: customOnly,
      mode: "focus",
      scope: "office",
      device: "desktop",
    });
    expect(projected).toEqual(customOnly);
  });

  it("matches explicit short voice/text mode commands without false positives on long prompts", () => {
    expect(matchAttentionModeCommand("утро")).toBe("triage");
    expect(matchAttentionModeCommand("Утро / Триаж!")).toBe("triage");
    expect(matchAttentionModeCommand("/mode triage")).toBe("triage");
    expect(matchAttentionModeCommand("включи фокус")).toBe("focus");
    expect(matchAttentionModeCommand("Глубокий фокус")).toBe("focus");
    expect(matchAttentionModeCommand("focus mode")).toBe("focus");
    expect(matchAttentionModeCommand("режим релиза")).toBe("review");
    expect(matchAttentionModeCommand("/mode review")).toBe("review");
    expect(matchAttentionModeCommand("Мобильный пульт")).toBe("mobile-remote");
    expect(matchAttentionModeCommand("обычный режим")).toBe("default");
    expect(matchAttentionModeCommand("сбрось режим.")).toBe("default");

    expect(
      matchAttentionModeCommand(
        "проверь баг в режиме фокуса и исправь тесты в файле app.tsx",
      ),
    ).toBeNull();
    expect(
      matchAttentionModeCommand(
        "Сделай ревью этого пулл-реквеста и напиши подробный отчёт по всем изменениям",
      ),
    ).toBeNull();
    expect(matchAttentionModeCommand("включи фокус?")).toBeNull();
    expect(matchAttentionModeCommand("")).toBeNull();
  });
});
