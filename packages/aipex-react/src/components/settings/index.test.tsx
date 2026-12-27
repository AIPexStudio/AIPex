import {
  type AppSettings,
  type CustomModelConfig,
  InMemoryStorage,
  STORAGE_KEYS,
} from "@aipexstudio/aipex-core";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SettingsPage } from "./index";

vi.mock("../../theme/context", () => ({
  useTheme: () => ({ theme: "light", effectiveTheme: "light" }),
}));

const model: CustomModelConfig = {
  id: "builtin-deepseek",
  name: "DeepSeek",
  aiHost: "https://api.deepseek.com/v1",
  aiModel: "custom-byok-model",
  aiToken: "test-token",
  enabled: true,
  providerType: "openai",
};

async function openSettings(overrides: AppSettings = {}) {
  const storage = new InMemoryStorage<unknown>();
  await storage.save(STORAGE_KEYS.SETTINGS, {
    byokEnabled: true,
    providerEnabled: true,
    aiProvider: "deepseek",
    aiHost: model.aiHost,
    aiModel: model.aiModel,
    aiToken: model.aiToken,
    customModels: [model],
    ...overrides,
  } satisfies AppSettings);
  const view = render(
    <SettingsPage initialTab="ai" storageAdapter={storage} />,
  );
  await screen.findAllByRole("switch");
  return { storage, view };
}

async function saveSettings(storage: InMemoryStorage<unknown>) {
  fireEvent.click(screen.getByRole("button", { name: "Save Settings" }));
  await screen.findByText("Settings saved successfully!");
  return storage.load(STORAGE_KEYS.SETTINGS);
}

describe("BYOK settings", () => {
  it("saves proxy mode and keeps credentials available only in the model list for re-enabling", async () => {
    const { storage, view } = await openSettings();
    fireEvent.click(screen.getAllByRole("switch")[0]!);
    expect(await saveSettings(storage)).toMatchObject({
      byokEnabled: false,
      providerEnabled: false,
      aiToken: "",
      aiModel: "",
      aiHost: "",
      customModels: expect.arrayContaining([model]),
    });
    view.unmount();
    render(<SettingsPage initialTab="ai" storageAdapter={storage} />);
    const toggle = await screen.findByRole("switch");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(toggle);
    expect(await saveSettings(storage)).toMatchObject({
      byokEnabled: true,
      providerEnabled: true,
      aiProvider: "deepseek",
      aiToken: model.aiToken,
      aiModel: model.aiModel,
      aiHost: model.aiHost,
    });
  });

  it("stops using the key when the last enabled model is disabled", async () => {
    const { storage } = await openSettings();
    fireEvent.click(screen.getAllByRole("switch")[1]!);
    expect(await saveSettings(storage)).toMatchObject({
      byokEnabled: false,
      providerEnabled: false,
      aiToken: "",
      aiModel: "",
      aiHost: "",
      customModels: expect.arrayContaining([{ ...model, enabled: false }]),
    });
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  it("keeps an existing proxy selection when saving from proxy mode", async () => {
    const { storage } = await openSettings({
      byokEnabled: false,
      aiModel: "proxy-model",
    });
    expect(await saveSettings(storage)).toMatchObject({
      byokEnabled: false,
      aiModel: "proxy-model",
      aiToken: "",
      aiHost: "",
    });
  });

  it("preserves the selected key when reopening settings with multiple enabled models", async () => {
    const first = {
      ...model,
      id: "other",
      name: "Other",
      aiToken: "other-token",
    };
    const { storage } = await openSettings({ customModels: [first, model] });
    expect(await saveSettings(storage)).toMatchObject({
      aiToken: model.aiToken,
      aiModel: model.aiModel,
      byokEnabled: true,
    });
  });

  it("switches to the other enabled model instead of falling back to proxy", async () => {
    const otherModel: CustomModelConfig = {
      ...model,
      id: "builtin-openai",
      aiHost: "https://api.openai.com/v1",
      aiModel: "gpt-4o",
      aiToken: "other-token",
      name: "OpenAI",
    };
    const { storage } = await openSettings({
      customModels: [model, otherModel],
    });
    fireEvent.click(screen.getAllByRole("switch")[1]!);
    expect(await saveSettings(storage)).toMatchObject({
      byokEnabled: true,
      providerEnabled: true,
      aiProvider: "openai",
      aiToken: otherModel.aiToken,
      aiModel: otherModel.aiModel,
      aiHost: otherModel.aiHost,
    });
  });
});
