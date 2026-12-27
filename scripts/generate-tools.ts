import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { type JsonSchema, jsonSchemaToZod } from "json-schema-to-zod";
import { z } from "zod";
import { envApplyTool, envKeysTool, FULL_ENV_FIELDS } from "../src/envTools.js";
import type { ToolDefinition } from "../src/types.js";

interface OpenAPISpec {
  paths: Record<string, Record<string, OperationObject>>;
}

interface OperationObject {
  operationId: string;
  tags?: string[];
  summary?: string;
  description?: string;
  parameters?: ParameterObject[];
  requestBody?: {
    content: {
      "application/json": {
        schema: JsonSchema;
      };
    };
  };
  responses?: Record<
    string,
    {
      content?: {
        "application/json"?: {
          schema: JsonSchema;
        };
      };
    }
  >;
}

interface ParameterObject {
  name: string;
  in: string;
  schema: JsonSchema;
  required?: boolean;
  description?: string;
}

const SPEC_PATH = resolve(import.meta.dirname, "../src/generated/openapi.json");
const OUTPUT_PATH = resolve(import.meta.dirname, "../src/generated/tools.ts");
const TOOLS_MD_PATH = resolve(import.meta.dirname, "../TOOLS.md");
// The panel derives this operationId from the procedure name. Clients and the
// freeze and log checks in src/handler.ts know the tool by its first name.
const TOOL_NAME_OVERRIDES: Record<string, string> = {
  "/application/env/upsert": "application-env-upsert",
};

// Upstream SCIM endpoints were removed in Dokploy and return HTTP 404; exclude
// them here so future OpenAPI refreshes never resurrect dead tools.
const EXCLUDED_PATHS = new Set([
  "/scim.listProviders",
  "/scim.generateToken",
  "/scim.deleteProvider",
]);

// Operations that never become tools: the panel refuses them to API keys, or
// they hand out a credential this server would only redact, or they need a
// person to decide (accounts, ownership, spending money, sign-in protection).
const PERSON_ONLY_PATHS = [
  /\.reveal[A-Z]/,
  /\.(regenerate|remove)WebhookSecret$/,
  /^\/backup\.(getDownloadUrl|stageRestoreKey)$/,
  /^\/cloudServer\./,
  /^\/compose\.loadComposeVariables$/,
  /^\/domainOverview\.exportCertificate$/,
  /^\/mcp\.(revokeConnection|updateSettings)$/,
  /^\/organization\.update(SensitiveActionVerification|SignInRequirement)$/,
  /^\/ownershipTransfer\./,
  /^\/projectExportImport\./,
  /^\/scim\.(createConnection|rotateCredential)$/,
  /^\/sensitiveAction\./,
  /^\/server\.generateConnectCommand$/,
  /^\/settings\.updateS3EnvAuth$/,
  /^\/user\.(deleteAccount|deleteAccountByEmail|listImpersonatableUsers|requestAccountDeletionCode)$/,
  // Written by hand in src/envTools.ts, with checks a generated tool lacks.
  /^\/env\./,
];

function isExcludedPath(path: string): boolean {
  return EXCLUDED_PATHS.has(path) || PERSON_ONLY_PATHS.some((pattern) => pattern.test(path));
}

// Tools that change something that already exists.
const CHANGES_EXISTING = /-(update|save|set[A-Z])/;

// Destructive although the name does not say so: they can cut access to the
// server or the panel, or run any command.
const DESTRUCTIVE_PATHS = new Set([
  "/compose.saveEnvironment",
  "/domainOverview.recoverTraefik",
  "/sandbox.exec",
  "/sandbox.kill",
  "/serverSecurity.banIp",
  "/serverSecurity.configureFail2ban",
  "/serverSecurity.disconnectSession",
  "/serverSecurity.updateSshSettings",
  "/settings.fixCertificateConflicts",
  "/settings.freeUpdateDiskSpace",
  "/settings.togglePanelPort",
  "/settings.updateTraefik",
]);

interface ExactPathPolicy {
  name: string;
  title: string;
  tag: string;
  description: string;
  execution: "compose-env-upsert" | "compose-deploy-exact" | "deployment-reconcile";
  idempotent?: boolean;
}

