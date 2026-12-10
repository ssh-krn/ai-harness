# 100x

A CLI agent harness written in TypeScript. It streams LLM responses (text and tool calls), executes the requested tools, feeds tool results back to the model, and loops until the model stops calling tools.

## Features

- **Multiple providers** — Groq and Google Gemini, selected via `--provider` (default: `groq`).
- **Tool-calling loop** — tool calls are executed, results are returned to the model, and the conversation continues until the model finishes.
- **Built-in tools** — `bash`, `read`, `ls`, `grep`, `stat`, and `find`.
- **Streaming output** — token deltas are printed as they arrive; usage stats are reported at the end.
- Runs on Node with ESM TypeScript (`tsx`) — no build step.

## Project layout

```
bin/          CLI entry (registers tsx, then imports src/main.ts)
src/
  main.ts            CLI argument parsing and output loop
  agent/loop.ts      Agent loop: streams provider events, executes tools, emits events
  providers/         Provider adapters (Groq, Gemini) and the orchestrator (runWithTools)
  tools/             Tool implementations (bash, read, ls, grep, stat, find)
  types.ts           Shared types (messages, tools, stream events)
```

## Getting started

Requirements: Node.js (with ESM support) and npm.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Configure environment variables in `.env` at the project root:

   ```sh
   GROQ_API_KEY=...
   GEMINI_API_KEY=...
   ```

   The `.env` file is loaded automatically at startup.

3. Run the CLI:

   ```sh
   npm run dev -- -p "list the files in this folder"
   ```

The package also exposes a `mypi` bin (`bin/mypi.js`) that registers `tsx` and starts the CLI, so you can run `node bin/mypi.js ...` directly or link the package with `npm link`.

## Usage

```
node bin/mypi.js [options]
```

Options:

| Option | Description |
| --- | --- |
| `-p, --prompt <string>` | The prompt to send to the model (required) |
| `-m, --model <string>` | Model to use (defaults to the provider's default model) |
| `-s, --system <string>` | Optional system prompt |
| `--provider <name>` | Provider to use: `groq` (default) or `gemini` |

Example:

```sh
npm run dev -- -p "find TODO comments and summarize the results" --provider groq
```

On startup the tool list is registered with the model so it can call tools like `bash`, `read`, `ls`, `grep`, `stat`, and `find`.

## Providers

| Provider | Default model | Env var |
| --- | --- | --- |
| `groq` | `openai/gpt-oss-120b` | `GROQ_API_KEY` |
| `gemini` | `gemini-3.8-flash` | `GEMINI_API_KEY` |

Selecting a provider without the matching API key in `.env` throws an error.

## Tools

Tools are defined in `src/tools/` and executed in the current working directory.

| Tool | Description |
| --- | --- |
| `bash` | Run a bash command; returns stdout, stderr and exit code (default timeout: 30s) |
| `read` | Read a text file's contents |
| `ls` | Recursively list files and directories (skips `.git`, `node_modules`, hidden files unless `includeHidden` is set) |
| `grep` | Search for a regex pattern in files (like `grep -rn`); supports `glob`, `ignoreCase`, `maxMatches` |
| `stat` | File/directory metadata: type, size, created/modified times, permissions |
| `find` | Find files/directories by substring, glob, or regex (supports `type: "file" | "dir"`) |

Most tools can be limited via tool parameters (e.g. `ls` has `maxDepth`; `bash` has a `timeout` in seconds).

## Development

- `npm run dev` — run the CLI via `tsx` (passes args through to `src/main.ts`).
- `npx tsc --noEmit` — type-check (configured by `tsconfig.json`).
- There is no test script configured.

## Notes

- `.env` and `node_modules` are gitignored.
- The agent loop (`src/agent/loop.ts`) is kept for programmatic use; the CLI uses the orchestrator in `src/providers/orchestrator.ts`, which caps tool-call rounds (`maxToolRounds`, default 5).
