
import { writeFile } from "node:fs/promises";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

export const writeTool: Tool = {
  name: "write",
  description: "Create a text file or overwrite an existing file when explicitly requested.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Path to the file, relative to the project root",
      },
      content: {
        type: "string",
        description: "Complete content to write into the file",
      },
      overwrite: {
        type: "boolean",
        description: "Set true to overwrite an existing file",
      },
    },
    required: ["path", "content"],
  },
  requiresConfirmation: false,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.path !== "string" || !args.path) {
      throw new Error("Missing required argument: 'path'");
    }

    if (typeof args.content !== "string") {
      throw new Error("Missing required argument: 'content'");
    }

    const path = await resolveProjectPath(args.path);

    await writeFile(path, args.content, {
      encoding: "utf8",
      flag: args.overwrite === true ? "w" : "wx",
    });

    return `Successfully ${args.overwrite === true ? "overwrote" : "created"} ${args.path}`;
  },
};
