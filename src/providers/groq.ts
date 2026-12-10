
import Groq from "groq-sdk";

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
  reason: string | null | undefined,
): StopReason {
  if (reason === "length") return "length";

  if (reason === "tool_calls" || reason === "function_call") {
    return "toolUse";
  }

  return "stop";
}

function toGroq(
  messages: Message[],
): Groq.Chat.Completions.ChatCompletionMessageParam[] {
  return messages.map((m) => {
    if (m.role === "user") {
      return {
        role: "user",
        content: m.content,
      };
    }

    if (m.role === "assistant") {
      const text = m.content
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("");

      const toolCalls = m.content
        .filter((b) => b.type === "toolCall")
        .map((b) => ({
          id: b.id,
          type: "function" as const,
          function: {
            name: b.name,
            arguments: JSON.stringify(b.arguments),
          },
        }));

      return {
        role: "assistant" as const,
        content: text || null,
        ...(toolCalls.length > 0
          ? { tool_calls: toolCalls }
          : {}),
      };
    }

    return {
      role: "tool" as const,
      tool_call_id: m.toolCallId,
      content: m.content,
    };
  });
}

type PendingToolCall = {
  id: string;
  name: string;
  arguments: string;
};

function parseToolArguments(
  rawArguments: string,
  toolName: string,
): Record<string, unknown> {
  let parsed: unknown;

  try {
    parsed = JSON.parse(rawArguments || "{}");
  } catch (error) {
    const reason =
      error instanceof Error ? error.message : String(error);

    throw new Error(
      `Failed to parse arguments for tool "${toolName}": ${reason}. ` +
      `Received: ${rawArguments}`,
    );
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      `Arguments for tool "${toolName}" must be a JSON object`,
    );
  }

  return parsed as Record<string, unknown>;
}

export function createGroq(): Provider {
  const client = new Groq({
    apiKey: process.env.GROQ_API_KEY,
  });

  return {
    name: "groq",
    default_model: "openai/gpt-oss-120b",

    async *stream({
      messages,
      model,
      system,
      tools,
    }: StreamOptions): AsyncIterable<StreamEvent> {
      const apiMessages = [
        ...(system
          ? [{ role: "system" as const, content: system }]
          : []),
        ...toGroq(messages),
      ];

      const groqTools = tools?.map((tool) => ({
        type: "function" as const,
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      }));

      const response = await client.chat.completions.create({
        model: model || this.default_model,
        max_tokens: 2048,
        messages: apiMessages,
        ...(groqTools?.length
          ? {
              tools: groqTools,
              tool_choice: "auto" as const,
            }
          : {}),
        stream: true,
      });

      let fullContent = "";
      let stopReason: StopReason = "stop";

      let usage = {
        input: 0,
        output: 0,
      };

      const toolCalls = new Map<number, PendingToolCall>();

      for await (const chunk of response) {
        const choice = chunk.choices[0];
        const delta = choice?.delta;

        if (delta?.content) {
          fullContent += delta.content;

          yield {
            type: "text_delta",
            delta: delta.content,
          };
        }

        for (const call of delta?.tool_calls ?? []) {
          const index = call.index;

          const existing = toolCalls.get(index) ?? {
            id: "",
            name: "",
            arguments: "",
          };

          // The ID is normally provided in the initial chunk.
          if (call.id) {
            existing.id = call.id;
          }

          // Names and arguments may arrive across multiple chunks.
          if (call.function?.name) {
            existing.name += call.function.name;
          }

          if (call.function?.arguments) {
            existing.arguments += call.function.arguments;
          }

          toolCalls.set(index, existing);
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

      const content: ContentBlock[] = [];

      if (fullContent) {
        content.push({
          type: "text",
          text: fullContent,
        });
      }

      for (const [index, call] of toolCalls) {
        if (!call.id || !call.name) {
          yield {
            type: "error",
            error: `Incomplete tool call at index ${index}: ${JSON.stringify(call)}`,
          };

          return;
        }

        let args: Record<string, unknown>;

        try {
          args = parseToolArguments(call.arguments, call.name);
        } catch (error) {
          yield {
            type: "error",
            error: error instanceof Error
              ? error.message
              : String(error),
          };

          return;
        }

        const toolCall: ToolCallBlock = {
          type: "toolCall",
          id: call.id,
          name: call.name,
          arguments: args,
        };

        content.push(toolCall);

        yield {
          type: "tool_call",
          toolCall,
        };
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
