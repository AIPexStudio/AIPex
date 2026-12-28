/**
 * Browser-specific agent configuration helpers
 * Provides default configuration for browser extension use cases
 */

import type { AppSettings } from "@aipexstudio/aipex-core";
import { aisdk, SessionStorage } from "@aipexstudio/aipex-core";
import { SYSTEM_PROMPT } from "@aipexstudio/aipex-react/components/chatbot/constants";
import {
  BookmarksProvider,
  CurrentPageProvider,
  IndexedDBStorage,
  interactionGuide,
  ScreenshotProvider,
  TabsProvider,
} from "@aipexstudio/browser-runtime";
import { useCallback, useMemo } from "react";
import {
  createAIProvider,
  createProxyProvider,
  isByokConfigured,
  PROXY_DEFAULT_MODEL,
} from "./ai-provider";
import { resolveBrowserTools } from "./browser-tool-profile";

/**
 * Create browser-specific storage instance
 */
export function useBrowserStorage() {
  return useMemo(
    () =>
      new SessionStorage(
        new IndexedDBStorage({
          dbName: "aipex-sessions",
          storeName: "sessions",
        }),
      ),
    [],
  );
}

/**
 * Create browser-specific model factory.
 *
 * When BYOK is configured, uses the user's provider + model.
 * Otherwise, uses the claudechrome.com proxy with a default model.
 */
export function useBrowserModelFactory() {
  return useCallback((settings: AppSettings) => {
    if (isByokConfigured(settings)) {
      // BYOK path – user provides their own key and model
      const provider = createAIProvider(settings);
      const modelId = settings.aiModel;
      if (!modelId) {
        throw new Error("AI model is not configured");
      }
      return aisdk(provider(modelId));
    }

    // Proxy path – use claudechrome.com API with cookie auth
    const provider = createProxyProvider();
    const modelId = settings.aiModel || PROXY_DEFAULT_MODEL;
    return aisdk(provider(modelId));
  }, []);
}

/**
 * Get browser-specific context providers
 */
export function useBrowserContextProviders() {
  // The extension offers page, tab, bookmark and screenshot context only.
  // The standalone runtime also exports a history provider requiring extra access.
  return useMemo(
    () => [
      new CurrentPageProvider(),
      new TabsProvider(),
      new BookmarksProvider(),
      new ScreenshotProvider(),
    ],
    [],
  );
}

/**
 * Browser-specific agent configuration
 */
export const BROWSER_AGENT_CONFIG = {
  instructions: [SYSTEM_PROMPT, interactionGuide].join("\n"),
  agentOptions: { resolveTools: resolveBrowserTools },
  name: "AIPex Browser Assistant",
  maxTurns: 2000,
} as const;
