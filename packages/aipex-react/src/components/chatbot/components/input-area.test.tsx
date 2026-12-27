import type { AppSettings, CustomModelConfig } from "@aipexstudio/aipex-core";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ModelSelectorSlotProps } from "../../../types/chat";
import { ComponentsContext, ConfigContext } from "../context";
import { DefaultInputArea } from "./input-area";

vi.mock("../../../lib/models", () => ({
  fetchModelsForSelector: async () => [],
  onModelListChange: () => () => {},
}));

const deepseek: CustomModelConfig = {
  id: "builtin-deepseek",
  name: "DeepSeek",
  aiModel: "deepseek-chat",
  aiHost: "https://api.deepseek.com/v1",
  aiToken: "test-token",
  providerType: "openai",
  enabled: true,
};

function renderInput(
  settings: AppSettings,
  modelSelector?: (props: ModelSelectorSlotProps) => null,
) {
  const updateSettings = vi.fn().mockResolvedValue(undefined);
  const view = (state: AppSettings) => (
    <ConfigContext.Provider
      value={{
        settings: state,
        isLoading: false,
        updateSettings,
        updateSetting: vi.fn(),
      }}
    >
      <ComponentsContext.Provider
        value={{ components: {}, slots: { modelSelector } }}
      >
        <DefaultInputArea
          value=""
          onChange={vi.fn()}
          onSubmit={vi.fn()}
          status="idle"
          models={[{ name: "AIPex DeepSeek", value: deepseek.aiModel }]}
        />
      </ComponentsContext.Provider>
    </ConfigContext.Provider>
  );
  const { rerender } = render(view(settings));
  return {
    updateSettings,
    refresh: (next: AppSettings) => rerender(view(next)),
  };
}

describe("chat model selector", () => {
  it("can switch in both directions when a proxy model and a BYOK model share an ID", async () => {
    const selector = vi.fn((_props: ModelSelectorSlotProps) => null);
    const settings = {
      aiModel: deepseek.aiModel,
      byokEnabled: false,
      customModels: [deepseek],
    };
    const { updateSettings, refresh } = renderInput(settings, selector);
    await act(async () => {});
    const proxy = selector.mock.lastCall![0];
    const custom = proxy.models!.find((m) => m.name.includes("BYOK"))!;
    expect(proxy.value).toBe(deepseek.aiModel);
    expect(custom.value).not.toBe(proxy.value);
    expect(JSON.stringify(proxy.models)).not.toContain(deepseek.aiToken);

    proxy.onChange!(custom.value);
    expect(updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        aiModel: deepseek.aiModel,
        aiToken: deepseek.aiToken,
        aiProvider: "deepseek",
        aiHost: deepseek.aiHost,
        byokEnabled: true,
      }),
    );
    refresh({ ...settings, ...updateSettings.mock.lastCall![0] });
    const byok = selector.mock.lastCall![0];
    expect(byok.value).toBe(custom.value);
    byok.onChange!(deepseek.aiModel);
    expect(updateSettings).toHaveBeenLastCalledWith(
      expect.objectContaining({
        aiModel: deepseek.aiModel,
        aiToken: "",
        aiHost: "",
        byokEnabled: false,
      }),
    );
  });

  it("shows the active route instead of a saved default or the first retained BYOK model", async () => {
    const settings = {
      byokEnabled: true,
      aiModel: deepseek.aiModel,
      aiToken: deepseek.aiToken,
      aiHost: deepseek.aiHost,
      customModels: [deepseek],
      defaultModel: deepseek.aiModel,
    };
    const { refresh } = renderInput(settings);
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveTextContent("DeepSeek (BYOK)");
    await act(async () => {
      refresh({ ...settings, byokEnabled: false, aiModel: "", aiToken: "" });
    });
    expect(trigger).toHaveTextContent(/^AIPex$/);
    refresh({ ...settings, byokEnabled: false, aiModel: "other" });
    expect(trigger).toHaveTextContent(/^other$/);
  });

  it("shows legacy top-level BYOK settings even when the proxy offers the same model", () => {
    renderInput({
      byokEnabled: true,
      aiModel: deepseek.aiModel,
      aiToken: deepseek.aiToken,
      aiHost: deepseek.aiHost,
    });
    expect(screen.getByRole("combobox")).toHaveTextContent(
      "deepseek-chat (BYOK)",
    );
  });

  it("retains a legacy profile when switching to the proxy and back", () => {
    const selector = vi.fn((_props: ModelSelectorSlotProps) => null);
    const settings = {
      byokEnabled: true,
      aiModel: "legacy-model",
      aiToken: deepseek.aiToken,
      aiHost: deepseek.aiHost,
    };
    const { updateSettings, refresh } = renderInput(settings, selector);
    selector.mock.lastCall![0].onChange!(deepseek.aiModel);
    const change = updateSettings.mock.lastCall![0];
    expect(change).toMatchObject({
      aiModel: deepseek.aiModel,
      byokEnabled: false,
      aiToken: "",
      aiHost: "",
      customModels: [
        {
          aiModel: settings.aiModel,
          aiToken: settings.aiToken,
          aiHost: settings.aiHost,
          enabled: true,
        },
      ],
    });
    refresh({ ...settings, ...change });
    selector.mock.lastCall![0].onChange!(settings.aiModel);
    expect(updateSettings).toHaveBeenLastCalledWith(
      expect.objectContaining(settings),
    );
  });

  it("resolves the selected BYOK configuration when two keys share the model ID", () => {
    const other = {
      ...deepseek,
      id: "second",
      aiToken: "second-token",
      name: "Team",
    };
    const selector = vi.fn((_props: ModelSelectorSlotProps) => null);
    const { updateSettings } = renderInput(
      {
        byokEnabled: true,
        aiModel: other.aiModel,
        aiHost: other.aiHost,
        aiToken: other.aiToken,
        customModels: [deepseek, other],
      },
      selector,
    );
    const props = selector.mock.lastCall![0];
    expect(props.value).toBe(
      props.models!.find((m) => m.name.startsWith("Team"))!.value,
    );
    props.onChange!(
      props.models!.find((m) => m.name.startsWith("DeepSeek"))!.value,
    );
    expect(updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        aiToken: deepseek.aiToken,
        aiModel: deepseek.aiModel,
      }),
    );
  });
});