const EXACT_PATH_POLICIES: Record<string, ExactPathPolicy> = {
  "POST /compose/env/upsert": {
    name: "compose_env_upsert",
    title: "Compose Env Upsert",
    tag: "compose",
    description:
      "Add or update individual compose env variables without replacing the whole env; all other variables and secrets are preserved and values are never returned. Step 1: call with dryRun=true and no expectedRevision to get 'revision'. Step 2: call with dryRun=false and expectedRevision set to that revision. On a revision conflict, repeat step 1.",
    execution: "compose-env-upsert",
  },
  "POST /compose/deploy/exact": {
    name: "compose_deploy_exact",
    title: "Compose Deploy Exact",
    tag: "compose",
    description:
      "Deploy an exact compose Git revision with a caller-owned idempotency key and bounded identical-request retries.",
    execution: "compose-deploy-exact",
    idempotent: true,
  },
  "POST /deployment/reconcile": {
    name: "deployment_reconcile",
    title: "Deployment Reconcile",
    tag: "deployment",
    description:
      "Inspect deployment recovery state and conditionally repair only an eligible queue-empty operation.",
    execution: "deployment-reconcile",
  },
};

function deriveAnnotations(
  method: string,
  operationId: string,
  path: string,
  policy?: ExactPathPolicy,
): string {
  const id = operationId.toLowerCase();
  const isRead = method === "get";
  const isDelete = id.includes("delete") || id.includes("remove");

  const annotations: Record<string, boolean> = {};

  if (isRead) {
    annotations.readOnlyHint = true;
    annotations.idempotentHint = true;
  }
  if (isDelete || policy || DESTRUCTIVE_PATHS.has(path)) {
    annotations.destructiveHint = true;
  }
  if (policy?.idempotent) {
    annotations.idempotentHint = true;
  }
  annotations.openWorldHint = true;

  return JSON.stringify(annotations);
}

function getProjectingResponseSchema(op: OperationObject): string | undefined {
  const schema = op.responses?.["200"]?.content?.["application/json"]?.schema;
  if (!schema) {
    return undefined;
  }

  const removeAdditionalProperties = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(removeAdditionalProperties);
    }
    if (typeof value !== "object" || value === null) {
      return value;
    }

    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "additionalProperties")
        .map(([key, entry]) => [key, removeAdditionalProperties(entry)]),
    );
  };

  return jsonSchemaToZod(removeAdditionalProperties(schema) as JsonSchema, { zodVersion: 4 });
}

// Zod checks .max() before it parses the elements, so an oversized input
// array is rejected with one issue instead of one per element
// (GHSA-mrhx-c7xc-m3w5). Response schemas keep their arrays unbounded.
const MAX_INPUT_ARRAY_ITEMS = 1000;

function adaptInputSchema<T>(schema: T): T {
  if (Array.isArray(schema)) {
    return schema.map(adaptInputSchema) as T;
  }
  if (typeof schema !== "object" || schema === null) {
    return schema;
  }
  const record: Record<string, unknown> = Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [key, adaptInputSchema(value)]),
  );
  if (
    record.type === "array" &&
    (typeof record.maxItems !== "number" || record.maxItems > MAX_INPUT_ARRAY_ITEMS)
  ) {
    record.maxItems = MAX_INPUT_ARRAY_ITEMS;
  }
  // json-schema-to-zod writes these formats as .ip(), which Zod 4 does not have.
  // The pattern the panel sends along checks the same thing.
  if ((record.format === "ipv4" || record.format === "ipv6") && record.pattern !== undefined) {
    delete record.format;
  }
  return record as T;
}

// The SDK fills a default in before the call is sent, so a tool that changes one
// setting would reset every other setting the model left out. Without defaults
// an optional field keeps its stored value, and a required one is asked for.
function withoutDefaults<T>(schema: T): T {
  if (Array.isArray(schema)) {
    return schema.map(withoutDefaults) as T;
  }
  if (typeof schema !== "object" || schema === null) {
    return schema;
  }
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => key !== "default")
      .map(([key, value]) => [
        key,
        // The keys in here are field names, and a field may be called "default".
        key === "properties"
          ? Object.fromEntries(
              Object.entries(value).map(([name, field]) => [name, withoutDefaults(field)]),
            )
          : withoutDefaults(value),
      ]),
  ) as T;
}

