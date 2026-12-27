import { tool } from "@aipexstudio/aipex-core";
import { z } from "zod";
import { CdpCommander } from "../../../automation/cdp-commander";
import { debuggerManager } from "../../../automation/debugger-manager";
import * as snapshotProvider from "../../../automation/snapshot-provider";

function isFileInputNode(node?: {
  nodeName?: string;
  attributes?: string[];
}): boolean {
  if (!node || node.nodeName?.toUpperCase() !== "INPUT") return false;
  const attrs = node.attributes ?? [];
  for (let i = 0; i + 1 < attrs.length; i += 2) {
    if (attrs[i]?.toLowerCase() === "type") {
      return attrs[i + 1]?.toLowerCase() === "file";
    }
  }
  return false;
}

interface ResolvedFileInput {
  cdp: CdpCommander;
  nodeId?: number;
  backendNodeId?: number;
  error?: string;
}

/**
 * Resolve the target file input element on the page.
 *
 * Strategy:
 * 1. If uid provided:
 *    a) Primary: look up backendDOMNodeId from snapshotProvider (works on >300-node
 *       pages without data-aipex-nodeid DOM stamping and inside cross-origin iframes).
 *    b) Secondary: query [data-aipex-nodeid="..."] on the DOM.
 *    c) NEVER silently fall back to input_index=0 when an explicit uid cannot be resolved.
 * 2. Only when uid is omitted: CSS querySelectorAll('input[type=file]')[inputIndex].
 */
async function resolveFileInput(
  tabId: number,
  cdp: CdpCommander,
  rootNodeId: number,
  uid: string | undefined,
  inputIndex: number,
): Promise<ResolvedFileInput> {
  const cleanUid = uid?.trim().replace(/^uid=/i, "") ?? "";

  if (cleanUid) {
    const snapNode = snapshotProvider.getNodeByUid(tabId, cleanUid);
    if (snapNode?.backendDOMNodeId) {
      const targetCdp = snapNode.sessionId
        ? new CdpCommander(tabId, snapNode.sessionId)
        : cdp;
      if (snapNode.sessionId) {
        await targetCdp.sendCommand("DOM.enable", {});
      }
      const desc = await targetCdp.sendCommand<{
        node?: { nodeName?: string; attributes?: string[] };
      }>("DOM.describeNode", { backendNodeId: snapNode.backendDOMNodeId });
      if (!isFileInputNode(desc?.node)) {
        return {
          cdp: targetCdp,
          error: `Element UID "${cleanUid}" is not an <input type="file"> element.`,
        };
      }
      return { cdp: targetCdp, backendNodeId: snapNode.backendDOMNodeId };
    }

    const esc = cleanUid.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const result = await cdp.sendCommand<{ nodeId: number }>(
      "DOM.querySelector",
      {
        nodeId: rootNodeId,
        selector: `[data-aipex-nodeid="${esc}"]`,
      },
    );
    if (result.nodeId) {
      const desc = await cdp.sendCommand<{
        node?: { nodeName?: string; attributes?: string[] };
      }>("DOM.describeNode", { nodeId: result.nodeId });
      if (!isFileInputNode(desc?.node)) {
        return {
          cdp,
          error: `Element UID "${cleanUid}" is not an <input type="file"> element.`,
        };
      }
      return { cdp, nodeId: result.nodeId };
    }

    return {
      cdp,
      error: `File input UID "${cleanUid}" not found in current snapshot or DOM. Run search_elements again, or omit uid and pass input_index.`,
    };
  }

  if (inputIndex < 0) {
    return {
      cdp,
      error: `Invalid input_index ${inputIndex} — must be >= 0`,
    };
  }

  const result = await cdp.sendCommand<{ nodeIds: number[] }>(
    "DOM.querySelectorAll",
    { nodeId: rootNodeId, selector: "input[type=file]" },
  );
  const nodeIds = result.nodeIds ?? [];
  if (nodeIds.length === 0) {
    return {
      cdp,
      error: 'No <input type="file"> found on this page',
    };
  }
  if (inputIndex >= nodeIds.length) {
    return {
      cdp,
      error: `input_index ${inputIndex} out of range — page has ${nodeIds.length} file input(s)`,
    };
  }
  return { cdp, nodeId: nodeIds[inputIndex]! };
}

export const uploadFileToInputTool = tool({
  name: "upload_file_to_input",
  description: `Upload a file to a file input element (<input type="file">) on the page using a local file path.

Uses Chrome DevTools Protocol to set the file directly — no file content is read into memory.

WORKFLOW:
1. Provide the tabId and a local file_path
2. Pass uid from search_elements (works on large pages and cross-origin iframes). An explicit uid never falls back to input_index=0 if stale or missing.
3. If omitting uid on a page with multiple file inputs, pass input_index (0 = first)

NOTE: Most websites hide the actual <input type="file"> behind a styled button. This tool handles both visible and hidden file inputs automatically.

AFTER UPLOAD: take a screenshot to verify the file was accepted, then proceed to submit the form.`,
  parameters: z.object({
    tabId: z
      .number()
      .describe("The ID of the tab containing the file input element"),
    file_path: z
      .string()
      .describe(
        "Absolute local file path to upload (e.g. '/Users/me/resume.pdf'). " +
          "Chrome reads the file natively via CDP — no file content is sent to the AI.",
      ),
    uid: z
      .string()
      .optional()
      .describe(
        "UID of the <input type='file'> element from the page snapshot. " +
          "If provided and not found (or not a file input), fails immediately rather than falling back to input_index=0.",
      ),
    input_index: z
      .number()
      .optional()
      .describe(
        "0-based index to select which file input to target when uid is omitted and the page has multiple file inputs. Defaults to 0.",
      ),
  }),
  execute: async ({ tabId, file_path, uid, input_index }) => {
    const inputIndex = input_index ?? 0;

    const attached = await debuggerManager.safeAttachDebugger(tabId);
    if (!attached) {
      return { success: false, message: "Failed to attach debugger to tab" };
    }

    const cdp = new CdpCommander(tabId);

    try {
      await cdp.sendCommand("DOM.enable", {});

      const { root } = (await cdp.sendCommand("DOM.getDocument", {
        depth: 0,
      })) as { root: { nodeId: number } };

      const resolved = await resolveFileInput(
        tabId,
        cdp,
        root.nodeId,
        uid,
        inputIndex,
      );

      if (!resolved.nodeId && !resolved.backendNodeId) {
        return {
          success: false,
          message: resolved.error ?? "File input element not found",
        };
      }

      if (resolved.backendNodeId) {
        await resolved.cdp.sendCommand("DOM.setFileInputFiles", {
          backendNodeId: resolved.backendNodeId,
          files: [file_path],
        });
      } else {
        await resolved.cdp.sendCommand("DOM.setFileInputFiles", {
          nodeId: resolved.nodeId!,
          files: [file_path],
        });
      }

      const filename = file_path.split(/[\\/]/).pop() ?? file_path;
      return {
        success: true,
        message: `File "${filename}" successfully uploaded to the file input element`,
        filename,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("No node") || msg.toLowerCase().includes("nodeid")) {
        return {
          success: false,
          message:
            "File input element not found. Use search_elements to verify the element exists.",
        };
      }
      if (
        msg.includes("File not found") ||
        msg.includes("ENOENT") ||
        msg.includes("no such file")
      ) {
        return {
          success: false,
          message: `Local file not found: ${file_path}`,
        };
      }
      return { success: false, message: `CDP error: ${msg}` };
    } finally {
      debuggerManager.safeDetachDebugger(tabId, false);
    }
  },
});
