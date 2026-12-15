import {
  access,
  copyFile,
  lstat,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BENTO_BLUEPRINT_CUSTOM_WIDGET_ID_REGEX,
  type BentoBlueprintCustomWidgetTemplate,
  type BentoMobilePriority,
} from "@bb/domain/bento";
import { loadCliConfig } from "@bb/config/cli";
import { parseDataDirEnvValue, resolveProdDataDir } from "@bb/config/runtime";
import {
  buildPluginApp,
  buildPluginServer,
  resolvePluginBuildToolchain,
  type PluginBuildToolchain,
} from "@bb/plugin-build";
import { createCliBbSdk } from "../client.js";
import { resolveBbCliVersion } from "../version.js";

export const USER_EXTENSIONS_PLUGIN_ID = "user-bento-widgets";
export const USER_EXTENSIONS_PACKAGE_NAME = "bb-plugin-user-bento-widgets";

export interface InitBentoExtensionsOptions {
  dir?: string;
  install?: boolean;
  syncTypes?: boolean;
  serverUrl?: string;
  bbVersion?: string;
  toolchain?: PluginBuildToolchain;
}

export interface InitBentoExtensionsResult {
  dir: string;
  pluginId: string;
  createdFiles: string[];
  skippedFiles: string[];
  typesSynced: boolean;
  zodLinked: boolean;
  installed: boolean;
  builtFiles: string[];
}

const require = createRequire(import.meta.url);

