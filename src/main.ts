import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { getProvider } from "./providers/index.ts";
import { runWithTools } from "./providers/orchestrator.ts";
import { tools } from "./tools/index.ts";

config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});

const { values } = parseArgs({
  options: {
    prompt: { type: "string", short: "p" },
    provider: { type: "string", default: "groq" },
    model: { type: "string", short: "m" },
    system: { type: "string", short: "s" },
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