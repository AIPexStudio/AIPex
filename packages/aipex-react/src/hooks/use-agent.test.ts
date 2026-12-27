import {
  AIPex,
  type AppSettings,
  calculatorTool,
  type FunctionTool,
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

it("uses the latest tools without resetting the agent on rerender", async () => {
  const storage = new SessionStorage(new InMemoryStorage());
  const settings = { byokEnabled: false, aiModel: "test" };
  const modelFactory = vi.fn(() => "test");
  const create = vi.spyOn(AIPex, "create");
  try {
    const { result, rerender } = renderHook(
      (tools: FunctionTool[]) =>
        useAgent({ settings, isLoading: false, modelFactory, storage, tools }),
      { initialProps: [calculatorTool as unknown as FunctionTool] },
    );
    const agent = result.current.agent!;
    const resolve = create.mock.lastCall![0].resolveTools!;
    expect(await resolve("new task")).toEqual([calculatorTool]);
    rerender([]);
    expect(result.current.agent).toBe(agent);
    expect(await resolve("next task")).toEqual([]);
    expect(modelFactory).toHaveBeenCalledTimes(1);
  } finally {
    create.mockRestore();
  }
});
