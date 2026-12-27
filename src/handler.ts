import {
  checkEnvToolInput,
  ENV_LAYOUT_PATH,
  findFullEnvField,
  findLayoutProblem,
  isBlindEnvTool,
  keepShownComments,
  parseEnvToolOutput,
  readLayoutOutput,
  withoutRefCommentTexts,
} from "./envTools.js";
import type { ToolDefinition } from "./types.js";
import apiClient from "./utils/apiClient.js";
import {
  classifyFailure,
  getApiFailureMeta,
  getHttpStatus,
  getSafeFailureDetails,
  isRetryableTransportError,
} from "./utils/apiErrors.js";
import { getClientConfig } from "./utils/clientConfig.js";
import { createLogger } from "./utils/logger.js";
import { redactSensitive } from "./utils/redactSensitive.js";
import { type FormattedResponse, ResponseFormatter } from "./utils/responseFormatter.js";
import {
  PANEL_REDACTED,
  panelTokenAt,
  REDACTED,
  SECRET_PLACEHOLDERS,
} from "./utils/scrubSecrets.js";

const logger = createLogger("ToolHandler");
const FINAL_OPERATION_STATUSES = new Set(["running", "succeeded", "failed"]);
const DEPLOY_FREEZE_GUARDED_TOOLS = new Set([
  "compose-deploy",
  "compose_deploy_exact",
  "compose-redeploy",
  "application-deploy",
  "application-redeploy",
  "application-env-upsert",
  "deployment_reconcile",
]);
// The panel returns these file bodies base64-encoded with no encoding marker.
const BASE64_CONTENT_PATHS = new Set(["/docker.readContainerFile", "/dockerVolume.readVolumeFile"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Request fields whose values must not reach the server log. They apply to the
// logged input only: in a tool result a compose file is scrubbed but stays
// readable, and "variables" or "set" name safe metadata.
const LOG_ONLY_REDACT_FIELDS = ["composeFile", "dockerCompose"];

// The only inputs whose text the panel restores on save: a token left where it
// was keeps the hidden value. Anywhere else a token would be stored literally.
const TOKEN_WRITE_BACK_FIELDS = new Map([
  ["compose-update", "composeFile"],
  ["mounts-update", "content"],
]);

function getLoggedInputRedactFields(tool: ToolDefinition): string[] {
  if (tool.execution?.kind === "compose-env-upsert" || tool.name === "application-env-upsert") {
    return [...LOG_ONLY_REDACT_FIELDS, "variables"];
  }
  if (tool.execution?.kind === "compose-deploy-exact") {
    return [...LOG_ONLY_REDACT_FIELDS, "idempotencyKey"];
  }
  if (tool.execution?.kind === "env-apply") {
    return [...LOG_ONLY_REDACT_FIELDS, "set"];
  }
  return LOG_ONLY_REDACT_FIELDS;
}

function invalidInput(tool: ToolDefinition): FormattedResponse {
  return ResponseFormatter.error(
    `Invalid input for ${tool.name}`,
    "The request did not satisfy the safe recovery contract",
  );
}

function redactedTextWriteBack(tool: ToolDefinition): FormattedResponse {
  return ResponseFormatter.error(
    `Invalid input for ${tool.name}`,
    "The input contains redacted text that cannot be written back. [REDACTED] and the bare __DOKPLOY_REDACTED_SECRET__ stand in for a secret this server never shows and can never be written back: leave the field out to keep the stored value. Tokens of the form __DOKPLOY_REDACTED_SECRET__XXXXXXXXXXXX__ may be sent back unchanged, each where it was, only in a compose file (compose-update, field composeFile) or a file mount (mounts-update, field content): the panel then keeps the hidden value. Never invent or alter a token. To change a secret in a compose file, replace the inline value with a variable reference and set that variable with env-apply.",
  );
}

function redactedLayoutComment(tool: ToolDefinition): FormattedResponse {
  return ResponseFormatter.error(
    `Invalid input for ${tool.name}`,
    "The layout contains redacted text that cannot be written back: a comment text with [REDACTED] or __DOKPLOY_REDACTED_SECRET__ that differs from the text env-keys shows for that ref. To keep such a comment, send it with its ref alone; a changed text must not contain those placeholders. Nothing was changed.",
  );
}

function missingAzureDevopsToken(tool: ToolDefinition): FormattedResponse {
  return ResponseFormatter.error(
    `Invalid input for ${tool.name}`,
    "personalAccessToken is required when updating Azure DevOps settings or testing an existing connection",
  );
}

function requiresAzureDevopsToken(tool: ToolDefinition, input: Record<string, unknown>): boolean {
  const hasToken =
    typeof input.personalAccessToken === "string" && input.personalAccessToken.trim().length > 0;
  if (tool.name === "azureDevops-update") {
    return !hasToken;
  }
  if (tool.name === "azureDevops-testConnection") {
    const hasExistingId = typeof input.azureDevopsId === "string" && input.azureDevopsId.length > 0;
    return hasExistingId && !hasToken;
  }
  return false;
}

function fullEnvWriteBlocked(tool: ToolDefinition): FormattedResponse {
  return ResponseFormatter.error(
    `${tool.name} cannot write env fields`,
    "The fields env, buildArgs, buildSecrets, previewEnv, previewBuildArgs and previewBuildSecrets replace a whole variable list that this server never shows, so this tool does not accept them, not even to clear them. Leave them out. Use env-keys to list variable names and env-apply to set, generate, copy or remove individual variables; preview deployment variables can only be edited in the Dokploy panel.",
  );
}

function containsSecretPlaceholder(value: unknown): boolean {
  if (typeof value === "string") {
    return SECRET_PLACEHOLDERS.some((placeholder) => value.includes(placeholder));
  }
  if (Array.isArray(value)) {
    return value.some(containsSecretPlaceholder);
  }
  return isRecord(value) && Object.values(value).some(containsSecretPlaceholder);
}

function hasOnlyRestorableTokens(text: string): boolean {
  if (text.includes(REDACTED)) return false;

  let tokenEnd = 0;
  for (
    let index = text.indexOf(PANEL_REDACTED);
    index !== -1;
    index = text.indexOf(PANEL_REDACTED, index + 1)
  ) {
    const token = panelTokenAt(text, index);
    // A placeholder that starts inside the previous token shares its closing
    // "__", so one of the two is not what the panel issued.
    if (token === undefined || index < tokenEnd) return false;
    tokenEnd = index + token.length;
  }
  return true;
}

function containsForbiddenPlaceholder(tool: ToolDefinition, input: Record<string, unknown>) {
  const restorableField = TOKEN_WRITE_BACK_FIELDS.get(tool.name);
  return Object.entries(input).some(([field, value]) =>
    field === restorableField && typeof value === "string"
      ? !hasOnlyRestorableTokens(value)
      : containsSecretPlaceholder(value),
  );
}

async function postWithBoundedRetry(
  path: string,
  body: Record<string, unknown>,
  maxAttempts: number,
) {
  let attempt = 0;
  while (attempt < maxAttempts) {
    attempt += 1;
    try {
      return await apiClient.post(path, body);
    } catch (error) {
      if (attempt >= maxAttempts || !isRetryableTransportError(error)) {
        throw error;
      }
    }
  }
  throw new Error("unreachable retry state");
}

function parseRecoveryResponse(tool: ToolDefinition, value: unknown): Record<string, unknown> {
  const parsed = tool.outputSchema?.safeParse(value);
  if (!parsed?.success || !isRecord(parsed.data)) {
    throw new Error("invalid recovery response");
  }
  return parsed.data;
}

async function executeComposeEnvUpsert(
  tool: ToolDefinition,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const composeId = input.composeId as string;
  const variables = input.variables as Record<string, string>;
  const dryRun = input.dryRun === true;
  const expectedRevision =
    typeof input.expectedRevision === "string" ? input.expectedRevision : undefined;

  if (dryRun) {
    const previewBody: Record<string, unknown> = {
      composeId,
      variables,
      dryRun: true,
      ...(expectedRevision === undefined ? {} : { expectedRevision }),
    };
    const response = await postWithBoundedRetry(
      tool.path,
      previewBody,
      tool.execution?.maxAttempts ?? 1,
    );
    return parseRecoveryResponse(tool, response.data);
  }

  const previewBody = {
    composeId,
    variables,
    dryRun: true,
    expectedRevision,
  };
  const previewResponse = await postWithBoundedRetry(
    tool.path,
    previewBody,
    tool.execution?.maxAttempts ?? 1,
  );
  const preview = parseRecoveryResponse(tool, previewResponse.data);

  if (
    preview.composeId !== composeId ||
    preview.dryRun !== true ||
    preview.revision !== expectedRevision
  ) {
    throw new Error("invalid conditional preview");
  }

  const writeBody = {
    composeId,
    variables,
    dryRun: false,
    expectedRevision: preview.revision,
  };
  const writeResponse = await apiClient.post(tool.path, writeBody);
  const result = parseRecoveryResponse(tool, writeResponse.data);
  if (result.composeId !== composeId) {
    throw new Error("invalid compose env response identity");
  }
  return result;
}

async function executeExactDeploy(
  tool: ToolDefinition,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const body = {
    composeId: input.composeId,
    expectedRevision: input.expectedRevision,
    idempotencyKey: input.idempotencyKey,
    ...(input.force !== undefined ? { force: input.force } : {}),
  };
  const response = await postWithBoundedRetry(tool.path, body, tool.execution?.maxAttempts ?? 1);
  const result = parseRecoveryResponse(tool, response.data);
  if (result.composeId !== input.composeId || result.sourceRevision !== input.expectedRevision) {
    throw new Error("invalid exact deploy response identity");
  }
  return result;
}

function canRepairReconcile(inspect: Record<string, unknown>): boolean {
  const queue = inspect.queue;
  return (
    isRecord(queue) &&
    queue.state === "queue-empty" &&
    typeof inspect.operationStatus === "string" &&
    !FINAL_OPERATION_STATUSES.has(inspect.operationStatus) &&
    inspect.deployment === null &&
    inspect.repairPerformed === false
  );
}

async function executeDeploymentReconcile(
  tool: ToolDefinition,
  input: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const inspectBody = {
    composeId: input.composeId,
    operationId: input.operationId,
    repair: false,
  };
  const inspectResponse = await postWithBoundedRetry(
    tool.path,
    inspectBody,
    tool.execution?.maxAttempts ?? 1,
  );
  const inspect = parseRecoveryResponse(tool, inspectResponse.data);

  if (inspect.composeId !== input.composeId || inspect.operationId !== input.operationId) {
    throw new Error("invalid reconcile response identity");
  }

  if (input.repair !== true || !canRepairReconcile(inspect)) {
    return inspect;
  }

  const repairBody = {
    composeId: input.composeId,
    operationId: input.operationId,
    repair: true,
    ...(input.force !== undefined ? { force: input.force } : {}),
  };
  const repairResponse = await apiClient.post(tool.path, repairBody);
  const repaired = parseRecoveryResponse(tool, repairResponse.data);
  if (repaired.composeId !== input.composeId || repaired.operationId !== input.operationId) {
    throw new Error("invalid reconcile repair response identity");
  }
  return repaired;
}

class EnvInputProblem extends Error {}
class RedactedTextInLayout extends Error {}
class StaleLayoutRevision extends Error {}

/**
 * Reads the panel layout, names layout problems, and sends comments that come
 * back as env-keys shows them by ref alone. A placeholder that is still in the
 * layout after that is redacted text the model changed, so nothing is sent.
 */
async function prepareLayoutInput(input: Record<string, unknown>) {
  const { scope, id, field } = input;
  const response = await apiClient.get(ENV_LAYOUT_PATH, { params: { scope, id, field } });
  const current = readLayoutOutput(input, response.data);
  const problem = findLayoutProblem(input, current);
  if (problem !== null) throw new EnvInputProblem(problem);
  if (current.revision !== input.expectedRevision) {
    // The texts the model saw belong to an older revision and cannot be
    // compared. Without a placeholder the panel answers 409; with one nothing
    // may be sent, so the same conflict is answered here.
    if (containsSecretPlaceholder(input.layout)) throw new StaleLayoutRevision();
    return input;
  }
  // The env-keys redaction, applied to the layout read for this call.
  const shown = redactSensitive(current, getClientConfig().extraRedactFields);
  const prepared = keepShownComments(input, shown);
  if (containsSecretPlaceholder(prepared.layout)) throw new RedactedTextInLayout();
  return prepared;
}

async function executeTool(tool: ToolDefinition, input: Record<string, unknown>) {
  switch (tool.execution?.kind) {
    case "compose-env-upsert":
      return executeComposeEnvUpsert(tool, input);
    case "compose-deploy-exact":
      return executeExactDeploy(tool, input);
    case "deployment-reconcile":
      return executeDeploymentReconcile(tool, input);
    case "env-keys": {
      const { layout, ...params } = input;
      const response = await apiClient.get(layout === true ? ENV_LAYOUT_PATH : tool.path, {
        params,
      });
      return parseEnvToolOutput(tool, input, response.data);
    }
    case "env-apply": {
      const body = Array.isArray(input.layout) ? await prepareLayoutInput(input) : input;
      const response = await apiClient.post(tool.path, body);
      return parseEnvToolOutput(tool, input, response.data);
    }
    default: {
      const response =
        tool.method === "GET"
          ? await apiClient.get(tool.path, { params: input })
          : await apiClient.post(tool.path, input);
      return response.data;
    }
  }
}

function conflictDetails(tool: ToolDefinition): string {
  if (tool.execution?.kind === "compose-env-upsert") {
    return "The compose env revision is stale or changed concurrently. Call compose_env_upsert with dryRun=true and no expectedRevision to get the current revision, then retry with it.";
  }
  if (tool.execution?.kind === "env-apply") {
    return "The env revision is stale or the variables changed concurrently. Call env-keys to get the current revision, then retry with it.";
  }
  return "The operation state changed; inspect or preview again before retrying";
}

export function createHandler(tool: ToolDefinition) {
  return async (rawInput: Record<string, unknown>) => {
    // Texts of layout comments that name a ref are checked once the panel
    // layout is read (prepareLayoutInput): they may be the shown copy of a
    // comment the model kept as it was.
    const placeholderInput =
      tool.execution?.kind === "env-apply" ? withoutRefCommentTexts(rawInput) : rawInput;
    if (containsForbiddenPlaceholder(tool, placeholderInput)) {
      return redactedTextWriteBack(tool);
    }

    let input = rawInput;
    if (isBlindEnvTool(tool)) {
      const checked = checkEnvToolInput(tool.execution.kind, rawInput);
      if (!checked.ok) {
        return ResponseFormatter.error(`Invalid input for ${tool.name}`, checked.problem);
      }
      input = checked.input;
    } else if (findFullEnvField(rawInput) !== undefined) {
      return fullEnvWriteBlocked(tool);
    } else if (requiresAzureDevopsToken(tool, rawInput)) {
      return missingAzureDevopsToken(tool);
    } else if (tool.execution) {
      const parsedInput = tool.schema.safeParse(rawInput);
      if (!parsedInput.success || !isRecord(parsedInput.data)) {
        return invalidInput(tool);
      }
      input = parsedInput.data;

      if (
        tool.execution.kind === "compose-env-upsert" &&
        input.dryRun !== true &&
        (typeof input.expectedRevision !== "string" || input.expectedRevision.length === 0)
      ) {
        return invalidInput(tool);
      }
    }

    const { extraRedactFields } = getClientConfig();
    const loggedInputFields = [...extraRedactFields, ...getLoggedInputRedactFields(tool)];

    try {
      logger.info(`Executing tool: ${tool.name}`, {
        input: redactSensitive(input, loggedInputFields),
      });
      const data = await executeTool(tool, input);
      return ResponseFormatter.success(
        `${tool.name} completed successfully`,
        redactSensitive(data, extraRedactFields, {
          base64Content: BASE64_CONTENT_PATHS.has(tool.path),
        }),
      );
    } catch (error) {
      if (error instanceof EnvInputProblem) {
        return ResponseFormatter.error(`Invalid input for ${tool.name}`, error.message);
      }
      if (error instanceof RedactedTextInLayout) {
        return redactedLayoutComment(tool);
      }
      if (error instanceof StaleLayoutRevision) {
        return ResponseFormatter.error(
          `Conflict while executing ${tool.name}`,
          conflictDetails(tool),
        );
      }
      const meta = getApiFailureMeta(error);
      const classified = classifyFailure(error);
      const status = getHttpStatus(error);
      const category = meta?.category ?? classified.category;
      const safeCode = meta?.code ?? classified.safeCode;
      logger.error(`Tool execution failed: ${tool.name}`, {
        ...(status === undefined ? {} : { status }),
        ...(category === "unknown" ? {} : { category }),
        ...(safeCode === undefined ? {} : { code: safeCode }),
      });

      if (category === "edge-blocked" || category === "fallback-unverified") {
        return ResponseFormatter.error(
          `Failed to execute ${tool.name}`,
          getSafeFailureDetails(error) ?? "The Dokploy API request failed",
        );
      }
      if (status === 401) {
        return ResponseFormatter.error(
          `Authentication failed for ${tool.name}`,
          "Please check your DOKPLOY_API_KEY configuration",
        );
      }
      if (status === 404) {
        return ResponseFormatter.error(
          "Resource not found",
          isBlindEnvTool(tool)
            ? `The requested resource for ${tool.name} could not be found. Check scope and id; a Dokploy version without the blind env API also answers this way, and for a layout one without GET /env.layout.`
            : `The requested resource for ${tool.name} could not be found`,
        );
      }
      if (status === 409) {
        return ResponseFormatter.error(
          `Conflict while executing ${tool.name}`,
          conflictDetails(tool),
        );
      }
      if (status === 412 && DEPLOY_FREEZE_GUARDED_TOOLS.has(tool.name)) {
        return ResponseFormatter.error(
          `Deploys are frozen (${tool.name})`,
          "Deployments are currently frozen for this service or its parent environment. Do not retry automatically or pass force=true without explicit user confirmation. Inspect the freeze status with compose-one, application-one, or environment-one, then ask the user whether to unfreeze via compose-setDeployFreeze / application-setDeployFreeze / environment-setDeployFreeze or run a one-off forced deploy with force=true.",
        );
      }

      if (status === 400 && tool.execution?.kind === "env-apply" && Array.isArray(input.layout)) {
        return ResponseFormatter.error(
          `Failed to execute ${tool.name}`,
          "The panel rejected the layout with status 400: in the new order dotenv would read a value differently, or the text cannot be rearranged safely. Nothing was changed. Ask the user to rearrange it in the Dokploy panel.",
        );
      }
      return ResponseFormatter.error(
        `Failed to execute ${tool.name}`,
        status === undefined
          ? (getSafeFailureDetails(error) ?? "The Dokploy API request failed")
          : `The Dokploy API request failed with status ${status}`,
      );
    }
  };
}
