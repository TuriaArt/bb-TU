import { Argument, Command, Option } from "commander";
import {
  addWidgetToScopeLayouts,
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  BENTO_ATTENTION_MODE_IDS,
  BENTO_ATTENTION_MODES,
  bentoAttentionModeSchema,
  BENTO_DEVICE_PROFILES,
  BENTO_NOTES_ITEM_TEXT_MAX_LENGTH,
  BENTO_NOTES_MAX_ITEMS,
  BENTO_NOTES_TEXT_MAX_LENGTH,
  buildPluginBentoWidgetCatalogMeta,
  buildProjectPresetDeviceLayouts,
  BUILTIN_OFFICE_WIDGET_CATALOG,
  BUILTIN_PROJECT_WIDGET_CATALOG,
  clampTileCols,
  clampTileRows,
  clampTileX,
  clampTileY,
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  getBentoAttentionModeSpec,
  getColsForDevice,
  getProjectScopeKey,
  hydratePlacements2D,
  normalizeScopeDeviceLayouts,
  OFFICE_SCOPE_KEY,
  removeTileFromScopeLayouts,
  type BentoDeviceLayoutsMap,
  type BentoDeviceProfile,
  type BentoLayoutState,
  type BentoMobilePriority,
  type BentoPluginCatalogSource,
  type BentoProjectPresetId,
  type BentoScopeLayouts,
  type BentoTilePlacement,
  type BentoWidgetCatalogMeta,
} from "@bb/domain/bento";
import type { UiPreferenceKey, UiPreferenceValue } from "@bb/domain";
import { BbHttpError, type BbSdk } from "@bb/sdk";
import { z } from "zod";
import { registerBentoBlueprintCommands } from "./bento-blueprints.js";
import { action } from "../action.js";
import { createCliBbSdk } from "../client.js";
import { outputJson, type JsonOutputOptions } from "../command-result.js";
import type { ContextSnapshot } from "../context-env.js";
import { columnWidths, printBorderlessTable, truncateCell } from "../table.js";
import { resolveBbCliVersion } from "../version.js";

type BentoDeviceTarget = BentoDeviceProfile | "all";

interface BentoScopeOptions extends JsonOutputOptions {
  scope?: string;
  project?: string;
}

interface BentoDeviceQueryOptions extends BentoScopeOptions {
  device: BentoDeviceTarget;
}

interface BentoLayoutAddOptions extends BentoDeviceQueryOptions {
  widget: string;
  w?: number;
  h?: number;
  x?: number;
  y?: number;
  force?: boolean;
}

interface BentoLayoutRemoveOptions extends BentoDeviceQueryOptions {
  widget?: string;
  tile?: string;
}

interface BentoLayoutSetOptions extends BentoScopeOptions {
  device: BentoDeviceProfile;
  tiles: string;
  autoLayout?: boolean;
}

interface BentoInitExtensionsOptions extends JsonOutputOptions {
  dir?: string;
  install?: boolean;
  syncTypes?: boolean;
}

export interface BentoWidgetCatalogListItem extends BentoWidgetCatalogMeta {
  source: "builtin" | "plugin" | "plugin-auto";
}

interface BentoChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

interface BentoScopeNotesState {
  mode: "checklist" | "note";
  noteText: string;
  items: BentoChecklistItem[];
}

const DEFAULT_NOTES_STATE: BentoScopeNotesState = {
  mode: "checklist",
  noteText: "",
  items: [],
};

const tilesInputSchema = z
  .array(
    z.object({
      tileId: z.string().min(1).optional(),
      id: z.string().min(1).optional(),
      widgetId: z.string().min(1),
      x: z.number().int().min(1).optional(),
      y: z.number().int().min(1).optional(),
      w: z.number().int().min(1),
      h: z.number().int().min(1),
    }),
  )
  .max(64);

function parsePositiveIntOption(value: string, name: string): number {
  const num = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(num) || num < 1 || String(num) !== value.trim()) {
    throw new Error(`${name} must be a positive integer, got '${value}'.`);
  }
  return num;
}

