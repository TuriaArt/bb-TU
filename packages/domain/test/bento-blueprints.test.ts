import { describe, expect, it } from "vitest";
import {
  buildBlueprintDeviceLayouts,
  BUILTIN_WORKSPACE_BLUEPRINTS,
  findBuiltinWorkspaceBlueprint,
  listBuiltinWorkspaceBlueprints,
  parseWorkspaceBlueprint,
} from "../src/bento/blueprints.js";
import { PROJECT_WIDGET_META_BY_ID } from "../src/bento/catalogs.js";

describe("bento workspace blueprints", () => {
  it("exposes 4 valid built-in blueprints", () => {
    const all = listBuiltinWorkspaceBlueprints();
    expect(all).toHaveLength(4);
    expect(all.map((bp) => bp.id)).toEqual([
      "fullstack-engineering",
      "product-ops",
      "design-studio",
      "research-radar",
    ]);

    for (const bp of BUILTIN_WORKSPACE_BLUEPRINTS) {
      expect(() => parseWorkspaceBlueprint(bp)).not.toThrow();
      expect(findBuiltinWorkspaceBlueprint(bp.id)).toEqual(bp);
    }

    const opsDispatcher = findBuiltinWorkspaceBlueprint("product-ops")?.roles.find(
      (role) => role.id === "ops-dispatcher",
    );
    expect(opsDispatcher?.providerId).toBe("bb-harness");
  });

  it("rejects invalid blueprint payloads with clear Zod errors", () => {
    expect(() =>
      parseWorkspaceBlueprint({
        id: "Invalid ID!",
        name: "",
        version: 2,
      }),
    ).toThrow(/Invalid workspace blueprint:/u);
  });

  it("builds 3-device layouts with extraWidgets and customWidgetId", () => {
    const base = findBuiltinWorkspaceBlueprint("fullstack-engineering")!;
    const extended = parseWorkspaceBlueprint({
      ...base,
      extraWidgets: [
        {
          widgetId: "project-notes",
          wDesktop: 4,
          h: 2,
          mobilePriority: 2,
        },
        {
          widgetId: "desktop-only-widget",
          wDesktop: 4,
          h: 1,
          mobilePriority: "hidden",
        },
      ],
    });

    const layouts = buildBlueprintDeviceLayouts(
      extended,
      PROJECT_WIDGET_META_BY_ID,
      { includeCustomWidgetId: "plugin:user-bento-widgets:sprint-pulse" },
    );

    expect(
      layouts.desktop.some((tile) => tile.widgetId === "project-notes"),
    ).toBe(true);
    expect(
      layouts.desktop.some(
        (tile) => tile.widgetId === "plugin:user-bento-widgets:sprint-pulse",
      ),
    ).toBe(true);
    expect(
      layouts.tablet.some(
        (tile) => tile.widgetId === "plugin:user-bento-widgets:sprint-pulse",
      ),
    ).toBe(true);
    expect(
      layouts.mobile.some(
        (tile) => tile.widgetId === "plugin:user-bento-widgets:sprint-pulse",
      ),
    ).toBe(true);
    expect(
      layouts.mobile.some((tile) => tile.widgetId === "desktop-only-widget"),
    ).toBe(false);
    expect(
      layouts.desktop.some((tile) => tile.widgetId === "desktop-only-widget"),
    ).toBe(true);
  });
});
