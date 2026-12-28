import {
  type AppSettings,
  type CustomModelConfig,
  InMemoryStorage,
  STORAGE_KEYS,
} from "@aipexstudio/aipex-core";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createTranslationFunction } from "../../i18n";
import { I18nContext } from "../../i18n/context";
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

async function openSettings(
  overrides: AppSettings = {},
  onTestConnection?: (settings: AppSettings) => Promise<boolean>,
) {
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
    <SettingsPage
      initialTab="ai"
      storageAdapter={storage}
      onTestConnection={onTestConnection}
    />,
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

  it("tests and saves an exact custom ID even if the preset list has other models", async () => {
    const testConnection = vi.fn().mockResolvedValue(true);
    const { storage } = await openSettings({}, testConnection);
    const input = screen.getByRole("textbox", { name: /Model ID/ });
    expect(input).toHaveValue(model.aiModel);
    fireEvent.change(input, { target: { value: "  personal/model-1  " } });
    fireEvent.click(screen.getByRole("button", { name: "Test Connection" }));
    await screen.findByText("Connection test successful");
    const expected = {
      aiProvider: "deepseek",
      aiModel: "personal/model-1",
      aiToken: model.aiToken,
      aiHost: model.aiHost,
    };
    expect(testConnection).toHaveBeenCalledWith(
      expect.objectContaining(expected),
    );
    expect(await saveSettings(storage)).toMatchObject({
      ...expected,
      customModels: [{ ...model, aiModel: "personal/model-1" }],
    });
  });

  it("never tests an unrelated enabled provider while editing a disabled one", async () => {
    const { storage } = await openSettings();
    fireEvent.click(screen.getByRole("button", { name: /Anthropic/ }));
    expect(
      screen.getByRole("button", { name: "Test Connection" }),
    ).toBeDisabled();
    expect(await saveSettings(storage)).toMatchObject({
      aiProvider: "deepseek",
      aiModel: model.aiModel,
    });
  });

  it("requires an actual Azure URL and a deployment name", async () => {
    const { storage } = await openSettings();
    fireEvent.click(screen.getByRole("button", { name: /Azure OpenAI/ }));
    fireEvent.click(screen.getAllByRole("switch")[1]!);
    const host = screen.getByLabelText("API base URL");
    const deployment = screen.getByRole("textbox", { name: /Deployment name/ });
    expect(deployment).toHaveValue("");
    expect(host).toHaveValue("");
    fireEvent.change(screen.getByLabelText(/API Key/), {
      target: { value: "azure-token" },
    });
    fireEvent.change(deployment, { target: { value: "my-deployment" } });
    fireEvent.change(host, {
      target: { value: "https://YOUR-RESOURCE.openai.azure.com/openai/v1" },
    });
    expect(
      screen.getByRole("button", { name: "Test Connection" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Save Settings" }),
    ).toBeDisabled();
    const endpoint = "https://my-resource.openai.azure.com/openai/v1";
    fireEvent.change(host, { target: { value: endpoint } });
    expect(await saveSettings(storage)).toMatchObject({
      aiProvider: "azure",
      aiHost: endpoint,
      aiModel: "my-deployment",
    });
  });

  it("keeps a Custom profile on the compatible adapter and requires its base URL", async () => {
    const testConnection = vi.fn().mockResolvedValue(true);
    const { storage } = await openSettings({}, testConnection);
    fireEvent.click(screen.getByRole("button", { name: /Custom Custom/ }));
    fireEvent.click(screen.getAllByRole("switch")[1]!);
    fireEvent.change(screen.getByLabelText(/API Key/), {
      target: { value: "custom-token" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: /Model ID/ }), {
      target: { value: "id-1" },
    });
    expect(
      screen.getByRole("button", { name: "Test Connection" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Save Settings" }),
    ).toBeDisabled();
    const endpoint = "https://api.openai.com/v1";
    fireEvent.change(screen.getByLabelText("API base URL"), {
      target: { value: endpoint },
    });
    fireEvent.click(screen.getByRole("button", { name: "Test Connection" }));
    await screen.findByText("Connection test successful");
    const expected = {
      aiProvider: "custom",
      aiModel: "id-1",
      aiHost: endpoint,
    };
    expect(testConnection).toHaveBeenCalledWith(
      expect.objectContaining(expected),
    );
    expect(await saveSettings(storage)).toMatchObject(expected);
  });
});

describe("privacy disclosures", () => {
  it.each([
    "en",
    "zh",
  ] as const)("explains data use and links to the privacy policy in %s", async (language) => {
    const storage = new InMemoryStorage<unknown>();
    await storage.save(STORAGE_KEYS.SETTINGS, { dataSharingEnabled: true });
    const t = createTranslationFunction(language);
    render(
      <I18nContext.Provider value={{ language, t, changeLanguage: vi.fn() }}>
        <SettingsPage initialTab="general" storageAdapter={storage} />
      </I18nContext.Provider>,
    );
    expect(
      await screen.findByRole("link", { name: t("settings.privacyPolicy") }),
    ).toHaveAttribute("href", "https://buttercannfly.github.io/");
    expect(
      screen.getByText(language === "zh" ? /计费记录/ : /Billing records/),
    ).toBeInTheDocument();
    expect(screen.getByText(/ElevenLabs/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});