function toolchainBaseDir(): string {
  const configured = process.env.BB_DATA_DIR;
  const dataDir =
    configured === undefined || configured.trim().length === 0
      ? resolveProdDataDir({ homeDir: homedir() })
      : parseDataDirEnvValue({ homeDir: homedir(), rawDataDir: configured });
  return join(dataDir, "plugins");
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function findBundledSdkTypesDir(): Promise<string | null> {
  const candidates: string[] = [];
  try {
    const pkgJson = require.resolve("@get-bb/plugin-sdk/package.json");
    candidates.push(join(dirname(pkgJson), "bundled-types"));
  } catch {}
  const moduleDir = dirname(fileURLToPath(import.meta.url));
  candidates.push(
    resolve(
      moduleDir,
      "..",
      "..",
      "..",
      "..",
      "packages",
      "plugin-sdk",
      "bundled-types",
    ),
    resolve(
      moduleDir,
      "..",
      "..",
      "..",
      "packages",
      "plugin-sdk",
      "bundled-types",
    ),
  );
  for (const dir of candidates) {
    if (await pathExists(join(dir, "bb-plugin-sdk.d.ts"))) {
      return dir;
    }
  }
  return null;
}

const FALLBACK_DTS = `declare module "@get-bb/plugin-sdk" {
  export interface BbPluginApi {
    log: { info(msg: string): void; warn(msg: string): void; error(msg: string): void };
    rpc: { register(contract: unknown, handlers: Record<string, unknown>, options?: { experimental_discoverable?: boolean }): void };
    agents: { configure(provider: (ctx: unknown) => unknown): void; contributeInstructions(provider: (ctx: unknown) => string | null): void };
    cli: { register(spec: unknown): void };
    background: { schedule(name: string, options: { cron: string; run: () => Promise<void> | void }): void };
    events: { on(name: string, listener: (event: unknown) => void): void };
    sdk: { plugins: { callRpc(args: { pluginId: string; method: string; input?: unknown }): Promise<unknown> } };
  }
  export function defineRpcContract<T extends Record<string, unknown>>(contract: T): T;
}

declare module "@get-bb/plugin-sdk/app" {
  import type { ReactNode } from "react";
  export type PluginBentoWidgetScope = "office" | "project" | "session";
  export interface PluginBentoWidgetRenderProps {
    scope: PluginBentoWidgetScope;
    projectId?: string;
    threadId?: string;
    width: number;
    height: number;
  }
  export interface PluginBentoWidgetRegistration {
    id: string;
    title: string;
    description?: string;
    icon?: string;
    scopes: ReadonlyArray<PluginBentoWidgetScope>;
    projectIds?: ReadonlyArray<string>;
    sizes?: ReadonlyArray<readonly [number, number]>;
    minCols?: number;
    minRows?: number;
    mobilePriority?: 1 | 2 | 3 | 4 | "hidden";
    mobileSize?: readonly [number, number];
    openTarget?: string;
    render: (props: PluginBentoWidgetRenderProps) => ReactNode;
  }
  export interface PluginAppBuilder {
    slots: {
      bentoWidget(registration: PluginBentoWidgetRegistration): void;
      navPanel(registration: Record<string, unknown>): void;
      experimental_tab(registration: Record<string, unknown>): void;
      experimental_threadHeaderRow(registration: Record<string, unknown>): void;
    };
    composer: { customize(spec: Record<string, unknown>): void };
    commands: { register(command: Record<string, unknown>): void };
  }
  export function definePluginApp(setup: (app: PluginAppBuilder) => void): unknown;
}
`;

const REQUIRED_SDK_DTS_FILES = [
  "bb-plugin-sdk.d.ts",
  "bb-plugin-sdk-app.d.ts",
] as const;

async function syncLocalSdkTypes(targetDir: string): Promise<boolean> {
  const destDir = join(targetDir, "types", "gg-plugin-sdk");
  await mkdir(destDir, { recursive: true });
  const bundledDir = await findBundledSdkTypesDir();
  if (bundledDir === null) {
    await writeFile(join(destDir, "gg-bento-fallback.d.ts"), FALLBACK_DTS);
    return true;
  }
  await Promise.all(
    REQUIRED_SDK_DTS_FILES.map((fileName) =>
      copyFile(join(bundledDir, fileName), join(destDir, fileName)),
    ),
  );
  return true;
}

async function resolveHostZodDir(): Promise<string | null> {
  try {
    return dirname(require.resolve("zod/package.json"));
  } catch {}
  try {
    let current = dirname(require.resolve("zod"));
    for (let i = 0; i < 6; i += 1) {
      const pkgPath = join(current, "package.json");
      if (await pathExists(pkgPath)) {
        const parsed = JSON.parse(await readFile(pkgPath, "utf8")) as {
          name?: string;
        };
        if (parsed.name === "zod") return current;
      }
      const parent = dirname(current);
      if (parent === current) break;
      current = parent;
    }
  } catch {}
  return null;
}

async function ensureHostZodLink(targetDir: string): Promise<boolean> {
  const linkPath = join(targetDir, "node_modules", "zod");
  if (await pathExists(join(linkPath, "package.json"))) {
    return true;
  }
  const zodDir = await resolveHostZodDir();
  if (zodDir === null) return false;
  try {
    const stat = await lstat(linkPath);
    if (stat.isSymbolicLink()) {
      await rm(linkPath, { force: true });
    } else {
      return false;
    }
  } catch {}
  await mkdir(dirname(linkPath), { recursive: true });
  await symlink(zodDir, linkPath, "junction");
  return true;
}

async function scaffoldFiles(
  targetDir: string,
  hasBundledTypes: boolean,
): Promise<{ createdFiles: string[]; skippedFiles: string[] }> {
  const createdFiles: string[] = [];
  const skippedFiles: string[] = [];

  const pathsMap = hasBundledTypes
    ? {
        "@get-bb/plugin-sdk": ["./types/gg-plugin-sdk/bb-plugin-sdk.d.ts"],
        "@get-bb/plugin-sdk/app": [
          "./types/gg-plugin-sdk/bb-plugin-sdk-app.d.ts",
        ],
      }
    : {
        "@get-bb/plugin-sdk": ["./types/gg-plugin-sdk/gg-bento-fallback.d.ts"],
        "@get-bb/plugin-sdk/app": [
          "./types/gg-plugin-sdk/gg-bento-fallback.d.ts",
        ],
      };

  const files: ReadonlyArray<readonly [string, string]> = [
    [
      "package.json",
      `${JSON.stringify(
        {
          name: USER_EXTENSIONS_PACKAGE_NAME,
          version: "0.1.0",
          private: true,
          type: "module",
          engines: {
            bb: ">=0.0",
            bbPluginSdk: ">=0.6.0",
          },
          bb: {
            name: "User Bento Extensions",
            description:
              "Local self-extending Bento widgets, tabs, tools, and CLI commands.",
            branding: {
              icon: "Sparkles",
            },
            server: "./server.ts",
            app: "./app.tsx",
          },
          keywords: ["bb-plugin"],
        },
        null,
        2,
      )}\n`,
    ],
    [
      "tsconfig.json",
      `${JSON.stringify(
        {
          compilerOptions: {
            strict: true,
            target: "ES2022",
            module: "ESNext",
            moduleResolution: "Bundler",
            jsx: "react-jsx",
            noEmit: true,
            skipLibCheck: true,
            paths: pathsMap,
          },
          include: ["./**/*.ts", "./**/*.tsx"],
        },
        null,
        2,
      )}\n`,
    ],
    [
      "server.ts",
      `import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { registerCustomBackend } from "./extensions/backend.js";

// Frontend widgets read discoverable RPCs from other plugins directly via
// experimental_useRpcQuery({ pluginId, contract, method, input }).
export const userBentoExtensionsRpcContract = defineRpcContract({
  ping: {
    input: z.null(),
    output: z.object({ ok: z.literal(true) }),
  },
});

export default async function plugin(bb: BbPluginApi) {
  bb.rpc.register(
    userBentoExtensionsRpcContract,
    {
      ping() {
        return { ok: true };
      },
    },
    { experimental_discoverable: true },
  );

  await registerCustomBackend(bb);
}
`,
    ],
    [
      "extensions/backend.ts",
      `import type { BbPluginApi } from "@get-bb/plugin-sdk";

export async function registerCustomBackend(_bb: BbPluginApi): Promise<void> {}
`,
    ],
    [
      "extensions/frontend.ts",
      `import type { PluginAppBuilder } from "@get-bb/plugin-sdk/app";

export function registerCustomFrontend(_app: PluginAppBuilder): void {}
`,
    ],
    [
      "widgets/index.ts",
      `import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";

export const CUSTOM_BENTO_WIDGETS: readonly PluginBentoWidgetRegistration[] = [];
`,
    ],
    [
      "app.tsx",
      `import { definePluginApp } from "@get-bb/plugin-sdk/app";
import { registerCustomFrontend } from "./extensions/frontend.js";
import { CUSTOM_BENTO_WIDGETS } from "./widgets/index.js";

export default definePluginApp((app) => {
  for (const widget of CUSTOM_BENTO_WIDGETS) {
    app.slots.bentoWidget(widget);
  }
  registerCustomFrontend(app);
});
`,
    ],
    [
      "README.md",
      `# User Bento Extensions (\`${USER_EXTENSIONS_PLUGIN_ID}\`)

Локальный контейнер саморасширения BB IDE (без \`npm install\` и без пересборки \`GG.app\`).

- \`widgets/*.tsx\` + \`widgets/index.ts\` — ваши нативные Bento-виджеты (\`PluginBentoWidgetRegistration\`).
- \`extensions/frontend.ts\` — дополнительные вкладки сессий, строки хедера, действия композера и команды палитры.
- \`extensions/backend.ts\` — свои RPC, агентские тулы (\`bb.agents.configure\`), CLI и расписания.

Сборка и горячее применение без перезапуска:

\`\`\`sh
bb plugin build ~/.bb/bento-widgets
bb plugin reload ${USER_EXTENSIONS_PLUGIN_ID}
bb bento widgets --json
bb bento layout add --widget plugin:${USER_EXTENSIONS_PLUGIN_ID}:<id> --device all --json
\`\`\`
`,
    ],
  ];

  for (const [relPath, content] of files) {
    const absPath = join(targetDir, relPath);
    if (await pathExists(absPath)) {
      skippedFiles.push(relPath);
      continue;
    }
    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content);
    createdFiles.push(relPath);
  }

  return { createdFiles, skippedFiles };
}

