import {
  defineRpcContract,
  experimental_getHostPathDirname as getHostPathDirname,
  experimental_joinHostPath as joinHostPath,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import { z } from "zod";

const MAX_OFFICE_BYTES = 25 * 1024 * 1024;

const sourceSchema = z
  .object({
    kind: z.enum(["workspace", "host", "thread-storage"]),
    threadId: z.string().nullable(),
    environmentId: z.string().nullable(),
    projectId: z.string().nullable(),
    experimental_hostId: z.string().optional(),
  })
  .strict();

const fileRefSchema = z
  .object({
    path: z.string().min(1),
    source: sourceSchema,
  })
  .strict();

export const officeRpcContract = defineRpcContract({
  read: {
    input: fileRefSchema,
    output: z.object({
      base64: z.string(),
      sha256: z.string(),
      sizeBytes: z.number(),
    }),
  },
  write: {
    input: fileRefSchema.extend({
      content: z.string(),
      contentEncoding: z.enum(["base64", "utf8"]),
      expectedSha256: z.string().nullable(),
      createUnique: z.boolean().optional(),
    }),
    output: z.discriminatedUnion("outcome", [
      z.object({
        outcome: z.literal("written"),
        sha256: z.string(),
        path: z.string(),
      }),
      z.object({
        outcome: z.literal("conflict"),
        currentSha256: z.string().nullable(),
      }),
    ]),
  },
});

function buildIndexedSiblingPath(filePath: string, index: number): string {
  const slash = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
  const dot = filePath.lastIndexOf(".");
  const hasExt = dot > slash;
  const stem = hasExt ? filePath.slice(0, dot) : filePath;
  const ext = hasExt ? filePath.slice(dot + 1) : "";
  return ext ? `${stem} (${index}).${ext}` : `${stem} (${index})`;
}

function workspacePath(rootPath: string, relativePath: string): string {
  const joined = joinHostPath({ rootPath, relativePath });
  if (joined === null) throw new Error("Folder path must be absolute");
  return joined;
}

function hostFileTarget(filePath: string, hostId: string | null | undefined) {
  const rootPath = getHostPathDirname(filePath);
  if (rootPath === null) throw new Error("Host file paths must be absolute");
  return { path: filePath, rootPath, ...(hostId ? { hostId } : {}) };
}

async function resolveTarget(
  bb: BbPluginApi,
  source: z.infer<typeof sourceSchema>,
  filePath: string,
): Promise<{ path: string; rootPath: string; hostId?: string }> {
  if (source.kind === "thread-storage") {
    if (source.threadId === null) {
      throw new Error("This thread-storage file has no thread");
    }
    const { hostId, storageRootPath } = await bb.sdk.threads.storageLocation({
      threadId: source.threadId,
    });
    return {
      path: workspacePath(storageRootPath, filePath),
      rootPath: storageRootPath,
      hostId,
    };
  }
  if (source.environmentId === null && source.kind === "workspace") {
    if (source.projectId === null) {
      throw new Error("This file has no environment or project");
    }
    const project = await bb.sdk.projects.get({ projectId: source.projectId });
    const checkout =
      source.experimental_hostId === undefined
        ? (project.sources.find((entry) => entry.isDefault) ??
          project.sources[0])
        : project.sources.find(
            (entry) => entry.hostId === source.experimental_hostId,
          );
    if (checkout === undefined) {
      throw new Error("This project has no matching source checkout");
    }
    return {
      path: workspacePath(checkout.path, filePath),
      rootPath: checkout.path,
      hostId: checkout.hostId,
    };
  }
  if (source.environmentId === null) {
    if (source.kind === "host" && source.experimental_hostId) {
      return hostFileTarget(filePath, source.experimental_hostId);
    }
    throw new Error("This file has no environment to resolve it against");
  }
  const environment = await bb.sdk.environments.get({
    environmentId: source.environmentId,
  });
  if (source.kind === "host") {
    return hostFileTarget(filePath, environment.hostId);
  }
  if (!environment.path) {
    throw new Error("This environment has no folder path");
  }
  return {
    path: workspacePath(environment.path, filePath),
    rootPath: environment.path,
    ...(environment.hostId ? { hostId: environment.hostId } : {}),
  };
}

export default function plugin(bb: BbPluginApi) {
  bb.rpc.register(officeRpcContract, {
    async read({ path: filePath, source }) {
      const target = await resolveTarget(bb, source, filePath);
      const file = await bb.sdk.files.read(target);
      if (file.sizeBytes > MAX_OFFICE_BYTES) {
        throw new Error(
          `File is too large (${Math.round(file.sizeBytes / 1024 / 1024)} MB; max 25 MB)`,
        );
      }
      const base64 =
        file.contentEncoding === "base64"
          ? file.content
          : Buffer.from(file.content, "utf8").toString("base64");
      return {
        base64,
        sha256: file.sha256,
        sizeBytes: file.sizeBytes,
      };
    },

    async write({
      path: filePath,
      source,
      content,
      contentEncoding,
      expectedSha256,
      createUnique,
    }) {
      if (createUnique) {
        const maxAttempts = 99;
        let lastConflictSha: string | null = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          const candidatePath =
            attempt === 1
              ? filePath
              : buildIndexedSiblingPath(filePath, attempt);
          const target = await resolveTarget(bb, source, candidatePath);
          const result = await bb.sdk.files.write({
            ...target,
            content,
            contentEncoding,
            expectedSha256: null,
          });
          if (result.outcome === "written") {
            bb.internal_DO_NOT_USE_recordPluginUse();
            return {
              outcome: "written" as const,
              sha256: result.sha256,
              path: candidatePath,
            };
          }
          lastConflictSha = result.currentSha256;
        }
        return {
          outcome: "conflict" as const,
          currentSha256: lastConflictSha,
        };
      }

      const target = await resolveTarget(bb, source, filePath);
      const result = await bb.sdk.files.write({
        ...target,
        content,
        contentEncoding,
        expectedSha256,
      });
      if (result.outcome === "written") {
        bb.internal_DO_NOT_USE_recordPluginUse();
        return {
          outcome: "written" as const,
          sha256: result.sha256,
          path: filePath,
        };
      }
      return {
        outcome: "conflict" as const,
        currentSha256: result.currentSha256,
      };
    },
  });
}
