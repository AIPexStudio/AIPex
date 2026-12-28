import { tool } from "@aipexstudio/aipex-core";
import { z } from "zod";
import { getAutomationMode } from "../runtime/automation-mode";
import { getActiveTab } from "./tab-utils";

/**
 * Get all open tabs across all windows
 */
export const getAllTabsTool = tool({
  name: "get_all_tabs",
  description:
    "Get all open tabs across all windows with their IDs, titles, and URLs",
  parameters: z.object({}),
  execute: async () => {
    const tabs = await chrome.tabs.query({});

    return {
      tabs: tabs.map((tab) => ({
        id: tab.id,
        url: tab.url,
        title: tab.title,
        active: tab.active,
        windowId: tab.windowId,
        index: tab.index,
      })),
      count: tabs.length,
    };
  },
});

/**
 * Get information about the currently active tab
 */
export const getCurrentTabTool = tool({
  name: "get_current_tab",
  description: "Get information about the currently active tab",
  parameters: z.object({}),
  execute: async () => {
    const tab = await getActiveTab();
    return {
      id: tab.id,
      url: tab.url,
      title: tab.title,
      windowId: tab.windowId,
      index: tab.index,
    };
  },
});

/**
 * Switch to a specific tab
 */
export const switchToTabTool = tool({
  name: "switch_to_tab",
  description:
    "Switch by tabId or a unique URL substring in the current window",
  parameters: z.object({
    tabId: z.number().nullable().optional().describe("Tab ID to switch to"),
    urlPattern: z
      .string()
      .nullable()
      .optional()
      .describe("URL pattern to match (e.g., 'github.com')"),
  }),
  execute: async ({ tabId, urlPattern }) => {
    const pattern = urlPattern?.trim();
    if ((tabId != null) === Boolean(pattern)) {
      return {
        success: false,
        error: "Provide exactly one tabId or urlPattern.",
      };
    }
    if ((await getAutomationMode()) === "background") {
      return {
        success: false,
        error:
          "Tab switching is unavailable in background mode. Pass tabId directly.",
      };
    }
    let tab: chrome.tabs.Tab | undefined;
    if (tabId != null) {
      tab = await chrome.tabs.get(tabId);
    } else if (pattern) {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      const matches = tabs.filter((item) => item.url?.includes(pattern));
      if (matches.length > 1) {
        return {
          success: false,
          error: "Ambiguous URL pattern. Use a tabId from get_tabs.",
        };
      }
      tab = matches[0];
    }
    if (tab?.id == null) return { success: false, error: "Tab not found" };
    await chrome.tabs.update(tab.id, { active: true });
    return {
      success: true,
      tab: { id: tab.id, url: tab.url, title: tab.title },
    };
  },
});

/**
 * Close a tab
 */
export const closeTabTool = tool({
  name: "close_tab",
  description: "Close a specific tab or the current tab",
  parameters: z.object({
    tabId: z
      .number()
      .nullable()
      .optional()
      .describe("Tab ID to close (defaults to current tab)"),
  }),
  execute: async ({ tabId }) => {
    if (tabId != null) {
      await chrome.tabs.remove(tabId);
      return { success: true, tabId };
    }

    const tab = await getActiveTab();
    await chrome.tabs.remove(tab.id!);
    return { success: true, tabId: tab.id };
  },
});

/**
 * Create a new tab
 */
export const createNewTabTool = tool({
  name: "create_new_tab",
  description: "Create a new tab with the specified URL",
  parameters: z.object({
    url: z.string().url().describe("The URL to open in the new tab"),
  }),
  execute: async ({ url }) => {
    // Prepend protocol if missing (align with aipex behavior)
    let finalUrl = url?.trim();
    if (!finalUrl) {
      throw new Error("URL is required");
    }
    if (
      !/^https?:\/\//i.test(finalUrl) &&
      !/^chrome:|^chrome-extension:/i.test(finalUrl)
    ) {
      finalUrl = `https://${finalUrl}`;
    }

    const mode = await getAutomationMode();
    console.log("🔧 [createNewTab] Automation mode:", mode);

    // Background mode: create tab without switching to it
    // Focus mode: create tab and switch to it
    const active = mode === "focus";

    const tab = await chrome.tabs.create({ url: finalUrl, active });
    if (!tab.id) {
      throw new Error("Failed to create tab");
    }

    console.log(
      `✅ [createNewTab] Tab created in ${mode} mode (active=${active})`,
    );

    return {
      success: true,
      tabId: tab.id,
      url: tab.url,
      title: tab.title,
    };
  },
});

/**
 * Get detailed information about a specific tab
 */