export async function initBentoExtensions(
  options: InitBentoExtensionsOptions = {},
): Promise<InitBentoExtensionsResult> {
  const targetDir = resolve(
    options.dir ?? join(homedir(), ".bb", "bento-widgets"),
  );
  await mkdir(targetDir, { recursive: true });

  const hasBundledTypes = (await findBundledSdkTypesDir()) !== null;
  const typesSynced = await syncLocalSdkTypes(targetDir);
  const zodLinked = await ensureHostZodLink(targetDir);

  let createdFiles: string[] = [];
  let skippedFiles: string[] = [];
  if (!options.syncTypes) {
    const scaffolded = await scaffoldFiles(targetDir, hasBundledTypes);
    createdFiles = scaffolded.createdFiles;
    skippedFiles = scaffolded.skippedFiles;
  }

  const builtFiles: string[] = [];
  let installed = false;

  if (options.install) {
    const bbVersion = options.bbVersion ?? resolveBbCliVersion();
    const toolchain =
      options.toolchain ??
      (await resolvePluginBuildToolchain(toolchainBaseDir()));
    const server = await buildPluginServer(targetDir, bbVersion, toolchain, {
      hostProvidedZod: true,
    });
    const app = await buildPluginApp(targetDir, bbVersion, toolchain, {
      minify: true,
      hostProvidedZod: true,
    });
    builtFiles.push(
      server.jsPath,
      server.metaPath,
      app.jsPath,
      app.cssPath,
      app.metaPath,
    );

    const serverUrl = options.serverUrl ?? loadCliConfig().BB_SERVER_URL;
    const sdk = createCliBbSdk(serverUrl);
    const { plugins } = await sdk.plugins.list();
    const existing = plugins.find((p) => p.id === USER_EXTENSIONS_PLUGIN_ID);
    if (existing) {
      if (!existing.enabled) {
        await sdk.plugins.enable({ pluginId: USER_EXTENSIONS_PLUGIN_ID });
      }
      await sdk.plugins.reload({ pluginId: USER_EXTENSIONS_PLUGIN_ID });
    } else {
      const entry = await sdk.plugins.install({ source: targetDir });
      if (!entry.enabled) {
        await sdk.plugins.enable({ pluginId: entry.id });
      }
    }
    installed = true;
  }

  return {
    dir: targetDir,
    pluginId: USER_EXTENSIONS_PLUGIN_ID,
    createdFiles,
    skippedFiles,
    typesSynced,
    zodLinked,
    installed,
    builtFiles,
  };
}

