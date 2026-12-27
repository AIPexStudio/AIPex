/**
 * Iframe Manager
 *
 * Handles same-origin and cross-origin (OOPIF) iframe accessibility tree merging
 * for snapshot generation.
 */

import { CdpCommander } from "./cdp-commander";
import type { AccessibilityTree, AXNode } from "./types";

interface FrameTreeNode {
  frame: {
    id: string;
    url?: string;
  };
  childFrames?: FrameTreeNode[];
}

interface AttachedTargetInfo {
  sessionId: string;
  targetInfo: {
    targetId: string;
    type: string;
    url?: string;
  };
}

/**
 * Manages iframe accessibility tree merging (same-origin + cross-origin OOPIFs)
 */
export class IframeManager {
  /**
   * Build a map of backendDOMNodeId -> frameId for all frames in the frame tree
   */
  private async buildIframeMap(
    cdpCommander: CdpCommander,
  ): Promise<{ iframeMap: Map<number, string>; childFrameIds: string[] }> {
    const iframeMap = new Map<number, string>();
    const childFrameIds: string[] = [];

    try {
      await cdpCommander.sendCommand("Page.enable", {});

      const frameTree = await cdpCommander.sendCommand<{
        frameTree: FrameTreeNode;
      }>("Page.getFrameTree", {});

      if (!frameTree?.frameTree) {
        return { iframeMap, childFrameIds };
      }

      const mainFrameId = frameTree.frameTree.frame?.id;

      await cdpCommander.sendCommand("DOM.enable", {});
      await cdpCommander.sendCommand("DOM.getDocument", { depth: 0 });

      const collectFrames = async (node: FrameTreeNode): Promise<void> => {
        const frameId = node.frame?.id;
        if (frameId && frameId !== mainFrameId) {
          childFrameIds.push(frameId);
          try {
            const frameOwner = await cdpCommander.sendCommand<{
              backendNodeId?: number;
            }>("DOM.getFrameOwner", { frameId });

            if (frameOwner?.backendNodeId) {
              iframeMap.set(frameOwner.backendNodeId, frameId);
            }
          } catch {
            // Inaccessible or detached frame - skip owner map
          }
        }

        if (node.childFrames) {
          for (const childFrame of node.childFrames) {
            await collectFrames(childFrame);
          }
        }
      };

      await collectFrames(frameTree.frameTree);
    } catch (error) {
      console.error("❌ [DEBUG] Error building iframe map:", error);
    } finally {
      try {
        await cdpCommander.sendCommand("DOM.disable", {});
      } catch {}
      try {
        await cdpCommander.sendCommand("Page.disable", {});
      } catch {}
    }

    return { iframeMap, childFrameIds };
  }

  /**
   * Discover cross-origin iframe targets (OOPIFs) using Target.setAutoAttach (flatten: true)
   */
  private async discoverOopifSessions(
    cdpCommander: CdpCommander,
  ): Promise<AttachedTargetInfo[]> {
    const attached: AttachedTargetInfo[] = [];
    const seenSessionIds = new Set<string>();
    const chromeApi = (globalThis as any).chrome as typeof chrome | undefined;

    if (!chromeApi?.debugger?.onEvent) {
      return attached;
    }

    const onEvent = (
      source: chrome.debugger.Debuggee,
      method: string,
      params?: any,
    ) => {
      if (source.tabId !== cdpCommander.tabId) return;
      if (
        method === "Target.attachedToTarget" &&
        params?.sessionId &&
        params?.targetInfo?.type === "iframe"
      ) {
        if (!seenSessionIds.has(params.sessionId)) {
          seenSessionIds.add(params.sessionId);
          attached.push({
            sessionId: params.sessionId,
            targetInfo: params.targetInfo,
          });
        }
      }
    };

    try {
      chromeApi.debugger.onEvent.addListener(onEvent);
      await cdpCommander.sendCommand(
        "Target.setAutoAttach",
        {
          autoAttach: true,
          waitForDebuggerOnStart: false,
          flatten: true,
        },
        3000,
      );
      // Give Chromium a brief moment to emit Target.attachedToTarget for existing OOPIFs
      await new Promise((r) => setTimeout(r, 80));
    } catch (error) {
      console.warn("⚠️ [DEBUG] Target.setAutoAttach failed:", error);
    } finally {
      try {
        chromeApi.debugger.onEvent.removeListener(onEvent);
      } catch {}
    }

    return attached;
  }

