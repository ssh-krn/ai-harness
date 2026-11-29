import { GoogleGenAI } from "@google/genai";
import type { Provider, StopReason, StreamEvent, StreamOptions } from "../types.ts";

function mapStopReason(reason: string | null | undefined): StopReason {
  if (reason === "MAX_TOKENS") return "length";
  return "stop";
}

export function createGemini(): Provider {
  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  return {
    name: "gemini",
    default_model: "gemini-3.8-flash",

    async *stream({ messages, model, system }: StreamOptions): AsyncIterable<StreamEvent> {
      const contents = messages.map(({ role, content }) => ({
        role: role === "assistant" ? "model" : "user",
        parts: [{ text: content }],
      }));

      const response = await client.models.generateContentStream({
        model: model || this.default_model,
        contents,
        config: {
          maxOutputTokens: 1026,
          ...(system ? { systemInstruction: system } : {}),
        },
      });

      let fullContent = "";
      let stopReason: StopReason = "stop";
      let usage = { input: 0, output: 0 };

      for await (const chunk of response) {
        const delta = chunk.text;

        if (delta) {
          fullContent += delta;
          yield { type: "text_delta", delta };
        }

        const finishReason = chunk.candidates?.[0]?.finishReason;
        if (finishReason) {
          stopReason = mapStopReason(finishReason);
        }

        if (chunk.usageMetadata) {
          usage = {
            input: chunk.usageMetadata.promptTokenCount ?? 0,
            output: chunk.usageMetadata.candidatesTokenCount ?? 0,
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