function formatTitle(operationId: string): string {
  // "application-create" -> "Application Create"
  return operationId
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getZodSchema(op: OperationObject, method: string, path: string): string {
  if (method === "post" && op.requestBody?.content?.["application/json"]?.schema) {
    const bodySchema = adaptInputSchema(op.requestBody.content["application/json"].schema);
    const sourceSchema = CHANGES_EXISTING.test(op.operationId)
      ? withoutDefaults(bodySchema)
      : bodySchema;
    const schema =
      (path === "/compose/env/upsert" || path === "/application/env/upsert") &&
      typeof sourceSchema === "object" &&
      sourceSchema !== null &&
      sourceSchema.type === "object" &&
      sourceSchema.properties?.variables
        ? {
            ...sourceSchema,
            properties: {
              ...sourceSchema.properties,
              variables: {
                ...sourceSchema.properties.variables,
                minProperties: 1,
              },
            },
          }
        : sourceSchema;
    return customZodObjectSchema(schema) ?? jsonSchemaToZod(schema, { zodVersion: 4 });
  }

  if (op.parameters && op.parameters.length > 0) {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];

    for (const param of op.parameters) {
      const paramSchema =
        typeof param.schema === "object" && param.schema !== null
          ? { ...param.schema, ...(param.description ? { description: param.description } : {}) }
          : param.schema;
      properties[param.name] = paramSchema;
      if (param.required) {
        required.push(param.name);
      }
    }

    return jsonSchemaToZod(
      adaptInputSchema({
        type: "object",
        properties,
        ...(required.length > 0 ? { required } : {}),
      }),
      { zodVersion: 4 },
    );
  }

  return "z.object({})";
}

interface JsonSchemaObject {
  type?: string;
  properties?: Record<string, JsonSchemaObject>;
  required?: string[];
  anyOf?: JsonSchemaObject[];
  enum?: string[];
  items?: JsonSchemaObject;
  additionalProperties?: JsonSchemaObject | boolean;
  propertyNames?: JsonSchemaObject;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minProperties?: number;
}

function zodStringSchema(schema: JsonSchemaObject): string {
  let zod = "z.string()";
  if (schema.pattern) {
    zod += `.regex(new RegExp(${JSON.stringify(schema.pattern)}))`;
  }
  if (typeof schema.minLength === "number") {
    zod += `.min(${schema.minLength})`;
  }
  if (typeof schema.maxLength === "number") {
    zod += `.max(${schema.maxLength})`;
  }
  return zod;
}

function customZodRecordSchema(schema: JsonSchemaObject): string | null {
  if (
    schema.type !== "object" ||
    typeof schema.additionalProperties !== "object" ||
    schema.additionalProperties === null ||
    schema.additionalProperties.type !== "string" ||
    schema.propertyNames?.pattern === undefined
  ) {
    return null;
  }

  let zod = `z.record(${zodStringSchema(schema.propertyNames)}, ${zodStringSchema(schema.additionalProperties)})`;

  if (typeof schema.minProperties === "number" && schema.minProperties > 0) {
    zod += `.refine((value) => Object.keys(value).length >= ${schema.minProperties}, "At least ${schema.minProperties} propert${
      schema.minProperties === 1 ? "y is" : "ies are"
    } required")`;
  }

  return zod;
}

function customZodObjectSchema(schema: JsonSchema): string | null {
  if (
    typeof schema !== "object" ||
    schema === null ||
    schema.type !== "object" ||
    !schema.properties
  ) {
    return null;
  }

  const objectSchema = schema as JsonSchemaObject;
  const requiredSet = new Set(objectSchema.required || []);
  const propertyEntries = Object.entries(objectSchema.properties).map(([name, propSchema]) => ({
    name,
    propSchema,
    customSchema: customZodRecordSchema(propSchema),
  }));

  if (!propertyEntries.some((entry) => entry.customSchema !== null)) {
    return null;
  }

  const entries = propertyEntries.map(({ name, propSchema, customSchema }) => {
    const propertySchema =
      customSchema ?? jsonSchemaToZod(propSchema as JsonSchema, { zodVersion: 4 });
    return `${JSON.stringify(name)}: ${propertySchema}${requiredSet.has(name) ? "" : ".optional()"}`;
  });

  let zod = `z.object({ ${entries.join(", ")} })`;
  if (objectSchema.additionalProperties === false) {
    zod += ".strict()";
  }
  return zod;
}

interface ToolMdEntry {
  operationId: string;
  method: string;
  tag: string;
  description: string;
  params: { name: string; type: string; required: boolean }[];
}

