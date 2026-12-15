import { describe, expect, it } from "vitest";
import { createFakePluginHost } from "@get-bb/plugin-sdk/testing";
import plugin, { MAX_CUSTOM_INSTRUCTIONS_LENGTH } from "./server";

describe("custom instructions plugin", () => {
  it("migrates persisted instructions into declarative settings", async () => {
    const { bb, harness } = createFakePluginHost({
      pluginId: "custom-instructions",
    });
    await bb.storage.kv.set("customInstructions", "Use concise answers.");

    await plugin(bb);

    expect(harness.registrations.settingsDescriptors).toEqual({
      instructions: {
        type: "string",
        label: "Custom instructions",
        description:
          "Give agents extra instructions and context for tasks on this bb host.",
        experimental_multiline: true,
        experimental_schema: expect.any(Object),
        default: "",
      },
    });
    await expect(
      bb.storage.kv.get("customInstructions"),
    ).resolves.toBeUndefined();
    expect(
      harness.registrations.instructionProvider?.({
        threadId: "thr_1",
        projectId: "proj_1",
      }),
    ).toBe("Use concise answers.");
  });

  it("provides CLI parity through the declarative setting", async () => {
    const { bb, harness } = createFakePluginHost({
      pluginId: "custom-instructions",
    });
    await plugin(bb);

    await expect(
      harness.runCli(["set", "Prefer", "small", "commits.", "--json"]),
    ).resolves.toMatchObject({
      exitCode: 0,
      stdout: JSON.stringify({ instructions: "Prefer small commits." }),
    });
    await expect(harness.runCli(["get"])).resolves.toMatchObject({
      exitCode: 0,
      stdout: "Prefer small commits.",
    });
    await expect(
      harness.setSettings({ instructions: "x".repeat(4097) }),
    ).rejects.toThrow("at most 4096 characters");
  });

  it("contributes nothing for blank text and rejects oversized CLI updates", async () => {
    const { bb, harness } = createFakePluginHost({
      pluginId: "custom-instructions",
    });
    await plugin(bb);

    expect(
      harness.registrations.instructionProvider?.({
        threadId: "thr_1",
        projectId: "proj_1",
      }),
    ).toBeNull();
    await expect(
      harness.runCli(["set", "x".repeat(MAX_CUSTOM_INSTRUCTIONS_LENGTH + 1)]),
    ).resolves.toMatchObject({
      exitCode: 1,
      stderr: expect.stringContaining("at most 4096 characters"),
    });
  });

  it("documents set in help, requires its text, accepts dashed text, and reports errors as JSON", async () => {
    const { bb, harness } = createFakePluginHost({
      pluginId: "custom-instructions",
    });
    await plugin(bb);

    const help = (await harness.runCli(["set", "--help"])).stdout;
    expect(help).toContain("bb instructions set");
    expect(help).toContain("at most 4096 characters");

    const dashed = await harness.runCli(["set", "--", "-n", "no flags here"]);
    expect(dashed.exitCode, dashed.stderr).toBe(0);
    await expect(harness.runCli(["get"])).resolves.toMatchObject({
      stdout: "-n no flags here",
    });

    const missingText = await harness.runCli(["set"]);
    expect(missingText.exitCode).toBe(1);
    expect(missingText.stderr).toContain("missing required arguments: <text>");
    await expect(harness.runCli(["get"])).resolves.toMatchObject({
      stdout: "-n no flags here",
    });

    const envelope = await harness.runCli([
      "set",
      "x".repeat(MAX_CUSTOM_INSTRUCTIONS_LENGTH + 1),
      "--json",
    ]);
    expect(envelope.exitCode).toBe(1);
    expect(JSON.parse(envelope.stdout)).toMatchObject({
      ok: false,
      error: {
        code: "invalid_instructions",
        message: expect.stringContaining("at most 4096 characters"),
      },
    });
  });

  it("registers discoverable RPC methods and supports roles & memory CLI commands", async () => {
    const fileStore = new Map<string, string>();
    const { bb, harness } = createFakePluginHost({
      pluginId: "custom-instructions",
      sdk: {
        projects: {
          get: async ({ projectId }) => ({
            id: projectId,
            name: "Demo",
            sources: [{ hostId: "host-1", path: "/repo/demo", isDefault: true }],
          }),
        },
        files: {
          read: async ({ path }) => {
            const content = fileStore.get(path);
            if (content === undefined) {
              throw Object.assign(new Error("Not found"), { status: 404 });
            }
            return { content, contentEncoding: "utf8" };
          },
          write: async ({ path, content }) => {
            fileStore.set(path, content);
            return { ok: true };
          },
        },
      },
    });
    await plugin(bb);

    const publishedMethods =
      harness.registrations.experimental_publishedRpcMethods.map(
        (m) => m.method,
      );
    expect(publishedMethods).toContain("getProjectMemory");
    expect(publishedMethods).toContain("listRoles");
    expect(publishedMethods).toContain("getThreadRole");
    expect(publishedMethods).not.toContain("saveProjectMemoryFile");
    expect(publishedMethods).not.toContain("clearProjectMemory");

    const savedRole = await harness.runCli([
      "roles",
      "save",
      "--id",
      "release-mgr",
      "--name",
      "Release Manager",
      "--tagline",
      "Ships safely",
      "--instructions",
      "Verify changelog first.",
      "--skills",
      "git,tasks",
      "--json",
    ]);
    expect(savedRole.exitCode, savedRole.stderr).toBe(0);
    expect(JSON.parse(savedRole.stdout)).toMatchObject({
      role: {
        id: "release-mgr",
        name: "Release Manager",
        skills: ["git", "tasks"],
      },
    });

    const listedRoles = await harness.runCli(["roles", "list", "--json"]);
    expect(listedRoles.exitCode).toBe(0);
    expect(
      (JSON.parse(listedRoles.stdout) as { roles: Array<{ id: string }> }).roles.some(
        (r) => r.id === "release-mgr",
      ),
    ).toBe(true);

    const deletedRole = await harness.runCli([
      "roles",
      "delete",
      "release-mgr",
      "--json",
    ]);
    expect(deletedRole.exitCode).toBe(0);
    expect(
      (JSON.parse(deletedRole.stdout) as { roles: Array<{ id: string }> }).roles.some(
        (r) => r.id === "release-mgr",
      ),
    ).toBe(false);

    const inited = await harness.runCli([
      "memory",
      "init",
      "--project",
      "proj_demo",
      "--goal",
      "Build self-extending workspace",
      "--phase",
      "Block B",
      "--json",
    ]);
    expect(inited.exitCode, inited.stderr).toBe(0);
    expect(JSON.parse(inited.stdout)).toMatchObject({
      projectId: "proj_demo",
      goal: "Build self-extending workspace",
      phase: "Block B",
      filesPresent: { anchor: true, plan: true, decisions: true },
    });

    const anchored = await harness.runCli([
      "memory",
      "anchor",
      "--project",
      "proj_demo",
      "--goal",
      "Updated goal",
      "--phase",
      "Block C",
      "--json",
    ]);
    expect(anchored.exitCode).toBe(0);
    expect(JSON.parse(anchored.stdout)).toMatchObject({
      goal: "Updated goal",
      phase: "Block C",
    });

    const setPlan = await harness.runCli([
      "memory",
      "set",
      "--project",
      "proj_demo",
      "--file",
      "plan",
      "--content",
      "# Custom Plan\n- [x] Done\n",
      "--json",
    ]);
    expect(setPlan.exitCode).toBe(0);

    const got = await harness.runCli([
      "memory",
      "get",
      "--project",
      "proj_demo",
      "--json",
    ]);
    expect(got.exitCode).toBe(0);
    expect(JSON.parse(got.stdout)).toMatchObject({
      goal: "Updated goal",
      phase: "Block C",
      planContent: "# Custom Plan\n- [x] Done\n",
    });
  });

  it("protects built-in roles from overwrite or deletion and reports missing custom roles", async () => {
    const { bb, harness } = createFakePluginHost({
      pluginId: "custom-instructions",
    });
    await plugin(bb);

    const overwriteBuiltin = await harness.runCli([
      "roles",
      "save",
      "--id",
      "partner",
      "--name",
      "Fake",
      "--json",
    ]);
    expect(overwriteBuiltin.exitCode).toBe(1);
    expect(JSON.parse(overwriteBuiltin.stdout)).toMatchObject({
      ok: false,
      error: {
        code: "builtin_role_readonly",
      },
    });

    const listedAfterOverwrite = await harness.runCli([
      "roles",
      "list",
      "--json",
    ]);
    expect(listedAfterOverwrite.exitCode).toBe(0);
    const partnerRole = (
      JSON.parse(listedAfterOverwrite.stdout) as {
        roles: Array<{ id: string; name: string; builtin: boolean }>;
      }
    ).roles.find((r) => r.id === "partner");
    expect(partnerRole).toMatchObject({
      id: "partner",
      name: "Партнёр / Стратег",
      builtin: true,
    });

    const deleteBuiltin = await harness.runCli([
      "roles",
      "delete",
      "partner",
      "--json",
    ]);
    expect(deleteBuiltin.exitCode).toBe(1);
    expect(JSON.parse(deleteBuiltin.stdout)).toMatchObject({
      ok: false,
      error: {
        code: "builtin_role_readonly",
      },
    });

    const deleteMissing = await harness.runCli([
      "roles",
      "delete",
      "nonexistent",
      "--json",
    ]);
    expect(deleteMissing.exitCode).toBe(1);
    expect(JSON.parse(deleteMissing.stdout)).toMatchObject({
      ok: false,
      error: {
        code: "role_not_found",
      },
    });
  });
});
