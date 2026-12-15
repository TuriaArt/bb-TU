import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Argument, Command, Option } from "commander";
import { z } from "zod";
import {
  buildBlueprintDeviceLayouts,
  BUILTIN_WORKSPACE_BLUEPRINTS,
  findBuiltinWorkspaceBlueprint,
  getProjectScopeKey,
  parseWorkspaceBlueprint,
  resolveBentoProjectPreset,
  type BentoBlueprintCustomWidgetTemplate,
  type BentoBlueprintExtraWidget,
  type BentoBlueprintRole,
  type BentoLayoutState,
  type BentoProjectPresetId,
  type BentoWorkspaceBlueprint,
} from "@bb/domain/bento";
import type { BbSdk } from "@bb/sdk";
import { action } from "../action.js";
import { createCliBbSdk } from "../client.js";
import { outputJson, type JsonOutputOptions } from "../command-result.js";
import type { ContextSnapshot } from "../context-env.js";
import { columnWidths, printBorderlessTable, truncateCell } from "../table.js";
import { resolveBbCliVersion } from "../version.js";
import {
  scaffoldCustomBentoWidget,
  type ScaffoldCustomBentoWidgetOptions,
  type ScaffoldCustomBentoWidgetResult,
} from "./bento-extensions.js";
import {
  loadScopeCatalog,
  resolvePresetProjectId,
  updateUiPreference,
} from "./bento.js";

export interface BlueprintListItem {
  id: string;
  name: string;
  description: string;
  icon: string;
  preset: BentoProjectPresetId;
  source: "builtin" | "local";
  filePath?: string;
}

export interface BlueprintApplyReport {
  dryRun: boolean;
  projectId: string;
  scopeKey: string;
  blueprintId: string;
  blueprintName: string;
  preset: BentoProjectPresetId;
  layout: {
    applied: boolean;
    devices: { desktop: number; tablet: number; mobile: number };
  };
  roles: {
    status: "applied" | "planned" | "skipped";
    savedIds: string[];
    reason?: string;
  };
  memory: {
    status: "applied" | "planned" | "skipped";
    goal?: string;
    phase?: string;
    reason?: string;
  };
  mcp: {
    status: "applied" | "planned" | "skipped";
    enabledConnections: string[];
    reason?: string;
  };
  customWidget: {
    status: "scaffolded" | "planned" | "skipped";
    widgetId?: string;
    filePath?: string;
    built?: boolean;
    reason?: string;
  };
  recommendations: {
    skills: string[];
    mcp: string[];
  };
}

export interface ApplyBlueprintDeps {
  scaffoldWidget?: (
    options: ScaffoldCustomBentoWidgetOptions,
  ) => Promise<ScaffoldCustomBentoWidgetResult>;
  bbVersion?: string;
  serverUrl?: string;
}

const unknownRpcOutputSchema = z.unknown();
const mcpConnectionsListOutputSchema = z.object({
  connections: z
    .array(z.object({ id: z.string(), name: z.string() }))
    .optional(),
});
const customInstructionsRolesOutputSchema = z.object({
  roles: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        tagline: z.string().optional(),
        icon: z.string().optional(),
        instructions: z.string().optional(),
        skills: z.array(z.string()).optional(),
        providerId: z.string().nullable().optional(),
        modelId: z.string().nullable().optional(),
        builtin: z.boolean().optional(),
      }),
    )
    .optional(),
});
const mcpProjectAccessOutputSchema = z.object({
  connections: z
    .array(z.object({ name: z.string(), id: z.string(), on: z.boolean() }))
    .optional(),
});
const customInstructionsMemoryOutputSchema = z.object({
  goal: z.string().optional(),
  phase: z.string().optional(),
});

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function resolveBlueprintSource(idOrFile: string): Promise<{
  blueprint: BentoWorkspaceBlueprint;
  source: "builtin" | "local";
  filePath?: string;
}> {
  const builtin = findBuiltinWorkspaceBlueprint(idOrFile);
  if (builtin) {
    return { blueprint: builtin, source: "builtin" };
  }
  const absPath = resolve(idOrFile);
  const rawText = await readFile(absPath, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(`Blueprint file '${absPath}' does not contain valid JSON.`);
  }
  return {
    blueprint: parseWorkspaceBlueprint(parsed),
    source: "local",
    filePath: absPath,
  };
}

