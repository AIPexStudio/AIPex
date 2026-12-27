import { tool } from "@aipexstudio/aipex-core";
import { z } from "zod";
import * as snapshotProvider from "../automation/snapshot-provider";
import { getActiveTab } from "./tab-utils";

export const takeSnapshotTool = tool({
  name: "take_snapshot",
  description:
    "Take an accessibility snapshot of the current page. Returns a tree of interactive elements with UIDs for interaction.",
  parameters: z.object({}),
  execute: async () => {
    const tab = await getActiveTab();

    if (!tab.id) {
      throw new Error("No active tab found");
    }

    const snapshot = await snapshotProvider.createSnapshot(tab.id);
    if (!snapshot) {
      throw new Error("Failed to create snapshot");
    }
    const snapshotText = snapshotProvider.formatSnapshot(snapshot);

    return {
      success: true,
      tabId: tab.id,
      title: tab.title || "",
      url: tab.url || "",
      snapshot: snapshotText,
    };
  },
});

const SEARCH_PAGE_CHARS = 12_000;

function searchPage(text: string, offset: number) {
  if (offset >= text.length) {
    return {
      success: false,
      message: "Offset outside results. Restart with offset 0.",
      data: "",
    };
  }
  const limit = offset + SEARCH_PAGE_CHARS;
  if (limit >= text.length) return { success: true, data: text.slice(offset) };

  // Keep complete UID lines where possible. Long lines still need bounded pages.
  const newline = text.lastIndexOf("\n", limit - 1);
  let end = newline >= offset ? newline + 1 : limit;
  if (/[\uD800-\uDBFF]/.test(text[end - 1]!)) end--;
  return {
    success: true,
    data: text.slice(offset, end),
    nextOffset: end,
    totalChars: text.length,
  };
}

export const searchElementsTool = tool({
  name: "search_elements",
  description:
    "Find controls and visible text with UIDs for click or fill. Use '*' on compact widgets, '{button,link,input,textbox,StaticText}*' for a broad scan, or '*submit*' for text. For long results narrow the query or repeat with nextOffset.",
  parameters: z.object({
    tabId: z.number(),
    query: z.string().describe("Case-insensitive text or glob"),
    contextLevels: z
      .number()
      .int()
      .nonnegative()
      .default(1)
      .describe("Nearby lines"),
    offset: z
      .number()
      .int()
      .nonnegative()
      .default(0)
      .describe("Continue from nextOffset"),
  }),
  execute: async ({ tabId, query, contextLevels, offset }) => {
    try {
      // Verify tab exists
      const tab = await chrome.tabs.get(tabId);
      if (!tab) {
        return {
          success: false,
          message: "No accessible tab found",
          data: "",
        };
      }

      const result = await snapshotProvider.searchAndFormat(
        tabId,
        query,
        contextLevels,
      );

      if (!result) {
        return {
          success: false,
          message: "Failed to search snapshot text",
          data: "",
        };
      }

      return searchPage(result, offset);
    } catch (error) {
      return {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : "Unknown error"}`,
        data: "",
      };
    }
  },
});
