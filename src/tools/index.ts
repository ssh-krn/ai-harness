
import type { Tool } from "../types.ts";

import { bashTool } from "./bash.ts";
import { findTool } from "./find.ts";
import { grepTool } from "./grep.ts";
import { lsTool } from "./ls.ts";
import { readTool } from "./read.ts";
import { statTool } from "./stat.ts";

import { copyTool } from "./copy.ts";
import { deleteTool } from "./delete.ts";
import { editTool } from "./edit.ts";
import { globTool } from "./glob.ts";
import { mkdirTool } from "./mkdir.ts";
import { moveTool } from "./move.ts";
import { writeTool } from "./write.ts";

export const tools: Tool[] = [
  // Existing tools
  bashTool,
  readTool,
  lsTool,
  grepTool,
  statTool,
  findTool,

  // Filesystem modification tools
  writeTool,
  editTool,
  mkdirTool,
  deleteTool,
  moveTool,
  copyTool,
  globTool,
];

export {
  bashTool, copyTool, deleteTool, editTool, findTool, globTool, grepTool, lsTool, mkdirTool, moveTool, readTool, statTool, writeTool
};

