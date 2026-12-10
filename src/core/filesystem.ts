
import { realpath } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";

function isInsideRoot(root: string, target: string): boolean {
  const rel = relative(root, target);

  return (
    rel === "" ||
    (!rel.startsWith(`..${sep}`) && rel !== ".." && !isAbsolute(rel))
  );
}

/**
 * Resolves a path relative to the project root.
 * Prevents path traversal and symlink escapes.
 */
export async function resolveProjectPath(
  input: string,
): Promise<string> {
  if (!input || typeof input !== "string") {
    throw new Error("A valid path is required");
  }

  const root = await realpath(process.cwd());
  const target = resolve(root, input);

  if (!isInsideRoot(root, target)) {
    throw new Error("Access outside the project directory is not allowed");
  }

  // Find the nearest existing ancestor and resolve symlinks.
  let current = target;

  while (true) {
    try {
      const actual = await realpath(current);

      if (!isInsideRoot(root, actual)) {
        throw new Error(
          "Path resolves outside the project directory",
        );
      }

      break;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Path resolves outside the project directory"
      ) {
        throw error;
      }

      const parent = dirname(current);

      if (parent === current) {
        throw new Error("Unable to resolve project path");
      }

      current = parent;
    }
  }

  return target;
}
