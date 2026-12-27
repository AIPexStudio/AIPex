import {
  AI_PROVIDERS,
  type AIProviderKey,
  type AppSettings,
  type CustomModelConfig,
  detectProviderFromHost,
} from "@aipexstudio/aipex-core";

// Older versions stored one BYOK profile directly on AppSettings.
export function configuredProfiles(settings: AppSettings): CustomModelConfig[] {
  if (settings.customModels?.length) return settings.customModels;
  if (
    !settings.byokEnabled ||
    !(settings.aiModel || settings.aiToken || settings.aiHost)
  )
    return [];
  return [
    {
      id: "legacy-byok",
      name: settings.aiModel,
      providerType:
        settings.providerType ??
        AI_PROVIDERS[settings.aiProvider ?? "openai"]?.providerType ??
        "openai",
      aiHost: settings.aiHost ?? "",
      aiToken: settings.aiToken ?? "",
      aiModel: settings.aiModel ?? "",
      enabled: true,
    },
  ];
}

export function resolveProviderKey(model: CustomModelConfig): AIProviderKey {
  if (model.providerType === "google") return "google";
  if (model.providerType === "claude") return "anthropic";
  // Custom explicitly opts into Chat Completions, even for the OpenAI URL.
  if (model.id === "builtin-custom") return "custom";
  if (model.id === "builtin-azure") return "azure";
  if (model.aiHost?.trim()) {
    const key = detectProviderFromHost(model.aiHost.trim());
    return key === "anthropic" || key === "google" ? "custom" : key;
  }
  if (model.id.startsWith("builtin-")) {
    const key = model.id.slice("builtin-".length) as AIProviderKey;
    if (Object.hasOwn(AI_PROVIDERS, key)) return key;
  }
  return "openai";
}

// Only flag exact built-in endpoints. Custom paths can speak a different
// protocol, e.g. DeepSeek's /anthropic/v1 gateway.
export function hasProtocolMismatch(model: CustomModelConfig): boolean {
  if (!model.aiHost?.trim()) return false;
  const host = model.aiHost.trim().replace(/\/+$/, "");
  const provider = AI_PROVIDERS[detectProviderFromHost(host)];
  return (
    (provider.host === host || host === "https://api.anthropic.com") &&
    provider.providerType !== model.providerType
  );
}

export const AZURE_HOST_EXAMPLE =
  "https://YOUR-RESOURCE.openai.azure.com/openai/v1";

export function hasRequiredFields(model: CustomModelConfig): boolean {
  if (
    !model.aiModel.trim() ||
    !model.aiToken.trim() ||
    hasProtocolMismatch(model)
  )
    return false;
  const key = resolveProviderKey(model);
  const host = model.aiHost?.trim();
  if (!host)
    return (
      model.id !== "builtin-custom" &&
      (key === "openai" || key === "google" || key === "anthropic")
    );
  try {
    const url = new URL(host);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      url.hostname.replace(/\.$/, "") !== "your-resource.openai.azure.com"
    );
  } catch {
    return false;
  }
}

// Up to 2.2.45 every Save persisted all suggestions, even unused ones.
// Match known defaults exactly so edits, credentials and active models survive.
const previousDefaults: Partial<
  Record<AIProviderKey, [model: string, host?: string]>
> = {
  openai: ["gpt-4o"],
  anthropic: ["claude-sonnet-4-20250514", "https://api.anthropic.com"],
  google: ["gemini-2.5-flash-exp", ""],
  openrouter: ["anthropic/claude-3.5-sonnet"],
  requesty: ["openai/gpt-4o-mini"],
  deepseek: ["deepseek-chat"],
  groq: ["llama-3.3-70b-versatile"],
  together: [
    "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
    "https://api.together.xyz/v1",
  ],
  mistral: ["mistral-large-latest", "https://api.mistral.ai/v1"],
  cohere: ["command-r-plus", "https://api.cohere.ai/v1"],
  perplexity: [
    "llama-3.1-sonar-large-128k-online",
    "https://api.perplexity.ai",
  ],
  fireworks: ["accounts/fireworks/models/llama-v3p1-70b-instruct"],
  replicate: ["meta/llama-2-70b-chat"],
  azure: [
    "gpt-4",
    "https://YOUR-RESOURCE.openai.azure.com/openai/deployments/YOUR-DEPLOYMENT",
  ],
};

function isUntouchedPreset(model: CustomModelConfig, legacy: boolean): boolean {
  if (model.enabled || model.aiToken || !model.id.startsWith("builtin-"))
    return false;
  const key = model.id.slice("builtin-".length) as AIProviderKey;
  const provider = AI_PROVIDERS[key];
  if (
    !provider ||
    model.name !== provider.name ||
    model.providerType !== provider.providerType
  )
    return false;
  const previous = legacy ? previousDefaults[key] : undefined;
  return (
    model.aiModel === (previous?.[0] ?? provider.models[0] ?? "") &&
    (model.aiHost ?? "") === (previous?.[1] ?? provider.host)
  );
}

export function mergeWithDefaultProviders(
  models: CustomModelConfig[],
): CustomModelConfig[] {
  const merged = models.filter((model) => !isUntouchedPreset(model, true));
  const ids = new Set(merged.map((model) => model.id));
  for (const [key, provider] of Object.entries(AI_PROVIDERS)) {
    const id = `builtin-${key}`;
    // Replicate's Predictions API does not implement Chat Completions.
    if (key === "replicate" || ids.has(id)) continue;
    merged.push({
      id,
      name: provider.name,
      providerType: provider.providerType,
      aiHost: provider.host,
      aiToken: "",
      aiModel: provider.models[0] ?? "",
      enabled: false,
    });
  }
  return merged;
}

// Recreate untouched suggestions from the current catalog on the next load.
export function savedProfiles(
  models: CustomModelConfig[],
): CustomModelConfig[] {
  return models
    .filter((model) => !isUntouchedPreset(model, false))
    .map((model) =>
      model.enabled
        ? {
            ...model,
            aiHost: model.aiHost?.trim() ?? "",
            aiToken: model.aiToken.trim(),
            aiModel: model.aiModel.trim(),
          }
        : model,
    );
}
