import {
  type AppSettings,
  InMemoryStorage,
  SessionStorage,
} from "@aipexstudio/aipex-core";
import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useAgent } from "./use-agent";

it("recreates the provider when only the endpoint or protocol changes", () => {
  const settings: AppSettings = {
    byokEnabled: true,
    aiProvider: "custom",
    providerType: "openai",
    aiToken: "test-token",
    aiModel: "shared-model",
    aiHost: "https://one.example/v1",
  };
  const storage = new SessionStorage(new InMemoryStorage());
  const modelFactory = vi.fn((value: AppSettings) => value.aiModel);
  const { rerender, result } = renderHook(
    (next: AppSettings) =>
      useAgent({ settings: next, isLoading: false, modelFactory, storage }),
    { initialProps: settings },
  );
  const original = result.current.agent;
  const second = { ...settings, aiHost: "https://two.example/v1" };
  rerender(second);
  expect(modelFactory).toHaveBeenLastCalledWith(second);
  expect(result.current.agent).not.toBe(original);
  const changed = { ...second, providerType: "claude" as const };
  rerender(changed);
  expect(modelFactory).toHaveBeenLastCalledWith(changed);
  expect(result.current.isReady).toBe(true);
});
