import { afterEach, expect, it, vi } from "vitest";
import { WsMcpServer } from "./ws-mcp-server";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("../tools/index.js", () => ({
  findBrowserTool: (name: string) => ({ name, invoke }),
}));
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});
it.each([
  ["extract_page_data", 178000],
  ["other", 60000],
] as const)("cancels %s at its deadline", async (name, ms) => {
  vi.useFakeTimers();
  const send = vi.fn();
  const server = new WsMcpServer();
  Object.assign(server, { transport: { send } });
  invoke.mockReturnValue(new Promise(() => {}));
  const pending = server["handleToolsCall"]({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name },
  });
  const signal = invoke.mock.calls[0]![2].signal;
  await vi.advanceTimersByTimeAsync(ms - 1);
  expect(send).not.toHaveBeenCalled();
  expect(signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await pending;
  expect(signal.aborted).toBe(true);
  expect(send.mock.calls[0]![0].result.isError).toBe(true);
});
it("marks partial extractions as MCP errors and releases the timeout", async () => {
  vi.useFakeTimers();
  const send = vi.fn();
  const server = new WsMcpServer();
  Object.assign(server, { transport: { send } });
  invoke.mockResolvedValue({
    success: false,
    sections: [],
    error: "No matching root",
  });
  await server["handleToolsCall"]({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "extract_page_data" },
  });
  expect(send.mock.calls[0]![0].result.isError).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

async function call(name: string, result: unknown) {
  const send = vi.fn();
  const server = new WsMcpServer();
  Object.assign(server, { transport: { send } });
  invoke.mockResolvedValue(result);
  await server["handleToolsCall"]({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: { mode: "content" } },
  });
  return send.mock.calls[0]![0].result;
}

it.each([
  "screenshot",
  "capture_screenshot",
  "capture_tab_screenshot",
  "capture_screenshot_with_highlight",
])("separates %s metadata from image bytes", async (name) => {
  const metadata = {
    success: true,
    screenshotUid: "s-2",
    tabId: 2,
    sendToLLM: true,
  };
  const result = await call(name, {
    ...metadata,
    imageData: "data:image/jpeg;base64,YWJj",
  });
  expect(result.content).toEqual([
    { type: "text", text: JSON.stringify(metadata) },
    { type: "image", mimeType: "image/jpeg", data: "YWJj" },
  ]);
});

it("never emits a suppressed screenshot, and preserves unrelated object fields", async () => {
  const metadata = { screenshotUid: "s-2", sendToLLM: false };
  const data = { ...metadata, imageData: "data:image/png;base64,YWJj" };
  expect((await call("screenshot", data)).content).toEqual([
    { type: "text", text: JSON.stringify(metadata) },
  ]);
  expect((await call("evaluate_script", data)).content).toEqual([
    { type: "text", text: JSON.stringify(data) },
  ]);
  expect((await call("screenshot", data.imageData)).content).toEqual([
    { type: "image", mimeType: "image/png", data: "YWJj" },
  ]);
});

it("signals a failed read_page content extraction", async () => {
  expect(
    (await call("read_page", { success: false, error: "Missing root" }))
      .isError,
  ).toBe(true);
});
