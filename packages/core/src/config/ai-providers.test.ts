import { describe, expect, it } from "vitest";
import { AI_PROVIDERS, detectProviderFromHost } from "./ai-providers.js";

describe("BYOK provider catalog", () => {
  it("uses provider base URLs and distinct model IDs", () => {
    for (const [key, provider] of Object.entries(AI_PROVIDERS)) {
      if (provider.host) {
        expect(new URL(provider.host).protocol).toBe("https:");
        expect(detectProviderFromHost(provider.host)).toBe(key);
        expect(provider.host).not.toMatch(
          /\/(chat\/completions|messages|responses)$/,
        );
      }
      expect(new Set(provider.models).size).toBe(provider.models.length);
      for (const id of provider.models) expect(id).toMatch(/^\S+$/);
    }
    expect(AI_PROVIDERS.azure).toMatchObject({ host: "", models: [] });
    expect(AI_PROVIDERS.anthropic.host).toBe("https://api.anthropic.com/v1");
    expect(AI_PROVIDERS.cohere.host).toBe(
      "https://api.cohere.ai/compatibility/v1",
    );
    expect(AI_PROVIDERS.deepseek.models).toEqual([
      "deepseek-flash",
      "deepseek-v4-pro",
    ]);
  });

  it.each([
    ["https://api.together.xyz/v1", "together"],
    ["https://deployment.openai.azure.com/openai/v1", "azure"],
    ["https://api.minimax.io/anthropic/v1", "anthropic"],
    ["https://api.minimaxi.com/v1", "openai"],
    ["https://api.openai.com.example.org/v1", "custom"],
    ["https://gateway.example.org/api.openai.com", "custom"],
    ["", "custom"],
  ])("resolves %s by hostname", (url, key) => {
    expect(detectProviderFromHost(url)).toBe(key);
  });
});
