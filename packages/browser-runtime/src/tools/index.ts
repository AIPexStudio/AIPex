import type { FunctionTool } from "@aipexstudio/aipex-core";
import type { z } from "zod";
import { computerTool } from "./computer";
import {
  clickTool,
  dragAndDropTool,
  fillElementByUidTool,
  fillFormTool,
  getEditorValueTool,
  hoverElementByUidTool,
  pressKeyTool,
  selectOptionTool,
} from "./element";
import { extractPageDataTool } from "./extract-page-data";
import { interventionTools } from "./interventions/index.js";
import {
  evaluateScriptTool,
  getPageMetadataTool,
  highlightElementTool,
  highlightTextInlineTool,
  scrollToElementTool,
  waitForTool,
} from "./page";
import {
  captureScreenshotTool,
  captureScreenshotWithHighlightTool,
  captureTabScreenshotTool,
} from "./screenshot";
// Clipboard image tools – available but not registered in the default bundle.
// Enable explicitly if the product decides to ship clipboard access.
// import {
//   captureScreenshotToClipboardTool,
//   readClipboardImageTool,
//   getClipboardImageInfoTool,
// } from "./screenshot";
import { skillTools } from "./skill";
import { searchElementsTool } from "./snapshot";
import {
  closeTabTool,
  createNewTabTool,
  getAllTabsTool,
  getCurrentTabTool,
  getTabInfoTool,
  goBackTool,
  navigateTabTool,
  reloadTabTool,
  switchToTabTool,
  ungroupTabsTool,
} from "./tab";
import { defaultTools, groupBrowserTools, leanTools } from "./tool-groups.js";
import { downloadChatImagesTool, downloadImageTool } from "./tools/downloads";
import { uploadFileToInputTool } from "./tools/upload-file";

/**
 * Browser tools before grouping. Individual implementations remain callable
 * by older WebSocket clients.
 *
 * Disabled tools (per aipex):
 * - duplicate_tab (not in aipex)
 * - wait (replaced by computer tool's wait action)
 * - capture_screenshot_to_clipboard (not enabled in aipex default bundle)
 * - read_clipboard_image (P1 clipboard tool – not enabled by default; requires security review)
 * - get_clipboard_image_info (P1 clipboard tool – not enabled by default; requires security review)
 * - download_text_as_markdown (not enabled in aipex)
 * - download_current_chat_images (architecture issue, not enabled in aipex)
 * - organize_tabs (stub implementation, temporarily disabled until AI grouping is complete)
 */
type BrowserFunctionTool = FunctionTool<
  unknown,
  z.ZodObject<any, any>,
  unknown
>;

const browserFunctionTools: BrowserFunctionTool[] = [
  // Browser/Tab Management
  // Note: organize_tabs temporarily disabled (stub/not shipped)
  getAllTabsTool,
  getCurrentTabTool,
  switchToTabTool,
  createNewTabTool,
  navigateTabTool,
  goBackTool,
  reloadTabTool,
  getTabInfoTool,
  closeTabTool,
  ungroupTabsTool,

  // UI Operations - computer tool replaces visual XY tools
  searchElementsTool,
  clickTool,
  fillElementByUidTool,
  selectOptionTool,
  dragAndDropTool,
  getEditorValueTool,
  fillFormTool,
  hoverElementByUidTool,
  pressKeyTool,
  uploadFileToInputTool,
  computerTool,

  // Page Content (7 tools)
  extractPageDataTool,
  getPageMetadataTool,
  evaluateScriptTool,
  waitForTool,
  scrollToElementTool,
  highlightElementTool,
  highlightTextInlineTool,

  // Screenshot (3 tools)
  captureScreenshotTool,
  captureScreenshotWithHighlightTool,
  captureTabScreenshotTool,

  // Download (2 tools)
  downloadImageTool,
  downloadChatImagesTool,

  // Intervention (4 tools)
  ...interventionTools,

  // Skills (6 tools)
  ...skillTools,
] as const;

const implementations = browserFunctionTools as unknown as FunctionTool[];
export const allBrowserTools = groupBrowserTools(implementations);
export const compactBrowserTools = defaultTools(allBrowserTools);
export const leanBrowserTools = leanTools(compactBrowserTools, implementations);

/** Resolve current and legacy names without advertising duplicate tools. */
export function findBrowserTool(name: string): FunctionTool | undefined {
  return (
    leanBrowserTools.find((tool) => tool.name === name) ??
    allBrowserTools.find((tool) => tool.name === name) ??
    implementations.find((tool) => tool.name === name)
  );
}

export type { BrowserFunctionTool };

// Note: takeSnapshotTool is not included in allBrowserTools as it's called internally
// Skills tools are enabled to match aipex tool set

// Export intervention tools separately for optional registration
export { interventionTools } from "./interventions/index.js";

interface ToolRegistryLike {
  register(tool: (typeof allBrowserTools)[number]): unknown;
}

/**
 * Register all default browser tools with a registry-like object
 */
export function registerDefaultBrowserTools<T extends ToolRegistryLike>(
  registry: T,
): T {
  for (const tool of allBrowserTools) {
    registry.register(tool);
  }
  return registry;
}

export {
  executeScriptInActiveTab,
  executeScriptInTab,
  getActiveTab,
} from "./tab-utils";
