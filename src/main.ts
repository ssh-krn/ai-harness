import { config } from "dotenv";
import Groq from "groq-sdk";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const {values} = parseArgs({
  options: {
    prompt: {type:"string", short:"p"},
    model: {type:"string", default: "qwen/qwen3.8-27b"}
  }
})

if (!values.prompt) {
  console.error("No prompt")
  process.exit(1);
}

const response = await groq.chat.completions.create({
    messages: [
      {
        role: "user",
        content: values.prompt,
      },
    ],
    model: values.model,
    stream: true
  });

for await (const chunk of response) {
  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
}
process.stdout.write("\n");