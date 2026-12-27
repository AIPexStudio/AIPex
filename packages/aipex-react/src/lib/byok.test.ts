import { AI_PROVIDERS, type CustomModelConfig } from "@aipexstudio/aipex-core";
import { describe, expect, it } from "vitest";
import {
  hasRequiredFields,
  mergeWithDefaultProviders,
  resolveProviderKey,
  savedProfiles,
} from "./byok";

const legacy: CustomModelConfig = {
  id: "builtin-anthropic",
  name: "Anthropic",
  providerType: "claude",
  aiHost: "https://api.anthropic.com",
  aiModel: "claude-sonnet-4-20250514",
  aiToken: "",
  enabled: false,
};

describe("BYOK profile upgrades", () => {
  it("replaces unused legacy defaults and keeps suggestions out of storage", () => {
    const models = mergeWithDefaultProviders([
      legacy,
      {
        id: "builtin-replicate",
        name: "Replicate",
        aiHost: "https://api.replicate.com/v1",
        providerType: "openai",
        aiModel: "meta/llama-2-70b-chat",
        aiToken: "",
        enabled: false,
      },
    ]);
    expect(models).toEqual(mergeWithDefaultProviders([]));
    expect(models.find((m) => m.id === legacy.id)).toMatchObject({
      aiHost: AI_PROVIDERS.anthropic.host,
      aiModel: AI_PROVIDERS.anthropic.models[0],
    });
    expect(models.some((m) => m.id === "builtin-replicate")).toBe(false);
    expect(savedProfiles(models)).toEqual([]);
  });

  it.each([
    { enabled: true },
    { aiToken: "saved-key" },
    { aiModel: "unlisted-model" },
    { aiHost: "https://gateway.example/v1" },
    { name: "Work" },
    { providerType: "openai" as const },
    { id: "my-provider" },
  ])("preserves customized profiles with %o", (edits) => {
    const profile = { ...legacy, ...edits };
    const models = mergeWithDefaultProviders([profile]);
    expect(models.filter((m) => m.id === profile.id)).toEqual([profile]);
    expect(savedProfiles(models)).toEqual([profile]);
  });
});

describe("BYOK routing", () => {
  it("keeps an OpenAI preset with a custom gateway on Chat Completions", () => {
    expect(
      resolveProviderKey({
        ...legacy,
        id: "builtin-openai",
        providerType: "openai",
        aiHost: "https://gateway.example/v1",
      }),
    ).toBe("custom");
  });

  it("rejects conflicting protocols on provider defaults while allowing explicit gateway paths", () => {
    const model = {
      ...legacy,
      aiToken: "test",
      aiHost: AI_PROVIDERS.openai.host,
    };
    expect(hasRequiredFields(model)).toBe(false);
    expect(
      hasRequiredFields({
        ...model,
        aiHost: "https://api.deepseek.com/anthropic/v1",
      }),
    ).toBe(true);
    expect(
      hasRequiredFields({ ...model, aiHost: "https://gateway.example/v1" }),
    ).toBe(true);
    expect(
      hasRequiredFields({ ...model, aiHost: "", id: "builtin-custom" }),
    ).toBe(false);
  });
});
