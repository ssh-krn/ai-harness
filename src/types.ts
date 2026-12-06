export type Usage = {input: number, output: number}
export type StopReason = "stop"|"length"|"toolUse"

export type TextBlock = {type: "text", text: string}
export type ToolCallBlock = {type: "toolCall", id: string, name: string, arguements: Record<string, unknown>}
export type ContentBlock = TextBlock|ToolCallBlock

export type UserMessage = {role: "user"; content: string}
export type AssistantMessage = {role: "assistant"; content: ContentBlock[]; usage: Usage, stopReason: StopReason}

export type ToolResultMessage = {role: "toolResult", toolCallId: string, toolName: string, content: string, isError: boolean}

export type Message = UserMessage|AssistantMessage|ToolResultMessage;

export type ToolSpec = {name: String, description: String, parameters: Record<string,unknown>}
export type Tool = ToolSpec & {excecute(args:Record<string,unknown>): Promise<string>}

export type StreamEvent = {type: "text_delta"; delta: string} | {type: "done"; message: AssistantMessage}

export type StreamOptions = {
  messages: Message[];
  model: string;
  system?: string;
  tools?: ToolSpec[]
}

export interface Provider {
  name: string;
  default_model: string;
  stream(opts: StreamOptions):  AsyncIterable<StreamEvent>;
}
