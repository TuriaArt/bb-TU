import path from "node:path";
import { z } from "zod";
import type {
  AcpNativeRootsEnvironment,
  AcpNativeRootsResolver,
  AcpNativeRootsResolverArgs,
  AcpResolvedSkillRoot,
} from "./resolver.js";
import {
  childDirectoryPaths,
  readJsonFile,
  resolveProjectAncestorDirectories,
  resolveStoredPath,
  skillsRoot,
  type ResolvedRootOrigin,
} from "./shared.js";

const PLUGIN_MANIFEST_PATHS = [
  "plugin.json",
  path.join(".antigravity-plugin", "plugin.json"),
  path.join(".gemini-plugin", "plugin.json"),
];
const PROJECT_PLUGIN_DIRECTORIES = [".agents", ".agent"];

const pluginManifestSchema = z
  .object({ disabled: z.boolean().optional() })
  .passthrough();

const configSchema = z
  .object({
    plugins: z
      .record(
        z.string(),
        z.object({ enabled: z.boolean().optional() }).passthrough(),
      )
      .optional(),
  })
  .passthrough();
type AntigravityConfig = z.infer<typeof configSchema>;

export function resolveAntigravityCliDir(
  homeDir: string,
  env: AcpNativeRootsEnvironment,
): string {
  const customHome = env.GEMINI_CLI_HOME?.trim();
  const geminiDir = customHome
    ? path.join(resolveStoredPath(homeDir, customHome), ".gemini")
    : path.join(homeDir, ".gemini");
  return path.join(geminiDir, "antigravity-cli");
}

async function pluginEnabled(
  pluginRootPath: string,
  config: AntigravityConfig | null,
): Promise<boolean> {
  for (const manifestPath of PLUGIN_MANIFEST_PATHS) {
    const manifest = await readJsonFile(
      path.join(pluginRootPath, manifestPath),
      pluginManifestSchema,
    );
    if (manifest !== null) {
      const choice = config?.plugins?.[path.basename(pluginRootPath)]?.enabled;
      return choice ?? manifest.disabled !== true;
    }
  }
  return false;
}

async function pluginSkillRoots(
  pluginsPath: string,
  origin: ResolvedRootOrigin,
  config: AntigravityConfig | null,
): Promise<AcpResolvedSkillRoot[]> {
  const roots: AcpResolvedSkillRoot[] = [];
  for (const pluginRootPath of await childDirectoryPaths(pluginsPath)) {
    if (await pluginEnabled(pluginRootPath, config)) {
      roots.push(
        skillsRoot({
          origin,
          path: path.join(pluginRootPath, "skills"),
          recursive: false,
        }),
      );
    }
  }
  return roots;
}

async function projectPluginsPaths(
  args: AcpNativeRootsResolverArgs,
): Promise<string[]> {
  if (args.cwd === null) {
    return [];
  }
  const { directories } = await resolveProjectAncestorDirectories(args.cwd);
  return directories.flatMap((directoryPath) =>
    PROJECT_PLUGIN_DIRECTORIES.map((directoryName) =>
      path.join(directoryPath, directoryName, "plugins"),
    ),
  );
}

export const resolveAntigravityNativeRoots: AcpNativeRootsResolver = async (
  args,
) => {
  const cliDir = resolveAntigravityCliDir(args.homeDir, args.env);
  const geminiDir = path.dirname(cliDir);
  const config = await readJsonFile(
    path.join(geminiDir, "config", "config.json"),
    configSchema,
  );
  const skills: AcpResolvedSkillRoot[] = [
    skillsRoot({
      origin: "user",
      path: path.join(cliDir, "skills"),
      recursive: true,
    }),
    skillsRoot({
      origin: "user",
      path: path.join(geminiDir, "skills"),
      recursive: true,
    }),
  ];
  for (const pluginsPath of await projectPluginsPaths(args)) {
    skills.push(...(await pluginSkillRoots(pluginsPath, "project", config)));
  }
  for (const pluginsPath of [
    path.join(geminiDir, "config", "plugins"),
    path.join(geminiDir, "plugins"),
  ]) {
    skills.push(...(await pluginSkillRoots(pluginsPath, "user", config)));
  }
  return { skills };
};
