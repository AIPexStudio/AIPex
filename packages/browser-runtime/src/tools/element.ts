import { tool } from "@aipexstudio/aipex-core";
import { z } from "zod";
import { type ElementHandle, SmartElementHandle } from "../automation";
import { CdpCommander } from "../automation/cdp-commander";
import { performKey } from "../automation/computer";
import { debuggerManager } from "../automation/debugger-manager";
import { DomElementHandle } from "../automation/dom-element-handle";
import * as snapshotProvider from "../automation/snapshot-provider";
import type { TextSnapshotNode } from "../automation/types";

function normalizeUid(uid: string): string {
  return uid.trim().replace(/^uid=/i, "");
}

async function resolveBackendNodeBySelector(
  tabId: number,
  selector: string,
): Promise<number> {
  const attached = await debuggerManager.safeAttachDebugger(tabId);
  if (!attached) {
    throw new Error("Failed to attach debugger");
  }
  const cdp = new CdpCommander(tabId);
  let objectId: string | undefined;
  try {
    await cdp.sendCommand("DOM.enable", {});
    const expr = `(() => {
      const sel = ${JSON.stringify(selector)};
      const findDeep = (root) => {
        try {
          const direct = root.querySelector(sel);
          if (direct) return direct;
        } catch {
          return null;
        }
        const all = root.querySelectorAll("*");
        for (const el of all) {
          if (el.shadowRoot) {
            const found = findDeep(el.shadowRoot);
            if (found) return found;
          }
        }
        const iframes = root.querySelectorAll("iframe");
        for (const iframe of iframes) {
          try {
            if (iframe.contentDocument) {
              const found = findDeep(iframe.contentDocument);
              if (found) return found;
            }
          } catch {}
        }
        return null;
      };
      return findDeep(document);
    })()`;

    const evalRes = await cdp.sendCommand<{
      result?: { objectId?: string; subtype?: string; type?: string };
      exceptionDetails?: { text?: string };
    }>("Runtime.evaluate", {
      expression: expr,
      returnByValue: false,
    });

    if (
      evalRes?.exceptionDetails ||
      !evalRes?.result?.objectId ||
      evalRes.result.subtype === "null"
    ) {
      throw new Error(`No element matched CSS selector "${selector}"`);
    }

    objectId = evalRes.result.objectId;
    const desc = await cdp.sendCommand<{ node?: { backendNodeId?: number } }>(
      "DOM.describeNode",
      { objectId },
    );
    const backendNodeId = desc?.node?.backendNodeId;
    if (!backendNodeId) {
      throw new Error(
        `Could not resolve backendNodeId for CSS selector "${selector}"`,
      );
    }
    return backendNodeId;
  } finally {
    if (objectId) {
      await cdp
        .sendCommand("Runtime.releaseObject", { objectId })
        .catch(() => {});
    }
    debuggerManager.safeDetachDebugger(tabId, false);
  }
}

async function stampDomElementBySelector(
  tabId: number,
  selector: string,
): Promise<string> {
  const res = await chrome.scripting.executeScript({
    target: { tabId },
    args: [selector],
    func: (sel: string) => {
      const findDeep = (root: Document | ShadowRoot): Element | null => {
        try {
          const direct = root.querySelector(sel);
          if (direct) return direct;
        } catch {
          return null;
        }
        for (const el of root.querySelectorAll("*")) {
          if (el.shadowRoot) {
            const found = findDeep(el.shadowRoot);
            if (found) return found;
          }
        }
        for (const iframe of root.querySelectorAll("iframe")) {
          try {
            if (iframe.contentDocument) {
              const found = findDeep(iframe.contentDocument);
              if (found) return found;
            }
          } catch {
            // cross-origin iframe
          }
        }
        return null;
      };
      const el = findDeep(document);
      if (!el) return null;
      let id = el.getAttribute("data-aipex-nodeid");
      if (!id) {
        id = `esel${Math.random().toString(36).slice(2, 9)}`;
        el.setAttribute("data-aipex-nodeid", id);
      }
      return id;
    },
  });
  const uid = res[0]?.result as string | null | undefined;
  if (!uid) {
    throw new Error(`No element matched CSS selector "${selector}"`);
  }
  return uid;
}

// Chrome exposes native date/time segments as spinbuttons. They accept CDP
// input events without updating the actual input value. Index their owners
// only on the first spinbutton fill in each snapshot.
const datePartHints = new WeakMap<
  snapshotProvider.UnifiedSnapshot,
  Map<string, string>
>();

function checkFillTarget(
  snapshot: snapshotProvider.UnifiedSnapshot,
  node: TextSnapshotNode,
): void {
  if (node.role.toLowerCase() !== "spinbutton") return;
  let hints = datePartHints.get(snapshot);
  if (!hints) {
    hints = new Map();
    for (const host of snapshot.idToNode.values()) {
      const role = host.role.toLowerCase();
      if (role !== "date" && role !== "inputtime" && role !== "datetime")
        continue;
      if (host.tagName && host.tagName.toLowerCase() !== "input") continue;
      const format =
        role === "date"
          ? "YYYY-MM-DD"
          : role === "inputtime"
            ? "HH:mm"
            : "YYYY-MM-DDTHH:mm";
      const descendants = [...host.children];
      for (const child of descendants) {
        if (child.role.toLowerCase() === "spinbutton") {
          hints.set(
            child.id,
            `Fill the parent ${host.role} input once with fill(action="text", tabId=${snapshot.tabId}, uid="${host.id}", value="${format}") instead of individual segments.`,
          );
        }
        descendants.push(...child.children);
      }
    }
    datePartHints.set(snapshot, hints);
  }
  const hint = hints.get(node.id);
  if (hint) throw new Error(hint);
}

