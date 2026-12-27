import {
  AI_PROVIDERS,
  type AIProviderConfig,
  type AIProviderKey,
  type AppSettings,
  type CustomModelConfig,
  type ProviderType,
  STORAGE_KEYS,
} from "@aipexstudio/aipex-core";
import {
  Bot,
  CheckCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Github,
  Globe,
  Info,
  Mail,
  MessageCircle,
  MessageSquare,
  Mic,
  Package,
  Palette,
  Plug,
  Plus,
  Search,
  Settings,
  Trash2,
  Twitter,
  Users,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n/context";
import {
  AZURE_HOST_EXAMPLE,
  configuredProfiles,
  hasProtocolMismatch,
  hasRequiredFields,
  mergeWithDefaultProviders,
  resolveProviderKey,
  savedProfiles,
} from "../../lib/byok";
import { buildWebsiteUrl } from "../../lib/config/website.js";
import { cn } from "../../lib/utils";
import { useTheme } from "../../theme/context";
import { DEFAULT_MODELS } from "../chatbot/constants";
import { Alert, AlertDescription } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Switch } from "../ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import type { SaveStatus, SettingsPageProps, SettingsTab } from "./types";

const PROVIDER_TYPE_TO_KEY: Record<ProviderType, AIProviderKey> = {
  openai: "openai",
  google: "google",
  claude: "anthropic",
};

const DEFAULT_MODEL_AUTO_VALUE = "__use-first-available__";

const generateId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const createEmptyCustomModel = (
  providerType: ProviderType = "openai",
): CustomModelConfig => {
  const providerKey = PROVIDER_TYPE_TO_KEY[providerType];
  const providerMeta = AI_PROVIDERS[providerKey];
  return {
    id: generateId(),
    name: "",
    providerType,
    aiHost: providerMeta.host,
    aiToken: "",
    aiModel: providerMeta?.models?.[0] ?? "",
    enabled: false,
  };
};

interface ResolvedModelConfig {
  activeModel: CustomModelConfig | undefined;
  aiHost: string;
  aiToken: string;
  aiModel: string;
  providerType: ProviderType;
  providerKey: AIProviderKey;
}

const resolveActiveModel = (
  settings: AppSettings,
  customModels: CustomModelConfig[],
  selectedModelId: string | null,
): ResolvedModelConfig => {
  const enabledModels = settings.byokEnabled
    ? customModels.filter((model) => model.enabled)
    : [];
  const selected = selectedModelId
    ? customModels.find((model) => model.id === selectedModelId)
    : undefined;
  const activeModel =
    settings.byokEnabled && selected?.enabled
      ? selected
      : settings.byokEnabled
        ? enabledModels[0]
        : undefined;

  if (!activeModel) {
    return {
      activeModel: undefined,
      aiHost: "",
      aiToken: "",
      aiModel: settings.byokEnabled ? "" : (settings.aiModel ?? ""),
      providerType: "openai",
      providerKey: "openai",
    };
  }

  const { providerType, aiToken, aiModel } = activeModel;
  const providerKey = resolveProviderKey(activeModel);
  const providerMeta = AI_PROVIDERS[providerKey];

  const aiHost = activeModel.aiHost ?? providerMeta.host;

  return {
    activeModel,
    aiHost,
    aiToken,
    aiModel,
    providerType,
    providerKey,
  };
};

const ERROR_MESSAGES = {
  enableOneModel: {
    zh: "请先启用至少一个模型",
    en: "Please enable at least one model",
  },
  fillRequired: {
    zh: "请填写所有必填字段",
    en: "Please fill in all required fields",
  },
} as const;

const createErrorMessage = (
  key: keyof typeof ERROR_MESSAGES,
  language: string,
): string => {
  return ERROR_MESSAGES[key][language as "zh" | "en"] ?? ERROR_MESSAGES[key].en;
};

