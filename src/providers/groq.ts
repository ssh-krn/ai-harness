import Groq from "groq-sdk";
import type { Provider, StopReason, StreamEvent, StreamOptions } from "../types.ts";

function mapStopReason(reason: string | null | undefined): StopReason {
  if (reason === "length") return "length";
  if (reason === "tool_calls" || reason === "function_call") return "toolUse";
  return "stop";
}

export function createGroq(): Provider {
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

  return {
    name: "groq",
    default_model: "qwen/qwen3.8-27b",

    async *stream({ messages, model, system }: StreamOptions): AsyncIterable<StreamEvent> {
      const apiMessages = [
        ...(system ? [{ role: "system" as const, content: system }] : []),
        ...messages.map(({ role, content }) => ({ role, content })),
      ];

      const response = await client.chat.completions.create({
        model: model || this.default_model,
        max_tokens: 1026,
        messages: apiMessages,
        stream: true,
      });

      let fullContent = "";
      let stopReason: StopReason = "stop";
      let usage = { input: 0, output: 0 };

      for await (const chunk of response) {
        const choice = chunk.choices[0];
        const delta = choice?.delta?.content;

        if (delta) {
          fullContent += delta;
          yield { type: "text_delta", delta };
        }

        if (choice?.finish_reason) {
          stopReason = mapStopReason(choice.finish_reason);
        }

        if (chunk.x_groq?.usage) {
          usage = {
            input: chunk.x_groq.usage.prompt_tokens,
            output: chunk.x_groq.usage.completion_tokens,
          };
        }
      }

      yield {
        type: "done",
        message: {
          role: "assistant",
          content: fullContent,
          usage,
          stopReason,
        },
      };
    },
  };
}