export interface ScaffoldCustomBentoWidgetOptions {
  id: string;
  template: BentoBlueprintCustomWidgetTemplate;
  title: string;
  description?: string;
  icon?: string;
  scopes: readonly ("office" | "project")[];
  projectIds?: readonly string[];
  mobilePriority?: BentoMobilePriority;
  dir?: string;
  install?: boolean;
  dryRun?: boolean;
  serverUrl?: string;
  bbVersion?: string;
  toolchain?: PluginBuildToolchain;
}

export interface ScaffoldCustomBentoWidgetResult {
  widgetId: string;
  filePath: string;
  indexUpdated: boolean;
  built: boolean;
}

function toWidgetExportName(id: string): string {
  const parts = id.split("-").filter((part) => part.length > 0);
  const camel = parts
    .map((part, index) =>
      index === 0 ? part : `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`,
    )
    .join("");
  return `${camel}Widget`;
}

function renderCustomWidgetSource(
  options: ScaffoldCustomBentoWidgetOptions,
  exportName: string,
): string {
  const icon = options.icon?.trim() || "Sparkles";
  const description = options.description?.trim() || options.title;
  const mobilePriority = options.mobilePriority ?? 2;
  const scopesLiteral = JSON.stringify(options.scopes);
  const projectIdsLine =
    options.projectIds && options.projectIds.length > 0
      ? `\n  projectIds: ${JSON.stringify(options.projectIds)},`
      : "";
  const mobilePriorityLiteral =
    typeof mobilePriority === "string"
      ? JSON.stringify(mobilePriority)
      : String(mobilePriority);

  if (options.template === "checklist-board") {
    return `import { useState } from "react";
import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";

interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

const INITIAL_ITEMS: readonly ChecklistItem[] = [
  { id: "1", label: "Проверить цели и текущую фазу", done: false },
  { id: "2", label: "Разобрать входящие задачи", done: false },
  { id: "3", label: "Зафиксировать решения в .bb/decisions.md", done: false },
];

function ChecklistBoardBody({ height }: { height: number }) {
  const [items, setItems] = useState<readonly ChecklistItem[]>(INITIAL_ITEMS);
  const doneCount = items.filter((item) => item.done).length;

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    );
  };

  if (height === 1) {
    return (
      <div
        className="flex h-full items-center justify-between gap-2 px-3 text-xs"
        style={{ color: "var(--foreground)" }}
      >
        <span className="truncate font-medium">{${JSON.stringify(options.title)}}</span>
        <span
          className="shrink-0 tabular-nums"
          style={{ color: "var(--muted-foreground)" }}
        >
          {doneCount}/{items.length}
        </span>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-3"
      style={{ color: "var(--foreground)" }}
    >
      <div
        className="flex items-center justify-between text-[11px]"
        style={{ color: "var(--muted-foreground)" }}
      >
        <span className="truncate">{${JSON.stringify(description)}}</span>
        <span className="shrink-0 tabular-nums">
          {doneCount}/{items.length}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => toggleItem(item.id)}
            className="flex min-h-[36px] items-center gap-2 rounded-md border px-2.5 text-left text-xs transition-transform active:scale-[0.97]"
            style={{
              backgroundColor: "var(--surface-raised)",
              borderColor: "var(--border)",
              color: item.done ? "var(--muted-foreground)" : "var(--foreground)",
              textDecoration: item.done ? "line-through" : "none",
            }}
          >
            <span
              className="inline-block h-3 w-3 shrink-0 rounded-sm border"
              style={{
                borderColor: item.done ? "var(--primary)" : "var(--border)",
                backgroundColor: item.done ? "var(--primary)" : "transparent",
              }}
            />
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export const ${exportName}: PluginBentoWidgetRegistration = {
  id: ${JSON.stringify(options.id)},
  title: ${JSON.stringify(options.title)},
  description: ${JSON.stringify(description)},
  icon: ${JSON.stringify(icon)},
  scopes: ${scopesLiteral},${projectIdsLine}
  sizes: [
    [3, 1],
    [4, 1],
    [4, 2],
    [3, 2],
  ],
  minCols: 2,
  minRows: 1,
  mobilePriority: ${mobilePriorityLiteral},
  mobileSize: [2, 2],
  render: ({ height }) => <ChecklistBoardBody height={height} />,
};
`;
  }

  if (options.template === "links-hub") {
    return `import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";

const QUICK_LINKS = [
  { label: "План проекта (.bb/plan.md)", hint: "Этапы" },
  { label: "Решения (.bb/decisions.md)", hint: "Журнал" },
  { label: "Задачи (bb tasks)", hint: "Бэклог" },
] as const;

export const ${exportName}: PluginBentoWidgetRegistration = {
  id: ${JSON.stringify(options.id)},
  title: ${JSON.stringify(options.title)},
  description: ${JSON.stringify(description)},
  icon: ${JSON.stringify(icon)},
  scopes: ${scopesLiteral},${projectIdsLine}
  sizes: [
    [3, 1],
    [4, 1],
    [4, 2],
    [3, 2],
  ],
  minCols: 2,
  minRows: 1,
  mobilePriority: ${mobilePriorityLiteral},
  mobileSize: [2, 2],
  render: ({ height }) => {
    if (height === 1) {
      return (
        <div
          className="flex h-full items-center justify-between gap-2 px-3 text-xs"
          style={{ color: "var(--foreground)" }}
        >
          <span className="truncate font-medium">{${JSON.stringify(options.title)}}</span>
          <span
            className="shrink-0 tabular-nums"
            style={{ color: "var(--primary)" }}
          >
            {QUICK_LINKS.length} ссылки
          </span>
        </div>
      );
    }

    return (
      <div
        className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-3"
        style={{ color: "var(--foreground)" }}
      >
        <div
          className="truncate text-[11px]"
          style={{ color: "var(--muted-foreground)" }}
        >
          {${JSON.stringify(description)}}
        </div>
        <div className="flex flex-col gap-1">
          {QUICK_LINKS.map((link) => (
            <div
              key={link.label}
              className="flex min-h-[36px] items-center justify-between gap-2 rounded-md border px-2.5 text-xs"
              style={{
                backgroundColor: "var(--surface-raised)",
                borderColor: "var(--border)",
              }}
            >
              <span className="truncate">{link.label}</span>
              <span
                className="shrink-0 text-[11px]"
                style={{ color: "var(--primary)" }}
              >
                {link.hint}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  },
};
`;
  }

  return `import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";

const METRICS = [
  { label: "Статус", value: "Активен" },
  { label: "Фокус", value: "Спринт" },
  { label: "Готовность", value: "100%" },
] as const;

export const ${exportName}: PluginBentoWidgetRegistration = {
  id: ${JSON.stringify(options.id)},
  title: ${JSON.stringify(options.title)},
  description: ${JSON.stringify(description)},
  icon: ${JSON.stringify(icon)},
  scopes: ${scopesLiteral},${projectIdsLine}
  sizes: [
    [3, 1],
    [4, 1],
    [4, 2],
    [3, 2],
  ],
  minCols: 2,
  minRows: 1,
  mobilePriority: ${mobilePriorityLiteral},
  mobileSize: [2, 2],
  render: ({ height }) => {
    if (height === 1) {
      return (
        <div
          className="flex h-full items-center justify-between gap-2 px-3 text-xs"
          style={{ color: "var(--foreground)" }}
        >
          <span className="truncate font-medium">{${JSON.stringify(options.title)}}</span>
          <span
            className="shrink-0 font-medium tabular-nums"
            style={{ color: "var(--primary)" }}
          >
            {METRICS[0].value}
          </span>
        </div>
      );
    }

    return (
      <div
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3"
        style={{ color: "var(--foreground)" }}
      >
        <div
          className="truncate text-[11px]"
          style={{ color: "var(--muted-foreground)" }}
        >
          {${JSON.stringify(description)}}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {METRICS.map((metric) => (
            <div
              key={metric.label}
              className="flex flex-col gap-0.5 rounded-md border p-2"
              style={{
                backgroundColor: "var(--surface-raised)",
                borderColor: "var(--border)",
              }}
            >
              <span
                className="truncate text-[10px]"
                style={{ color: "var(--muted-foreground)" }}
              >
                {metric.label}
              </span>
              <span className="truncate text-sm font-semibold tabular-nums">
                {metric.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  },
};
`;
}

