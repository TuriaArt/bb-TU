#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const DEFAULT_PACKAGES = [
  "packages/domain",
  "packages/i18n",
  "packages/desktop-contract",
  "packages/server-contract",
  "packages/client-core",
  "packages/sdk",
  "packages/plugin-sdk",
  "apps/server",
  "apps/app",
  "apps/cli",
  "apps/desktop",
];

function resolveTscEntrypoint() {
  const require = createRequire(join(repoRoot, "package.json"));
  const tsPkgPath = require.resolve("typescript/package.json");
  const tsDir = dirname(tsPkgPath);

  const candidates = [
    join(tsDir, "lib", "tsc.js"),
    join(tsDir, "bin", "tsc"),
    join(tsDir, "bin", "tsc6"),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Could not find tsc entrypoint inside ${tsDir}. Checked: ${candidates.join(", ")}`,
  );
}

function buildPackageNameMap() {
  const map = new Map();
  for (const group of ["packages", "apps", "plugins"]) {
    const groupDir = join(repoRoot, group);
    if (!existsSync(groupDir)) continue;
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pkgDir = join(groupDir, entry.name);
      const pkgJsonPath = join(pkgDir, "package.json");
      if (!existsSync(pkgJsonPath)) continue;
      try {
        const pkgJson = JSON.parse(readFileSync(pkgJsonPath, "utf8"));
        if (typeof pkgJson.name === "string" && pkgJson.name.length > 0) {
          map.set(pkgJson.name, relative(repoRoot, pkgDir));
        }
      } catch {
        // Ignore malformed package.json
      }
    }
  }
  return map;
}

function parseTargets(argv) {
  const rawTargets = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--filter") {
      const next = argv[i + 1];
      if (next) {
        rawTargets.push(next);
        i += 1;
      }
      continue;
    }
    if (arg.startsWith("--filter=")) {
      rawTargets.push(arg.slice("--filter=".length));
      continue;
    }
    if (arg.startsWith("-")) {
      continue;
    }
    rawTargets.push(arg);
  }

  if (rawTargets.length === 0) {
    return DEFAULT_PACKAGES;
  }

  let pkgMap = null;
  const resolved = [];
  for (const target of rawTargets) {
    const normalized = target.replace(/\/tsconfig\.json$/, "").replace(/\/+$/, "");
    const directTsconfig = resolve(repoRoot, normalized, "tsconfig.json");
    if (existsSync(directTsconfig)) {
      resolved.push(relative(repoRoot, resolve(repoRoot, normalized)));
      continue;
    }

    if (!pkgMap) {
      pkgMap = buildPackageNameMap();
    }
    const mappedDir = pkgMap.get(target);
    if (mappedDir && existsSync(join(repoRoot, mappedDir, "tsconfig.json"))) {
      resolved.push(mappedDir);
      continue;
    }

    throw new Error(
      `Cannot find tsconfig.json for target "${target}" (checked ${directTsconfig})`,
    );
  }

  return resolved;
}

function runTscForTarget(tscPath, targetDir) {
  const tsconfigPath = join(repoRoot, targetDir, "tsconfig.json");
  const start = performance.now();
  const result = spawnSync(
    process.execPath,
    [tscPath, "-p", tsconfigPath, "--noEmit"],
    {
      cwd: repoRoot,
      encoding: "utf8",
    },
  );
  const elapsedSec = ((performance.now() - start) / 1000).toFixed(2);
  const ok = result.status === 0;
  const icon = ok ? "✓" : "✗";
  console.log(`${icon} ${targetDir} (${elapsedSec}s)`);

  if (!ok) {
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
    if (output) {
      console.error(output);
    }
  }

  return ok;
}

function main() {
  const tscPath = resolveTscEntrypoint();
  const targets = parseTargets(process.argv.slice(2));
  const totalStart = performance.now();
  let hasError = false;

  for (const target of targets) {
    const ok = runTscForTarget(tscPath, target);
    if (!ok) {
      hasError = true;
    }
  }

  const totalSec = ((performance.now() - totalStart) / 1000).toFixed(2);
  console.log(
    hasError
      ? `typecheck:tsc finished with errors in ${totalSec}s`
      : `typecheck:tsc passed (${targets.length} target${targets.length === 1 ? "" : "s"}) in ${totalSec}s`,
  );
  process.exit(hasError ? 1 : 0);
}

main();
