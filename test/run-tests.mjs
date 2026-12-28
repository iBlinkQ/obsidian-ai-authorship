import { build } from "esbuild";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const testFiles = readdirSync("test")
  .filter((name) => name.endsWith(".test.ts"))
  .map((name) => join("test", name));

const outDir = mkdtempSync(join(tmpdir(), "ai-authorship-test-"));

try {
  await build({
    entryPoints: testFiles,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outdir: outDir,
    outExtension: { ".js": ".mjs" },
  });

  const builtFiles = readdirSync(outDir)
    .filter((name) => name.endsWith(".mjs"))
    .map((name) => join(outDir, name));

  const result = spawnSync(process.execPath, ["--test", ...builtFiles], {
    stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