function updateWidgetsIndexSource(
  currentSource: string,
  widgetId: string,
  exportName: string,
): { nextSource: string; updated: boolean } {
  const importStatement = `import { ${exportName} } from "./${widgetId}.js";`;
  const hasImport =
    currentSource.includes(`./${widgetId}.js`) ||
    currentSource.includes(`{ ${exportName} }`);
  const arrayRegex =
    /export const CUSTOM_BENTO_WIDGETS:\s*readonly PluginBentoWidgetRegistration\[\]\s*=\s*\[([\s\S]*?)\];/u;
  const match = arrayRegex.exec(currentSource);
  if (!match) {
    throw new Error(
      "Could not locate CUSTOM_BENTO_WIDGETS array in widgets/index.ts.",
    );
  }

  const inner = match[1] ?? "";
  const existingEntries = inner
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/gu, "")
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  const hasEntry = existingEntries.includes(exportName);

  if (hasImport && hasEntry) {
    return { nextSource: currentSource, updated: false };
  }

  let nextSource = currentSource;
  if (!hasImport) {
    const lines = nextSource.split(/\r?\n/u);
    let lastImportIdx = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i]!.startsWith("import ")) {
        lastImportIdx = i;
      }
    }
    if (lastImportIdx >= 0) {
      lines.splice(lastImportIdx + 1, 0, importStatement);
      nextSource = lines.join("\n");
    } else {
      nextSource = `${importStatement}\n${nextSource}`;
    }
  }

  if (!hasEntry) {
    const nextEntries = [...existingEntries, exportName];
    const formattedArray = `export const CUSTOM_BENTO_WIDGETS: readonly PluginBentoWidgetRegistration[] = [\n  ${nextEntries.join(",\n  ")},\n];`;
    nextSource = nextSource.replace(arrayRegex, formattedArray);
  }

  return { nextSource, updated: true };
}

