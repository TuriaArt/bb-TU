import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writePluginBuildCodeDigest } from "../../../packages/plugin-build/src/code-digest.ts";

const serverRoot = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(serverRoot, "../dist");
const digest = await writePluginBuildCodeDigest(distDir);
process.stdout.write(`Wrote plugin build code digest ${digest}\n`);
