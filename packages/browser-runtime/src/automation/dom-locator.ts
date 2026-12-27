/**
 * DOM Locator - Pure DOM-based element operations
 *
 * Uses chrome.scripting.executeScript to interact with elements by UID
 * No CDP/debugger required - suitable for background mode
 */

interface ClickOptions {
  count?: number;
  highlight?: boolean;
  scroll?: boolean;
}

interface FillOptions {
  value: string;
  commit?: boolean;
  highlight?: boolean;
  scroll?: boolean;
}

interface HoverOptions {
  highlight?: boolean;
  scroll?: boolean;
}

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DomActionResponse<T = void> {
  success: boolean;
  error?: string;
  data?: T;
}

type DomActionPayload =
  | ({ action: "click"; uid: string } & ClickOptions)
  | ({ action: "fill"; uid: string } & FillOptions)
  | ({ action: "hover"; uid: string } & HoverOptions)
  | { action: "bounding-box"; uid: string }
  | { action: "value"; uid: string }
  | { action: "editor-value"; uid: string };

export class DomLocator {
  constructor(
    private tabId: number,
    private frameId?: number,
  ) {}

  async click(uid: string, options?: ClickOptions): Promise<DomActionResponse> {
    return this.executeInPage({ action: "click", uid, ...options });
  }

  async fill(uid: string, options: FillOptions): Promise<DomActionResponse> {
    return this.executeInPage({ action: "fill", uid, ...options });
  }

  async hover(uid: string, options?: HoverOptions): Promise<DomActionResponse> {
    return this.executeInPage({ action: "hover", uid, ...options });
  }

  async boundingBox(
    uid: string,
  ): Promise<DomActionResponse<BoundingBox | null>> {
    return this.executeInPage({ action: "bounding-box", uid });
  }

  async value(uid: string): Promise<DomActionResponse<string | null>> {
    return this.executeInPage({ action: "value", uid });
  }

  async editorValue(uid: string): Promise<DomActionResponse<string | null>> {
    return this.executeInPage({ action: "editor-value", uid });
  }

  private async executeInPage<T = void>(
    payload: DomActionPayload,
  ): Promise<DomActionResponse<T>> {
    if (typeof chrome === "undefined" || !chrome.scripting?.executeScript) {
      return { success: false, error: "chrome.scripting API unavailable." };
    }

    const target: chrome.scripting.InjectionTarget =
      typeof this.frameId === "number"
        ? { tabId: this.tabId, frameIds: [this.frameId] }
        : { tabId: this.tabId };
    const results = await chrome.scripting.executeScript({
      target,
      func: runDomAction,
      args: [payload],
    });

    const [injectionResult] = results;
    const response =
      (injectionResult?.result as DomActionResponse<T> | undefined) ?? null;
    return response || { success: false, error: "No result from dom action." };
  }
}

/**
 * This function is injected into the user's page via chrome.scripting.executeScript.
 * All helper functions must be defined INSIDE this function to be available at runtime.
 */