function resolveScope(
  opts: BentoScopeOptions,
  getContext: () => ContextSnapshot,
): { scopeKey: string; scope: "office" | "project"; projectId?: string } {
  if (opts.scope && opts.project) {
    throw new Error("Pass either --scope or --project, not both.");
  }
  if (opts.project !== undefined) {
    const projectId =
      opts.project === "current" ? getContext().projectId : opts.project.trim();
    if (!projectId) {
      throw new Error("No project id found. Pass --project <id>.");
    }
    return {
      scopeKey: getProjectScopeKey(projectId),
      scope: "project",
      projectId,
    };
  }
  const rawScope = opts.scope?.trim();
  if (!rawScope || rawScope === OFFICE_SCOPE_KEY) {
    return { scopeKey: OFFICE_SCOPE_KEY, scope: "office" };
  }
  if (rawScope.startsWith("project:")) {
    const projectId = rawScope.slice("project:".length).trim();
    if (!projectId) {
      throw new Error(`Invalid scope '${rawScope}'. Expected project:<id>.`);
    }
    return { scopeKey: rawScope, scope: "project", projectId };
  }
  throw new Error(
    `Invalid scope '${rawScope}'. Expected 'office' or 'project:<id>'.`,
  );
}

export function resolvePresetProjectId(
  opts: { project?: string },
  getContext: () => ContextSnapshot,
): string {
  const candidate =
    opts.project !== undefined && opts.project !== "current"
      ? opts.project.trim()
      : getContext().projectId;
  if (!candidate) {
    throw new Error(
      "Missing project id for preset. Pass --project <id> or run inside a project thread.",
    );
  }
  return candidate;
}

function isUiPreferenceConflict(error: unknown): boolean {
  return error instanceof BbHttpError && error.status === 409;
}

export async function updateUiPreference<Key extends UiPreferenceKey>(
  sdk: BbSdk,
  key: Key,
  updater: (current: UiPreferenceValue<Key>) => UiPreferenceValue<Key>,
): Promise<UiPreferenceValue<Key>> {
  const attempt = async () => {
    const { preferences } = await sdk.system.uiPreferences.list();
    const entry = preferences[key];
    const nextValue = updater(entry.value as UiPreferenceValue<Key>);
    const saved = await sdk.system.uiPreferences.set({
      expectedRevision: entry.revision,
      key,
      value: nextValue,
    });
    return saved.value as UiPreferenceValue<Key>;
  };

  try {
    return await attempt();
  } catch (error) {
    if (!isUiPreferenceConflict(error)) throw error;
    return await attempt();
  }
}

export async function loadScopeCatalog(
  sdk: BbSdk,
  resolved: { scope: "office" | "project"; projectId?: string },
): Promise<{
  items: BentoWidgetCatalogListItem[];
  byId: Map<string, BentoWidgetCatalogListItem>;
  defaultLayouts: BentoDeviceLayoutsMap;
}> {
  const builtin: BentoWidgetCatalogListItem[] = (
    resolved.scope === "office"
      ? BUILTIN_OFFICE_WIDGET_CATALOG
      : BUILTIN_PROJECT_WIDGET_CATALOG
  ).map((item) => ({
    ...item,
    source: "builtin",
  }));

  const defaultLayouts =
    resolved.scope === "office"
      ? DEFAULT_OFFICE_DEVICE_LAYOUTS
      : DEFAULT_PROJECT_DEVICE_LAYOUTS;

  const { plugins } = await sdk.plugins.list();
  const pluginSources: BentoPluginCatalogSource[] = [];

  for (const plugin of plugins) {
    if (!plugin.enabled) continue;
    const bundle = plugin.app.bundle;
    if (bundle === null || !bundle.compatible) continue;
    pluginSources.push({
      pluginId: plugin.id,
      pluginLabel: plugin.name ?? plugin.id,
      ...(plugin.icon ? { pluginIcon: plugin.icon } : {}),
      ...(bundle.bentoWidgets ? { bentoWidgets: bundle.bentoWidgets } : {}),
      ...(bundle.navPanels ? { navPanels: bundle.navPanels } : {}),
    });
  }

  const pluginItems: BentoWidgetCatalogListItem[] =
    buildPluginBentoWidgetCatalogMeta({
      scope: resolved.scope,
      ...(resolved.projectId !== undefined
        ? { projectId: resolved.projectId }
        : {}),
      plugins: pluginSources,
    });

  const items = [...builtin, ...pluginItems];
  const byId = new Map(items.map((item) => [item.id, item]));
  return { items, byId, defaultLayouts };
}