async function getElementByUid(
  tabId: number,
  uid: string,
  purpose?: "fill",
): Promise<ElementHandle | null> {
  const cleanUid = normalizeUid(uid);
  // Ensure snapshot exists (auto-create if needed)
  let snapshot = snapshotProvider.getSnapshot(tabId);
  if (!snapshot) {
    console.log(`📸 [element.ts] Auto-creating snapshot for tab ${tabId}`);
    snapshot = await snapshotProvider.createSnapshot(tabId);
    if (!snapshot) {
      throw new Error(
        `Failed to create snapshot for tab ${tabId}. Please ensure the tab is accessible.`,
      );
    }
  }

  const node = snapshotProvider.getNodeByUid(tabId, cleanUid);
  if (!node) {
    throw new Error(
      `No element found for UID "${cleanUid}" in the snapshot; the page may have changed. Call search_elements again for a fresh snapshot.`,
    );
  }

  if (purpose === "fill") checkFillTarget(snapshot, node);

  // Select handle based on snapshot mode
  const mode = await snapshotProvider.getSnapshotMode();
  console.log(`🔧 [element.ts] Using ${mode} mode handle for uid ${cleanUid}`);

  if (mode === "dom") {
    // DOM mode: use DomElementHandle (no CDP required)
    return new DomElementHandle(tabId, node);
  } else {
    // CDP mode: use SmartElementHandle (requires backendDOMNodeId)
    if (node.backendDOMNodeId) {
      return new SmartElementHandle(tabId, node, node.backendDOMNodeId);
    }
    throw new Error(
      `backendDOMNodeId not available for CDP mode. This should not happen.`,
    );
  }
}

async function getElementByUidOrSelector(
  tabId: number,
  uid?: string,
  selector?: string,
  purpose?: "fill",
): Promise<ElementHandle> {
  if (uid && uid.trim().length > 0) {
    const handle = await getElementByUid(tabId, uid, purpose);
    if (!handle) {
      throw new Error(
        "Element not found in current snapshot. Call search_elements first.",
      );
    }
    return handle;
  }
  if (selector && selector.trim().length > 0) {
    const cleanSel = selector.trim();
    const mode = await snapshotProvider.getSnapshotMode();
    if (mode === "dom") {
      const stampedUid = await stampDomElementBySelector(tabId, cleanSel);
      const syntheticNode: TextSnapshotNode = {
        id: stampedUid,
        role: "generic",
        children: [],
      };
      return new DomElementHandle(tabId, syntheticNode);
    }
    const backendDOMNodeId = await resolveBackendNodeBySelector(
      tabId,
      cleanSel,
    );
    const syntheticNode: TextSnapshotNode = {
      id: `sel:${cleanSel}`,
      role: "generic",
      children: [],
      backendDOMNodeId,
    };
    return new SmartElementHandle(tabId, syntheticNode, backendDOMNodeId);
  }
  throw new Error("Either uid or selector must be provided.");
}

const COMPACT_PAGE_MAX_DOM_NODES = 300;
const COMPACT_SNAPSHOT_MAX_LINES = 80;
const COMPACT_SNAPSHOT_MAX_CHARS = 2800;

interface PostActionState {
  popupHint?: string;
  isCompactPage: boolean;
}

export function shouldAttachPostActionSnapshot(
  isCompactPage: boolean,
  returnSnapshot?: boolean,
): boolean {
  return returnSnapshot === true || (returnSnapshot !== false && isCompactPage);
}

