import type { ProviderType } from "./types.js";

export interface AIProviderConfig {
  name: string;
  icon: string;
  host?: string;
  models: readonly string[];
  tokenPlaceholder: string;
  docs: string;
  /** Provider catalog for finding model IDs not included in the suggestions. */
  modelDocs?: string;
  providerType: ProviderType;
}

export const AI_PROVIDERS = {
  custom: {
    name: "Custom",
    icon: "⚙️",
    host: "",
    models: [] as const,
    tokenPlaceholder: "",
    docs: "",
    providerType: "openai",
  },
  openai: {
    name: "OpenAI",
    icon: "🤖",
    host: "https://api.openai.com/v1",
    models: [
      "gpt-6-luna",
      "gpt-6.2-sol",
      "gpt-6.3-astra",
      "gpt-5.4-mini",
    ] as const,
    tokenPlaceholder: "sk-...",
    docs: "https://platform.openai.com/api-keys",
    modelDocs: "https://developers.openai.com/api/docs/models",
    providerType: "openai",
  },
  anthropic: {
    name: "Anthropic",
    icon: "🧠",
    host: "https://api.anthropic.com/v1",
    models: [
      "claude-sonnet-5-6",
      "claude-haiku-5-5",
      "claude-opus-5-6",
    ] as const,
    tokenPlaceholder: "sk-ant-...",
    docs: "https://platform.claude.com/settings/keys",
    modelDocs: "https://platform.claude.com/docs/en/models/overview",
    providerType: "claude",
  },
  google: {
    name: "Google",
    icon: "🔍",
    host: "https://generativelanguage.googleapis.com/v1beta",
    models: [
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-helium",
      "gemini-4-neon",
    ] as const,
    tokenPlaceholder: "",
    docs: "https://aistudio.google.com/apikey",
    modelDocs: "https://ai.google.dev/gemini-api/docs/models",
    providerType: "google",
  },
  openrouter: {
    name: "OpenRouter",
    icon: "🔀",
    host: "https://openrouter.ai/api/v1",
    models: [
      "openai/gpt-5.4-mini",
      "anthropic/claude-sonnet-5.6",
      "google/gemini-4-neon",
      "deepseek/deepseek-v4.1-flash-1214",
    ] as const,
    tokenPlaceholder: "sk-or-v1-...",
    docs: "https://openrouter.ai/settings/keys",
    modelDocs: "https://openrouter.ai/models",
    providerType: "openai",
  },
  requesty: {
    name: "Requesty",
    icon: "🔀",
    host: "https://router.requesty.ai/v1",
    models: [
      "openai/gpt-5.4-mini",
      "anthropic/claude-sonnet-5-6",
      "google/gemma-4-31b-it",
    ] as const,
    tokenPlaceholder: "",
    docs: "https://app.requesty.ai/api-keys",
    modelDocs: "https://www.requesty.ai/models",
    providerType: "openai",
  },
  martllm: {
    name: "MartLLM",
    icon: "🔀",
    host: "https://api.martllm.com/v1",
    models: [
      "deepseek/deepseek-v4.1-flash",
      "openai/gpt-6.1-sol",
      "google/gemini-3.1-pro-preview",
      "moonshotai/kimi-k3",
    ] as const,
    tokenPlaceholder: "ull_...",
    docs: "https://martllm.com/dashboard/keys",
    providerType: "openai",
  },
  deepseek: {
    name: "DeepSeek",
    icon: "🔍",
    host: "https://api.deepseek.com/v1",
    models: ["deepseek-flash", "deepseek-v4-pro"] as const,
    tokenPlaceholder: "sk-...",
    docs: "https://platform.deepseek.com/api_keys",
    modelDocs: "https://api-docs.deepseek.com/",
    providerType: "openai",
  },
  groq: {
    name: "Groq",
    icon: "⚡",
    host: "https://api.groq.com/openai/v1",
    models: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"] as const,
    tokenPlaceholder: "gsk_...",
    docs: "https://console.groq.com/keys",
    modelDocs: "https://console.groq.com/docs/models",
    providerType: "openai",
  },
  together: {
    name: "Together AI",
    icon: "🤝",
    host: "https://api.together.ai/v1",
    models: [
      "deepseek-ai/DeepSeek-V4.1-Flash",
      "zai-org/GLM-5.3-Flash",
      "moonshotai/Kimi-K3.1-Pro",
    ] as const,
    tokenPlaceholder: "",
    docs: "https://api.together.ai/settings/projects/~current/api-keys",
    modelDocs: "https://docs.together.ai/docs/serverless/models",
    providerType: "openai",
  },
  mistral: {
    name: "Mistral AI",
    icon: "🌬️",
    host: "https://api.mistral.ai/openai/v1",
    models: ["mistral-small-latest", "mistral-large-latest"] as const,
    tokenPlaceholder: "",
    docs: "https://console.mistral.ai/api-keys",
    modelDocs: "https://docs.mistral.ai/models",
    providerType: "openai",
  },
  cohere: {
    name: "Cohere",
    icon: "🔗",
    host: "https://api.cohere.ai/compatibility/v1",
    models: ["command-a-plus-05-2026", "command-a-03-2025"] as const,
    tokenPlaceholder: "",
    docs: "https://dashboard.cohere.com/api-keys",
    modelDocs: "https://docs.cohere.com/docs/models",
    providerType: "openai",
  },
  perplexity: {
    name: "Perplexity",
    icon: "🔎",
    host: "https://api.perplexity.ai/orchestrator/v1",
    models: [
      "perplexity/glm-5.3-flash",
      "perplexity/glm-5.3",
      "openai/gpt-6-luna",
    ] as const,
    tokenPlaceholder: "",
    docs: "https://console.perplexity.ai/",
    modelDocs: "https://docs.perplexity.ai/docs/orchestrator/models",
    providerType: "openai",
  },
  fireworks: {
    name: "Fireworks AI",
    icon: "🎆",
    host: "https://api.fireworks.ai/inference/v1",
    models: [
      "accounts/fireworks/models/deepseek-v4p1-flash-1017",
      "accounts/fireworks/models/kimi-k3p1-pro",
      "accounts/fireworks/models/glm-5p3",
    ] as const,
    tokenPlaceholder: "",
    docs: "https://app.fireworks.ai/settings/users/api-keys",
    modelDocs: "https://docs.fireworks.ai/guides/recommended-models",
    providerType: "openai",
  },
  replicate: {
    name: "Replicate",
    icon: "🔁",
    host: "https://api.replicate.com/v1",
    models: [] as const,
    tokenPlaceholder: "r8_...",
    docs: "https://replicate.com/account/api-tokens",
    modelDocs: "https://replicate.com/docs/reference/http",
    providerType: "openai",
  },
  azure: {
    name: "Azure OpenAI",
    icon: "☁️",
    host: "",
    models: [] as const,
    tokenPlaceholder: "",
    docs: "https://portal.azure.com",
    modelDocs:
      "https://learn.microsoft.com/en-us/azure/ai-foundry/foundry-models/how-to/use-chat-completions",
    providerType: "openai",
  },
} as const satisfies Record<string, AIProviderConfig>;

export type AIProviderKey = keyof typeof AI_PROVIDERS;

export function detectProviderFromHost(host: string): AIProviderKey {
  let url: URL;
  try {
    url = new URL(host);
  } catch {
    return "custom";
  }
  const domain = url.hostname;
  for (const [key, provider] of Object.entries(AI_PROVIDERS)) {
    if (provider.host && new URL(provider.host).hostname === domain) {
      return key as AIProviderKey;
    }
  }
  if (domain === "api.together.xyz") return "together";
  if (
    domain.endsWith(".openai.azure.com") ||
    domain.endsWith(".services.ai.azure.com")
  )
    return "azure";
  if (/(^|\.)minimax(i\.com|\.io)$/.test(domain)) {
    return url.pathname.includes("anthropic") ? "anthropic" : "openai";
  }
  return "custom";
}