function asSizingOnlyMap(
  byId: ReadonlyMap<string, BentoWidgetCatalogListItem>,
): ReadonlyMap<string, { minCols: number; minRows: number }> {
  const result = new Map<string, { minCols: number; minRows: number }>();
  for (const [id, meta] of byId) {
    result.set(id, {
      minCols: meta.minCols ?? 1,
      minRows: meta.minRows ?? 1,
    });
  }
  return result;
}

function formatPriority(priority?: BentoMobilePriority): string {
  if (priority === undefined) return "3";
  return String(priority);
}

function printPlacements(
  scopeKey: string,
  layouts: BentoDeviceLayoutsMap,
  deviceTarget: BentoDeviceTarget,
): void {
  const devices: BentoDeviceProfile[] =
    deviceTarget === "all" ? ["desktop", "tablet", "mobile"] : [deviceTarget];
  console.log(`Scope: ${scopeKey}`);
  for (const device of devices) {
    console.log("");
    console.log(`${device} (${getColsForDevice(device)} cols):`);
    const list = layouts[device];
    if (list.length === 0) {
      console.log("  (empty)");
      continue;
    }
    const rows = list.map((tile) => [
      tile.id,
      tile.widgetId,
      `${tile.x},${tile.y}`,
      `${tile.w}x${tile.h}`,
    ]);
    printBorderlessTable(
      {
        head: ["Tile ID", "Widget ID", "Pos", "Size"],
        colWidths: columnWidths(rows, [12, 22, 6, 6]),
        trimTrailingWhitespace: true,
      },
      rows,
    );
  }
}

function defaultNotes(
  value: BentoScopeNotesState | undefined,
): BentoScopeNotesState {
  if (!value) return { ...DEFAULT_NOTES_STATE, items: [] };
  return {
    mode: value.mode === "note" ? "note" : "checklist",
    noteText: typeof value.noteText === "string" ? value.noteText : "",
    items: Array.isArray(value.items) ? value.items : [],
  };
}

function printNotes(scopeKey: string, state: BentoScopeNotesState): void {
  console.log(`Notes (${scopeKey}, mode=${state.mode}):`);
  if (state.items.length === 0) {
    console.log("  Checklist: (empty)");
  } else {
    for (const [index, item] of state.items.entries()) {
      const box = item.done ? "[x]" : "[ ]";
      console.log(`  ${index + 1}. ${box} ${item.text} (${item.id})`);
    }
  }
  if (state.noteText.trim().length > 0) {
    console.log("");
    console.log("Text:");
    console.log(state.noteText);
  }
}

function deviceOption(
  description = "Target device profile: all, desktop, tablet, or mobile",
  defaultValue: BentoDeviceTarget = "all",
): Option {
  return new Option("--device <device>", description)
    .choices(["all", "desktop", "tablet", "mobile"])
    .default(defaultValue);
}

