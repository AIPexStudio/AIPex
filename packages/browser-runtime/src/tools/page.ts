import { tool } from "@aipexstudio/aipex-core";
import { z } from "zod";
import { CdpCommander } from "../automation/cdp-commander";
import { debuggerManager } from "../automation/debugger-manager";
import * as snapshotProvider from "../automation/snapshot-provider";
import { getActiveTab } from "./tab-utils";

/**
 * Get page metadata including title, description, keywords, etc.
 */
export const getPageMetadataTool = tool({
  name: "get_page_metadata",
  description: "Get page metadata including title, description, keywords, etc.",
  parameters: z.object({}),
  execute: async () => {
    const tab = await getActiveTab();
    if (!tab.id) {
      return null;
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const getMetaContent = (name: string, property?: string) => {
          const selector = property
            ? `meta[property="${property}"]`
            : `meta[name="${name}"]`;
          const element = document.querySelector(selector) as HTMLMetaElement;
          return element?.content || undefined;
        };

        return {
          title: document.title || "",
          url: location.href,
          description:
            getMetaContent("description") ||
            getMetaContent("og:description", "og:description"),
          keywords: getMetaContent("keywords"),
          author:
            getMetaContent("author") ||
            getMetaContent("og:author", "og:author"),
          ogImage: getMetaContent("og:image", "og:image"),
          favicon:
            (document.querySelector('link[rel="icon"]') as HTMLLinkElement)
              ?.href ||
            (
              document.querySelector(
                'link[rel="shortcut icon"]',
              ) as HTMLLinkElement
            )?.href,
        };
      },
    });

    return results[0]?.result || null;
  },
});

/**
 * Scroll to a DOM element and center it in the viewport
 */
export const scrollToElementTool = tool({
  name: "scroll_to_element",
  description: "Scroll to a DOM element and center it in the viewport",
  parameters: z.object({
    selector: z.string().describe("CSS selector of the element to scroll to"),
  }),
  execute: async ({ selector }) => {
    const tab = await getActiveTab();
    if (!tab.id) {
      return null;
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [selector],
      func: (selector: string) => {
        try {
          const element = document.querySelector(selector) as HTMLElement;
          if (!element) {
            return {
              success: false,
              message: `Element with selector "${selector}" not found`,
              title: document.title || "",
              url: location.href,
            };
          }
          element.scrollIntoView({ behavior: "smooth", block: "center" });
          return {
            success: true,
            message: `Successfully scrolled to and centered element "${selector}"`,
            title: document.title || "",
            url: location.href,
          };
        } catch (error) {
          return {
            success: false,
            message: `Error scrolling to element: ${error}`,
            title: document.title || "",
            url: location.href,
          };
        }
      },
    });

    return results[0]?.result || null;
  },
});

/**
 * Permanently highlight DOM elements with drop shadow effect
 */
export const highlightElementTool = tool({
  name: "highlight_element",
  description: "Permanently highlight DOM elements with drop shadow effect",
  parameters: z.object({
    selector: z.string().describe("CSS selector of the element to highlight"),
    color: z
      .string()
      .nullable()
      .optional()
      .describe("Shadow color (e.g., '#00d4ff')"),
    duration: z
      .number()
      .nullable()
      .optional()
      .describe("Duration in milliseconds (0 = permanent)"),
    intensity: z
      .enum(["subtle", "normal", "strong"])
      .nullable()
      .optional()
      .describe("Highlight intensity"),
    persist: z
      .boolean()
      .nullable()
      .optional()
      .describe("Whether to keep the highlight permanently"),
  }),
  execute: async ({ selector, color, duration, intensity, persist }) => {
    const tab = await getActiveTab();
    if (!tab.id) {
      return null;
    }

    const options = {
      color: color ?? undefined,
      duration: duration ?? undefined,
      intensity: intensity ?? undefined,
      persist: persist ?? undefined,
    };

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [selector, options],
      func: (
        selector: string,
        options: {
          color?: string;
          duration?: number;
          intensity?: "subtle" | "normal" | "strong";
          persist?: boolean;
        },
      ) => {
        try {
          const element = document.querySelector(selector) as HTMLElement;
          if (!element) {
            return {
              success: false,
              message: `Element with selector "${selector}" not found`,
              title: document.title || "",
              url: location.href,
            };
          }

          const highlightDuration = options.duration || 0;
          const intensity = options.intensity || "normal";
          const persistHighlight = options.persist !== false;

          // Intensity presets
          const intensityMap = {
            subtle: { blur: 8, spread: 2, opacity: 0.3 },
            normal: { blur: 15, spread: 4, opacity: 0.5 },
            strong: { blur: 25, spread: 8, opacity: 0.7 },
          };

          const { blur, spread, opacity } = intensityMap[intensity];
          const shadowColor = options.color || "#00d4ff";

          // Apply shadow
          element.style.boxShadow = `0 0 ${blur}px ${spread}px ${shadowColor}${Math.round(
            opacity * 255,
          )
            .toString(16)
            .padStart(2, "0")}`;
          element.style.transition = "box-shadow 0.3s ease";

          // Remove after duration if not persistent
          if (!persistHighlight && highlightDuration > 0) {
            setTimeout(() => {
              element.style.boxShadow = "";
            }, highlightDuration);
          }

          return {
            success: true,
            message: `Successfully highlighted element "${selector}"`,
            title: document.title || "",
            url: location.href,
          };
        } catch (error) {
          return {
            success: false,
            message: `Error highlighting element: ${error}`,
            title: document.title || "",
            url: location.href,
          };
        }
      },
    });

    return results[0]?.result || null;
  },
});

