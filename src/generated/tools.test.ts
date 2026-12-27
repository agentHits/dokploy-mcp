import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { generatedTools } from "./tools.js";

const CHANGES_EXISTING = /-(update|save|set[A-Z])/;

function findDefaults(schema: unknown, path = ""): string[] {
  if (typeof schema !== "object" || schema === null) return [];
  if (Array.isArray(schema)) {
    return schema.flatMap((entry, index) => findDefaults(entry, `${path}[${index}]`));
  }
  return Object.entries(schema).flatMap(([key, value]) => {
    if (key === "default") return [path];
    if (key === "properties") {
      return Object.entries(value).flatMap(([name, field]) =>
        findDefaults(field, `${path}.${name}`),
      );
    }
    return findDefaults(value, path);
  });
}

function defaultsOf(tool: (typeof generatedTools)[number]): string[] {
  return findDefaults(z.toJSONSchema(tool.schema, { io: "input", unrepresentable: "any" }));
}

function schemaOf(name: string) {
  const tool = generatedTools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`no tool ${name}`);
  return tool.schema;
}

describe("generated tools", () => {
  // The SDK fills a default in before the call, so the panel would overwrite
  // the stored value of every field the model left out.
  it("have no defaults when they change something that exists", () => {
    const changing = generatedTools.filter(({ name }) => CHANGES_EXISTING.test(name));

    expect(changing.length).toBeGreaterThan(100);
    expect(
      changing.flatMap((tool) => defaultsOf(tool).map((field) => `${tool.name}${field}`)),
    ).toEqual([]);
  });

  it("keep defaults when they create something", () => {
    const creating = generatedTools.find(({ name }) => name === "port-create");

    expect(creating && defaultsOf(creating).sort()).toEqual([".protocol", ".publishMode"]);
  });

  it("ask for a required field instead of resetting it", () => {
    const port = { portId: "port_1", publishedPort: 53, targetPort: 53 };
    const issues = schemaOf("port-update").safeParse(port).error?.issues ?? [];

    expect(issues.map(({ path }) => path.join(".")).sort()).toEqual(["protocol", "publishMode"]);
    const complete = { ...port, publishMode: "host", protocol: "udp" };
    expect(schemaOf("port-update").parse(complete)).toEqual(complete);
  });

  it("know the fields of the fork's backups", () => {
    const backup = schemaOf("backup-update").shape;
    expect(backup.customName.safeParse(null).success).toBe(true);
    expect(schemaOf("destination-update").shape).toHaveProperty("ageRecipients");
  });

  it("leave out operations that hand out secrets or need a person", () => {
    const names = generatedTools.map(({ name }) => name);

    expect(
      names.filter((name) =>
        /-reveal|WebhookSecret|deleteAccount|exportCertificate|^(cloudServer|env|ownershipTransfer|projectExportImport|sensitiveAction)-/.test(
          name,
        ),
      ),
    ).toEqual([]);
    for (const name of [
      "backup-getDownloadUrl",
      "backup-stageRestoreKey",
      "compose-loadComposeVariables",
      "mcp-revokeConnection",
      "mcp-updateSettings",
      "organization-updateSensitiveActionVerification",
      "organization-updateSignInRequirement",
      "scim-createConnection",
      "scim-rotateCredential",
      "server-generateConnectCommand",
      "settings-updateS3EnvAuth",
      "user-listImpersonatableUsers",
      "user-requestAccountDeletionCode",
    ]) {
      expect(names).not.toContain(name);
    }
  });

  it("mark operations that can cut access as destructive", () => {
    for (const name of ["serverSecurity-updateSshSettings", "settings-togglePanelPort"]) {
      const tool = generatedTools.find((candidate) => candidate.name === name);
      expect(tool?.annotations?.destructiveHint, name).toBe(true);
    }
  });

  it("have unique names", () => {
    const names = generatedTools.map(({ name }) => name);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
  });
});