async function probePostActionState(tabId: number): Promise<PostActionState> {
  try {
    if (!debuggerManager.isAttached(tabId)) {
      return { isCompactPage: false };
    }
    const cdp = new CdpCommander(tabId);
    const res = await cdp.sendCommand<{
      result?: {
        value?: { isCompactPage?: boolean; popupHint?: string | null };
      };
    }>("Runtime.evaluate", {
      expression: `(() => {
          const isCompactPage = document.getElementsByTagName('*').length <= ${COMPACT_PAGE_MAX_DOM_NODES};
          const nodes = document.querySelectorAll('.ui-autocomplete, .ui-datepicker, [role="listbox"], [role="menu"], [role="dialog"], [role="alertdialog"]');
          const hints = [];
          for (const el of nodes) {
            if (el.offsetWidth <= 0 || el.offsetHeight <= 0) continue;
            if (el.classList.contains('ui-datepicker')) {
              const title = (el.querySelector('.ui-datepicker-title')?.textContent || '').replace(/\\s+/g, ' ').trim();
              hints.push('Datepicker visible' + (title ? ' (' + title + ')' : '') + ' — click a day link');
              continue;
            }
            if (el.classList.contains('ui-autocomplete') || el.getAttribute('role') === 'listbox') {
              const items = Array.from(el.querySelectorAll('li, [role="option"]'))
                .map(i => (i.textContent || '').replace(/\\s+/g, ' ').trim())
                .filter(Boolean)
                .slice(0, 6);
              if (items.length > 0) {
                hints.push('Autocomplete/Listbox visible: ' + JSON.stringify(items));
              }
              continue;
            }
            const role = el.getAttribute('role');
            if (role === 'menu') {
              // A parent item's textContent includes the labels of its entire submenu.
              const visibleLabel = node => {
                if (node.nodeType === 3) return node.nodeValue;
                if (node.nodeType !== 1 || node.matches('ul, ol, [role="menu"], [hidden], [aria-hidden="true"]')) return '';
                const style = getComputedStyle(node);
                if (style.display === 'none' || style.visibility !== 'visible' || style.opacity === '0') return '';
                return Array.from(node.childNodes, visibleLabel).join('');
              };
              const items = new Set();
              for (const item of el.querySelectorAll('[role="menuitem"], li')) {
                if (item.closest('[role="menu"]') !== el || item.closest('[hidden], [aria-hidden="true"]')) continue;
                if (!item.getClientRects().length) continue;
                const label = visibleLabel(item).replace(/\\s+/g, ' ').trim();
                if (label) items.add(label);
                if (items.size === 6) break;
              }
              if (items.size) hints.push('Menu visible: ' + JSON.stringify([...items]));
              continue;
            }
            if (role === 'dialog' || role === 'alertdialog') {
              const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80);
              hints.push('Dialog visible: ' + JSON.stringify(label));
            }
          }
          return {
            isCompactPage,
            popupHint: hints.length === 0 ? null : hints.join(' | ').slice(0, 400),
          };
        })()`,
      returnByValue: true,
    });
    const val = res?.result?.value;
    const popupHint =
      typeof val?.popupHint === "string" && val.popupHint.length > 0
        ? val.popupHint
        : undefined;
    return {
      isCompactPage: val?.isCompactPage === true,
      ...(popupHint ? { popupHint } : {}),
    };
  } catch {
    return { isCompactPage: false };
  }
}

async function getCompactSnapshotPreview(
  tabId: number,
  maxLines: number = COMPACT_SNAPSHOT_MAX_LINES,
  maxChars: number = COMPACT_SNAPSHOT_MAX_CHARS,
): Promise<string | undefined> {
  try {
    const snapshot = await snapshotProvider.createSnapshot(tabId);
    if (!snapshot) return undefined;
    const text = snapshotProvider.formatSnapshot(snapshot);
    if (typeof text !== "string" || text.length === 0) return undefined;
    const uidLines = text.split("\n").filter((line) => line.includes("uid="));
    if (uidLines.length === 0) return undefined;

    let truncated = false;
    let lines = uidLines;
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      truncated = true;
    }
    let output = lines.join("\n");
    if (output.length > maxChars) {
      output = output.slice(0, maxChars);
      const lastNewline = output.lastIndexOf("\n");
      if (lastNewline > 0) {
        output = output.slice(0, lastNewline);
      }
      truncated = true;
    }
    return truncated ? `${output}\n... (truncated)` : output;
  } catch {
    // ignore preview errors on navigation races
  }
  return undefined;
}

export async function resolvePostActionContext(
  tabId: number,
  returnSnapshot?: boolean,
  afterHover = false,
): Promise<{ popupHint?: string; snapshotPreview?: string }> {
  let state = await probePostActionState(tabId);
  // Cascading menus often debounce expansion. Read the new UIDs only after
  // the submenu opens, without adding latency to other hovers or clicks.
  if (afterHover && state.popupHint?.includes("Menu visible:")) {
    const initial = state.popupHint;
    for (
      let attempt = 0;
      attempt < 5 && state.popupHint === initial;
      attempt++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 90));
      state = await probePostActionState(tabId);
    }
    snapshotProvider.invalidateSnapshotFreshness(tabId);
  }
  const shouldSnapshot = shouldAttachPostActionSnapshot(
    state.isCompactPage,
    returnSnapshot,
  );
  const snapshotPreview = shouldSnapshot
    ? await getCompactSnapshotPreview(tabId)
    : undefined;
  return {
    ...(state.popupHint ? { popupHint: state.popupHint } : {}),
    ...(snapshotPreview ? { snapshotPreview } : {}),
  };
}

export const clickTool = tool({
  name: "click",
  description:
    "Click an element using its unique UID from a snapshot, or fall back to a CSS selector (supports open shadow roots and same-origin iframes).",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to click on"),
    uid: z
      .string()
      .optional()
      .describe("The unique identifier of an element from the page snapshot"),
    selector: z
      .string()
      .optional()
      .describe(
        "Optional CSS selector fallback when the element has no snapshot UID (e.g. non-semantic icon buttons like '#send-reply')",
      ),
    dblClick: z
      .boolean()
      .optional()
      .default(false)
      .describe("Set to true for double clicks"),
    returnSnapshot: z
      .boolean()
      .optional()
      .describe(
        "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) so you can act directly without an extra search_elements call.",
      ),
  }),
  execute: async ({
    tabId,
    uid,
    selector,
    dblClick = false,
    returnSnapshot,
  }) => {
    let handle: ElementHandle | null = null;

    try {
      handle = await getElementByUidOrSelector(tabId, uid, selector);
      await handle.asLocator().click({ count: dblClick ? 2 : 1 });
      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const postAction = await resolvePostActionContext(tabId, returnSnapshot);

      return {
        success: true,
        message: `Element ${dblClick ? "double " : ""}clicked successfully`,
        ...postAction,
      };
    } finally {
      if (handle) {
        handle.dispose();
      }
    }
  },
});

