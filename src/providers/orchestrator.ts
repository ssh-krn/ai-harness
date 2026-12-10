
import type {
  AssistantMessage,
  Message,
  OrchestratorOptions,
  StreamEvent,
  Tool,
  ToolCallBlock,
  ToolSpec,
} from "../types.ts";

export async function* runWithTools({
  provider,
  messages,
  model,
  system,
  tools,
  maxToolRounds = 5,
}: OrchestratorOptions): AsyncIterable<StreamEvent> {
  // Keep a separate conversation history.
  const conversation: Message[] = [...messages];

  // Create a lookup table for executable tools.
  const toolRegistry = new Map<string, Tool>(
    tools.map((tool) => [tool.name, tool]),
  );

  // Only send tool specifications to the LLM.
  const toolSpecs: ToolSpec[] = tools.map(
    ({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    }),
  );

  let toolRounds = 0;

  const totalUsage = {
    input: 0,
    output: 0,
  };

  while (true) {
    let assistantMessage: AssistantMessage | undefined;

    // Ask the provider for a response.
    try {
      for await (const event of provider.stream({
        messages: conversation,
        model,
        system,
        tools: toolSpecs,
      })) {
        if (event.type === "done") {
          assistantMessage = event.message;

          totalUsage.input += event.message.usage.input;
          totalUsage.output += event.message.usage.output;

          continue;
        }

        if (event.type === "error") {
          yield event;
          return;
        }

        // Forward text and tool-call events to the consumer.
        yield event;
      }
    } catch (error) {
      yield {
        type: "error",
        error:
          error instanceof Error
            ? error.message
            : "Provider request failed",
      };
      return;
    }

    if (!assistantMessage) {
      yield {
        type: "error",
        error: "Provider finished without returning an assistant message",
      };
      return;
    }

    // Save the assistant response in conversation history.
    conversation.push(assistantMessage);

    // Extract tool calls from the assistant response.
    const toolCalls = assistantMessage.content.filter(
      (block): block is ToolCallBlock => block.type === "toolCall",
    );

    console.log(`\n========== TOOL ROUND ${toolRounds + 1} ==========`);

    console.log(
      "ASSISTANT RESPONSE:",
      assistantMessage.content
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join(""),
    );

    console.log(
      "REQUESTED TOOLS:",
      toolCalls.map((call) => ({
        id: call.id,
        name: call.name,
        arguments: call.arguments,
      })),
    );

    // No tool calls means the model has finished.
    if (toolCalls.length === 0) {
      yield {
        type: "done",
        message: {
          ...assistantMessage,
          usage: totalUsage,
        },
      };
      return;
    }

    // Prevent an unlimited tool-calling loop.
    if (toolRounds >= maxToolRounds) {
      yield {
        type: "error",
        error: `Maximum tool-call rounds reached (${maxToolRounds}). The model requested additional tools after ${toolRounds} rounds.`,
      };
      return;
    }

    toolRounds++;

    // Execute every requested tool.
    for (const toolCall of toolCalls) {
      const tool = toolRegistry.get(toolCall.name);

      let result: string;
      let isError = false;

      try {
        if (!tool) {
          throw new Error(`Unknown tool: ${toolCall.name}`);
        }

        // Do not automatically execute tools requiring confirmation.
        if (tool.requiresConfirmation) {
          throw new Error(
            `Tool "${toolCall.name}" requires user confirmation`,
          );
        }

        result = await tool.execute(toolCall.arguments);
        console.log(`TOOL RESULT [${toolCall.name}]:`, result);
        console.log(`TOOL ERROR: ${isError}`);
      } catch (error) {
        isError = true;

        result =
          error instanceof Error
            ? error.message
            : "Tool execution failed";
      }

      // Send the tool result back into the conversation.
      conversation.push({
        role: "toolResult",
        toolCallId: toolCall.id,
        toolName: toolCall.name,
        content: result,
        isError,
      });
    }

    // The loop calls the provider again with the tool results.
  }
}
