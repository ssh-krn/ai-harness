import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Tool } from "../types.ts";

export const readTool: Tool = {
  name: "read",
  description: "Read a text file and returns its contents",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Path to the file, relative to the current folder",
      },
    },
    required: ["path"],
  },
  requiresConfirmation: false,
  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.path !== "string" || !args.path) {
      throw new Error("Missing required argument: 'path'");
    }
    return readFile(resolve(process.cwd(), args.path), "utf8");
  },
};