export const fillElementByUidTool = tool({
  name: "fill_element_by_uid",
  description:
    "Fill an input, textarea, or select element using its UID from a snapshot (or CSS selector fallback). Replaces existing value immediately, normalizes date/time formats, guards readonly inputs, and dispatches keydown/input/keyup/change.",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to fill the element in"),
    uid: z
      .string()
      .optional()
      .describe("The unique identifier of the element to fill"),
    selector: z
      .string()
      .optional()
      .describe("Optional CSS selector fallback when no snapshot UID exists"),
    value: z.string().describe("The value to fill into the element"),
    typeMode: z
      .enum(["fast", "keystrokes"])
      .optional()
      .default("fast")
      .describe(
        "Use 'fast' (default) for instant native setter fill with keydown/keyup events, or 'keystrokes' for CDP insertText typing (useful for strict autocomplete inputs).",
      ),
    returnSnapshot: z
      .boolean()
      .optional()
      .describe(
        "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) so you can act directly without an extra search_elements call.",
      ),
  }),
  execute: async ({
    tabId,
    uid,
    selector,
    value,
    typeMode = "fast",
    returnSnapshot,
  }) => {
    let handle: ElementHandle | null = null;

    try {
      handle = await getElementByUidOrSelector(tabId, uid, selector, "fill");
      await handle.asLocator().fill(value, { typeMode });
      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const postAction = await resolvePostActionContext(tabId, returnSnapshot);

      return {
        success: true,
        message: "Element filled successfully",
        ...postAction,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes("READONLY_INPUT_CLICKED")) {
        snapshotProvider.invalidateSnapshotFreshness(tabId);
        const postAction = await resolvePostActionContext(
          tabId,
          returnSnapshot,
        );
        return {
          success: false,
          readonly: true,
          clickedToOpen: true,
          message:
            "Element is readonly (e.g. a datepicker); clicked it to open its widget — inspect with search_elements or evaluate_script to pick an option.",
          ...postAction,
        };
      }
      throw error;
    } finally {
      if (handle) {
        handle.dispose();
      }
    }
  },
});

export const hoverElementByUidTool = tool({
  name: "hover_element_by_uid",
  description:
    "Hover over an element using its unique UID from a snapshot, or fall back to a CSS selector.",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to hover over"),
    uid: z
      .string()
      .optional()
      .describe("The unique identifier of the element to hover over"),
    selector: z
      .string()
      .optional()
      .describe("Optional CSS selector fallback when no snapshot UID exists"),
    returnSnapshot: z
      .boolean()
      .optional()
      .describe(
        "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) so submenu UIDs are returned immediately.",
      ),
  }),
  execute: async ({ tabId, uid, selector, returnSnapshot }) => {
    let handle: ElementHandle | null = null;

    try {
      handle = await getElementByUidOrSelector(tabId, uid, selector);
      await handle.asLocator().hover();
      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const postAction = await resolvePostActionContext(
        tabId,
        returnSnapshot,
        true,
      );

      return {
        success: true,
        message: "Element hovered successfully",
        ...postAction,
      };
    } finally {
      if (handle) {
        handle.dispose();
      }
    }
  },
});

export const getEditorValueTool = tool({
  name: "get_editor_value",
  description:
    "Get the complete content from a code editor (Monaco, CodeMirror, ACE) or textarea without truncation. Use this before filling to avoid data loss.",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab"),
    uid: z
      .string()
      .describe("The unique identifier of the editor element from snapshot"),
  }),
  execute: async ({ tabId, uid }) => {
    let handle: ElementHandle | null = null;

    try {
      handle = await getElementByUid(tabId, uid);
      if (!handle) {
        throw new Error(
          "Element not found in current snapshot. Call search_elements first.",
        );
      }

      const value = await handle.asLocator().getEditorValue();

      if (value === null) {
        return {
          success: false,
          message:
            "Failed to get editor value - element may not be an input/textarea/editor",
        };
      }

      return {
        success: true,
        value,
        length: value.length,
      };
    } finally {
      if (handle) {
        handle.dispose();
      }
    }
  },
});

export const fillFormTool = tool({
  name: "fill_form",
  description:
    "Fill multiple form elements at once using their UIDs from a snapshot",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab to fill the elements in"),
    elements: z
      .array(
        z.object({
          uid: z.string().describe("The unique identifier of the element"),
          value: z.string().describe("The value to fill into the element"),
        }),
      )
      .describe("Array of elements to fill with their UIDs and values"),
  }),
  execute: async ({ tabId, elements }) => {
    const results: Array<{
      uid: string;
      success: boolean;
      error?: string;
    }> = [];

    let successCount = 0;

    for (const element of elements) {
      let handle: ElementHandle | null = null;

      try {
        handle = await getElementByUid(tabId, element.uid, "fill");

        if (!handle) {
          results.push({
            uid: element.uid,
            success: false,
            error:
              "Element not found in current snapshot. Call search_elements first.",
          });
          continue;
        }

        await handle.asLocator().fill(element.value);

        results.push({
          uid: element.uid,
          success: true,
        });

        successCount++;
      } catch (error) {
        results.push({
          uid: element.uid,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      } finally {
        if (handle) {
          handle.dispose();
        }
      }
    }

    if (successCount > 0) {
      snapshotProvider.invalidateSnapshotFreshness(tabId);
    }

    return {
      success: successCount === elements.length,
      totalElements: elements.length,
      successCount,
      failureCount: elements.length - successCount,
      results,
      message:
        successCount === elements.length
          ? `Successfully filled all ${elements.length} form fields`
          : `Filled ${successCount} of ${elements.length} form fields`,
    };
  },
});

