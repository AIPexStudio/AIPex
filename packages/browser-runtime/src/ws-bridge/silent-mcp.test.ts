// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as provider from "../automation/snapshot-provider";
import { WsMcpServer } from "./ws-mcp-server";

const { mode, createCdp, cdpClick, cdpNode } = vi.hoisted(() => ({
  mode: vi.fn(),
  createCdp: vi.fn(),
  cdpClick: vi.fn(),
  cdpNode: vi.fn(),
}));
vi.mock("../automation/snapshot-manager", () => ({
  snapshotManager: {
    clearSnapshot: vi.fn(),
    clearAllSnapshots: vi.fn(),
    createSnapshot: createCdp,
    getSnapshot: () => ({ idToNode: new Map() }),
    getNodeByUid: cdpNode,
  },
}));
vi.mock("../runtime/automation-mode", () => ({ getAutomationMode: mode }));
vi.mock("../automation", () => ({
  SmartElementHandle: class {
    asLocator() {
      return { click: cdpClick };
    }
    dispose() {}
  },
}));
vi.mock("../tools/ui-operations", () => ({}));
vi.mock("../tools/index.js", async () => {
  const tools = [
    (await import("../tools/extract-page-data")).extractPageDataTool,
    (await import("../tools/snapshot")).searchElementsTool,
    (await import("../tools/element")).clickTool,
  ];
  return {
    findBrowserTool: (name: string) => tools.find((t) => t.name === name),
  };
});

const forbidden = vi.fn();
const sendMessage = vi.fn();
const click = vi.fn();
const executeScript = vi.fn(async ({ func, args }) => [
  { result: func(...args) },
]);
beforeEach(() => {
  document.body.innerHTML = '<button data-aipex-nodeid="item">Details</button>';
  const button = document.querySelector("button")!;
  button.onclick = click;
  button.scrollIntoView = vi.fn();
  const node = {
    id: "item",
    role: "button",
    name: "Details",
    tagName: "button",
    children: [],
  };
  const root = {
    id: "root",
    role: "RootWebArea",
    name: "Form",
    children: [node],
  };
  mode.mockResolvedValue("focus");
  createCdp.mockResolvedValue({ root, idToNode: new Map([["item", node]]) });
  cdpNode.mockReturnValue({ ...node, backendDOMNodeId: 12 });
  sendMessage.mockResolvedValue({
    success: true,
    data: { root, idToNode: { root, item: node } },
  });
  vi.stubGlobal("chrome", {
    debugger: { attach: forbidden },
    windows: { update: forbidden },
    tabs: {
      get: async () => ({ id: 42, active: false }),
      update: forbidden,
      highlight: forbidden,
      reload: forbidden,
      sendMessage,
    },
    scripting: { executeScript },
  });
});
afterEach(() => {
  document.body.innerHTML = "";
  provider.clearAllSnapshots();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function request(name: string, args: Record<string, unknown>) {
  const send = vi.fn();
  const server = new WsMcpServer();
  Object.assign(server, { transport: { send } });
  await server["handleToolsCall"]({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: { tabId: 42, ...args } },
  });
  return send.mock.calls[0]![0].result.content[0].text as string;
}

it("extracts in the background without changing the configured focus mode", async () => {
  const result = JSON.parse(await request("extract_page_data", {}));
  expect(result).toMatchObject({ success: true, tabId: 42, mode: "single" });
  expect(executeScript).toHaveBeenCalled();
  expect(mode).not.toHaveBeenCalled();
  expect(createCdp).not.toHaveBeenCalled();
  expect(forbidden).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();
  expect(click).not.toHaveBeenCalled();
  expect(await provider.getSnapshotMode()).toBe("cdp");
});
it("preserves the original search and click path in focus mode", async () => {
  expect(await request("search_elements", { query: "*Details*" })).toContain(
    "uid=item",
  );
  expect(await request("click", { uid: "item" })).toContain(
    "clicked successfully",
  );
  expect(createCdp).toHaveBeenCalledWith(42);
  expect(cdpNode).toHaveBeenCalledWith(42, "item");
  expect(cdpClick).toHaveBeenCalledWith({ count: 1 });
  expect(sendMessage).not.toHaveBeenCalled();
  expect(executeScript).not.toHaveBeenCalled();
});
it("preserves the original DOM interactions in background mode", async () => {
  mode.mockResolvedValue("background");
  expect(await request("search_elements", { query: "*Details*" })).toContain(
    "uid=item",
  );
  expect(await request("click", { uid: "item" })).toContain(
    "clicked successfully",
  );
  expect(click).toHaveBeenCalledOnce();
  expect(executeScript.mock.calls[0]?.[0]).toMatchObject({
    target: { tabId: 42 },
    args: [{ action: "click", scroll: true }],
  });
  expect(createCdp).not.toHaveBeenCalled();
  expect(cdpClick).not.toHaveBeenCalled();
});
