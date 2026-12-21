import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  pluginBuildCodeDigestFrom,
  PLUGIN_BUILD_CODE_DIGEST_FILE,
  writePluginBuildCodeDigest,
} from "./code-digest.js";

describe("plugin build code digest", () => {
  const directories: string[] = [];

  afterEach(async () => {
    await Promise.all(
      directories
        .splice(0)
        .map((directory) => rm(directory, { recursive: true, force: true })),
    );
  });

  async function createDirectory(): Promise<string> {
    const directory = await mkdtemp(join(tmpdir(), "bb-plugin-code-digest-"));
    directories.push(directory);
    return directory;
  }

  it("uses a precomputed digest sidecar instead of scanning code files", async () => {
    const directory = await createDirectory();
    await mkdir(join(directory, "nested"), { recursive: true });
    await mkdir(join(directory, "node_modules"), { recursive: true });
    await writeFile(join(directory, "index.js"), "export const answer = 42;\n");
    await writeFile(join(directory, "nested", "entry.ts"), "export {};\n");
    await writeFile(join(directory, "node_modules", "ignored.js"), "ignored\n");

    const digest = await writePluginBuildCodeDigest(directory);
    expect(digest).toMatch(/^[a-f0-9]{64}$/u);
    expect(
      await readFile(join(directory, PLUGIN_BUILD_CODE_DIGEST_FILE), "utf8"),
    ).toBe(`${digest}\n`);

    await writeFile(join(directory, "index.js"), "changed after build\n");
    await expect(pluginBuildCodeDigestFrom(directory)).resolves.toBe(digest);
  });

  it("falls back to hashing the code directory when the sidecar is missing or invalid", async () => {
    const directory = await createDirectory();
    await writeFile(join(directory, "index.js"), "export {};\n");

    const initialDigest = await pluginBuildCodeDigestFrom(directory);
    await writeFile(
      join(directory, PLUGIN_BUILD_CODE_DIGEST_FILE),
      "not-a-sha256-digest\n",
    );
    await writeFile(
      join(directory, "index.js"),
      "export const changed = true;\n",
    );

    await expect(pluginBuildCodeDigestFrom(directory)).resolves.not.toBe(
      initialDigest,
    );
  });
});