export const selectOptionTool = tool({
  name: "select_option",
  description:
    "Select an option in a <select> dropdown element by its UID from a snapshot (matches by value or visible label).",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab containing the <select>"),
    uid: z.string().describe("UID of the <select> element from snapshot"),
    value: z.string().optional().describe("Option value attribute to select"),
    label: z
      .string()
      .optional()
      .describe("Visible option text label to select"),
    returnSnapshot: z
      .boolean()
      .optional()
      .describe(
        "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes).",
      ),
  }),
  execute: async ({ tabId, uid, value, label, returnSnapshot }) => {
    const wantValue = value?.trim();
    const wantLabel = label?.trim();
    if (!wantValue && !wantLabel) {
      throw new Error("Either value or label must be provided.");
    }

    const cleanUid = normalizeUid(uid);
    let snapshot = snapshotProvider.getSnapshot(tabId);
    if (!snapshot) {
      snapshot = await snapshotProvider.createSnapshot(tabId);
    }
    const node = snapshotProvider.getNodeByUid(tabId, cleanUid);
    if (!node) {
      throw new Error(
        `No element found for UID "${cleanUid}" in the snapshot; call search_elements again.`,
      );
    }

    const mode = await snapshotProvider.getSnapshotMode();
    if (mode === "dom") {
      const target = wantValue ?? wantLabel!;
      const res = await chrome.scripting.executeScript({
        target: {
          tabId,
          ...(node.domFrameId !== undefined
            ? { frameIds: [node.domFrameId] }
            : {}),
        },
        args: [cleanUid, wantValue ?? null, wantLabel ?? null],
        func: (
          id: string,
          v: string | null,
          l: string | null,
        ): {
          ok: boolean;
          error?: string;
          selectedValue?: string;
          selectedLabel?: string;
        } => {
          const el = document.querySelector(
            `[data-aipex-nodeid="${CSS.escape(id)}"]`,
          );
          if (!el) return { ok: false, error: `Element UID "${id}" not found` };
          if (el.tagName.toUpperCase() !== "SELECT") {
            return {
              ok: false,
              error: `Element UID "${id}" is <${el.tagName.toLowerCase()}>, not a <select> element.`,
            };
          }
          const sel = el as HTMLSelectElement;
          const opts = Array.from(sel.options || []);
          const match =
            (v !== null
              ? opts.find((o) => o.value === v) ||
                opts.find((o) => o.value.toLowerCase() === v.toLowerCase())
              : undefined) ||
            (l !== null
              ? opts.find((o) => (o.textContent || "").trim() === l) ||
                opts.find(
                  (o) =>
                    (o.textContent || "").trim().toLowerCase() ===
                    l.toLowerCase(),
                )
              : undefined);
          if (!match) {
            const avail = opts
              .slice(0, 15)
              .map((o) => {
                const lbl = (o.textContent || "").trim();
                return o.value === lbl ? o.value : `${lbl} [${o.value}]`;
              })
              .join(", ");
            return {
              ok: false,
              error: `Option "${v ?? l}" not found in <select>. Available options: ${avail}`,
            };
          }
          sel.value = match.value;
          match.selected = true;
          sel.dispatchEvent(new Event("input", { bubbles: true }));
          sel.dispatchEvent(new Event("change", { bubbles: true }));
          if (sel.value !== match.value) {
            return {
              ok: false,
              error: `Selection did not stick for option "${match.value}" (current value: "${sel.value}").`,
            };
          }
          return {
            ok: true,
            selectedValue: match.value,
            selectedLabel: (match.textContent || "").trim(),
          };
        },
      });
      const out = res[0]?.result;
      if (!out?.ok) {
        throw new Error(out?.error || `Failed to select option "${target}"`);
      }
      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const postAction = await resolvePostActionContext(tabId, returnSnapshot);
      return {
        success: true,
        selectedValue: out.selectedValue,
        selectedLabel: out.selectedLabel,
        message: `Selected option "${out.selectedLabel ?? out.selectedValue}" (value="${out.selectedValue}") successfully`,
        ...postAction,
      };
    }

    if (!node.backendDOMNodeId) {
      throw new Error(
        `backendDOMNodeId not available for UID "${cleanUid}". Call search_elements again.`,
      );
    }
    const attached = await debuggerManager.safeAttachDebugger(tabId);
    if (!attached) {
      throw new Error("Failed to attach debugger");
    }
    const cdp = new CdpCommander(tabId, node.sessionId);
    let objectId: string | undefined;
    try {
      await cdp.sendCommand("DOM.enable", {});
      const resolved = await cdp.sendCommand<{
        object?: { objectId?: string };
      }>("DOM.resolveNode", { backendNodeId: node.backendDOMNodeId });
      objectId = resolved?.object?.objectId;
      if (!objectId) {
        throw new Error(`Could not resolve <select> element UID "${cleanUid}"`);
      }
      const evalRes = await cdp.sendCommand<{
        result?: {
          value?: {
            ok: boolean;
            error?: string;
            selectedValue?: string;
            selectedLabel?: string;
          };
        };
      }>("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function(v, l) {
          const el = this;
          if (!el || !el.tagName || el.tagName.toUpperCase() !== 'SELECT') {
            return {
              ok: false,
              error: 'Target element is <' + (el && el.tagName ? el.tagName.toLowerCase() : 'unknown') + '>, not a <select> element.'
            };
          }
          const opts = Array.from(el.options || []);
          const match =
            (v !== null
              ? opts.find(o => o.value === v) ||
                opts.find(o => o.value.toLowerCase() === v.toLowerCase())
              : undefined) ||
            (l !== null
              ? opts.find(o => (o.textContent || '').trim() === l) ||
                opts.find(o => (o.textContent || '').trim().toLowerCase() === l.toLowerCase())
              : undefined);
          if (!match) {
            const avail = opts.slice(0, 15).map(o => {
              const lbl = (o.textContent || '').trim();
              return o.value === lbl ? o.value : lbl + ' [' + o.value + ']';
            }).join(', ');
            return {
              ok: false,
              error: 'Option "' + (v !== null ? v : l) + '" not found in <select>. Available options: ' + avail
            };
          }
          el.value = match.value;
          match.selected = true;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          if (el.value !== match.value) {
            return {
              ok: false,
              error: 'Selection did not stick for option "' + match.value + '" (current value: "' + el.value + '").'
            };
          }
          return {
            ok: true,
            selectedValue: match.value,
            selectedLabel: (match.textContent || '').trim()
          };
        }`,
        arguments: [{ value: wantValue ?? null }, { value: wantLabel ?? null }],
        returnByValue: true,
      });
      const out = evalRes?.result?.value;
      if (!out?.ok) {
        throw new Error(
          out?.error || `Failed to select option "${wantValue ?? wantLabel}"`,
        );
      }
      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const postAction = await resolvePostActionContext(tabId, returnSnapshot);
      return {
        success: true,
        selectedValue: out.selectedValue,
        selectedLabel: out.selectedLabel,
        message: `Selected option "${out.selectedLabel ?? out.selectedValue}" (value="${out.selectedValue}") successfully`,
        ...postAction,
      };
    } finally {
      if (objectId) {
        await cdp
          .sendCommand("Runtime.releaseObject", { objectId })
          .catch(() => {});
      }
      debuggerManager.safeDetachDebugger(tabId, false);
    }
  },
});

export const dragAndDropTool = tool({
  name: "drag_and_drop",
  description:
    "Drag an element onto a target element OR by a relative pixel offset (ideal for sliders and sortable lists). Supports snapshot UIDs (sourceUid/targetUid) and CSS selectors (sourceSelector/targetSelector).",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab"),
    sourceUid: z.string().optional().describe("UID of the element to drag"),
    sourceSelector: z
      .string()
      .optional()
      .describe("CSS selector of the element to drag (fallback when no UID)"),
    targetUid: z.string().optional().describe("UID of the drop target element"),
    targetSelector: z
      .string()
      .optional()
      .describe(
        "CSS selector of the drop target element (fallback when no UID)",
      ),
    deltaX: z
      .number()
      .optional()
      .describe("Relative horizontal drag offset in CSS pixels (e.g. sliders)"),
    deltaY: z
      .number()
      .optional()
      .describe("Relative vertical drag offset in CSS pixels (e.g. sliders)"),
    returnSnapshot: z
      .boolean()
      .optional()
      .describe(
        "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) to show updated list order or slider state.",
      ),
  }),
  execute: async ({
    tabId,
    sourceUid,
    sourceSelector,
    targetUid,
    targetSelector,
    deltaX,
    deltaY,
    returnSnapshot,
  }) => {
    const hasSource = Boolean(sourceUid?.trim() || sourceSelector?.trim());
    const hasTarget = Boolean(targetUid?.trim() || targetSelector?.trim());
    const hasDelta = typeof deltaX === "number" || typeof deltaY === "number";

    if (!hasSource) {
      throw new Error("Either sourceUid or sourceSelector must be provided.");
    }
    if (!hasTarget && !hasDelta) {
      throw new Error(
        "Provide either targetUid/targetSelector OR deltaX/deltaY offset.",
      );
    }

    const mode = await snapshotProvider.getSnapshotMode();
    if (mode === "dom") {
      if (!hasTarget) {
        throw new Error(
          "Relative deltaX/deltaY dragging requires focus mode (CDP).",
        );
      }
      const sUid = sourceUid
        ? normalizeUid(sourceUid)
        : await stampDomElementBySelector(tabId, sourceSelector!.trim());
      const tUid = targetUid
        ? normalizeUid(targetUid)
        : await stampDomElementBySelector(tabId, targetSelector!.trim());

      const res = await chrome.scripting.executeScript({
        target: { tabId },
        func: (sId: string, tId: string) => {
          const findEl = (id: string): Element | null => {
            const sel = `[data-aipex-nodeid="${CSS.escape(id)}"]`;
            return document.querySelector(sel);
          };
          const src = findEl(sId);
          const dst = findEl(tId);
          if (!src || !dst)
            return { success: false, error: "Element not found" };
          const dt = new DataTransfer();
          src.dispatchEvent(
            new DragEvent("dragstart", {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
            }),
          );
          dst.dispatchEvent(
            new DragEvent("dragenter", {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
            }),
          );
          dst.dispatchEvent(
            new DragEvent("dragover", {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
            }),
          );
          dst.dispatchEvent(
            new DragEvent("drop", {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
            }),
          );
          src.dispatchEvent(
            new DragEvent("dragend", {
              bubbles: true,
              cancelable: true,
              dataTransfer: dt,
            }),
          );
          return { success: true };
        },
        args: [sUid, tUid],
      });
      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const r = res[0]?.result as
        | { success: boolean; error?: string }
        | undefined;
      if (!r?.success) throw new Error(r?.error || "DOM drag and drop failed");
      return { success: true, message: `Dragged ${sUid} onto ${tUid}` };
    }

    let srcBackendId: number | undefined;
    let srcSessionId: string | undefined;
    let dstBackendId: number | undefined;
    let dstSessionId: string | undefined;

    if (sourceUid?.trim()) {
      const cleanSource = normalizeUid(sourceUid);
      let snapshot = snapshotProvider.getSnapshot(tabId);
      if (!snapshot) {
        snapshot = await snapshotProvider.createSnapshot(tabId);
      }
      const srcNode = snapshotProvider.getNodeByUid(tabId, cleanSource);
      if (!srcNode?.backendDOMNodeId) {
        throw new Error(
          `Source UID "${cleanSource}" not found. Call search_elements again or pass sourceSelector.`,
        );
      }
      srcBackendId = srcNode.backendDOMNodeId;
      srcSessionId = srcNode.sessionId;
    } else {
      srcBackendId = await resolveBackendNodeBySelector(
        tabId,
        sourceSelector!.trim(),
      );
    }

    if (hasTarget) {
      if (targetUid?.trim()) {
        const cleanTarget = normalizeUid(targetUid);
        let snapshot = snapshotProvider.getSnapshot(tabId);
        if (!snapshot) {
          snapshot = await snapshotProvider.createSnapshot(tabId);
        }
        const dstNode = snapshotProvider.getNodeByUid(tabId, cleanTarget);
        if (!dstNode?.backendDOMNodeId) {
          throw new Error(
            `Target UID "${cleanTarget}" not found. Call search_elements again or pass targetSelector.`,
          );
        }
        dstBackendId = dstNode.backendDOMNodeId;
        dstSessionId = dstNode.sessionId;
      } else {
        dstBackendId = await resolveBackendNodeBySelector(
          tabId,
          targetSelector!.trim(),
        );
      }
    }

    const attached = await debuggerManager.safeAttachDebugger(tabId);
    if (!attached) {
      throw new Error("Failed to attach debugger");
    }

    const cdp = new CdpCommander(tabId, srcSessionId);
    const dstCdp = new CdpCommander(tabId, dstSessionId);

    const resolveRectAndParent = async (
      cmd: CdpCommander,
      backendNodeId: number,
    ): Promise<{
      rect: { x: number; y: number; width: number; height: number } | null;
      objectId: string | null;
    }> => {
      const obj = await cmd.sendCommand<{ object?: { objectId?: string } }>(
        "DOM.resolveNode",
        { backendNodeId },
      );
      const objectId = obj?.object?.objectId ?? null;
      if (!objectId) return { rect: null, objectId: null };
      const r = await cmd.sendCommand<{
        result?: {
          value?: {
            x: number;
            y: number;
            width: number;
            height: number;
          } | null;
        };
      }>("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function(){
          const el = this && this.nodeType === 3 ? this.parentElement : this;
          if (!el || typeof el.getBoundingClientRect !== 'function') return null;
          el.scrollIntoView({ block: 'center', inline: 'center' });
          const b = el.getBoundingClientRect();
          return b.width > 0 && b.height > 0 ? { x: b.left, y: b.top, width: b.width, height: b.height } : null;
        }`,
        returnByValue: true,
      });
      return { rect: r?.result?.value ?? null, objectId };
    };

    let srcObjectId: string | null = null;
    let dstObjectId: string | null = null;

    try {
      await cdp.sendCommand("DOM.enable", {});
      const srcInfo = await resolveRectAndParent(cdp, srcBackendId!);
      srcObjectId = srcInfo.objectId;

      const dstInfo = dstBackendId
        ? await resolveRectAndParent(dstCdp, dstBackendId)
        : null;
      dstObjectId = dstInfo?.objectId ?? null;

      // Step 1: HTML5 DragEvent sequence only when dropping onto a target element
      if (hasTarget && srcObjectId && dstObjectId) {
        await cdp
          .sendCommand("Runtime.callFunctionOn", {
            objectId: srcObjectId,
            functionDeclaration: `function(target) {
              const src = this && this.nodeType === 3 ? this.parentElement : this;
              const dst = target && target.nodeType === 3 ? target.parentElement : target;
              if (!src || !dst) return false;
              const dt = new DataTransfer();
              try { dt.setData('text/plain', src.id || src.textContent || ''); } catch {}
              src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
              dst.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
              dst.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
              dst.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
              src.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt }));
              return true;
            }`,
            arguments: [{ objectId: dstObjectId }],
            returnByValue: true,
          })
          .catch(() => {});
      }

      // Step 2: Real CDP pointer drag with buttons: 1 (covers jQuery UI sortable/slider & mouse handlers)
      if (!srcInfo.rect) {
        throw new Error("Could not determine source element bounding box");
      }
      const sx = Math.round(srcInfo.rect.x + srcInfo.rect.width / 2);
      const sy = Math.round(srcInfo.rect.y + srcInfo.rect.height / 2);
      let tx: number;
      let ty: number;
      if (hasTarget && dstInfo?.rect) {
        const rawTx = dstInfo.rect.x + dstInfo.rect.width / 2;
        const rawTy = dstInfo.rect.y + dstInfo.rect.height / 2;
        tx = Math.round(rawTx + (rawTx > sx ? 4 : rawTx < sx ? -4 : 0));
        ty = Math.round(rawTy + (rawTy > sy ? 4 : rawTy < sy ? -4 : 0));
      } else {
        tx = Math.round(sx + (deltaX ?? 0));
        ty = Math.round(sy + (deltaY ?? 0));
      }

      await cdp.sendCommand("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: sx,
        y: sy,
      });
      await cdp.sendCommand("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: sx,
        y: sy,
        button: "left",
        buttons: 1,
        clickCount: 1,
      });
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        await cdp.sendCommand("Input.dispatchMouseEvent", {
          type: "mouseMoved",
          x: Math.round(sx + (tx - sx) * t),
          y: Math.round(sy + (ty - sy) * t),
          button: "left",
          buttons: 1,
        });
        await new Promise((r) => setTimeout(r, 15));
      }
      await cdp.sendCommand("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: tx,
        y: ty,
        button: "left",
        buttons: 0,
        clickCount: 1,
      });

      snapshotProvider.invalidateSnapshotFreshness(tabId);
      const postAction = await resolvePostActionContext(tabId, returnSnapshot);
      return {
        success: true,
        message: hasTarget
          ? `Dragged (${sx}, ${sy}) onto (${tx}, ${ty})`
          : `Dragged from (${sx}, ${sy}) by offset (${deltaX ?? 0}, ${deltaY ?? 0}) to (${tx}, ${ty})`,
        ...postAction,
      };
    } finally {
      if (srcObjectId) {
        await cdp
          .sendCommand("Runtime.releaseObject", { objectId: srcObjectId })
          .catch(() => {});
      }
      if (dstObjectId) {
        await dstCdp
          .sendCommand("Runtime.releaseObject", { objectId: dstObjectId })
          .catch(() => {});
      }
      debuggerManager.safeDetachDebugger(tabId, false);
    }
  },
});