export async function listAvailableBlueprints(
  cwd: string = process.cwd(),
): Promise<BlueprintListItem[]> {
  const items: BlueprintListItem[] = BUILTIN_WORKSPACE_BLUEPRINTS.map((bp) => ({
    id: bp.id,
    name: bp.name,
    description: bp.description,
    icon: bp.icon,
    preset: bp.preset,
    source: "builtin",
  }));

  const localPath = join(resolve(cwd), ".bb", "blueprint.json");
  if (await fileExists(localPath)) {
    const raw = JSON.parse(await readFile(localPath, "utf8")) as unknown;
    const localBp = parseWorkspaceBlueprint(raw);
    items.push({
      id: localBp.id,
      name: localBp.name,
      description: localBp.description,
      icon: localBp.icon,
      preset: localBp.preset,
      source: "local",
      filePath: localPath,
    });
  }

  return items;
}

export async function applyWorkspaceBlueprint(
  sdk: BbSdk,
  blueprint: BentoWorkspaceBlueprint,
  options: {
    projectId: string;
    withWidget?: boolean;
    dir?: string;
    dryRun?: boolean;
  },
  deps: ApplyBlueprintDeps = {},
): Promise<BlueprintApplyReport> {
  const dryRun = Boolean(options.dryRun);
  const projectId = options.projectId;
  const scopeKey = getProjectScopeKey(projectId);
  const scaffoldWidget = deps.scaffoldWidget ?? scaffoldCustomBentoWidget;

  let includeCustomWidgetId: string | undefined;
  let customWidgetReport: BlueprintApplyReport["customWidget"] = {
    status: "skipped",
    reason: blueprint.customWidget
      ? "Pass --with-widget to scaffold and attach the blueprint custom widget."
      : "Blueprint does not define a customWidget.",
  };

  if (options.withWidget && blueprint.customWidget) {
    const cw = blueprint.customWidget;
    if (dryRun) {
      includeCustomWidgetId = `plugin:user-bento-widgets:${cw.id}`;
      customWidgetReport = {
        status: "planned",
        widgetId: includeCustomWidgetId,
        built: false,
      };
    } else {
      const scaffolded = await scaffoldWidget({
        id: cw.id,
        template: cw.template,
        title: cw.title,
        description: cw.description,
        icon: cw.icon,
        scopes: cw.scopes,
        projectIds: [projectId],
        mobilePriority: cw.mobilePriority,
        ...(options.dir !== undefined ? { dir: options.dir } : {}),
        install: true,
        ...(deps.serverUrl !== undefined ? { serverUrl: deps.serverUrl } : {}),
        bbVersion: deps.bbVersion ?? resolveBbCliVersion(),
      });
      includeCustomWidgetId = scaffolded.widgetId;
      customWidgetReport = {
        status: "scaffolded",
        widgetId: scaffolded.widgetId,
        filePath: scaffolded.filePath,
        built: scaffolded.built,
      };
    }
  }

  const { byId } = await loadScopeCatalog(sdk, {
    scope: "project",
    projectId,
  });
  const layouts = buildBlueprintDeviceLayouts(
    blueprint,
    byId,
    includeCustomWidgetId ? { includeCustomWidgetId } : {},
  );

  if (!dryRun) {
    await updateUiPreference(sdk, "bento.layouts", (current) => ({
      ...(current as BentoLayoutState),
      [scopeKey]: layouts,
    }));
    await updateUiPreference(sdk, "bento.projectPresets", (current) => ({
      ...(current as Record<string, BentoProjectPresetId>),
      [projectId]: blueprint.preset,
    }));
  }

  let rolesReport: BlueprintApplyReport["roles"] = {
    status: dryRun ? "planned" : "applied",
    savedIds: blueprint.roles.map((role) => role.id),
  };

  if (!dryRun && blueprint.roles.length > 0) {
    const savedIds: string[] = [];
    try {
      for (const role of blueprint.roles) {
        await sdk.plugins.callRpc({
          pluginId: "custom-instructions",
          method: "saveRole",
          input: {
            role: {
              id: role.id,
              name: role.name,
              tagline: role.description,
              icon: role.icon,
              instructions: role.instructions,
              skills: role.skills ?? [],
              providerId: role.providerId ?? null,
              modelId: role.modelId ?? null,
              builtin: false,
            },
          },
          outputSchema: unknownRpcOutputSchema,
        });
        savedIds.push(role.id);
      }
      rolesReport = { status: "applied", savedIds };
    } catch (error) {
      rolesReport = {
        status: "skipped",
        savedIds,
        reason: `custom-instructions RPC unavailable: ${errorMessage(error)}`,
      };
    }
  }

  let memoryReport: BlueprintApplyReport["memory"] = {
    status: "skipped",
    reason: "Blueprint does not define a memoryTemplate.",
  };

  if (blueprint.memoryTemplate) {
    if (dryRun) {
      memoryReport = {
        status: "planned",
        goal: blueprint.memoryTemplate.goal,
        phase: blueprint.memoryTemplate.phase,
      };
    } else {
      try {
        await sdk.plugins.callRpc({
          pluginId: "custom-instructions",
          method: "initProjectMemoryTemplates",
          input: {
            projectId,
            goal: blueprint.memoryTemplate.goal,
            phase: blueprint.memoryTemplate.phase,
          },
          outputSchema: unknownRpcOutputSchema,
        });
        memoryReport = {
          status: "applied",
          goal: blueprint.memoryTemplate.goal,
          phase: blueprint.memoryTemplate.phase,
        };
      } catch (error) {
        memoryReport = {
          status: "skipped",
          goal: blueprint.memoryTemplate.goal,
          phase: blueprint.memoryTemplate.phase,
          reason: `custom-instructions RPC unavailable: ${errorMessage(error)}`,
        };
      }
    }
  }

  const recommendedMcp = blueprint.mcp.recommendedServers;
  const allowMatching = blueprint.mcp.allowConnectedMatching !== false;
  const missingMcp: string[] = [];
  const matchedConnections: Array<{ id: string; label: string }> = [];
  let mcpReport: BlueprintApplyReport["mcp"] = {
    status: dryRun ? "planned" : "applied",
    enabledConnections: [],
  };

  if (recommendedMcp.length > 0) {
    try {
      const result = await sdk.plugins.callRpc({
        pluginId: "bb--mcp-gateway",
        method: "connections.list",
        input: null,
        outputSchema: mcpConnectionsListOutputSchema,
      });
      const connections = result.connections ?? [];
      for (const serverName of recommendedMcp) {
        const needle = serverName.toLowerCase();
        const match = connections.find(
          (conn) =>
            conn.id.toLowerCase() === needle ||
            conn.name.toLowerCase() === needle,
        );
        if (match && allowMatching) {
          matchedConnections.push({ id: match.id, label: serverName });
        } else {
          missingMcp.push(serverName);
        }
      }

      if (!dryRun) {
        for (const conn of matchedConnections) {
          await sdk.plugins.callRpc({
            pluginId: "bb--mcp-gateway",
            method: "access.setProject",
            input: {
              projectId,
              connection: conn.id,
              override: "on",
            },
            outputSchema: unknownRpcOutputSchema,
          });
        }
      }

      mcpReport = {
        status: dryRun ? "planned" : "applied",
        enabledConnections: matchedConnections.map((conn) => conn.id),
      };
    } catch (error) {
      missingMcp.push(...recommendedMcp);
      mcpReport = {
        status: "skipped",
        enabledConnections: [],
        reason: `bb--mcp-gateway RPC unavailable: ${errorMessage(error)}`,
      };
    }
  }

  const recommendedSkills = [
    ...blueprint.skills.recommended,
    ...(blueprint.skills.local ?? []),
  ];

  return {
    dryRun,
    projectId,
    scopeKey,
    blueprintId: blueprint.id,
    blueprintName: blueprint.name,
    preset: blueprint.preset,
    layout: {
      applied: !dryRun,
      devices: {
        desktop: layouts.desktop.length,
        tablet: layouts.tablet.length,
        mobile: layouts.mobile.length,
      },
    },
    roles: rolesReport,
    memory: memoryReport,
    mcp: mcpReport,
    customWidget: customWidgetReport,
    recommendations: {
      skills: recommendedSkills,
      mcp: missingMcp,
    },
  };
}

