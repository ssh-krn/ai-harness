
import { mkdir } from "node:fs/promises";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

export const mkdirTool: Tool = {
  name: "mkdir",
  description: "Create a directory inside the project.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Directory path relative to the project root",
      },
      recursive: {
        type: "boolean",
        description: "Create parent directories if necessary",
      },
    },
    required: ["path"],
  },
  requiresConfirmation: false,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.path !== "string" || !args.path) {
      throw new Error("Missing required argument: 'path'");
    }

    const path = await resolveProjectPath(args.path);

    await mkdir(path, {
      recursive: args.recursive === true,
    });

    return `Successfully created directory ${args.path}`;
  },
};