export function registerBentoCommands(
  program: Command,
  getUrl: () => string,
  getContext: () => ContextSnapshot,
): void {
  const bento = program
    .command("bento")
    .description(
      "Manage 3-device Bento layouts, widgets, notes, and local extensions",
    );

  bento
    .command("widgets")
    .description("List available built-in and plugin Bento widgets for a scope")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoScopeOptions) => {
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const { items } = await loadScopeCatalog(sdk, resolved);
        const payload = { scopeKey: resolved.scopeKey, widgets: items };
        if (outputJson(opts, payload)) return;
        const rows = items.map((item) => [
          item.id,
          truncateCell(item.title, 24),
          item.source,
          formatPriority(item.mobilePriority),
          item.mobileSize
            ? `${item.mobileSize[0]}x${item.mobileSize[1]}`
            : "auto",
          truncateCell(item.description ?? "", 40),
        ]);
        printBorderlessTable(
          {
            head: [
              "ID",
              "Title",
              "Source",
              "MobilePrio",
              "MobSize",
              "Description",
            ],
            colWidths: columnWidths(rows, [22, 16, 11, 10, 8, 24]),
            trimTrailingWhitespace: true,
          },
          rows,
        );
      }),
    );

  const layout = bento
    .command("layout")
    .description("Inspect and modify 3-device Bento grid layouts");

  layout
    .command("show")
    .description(
      "Show normalized Bento layouts for desktop, tablet, and mobile",
    )
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .addOption(deviceOption())
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoDeviceQueryOptions) => {
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const [{ byId, defaultLayouts }, { preferences }] = await Promise.all([
          loadScopeCatalog(sdk, resolved),
          sdk.system.uiPreferences.list(),
        ]);
        const layoutMap = preferences["bento.layouts"]
          .value as BentoLayoutState;
        const normalized = normalizeScopeDeviceLayouts(
          layoutMap[resolved.scopeKey],
          defaultLayouts,
          byId,
        );
        const payload =
          opts.device === "all"
            ? { scopeKey: resolved.scopeKey, layouts: normalized }
            : {
                scopeKey: resolved.scopeKey,
                device: opts.device,
                placements: normalized[opts.device],
              };
        if (outputJson(opts, payload)) return;
        printPlacements(resolved.scopeKey, normalized, opts.device);
      }),
    );

  layout
    .command("add")
    .description("Add a widget tile to one or all 3 device Bento layouts")
    .requiredOption("--widget <id>", "Widget ID from `bb bento widgets`")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .addOption(
      deviceOption("Target device: all, desktop, tablet, or mobile", "all"),
    )
    .option("--w <n>", "Tile width in grid columns", (v: string) =>
      parsePositiveIntOption(v, "--w"),
    )
    .option("--h <n>", "Tile height in grid rows", (v: string) =>
      parsePositiveIntOption(v, "--h"),
    )
    .option("--x <n>", "1-based X grid column", (v: string) =>
      parsePositiveIntOption(v, "--x"),
    )
    .option("--y <n>", "1-based Y grid row", (v: string) =>
      parsePositiveIntOption(v, "--y"),
    )
    .option(
      "--force",
      "Allow adding a widget ID not currently in scope catalog",
    )
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoLayoutAddOptions) => {
        if (
          opts.device === "all" &&
          (opts.x !== undefined || opts.y !== undefined)
        ) {
          throw new Error(
            "--x and --y require a single --device (desktop, tablet, or mobile), not 'all'.",
          );
        }
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const { byId, defaultLayouts } = await loadScopeCatalog(sdk, resolved);
        if (!opts.force && !byId.has(opts.widget)) {
          throw new Error(
            `Unknown widget '${opts.widget}' for scope '${resolved.scopeKey}'. Run 'bb bento widgets' or pass --force.`,
          );
        }

        let updatedScope: BentoScopeLayouts = {};
        await updateUiPreference(sdk, "bento.layouts", (current) => {
          const map = current as BentoLayoutState;
          updatedScope = addWidgetToScopeLayouts(
            map[resolved.scopeKey],
            defaultLayouts,
            byId,
            opts.widget,
            {
              device: opts.device,
              ...(opts.w !== undefined ? { w: opts.w } : {}),
              ...(opts.h !== undefined ? { h: opts.h } : {}),
              ...(opts.x !== undefined ? { x: opts.x } : {}),
              ...(opts.y !== undefined ? { y: opts.y } : {}),
            },
          );
          return {
            ...map,
            [resolved.scopeKey]: updatedScope,
          };
        });

        const normalized = normalizeScopeDeviceLayouts(
          updatedScope,
          defaultLayouts,
          byId,
        );
        const payload = { scopeKey: resolved.scopeKey, layouts: normalized };
        if (outputJson(opts, payload)) return;
        printPlacements(resolved.scopeKey, normalized, opts.device);
      }),
    );

  layout
    .command("remove")
    .description(
      "Remove tile(s) by widget ID or tile ID from one or all devices",
    )
    .option("--widget <id>", "Widget ID to remove")
    .option("--tile <id>", "Specific tile ID to remove")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .addOption(deviceOption())
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoLayoutRemoveOptions) => {
        if (!opts.widget && !opts.tile) {
          throw new Error("Pass --widget <id> or --tile <id>.");
        }
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const { byId, defaultLayouts } = await loadScopeCatalog(sdk, resolved);

        let updatedScope: BentoScopeLayouts = {};
        await updateUiPreference(sdk, "bento.layouts", (current) => {
          const map = current as BentoLayoutState;
          updatedScope = removeTileFromScopeLayouts(
            map[resolved.scopeKey],
            defaultLayouts,
            byId,
            {
              ...(opts.tile !== undefined ? { tileId: opts.tile } : {}),
              ...(opts.widget !== undefined ? { widgetId: opts.widget } : {}),
            },
            opts.device,
          );
          return {
            ...map,
            [resolved.scopeKey]: updatedScope,
          };
        });

        const normalized = normalizeScopeDeviceLayouts(
          updatedScope,
          defaultLayouts,
          byId,
        );
        const payload = { scopeKey: resolved.scopeKey, layouts: normalized };
        if (outputJson(opts, payload)) return;
        printPlacements(resolved.scopeKey, normalized, opts.device);
      }),
    );

  layout
    .command("set")
    .description("Replace placements for one device profile from a JSON array")
    .addOption(
      new Option(
        "--device <device>",
        "Single device profile to replace: desktop, tablet, or mobile",
      )
        .choices(["desktop", "tablet", "mobile"])
        .makeOptionMandatory(true),
    )
    .requiredOption(
      "--tiles <json>",
      "JSON array of tiles: [{ widgetId, w, h, x?, y?, tileId? }]",
    )
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--auto-layout", "Pack tiles automatically after parsing")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoLayoutSetOptions) => {
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(opts.tiles);
        } catch {
          throw new Error("--tiles must be valid JSON.");
        }
        const parsedTiles = tilesInputSchema.parse(parsedJson);
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const { byId, defaultLayouts } = await loadScopeCatalog(sdk, resolved);
        const cols = getColsForDevice(opts.device);

        const mapped: BentoTilePlacement[] = parsedTiles.map((tile, index) => {
          const meta = byId.get(tile.widgetId);
          const minCols = Math.min(meta?.minCols ?? 1, cols);
          const minRows = meta?.minRows ?? 1;
          const clampedW = clampTileCols(tile.w, cols, minCols);
          const clampedH = clampTileRows(tile.h, minRows);
          return {
            id: tile.tileId ?? tile.id ?? `tile-${tile.widgetId}-${index}`,
            widgetId: tile.widgetId,
            w: clampedW,
            h: clampedH,
            order: index,
            ...(tile.x !== undefined
              ? { x: clampTileX(tile.x, clampedW, cols) }
              : {}),
            ...(tile.y !== undefined ? { y: clampTileY(tile.y) } : {}),
          };
        });

        const nextDevicePlacements = opts.autoLayout
          ? opts.device === "mobile"
            ? autoLayoutMobileByPriority(mapped, byId, {
                byPriority: true,
                preserveSizes: true,
              })
            : autoLayoutPlacements(mapped, asSizingOnlyMap(byId), cols)
          : hydratePlacements2D(mapped, cols);

        let updatedScope: BentoScopeLayouts = {};
        await updateUiPreference(sdk, "bento.layouts", (current) => {
          const map = current as BentoLayoutState;
          const normalized = normalizeScopeDeviceLayouts(
            map[resolved.scopeKey],
            defaultLayouts,
            byId,
          );
          updatedScope = {
            gridVersion: 2,
            mobile: normalized.mobile,
            tablet: normalized.tablet,
            desktop: normalized.desktop,
            [opts.device]: nextDevicePlacements,
          };
          return {
            ...map,
            [resolved.scopeKey]: updatedScope,
          };
        });

        const normalized = normalizeScopeDeviceLayouts(
          updatedScope,
          defaultLayouts,
          byId,
        );
        const payload = {
          scopeKey: resolved.scopeKey,
          device: opts.device,
          placements: normalized[opts.device],
        };
        if (outputJson(opts, payload)) return;
        printPlacements(resolved.scopeKey, normalized, opts.device);
      }),
    );

  layout
    .command("auto-layout")
    .description(
      "Auto-pack placements (uses mobile priority ordering on phone)",
    )
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .addOption(deviceOption())
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoDeviceQueryOptions) => {
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const { byId, defaultLayouts } = await loadScopeCatalog(sdk, resolved);
        const sizingMap = asSizingOnlyMap(byId);
        const devices: readonly BentoDeviceProfile[] =
          opts.device === "all" ? BENTO_DEVICE_PROFILES : [opts.device];

        let updatedScope: BentoScopeLayouts = {};
        await updateUiPreference(sdk, "bento.layouts", (current) => {
          const map = current as BentoLayoutState;
          const normalized = normalizeScopeDeviceLayouts(
            map[resolved.scopeKey],
            defaultLayouts,
            byId,
          );
          const next: BentoDeviceLayoutsMap = {
            gridVersion: 2,
            mobile: normalized.mobile,
            tablet: normalized.tablet,
            desktop: normalized.desktop,
          };
          for (const device of devices) {
            next[device] =
              device === "mobile"
                ? autoLayoutMobileByPriority(normalized.mobile, byId, {
                    byPriority: true,
                    preserveSizes: false,
                  })
                : autoLayoutPlacements(
                    normalized[device],
                    sizingMap,
                    getColsForDevice(device),
                  );
          }
          updatedScope = next;
          return {
            ...map,
            [resolved.scopeKey]: updatedScope,
          };
        });

        const normalized = normalizeScopeDeviceLayouts(
          updatedScope,
          defaultLayouts,
          byId,
        );
        const payload = { scopeKey: resolved.scopeKey, layouts: normalized };
        if (outputJson(opts, payload)) return;
        printPlacements(resolved.scopeKey, normalized, opts.device);
      }),
    );

  layout
    .command("preset")
    .description("Apply a named 3-device preset to a project Bento board")
    .addArgument(
      new Argument(
        "<preset>",
        "Preset id: code, ops, studio, or hybrid",
      ).choices(["code", "ops", "studio", "hybrid"]),
    )
    .option("--project <id>", "Project ID (defaults to current thread project)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(
        async (
          preset: BentoProjectPresetId,
          opts: JsonOutputOptions & { project?: string },
        ) => {
          const projectId = resolvePresetProjectId(opts, getContext);
          const scopeKey = getProjectScopeKey(projectId);
          const sdk = createCliBbSdk(getUrl());
          const { byId } = await loadScopeCatalog(sdk, {
            scope: "project",
            projectId,
          });
          const presetLayouts = buildProjectPresetDeviceLayouts(preset, byId);

          await updateUiPreference(sdk, "bento.layouts", (current) => ({
            ...(current as BentoLayoutState),
            [scopeKey]: presetLayouts,
          }));
          await updateUiPreference(sdk, "bento.projectPresets", (current) => ({
            ...(current as Record<string, BentoProjectPresetId>),
            [projectId]: preset,
          }));

          const payload = {
            scopeKey,
            projectId,
            preset,
            layouts: presetLayouts,
          };
          if (outputJson(opts, payload)) return;
          printPlacements(scopeKey, presetLayouts, "all");
        },
      ),
    );

  const notes = bento
    .command("notes")
    .description("Read and update server-synced Bento notes & checklists");

  notes
    .command("show")
    .description("Show notes and checklist items for a scope")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoScopeOptions) => {
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const { preferences } = await sdk.system.uiPreferences.list();
        const notesMap = preferences["bento.notes"].value as Record<
          string,
          BentoScopeNotesState
        >;
        const state = defaultNotes(notesMap[resolved.scopeKey]);
        const payload = { scopeKey: resolved.scopeKey, notes: state };
        if (outputJson(opts, payload)) return;
        printNotes(resolved.scopeKey, state);
      }),
    );

  notes
    .command("add <text>")
    .description("Append a checklist item to the scope's Bento notes widget")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (text: string, opts: BentoScopeOptions) => {
        const trimmed = text.trim();
        if (!trimmed) {
          throw new Error("Checklist item text must be non-empty.");
        }
        if (trimmed.length > BENTO_NOTES_ITEM_TEXT_MAX_LENGTH) {
          throw new Error(
            `Checklist item text must be at most ${BENTO_NOTES_ITEM_TEXT_MAX_LENGTH} characters.`,
          );
        }
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        let nextState = defaultNotes(undefined);
        await updateUiPreference(sdk, "bento.notes", (current) => {
          const map = current as Record<string, BentoScopeNotesState>;
          const prev = defaultNotes(map[resolved.scopeKey]);
          if (prev.items.length >= BENTO_NOTES_MAX_ITEMS) {
            throw new Error(
              `Cannot exceed ${BENTO_NOTES_MAX_ITEMS} checklist items.`,
            );
          }
          nextState = {
            ...prev,
            mode: "checklist",
            items: [
              ...prev.items,
              {
                id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                text: trimmed,
                done: false,
              },
            ],
          };
          return { ...map, [resolved.scopeKey]: nextState };
        });
        const payload = { scopeKey: resolved.scopeKey, notes: nextState };
        if (outputJson(opts, payload)) return;
        printNotes(resolved.scopeKey, nextState);
      }),
    );

  notes
    .command("toggle <idOrIndex>")
    .description(
      "Toggle completion state of a checklist item by id or 1-based index",
    )
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (idOrIndex: string, opts: BentoScopeOptions) => {
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        let nextState = defaultNotes(undefined);
        await updateUiPreference(sdk, "bento.notes", (current) => {
          const map = current as Record<string, BentoScopeNotesState>;
          const prev = defaultNotes(map[resolved.scopeKey]);
          const parsedIndex = /^\d+$/u.test(idOrIndex)
            ? Number.parseInt(idOrIndex, 10) - 1
            : -1;
          const targetIdx = prev.items.findIndex(
            (item, idx) => item.id === idOrIndex || idx === parsedIndex,
          );
          if (targetIdx === -1) {
            throw new Error(
              `No checklist item matching '${idOrIndex}' in ${resolved.scopeKey}.`,
            );
          }
          nextState = {
            ...prev,
            items: prev.items.map((item, idx) =>
              idx === targetIdx ? { ...item, done: !item.done } : item,
            ),
          };
          return { ...map, [resolved.scopeKey]: nextState };
        });
        const payload = { scopeKey: resolved.scopeKey, notes: nextState };
        if (outputJson(opts, payload)) return;
        printNotes(resolved.scopeKey, nextState);
      }),
    );

  notes
    .command("set-text <text>")
    .description("Replace the freeform note text for a scope")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (text: string, opts: BentoScopeOptions) => {
        if (text.length > BENTO_NOTES_TEXT_MAX_LENGTH) {
          throw new Error(
            `Note text must be at most ${BENTO_NOTES_TEXT_MAX_LENGTH} characters.`,
          );
        }
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        let nextState = defaultNotes(undefined);
        await updateUiPreference(sdk, "bento.notes", (current) => {
          const map = current as Record<string, BentoScopeNotesState>;
          const prev = defaultNotes(map[resolved.scopeKey]);
          nextState = {
            ...prev,
            mode: "note",
            noteText: text,
          };
          return { ...map, [resolved.scopeKey]: nextState };
        });
        const payload = { scopeKey: resolved.scopeKey, notes: nextState };
        if (outputJson(opts, payload)) return;
        printNotes(resolved.scopeKey, nextState);
      }),
    );

  notes
    .command("clear")
    .description("Clear all checklist items and freeform text for a scope")
    .option("--scope <scope>", "Target scope ('office' or 'project:<id>')")
    .option("--project <id>", "Project ID (shorthand for --scope project:<id>)")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoScopeOptions) => {
        const resolved = resolveScope(opts, getContext);
        const sdk = createCliBbSdk(getUrl());
        const nextState = { ...DEFAULT_NOTES_STATE, items: [] };
        await updateUiPreference(sdk, "bento.notes", (current) => ({
          ...(current as Record<string, BentoScopeNotesState>),
          [resolved.scopeKey]: nextState,
        }));
        const payload = { scopeKey: resolved.scopeKey, notes: nextState };
        if (outputJson(opts, payload)) return;
        printNotes(resolved.scopeKey, nextState);
      }),
    );

  bento
    .command("init-extensions")
    .description(
      "Scaffold or refresh the local ~/.bb/bento-widgets self-extension plugin",
    )
    .option("--dir <path>", "Target extension plugin directory")
    .option("--install", "Build and install/reload the extension plugin on BB")
    .option(
      "--sync-types",
      "Only refresh bundled GG SDK declarations and zod link",
    )
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: BentoInitExtensionsOptions) => {
        const { initBentoExtensions } = await import("./bento-extensions.js");
        const result = await initBentoExtensions({
          ...(opts.dir !== undefined ? { dir: opts.dir } : {}),
          ...(opts.install ? { install: true, serverUrl: getUrl() } : {}),
          ...(opts.syncTypes ? { syncTypes: true } : {}),
          bbVersion: resolveBbCliVersion(),
        });
        if (outputJson(opts, result)) return;
        console.log(`Directory: ${result.dir}`);
        console.log(`Plugin ID: ${result.pluginId}`);
        if (result.createdFiles.length > 0) {
          console.log(`Created: ${result.createdFiles.join(", ")}`);
        }
        if (result.typesSynced) {
          console.log("Synced SDK types and zod link.");
        }
        if (result.installed) {
          console.log(`Installed/reloaded ${result.pluginId} successfully.`);
        }
      }),
    );

  registerBentoBlueprintCommands(bento, getUrl, getContext);

  const modeCmd = bento
    .command("mode")
    .description(
      "Inspect or switch non-destructive Bento attention modes (default, triage, focus, review, mobile-remote)",
    );

  modeCmd
    .command("list")
    .description("List available Bento attention modes")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: JsonOutputOptions) => {
        const modes = BENTO_ATTENTION_MODES.map((spec) => ({
          id: spec.id,
          label: spec.label,
          shortLabel: spec.shortLabel,
          shortcut: `Alt+Shift+${spec.shortcutDigit}`,
          description: spec.description,
        }));
        if (outputJson(opts, { modes })) return;
        const rows = modes.map((m) => [
          m.id,
          m.label,
          m.shortcut,
          truncateCell(m.description, 56),
        ]);
        printBorderlessTable(
          {
            head: ["MODE", "LABEL", "HOTKEY", "DESCRIPTION"],
            colWidths: columnWidths(rows, [15, 18, 13, 56]),
            trimTrailingWhitespace: true,
          },
          rows,
        );
      }),
    );

  modeCmd
    .command("get")
    .description("Show the active Bento attention mode")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: JsonOutputOptions) => {
        const sdk = createCliBbSdk(getUrl());
        const { preferences } = await sdk.system.uiPreferences.list();
        const raw = preferences["bento.attentionMode"]?.value;
        const parsed = bentoAttentionModeSchema.safeParse(raw);
        const mode = parsed.success ? parsed.data : "default";
        const spec = getBentoAttentionModeSpec(mode);
        const payload = {
          mode,
          label: spec.label,
          shortcut: `Alt+Shift+${spec.shortcutDigit}`,
          description: spec.description,
        };
        if (outputJson(opts, payload)) return;
        console.log(`${spec.id} (${spec.label}) — ${spec.description}`);
      }),
    );

  modeCmd
    .command("set <mode>")
    .description(
      `Set the active Bento attention mode (${BENTO_ATTENTION_MODE_IDS.join("|")})`,
    )
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (modeArg: string, opts: JsonOutputOptions) => {
        const parsed = bentoAttentionModeSchema.safeParse(modeArg.trim());
        if (!parsed.success) {
          throw new Error(
            `Unknown attention mode '${modeArg}'. Expected one of: ${BENTO_ATTENTION_MODE_IDS.join(", ")}.`,
          );
        }
        const sdk = createCliBbSdk(getUrl());
        const saved = await updateUiPreference(
          sdk,
          "bento.attentionMode",
          () => parsed.data,
        );
        const spec = getBentoAttentionModeSpec(saved);
        const payload = {
          mode: saved,
          label: spec.label,
          shortcut: `Alt+Shift+${spec.shortcutDigit}`,
          description: spec.description,
        };
        if (outputJson(opts, payload)) return;
        console.log(`Bento attention mode set to '${saved}' (${spec.label}).`);
      }),
    );
}