function schemaTypeToString(schema: JsonSchemaObject): string {
  if (schema.enum) {
    return schema.enum.map((v) => `"${v}"`).join(" | ");
  }
  if (schema.anyOf) {
    return schema.anyOf.map((s) => s.type || "unknown").join(" | ");
  }
  if (schema.type === "array" && schema.items) {
    return `${schemaTypeToString(schema.items)}[]`;
  }
  return schema.type || "unknown";
}

function extractParams(op: OperationObject, method: string): ToolMdEntry["params"] {
  const params: ToolMdEntry["params"] = [];

  if (method === "post" && op.requestBody?.content?.["application/json"]?.schema) {
    const schema = op.requestBody.content["application/json"].schema;
    if (typeof schema === "object" && schema !== null && "properties" in schema) {
      const s = schema as JsonSchemaObject;
      const requiredSet = new Set(s.required || []);
      for (const [name, propSchema] of Object.entries(s.properties || {})) {
        params.push({
          name,
          type: schemaTypeToString(propSchema),
          required: requiredSet.has(name),
        });
      }
    }
  }

  if (op.parameters) {
    for (const param of op.parameters) {
      const pSchema = typeof param.schema === "object" && param.schema !== null ? param.schema : {};
      params.push({
        name: param.name,
        type: schemaTypeToString(pSchema as JsonSchemaObject),
        required: param.required ?? false,
      });
    }
  }

  return params;
}

// The server never lists a tool that needs a whole env text (see
// requiresFullEnvText in src/envTools.ts), so TOOLS.md leaves it out as well.
function requiresFullEnvText(op: OperationObject): boolean {
  const schema = op.requestBody?.content?.["application/json"]?.schema;
  if (typeof schema !== "object" || schema === null) {
    return false;
  }
  const required = (schema as JsonSchemaObject).required ?? [];
  return FULL_ENV_FIELDS.some((field) => required.includes(field));
}

function handWrittenToolEntry(tool: ToolDefinition): ToolMdEntry {
  const schema = z.toJSONSchema(tool.schema, {
    io: "input",
    unrepresentable: "any",
  }) as JsonSchemaObject;
  const requiredSet = new Set(schema.required || []);
  return {
    operationId: tool.name,
    method: tool.method,
    tag: tool.tag,
    description: tool.description,
    params: Object.entries(schema.properties || {}).map(([name, propSchema]) => ({
      name,
      type: schemaTypeToString(propSchema),
      required: requiredSet.has(name),
    })),
  };
}

