
import { GoogleGenAI } from "@google/genai";

import type {
  ContentBlock,
  Message,
  Provider,
  StopReason,
  StreamEvent,
  StreamOptions,
  ToolCallBlock,
} from "../types.ts";

function mapStopReason(
  reason: string | null | undefined
): StopReason {
  if (reason === "MAX_TOKENS") return "length";
  return "stop";
}

// Convert shared messages into Gemini's native format.
function toGemini(messages: Message[]) {
  return messages.map((m) => {
    if (m.role === "user") {
      return {
        role: "user",
        parts: [{ text: m.content }],
      };
    }

    if (m.role === "assistant") {
      return {
        role: "model",
        parts: m.content.map((block) => {
          if (block.type === "text") {
            return { text: block.text };
          }

          return {
            functionCall: {
              id: block.id,
              name: block.name,
              args: block.arguments,
            },
          };
        }),
      };
    }

    // Gemini expects function responses as user content.
    return {
      role: "user",
      parts: [
        {
          functionResponse: {
            id: m.toolCallId,
            name: m.toolName,
            response: m.isError
              ? { error: m.content }
              : { result: m.content },
          },
        },
      ],
    };
  });
}

export function createGemini(): Provider {
  const client = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });

  return {
    name: "gemini",
    default_model: "gemini-3.8-flash",

    async *stream({
      messages,
      model,
      system,
      tools,
    }: StreamOptions): AsyncIterable<StreamEvent> {

      const contents = toGemini(messages);

      // Convert shared tool definitions into Gemini declarations.
      const geminiTools = tools?.length
        ? [
            {
              functionDeclarations: tools.map((tool) => ({
                name: tool.name,
                description: tool.description,
                parameters: tool.parameters,
              })),
            },
          ]
        : undefined;

      const response = await client.models.generateContentStream({
        model: model || this.default_model,
        contents,
        config: {
          maxOutputTokens: 2048,
          ...(system
            ? { systemInstruction: system }
            : {}),
          ...(geminiTools
            ? { tools: geminiTools as any }
            : {}),
        },
      });

      let fullContent = "";
      let stopReason: StopReason = "stop";

      let usage = {
        input: 0,
        output: 0,
      };

      const toolCalls: ToolCallBlock[] = [];

      for await (const chunk of response) {
        const candidate = chunk.candidates?.[0];

        // Text streaming.
        const delta = chunk.text;

        if (delta) {
          fullContent += delta;

          yield {
            type: "text_delta",
            delta,
          };
        }

        // Collect function calls.
        const parts = candidate?.content?.parts ?? [];

        for (const part of parts) {
          const call = part.functionCall;

          if (!call?.name) continue;

          const toolCall: ToolCallBlock = {
            type: "toolCall",
            id: call.id || `gemini-${toolCalls.length}`,
            name: call.name,
            arguments:
              (call.args as Record<string, unknown>) ?? {},
          };

          toolCalls.push(toolCall);
        }

        const finishReason = candidate?.finishReason;

        if (finishReason) {
          stopReason = mapStopReason(finishReason);
        }

        // Token usage.
        if (chunk.usageMetadata) {
          usage = {
            input: chunk.usageMetadata.promptTokenCount ?? 0,
            output: chunk.usageMetadata.candidatesTokenCount ?? 0,
          };
        }
      }

      // Build shared assistant content.
      const content: ContentBlock[] = [];

      if (fullContent) {
        content.push({
          type: "text",
          text: fullContent,
        });
      }

      for (const toolCall of toolCalls) {
        content.push(toolCall);

        yield {
          type: "tool_call",
          toolCall,
        };
      }

      if (toolCalls.length > 0) {
        stopReason = "toolUse";
      }

      yield {
        type: "done",
        message: {
          role: "assistant",
          content,
          usage,
          stopReason,
        },
      };
    },
  };
}