export const getTabInfoTool = tool({
  name: "get_tab_info",
  description: "Get detailed information about a specific tab",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab"),
  }),
  execute: async ({ tabId }) => {
    try {
      const tab = await chrome.tabs.get(tabId);
      if (!tab || typeof tab.id !== "number") {
        return null;
      }

      return {
        id: tab.id,
        index: tab.index || 0,
        windowId: tab.windowId || 0,
        title: tab.title,
        url: tab.url,
      };
    } catch {
      return null;
    }
  },
});

/**
 * Duplicate a tab
 */
export const duplicateTabTool = tool({
  name: "duplicate_tab",
  description: "Duplicate an existing tab",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to duplicate"),
  }),
  execute: async ({ tabId }) => {
    const newTab = await chrome.tabs.duplicate(tabId);
    if (!newTab || !newTab.id) {
      return { success: false, error: "Failed to duplicate tab" };
    }
    return {
      success: true,
      newTabId: newTab.id,
    };
  },
});

/**
 * Use AI to automatically group tabs by topic/purpose
 */
export const organizeTabsTool = tool({
  name: "organize_tabs",
  description: "Use AI to automatically group tabs by topic/purpose",
  parameters: z.object({}),
  execute: async () => {
    // This is a placeholder - the actual AI grouping logic would be complex
    // For now, return a message indicating this feature needs implementation
    return {
      success: false,
      message:
        "AI-powered tab organization requires additional implementation with LLM integration",
    };
  },
});

/**
 * Remove all tab groups in the current window
 */
export const ungroupTabsTool = tool({
  name: "ungroup_tabs",
  description: "Remove all tab groups in the current window",
  parameters: z.object({}),
  execute: async () => {
    try {
      const tabs = await chrome.tabs.query({ currentWindow: true });
      let ungroupedCount = 0;

      for (const tab of tabs) {
        // tabs.Tab.groupId is -1 for an ungrouped tab. No tabGroups API
        // access is needed to remove a tab from its group.
        if (
          tab.id != null &&
          typeof tab.groupId === "number" &&
          tab.groupId >= 0
        ) {
          await chrome.tabs.ungroup(tab.id);
          ungroupedCount++;
        }
      }

      return {
        success: true,
        ungroupedCount,
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || "Failed to ungroup tabs",
      };
    }
  },
});

async function waitForTabComplete(
  tabId: number,
  timeoutMs = 8000,
): Promise<void> {
  try {
    const current = await chrome.tabs.get(tabId);
    if (current.status === "complete") return;
  } catch {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      resolve();
    }, timeoutMs);
    const onUpdated = (id: number, info: { status?: string }) => {
      if (id === tabId && info.status === "complete") {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(onUpdated);
  });
}

/**
 * Navigate an existing tab to a new URL
 */
export const navigateTabTool = tool({
  name: "navigate_tab",
  description: "Navigate an existing tab to a specified URL",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to navigate"),
    url: z.string().url().describe("The target URL to navigate to"),
  }),
  execute: async ({ tabId, url }) => {
    let finalUrl = url.trim();
    if (
      !/^https?:\/\//i.test(finalUrl) &&
      !/^chrome:|^chrome-extension:/i.test(finalUrl)
    ) {
      finalUrl = `https://${finalUrl}`;
    }
    await chrome.tabs.update(tabId, { url: finalUrl });
    await waitForTabComplete(tabId);
    const updated = await chrome.tabs.get(tabId);
    return {
      success: true,
      tabId: updated.id,
      url: updated.url,
      title: updated.title,
    };
  },
});

/**
 * Navigate back in tab history
 */
export const goBackTool = tool({
  name: "go_back",
  description: "Navigate back one entry in the specified tab's history",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab"),
  }),
  execute: async ({ tabId }) => {
    await chrome.tabs.goBack(tabId);
    await waitForTabComplete(tabId, 4000);
    const updated = await chrome.tabs.get(tabId);
    return {
      success: true,
      tabId: updated.id,
      url: updated.url,
      title: updated.title,
    };
  },
});

/**
 * Reload a tab
 */
export const reloadTabTool = tool({
  name: "reload_tab",
  description: "Reload the specified tab",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to reload"),
    bypassCache: z
      .boolean()
      .optional()
      .default(false)
      .describe("If true, bypass cache when reloading"),
  }),
  execute: async ({ tabId, bypassCache = false }) => {
    await chrome.tabs.reload(tabId, { bypassCache });
    await waitForTabComplete(tabId, 6000);
    const updated = await chrome.tabs.get(tabId);
    return {
      success: true,
      tabId: updated.id,
      url: updated.url,
      title: updated.title,
    };
  },
});