export const pressKeyTool = tool({
  name: "press_key",
  description:
    "Press a keyboard key or space-separated key sequence (e.g. 'Enter', 'Tab', 'ArrowRight ArrowRight', 'Escape', 'cmd+a'). Optionally focuses an element by UID or CSS selector first.",
  parameters: z.object({
    tabId: z.number().describe("The ID of the tab"),
    key: z
      .string()
      .describe(
        "Key or space-separated key sequence (e.g. 'Enter', 'ArrowLeft', 'Tab', 'Escape', 'cmd+a').",
      ),
    uid: z
      .string()
      .optional()
      .describe("Optional element UID to focus before pressing the key(s)"),
    selector: z
      .string()
      .optional()
      .describe("Optional CSS selector to focus before pressing the key(s)"),
    returnSnapshot: z
      .boolean()
      .optional()
      .describe(
        "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes).",
      ),
  }),
  execute: async ({ tabId, key, uid, selector, returnSnapshot }) => {
    if (uid?.trim() || selector?.trim()) {
      let backendNodeId: number | undefined;
      let sessionId: string | undefined;
      if (uid?.trim()) {
        const cleanUid = normalizeUid(uid);
        let snapshot = snapshotProvider.getSnapshot(tabId);
        if (!snapshot) {
          snapshot = await snapshotProvider.createSnapshot(tabId);
        }
        const node = snapshotProvider.getNodeByUid(tabId, cleanUid);
        if (!node?.backendDOMNodeId) {
          throw new Error(
            `No element found for UID "${cleanUid}". Call search_elements again or use selector.`,
          );
        }
        backendNodeId = node.backendDOMNodeId;
        sessionId = node.sessionId;
      } else {
        backendNodeId = await resolveBackendNodeBySelector(
          tabId,
          selector!.trim(),
        );
      }

      const attached = await debuggerManager.safeAttachDebugger(tabId);
      if (!attached) {
        throw new Error("Failed to attach debugger");
      }
      const cdp = new CdpCommander(tabId, sessionId);
      try {
        await cdp.sendCommand("DOM.enable", {});
        await cdp.sendCommand("DOM.focus", { backendNodeId });
      } finally {
        debuggerManager.safeDetachDebugger(tabId, false);
      }
    }

    const res = await performKey(tabId, key);
    snapshotProvider.invalidateSnapshotFreshness(tabId);
    if (!res.success) {
      throw new Error(res.error || `Failed to press key "${key}"`);
    }
    const postAction = await resolvePostActionContext(tabId, returnSnapshot);
    return {
      success: true,
      message: res.message || `Pressed key(s): "${key}"`,
      ...postAction,
    };
  },
});
