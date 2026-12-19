import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const CODE_EXTENSIONS = new Set([".js", ".mjs", ".cjs", ".ts", ".mts", ".cts"]);
export const PLUGIN_BUILD_CODE_DIGEST_FILE = "plugin-build-code-digest.txt";

let pending: Promise<string> | undefined;

async function digestCode(directory: string): Promise<string> {
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  const files = entries
    .filter(
      (entry) => entry.isFile() && CODE_EXTENSIONS.has(extname(entry.name)),
    )
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)))
    .filter((path) => !path.split(sep).includes("node_modules"))
    .sort();
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(`${file}\0`);
    hash.update(await readFile(join(directory, file)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export async function writePluginBuildCodeDigest(
  directory: string,
): Promise<string> {
  const digest = await digestCode(directory);
  await writeFile(
    join(directory, PLUGIN_BUILD_CODE_DIGEST_FILE),
    `${digest}\n`,
    "utf8",
  );
  return digest;
}

export async function pluginBuildCodeDigestFrom(
  directory: string,
): Promise<string> {
  try {
    const digest = (
      await readFile(join(directory, PLUGIN_BUILD_CODE_DIGEST_FILE), "utf8")
    ).trim();
    if (/^[a-f0-9]{64}$/u.test(digest)) return digest;
  } catch {
    // Development source trees do not have a build-time digest sidecar.
  }
  return digestCode(directory);
}

export function pluginBuildCodeDigest(): Promise<string> {
  pending ??= pluginBuildCodeDigestFrom(
    dirname(fileURLToPath(import.meta.url)),
  ).catch((error: unknown) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