  /**
   * Get accessibility tree for a specific frame
   */
  private async getFrameAccessibilityTree(
    cdpCommander: CdpCommander,
    frameId?: string,
  ): Promise<AccessibilityTree | null> {
    try {
      const result = await cdpCommander.sendCommand<AccessibilityTree>(
        "Accessibility.getFullAXTree",
        frameId ? { frameId } : {},
      );
      return result;
    } catch (error) {
      console.warn(
        `⚠️ [DEBUG] Failed to get accessibility tree for frame ${frameId || "oopif"}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Prefix nodeIds in a tree to avoid conflicts when merging
   */
  private prefixNodeIds(
    nodes: AXNode[],
    prefix: string,
    sessionId?: string,
  ): { nodes: AXNode[]; nodeIdMap: Map<string, string> } {
    const nodeIdMap = new Map<string, string>();
    const prefixedNodes: AXNode[] = [];

    for (const node of nodes) {
      const originalId = node.nodeId;
      const prefixedId = `${prefix}:${originalId}`;
      nodeIdMap.set(originalId, prefixedId);

      const prefixedNode: AXNode = {
        ...node,
        nodeId: prefixedId,
        parentId: node.parentId ? `${prefix}:${node.parentId}` : undefined,
        childIds: node.childIds?.map((id) => `${prefix}:${id}`),
        frameId: node.frameId || prefix,
        sessionId: sessionId || node.sessionId,
      };

      prefixedNodes.push(prefixedNode);
    }

    return { nodes: prefixedNodes, nodeIdMap };
  }

  private attachSubtree(
    mainTree: AccessibilityTree,
    nodeMap: Map<string, AXNode>,
    parentNode: AXNode,
    iframeTree: AccessibilityTree,
    prefix: string,
    sessionId?: string,
  ): boolean {
    if (!iframeTree?.nodes || iframeTree.nodes.length === 0) {
      return false;
    }
    const { nodes: prefixedNodes } = this.prefixNodeIds(
      iframeTree.nodes,
      prefix,
      sessionId,
    );
    const iframeRoot = prefixedNodes.find((n) => !n.parentId);
    if (!iframeRoot) {
      return false;
    }

    mainTree.nodes.push(...prefixedNodes);
    for (const node of prefixedNodes) {
      nodeMap.set(node.nodeId, node);
    }

    if (!parentNode.childIds) {
      parentNode.childIds = [];
    }
    parentNode.childIds.push(iframeRoot.nodeId);
    iframeRoot.parentId = parentNode.nodeId;
    return true;
  }

  /**
   * Populate iframe snapshots recursively (same-origin + cross-origin OOPIFs)
   */
  async populateIframes(
    cdpCommander: CdpCommander,
    mainTree: AccessibilityTree,
  ): Promise<AccessibilityTree> {
    const { iframeMap, childFrameIds } =
      await this.buildIframeMap(cdpCommander);
    const oopifSessions = await this.discoverOopifSessions(cdpCommander);

    if (
      iframeMap.size === 0 &&
      childFrameIds.length === 0 &&
      oopifSessions.length === 0
    ) {
      return mainTree;
    }

    const nodeMap = new Map<string, AXNode>();
    for (const node of mainTree.nodes) {
      nodeMap.set(node.nodeId, node);
    }

    const rootNode = mainTree.nodes.find((n) => !n.parentId);
    if (!rootNode) {
      return mainTree;
    }

    const processedFrames = new Set<string>();
    const visitedNodeIds = new Set<string>();
    const emptyIframeNodes: AXNode[] = [];

    // Collect and populate same-origin iframes mapped by backendDOMNodeId
    const populateRecursive = async (axNode: AXNode): Promise<void> => {
      if (visitedNodeIds.has(axNode.nodeId)) return;
      visitedNodeIds.add(axNode.nodeId);

      const role = (axNode.role?.value || "").toLowerCase();
      const isIframe = role === "iframe";

      if (isIframe) {
        let attached = false;
        if (axNode.backendDOMNodeId) {
          const frameId = iframeMap.get(axNode.backendDOMNodeId);
          if (frameId && !processedFrames.has(frameId)) {
            const iframeTree = await this.getFrameAccessibilityTree(
              cdpCommander,
              frameId,
            );
            if (iframeTree) {
              attached = this.attachSubtree(
                mainTree,
                nodeMap,
                axNode,
                iframeTree,
                frameId,
              );
              if (attached) processedFrames.add(frameId);
            }
          }
        }
        if (!attached) {
          emptyIframeNodes.push(axNode);
        }
      }

      if (axNode.childIds) {
        for (const childId of [...axNode.childIds]) {
          const childNode = nodeMap.get(childId);
          if (childNode) {
            await populateRecursive(childNode);
          }
        }
      }
    };

    await populateRecursive(rootNode);

    // Fallback: attach any unattached same-origin child frames
    for (const frameId of childFrameIds) {
      if (processedFrames.has(frameId)) continue;
      const iframeTree = await this.getFrameAccessibilityTree(
        cdpCommander,
        frameId,
      );
      if (iframeTree?.nodes?.length) {
        const parentTarget = emptyIframeNodes.shift() || rootNode;
        if (
          this.attachSubtree(
            mainTree,
            nodeMap,
            parentTarget,
            iframeTree,
            frameId,
          )
        ) {
          processedFrames.add(frameId);
        }
      }
    }

    // Attach cross-origin OOPIFs via flattened CDP child sessions
    for (const oopif of oopifSessions) {
      const targetId = oopif.targetInfo.targetId;
      if (processedFrames.has(targetId)) continue;
      const oopifCommander = new CdpCommander(
        cdpCommander.tabId,
        oopif.sessionId,
      );
      try {
        await oopifCommander.sendCommand("Accessibility.enable", {}, 3000);
        const oopifTree = await this.getFrameAccessibilityTree(oopifCommander);
        if (oopifTree?.nodes?.length) {
          const parentTarget = emptyIframeNodes.shift() || rootNode;
          if (
            this.attachSubtree(
              mainTree,
              nodeMap,
              parentTarget,
              oopifTree,
              targetId,
              oopif.sessionId,
            )
          ) {
            processedFrames.add(targetId);
          }
        }
      } catch (err) {
        console.warn(`⚠️ [DEBUG] Failed to populate OOPIF ${targetId}:`, err);
      }
    }

    return mainTree;
  }
}

export const iframeManager = new IframeManager();
