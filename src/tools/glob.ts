
import { readdir } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import { resolveProjectPath } from "../core/filesystem.ts";
import type { Tool } from "../types.ts";

function globToRegex(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, "/");
  let result = "";

  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];

    if (char === "*" && normalized[i + 1] === "*") {
      i++;

      if (normalized[i + 1] === "/") {
        i++;
        result += "(?:.*/)?";
      } else {
        result += ".*";
      }
    } else if (char === "*") {
      result += "[^/]*";
    } else if (char === "?") {
      result += "[^/]";
    } else {
      result += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }

  return new RegExp(`^${result}$`);
}

export const globTool: Tool = {
  name: "glob",
  description: "Find files and directories using glob patterns.",
  parameters: {
    type: "object",
    properties: {
      pattern: {
        type: "string",
        description: "Glob pattern, for example **/*.ts",
      },
      maxResults: {
        type: "number",
        description: "Maximum number of results (default 100)",
      },
    },
    required: ["pattern"],
  },
  requiresConfirmation: false,

  async execute(args: Record<string, unknown>): Promise<string> {
    if (typeof args.pattern !== "string" || !args.pattern) {
      throw new Error("Missing required argument: 'pattern'");
    }

    if (
      args.pattern.startsWith("/") ||
      args.pattern.split("/").includes("..")
    ) {
      throw new Error("Pattern must stay inside the project directory");
    }

    const pattern = args.pattern.replace(/\\/g, "/");
    const matcher = globToRegex(pattern);

    const maxResults =
      typeof args.maxResults === "number" &&
      Number.isInteger(args.maxResults)
        ? Math.max(1, Math.min(args.maxResults, 1000))
        : 100;

    const root = await resolveProjectPath(".");
    const results: string[] = [];
    const skipped = new Set([".git", "node_modules"]);

    async function walk(directory: string): Promise<void> {
      if (results.length >= maxResults) return;

      const entries = await readdir(directory, {
        withFileTypes: true,
      });

      for (const entry of entries) {
        if (results.length >= maxResults) return;

        if (entry.isSymbolicLink()) continue;

        const absolute = resolve(directory, entry.name);
        const relativePath = relative(root, absolute).split(sep).join("/");

        if (matcher.test(relativePath)) {
          results.push(relativePath);
        }

        if (
          entry.isDirectory() &&
          !skipped.has(entry.name)
        ) {
          await walk(absolute);
        }
      }
    }

    await walk(root);

    if (results.length === 0) {
      return "No files matched the specified pattern.";
    }

    return results.join("\n");
  },
};
