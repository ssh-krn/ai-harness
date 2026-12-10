import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { getProvider } from "./providers/index.ts";
import { runWithTools } from "./providers/orchestrator.ts";
import { tools } from "./tools/index.ts";

const SYSTEM_PROMPT = `

You are an autonomous coding agent working inside the current project directory.

Your job is to complete the user's coding request, not just investigate the project.

Rules:
1. Inspect the project only when necessary.
2. Avoid reading files unrelated to the requested task.
3. Reuse existing implementations when appropriate.
4. When creating or modifying files, use the available filesystem tools.
5. After gathering sufficient information, immediately implement the requested changes.
6. Verify your changes when appropriate.
7. Do not repeatedly inspect the same files or directories.
8. Do not call a tool if its result is already available in the conversation.
9. Once the task is complete, stop calling tools and provide a concise summary.
10. If you cannot complete the task, explain what is preventing completion.

You must prioritize completing the user's request over further exploration.

`

config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});

const { values } = parseArgs({
  options: {
    prompt: { type: "string", short: "p" },
    provider: { type: "string", default: "groq" },
    model: { type: "string", short: "m" },
    system: { type: "string", short: "s", default: SYSTEM_PROMPT },
  },
});

if (!values.prompt) {
  console.error("No prompt");
  process.exit(1);
}

const provider = getProvider(values.provider);

for await (const event of runWithTools({
  provider,
  messages: [{ role: "user", content: values.prompt }],
  model: values.model ?? provider.default_model,
  system: values.system,
  tools,
})) {
  if (event.type === "text_delta") {
    process.stdout.write(event.delta);
  } else if (event.type === "error") {
    console.error("\nError:", event.error);
  } else if (event.type === "done") {
    process.stdout.write("\n");
    console.error(
      `\n[${provider.name}] tokens: ${event.message.usage.input} in / ${event.message.usage.output} out`,
    );
  }
}