/**
 * Highlight specific words or phrases within text content using inline styling
 */
export const highlightTextInlineTool = tool({
  name: "highlight_text_inline",
  description:
    "Highlight specific words or phrases within text content using inline styling",
  parameters: z.object({
    selector: z
      .string()
      .describe("CSS selector of the element(s) containing the text to search"),
    searchText: z.string().describe("The text or phrase to highlight"),
    caseSensitive: z
      .boolean()
      .nullable()
      .optional()
      .describe("Case sensitive search"),
    wholeWords: z
      .boolean()
      .nullable()
      .optional()
      .describe("Match whole words only"),
    highlightColor: z.string().nullable().optional().describe("Text color"),
    backgroundColor: z
      .string()
      .nullable()
      .optional()
      .describe("Background color"),
    fontWeight: z.string().nullable().optional().describe("Font weight"),
    persist: z
      .boolean()
      .nullable()
      .optional()
      .describe("Whether to keep the highlight permanently"),
  }),
  execute: async ({
    selector,
    searchText,
    caseSensitive,
    wholeWords,
    highlightColor,
    backgroundColor,
    fontWeight,
    persist,
  }) => {
    const tab = await getActiveTab();
    if (!tab.id) {
      return null;
    }

    const options = {
      caseSensitive: caseSensitive ?? false,
      wholeWords: wholeWords ?? false,
      highlightColor: highlightColor ?? "#DC143C",
      backgroundColor: backgroundColor ?? "transparent",
      fontWeight: fontWeight ?? "bold",
      persist: persist ?? true,
    };

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [selector, searchText, options],
      func: (
        selector: string,
        searchText: string,
        options: {
          caseSensitive?: boolean;
          wholeWords?: boolean;
          highlightColor?: string;
          backgroundColor?: string;
          fontWeight?: string;
          persist?: boolean;
        },
      ) => {
        try {
          const elements = document.querySelectorAll(selector);
          if (elements.length === 0) {
            return {
              success: false,
              message: `No elements found with selector "${selector}"`,
              title: document.title || "",
              url: location.href,
            };
          }

          const caseSensitive = options.caseSensitive || false;
          const wholeWords = options.wholeWords || false;
          const highlightColor = options.highlightColor || "#DC143C";
          const backgroundColor = options.backgroundColor || "transparent";
          const fontWeight = options.fontWeight || "bold";

          let totalMatches = 0;

          // Create highlight styles if not already present
          if (!document.getElementById("aipex-text-highlight-styles")) {
            const styleSheet = document.createElement("style");
            styleSheet.id = "aipex-text-highlight-styles";
            styleSheet.textContent = `
              .aipex-text-highlight {
                color: ${highlightColor} !important;
                background-color: ${backgroundColor} !important;
                font-weight: ${fontWeight} !important;
                padding: 1px 2px;
                border-radius: 2px;
                transition: all 0.2s ease;
              }

              .aipex-text-highlight:hover {
                background-color: rgba(220, 20, 60, 0.1) !important;
              }
            `;
            document.head.appendChild(styleSheet);
          }

          // Function to highlight text in a text node
          const highlightInTextNode = (textNode: Text): number => {
            const text = textNode.textContent || "";
            if (!text.trim()) return 0;

            let pattern: RegExp;
            if (wholeWords) {
              const escapedText = searchText.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&",
              );
              pattern = new RegExp(
                `\\b${escapedText}\\b`,
                caseSensitive ? "g" : "gi",
              );
            } else {
              const escapedText = searchText.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&",
              );
              pattern = new RegExp(escapedText, caseSensitive ? "g" : "gi");
            }

            const matches = text.match(pattern);
            if (!matches) return 0;

            const parent = textNode.parentNode;
            if (!parent) return 0;

            const fragment = document.createDocumentFragment();
            let lastIndex = 0;

            text.replace(pattern, (match, offset) => {
              // Add text before match
              if (offset > lastIndex) {
                fragment.appendChild(
                  document.createTextNode(text.slice(lastIndex, offset)),
                );
              }

              // Add highlighted match
              const span = document.createElement("span");
              span.className = "aipex-text-highlight";
              span.textContent = match;
              fragment.appendChild(span);

              lastIndex = offset + match.length;
              return match;
            });

            // Add remaining text
            if (lastIndex < text.length) {
              fragment.appendChild(
                document.createTextNode(text.slice(lastIndex)),
              );
            }

            parent.replaceChild(fragment, textNode);
            return matches.length;
          };

          // Process each element
          elements.forEach((element) => {
            const walker = document.createTreeWalker(
              element,
              NodeFilter.SHOW_TEXT,
              null,
            );

            const textNodes: Text[] = [];
            let node: Node | null = walker.nextNode();
            while (node) {
              textNodes.push(node as Text);
              node = walker.nextNode();
            }

            textNodes.forEach((textNode) => {
              totalMatches += highlightInTextNode(textNode);
            });
          });

          return {
            success: true,
            message: `Successfully highlighted ${totalMatches} occurrence(s) of "${searchText}"`,
            title: document.title || "",
            url: location.href,
            matchCount: totalMatches,
          };
        } catch (error) {
          return {
            success: false,
            message: `Error highlighting text: ${error}`,
            title: document.title || "",
            url: location.href,
          };
        }
      },
    });

    return results[0]?.result || null;
  },
});

