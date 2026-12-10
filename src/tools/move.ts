
import { rename, stat } from "node:fs/promises";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

export const moveTool: Tool = {
  name: "move",
  description: "Move or rename a file or directory inside the project.",
  parameters: {
    type: "object",
    properties: {
      source: {
        type: "string",
        description: "Current path",
      },
      destination: {
        type: "string",
        description: "New path",
      },
    },
    required: ["source", "destination"],
  },
  requiresConfirmation: true,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.source !== "string" || !args.source) {
      throw new Error("Missing required argument: 'source'");
    }

    if (typeof args.destination !== "string" || !args.destination) {
      throw new Error("Missing required argument: 'destination'");
    }

    const source = await resolveProjectPath(args.source);
    const destination = await resolveProjectPath(args.destination);

    if (source === await resolveProjectPath(".")) {
      throw new Error("Cannot move the project root");
    }

    // Ensure destination doesn't already exist.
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

    await rename(source, destination);

    return `Successfully moved ${args.source} to ${args.destination}`;
  },
};
