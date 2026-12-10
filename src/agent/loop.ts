
import type {
  AssistantMessage,
  Message,
  Provider,
  Tool,
  ToolCallBlock,
} from "../types.ts";

export type AgentEvent =
  | { type: "text"; delta: string }
  | { type: "tool_start"; call: ToolCallBlock }
  | { type: "tool_end"; call: ToolCallBlock; result: string; isError: boolean }
  | { type: "turn_end"; message: AssistantMessage }
  | { type: "message"; message: Message };

export type AgentOptions = {
  provider: Provider;
  model: string;
  system?: string;
  tools: Tool[];
  messages: Message[];
  maxTurns?: number;
  onEvent: (event: AgentEvent) => void;
};

export async function runAgent(opts: AgentOptions): Promise<void> {
  const { provider, model, system, tools, messages, onEvent } = opts;
  const maxTurns = opts.maxTurns ?? 20;

  const push = (message: Message) => {
    messages.push(message);
    onEvent({ type: "message", message });
  };

  for (let turn = 1; turn <= maxTurns; turn++) {
    let assistant: AssistantMessage | undefined;

    // Get the assistant response.
    for await (const event of provider.stream({
      messages,
      model,
      system,
      tools,
    })) {
      if (event.type === "text_delta") {
        onEvent({ type: "text", delta: event.delta });
        continue;
      }

      if (event.type === "error") {
        throw new Error(event.error);
      }

      if (event.type === "tool_call") {
        // The final assistant message contains the tool call.
        continue;
      }

      if (event.type === "done") {
        assistant = event.message;
      }
    }

    if (!assistant) {
      throw new Error("Provider stream ended without an assistant message");
    }

    push(assistant);
    onEvent({ type: "turn_end", message: assistant });

    // No more tool calls: the agent has finished.
    if (assistant.stopReason !== "toolUse") {
      return;
    }

    // Execute requested tools.
    for (const call of assistant.content) {
      if (call.type !== "toolCall") continue;

      onEvent({ type: "tool_start", call });

      let result: string;
      let isError = false;

      try {
        const tool = tools.find((t) => t.name === call.name);

        if (!tool) {
          throw new Error(`Unknown tool: ${call.name}`);
        }

        if (tool.requiresConfirmation) {
          throw new Error(
            `Tool "${call.name}" requires user confirmation`,
          );
        }

        result = await tool.execute(call.arguments);
      } catch (error) {
        result = `Error: ${
          error instanceof Error ? error.message : String(error)
        }`;
        isError = true;
      }

      onEvent({ type: "tool_end", call, result, isError });

      push({
        role: "toolResult",
        toolCallId: call.id,
        toolName: call.name,
        content: result,
        isError,
      });
    }
  }

  throw new Error(`Agent stopped after reaching the ${maxTurns}-turn limit`);
}