const MAX_EVAL_RESULT_CHARS = 16_000;

/**
 * Evaluate JavaScript in the page context via CDP Runtime.evaluate (bypasses page CSP).
 */
export const evaluateScriptTool = tool({
  name: "evaluate_script",
  description:
    "[FALLBACK — NON-SEMANTIC CONTROLS ONLY] Evaluate JavaScript in the target tab via CDP Runtime.evaluate. DO NOT use evaluate_script to read or scrape articles, search results, model cards, or page listings — use search_elements or extract_page_data(includeTabs=false, includeRawText=true) instead (1 call, far fewer turns). Use evaluate_script ONLY when search_elements misses a specific non-semantic icon/widget (e.g., an empty <span> button or slider handle) and you need its CSS selector or bounding box.",
  parameters: z.object({
    tabId: z
      .number()
      .optional()
      .describe("Target tab ID. Defaults to the currently active tab."),
    expression: z
      .string()
      .describe(
        "JavaScript expression, arrow/function, or multi-statement body (with return) to evaluate in the page.",
      ),
  }),
  execute: async ({ tabId, expression }) => {
    const targetTabId = tabId ?? (await getActiveTab()).id;
    if (!targetTabId) {
      return { success: false, error: "Could not resolve target tabId" };
    }

    const attached = await debuggerManager.safeAttachDebugger(targetTabId);
    if (!attached) {
      return { success: false, error: "Failed to attach debugger" };
    }

    const cdp = new CdpCommander(targetTabId);
    try {
      const evalExpr = async (wrapped: string) =>
        cdp.sendCommand<{
          result?: { value?: unknown; type?: string; description?: string };
          exceptionDetails?: {
            text?: string;
            exception?: { description?: string };
          };
        }>("Runtime.evaluate", {
          expression: wrapped,
          awaitPromise: true,
          returnByValue: true,
        });

      let res = await evalExpr(
        `(async () => { const __r = (${expression}); return typeof __r === "function" ? await __r() : await __r; })()`,
      );

      const errText =
        res?.exceptionDetails?.exception?.description ||
        res?.exceptionDetails?.text ||
        "";
      if (res?.exceptionDetails && errText.includes("SyntaxError")) {
        res = await evalExpr(`(async () => {\n${expression}\n})()`);
      }

      if (res?.exceptionDetails) {
        return {
          success: false,
          error:
            res.exceptionDetails.exception?.description ||
            res.exceptionDetails.text ||
            "Evaluation failed",
        };
      }

      const rawValue =
        res?.result?.value !== undefined ? res.result.value : null;
      let serialized = "";
      try {
        serialized = JSON.stringify(rawValue);
      } catch {
        serialized = String(rawValue);
      }
      snapshotProvider.invalidateSnapshotFreshness(targetTabId);

      if (serialized && serialized.length > MAX_EVAL_RESULT_CHARS) {
        return {
          success: true,
          value: serialized.slice(0, MAX_EVAL_RESULT_CHARS),
          truncated: true,
          originalLength: serialized.length,
        };
      }

      return {
        success: true,
        value: rawValue,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      debuggerManager.safeDetachDebugger(targetTabId, false);
    }
  },
});

/**
 * Wait for text, text disappearance, CSS selector visibility, or a fixed delay.
 */
export const waitForTool = tool({
  name: "wait_for",
  description:
    "Wait until specified text appears, disappears, a CSS selector matches in the DOM (including open shadow roots), or a fixed timeMs delay passes. Do NOT loop wait_for on Cloudflare, CAPTCHA, or bot-protection challenge pages — if blocked, stop and report immediately.",
  parameters: z.object({
    tabId: z
      .number()
      .optional()
      .describe("Target tab ID. Defaults to the currently active tab."),
    text: z
      .string()
      .optional()
      .describe("Wait until document visible text contains this substring."),
    textGone: z
      .string()
      .optional()
      .describe(
        "Wait until document visible text no longer contains this substring.",
      ),
    selector: z
      .string()
      .optional()
      .describe("Wait until this CSS selector matches an element."),
    timeMs: z
      .number()
      .optional()
      .describe("Fixed sleep duration in milliseconds (max 10000ms)."),
    timeoutMs: z
      .number()
      .optional()
      .describe(
        "Maximum time to wait for conditions in ms (default 5000, range 100-15000).",
      ),
  }),
  execute: async ({
    tabId,
    text,
    textGone,
    selector,
    timeMs,
    timeoutMs = 5000,
  }) => {
    const start = Date.now();
    const hasCondition =
      typeof text === "string" ||
      typeof textGone === "string" ||
      typeof selector === "string";

    if (!hasCondition) {
      const waitMs = Math.min(Math.max(0, timeMs ?? 500), 10_000);
      await new Promise((r) => setTimeout(r, waitMs));
      return {
        success: true,
        waitedMs: Date.now() - start,
        message: `Waited ${waitMs}ms`,
      };
    }

    const targetTabId = tabId ?? (await getActiveTab()).id;
    if (!targetTabId) {
      return {
        success: false,
        waitedMs: 0,
        message: "Could not resolve target tabId",
      };
    }

    const maxWait = Math.min(Math.max(100, timeoutMs), 15_000);
    const attached = await debuggerManager.safeAttachDebugger(targetTabId);
    if (!attached) {
      return {
        success: false,
        waitedMs: 0,
        message: "Failed to attach debugger",
      };
    }

    const cdp = new CdpCommander(targetTabId);
    const checkExpr = `(() => {
      const text = ${JSON.stringify(text ?? null)};
      const textGone = ${JSON.stringify(textGone ?? null)};
      const selector = ${JSON.stringify(selector ?? null)};
      const bodyText = document.body ? (document.body.innerText || "") : "";
      if (text !== null && !bodyText.includes(text)) return false;
      if (textGone !== null && bodyText.includes(textGone)) return false;
      if (selector !== null) {
        const findDeep = (root) => {
          try {
            if (root.querySelector(selector)) return true;
          } catch {
            return false;
          }
          const all = root.querySelectorAll("*");
          for (const el of all) {
            if (el.shadowRoot && findDeep(el.shadowRoot)) return true;
          }
          return false;
        };
        if (!findDeep(document)) return false;
      }
      return true;
    })()`;

    try {
      while (Date.now() - start <= maxWait) {
        const res = await cdp.sendCommand<{ result?: { value?: boolean } }>(
          "Runtime.evaluate",
          {
            expression: checkExpr,
            returnByValue: true,
          },
        );
        if (res?.result?.value === true) {
          snapshotProvider.invalidateSnapshotFreshness(targetTabId);
          const waitedMs = Date.now() - start;
          return {
            success: true,
            waitedMs,
            message: `Condition met in ${waitedMs}ms`,
          };
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      const waitedMs = Date.now() - start;
      return {
        success: false,
        waitedMs,
        message: `Timed out after ${waitedMs}ms waiting for condition`,
      };
    } catch (error) {
      return {
        success: false,
        waitedMs: Date.now() - start,
        message: error instanceof Error ? error.message : String(error),
      };
    } finally {
      debuggerManager.safeDetachDebugger(targetTabId, false);
    }
  },
});
