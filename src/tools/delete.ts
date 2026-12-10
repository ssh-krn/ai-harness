
import { lstat, rm } from "node:fs/promises";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

export const deleteTool: Tool = {
  name: "delete",
  description: "Delete a file or directory inside the project.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Path to the file or directory",
      },
      recursive: {
        type: "boolean",
        description: "Allow deleting non-empty directories",
      },
    },
    required: ["path"],
  },
  requiresConfirmation: true,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.path !== "string" || !args.path) {
      throw new Error("Missing required argument: 'path'");
    }

    const path = await resolveProjectPath(args.path);

    if (path === await resolveProjectPath(".")) {
      throw new Error("Cannot delete the project root");
    }

    const info = await lstat(path);

    if (info.isDirectory() && args.recursive !== true) {
      throw new Error(
        "Directory deletion requires recursive: true",
      );
    }

    await rm(path, {
      recursive: args.recursive === true,
      force: false,
    });

    return `Successfully deleted ${args.path}`;
  },
};
