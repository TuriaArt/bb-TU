import {
  defineRpcContract,
  experimental_getHostPathDirname as getHostPathDirname,
  experimental_joinHostPath as joinHostPath,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import { extractText } from "unpdf";
import { z } from "zod";

const MAX_PDF_TEXT_BYTES = 40 * 1024 * 1024;

const sourceSchema = z
  .object({
    kind: z.enum(["workspace", "host", "thread-storage"]),
    threadId: z.string().nullable(),
    environmentId: z.string().nullable(),
    projectId: z.string().nullable(),
    experimental_hostId: z.string().optional(),
  })
  .strict();

export const pdfRpcContract = defineRpcContract({
  extractText: {
    input: z
      .object({
        path: z.string().min(1),
        source: sourceSchema,
      })
      .strict(),
    output: z.object({
      text: z.string(),
      pageCount: z.number(),
    }),
  },
});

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
  bb.rpc.register(pdfRpcContract, {
    async extractText({ path: filePath, source }) {
      const target = await resolveTarget(bb, source, filePath);
      const file = await bb.sdk.files.read(target);
      if (file.sizeBytes > MAX_PDF_TEXT_BYTES) {
        throw new Error("PDF file is too large for text extraction");
      }
      const buffer =
        file.contentEncoding === "base64"
          ? Buffer.from(file.content, "base64")
          : Buffer.from(file.content, "utf8");
      const result = await extractText(new Uint8Array(buffer), {
        mergePages: true,
      });
      const text = Array.isArray(result.text)
        ? result.text.join("\n\n")
        : String(result.text ?? "");
      return {
        text: text.trim(),
        pageCount: result.totalPages ?? 0,
      };
    },
  });
}
