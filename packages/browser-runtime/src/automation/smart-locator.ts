import { CdpCommander } from "./cdp-commander";
import { debuggerManager } from "./debugger-manager";
import type { ElementHandle, Locator, TextSnapshotNode } from "./types";

type FrameTreeNode = {
  frame: { id: string };
  childFrames?: FrameTreeNode[];
};

type Rect = { x: number; y: number; width: number; height: number };

// Smart Locator implementation that uses node information to find elements
export class SmartLocator implements Locator {
  #cdpCommander: CdpCommander;
  #frameTreeInfo: {
    mainFrameId: string;
    parentByFrameId: Map<string, string | null>;
  } | null = null;
  #frameOwnerBackendNodeIdByFrameId = new Map<string, number>();
  constructor(
    private tabId: number,
    private node: TextSnapshotNode,
    private backendDOMNodeId: number,
  ) {
    this.#cdpCommander = new CdpCommander(tabId, node.sessionId);
  }

  async fill(
    value: string,
    options?: { typeMode?: "fast" | "keystrokes" },
  ): Promise<void> {
    const result = await this.executeInPage("fill", value, options);
    if (!result.success) {
      throw new Error(result.error || "Failed to fill element");
    }
  }

  async click(options: { count?: number } = {}): Promise<void> {
    const count = options.count || 1;
    const result = await this.executeInPage("click", count);
    if (!result.success) {
      throw new Error(result.error || "Failed to click element");
    }
  }

  async hover(): Promise<void> {
    const result = await this.executeInPage("hover");
    if (!result.success) {
      throw new Error(result.error || "Failed to hover element");
    }
  }

  /**
   * Get element bounding box (public method for external use)
   */
  async boundingBox(): Promise<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null> {
    try {
      const attached = await debuggerManager.safeAttachDebugger(this.tabId);
      if (!attached) return null;

      await this.ensureDOMEnabled();
      const box = await this.getElementBoundingBox();

      return box;
    } catch (_error) {
      return null;
    }
  }

  /**
   * Get editor value - supports Monaco Editor and standard inputs/textareas
   */
  async getEditorValue(): Promise<string | null> {
    try {
      const attached = await debuggerManager.safeAttachDebugger(this.tabId);
      if (!attached) return null;

      await this.ensureDOMEnabled();

      const remoteObject = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      if (!remoteObject?.object?.objectId) {
        return null;
      }

      const result = await this.#cdpCommander.sendCommand<{
        result?: { value?: string | null };
      }>("Runtime.callFunctionOn", {
        objectId: remoteObject.object.objectId,
        functionDeclaration: `function() {
          // Method 1: Try Monaco Editor
          const editorContainer = this.closest('.monaco-editor');
          if (editorContainer) {
            const editor = editorContainer.editor ||
                          editorContainer.__monaco_editor__ ||
                          editorContainer._editor;
            if (editor && typeof editor.getValue === 'function') {
              return editor.getValue();
            }
          }

          // Method 2: Try window.monaco.editor.getEditors()
          if (window.monaco && window.monaco.editor) {
            try {
              const editors = window.monaco.editor.getEditors();
              for (const editor of editors) {
                const domNode = editor.getDomNode();
                if (domNode && (domNode.contains(this) || domNode === this)) {
                  return editor.getValue();
                }
              }
            } catch (e) {
              // Ignore
            }
          }

          // Method 3: Try CodeMirror
          if (this.CodeMirror && typeof this.CodeMirror.getValue === 'function') {
            return this.CodeMirror.getValue();
          }

          const cmContainer = this.closest('.CodeMirror');
          if (cmContainer && cmContainer.CodeMirror) {
            return cmContainer.CodeMirror.getValue();
          }

          // Method 4: Try ACE Editor
          if (window.ace && this.closest('.ace_editor')) {
            try {
              const aceEditor = window.ace.edit(this);
              if (aceEditor) {
                return aceEditor.getValue();
              }
            } catch (e) {
              // Ignore
            }
          }

          // Method 5: Standard input/textarea
          if (this.value !== undefined) {
            return this.value;
          }

          // Method 6: contenteditable
          if (this.isContentEditable) {
            return this.textContent || this.innerText || '';
          }

          return null;
        }`,
        returnByValue: true,
      });

      return result?.result?.value || null;
    } catch (error) {
      console.error("❌ [SmartLocator] Failed to get editor value:", error);
      return null;
    }
  }

  dispose(): void {
    // Keep debugger warm across sequential calls (auto-detach timer handles cleanup)
    debuggerManager.safeDetachDebugger(this.tabId, false);
  }

  /**
   * Helper: Get element bounding box using CDP
   */
  private async getElementBoundingBox(): Promise<Rect | null> {
    try {
      const rect = await this.getTopLevelContentRectForBackendNode({
        backendNodeId: this.backendDOMNodeId,
        frameId: this.node.frameId,
      });

      if (!rect) {
        return null;
      }

      // Add temporary highlight on the element (in its own frame context)
      const isDev = Boolean(import.meta.env?.DEV);
      const remoteObject = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      const objectId = remoteObject?.object?.objectId;
      if (objectId) {
        await this.#cdpCommander
          .sendCommand("Runtime.callFunctionOn", {
            objectId,
            functionDeclaration: `function(isDev) {
              const el = this;
              if (!el || !el.style) return false;

              const originalStyles = {
                outline: el.style.outline,
                outlineOffset: el.style.outlineOffset,
                boxShadow: el.style.boxShadow,
                transition: el.style.transition,
              };

              if (!el.hasAttribute('data-aipex-highlighted')) {
                el.setAttribute('data-aipex-highlighted', 'true');
                el.style.outline = '3px solid #3b82f6';
                el.style.outlineOffset = '2px';
                el.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.2), 0 0 20px rgba(59, 130, 246, 0.4)';
                el.style.transition = 'all 0.2s ease-in-out';

                if (!isDev) {
                  setTimeout(() => {
                    el.removeAttribute('data-aipex-highlighted');
                    el.style.outline = originalStyles.outline;
                    el.style.outlineOffset = originalStyles.outlineOffset;
                    el.style.boxShadow = originalStyles.boxShadow;
                    el.style.transition = originalStyles.transition;
                  }, 10000);
                }
              }

              return true;
            }`,
            arguments: [{ value: isDev }],
            returnByValue: true,
          })
          .catch(() => {});

        await this.#cdpCommander
          .sendCommand("Runtime.releaseObject", { objectId })
          .catch(() => {});
      }

      return rect;
    } catch (_error) {
      return null;
    }
  }

  private async ensureFrameTreeInfo(): Promise<void> {
    if (this.#frameTreeInfo) {
      return;
    }

    const result = await this.#cdpCommander.sendCommand<{
      frameTree: FrameTreeNode;
    }>("Page.getFrameTree", {});

    const mainFrameId = result?.frameTree?.frame?.id;
    const parentByFrameId = new Map<string, string | null>();

    const walk = (node: FrameTreeNode, parentId: string | null): void => {
      const id = node.frame?.id;
      if (id) {
        parentByFrameId.set(id, parentId);
      }
      if (node.childFrames) {
        for (const child of node.childFrames) {
          walk(child, id ?? parentId);
        }
      }
    };

    if (result?.frameTree) {
      walk(result.frameTree, null);
    }

    this.#frameTreeInfo = {
      mainFrameId: mainFrameId || "",
      parentByFrameId,
    };
  }

  private async getFrameOwnerBackendNodeId(
    frameId: string,
  ): Promise<number | null> {
    const cached = this.#frameOwnerBackendNodeIdByFrameId.get(frameId);
    if (cached) {
      return cached;
    }

    try {
      const owner = await this.#cdpCommander.sendCommand<{
        backendNodeId?: number;
      }>("DOM.getFrameOwner", { frameId });
      if (owner?.backendNodeId) {
        this.#frameOwnerBackendNodeIdByFrameId.set(
          frameId,
          owner.backendNodeId,
        );
        return owner.backendNodeId;
      }
      return null;
    } catch {
      return null;
    }
  }

  private quadToRect(quad: number[]): Rect | null {
    if (!Array.isArray(quad) || quad.length < 8) {
      return null;
    }
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < 8; i += 2) {
      const x = quad[i];
      const y = quad[i + 1];
      if (typeof x !== "number" || typeof y !== "number") continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
      return null;
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  private unionRects(rects: Rect[]): Rect | null {
    if (rects.length === 0) {
      return null;
    }
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const r of rects) {
      minX = Math.min(minX, r.x);
      minY = Math.min(minY, r.y);
      maxX = Math.max(maxX, r.x + r.width);
      maxY = Math.max(maxY, r.y + r.height);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  private async getBackendNodeContentRect(
    backendNodeId: number,
  ): Promise<Rect | null> {
    try {
      const quadsResult = await this.#cdpCommander.sendCommand<{
        quads?: number[][];
      }>("DOM.getContentQuads", { backendNodeId });

      const quads = quadsResult?.quads || [];
      const rects = quads
        .map((quad) => this.quadToRect(quad))
        .filter((r): r is Rect => Boolean(r));
      const quadRect = this.unionRects(rects);
      if (quadRect) {
        return quadRect;
      }
    } catch {
      // fall through to getBoxModel
    }

    try {
      const boxResult = await this.#cdpCommander.sendCommand<{
        model?: { content?: number[] };
      }>("DOM.getBoxModel", { backendNodeId });
      const contentQuad = boxResult?.model?.content;
      if (contentQuad) {
        return this.quadToRect(contentQuad);
      }
      return null;
    } catch {
      return null;
    }
  }

  private async getTopLevelContentRectForBackendNode(params: {
    backendNodeId: number;
    frameId?: string;
  }): Promise<Rect | null> {
    const base = await this.getBackendNodeContentRect(params.backendNodeId);
    if (!base) {
      return null;
    }

    const frameId = params.frameId;
    if (!frameId) {
      return base;
    }

    const baseCenter = {
      x: base.x + base.width / 2,
      y: base.y + base.height / 2,
    };
    const baseIsCovered = await this.isCoveredAtPoint(baseCenter);
    if (!baseIsCovered) {
      return base;
    }

    await this.ensureFrameTreeInfo();
    const mainFrameId = this.#frameTreeInfo?.mainFrameId;
    const parentByFrameId = this.#frameTreeInfo?.parentByFrameId;
    if (!mainFrameId || !parentByFrameId) {
      return base;
    }

    if (frameId === mainFrameId) {
      return base;
    }

    let offsetX = 0;
    let offsetY = 0;
    let currentFrameId: string | null = frameId;
    while (currentFrameId && currentFrameId !== mainFrameId) {
      const ownerBackendNodeId =
        await this.getFrameOwnerBackendNodeId(currentFrameId);
      if (!ownerBackendNodeId) {
        break;
      }

      const ownerRect =
        await this.getBackendNodeContentRect(ownerBackendNodeId);
      if (!ownerRect) {
        break;
      }

      offsetX += ownerRect.x;
      offsetY += ownerRect.y;
      currentFrameId = parentByFrameId.get(currentFrameId) ?? null;
    }

    if (offsetX === 0 && offsetY === 0) {
      return base;
    }

    return {
      x: base.x + offsetX,
      y: base.y + offsetY,
      width: base.width,
      height: base.height,
    };
  }

  /**
   * Helper: Ensure DOM domain is enabled
   */
  private async ensureDOMEnabled(): Promise<void> {
    await this.#cdpCommander.sendCommand("DOM.enable", {});
  }

  /**
   * Helper: Resolve backendDOMNodeId to RemoteObject
   */
  private async resolveNodeToRemoteObject(
    backendDOMNodeId: number,
  ): Promise<any> {
    return this.#cdpCommander.sendCommand("DOM.resolveNode", {
      backendNodeId: backendDOMNodeId,
    });
  }

  /**
   * Helper: Scroll to element
   */
  private async scrollToElement(backendNodeId: number): Promise<void> {
    await this.#cdpCommander.sendCommand("DOM.scrollIntoViewIfNeeded", {
      backendNodeId,
    });
  }

  /**
   * Execute action using CDP (Chrome DevTools Protocol) for realistic interactions
   * Includes a global timeout to prevent indefinite hanging
   */
  private async executeInPage(
    action: string,
    ...args: any[]
  ): Promise<{ success: boolean; error?: string }> {
    // Global timeout for the entire operation (30 seconds)
    const GLOBAL_TIMEOUT = 30000;

    const timeoutPromise = new Promise<{ success: boolean; error: string }>(
      (resolve) => {
        setTimeout(() => {
          resolve({
            success: false,
            error: `Operation '${action}' timed out after ${GLOBAL_TIMEOUT}ms`,
          });
        }, GLOBAL_TIMEOUT);
      },
    );

    const operationPromise = this.executeInPageInternal(action, ...args);

    // Race between operation and timeout
    return Promise.race([operationPromise, timeoutPromise]);
  }

  /**
   * Internal implementation of executeInPage without timeout
   */
  private async executeInPageInternal(
    action: string,
    ...args: any[]
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Attach debugger and enable necessary domains
      const attached = await debuggerManager.safeAttachDebugger(this.tabId);
      if (!attached) {
        return { success: false, error: "Failed to attach debugger" };
      }

      // Enable DOM domain (Input domain doesn't need explicit enable)
      await this.ensureDOMEnabled();

      // Scroll best-effort: <option> and detached shadow nodes may reject scrollIntoViewIfNeeded
      try {
        await this.scrollToElement(this.backendDOMNodeId);
      } catch {
        try {
          const obj = await this.resolveNodeToRemoteObject(
            this.backendDOMNodeId,
          );
          const oid = obj?.object?.objectId;
          if (oid) {
            await this.#cdpCommander
              .sendCommand("Runtime.callFunctionOn", {
                objectId: oid,
                functionDeclaration:
                  "function(){ if (this && typeof this.scrollIntoView === 'function') this.scrollIntoView({ block: 'center', inline: 'center' }); }",
                returnByValue: true,
              })
              .catch(() => {});
            await this.#cdpCommander
              .sendCommand("Runtime.releaseObject", { objectId: oid })
              .catch(() => {});
          }
        } catch {
          // Non-fatal
        }
      }

      // Execute action based on type
      switch (action) {
        case "click":
          return await this.executeClickViaCDP(args[0] || 1);
        case "fill":
          return await this.executeFillViaCDP(args[0], args[1]);
        case "hover":
          return await this.executeHoverViaCDP();
        default:
          return { success: false, error: `Unknown action: ${action}` };
      }
    } catch (error) {
      return {
        success: false,
        error: `CDP execution error: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  private async getDomBoundingRect(): Promise<Rect | null> {
    try {
      const remoteObject = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      const objectId = remoteObject?.object?.objectId;
      if (!objectId) return null;
      const res = await this.#cdpCommander.sendCommand<{
        result?: { value?: Rect | null };
      }>("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function() {
          const el = this;
          if (!el) return null;
          if (typeof el.getBoundingClientRect === 'function') {
            const r = el.getBoundingClientRect();
            if (r && r.width > 0 && r.height > 0) {
              return { x: r.left, y: r.top, width: r.width, height: r.height };
            }
          }
          if (typeof el.getClientRects === 'function') {
            const rects = el.getClientRects();
            for (const r of rects) {
              if (r.width > 0 && r.height > 0) {
                return { x: r.left, y: r.top, width: r.width, height: r.height };
              }
            }
          }
          return null;
        }`,
        returnByValue: true,
      });
      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", { objectId })
        .catch(() => {});
      const val = res?.result?.value;
      if (
        val &&
        typeof val.x === "number" &&
        typeof val.y === "number" &&
        typeof val.width === "number" &&
        typeof val.height === "number" &&
        val.width > 0 &&
        val.height > 0
      ) {
        return val;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Execute click action using CDP
   */
  private async executeClickViaCDP(
    count: number = 1,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      let box = await this.getElementBoundingBox();
      if (!box || box.width === 0 || box.height === 0) {
        // Retry with DOM client rects (handles inline links, tree icons, and Shadow DOM)
        box = await this.getDomBoundingRect();
      }
      if (!box || box.width === 0 || box.height === 0) {
        // Degrade: click via JS on the resolved node instead of failing with zero-size
        return await this.clickViaJS(count);
      }

      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;

      for (let i = 0; i < count; i++) {
        // For OOPIFs, skip main-frame hit test and click directly inside session or JS fallback
        const isCovered = this.node.sessionId
          ? false
          : await this.isCoveredAtPoint({ x, y });
        if (isCovered) {
          const jsClick = await this.clickViaJS(1);
          if (!jsClick.success) {
            return jsClick;
          }
          continue;
        }

        await this.#cdpCommander.sendCommand("Input.dispatchMouseEvent", {
          type: "mousePressed",
          x,
          y,
          button: "left",
          clickCount: 1,
        });
        await new Promise((resolve) => setTimeout(resolve, 20));
        await this.#cdpCommander.sendCommand("Input.dispatchMouseEvent", {
          type: "mouseReleased",
          x,
          y,
          button: "left",
          clickCount: 1,
        });

        if (i < count - 1) {
          await new Promise((resolve) => setTimeout(resolve, 30));
        }
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Click failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  private async clickViaJS(
    count: number,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const remoteObject = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      const objectId = remoteObject?.object?.objectId;
      if (!objectId) {
        return { success: false, error: "Element not found" };
      }

      const res = await this.#cdpCommander.sendCommand<{
        result?: { value?: boolean };
      }>("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function(count) {
          const el = this;
          if (!el) return false;
          // Native <option> selection fallback
          if (el.tagName && el.tagName.toUpperCase() === 'OPTION' && el.parentElement && el.parentElement.tagName.toUpperCase() === 'SELECT') {
            const sel = el.parentElement;
            sel.value = el.value;
            el.selected = true;
            sel.dispatchEvent(new Event('input', { bubbles: true }));
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
          // Click ONCE per count (do NOT fire both MouseEvent('click') and el.click(), which double-toggles checkboxes)
          for (let i = 0; i < count; i++) {
            if (typeof el.click === 'function') {
              el.click();
            } else {
              el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
            }
          }
          return true;
        }`,
        arguments: [{ value: count }],
        returnByValue: true,
      });

      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", { objectId })
        .catch(() => {});

      if (res?.result?.value === false) {
        return { success: false, error: "Element not clickable" };
      }
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Click failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  private async isCoveredAtPoint(params: {
    x: number;
    y: number;
  }): Promise<boolean> {
    try {
      const expectedFrameId = this.node.frameId;

      const hit = await this.#cdpCommander.sendCommand<{
        backendNodeId: number;
        frameId: string;
      }>("DOM.getNodeForLocation", {
        x: Math.round(params.x),
        y: Math.round(params.y),
        includeUserAgentShadowDOM: true,
        ignorePointerEventsNone: true,
      });

      if (expectedFrameId && hit?.frameId && hit.frameId !== expectedFrameId) {
        return true;
      }

      // If we can resolve both nodes in the same frame, check containment
      const targetRemote = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      const targetObjectId = targetRemote?.object?.objectId;
      if (!targetObjectId) {
        return true;
      }

      const hitRemote = await this.resolveNodeToRemoteObject(hit.backendNodeId);
      const hitObjectId = hitRemote?.object?.objectId;
      if (!hitObjectId) {
        await this.#cdpCommander
          .sendCommand("Runtime.releaseObject", { objectId: targetObjectId })
          .catch(() => {});
        return false;
      }

      const contains = await this.#cdpCommander.sendCommand<{
        result?: { value?: boolean };
      }>("Runtime.callFunctionOn", {
        objectId: targetObjectId,
        functionDeclaration: `function(topEl) {
          if (!topEl) return false;
          let cur = topEl;
          while (cur) {
            if (this === cur) return true;
            if (this && typeof this.contains === 'function' && this.contains(cur)) {
              return true;
            }
            const root = typeof cur.getRootNode === 'function' ? cur.getRootNode() : null;
            cur = root && root.host ? root.host : null;
          }
          return false;
        }`,
        arguments: [{ objectId: hitObjectId }],
        returnByValue: true,
      });

      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", { objectId: hitObjectId })
        .catch(() => {});
      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", { objectId: targetObjectId })
        .catch(() => {});

      return contains?.result?.value !== true;
    } catch {
      // If we cannot reliably determine, prefer safety (covered => JS click fallback)
      return true;
    }
  }

  /**
   * Try to fill Monaco Editor using native API
   */
  private async tryFillMonaco(
    objectId: string,
    value: string,
  ): Promise<boolean> {
    try {
      const result = await this.#cdpCommander.sendCommand<{
        result?: { value?: boolean };
      }>("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function(value) {
          // Method 1: Check if element or ancestor has monaco-editor class
          const editorContainer = this.closest('.monaco-editor');
          if (editorContainer) {
            // Try to get editor instance from various possible properties
            const editor = editorContainer.editor ||
                          editorContainer.__monaco_editor__ ||
                          editorContainer._editor;
            if (editor && typeof editor.setValue === 'function') {
              editor.setValue(value);
              return true;
            }
          }

          // Method 2: If window.monaco exists, try to find editor by DOM node
          if (window.monaco && window.monaco.editor) {
            try {
              const editors = window.monaco.editor.getEditors();
              for (const editor of editors) {
                const domNode = editor.getDomNode();
                if (domNode && (domNode.contains(this) || domNode === this)) {
                  editor.setValue(value);
                  return true;
                }
              }
            } catch (e) {
              // monaco.editor.getEditors() might not exist in all versions
            }
          }

          // Method 3: Try to find Monaco instance on the element itself
          if (this._editor && typeof this._editor.setValue === 'function') {
            this._editor.setValue(value);
            return true;
          }

          return false;
        }`,
        arguments: [{ value }],
        returnByValue: true,
      });

      return result?.result?.value === true;
    } catch (error) {
      console.warn("Monaco fill attempt failed:", error);
      return false;
    }
  }

  /**
   * Fast native fill for standard <input>, <textarea>, and <select> elements.
   * Clears existing value 100% reliably in <2ms, normalizes date/time formats,
   * guards readonly inputs, and dispatches keydown/input/keyup/change for autocomplete widgets.
   */
  private async tryFastNativeFill(
    objectId: string,
    value: string,
  ): Promise<
    | { status: "filled" | "readonly" | "unsupported" }
    | { status: "select_not_found"; available: string[] }
  > {
    try {
      const result = await this.#cdpCommander.sendCommand<{
        result?: {
          value?:
            | { status: "filled" | "readonly" | "unsupported" }
            | { status: "select_not_found"; available: string[] };
        };
      }>("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function(value) {
          const el = this;
          if (!el || !el.tagName) return { status: "unsupported" };
          const tag = el.tagName.toUpperCase();

          if (tag === 'SELECT') {
            const target = String(value).trim();
            const opts = Array.from(el.options || []);
            const match =
              opts.find(o => o.value === target) ||
              opts.find(o => (o.textContent || '').trim() === target) ||
              opts.find(o => o.value.toLowerCase() === target.toLowerCase() || (o.textContent || '').trim().toLowerCase() === target.toLowerCase());
            if (!match) {
              const available = opts.slice(0, 15).map(o => {
                const lbl = (o.textContent || '').trim();
                return o.value === lbl ? o.value : lbl + ' [' + o.value + ']';
              });
              return { status: "select_not_found", available };
            }
            el.value = match.value;
            match.selected = true;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            if (el.value !== match.value) {
              return { status: "select_not_found", available: opts.slice(0, 15).map(o => o.value) };
            }
            return { status: "filled" };
          }

          if (tag === 'TEXTAREA') {
            if (el.readOnly) return { status: "readonly" };
            if (typeof el.focus === 'function') el.focus();
            const win = el.ownerDocument?.defaultView || window;
            const setter = Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value')?.set;
            if (setter) setter.call(el, value);
            else el.value = value;
            const lastKey = value ? value.slice(-1) : 'Backspace';
            el.dispatchEvent(new KeyboardEvent('keydown', { key: lastKey, bubbles: true }));
            try {
              el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
            } catch {
              el.dispatchEvent(new Event('input', { bubbles: true }));
            }
            el.dispatchEvent(new KeyboardEvent('keyup', { key: lastKey, bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            return { status: "filled" };
          }

          if (tag === 'INPUT') {
            const type = (el.type || 'text').toLowerCase();
            if (['checkbox', 'radio', 'file', 'button', 'submit', 'reset', 'image'].includes(type)) {
              return { status: "unsupported" };
            }
            // Skip Monaco/CodeMirror hidden textarea/inputs handled elsewhere
            if (el.closest && (el.closest('.monaco-editor') || el.closest('.CodeMirror') || el.closest('.ace_editor'))) {
              return { status: "unsupported" };
            }
            if (el.readOnly) return { status: "readonly" };

            let finalValue = String(value);
            if (type === 'date') {
              const m = finalValue.trim().match(/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})$/);
              if (m) {
                finalValue = m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
              }
            } else if (type === 'time') {
              const trimmed = finalValue.trim();
              const ampm = trimmed.match(/^(\\d{1,2}):(\\d{2})(?::(\\d{2}))?\\s*(AM|PM)$/i);
              if (ampm) {
                let h = parseInt(ampm[1], 10);
                const min = ampm[2];
                const mer = ampm[4].toUpperCase();
                if (mer === 'PM' && h < 12) h += 12;
                if (mer === 'AM' && h === 12) h = 0;
                finalValue = String(h).padStart(2, '0') + ':' + min;
              } else {
                const short24 = trimmed.match(/^(\\d):(\\d{2})$/);
                if (short24) {
                  finalValue = '0' + short24[1] + ':' + short24[2];
                }
              }
            }

            if (typeof el.focus === 'function') el.focus();
            const win = el.ownerDocument?.defaultView || window;
            const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')?.set;
            if (setter) setter.call(el, finalValue);
            else el.value = finalValue;
            const lastKey = finalValue ? finalValue.slice(-1) : 'Backspace';
            el.dispatchEvent(new KeyboardEvent('keydown', { key: lastKey, bubbles: true }));
            try {
              el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: finalValue }));
            } catch {
              el.dispatchEvent(new Event('input', { bubbles: true }));
            }
            el.dispatchEvent(new KeyboardEvent('keyup', { key: lastKey, bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            return { status: "filled" };
          }

          return { status: "unsupported" };
        }`,
        arguments: [{ value }],
        returnByValue: true,
      });
      const val = result?.result?.value;
      if (
        val?.status === "filled" ||
        val?.status === "readonly" ||
        val?.status === "select_not_found"
      ) {
        return val;
      }
      return { status: "unsupported" };
    } catch {
      return { status: "unsupported" };
    }
  }

  /**
   * Fill using select-all + replace strategy (universal fallback for contenteditable / custom editors).
   * Passes commands: ["selectAll"] so macOS Chromium Blink properly replaces existing text.
   */
  private async fillUsingSelectAll(
    value: string,
    objectId?: string | null,
    dispatchKeyEvents: boolean = false,
  ): Promise<void> {
    await this.#cdpCommander.sendCommand("DOM.focus", {
      backendNodeId: this.backendDOMNodeId,
    });

    // Clear / select via DOM Selection first (works cleanly across contenteditable & macOS)
    if (objectId) {
      await this.#cdpCommander
        .sendCommand("Runtime.callFunctionOn", {
          objectId,
          functionDeclaration: `function() {
            try {
              if (typeof this.select === 'function') {
                this.select();
                return true;
              }
              if (this.isContentEditable) {
                const range = document.createRange();
                range.selectNodeContents(this);
                const sel = window.getSelection();
                sel?.removeAllRanges();
                sel?.addRange(range);
                return true;
              }
            } catch {}
            return false;
          }`,
          returnByValue: true,
        })
        .catch(() => {});
    }

    const platformResult = await this.#cdpCommander.sendCommand<{
      result?: { value?: boolean };
    }>("Runtime.evaluate", {
      expression: 'navigator.platform.toUpperCase().indexOf("MAC") >= 0',
      returnByValue: true,
    });
    const isMac = platformResult?.result?.value === true;
    const modifiers = isMac ? 8 : 2;

    await this.#cdpCommander.sendCommand("Input.dispatchKeyEvent", {
      type: "keyDown",
      modifiers,
      key: "a",
      code: "KeyA",
      windowsVirtualKeyCode: 65,
      commands: ["selectAll"],
    });
    await this.#cdpCommander.sendCommand("Input.dispatchKeyEvent", {
      type: "keyUp",
      modifiers: 0,
      key: "a",
      code: "KeyA",
      windowsVirtualKeyCode: 65,
    });

    if (value.length === 0) {
      await this.#cdpCommander.sendCommand("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Backspace",
        code: "Backspace",
        windowsVirtualKeyCode: 8,
      });
      await this.#cdpCommander.sendCommand("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "Backspace",
        code: "Backspace",
        windowsVirtualKeyCode: 8,
      });
    } else {
      await this.#cdpCommander.sendCommand("Input.insertText", { text: value });
    }

    const remoteObject = await this.resolveNodeToRemoteObject(
      this.backendDOMNodeId,
    );
    if (remoteObject?.object?.objectId) {
      await this.#cdpCommander.sendCommand("Runtime.callFunctionOn", {
        objectId: remoteObject.object.objectId,
        functionDeclaration: `function(dispatchKeys, val) {
          const lastKey = val ? String(val).slice(-1) : 'Backspace';
          if (dispatchKeys) {
            this.dispatchEvent(new KeyboardEvent('keydown', { key: lastKey, bubbles: true }));
          }
          this.dispatchEvent(new Event('input', { bubbles: true }));
          if (dispatchKeys) {
            this.dispatchEvent(new KeyboardEvent('keyup', { key: lastKey, bubbles: true }));
          }
          this.dispatchEvent(new Event('change', { bubbles: true }));
          if (!dispatchKeys) {
            this.dispatchEvent(new Event('blur', { bubbles: true }));
          }
        }`,
        arguments: [{ value: dispatchKeyEvents }, { value }],
      });
      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", {
          objectId: remoteObject.object.objectId,
        })
        .catch(() => {});
    }
  }

  /**
   * Execute fill action using CDP with fast native setter, Monaco detection, and macOS-safe fallback
   */
  private async executeFillViaCDP(
    value: string,
    options?: { typeMode?: "fast" | "keystrokes" },
  ): Promise<{ success: boolean; error?: string }> {
    let objectId: string | null = null;
    const typeMode = options?.typeMode ?? "fast";

    try {
      const remoteObject = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      if (!remoteObject?.object?.objectId) {
        throw new Error("Failed to resolve element");
      }
      objectId = remoteObject.object.objectId;

      if (typeMode !== "keystrokes") {
        // Fast path 1: Standard <input>, <textarea>, <select> (clears old value, <2ms, wakes autocomplete)
        const nativeResult = await this.tryFastNativeFill(objectId!, value);
        if (nativeResult.status === "filled") {
          await this.#cdpCommander
            .sendCommand("Runtime.releaseObject", { objectId: objectId! })
            .catch(() => {});
          return { success: true };
        }
        if (nativeResult.status === "select_not_found") {
          await this.#cdpCommander
            .sendCommand("Runtime.releaseObject", { objectId: objectId! })
            .catch(() => {});
          return {
            success: false,
            error: `Option "${value}" not found in <select>. Available options: ${nativeResult.available.join(", ")}`,
          };
        }
        if (nativeResult.status === "readonly") {
          await this.#cdpCommander
            .sendCommand("Runtime.releaseObject", { objectId: objectId! })
            .catch(() => {});
          objectId = null;
          await this.executeClickViaCDP(1).catch(() => {});
          return { success: false, error: "READONLY_INPUT_CLICKED" };
        }

        // Fast path 2: Monaco Editor native API
        const monacoSuccess = await this.tryFillMonaco(objectId!, value);
        if (monacoSuccess) {
          await this.#cdpCommander
            .sendCommand("Runtime.releaseObject", { objectId: objectId! })
            .catch(() => {});
          return { success: true };
        }
      } else {
        // Enforce readonly & <select> guards even in keystrokes mode
        const elMeta = await this.#cdpCommander
          .sendCommand<{
            result?: { value?: { readOnly?: boolean; tagName?: string } };
          }>("Runtime.callFunctionOn", {
            objectId: objectId!,
            functionDeclaration:
              "function() { return { readOnly: Boolean(this && this.readOnly), tagName: this && this.tagName ? this.tagName.toUpperCase() : '' }; }",
            returnByValue: true,
          })
          .catch(() => undefined);
        if (elMeta?.result?.value?.tagName === "SELECT") {
          const selectResult = await this.tryFastNativeFill(objectId!, value);
          await this.#cdpCommander
            .sendCommand("Runtime.releaseObject", { objectId: objectId! })
            .catch(() => {});
          if (selectResult.status === "filled") {
            return { success: true };
          }
          if (selectResult.status === "select_not_found") {
            return {
              success: false,
              error: `Option "${value}" not found in <select>. Available options: ${selectResult.available.join(", ")}`,
            };
          }
          return {
            success: false,
            error: `Failed to select option "${value}" in <select>`,
          };
        }
        if (elMeta?.result?.value?.readOnly === true) {
          await this.#cdpCommander
            .sendCommand("Runtime.releaseObject", { objectId: objectId! })
            .catch(() => {});
          objectId = null;
          await this.executeClickViaCDP(1).catch(() => {});
          return { success: false, error: "READONLY_INPUT_CLICKED" };
        }
      }

      // Fallback / keystrokes mode: macOS-safe select-all + insertText
      await this.fillUsingSelectAll(value, objectId, typeMode === "keystrokes");
      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", { objectId: objectId! })
        .catch(() => {});

      return { success: true };
    } catch (error) {
      if (objectId) {
        await this.#cdpCommander
          .sendCommand("Runtime.releaseObject", { objectId })
          .catch(() => {});
      }

      return {
        success: false,
        error: `Fill failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  /**
   * Execute hover action using CDP
   */
  private async executeHoverViaCDP(): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      const box = await this.getElementBoundingBox();
      if (!box) {
        // Degrade: dispatch hover-ish events via JS
        return await this.hoverViaJS();
      }
      if (box.width === 0 || box.height === 0) {
        return {
          success: false,
          error: "Element not visible or has zero size",
        };
      }

      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;

      await this.#cdpCommander.sendCommand("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x,
        y,
      });

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Hover failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  private async hoverViaJS(): Promise<{ success: boolean; error?: string }> {
    try {
      const remoteObject = await this.resolveNodeToRemoteObject(
        this.backendDOMNodeId,
      );
      const objectId = remoteObject?.object?.objectId;
      if (!objectId) {
        return { success: false, error: "Element not found" };
      }

      await this.#cdpCommander.sendCommand("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration: `function() {
          const el = this;
          if (!el) return false;
          try {
            el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window }));
            el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false, cancelable: true, view: window }));
            el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true, view: window }));
          } catch {}
          return true;
        }`,
        returnByValue: true,
      });

      await this.#cdpCommander
        .sendCommand("Runtime.releaseObject", { objectId })
        .catch(() => {});

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: `Hover failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }
}

// Smart ElementHandle implementation
export class SmartElementHandle implements ElementHandle {
  private locator: Locator;

  constructor(tabId: number, node: TextSnapshotNode, backendDOMNodeId: number) {
    this.locator = new SmartLocator(tabId, node, backendDOMNodeId);
  }

  asLocator(): Locator {
    return this.locator;
  }

  dispose(): void {
    this.locator.dispose();
  }
}