function generateToolsMd(entries: ToolMdEntry[]): string {
  const grouped = new Map<string, ToolMdEntry[]>();
  for (const entry of entries) {
    const list = grouped.get(entry.tag) || [];
    list.push(entry);
    grouped.set(entry.tag, list);
  }

  const lines: string[] = [
    "# Dokploy MCP Server - Tools Documentation",
    "",
    "> Auto-generated from src/generated/openapi.json. Run `bun run generate` to update.",
    "",
    `- **Total Tools**: ${entries.length}`,
    `- **Categories**: ${grouped.size}`,
    "",
    "Tools that need a whole env text (`*-saveEnvironment`, `settings-writeTraefikEnv`) are not exposed. Variables are managed with `env-keys` and `env-apply`, which never return values.",
    "",
    "## Categories",
    "",
  ];

  // Table of contents
  const sortedTags = [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (const [tag, tools] of sortedTags) {
    lines.push(`- [${tag}](#${tag}) (${tools.length} tools)`);
  }
  lines.push("");

  // Each category
  for (const [tag, tools] of sortedTags) {
    lines.push(`## ${tag}`, "");
    lines.push("| Tool | Method | Parameters |");
    lines.push("|------|--------|------------|");

    for (const tool of tools) {
      const requiredParams = tool.params.filter((p) => p.required);
      const optionalParams = tool.params.filter((p) => !p.required);

      const parts: string[] = [];
      if (requiredParams.length > 0) {
        parts.push(requiredParams.map((p) => `\`${p.name}\` (${p.type})`).join(", "));
      }
      if (optionalParams.length > 0) {
        const optCount = optionalParams.length;
        if (optCount <= 3) {
          parts.push(optionalParams.map((p) => `\`${p.name}\`?`).join(", "));
        } else {
          parts.push(`+${optCount} optional`);
        }
      }
      if (parts.length === 0) {
        parts.push("None");
      }

      lines.push(`| \`${tool.operationId}\` | ${tool.method} | ${parts.join(", ")} |`);
    }
    lines.push("");
  }

  lines.push(
    "## Annotations",
    "",
    "All tools include semantic annotations to help MCP clients understand their behavior:",
    "",
    "- **readOnlyHint**: GET endpoints that only retrieve data",
    "- **destructiveHint**: Mutations that delete, replace, deploy, or conditionally repair resources",
    "- **idempotentHint**: GET endpoints and exact deploy repeated with identical arguments only",
    "- **openWorldHint**: All tools interact with the external Dokploy API",
    "",
  );

  return lines.join("\n");
}

function main() {
  console.log("Reading OpenAPI spec...");
  const spec: OpenAPISpec = JSON.parse(readFileSync(SPEC_PATH, "utf-8"));
  const paths = Object.entries(spec.paths);
  console.log(`Processing ${paths.length} paths...`);

  const tools: string[] = [];
  const mdEntries: ToolMdEntry[] = [];
  let errorCount = 0;

  for (const [path, methods] of paths) {
    if (isExcludedPath(path)) {
      continue;
    }
    for (const [method, op] of Object.entries(methods)) {
      const operationId = op.operationId;
      if (!operationId) {
        console.warn(`Skipping ${method.toUpperCase()} ${path}: no operationId`);
        continue;
      }

      try {
        const exactPolicy = EXACT_PATH_POLICIES[`${method.toUpperCase()} ${path}`];
        const toolName = exactPolicy?.name ?? TOOL_NAME_OVERRIDES[path] ?? operationId;
        const zodSchema = getZodSchema(op, method, path);
        const sourceDescription =
          path === "/compose.saveEnvironment"
            ? "HIGH RISK: full environment replacement. Use only when intentionally replacing the complete compose environment; never use redacted or reconstructed values."
            : exactPolicy?.description ||
              op.summary ||
              op.description ||
              `${method.toUpperCase()} ${path}`;
        const description = sourceDescription.replace(/`/g, "'").replace(/\\/g, "\\\\");
        const title = exactPolicy?.title ?? formatTitle(toolName);
        const annotations = deriveAnnotations(method, operationId, path, exactPolicy);
        const tag = exactPolicy?.tag ?? op.tags?.[0] ?? "unknown";
        const outputSchema = exactPolicy ? getProjectingResponseSchema(op) : undefined;

        if (exactPolicy && !outputSchema) {
          throw new Error("missing 200 application/json response schema for recovery tool");
        }

        tools.push(`  {
    name: ${JSON.stringify(toolName)},
    description: ${JSON.stringify(description)},
    tag: ${JSON.stringify(tag)},
    method: ${JSON.stringify(method.toUpperCase() as "GET" | "POST")},
    path: ${JSON.stringify(path)},
    schema: ${zodSchema},
    annotations: {
      title: ${JSON.stringify(title)},
      ...${annotations},
    },${
      exactPolicy
        ? `\n    execution: { kind: ${JSON.stringify(exactPolicy.execution)}, maxAttempts: 3 },\n    outputSchema: ${outputSchema},`
        : ""
    }
  }`);

        if (!requiresFullEnvText(op)) {
          mdEntries.push({
            operationId: toolName,
            method: method.toUpperCase(),
            tag,
            description,
            params: extractParams(op, method),
          });
        }
      } catch (err) {
        errorCount++;
        console.error(`Error processing ${operationId}:`, (err as Error).message);
      }
    }
  }

  // Write generated tools.ts
  const output = `// AUTO-GENERATED FILE — DO NOT EDIT MANUALLY
// Generated from openapi.json
// Run \`bun run generate\` to regenerate

import { z } from "zod";
import type { ToolDefinition } from "../types.js";

export const generatedTools: ToolDefinition[] = [
${tools.join(",\n")},
];
`;

  writeFileSync(OUTPUT_PATH, output);
  console.log(`Generated ${tools.length} tools (${errorCount} errors) -> ${OUTPUT_PATH}`);

  for (const tool of [envKeysTool, envApplyTool]) {
    mdEntries.push(handWrittenToolEntry(tool));
  }

  // Write TOOLS.md
  const md = generateToolsMd(mdEntries);
  writeFileSync(TOOLS_MD_PATH, md);
  console.log(`Generated TOOLS.md with ${mdEntries.length} tools -> ${TOOLS_MD_PATH}`);
}

main();
