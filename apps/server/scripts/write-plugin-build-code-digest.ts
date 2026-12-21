import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { writePluginBuildCodeDigest } from "@bb/plugin-build";

const serverRoot = dirname(fileURLToPath(import.meta.url));
const distDir = resolve(serverRoot, "../dist");
const digest = await writePluginBuildCodeDigest(distDir);
process.stdout.write(`Wrote plugin build code digest ${digest}\n`);