function runDomAction(payload: DomActionPayload): DomActionResponse<any> {
  // Helper: escape CSS selector values
  const cssEscape = (value: string): string => {
    if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
      return CSS.escape(value);
    }
    return value.replace(/"/g, '\\"');
  };

  // Helper: query element by uid attribute (searches open Shadow DOM and same-origin iframes recursively)
  const queryByUid = (uid: string): Element | null => {
    const cleanUid = uid.trim().replace(/^uid=/i, "");
    const selector = `[data-aipex-nodeid="${cssEscape(cleanUid)}"]`;

    const searchInRoot = (root: Document | ShadowRoot): Element | null => {
      const direct = root.querySelector(selector);
      if (direct) return direct;

      // Search open shadow roots
      const all = root.querySelectorAll("*");
      for (const el of all) {
        if (el.shadowRoot) {
          const inShadow = searchInRoot(el.shadowRoot);
          if (inShadow) return inShadow;
        }
      }

      // Search same-origin iframes
      const iframes = root.querySelectorAll("iframe");
      for (const iframe of iframes) {
        try {
          const frameDoc = iframe.contentDocument;
          if (!frameDoc) continue;
          const inFrame = searchInRoot(frameDoc);
          if (inFrame) return inFrame;
        } catch {
          // Cross-origin iframe, skip
        }
      }
      return null;
    };

    return searchInRoot(document);
  };

  // Helper: apply highlight effect to element
  const applyHighlight = (element: HTMLElement): void => {
    const highlightKey = "__aipexHighlightOriginal";
    const timeoutKey = "__aipexHighlightTimeoutId";
    const htmlTarget = element as HTMLElement & {
      [highlightKey]?: {
        outline: string;
        outlineOffset: string;
        boxShadow: string;
        transition: string;
      };
      [timeoutKey]?: number;
    };

    if (htmlTarget[timeoutKey]) {
      window.clearTimeout(htmlTarget[timeoutKey]);
    }

    if (!htmlTarget[highlightKey]) {
      htmlTarget[highlightKey] = {
        outline: htmlTarget.style.outline,
        outlineOffset: htmlTarget.style.outlineOffset,
        boxShadow: htmlTarget.style.boxShadow,
        transition: htmlTarget.style.transition,
      };
    }

    htmlTarget.setAttribute("data-aipex-highlighted", "true");
    htmlTarget.style.outline = "3px solid #3b82f6";
    htmlTarget.style.outlineOffset = "2px";
    htmlTarget.style.boxShadow =
      "0 0 0 4px rgba(59, 130, 246, 0.2), 0 0 20px rgba(59, 130, 246, 0.4)";
    htmlTarget.style.transition = "all 0.2s ease-in-out";

    htmlTarget[timeoutKey] = window.setTimeout(() => {
      const original = htmlTarget[highlightKey];
      if (original) {
        htmlTarget.style.outline = original.outline;
        htmlTarget.style.outlineOffset = original.outlineOffset;
        htmlTarget.style.boxShadow = original.boxShadow;
        htmlTarget.style.transition = original.transition;
        delete htmlTarget[highlightKey];
      }
      htmlTarget.removeAttribute("data-aipex-highlighted");
      delete htmlTarget[timeoutKey];
    }, 1200);
  };

  // Helper: check if element is HTMLElement (works across iframe boundaries)
  const isHTMLElement = (el: Element): el is HTMLElement => {
    // Use duck typing because instanceof fails across iframe boundaries
    return (
      el &&
      typeof (el as HTMLElement).style !== "undefined" &&
      typeof (el as HTMLElement).click === "function"
    );
  };

  // Helper: check if element is input element (works across iframe boundaries)
  const isInputElement = (el: Element): el is HTMLInputElement => {
    return (
      el &&
      el.tagName?.toLowerCase() === "input" &&
      "value" in el &&
      typeof (el as HTMLInputElement).value === "string"
    );
  };

  // Helper: check if element is textarea element (works across iframe boundaries)
  const isTextAreaElement = (el: Element): el is HTMLTextAreaElement => {
    return (
      el &&
      el.tagName?.toLowerCase() === "textarea" &&
      "value" in el &&
      typeof (el as HTMLTextAreaElement).value === "string"
    );
  };

  // Helper: check if element is contenteditable (works across iframe boundaries)
  const isContentEditable = (el: Element): boolean => {
    return isHTMLElement(el) && el.isContentEditable === true;
  };

  // Helper: prepare element (scroll into view, optionally highlight)
  const prepareElement = (
    element: Element,
    options?: { highlight?: boolean; scroll?: boolean },
  ): void => {
    if (!isHTMLElement(element)) return;
    if (options?.scroll !== false) {
      element.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: "smooth",
      });
    }
    if (options?.highlight !== false) {
      applyHighlight(element);
    }
  };

  // Action: click element
  const clickElement = (
    element: Element,
    options: { count?: number; highlight?: boolean; scroll?: boolean },
  ): DomActionResponse => {
    if (!isHTMLElement(element)) {
      return { success: false, error: "Target is not an HTMLElement." };
    }

    prepareElement(element, options);

    const count = options.count ?? 1;
    for (let i = 0; i < count; i++) {
      element.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
      element.dispatchEvent(
        new MouseEvent("mouseup", { bubbles: true, cancelable: true }),
      );
      element.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    }

    return { success: true };
  };

  // Action: fill element with value
  const fillElement = (
    element: Element,
    options: {
      value: string;
      commit?: boolean;
      highlight?: boolean;
      scroll?: boolean;
    },
  ): DomActionResponse => {
    if (element.tagName?.toLowerCase() === "select") {
      const select = element as HTMLSelectElement;
      const target = options.value.trim();
      const opts = Array.from(select.options);
      const match =
        opts.find((o) => o.value === target) ||
        opts.find((o) => (o.textContent || "").trim() === target) ||
        opts.find(
          (o) =>
            o.value.toLowerCase() === target.toLowerCase() ||
            (o.textContent || "").trim().toLowerCase() === target.toLowerCase(),
        );
      if (!match) {
        return {
          success: false,
          error: `No matching <option> found for "${options.value}".`,
        };
      }
      prepareElement(element, options);
      select.value = match.value;
      match.selected = true;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return { success: true };
    }

    if (!isInputElement(element) && !isTextAreaElement(element)) {
      // Check for contenteditable elements
      if (isContentEditable(element)) {
        prepareElement(element, options);
        (element as HTMLElement).focus();
        element.textContent = options.value;
        element.dispatchEvent(new Event("input", { bubbles: true }));
        return { success: true };
      }
      return { success: false, error: "Element is not an input or textarea." };
    }

    prepareElement(element, options);

    const win = element.ownerDocument?.defaultView || window;
    const proto = isTextAreaElement(element)
      ? win.HTMLTextAreaElement?.prototype
      : win.HTMLInputElement?.prototype;
    const setter = proto
      ? Object.getOwnPropertyDescriptor(proto, "value")?.set
      : undefined;

    element.dispatchEvent(new Event("focus", { bubbles: true }));
    if (setter) {
      setter.call(element, options.value);
    } else {
      element.value = options.value;
    }
    try {
      element.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          inputType: "insertText",
          data: options.value,
        }),
      );
    } catch {
      element.dispatchEvent(new Event("input", { bubbles: true }));
    }
    element.dispatchEvent(new Event("change", { bubbles: true }));

    if (options.commit !== false) {
      element.dispatchEvent(new Event("blur", { bubbles: true }));
    }

    return { success: true };
  };

  // Action: hover over element
  const hoverElement = (
    element: Element,
    options: { highlight?: boolean; scroll?: boolean },
  ): DomActionResponse => {
    if (!isHTMLElement(element)) {
      return { success: false, error: "Target is not an HTMLElement." };
    }

    prepareElement(element, options);

    element.dispatchEvent(
      new MouseEvent("mouseover", { bubbles: true, cancelable: true }),
    );
    element.dispatchEvent(
      new MouseEvent("mouseenter", { bubbles: true, cancelable: true }),
    );

    return { success: true };
  };

  // Action: get bounding box
  const getBoundingBox = (
    element: Element,
  ): DomActionResponse<{
    x: number;
    y: number;
    width: number;
    height: number;
  }> => {
    if (!isHTMLElement(element)) {
      return { success: false, error: "Target is not an HTMLElement." };
    }

    const rect = element.getBoundingClientRect();
    return {
      success: true,
      data: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      },
    };
  };

  // Action: get value
  const getValue = (element: Element): DomActionResponse<string> => {
    if (isInputElement(element) || isTextAreaElement(element)) {
      return { success: true, data: element.value };
    }
    return { success: false, error: "Element does not have a value property." };
  };

  // Action: get editor value (Monaco, CodeMirror, ACE, or standard inputs)
  const getEditorValue = (element: Element): DomActionResponse<string> => {
    // First try standard input/textarea
    if (isInputElement(element) || isTextAreaElement(element)) {
      return { success: true, data: element.value };
    }

    // Try Monaco Editor
    try {
      const monacoEditor = (element as any).__MONACO_EDITOR__;
      if (monacoEditor && typeof monacoEditor.getValue === "function") {
        return { success: true, data: monacoEditor.getValue() };
      }
    } catch (_e) {
      // Ignore
    }

    // Try CodeMirror
    try {
      const codeMirror = (element as any).CodeMirror;
      if (codeMirror && typeof codeMirror.getValue === "function") {
        return { success: true, data: codeMirror.getValue() };
      }
    } catch (_e) {
      // Ignore
    }

    // Try ACE Editor
    try {
      const aceEditor = (window as any).ace?.edit(element);
      if (aceEditor && typeof aceEditor.getValue === "function") {
        return { success: true, data: aceEditor.getValue() };
      }
    } catch (_e) {
      // Ignore
    }

    return {
      success: false,
      error: "Element is not a recognized editor or input.",
    };
  };

  // Main dispatcher
  try {
    const element = queryByUid(payload.uid);
    if (!element) {
      return {
        success: false,
        error: `Element with UID "${payload.uid}" not found. The page may have changed.`,
      };
    }

    switch (payload.action) {
      case "click":
        return clickElement(element, payload);
      case "fill":
        return fillElement(element, payload);
      case "hover":
        return hoverElement(element, payload);
      case "bounding-box":
        return getBoundingBox(element);
      case "value":
        return getValue(element);
      case "editor-value":
        return getEditorValue(element);
      default:
        return {
          success: false,
          error: `Unknown action: ${(payload as any).action}`,
        };
    }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Unknown error in DOM action",
    };
  }
}
