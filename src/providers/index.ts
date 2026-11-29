import type { Provider } from "../types.ts";
import { createGemini } from "./gemini.ts";
import { createGroq } from "./groq.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return value;
}

const providers: Record<string, () => Provider> = {
  gemini: () => {
    requireEnv("GEMINI_API_KEY");
    return createGemini();
  },
  groq: () => {
    requireEnv("GROQ_API_KEY");
    return createGroq();
  },
};

export function getProvider(name: string): Provider {
  const create = providers[name];
  if (!create) {
    throw new Error(
      `Unknown provider "${name}". Available: ${Object.keys(providers).join(", ")}`,
    );
  }
  return create();
}