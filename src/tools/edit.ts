
import { readFile, writeFile } from "node:fs/promises";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

export const editTool: Tool = {
  name: "edit",
  description: "Replace an exact section of text in an existing file.",
  parameters: {
    type: "object",
    properties: {
      path: {
        type: "string",
        description: "Path to the file",
      },
      oldText: {
        type: "string",
        description: "Exact existing text to replace",
      },
      newText: {
        type: "string",
        description: "Replacement text",
      },
    },
    required: ["path", "oldText", "newText"],
  },
  requiresConfirmation: false,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.path !== "string" || !args.path) {
      throw new Error("Missing required argument: 'path'");
    }

    if (typeof args.oldText !== "string" || !args.oldText) {
      throw new Error("Missing required argument: 'oldText'");
    }

    if (typeof args.newText !== "string") {
      throw new Error("Missing required argument: 'newText'");
    }

    const path = await resolveProjectPath(args.path);
    const content = await readFile(path, "utf8");

    const occurrences = content.split(args.oldText).length - 1;

    if (occurrences === 0) {
      throw new Error("The specified oldText was not found");
    }

    if (occurrences > 1) {
      throw new Error(
        `Found ${occurrences} matches. Provide a more specific oldText.`,
      );
    }

    const updated = content.replace(args.oldText, args.newText);

    await writeFile(path, updated, "utf8");

    return `Successfully edited ${args.path}`;
  },
};
