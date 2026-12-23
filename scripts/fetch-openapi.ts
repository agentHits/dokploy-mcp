import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const OUTPUT_PATH = resolve(import.meta.dirname, "../src/generated/openapi.json");
const USAGE = `Usage: bun run fetch-openapi <file or URL>

The spec has to describe the panel this server talks to. For the fork, run
"bun run generate:openapi" in the panel repository and pass its openapi.json.
https://docs.dokploy.com/openapi.json describes the upstream panel and lacks the
fork's operations and fields.`;

async function readSpec(source: string): Promise<string> {
  if (!/^https?:\/\//.test(source)) {
    return readFileSync(source, "utf8");
  }
  const response = await fetch(source);
  if (!response.ok) {
    throw new Error(`Failed to fetch: ${response.status} ${response.statusText}`);
  }
  return await response.text();
}

async function main() {
  const source = process.argv[2];
  if (!source) {
    throw new Error(USAGE);
  }

  console.log(`Reading OpenAPI spec from ${source}...`);
  const spec = JSON.parse(await readSpec(source));
  const paths = Object.keys(spec.paths || {});
  if (paths.length === 0) {
    throw new Error("The spec has no paths");
  }
  console.log(`Found ${paths.length} endpoints`);

  writeFileSync(OUTPUT_PATH, JSON.stringify(spec, null, 2));
  console.log(`Written to ${OUTPUT_PATH}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
