import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  safeAttachDebuggerMock,
  safeDetachDebuggerMock,
  sendCommandMock,
  getNodeByUidMock,
} = vi.hoisted(() => ({
  safeAttachDebuggerMock: vi.fn(),
  safeDetachDebuggerMock: vi.fn(),
  sendCommandMock: vi.fn(),
  getNodeByUidMock: vi.fn(),
}));

vi.mock("../../../automation/debugger-manager", () => ({
  debuggerManager: {
    safeAttachDebugger: safeAttachDebuggerMock,
    safeDetachDebugger: safeDetachDebuggerMock,
  },
}));

vi.mock("../../../automation/cdp-commander", () => ({
  CdpCommander: class {
    sendCommand = sendCommandMock;
  },
}));

vi.mock("../../../automation/snapshot-provider", () => ({
  getNodeByUid: getNodeByUidMock,
}));

import { uploadFileToInputTool } from "./index";

describe("upload_file_to_input", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    safeAttachDebuggerMock.mockResolvedValue(true);
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.getDocument") {
        return { root: { nodeId: 1 } };
      }
      if (method === "DOM.enable") {
        return {};
      }
      return {};
    });
  });

  it("uploads via snapshot backendDOMNodeId on large pages without DOM stamping", async () => {
    getNodeByUidMock.mockReturnValue({
      id: "file-2",
      role: "button",
      children: [],
      backendDOMNodeId: 202,
    });
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.describeNode") {
        return {
          node: { nodeName: "INPUT", attributes: ["type", "file"] },
        };
      }
      return {};
    });

    const result = await uploadFileToInputTool.invoke(
      {} as any,
      JSON.stringify({
        tabId: 7,
        uid: "uid=file-2",
        file_path: "/tmp/doc.pdf",
      }),
    );

    const parsed = typeof result === "string" ? JSON.parse(result) : result;
    expect(parsed.success).toBe(true);
    expect(sendCommandMock).toHaveBeenCalledWith("DOM.setFileInputFiles", {
      backendNodeId: 202,
      files: ["/tmp/doc.pdf"],
    });
    expect(sendCommandMock).not.toHaveBeenCalledWith(
      "DOM.querySelectorAll",
      expect.anything(),
    );
    expect(safeDetachDebuggerMock).toHaveBeenCalledWith(7, false);
  });

  it("fails instead of falling back to input_index=0 when explicit uid is stale", async () => {
    getNodeByUidMock.mockReturnValue(null);
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelector") return { nodeId: 0 };
      if (method === "DOM.querySelectorAll") return { nodeIds: [11, 12] };
      return {};
    });

    const result = await uploadFileToInputTool.invoke(
      {} as any,
      JSON.stringify({
        tabId: 7,
        uid: "stale-uid",
        file_path: "/tmp/doc.pdf",
      }),
    );

    const parsed = typeof result === "string" ? JSON.parse(result) : result;
    expect(parsed.success).toBe(false);
    expect(parsed.message).toContain("stale-uid");
    expect(sendCommandMock).not.toHaveBeenCalledWith(
      "DOM.setFileInputFiles",
      expect.anything(),
    );
    expect(safeDetachDebuggerMock).toHaveBeenCalledWith(7, false);
  });

  it("rejects an explicit uid pointing to a non-file input", async () => {
    getNodeByUidMock.mockReturnValue({
      id: "txt-1",
      role: "textbox",
      children: [],
      backendDOMNodeId: 303,
    });
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.describeNode") {
        return {
          node: { nodeName: "INPUT", attributes: ["type", "text"] },
        };
      }
      return {};
    });

    const result = await uploadFileToInputTool.invoke(
      {} as any,
      JSON.stringify({
        tabId: 7,
        uid: "txt-1",
        file_path: "/tmp/doc.pdf",
      }),
    );

    const parsed = typeof result === "string" ? JSON.parse(result) : result;
    expect(parsed.success).toBe(false);
    expect(parsed.message).toContain('not an <input type="file">');
    expect(sendCommandMock).not.toHaveBeenCalledWith(
      "DOM.setFileInputFiles",
      expect.anything(),
    );
    expect(safeDetachDebuggerMock).toHaveBeenCalledWith(7, false);
  });

  it("targets the requested input_index when uid is omitted", async () => {
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
      if (method === "DOM.querySelectorAll") return { nodeIds: [11, 12] };
      return {};
    });

    const result = await uploadFileToInputTool.invoke(
      {} as any,
      JSON.stringify({
        tabId: 7,
        input_index: 1,
        file_path: "/tmp/second.pdf",
      }),
    );

    const parsed = typeof result === "string" ? JSON.parse(result) : result;
    expect(parsed.success).toBe(true);
    expect(sendCommandMock).toHaveBeenCalledWith("DOM.setFileInputFiles", {
      nodeId: 12,
      files: ["/tmp/second.pdf"],
    });
    expect(safeDetachDebuggerMock).toHaveBeenCalledWith(7, false);
  });
});
