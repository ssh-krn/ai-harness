
import { cp, stat } from "node:fs/promises";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

export const copyTool: Tool = {
  name: "copy",
  description: "Copy a file or directory inside the project.",
  parameters: {
    type: "object",
    properties: {
      source: {
        type: "string",
        description: "Path of the file or directory to copy",
      },
      destination: {
        type: "string",
        description: "Destination path",
      },
    },
    required: ["source", "destination"],
  },
  requiresConfirmation: false,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.source !== "string" || !args.source) {
      throw new Error("Missing required argument: 'source'");
    }

    if (typeof args.destination !== "string" || !args.destination) {
      throw new Error("Missing required argument: 'destination'");
    }

    const source = await resolveProjectPath(args.source);
    const destination = await resolveProjectPath(args.destination);

    if (source === destination) {
      throw new Error("Source and destination cannot be identical");
    }

    try {
      await stat(destination);
      throw new Error("Destination already exists");
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Destination already exists"
      ) {
        throw error;
      }

      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    }

    await cp(source, destination, {
      recursive: true,
      errorOnExist: true,
      force: false,
      dereference: false,
    });

    return `Successfully copied ${args.source} to ${args.destination}`;
  },
};
