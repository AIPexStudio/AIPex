import {
  AI_PROVIDERS,
  type AIProviderKey,
  type CustomModelConfig,
  detectProviderFromHost,
} from "@aipexstudio/aipex-core";
import type { ChatStatus } from "ai";
import { ClockIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../../i18n/context";
import { fetchModelsForSelector, onModelListChange } from "../../../lib/models";
import { cn } from "../../../lib/utils";
import type { ContextItem, InputAreaProps } from "../../../types";
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputAttachment,
  PromptInputAttachments,
  PromptInputBody,
  PromptInputContextTag,
  PromptInputContextTags,
  type PromptInputMessage,
  PromptInputModelSelect,
  PromptInputModelSelectContent,
  PromptInputModelSelectGroup,
  PromptInputModelSelectItem,
  PromptInputModelSelectLabel,
  PromptInputModelSelectSeparator,
  PromptInputModelSelectTrigger,
  PromptInputModelSelectValue,
  PromptInputSkillTag,
  PromptInputSkillTags,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "../../ai-elements/prompt-input";
import { DEFAULT_MODELS } from "../constants";
import { useComponentsContext, useConfigContext } from "../context";

export interface ExtendedInputAreaProps extends InputAreaProps {
  /** Available models for selection (used as fallback if API fetch fails) */
  models?: Array<{ name: string; value: string }>;
  /** Placeholder texts for typing animation */
  placeholderTexts?: string[];
  /** Message queue count */
  queueCount?: number;
}

/**
 * Default InputArea component
 */
export function DefaultInputArea({
  value,
  onChange,
  onSubmit,
  onStop,
  status,
  placeholder,
  disabled = false,
  models = DEFAULT_MODELS,
  placeholderTexts,
  queueCount = 0,
  className,
  ...props
}: ExtendedInputAreaProps) {
  const { t } = useTranslation();
  const { slots } = useComponentsContext();
  const { settings, updateSettings } = useConfigContext();

  const effectivePlaceholder = placeholder ?? t("input.placeholder1");

  // Fetch model list from API on mount (self-contained, no prop dependency)
  const [fetchedModels, setFetchedModels] = useState<Array<{
    name: string;
    value: string;
  }> | null>(null);
  const [isLoadingModels, setIsLoadingModels] = useState(false);

  useEffect(() => {
    if (settings.byokEnabled) {
      setIsLoadingModels(false);
      return;
    }

    let cancelled = false;
    setIsLoadingModels(true);
    fetchModelsForSelector()
      .then((serverModels) => {
        if (!cancelled && serverModels.length > 0) {
          setFetchedModels(serverModels);
        }
      })
      .catch(() => {
        // Fallback to prop-provided models (used via `models` below)
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingModels(false);
        }
      });

    // Subscribe to background model list updates (e.g. server returned newer data)
    const unsubscribe = onModelListChange((updatedModels) => {
      if (!cancelled) {
        setFetchedModels(
          updatedModels.map((m) => ({ name: m.name, value: m.id })),
        );
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [settings.byokEnabled]);

  const { serverModels, byokModelEntries, byokConfigs, selectedModel } =
    useMemo(() => {
      const current = settings.aiModel?.trim() ?? "";
      const byok = Boolean(
        settings.byokEnabled && settings.aiToken?.trim() && current,
      );
      const serverModels = [...(fetchedModels ?? models)];
      if (!byok && current && !serverModels.some((m) => m.value === current)) {
        serverModels.unshift({ name: current, value: current });
      }

      // Keep raw model IDs for unambiguous options. Only the selector needs
      // distinct values for identical IDs on different routes.
      const used = new Set(serverModels.map((m) => m.value));
      const byokConfigs = new Map<string, CustomModelConfig>();
      const byokModelEntries: Array<{ name: string; value: string }> = [];
      let selectedModel = byok ? "" : current;
      for (const model of settings.customModels ?? []) {
        const modelId = model.aiModel?.trim();
        if (!model.enabled || !modelId || !model.aiToken?.trim()) continue;
        let value = modelId;
        if (used.has(value)) value = `byok:${model.id}`;
        while (used.has(value)) value = `byok:${value}`;
        used.add(value);
        byokConfigs.set(value, model);
        byokModelEntries.push({
          name: `${model.name?.trim() || model.aiModel} (BYOK)`,
          value,
        });
        if (
          byok &&
          current === modelId &&
          settings.aiToken === model.aiToken &&
          (settings.aiHost ?? "") === (model.aiHost ?? "") &&
          (!settings.providerType ||
            settings.providerType === model.providerType)
        ) {
          selectedModel = value;
        }
      }

      // A legacy BYOK configuration may only have top-level settings.
      if (byok && !selectedModel) {
        selectedModel = current;
        while (used.has(selectedModel)) selectedModel = `byok:${selectedModel}`;
        byokModelEntries.unshift({
          name: `${current} (BYOK)`,
          value: selectedModel,
        });
      }

      return { serverModels, byokModelEntries, byokConfigs, selectedModel };
    }, [fetchedModels, models, settings]);

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      const selectedSkills = message.skills?.map((skill) => skill.name);
      const text = selectedSkills?.length
        ? `Use the selected skills ${JSON.stringify(selectedSkills)}.\n${message.text ?? ""}`
        : message.text || "";
      const hasText = Boolean(text);
      const hasAttachments = Boolean(message.files?.length);
      const hasContexts = Boolean(message.contexts?.length);

      if (!(hasText || hasAttachments || hasContexts)) {
        return;
      }

      // Convert files to File objects if needed
      const files = message.files?.map((f) => {
        // Files from PromptInput are already processed
        return f as unknown as File;
      });

      onSubmit(text, files, message.contexts as ContextItem[] | undefined);
    },
    [onSubmit],
  );

  const handleModelChange = useCallback(
    (newModel: string) => {
      const trimmed = newModel?.trim();
      if (!trimmed) return;

      // Skip if unchanged
      if (trimmed === selectedModel) return;

      const customConfig = byokConfigs.get(trimmed);

      if (customConfig) {
        let nextAiProvider: AIProviderKey;
        if (customConfig.providerType === "google") {
          nextAiProvider = "google";
        } else if (customConfig.providerType === "claude") {
          nextAiProvider = "anthropic";
        } else if (customConfig.id?.startsWith("builtin-")) {
          const candidate = customConfig.id.slice(
            "builtin-".length,
          ) as AIProviderKey;
          nextAiProvider = candidate in AI_PROVIDERS ? candidate : "openai";
        } else if (customConfig.aiHost) {
          nextAiProvider = detectProviderFromHost(customConfig.aiHost);
        } else {
          nextAiProvider = "openai";
        }

        // BYOK model selected → switch to BYOK mode with full provider config
        void updateSettings({
          aiModel: customConfig.aiModel.trim(),
          aiToken: customConfig.aiToken,
          aiHost: customConfig.aiHost ?? "",
          aiProvider: nextAiProvider,
          providerType: customConfig.providerType,
          byokEnabled: true,
          providerEnabled: true,
        });
        return;
      }

      // Keep legacy credentials if no saved profile exists to switch back to.
      void updateSettings({
        ...(byokConfigs.has(selectedModel) && {
          aiHost: "",
          aiToken: "",
          aiProvider: "openai",
          providerType: "openai",
        }),
        aiModel: trimmed,
        byokEnabled: false,
        providerEnabled: false,
      });
    },
    [selectedModel, byokConfigs, updateSettings],
  );

  // Map status to ChatStatus type
  const submitStatus: ChatStatus | undefined =
    status === "idle" ? undefined : (status as ChatStatus);

  return (
    <div className={cn("border-t p-4", className)} {...props}>
      <PromptInput onSubmit={handleSubmit} className="mt-4" globalDrop multiple>
        <PromptInputBody>
          {/* Context Tags */}
          <PromptInputContextTags>
            {(context) => <PromptInputContextTag data={context} />}
          </PromptInputContextTags>

          {/* Skill Tags */}
          <PromptInputSkillTags>
            {(skill) => <PromptInputSkillTag data={skill} />}
          </PromptInputSkillTags>

          {/* Platform-specific extras (e.g., context/skill data loaders) */}
          {slots.promptExtras?.()}

          {/* Attachments */}
          <PromptInputAttachments>
            {(attachment) => <PromptInputAttachment data={attachment} />}
          </PromptInputAttachments>

          {/* Textarea */}
          <PromptInputTextarea
            placeholder={effectivePlaceholder}
            enableTypingAnimation={Boolean(placeholderTexts?.length)}
            placeholderTexts={placeholderTexts}
            onChange={(e) => onChange(e.target.value)}
            value={value}
            disabled={disabled}
          />

          {/* Queue indicator */}
          {queueCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground bg-muted/50 rounded-md mt-2">
              <ClockIcon className="size-4" />
              <span>
                {queueCount} message{queueCount > 1 ? "s" : ""} queued
              </span>
            </div>
          )}
        </PromptInputBody>

        <PromptInputToolbar>
          <PromptInputTools>
            {/* Action Menu */}
            <PromptInputActionMenu>
              <PromptInputActionMenuTrigger />
              <PromptInputActionMenuContent>
                <PromptInputActionAddAttachments />
              </PromptInputActionMenuContent>
            </PromptInputActionMenu>

            {/* Model Selector */}
            {slots.modelSelector ? (
              slots.modelSelector({
                value: selectedModel,
                onChange: handleModelChange,
                models: [...byokModelEntries, ...serverModels],
              })
            ) : (
              <PromptInputModelSelect
                onValueChange={handleModelChange}
                value={selectedModel}
                disabled={isLoadingModels}
              >
                <PromptInputModelSelectTrigger>
                  <PromptInputModelSelectValue placeholder="AIPex" />
                </PromptInputModelSelectTrigger>
                <PromptInputModelSelectContent>
                  {isLoadingModels ? (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">
                      Loading...
                    </div>
                  ) : (
                    <>
                      {/* AIPex Models — server-side proxy */}
                      {serverModels.length > 0 && (
                        <PromptInputModelSelectGroup>
                          <PromptInputModelSelectLabel>
                            AIPex Models
                          </PromptInputModelSelectLabel>
                          {serverModels.map((model) => (
                            <PromptInputModelSelectItem
                              key={model.value}
                              value={model.value}
                            >
                              {model.name}
                            </PromptInputModelSelectItem>
                          ))}
                        </PromptInputModelSelectGroup>
                      )}

                      {/* BYOK Models — user's own API key */}
                      {byokModelEntries.length > 0 && (
                        <>
                          {serverModels.length > 0 && (
                            <PromptInputModelSelectSeparator />
                          )}
                          <PromptInputModelSelectGroup>
                            <PromptInputModelSelectLabel>
                              BYOK Models
                            </PromptInputModelSelectLabel>
                            {byokModelEntries.map((model) => (
                              <PromptInputModelSelectItem
                                key={model.value}
                                value={model.value}
                              >
                                {model.name}
                              </PromptInputModelSelectItem>
                            ))}
                          </PromptInputModelSelectGroup>
                        </>
                      )}

                      {serverModels.length === 0 &&
                        byokModelEntries.length === 0 && (
                          <div className="px-2 py-1.5 text-sm text-muted-foreground">
                            No models available
                          </div>
                        )}
                    </>
                  )}
                </PromptInputModelSelectContent>
              </PromptInputModelSelect>
            )}
          </PromptInputTools>

          {/* Submit/Stop Button */}
          {slots.inputToolbar ? (
            slots.inputToolbar({
              status,
              onStop,
              onSubmit: () => {
                /* handled by form */
              },
            })
          ) : (
            <PromptInputSubmit
              disabled={!value && !submitStatus}
              status={submitStatus}
              onClick={status === "streaming" ? onStop : undefined}
            />
          )}
        </PromptInputToolbar>
      </PromptInput>
    </div>
  );
}

/**
 * InputArea - Renders either custom or default input area
 */
export function InputArea(props: ExtendedInputAreaProps) {
  const { components } = useComponentsContext();

  const CustomComponent = components.InputArea;
  if (CustomComponent) {
    return <CustomComponent {...props} />;
  }

  return <DefaultInputArea {...props} />;
}
