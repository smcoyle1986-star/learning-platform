import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "upload-resource-assets.mjs");
const result = spawnSync(process.execPath, [script, "legacy", ...process.argv.slice(2)], { stdio: "inherit" });
process.exitCode = result.status ?? 1;