export async function scaffoldCustomBentoWidget(
  options: ScaffoldCustomBentoWidgetOptions,
): Promise<ScaffoldCustomBentoWidgetResult> {
  if (!BENTO_BLUEPRINT_CUSTOM_WIDGET_ID_REGEX.test(options.id)) {
    throw new Error(
      `Invalid custom widget id '${options.id}'. Expected ^[a-z][a-z0-9-]{1,40}$.`,
    );
  }
  if (!options.title.trim()) {
    throw new Error("Custom widget title must be non-empty.");
  }
  if (options.scopes.length === 0) {
    throw new Error("Custom widget must specify at least one scope.");
  }
  if (
    options.template !== "kpi-pulse" &&
    options.template !== "checklist-board" &&
    options.template !== "links-hub"
  ) {
    throw new Error(
      `Unsupported widget template '${String(options.template)}'.`,
    );
  }

  const targetDir = resolve(
    options.dir ?? join(homedir(), ".bb", "bento-widgets"),
  );
  const filePath = join(targetDir, "widgets", `${options.id}.tsx`);
  const indexPath = join(targetDir, "widgets", "index.ts");
  const widgetId = `plugin:${USER_EXTENSIONS_PLUGIN_ID}:${options.id}`;

  if (options.dryRun) {
    return {
      widgetId,
      filePath,
      indexUpdated: true,
      built: false,
    };
  }

  if (
    !(await pathExists(indexPath)) ||
    !(await pathExists(join(targetDir, "package.json")))
  ) {
    await initBentoExtensions({
      dir: targetDir,
      install: false,
      ...(options.bbVersion !== undefined
        ? { bbVersion: options.bbVersion }
        : {}),
    });
  }

  const exportName = toWidgetExportName(options.id);
  const previous = (await pathExists(filePath))
    ? await readFile(filePath, "utf8")
    : null;
  let source = previous ?? renderCustomWidgetSource(options, exportName);
  if (previous !== null && options.projectIds?.length) {
    const field = /^([ \t]*projectIds: )(\[.*\]),$/mu;
    const match = field.exec(previous);
    if (!match?.[2])
      throw new Error("Cannot safely extend projectIds in " + filePath);
    const ids: unknown = JSON.parse(match[2]);
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string"))
      throw new Error("Invalid projectIds in " + filePath);
    const merged = [...new Set([...ids, ...options.projectIds])];
    source = previous.replace(
      field,
      () => match[1] + JSON.stringify(merged) + ",",
    );
  }
  await mkdir(dirname(filePath), { recursive: true });

  const currentIndex = await readFile(indexPath, "utf8");
  const { nextSource, updated } = updateWidgetsIndexSource(
    currentIndex,
    options.id,
    exportName,
  );
  if (source !== previous)
    await writeFile(filePath, source, {
      encoding: "utf8",
      flag: previous === null ? "wx" : "w",
    });
  if (updated) {
    await writeFile(indexPath, nextSource, "utf8");
  }

  let built = false;
  if (options.install) {
    await initBentoExtensions({
      dir: targetDir,
      install: true,
      syncTypes: true,
      ...(options.serverUrl !== undefined
        ? { serverUrl: options.serverUrl }
        : {}),
      ...(options.bbVersion !== undefined
        ? { bbVersion: options.bbVersion }
        : {}),
      ...(options.toolchain !== undefined
        ? { toolchain: options.toolchain }
        : {}),
    });
    built = true;
  }

  return {
    widgetId,
    filePath,
    indexUpdated: updated,
    built,
  };
}