export async function exportWorkspaceBlueprint(
  sdk: BbSdk,
  options: {
    projectId: string;
    id?: string;
    name?: string;
  },
): Promise<BentoWorkspaceBlueprint> {
  const { projectId } = options;
  const scopeKey = getProjectScopeKey(projectId);
  const { preferences } = await sdk.system.uiPreferences.list();

  const projectPresets = preferences["bento.projectPresets"].value as Record<
    string,
    BentoProjectPresetId
  >;
  const preset: BentoProjectPresetId = projectPresets[projectId] ?? "hybrid";
  const baseWidgetIds = new Set(
    resolveBentoProjectPreset(preset).tiles.map((tile) => tile.widgetId),
  );

  const layoutState = preferences["bento.layouts"].value as BentoLayoutState;
  const scopeLayout = layoutState[scopeKey];
  const extraWidgets: BentoBlueprintExtraWidget[] = [];
  if (scopeLayout?.desktop) {
    const seen = new Set<string>();
    for (const tile of scopeLayout.desktop) {
      if (baseWidgetIds.has(tile.widgetId) || seen.has(tile.widgetId)) continue;
      seen.add(tile.widgetId);
      extraWidgets.push({
        widgetId: tile.widgetId,
        wDesktop: tile.w,
        h: tile.h,
      });
    }
  }

  let roles: BentoBlueprintRole[] = [];
  try {
    const rolesRes = await sdk.plugins.callRpc({
      pluginId: "custom-instructions",
      method: "listRoles",
      input: null,
      outputSchema: customInstructionsRolesOutputSchema,
    });
    roles = (rolesRes.roles ?? [])
      .filter((role) => !role.builtin)
      .map((role) => ({
        id: role.id,
        name: role.name,
        description: role.tagline ?? "",
        icon: role.icon ?? "User",
        instructions: role.instructions ?? "",
        ...(role.skills && role.skills.length > 0
          ? { skills: role.skills }
          : {}),
        providerId: role.providerId ?? null,
        modelId: role.modelId ?? null,
      }));
  } catch {
    roles = [];
  }

  let recommendedServers: string[] = [];
  try {
    const accessRes = await sdk.plugins.callRpc({
      pluginId: "bb--mcp-gateway",
      method: "access.project",
      input: { projectId },
      outputSchema: mcpProjectAccessOutputSchema,
    });
    recommendedServers = (accessRes.connections ?? [])
      .filter((conn) => conn.on)
      .map((conn) => conn.name || conn.id);
  } catch {
    recommendedServers = [];
  }

  let memoryTemplate: { goal: string; phase: string } | undefined;
  try {
    const memoryRes = await sdk.plugins.callRpc({
      pluginId: "custom-instructions",
      method: "getProjectMemory",
      input: { projectId },
      outputSchema: customInstructionsMemoryOutputSchema,
    });
    if (memoryRes.goal?.trim() && memoryRes.phase?.trim()) {
      memoryTemplate = {
        goal: memoryRes.goal.trim(),
        phase: memoryRes.phase.trim(),
      };
    }
  } catch {
    memoryTemplate = undefined;
  }

  const rawSlug = (options.id ?? `project-${projectId}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
  const slug = rawSlug.length > 0 ? rawSlug : "exported-blueprint";

  return parseWorkspaceBlueprint({
    id: slug,
    name: options.name ?? `Blueprint ${projectId}`,
    description: `Экспортированная конфигурация проекта ${projectId}.`,
    icon: "Layers",
    version: 1,
    preset,
    ...(extraWidgets.length > 0 ? { extraWidgets } : {}),
    roles,
    skills: { recommended: [] },
    mcp: {
      recommendedServers,
      allowConnectedMatching: true,
    },
    ...(memoryTemplate ? { memoryTemplate } : {}),
  });
}

function parseScopesOption(raw: string): ("office" | "project")[] {
  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const scopes: ("office" | "project")[] = [];
  for (const part of parts) {
    if (part !== "office" && part !== "project") {
      throw new Error(
        `Invalid scope '${part}'. Expected 'project' or 'office'.`,
      );
    }
    if (!scopes.includes(part)) {
      scopes.push(part);
    }
  }
  return scopes.length > 0 ? scopes : ["project"];
}

export function registerBentoBlueprintCommands(
  bento: Command,
  getUrl: () => string,
  getContext: () => ContextSnapshot,
): void {
  const blueprint = bento
    .command("blueprint")
    .description(
      "Manage declarative workspace blueprints (roles, skills, MCP, 3-device Bento, memory, widgets)",
    );

  blueprint
    .command("list")
    .description(
      "List built-in blueprints and local .bb/blueprint.json if present",
    )
    .option("--cwd <dir>", "Working directory to check for .bb/blueprint.json")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (opts: JsonOutputOptions & { cwd?: string }) => {
        const items = await listAvailableBlueprints(opts.cwd);
        const payload = { blueprints: items };
        if (outputJson(opts, payload)) return;
        const rows = items.map((item) => [
          item.id,
          item.name,
          item.preset,
          item.source,
          truncateCell(item.description, 48),
        ]);
        printBorderlessTable(
          {
            head: ["ID", "Name", "Preset", "Source", "Description"],
            colWidths: columnWidths(rows, [22, 20, 8, 8, 48]),
            trimTrailingWhitespace: true,
          },
          rows,
        );
      }),
    );

  blueprint
    .command("show")
    .description("Show a workspace blueprint manifest by id or file path")
    .addArgument(
      new Argument("<id-or-file>", "Built-in blueprint id or JSON file path"),
    )
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(async (idOrFile: string, opts: JsonOutputOptions) => {
        const resolved = await resolveBlueprintSource(idOrFile);
        if (outputJson(opts, resolved)) return;
        console.log(JSON.stringify(resolved.blueprint, null, 2));
      }),
    );

  blueprint
    .command("scaffold-widget")
    .description(
      "Generate a custom Bento widget in ~/.bb/bento-widgets and register it",
    )
    .addArgument(
      new Argument("<id>", "Widget slug id (^[a-z][a-z0-9-]{1,40}$)"),
    )
    .requiredOption("--title <title>", "Widget title")
    .option("--description <text>", "Widget description")
    .addOption(
      new Option("--template <template>", "Widget template")
        .choices(["kpi-pulse", "checklist-board", "links-hub"])
        .default("kpi-pulse"),
    )
    .option(
      "--scope <scope>",
      "Comma-separated scopes: project, office",
      "project",
    )
    .option("--project <id>", "Optional project id filter")
    .option("--dir <path>", "Target extension plugin directory")
    .option("--build", "Build and reload user-bento-widgets after scaffolding")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(
        async (
          id: string,
          opts: JsonOutputOptions & {
            title: string;
            description?: string;
            template: BentoBlueprintCustomWidgetTemplate;
            scope: string;
            project?: string;
            dir?: string;
            build?: boolean;
          },
        ) => {
          const result = await scaffoldCustomBentoWidget({
            id,
            title: opts.title,
            ...(opts.description !== undefined
              ? { description: opts.description }
              : {}),
            template: opts.template,
            scopes: parseScopesOption(opts.scope),
            ...(opts.project !== undefined
              ? { projectIds: [opts.project] }
              : {}),
            ...(opts.dir !== undefined ? { dir: opts.dir } : {}),
            ...(opts.build ? { install: true, serverUrl: getUrl() } : {}),
            bbVersion: resolveBbCliVersion(),
          });
          if (outputJson(opts, result)) return;
          console.log(`Widget ID: ${result.widgetId}`);
          console.log(`File: ${result.filePath}`);
          console.log(`Index updated: ${result.indexUpdated}`);
          console.log(`Built & reloaded: ${result.built}`);
        },
      ),
    );

  blueprint
    .command("apply")
    .description("Apply a workspace blueprint to a project")
    .addArgument(
      new Argument("<id-or-file>", "Built-in blueprint id or JSON file path"),
    )
    .option("--project <id>", "Project ID (defaults to current thread project)")
    .option("--with-widget", "Scaffold and attach the blueprint custom widget")
    .option(
      "--dir <path>",
      "Target extension plugin directory for --with-widget",
    )
    .option("--dry-run", "Preview actions without mutating BB state")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(
        async (
          idOrFile: string,
          opts: JsonOutputOptions & {
            project?: string;
            withWidget?: boolean;
            dir?: string;
            dryRun?: boolean;
          },
        ) => {
          const projectId = resolvePresetProjectId(opts, getContext);
          const { blueprint: bp } = await resolveBlueprintSource(idOrFile);
          const serverUrl = getUrl();
          const sdk = createCliBbSdk(serverUrl);
          const report = await applyWorkspaceBlueprint(
            sdk,
            bp,
            {
              projectId,
              ...(opts.withWidget ? { withWidget: true } : {}),
              ...(opts.dir !== undefined ? { dir: opts.dir } : {}),
              ...(opts.dryRun ? { dryRun: true } : {}),
            },
            {
              serverUrl,
              bbVersion: resolveBbCliVersion(),
            },
          );
          if (outputJson(opts, report)) return;
          console.log(
            `${report.dryRun ? "[Dry Run] " : ""}Blueprint '${report.blueprintName}' (${report.blueprintId}) -> ${report.scopeKey}`,
          );
          console.log(
            `Preset: ${report.preset} | Tiles: desktop=${report.layout.devices.desktop}, tablet=${report.layout.devices.tablet}, mobile=${report.layout.devices.mobile}`,
          );
          console.log(
            `Roles (${report.roles.status}): ${report.roles.savedIds.join(", ") || "none"}`,
          );
          console.log(`Memory (${report.memory.status})`);
          console.log(
            `MCP (${report.mcp.status}): enabled=[${report.mcp.enabledConnections.join(", ")}]`,
          );
          if (report.recommendations.skills.length > 0) {
            console.log(
              `Recommended skills: ${report.recommendations.skills.join(", ")}`,
            );
          }
          if (report.recommendations.mcp.length > 0) {
            console.log(
              `Recommended MCP (not connected): ${report.recommendations.mcp.join(", ")}`,
            );
          }
        },
      ),
    );

  blueprint
    .command("export")
    .description(
      "Export current project Bento layout, roles, MCP and memory as a blueprint",
    )
    .option("--project <id>", "Project ID (defaults to current thread project)")
    .option("--out <file>", "Write blueprint JSON to file instead of stdout")
    .option("--id <slug>", "Override exported blueprint id")
    .option("--name <title>", "Override exported blueprint name")
    .option("--json", "Print machine-readable JSON output")
    .action(
      action(
        async (
          opts: JsonOutputOptions & {
            project?: string;
            out?: string;
            id?: string;
            name?: string;
          },
        ) => {
          const projectId = resolvePresetProjectId(opts, getContext);
          const sdk = createCliBbSdk(getUrl());
          const exported = await exportWorkspaceBlueprint(sdk, {
            projectId,
            ...(opts.id !== undefined ? { id: opts.id } : {}),
            ...(opts.name !== undefined ? { name: opts.name } : {}),
          });
          if (opts.out) {
            const outPath = resolve(opts.out);
            await mkdir(dirname(outPath), { recursive: true });
            await writeFile(
              outPath,
              `${JSON.stringify(exported, null, 2)}\n`,
              "utf8",
            );
            const payload = { filePath: outPath, blueprint: exported };
            if (outputJson(opts, payload)) return;
            console.log(`Exported blueprint '${exported.id}' to ${outPath}`);
            return;
          }
          if (outputJson(opts, exported)) return;
          console.log(JSON.stringify(exported, null, 2));
        },
      ),
    );
}