export function SettingsPage({
  storageAdapter,
  storageKey = STORAGE_KEYS.SETTINGS,
  className,
  onSave,
  onTestConnection,
  skillsContent,
  connectionContent,
  sttConfig,
  initialTab,
  initialSkill: _initialSkill,
}: SettingsPageProps) {
  // initialSkill is reserved for future use (pre-select a skill when initialTab="skills")
  void _initialSkill;
  const { t, language, changeLanguage } = useTranslation();
  const { theme, changeTheme, effectiveTheme } = useTheme();

  useEffect(() => {
    const container = document.querySelector("#root");
    if (container) {
      if (effectiveTheme === "dark") {
        container.classList.add("dark");
      } else {
        container.classList.remove("dark");
      }
    }
  }, [effectiveTheme]);

  const [settings, setSettings] = useState<AppSettings>({});
  const [customModels, setCustomModels] = useState<CustomModelConfig[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({
    type: "",
    message: "",
  });
  const [showToken, setShowToken] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    initialTab ?? "general",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [dataSharingEnabled, setDataSharingEnabled] = useState(false);

  // ElevenLabs STT state (independent of main settings blob)
  const [sttApiKey, setSttApiKey] = useState("");
  const [sttModelId, setSttModelId] = useState("");
  const [showSttKey, setShowSttKey] = useState(false);
  const [isSavingStt, setIsSavingStt] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const result = await storageAdapter.load(storageKey);
        if (result) {
          const loadedSettings = result as AppSettings;
          const resolvedProviderType =
            loadedSettings.providerType ??
            AI_PROVIDERS[loadedSettings.aiProvider ?? "openai"]?.providerType ??
            "openai";
          const mergedCustomModels = mergeWithDefaultProviders(
            configuredProfiles(loadedSettings),
          );

          setSettings({
            ...loadedSettings,
            customModels: mergedCustomModels,
            providerType: resolvedProviderType,
            providerEnabled: loadedSettings.providerEnabled ?? false,
          });

          setCustomModels(mergedCustomModels);
          const activeModel = mergedCustomModels.find(
            (model) =>
              model.enabled &&
              model.aiModel === loadedSettings.aiModel &&
              model.aiToken === loadedSettings.aiToken &&
              (model.aiHost ?? "") === (loadedSettings.aiHost ?? "") &&
              model.providerType === resolvedProviderType,
          );
          const initialSelection = loadedSettings.byokEnabled
            ? activeModel?.id ||
              mergedCustomModels.find((model) => model.enabled)?.id ||
              mergedCustomModels[0]?.id ||
              null
            : null;
          setSelectedModelId(initialSelection);

          const loadedDataSharing =
            loadedSettings.dataSharingEnabled !== undefined
              ? loadedSettings.dataSharingEnabled
              : false;
          setDataSharingEnabled(loadedDataSharing);
        }
      } catch (error) {
        console.error("Failed to load settings:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [storageAdapter, storageKey]);

  // Load ElevenLabs STT config when adapter is provided
  useEffect(() => {
    if (!sttConfig) return;
    sttConfig.load().then(({ apiKey, modelId }) => {
      setSttApiKey(apiKey);
      setSttModelId(modelId);
    });
  }, [sttConfig]);

  const updateSettingsFromModel = useCallback((model: CustomModelConfig) => {
    const providerKey = resolveProviderKey(model);
    setSettings((prev: AppSettings) => ({
      ...prev,
      aiHost: model.aiHost,
      aiToken: model.aiToken,
      aiModel: model.aiModel,
      aiProvider: providerKey,
      providerType: model.providerType,
      providerEnabled: (prev.byokEnabled ?? false) && model.enabled,
    }));
  }, []);

  useEffect(() => {
    setSettings((prev: AppSettings) => {
      const byok = prev.byokEnabled ?? false;
      const anyEnabled = byok && customModels.some((model) => model.enabled);
      return {
        ...prev,
        customModels,
        providerEnabled: anyEnabled,
      };
    });
  }, [customModels]);

  useEffect(() => {
    if (!selectedModelId) return;
    const selected = customModels.find((model) => model.id === selectedModelId);
    if (selected) {
      updateSettingsFromModel(selected);
    }
  }, [customModels, selectedModelId, updateSettingsFromModel]);

  const handleSelectModel = useCallback(
    (id: string) => {
      setShowToken(false);
      setSaveStatus({ type: "", message: "" });
      setSelectedModelId(id);
      const target = customModels.find((model) => model.id === id);
      if (target) {
        updateSettingsFromModel(target);
      }
    },
    [customModels, updateSettingsFromModel],
  );

  const handleModelFieldChange = useCallback(
    <K extends keyof CustomModelConfig>(
      key: K,
      value: CustomModelConfig[K],
    ) => {
      if (!selectedModelId) return;
      setSaveStatus({ type: "", message: "" });
      setCustomModels((prev) =>
        prev.map((model) => {
          if (model.id !== selectedModelId) return model;
          // A legacy SDK profile may rely on an implicit URL. Keep its key
          // on the original host when the user changes only the protocol.
          if (key === "providerType" && model.aiToken && !model.aiHost) {
            return {
              ...model,
              [key]: value,
              aiHost: AI_PROVIDERS[resolveProviderKey(model)].host,
            };
          }
          return { ...model, [key]: value };
        }),
      );
    },
    [selectedModelId],
  );

  const handleAddModel = useCallback(() => {
    const providerType = settings.providerType ?? "openai";
    const newModel = createEmptyCustomModel(providerType);
    setCustomModels((prev) => [...prev, newModel]);
    setSelectedModelId(newModel.id);
    updateSettingsFromModel(newModel);
  }, [settings.providerType, updateSettingsFromModel]);

  const handleDeleteModel = useCallback(
    (id: string) => {
      setCustomModels((prev) => {
        const remaining = prev.filter((model) => model.id !== id);
        const deletedModel = prev.find((model) => model.id === id);
        const nextSelected =
          selectedModelId === id ? (remaining[0]?.id ?? null) : selectedModelId;
        setSelectedModelId(nextSelected);
        if (nextSelected) {
          const nextModel = remaining.find(
            (model) => model.id === nextSelected,
          );
          if (nextModel) {
            updateSettingsFromModel(nextModel);
          }
        } else {
          setSettings((prevSettings: AppSettings) => ({
            ...prevSettings,
            aiHost: "",
            aiToken: "",
            aiModel: "",
            providerEnabled: false,
            defaultModel:
              prevSettings.defaultModel &&
              deletedModel &&
              prevSettings.defaultModel === deletedModel.aiModel
                ? undefined
                : prevSettings.defaultModel,
          }));
        }
        return remaining;
      });
    },
    [selectedModelId, updateSettingsFromModel],
  );

  const handleToggleByok = useCallback(
    (checked: boolean) => {
      setSettings((prev: AppSettings) => ({
        ...prev,
        byokEnabled: checked,
        ...(!checked && { aiHost: "", aiToken: "", aiModel: "" }),
        providerEnabled:
          checked && (prev.customModels ?? customModels).some((m) => m.enabled),
      }));

      if (checked) {
        const seeded = customModels.length
          ? customModels
          : mergeWithDefaultProviders([]);
        setCustomModels(seeded);
        const initialModel = seeded.find((model) => model.enabled) ?? seeded[0];
        if ((!selectedModelId || customModels.length === 0) && initialModel) {
          setSelectedModelId(initialModel.id);
          updateSettingsFromModel(initialModel);
        }
      }

      if (!checked) {
        setSelectedModelId(null);
      }
    },
    [customModels, selectedModelId, updateSettingsFromModel],
  );

  const defaultModelOptions = useMemo(() => {
    const baseOptions = DEFAULT_MODELS.map(
      (model: { name: string; value: string }) => ({
        value: model.value,
        label: model.name,
      }),
    );

    const customOptions = customModels
      .filter((model) => model.enabled && model.aiModel.trim())
      .map((model) => ({
        value: model.aiModel,
        label:
          model.name?.trim() ||
          `${model.aiModel} (custom-${model.providerType})`,
      }));

    const seen = new Set<string>();
    const options = [...customOptions, ...baseOptions].filter((option) => {
      if (seen.has(option.value)) return false;
      seen.add(option.value);
      return true;
    });

    if (settings.defaultModel && !seen.has(settings.defaultModel)) {
      options.push({
        value: settings.defaultModel,
        label: settings.defaultModel,
      });
    }

    return options;
  }, [customModels, settings.defaultModel]);

  const handleDefaultModelChange = useCallback((value: string) => {
    setSettings((prev: AppSettings) => ({
      ...prev,
      defaultModel: value === DEFAULT_MODEL_AUTO_VALUE ? undefined : value,
    }));
  }, []);

  const handleSaveSettings = useCallback(async () => {
    setIsSaving(true);
    setSaveStatus({ type: "", message: "" });

    const enabledModels = settings.byokEnabled
      ? customModels.filter((model) => model.enabled)
      : [];

    const availableDefaultModels = new Set(
      defaultModelOptions.map((option) => option.value),
    );
    const resolvedDefaultModel =
      settings.defaultModel && availableDefaultModels.has(settings.defaultModel)
        ? settings.defaultModel
        : undefined;

    if (settings.byokEnabled) {
      const hasIncomplete = enabledModels.some(
        (model) => !hasRequiredFields(model),
      );
      if (hasIncomplete) {
        setSaveStatus({
          type: "error",
          message: createErrorMessage("fillRequired", language),
        });
        setIsSaving(false);
        return;
      }
    }

    try {
      const profiles = savedProfiles(customModels);
      const {
        activeModel,
        aiHost,
        aiToken,
        aiModel,
        providerType,
        providerKey,
      } = resolveActiveModel(settings, profiles, selectedModelId);

      const settingsToSave: AppSettings = {
        ...settings,
        aiHost,
        aiToken,
        aiModel,
        aiProvider: providerKey,
        providerType,
        byokEnabled: Boolean(activeModel),
        providerEnabled: Boolean(activeModel),
        customModels: profiles,
        dataSharingEnabled,
        defaultModel: resolvedDefaultModel,
      };
      await storageAdapter.save(storageKey, settingsToSave);
      if (!activeModel) {
        setSelectedModelId(null);
        setSettings(settingsToSave);
      }
      onSave?.(settingsToSave);
      setSaveStatus({
        type: "success",
        message: t("settings.saveSuccess"),
      });
      setTimeout(() => setSaveStatus({ type: "", message: "" }), 3000);
    } catch (error) {
      console.error("Error saving settings:", error);
      setSaveStatus({
        type: "error",
        message: t("settings.saveError"),
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    settings,
    customModels,
    selectedModelId,
    dataSharingEnabled,
    storageAdapter,
    storageKey,
    onSave,
    language,
    t,
    defaultModelOptions,
  ]);

  const handleTestConnection = useCallback(async () => {
    setIsTesting(true);
    setSaveStatus({ type: "", message: "" });

    const profiles = savedProfiles(customModels);
    const selected = profiles.find((model) => model.id === selectedModelId);
    if (!settings.byokEnabled || !selected?.enabled) {
      setSaveStatus({
        type: "error",
        message: createErrorMessage("enableOneModel", language),
      });
      setIsTesting(false);
      return;
    }

    if (!hasRequiredFields(selected)) {
      setSaveStatus({
        type: "error",
        message: createErrorMessage("fillRequired", language),
      });
      setIsTesting(false);
      return;
    }

    try {
      if (!onTestConnection) {
        setSaveStatus({
          type: "error",
          message: "Test connection handler not provided",
        });
        setIsTesting(false);
        return;
      }

      const success = await onTestConnection({
        ...settings,
        aiHost: selected.aiHost,
        aiToken: selected.aiToken,
        aiModel: selected.aiModel,
        aiProvider: resolveProviderKey(selected),
        providerType: selected.providerType,
        customModels: profiles,
      });

      if (success) {
        setSaveStatus({
          type: "success",
          message: t("settings.testSuccess"),
        });
      } else {
        setSaveStatus({
          type: "error",
          message: t("settings.testFailed"),
        });
      }
      setTimeout(() => setSaveStatus({ type: "", message: "" }), 5000);
    } catch (error) {
      console.error("Connection test error:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      setSaveStatus({
        type: "error",
        message: `${t("settings.testFailed")}: ${errorMessage}`,
      });
      setTimeout(() => setSaveStatus({ type: "", message: "" }), 8000);
    } finally {
      setIsTesting(false);
    }
  }, [settings, customModels, selectedModelId, onTestConnection, t, language]);

  const handleReset = useCallback(() => {
    if (confirm(t("settings.resetConfirm"))) {
      setCustomModels([]);
      setSettings({});
      setSelectedModelId(null);
      setSaveStatus({
        type: "info",
        message:
          language === "zh"
            ? "设置已重置，请记得保存"
            : "Settings reset, remember to save",
      });
    }
  }, [t, language]);

  const handleDataSharingChange = useCallback(
    async (value: string) => {
      const newValue = value === "share";
      setDataSharingEnabled(newValue);

      try {
        // This control auto-saves separately from the BYOK form.
        const saved = (await storageAdapter.load(
          storageKey,
        )) as AppSettings | null;
        await storageAdapter.save(storageKey, {
          ...saved,
          dataSharingEnabled: newValue,
        });
      } catch (error) {
        console.error("Error saving data sharing setting:", error);
      }
    },
    [storageAdapter, storageKey],
  );

  const handleSaveStt = useCallback(async () => {
    if (!sttConfig) return;
    setIsSavingStt(true);
    try {
      await sttConfig.save({ apiKey: sttApiKey, modelId: sttModelId });
      setSaveStatus({ type: "success", message: t("settings.saveSuccess") });
      setTimeout(() => setSaveStatus({ type: "", message: "" }), 3000);
    } catch (error) {
      console.error("Error saving STT settings:", error);
      setSaveStatus({ type: "error", message: t("settings.saveError") });
    } finally {
      setIsSavingStt(false);
    }
  }, [sttConfig, sttApiKey, sttModelId, t]);

  const filteredModels = useMemo(() => {
    const term = searchTerm.toLowerCase();
    if (!term) return customModels;
    return customModels.filter((model) => {
      const name = model.name?.toLowerCase() ?? "";
      const provider = AI_PROVIDERS[resolveProviderKey(model)];
      return [name, provider.name, model.aiModel, ...provider.models].some(
        (value) => value.toLowerCase().includes(term),
      );
    });
  }, [customModels, searchTerm]);

  const selectedModel = selectedModelId
    ? customModels.find((model) => model.id === selectedModelId)
    : undefined;

  const selectedProviderKey: AIProviderKey = selectedModel
    ? resolveProviderKey(selectedModel)
    : ("openai" as AIProviderKey);

  const selectedProviderMeta: AIProviderConfig =
    AI_PROVIDERS[selectedProviderKey];
  const isAzure = selectedProviderKey === "azure";
  const canTest = selectedModel?.enabled && hasRequiredFields(selectedModel);
  const canSave =
    !settings.byokEnabled ||
    customModels.every((model) => !model.enabled || hasRequiredFields(model));

  const saveButton = (
    <Button
      onClick={handleSaveSettings}
      disabled={isSaving || !canSave}
      className="flex-1"
    >
      {isSaving ? (
        <>
          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
          {t("common.saving")}
        </>
      ) : (
        t("common.save")
      )}
    </Button>
  );

  if (isLoading) {
    return (
      <div
        className={cn(
          "min-h-screen bg-background flex items-center justify-center",
          className,
        )}
      >
        <Card className="w-80">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto" />
              <p className="text-muted-foreground">{t("common.processing")}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={cn("min-h-screen bg-background", className)}>
      <div className="max-w-6xl mx-auto py-8 px-4">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Settings className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">{t("settings.title")}</h1>
          </div>
          <p className="text-muted-foreground">
            {language === "zh"
              ? "配置你的 AIPex 扩展"
              : "Configure your AIPex extension"}
          </p>
        </div>

        {/* Status Message */}
        {saveStatus.message && (
          <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 min-w-[300px] max-w-md">
            <Alert
              variant={saveStatus.type === "error" ? "destructive" : "default"}
              className="animate-in slide-in-from-top"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {saveStatus.type === "success" && (
                    <CheckCircle className="h-4 w-4" />
                  )}
                  {saveStatus.type === "error" && (
                    <XCircle className="h-4 w-4" />
                  )}
                  {saveStatus.type === "info" && <Info className="h-4 w-4" />}
                  <AlertDescription className="font-medium">
                    {saveStatus.message}
                  </AlertDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSaveStatus({ type: "", message: "" })}
                  className="h-6 w-6 p-0"
                >
                  <XCircle className="h-4 w-4" />
                </Button>
              </div>
            </Alert>
          </div>
        )}

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(value: string) => setActiveTab(value as SettingsTab)}
          className="w-full"
        >
          <TabsList
            className={cn(
              "grid w-full mb-6",
              skillsContent && connectionContent
                ? "grid-cols-4"
                : skillsContent || connectionContent
                  ? "grid-cols-3"
                  : "grid-cols-2",
            )}
          >
            <TabsTrigger value="general" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              {t("settings.general")}
            </TabsTrigger>
            <TabsTrigger value="ai" className="flex items-center gap-2">
              <Bot className="h-4 w-4" />
              {t("settings.aiConfiguration")}
            </TabsTrigger>
            {skillsContent && (
              <TabsTrigger value="skills" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                {t("settings.skillsTab")}
              </TabsTrigger>
            )}
            {connectionContent && (
              <TabsTrigger
                value="connection"
                className="flex items-center gap-2"
              >
                <Plug className="h-4 w-4" />
                {language === "zh" ? "连接" : "Connection"}
              </TabsTrigger>
            )}
          </TabsList>

          {/* General Tab */}
          <TabsContent value="general" className="space-y-6">
            {/* Language Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  {t("settings.language")}
                </CardTitle>
                <CardDescription>
                  {language === "zh"
                    ? "选择您的首选语言"
                    : "Choose your preferred language"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3">
                  {(["en", "zh"] as const).map((lang) => (
                    <Button
                      key={lang}
                      variant={language === lang ? "default" : "outline"}
                      onClick={() => changeLanguage(lang)}
                      className="h-auto p-4 flex flex-col items-center gap-2"
                    >
                      <span className="text-lg">
                        {lang === "en" ? "🇺🇸" : "🇨🇳"}
                      </span>
                      <span className="font-medium">
                        {t(`language.${lang}`)}
                      </span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Theme Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-5 w-5" />
                  {t("settings.theme")}
                </CardTitle>
                <CardDescription>
                  {language === "zh"
                    ? "选择您喜欢的主题"
                    : "Choose your preferred theme"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {(["light", "dark", "system"] as const).map((themeOption) => (
                    <Button
                      key={themeOption}
                      variant={theme === themeOption ? "default" : "outline"}
                      onClick={() => changeTheme(themeOption)}
                      className="h-auto p-4 flex flex-col items-center gap-2"
                    >
                      <span className="text-2xl">
                        {themeOption === "light" && "☀️"}
                        {themeOption === "dark" && "🌙"}
                        {themeOption === "system" && "💻"}
                      </span>
                      <span className="text-sm font-medium">
                        {t(`theme.${themeOption}`)}
                      </span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Privacy Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="h-5 w-5" />
                  {t("settings.privacy")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="flex items-center justify-center w-5 h-5 rounded border border-foreground/20">
                          {dataSharingEnabled && (
                            <CheckCircle className="w-3 h-3 text-foreground" />
                          )}
                        </div>
                        <span className="font-medium text-sm">
                          {dataSharingEnabled
                            ? t("settings.dataSharingEnabled")
                            : t("settings.dataSharingDisabled")}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {dataSharingEnabled
                          ? t("settings.dataSharingDescription")
                          : t("settings.privacyModeDescription")}
                      </p>
                    </div>
                    <Select
                      value={dataSharingEnabled ? "share" : "privacy"}
                      onValueChange={handleDataSharingChange}
                    >
                      <SelectTrigger className="w-32 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="share">
                          {language === "zh" ? "共享数据" : "Share Data"}
                        </SelectItem>
                        <SelectItem value="privacy">
                          {language === "zh" ? "隐私模式" : "Privacy Mode"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* ElevenLabs STT Configuration (shown when adapter provided) */}
            {sttConfig && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mic className="h-5 w-5" />
                    {language === "zh"
                      ? "ElevenLabs 语音转文本"
                      : "ElevenLabs Speech-to-Text"}
                  </CardTitle>
                  <CardDescription>
                    {language === "zh"
                      ? "配置 ElevenLabs API 密钥以启用语音注释功能"
                      : "Configure ElevenLabs API key to enable voice annotation feature"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="sttApiKey">
                      {language === "zh" ? "API 密钥" : "API Key"}
                      <span className="text-destructive ml-1">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        id="sttApiKey"
                        type={showSttKey ? "text" : "password"}
                        value={sttApiKey}
                        onChange={(e) => setSttApiKey(e.target.value)}
                        placeholder="xi-..."
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowSttKey(!showSttKey)}
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      >
                        {showSttKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {language === "zh"
                        ? "在 ElevenLabs 获取 API 密钥："
                        : "Get your API key from ElevenLabs:"}{" "}
                      <a
                        href="https://elevenlabs.io/app/developers/api-keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        elevenlabs.io
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sttModelId">
                      {language === "zh"
                        ? "模型 ID（可选）"
                        : "Model ID (Optional)"}
                    </Label>
                    <Input
                      id="sttModelId"
                      type="text"
                      value={sttModelId}
                      onChange={(e) => setSttModelId(e.target.value)}
                      placeholder={
                        language === "zh"
                          ? "留空使用默认模型"
                          : "Leave blank to use default model"
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      {language === "zh"
                        ? "默认使用通用多语言模型。如需指定特定模型，请输入模型 ID。"
                        : "Default uses the general multilingual model. Specify a model ID if needed."}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={handleSaveStt}
                      disabled={isSavingStt}
                      size="sm"
                    >
                      {isSavingStt ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                          {language === "zh" ? "保存中..." : "Saving..."}
                        </>
                      ) : language === "zh" ? (
                        "保存配置"
                      ) : (
                        "Save Configuration"
                      )}
                    </Button>
                    {sttApiKey && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSttApiKey("");
                          setSaveStatus({
                            type: "info",
                            message:
                              language === "zh"
                                ? "已清空，点击保存以生效"
                                : "Cleared. Click Save to apply.",
                          });
                        }}
                      >
                        {language === "zh" ? "清空" : "Clear"}
                      </Button>
                    )}
                  </div>

                  {sttApiKey && (
                    <Alert>
                      <AlertDescription className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span className="text-sm">
                          {language === "zh"
                            ? "API 密钥已配置"
                            : "API key is configured"}
                        </span>
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            )}

            {/* About Us Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  {t("settings.aboutUs")}
                </CardTitle>
                <CardDescription>
                  {t("settings.aboutDescription")}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-4">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="default">
                      <a
                        href="https://github.com/AIPexStudio/AIPex"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Github className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("settings.starOnGithub")}</p>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="outline">
                      <a
                        href="https://discord.gg/sfZC3G5qfe"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("settings.joinDiscord")}</p>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="outline">
                      <a
                        href={buildWebsiteUrl("/contact")}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("settings.joinWechat")}</p>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="outline">
                      <a href="mailto:aipexassistant@gmail.com">
                        <Mail className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("settings.sendEmail")}</p>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="outline">
                      <a
                        href="https://x.com/weikangzhang3"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Twitter className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("settings.followTwitter")}</p>
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button asChild size="icon" variant="outline">
                      <a
                        href={buildWebsiteUrl("/feedback")}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageSquare className="h-4 w-4" />
                      </a>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{t("settings.feedback")}</p>
                  </TooltipContent>
                </Tooltip>
              </CardContent>
            </Card>
          </TabsContent>

          {/* AI Configuration Tab */}
          <TabsContent value="ai" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <h3 className="text-lg font-semibold">
                      {language === "zh" ? "默认模型" : "Default model"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {language === "zh"
                        ? "新建会话优先使用该模型；未选择时使用列表首个可用模型"
                        : "New chats start with this model; otherwise use the first available"}
                    </p>
                  </div>
                  <Select
                    value={settings.defaultModel || DEFAULT_MODEL_AUTO_VALUE}
                    onValueChange={handleDefaultModelChange}
                  >
                    <SelectTrigger className="w-full sm:w-64">
                      <SelectValue
                        placeholder={
                          language === "zh"
                            ? "使用列表首个模型"
                            : "Use first available"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DEFAULT_MODEL_AUTO_VALUE}>
                        {language === "zh"
                          ? "使用列表首个模型"
                          : "Use first available"}
                      </SelectItem>
                      {defaultModelOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* BYOK Toggle */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold mb-1">
                      {t("settings.byok")}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {t("settings.byokDescription")}
                    </p>
                  </div>
                  <div className="ml-6">
                    <Switch
                      checked={settings.byokEnabled || false}
                      onCheckedChange={handleToggleByok}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* AI Configuration - Only show when BYOK is enabled */}
            {settings.byokEnabled ? (
              <Card className="overflow-hidden">
                <div className="flex flex-col md:flex-row">
                  {/* Left Sidebar - Custom Model List */}
                  <div className="flex flex-col border-b md:w-72 md:shrink-0 md:border-b-0 md:border-r">
                    {/* Search + Add */}
                    <div className="p-3 border-b space-y-3">
                      <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="text"
                          value={searchTerm}
                          placeholder={t("settings.searchProviders")}
                          className="pl-9"
                          onChange={(e) => setSearchTerm(e.target.value)}
                        />
                      </div>
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={handleAddModel}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        {language === "zh" ? "新增模型" : "Add Model"}
                      </Button>
                    </div>

                    {/* Model List */}
                    <div className="max-h-48 overflow-y-auto md:h-0 md:max-h-none md:flex-auto">
                      {filteredModels.length === 0 ? (
                        <div className="p-8 text-center text-muted-foreground space-y-3">
                          <Search className="w-12 h-12 mx-auto text-muted-foreground" />
                          <p className="text-sm">
                            {t("settings.noProvidersFound")}
                          </p>
                          <Button size="sm" onClick={handleAddModel}>
                            {language === "zh" ? "创建模型" : "Create model"}
                          </Button>
                        </div>
                      ) : (
                        filteredModels.map((model) => {
                          const providerKey = resolveProviderKey(model);
                          const provider = AI_PROVIDERS[providerKey];
                          const isSelected = selectedModelId === model.id;
                          const displayName =
                            model.name?.trim() ||
                            model.aiModel ||
                            provider.name ||
                            t("settings.aiModel");

                          return (
                            <div
                              key={model.id}
                              className={cn(
                                "flex items-center group border-b border-border/40",
                                isSelected ? "bg-primary/5" : "",
                              )}
                            >
                              <Button
                                variant="ghost"
                                onClick={() => handleSelectModel(model.id)}
                                className={cn(
                                  "min-w-0 flex-1 justify-start h-auto p-4 border-l-2 rounded-none text-left",
                                  isSelected
                                    ? "border-primary bg-primary/5"
                                    : "border-transparent",
                                )}
                              >
                                <div className="flex min-w-0 items-center w-full gap-3">
                                  <div
                                    className={cn(
                                      "w-8 h-8 rounded-lg flex items-center justify-center text-lg",
                                      isSelected ? "bg-primary/10" : "bg-muted",
                                    )}
                                  >
                                    {provider.icon}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium truncate">
                                      {displayName}
                                    </div>
                                    <div
                                      className="text-xs text-muted-foreground truncate"
                                      title={model.aiModel}
                                    >
                                      {model.aiModel || provider.name}
                                    </div>
                                  </div>
                                  {model.enabled && (
                                    <Badge variant="default">
                                      {t("settings.current")}
                                    </Badge>
                                  )}
                                </div>
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => handleDeleteModel(model.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right Panel - Configuration Details */}
                  <div className="min-w-0 flex-1 flex flex-col">
                    {/* Header */}
                    <div className="p-6 border-b">
                      <div className="flex items-center justify-between">
                        {selectedModel ? (
                          <>
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-3xl">
                                {selectedProviderMeta.icon}
                              </div>
                              <div>
                                <h3 className="text-xl font-semibold">
                                  {selectedModel.name?.trim() ||
                                    selectedModel.aiModel ||
                                    t("settings.aiModel")}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                  {selectedProviderMeta.name}
                                </p>
                                {selectedProviderMeta.docs && (
                                  <Button
                                    variant="link"
                                    size="sm"
                                    asChild
                                    className="h-auto p-0"
                                  >
                                    <a
                                      href={selectedProviderMeta.docs}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1"
                                    >
                                      {t("settings.getApiKey")}
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  </Button>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-muted-foreground">
                                {language === "zh" ? "启用" : "Enable"}
                              </span>
                              <Switch
                                checked={selectedModel.enabled}
                                onCheckedChange={(checked) =>
                                  handleModelFieldChange("enabled", checked)
                                }
                              />
                            </div>
                          </>
                        ) : (
                          <div className="text-muted-foreground">
                            {language === "zh"
                              ? "选择或创建一个模型以开始配置"
                              : "Select or create a model to configure"}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Configuration Form */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-5">
                      {selectedModel ? (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="modelName">
                              {language === "zh" ? "展示名称" : "Display Name"}
                            </Label>
                            <Input
                              id="modelName"
                              type="text"
                              value={selectedModel.name || ""}
                              onChange={(e) =>
                                handleModelFieldChange("name", e.target.value)
                              }
                              placeholder={
                                language === "zh"
                                  ? "可选，用于下拉展示"
                                  : "Optional display name"
                              }
                            />
                          </div>

                          {/* Provider Type */}
                          <div className="space-y-2">
                            <Label>
                              {t("settings.apiFormat")}
                              <span className="text-destructive ml-1">*</span>
                            </Label>
                            <Select
                              value={selectedModel.providerType}
                              onValueChange={(value: ProviderType) =>
                                handleModelFieldChange("providerType", value)
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="openai">
                                  {selectedProviderKey === "openai"
                                    ? "OpenAI Responses"
                                    : "OpenAI Chat Completions"}
                                </SelectItem>
                                <SelectItem value="claude">
                                  Anthropic Messages
                                </SelectItem>
                                <SelectItem value="google">
                                  Google Gemini
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          {/* API Host */}
                          <div className="space-y-2">
                            <Label htmlFor="aiHost">
                              {t("settings.aiHost")}
                            </Label>
                            <Input
                              id="aiHost"
                              type="url"
                              value={selectedModel.aiHost || ""}
                              onChange={(e) =>
                                handleModelFieldChange("aiHost", e.target.value)
                              }
                              placeholder={
                                isAzure
                                  ? AZURE_HOST_EXAMPLE
                                  : selectedProviderMeta.host ||
                                    t("settings.hostPlaceholder")
                              }
                              spellCheck={false}
                            />
                            {hasProtocolMismatch(selectedModel) ? (
                              <p
                                className="text-xs text-destructive"
                                role="alert"
                              >
                                {t("settings.protocolMismatch")}
                              </p>
                            ) : isAzure ? (
                              <p className="text-xs text-muted-foreground">
                                {t("settings.azureHint")}
                              </p>
                            ) : selectedProviderKey === "custom" ? (
                              <p className="text-xs text-muted-foreground">
                                {t("settings.customHint")}
                              </p>
                            ) : selectedProviderKey === "replicate" ? (
                              <p className="text-xs text-muted-foreground">
                                {t("settings.replicateHint")}
                              </p>
                            ) : selectedProviderMeta.host &&
                              selectedModel.aiHost &&
                              selectedModel.aiHost !==
                                selectedProviderMeta.host ? (
                              <p className="text-xs text-muted-foreground break-all">
                                {t("settings.providerHost")} ·{" "}
                                {selectedProviderMeta.host}
                              </p>
                            ) : null}
                          </div>

                          {/* API Token */}
                          <div className="space-y-2">
                            <Label htmlFor="aiToken">
                              {t("settings.aiToken")}
                              <span className="text-destructive ml-1">*</span>
                            </Label>
                            <div className="relative">
                              <Input
                                id="aiToken"
                                type={showToken ? "text" : "password"}
                                value={selectedModel.aiToken || ""}
                                onChange={(e) =>
                                  handleModelFieldChange(
                                    "aiToken",
                                    e.target.value,
                                  )
                                }
                                placeholder={
                                  selectedProviderMeta.tokenPlaceholder ||
                                  t("settings.tokenPlaceholder")
                                }
                                autoComplete="off"
                                spellCheck={false}
                                className="pr-10"
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setShowToken(!showToken)}
                                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                              >
                                {showToken ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </div>

                          {/* Model Selection */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <Label htmlFor="aiModel">
                                {isAzure
                                  ? t("settings.deploymentName")
                                  : t("settings.aiModel")}
                                <span className="text-destructive ml-1">*</span>
                              </Label>
                              {selectedProviderMeta.modelDocs && (
                                <a
                                  href={selectedProviderMeta.modelDocs}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                                >
                                  {t("settings.modelDocs")}
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Input
                                id="aiModel"
                                type="text"
                                spellCheck={false}
                                autoComplete="off"
                                value={selectedModel.aiModel || ""}
                                onChange={(e) =>
                                  handleModelFieldChange(
                                    "aiModel",
                                    e.target.value,
                                  )
                                }
                                placeholder={
                                  isAzure
                                    ? t("settings.deploymentName")
                                    : t("settings.modelPlaceholder")
                                }
                              />
                              {selectedProviderMeta.models.length > 0 && (
                                <Select
                                  value={selectedModel.aiModel}
                                  onValueChange={(value) =>
                                    handleModelFieldChange("aiModel", value)
                                  }
                                >
                                  <SelectTrigger className="shrink-0">
                                    {t("settings.presets")}
                                  </SelectTrigger>
                                  <SelectContent align="end">
                                    {selectedProviderMeta.models.map(
                                      (model) => (
                                        <SelectItem key={model} value={model}>
                                          {model}
                                        </SelectItem>
                                      ),
                                    )}
                                  </SelectContent>
                                </Select>
                              )}
                            </div>
                            {selectedProviderMeta.models.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                {t("settings.modelHint")}
                              </p>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="text-center text-muted-foreground py-12">
                          {language === "zh"
                            ? "左侧选择或创建模型以配置"
                            : "Select or create a model on the left to configure"}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons - Footer */}
                    <div className="p-6 border-t bg-muted/50">
                      <div className="flex gap-3">
                        <Button
                          variant="outline"
                          onClick={handleTestConnection}
                          disabled={isTesting || !canTest}
                          className="flex-1"
                        >
                          {isTesting ? (
                            <>
                              <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent mr-2" />
                              {t("settings.testing")}
                            </>
                          ) : (
                            t("settings.testConnection")
                          )}
                        </Button>

                        {saveButton}

                        <Button
                          variant="outline"
                          onClick={handleReset}
                          disabled={isSaving}
                        >
                          {t("settings.reset")}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            ) : (
              <div className="ml-auto flex max-w-xs">{saveButton}</div>
            )}
          </TabsContent>

          {/* Skills Tab */}
          {skillsContent && (
            <TabsContent value="skills" className="space-y-6">
              {skillsContent}
            </TabsContent>
          )}

          {/* Connection Tab */}
          {connectionContent && (
            <TabsContent value="connection" className="space-y-6">
              {connectionContent}
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}

export type { SettingsPageProps, STTConfigAdapter } from "./types";
