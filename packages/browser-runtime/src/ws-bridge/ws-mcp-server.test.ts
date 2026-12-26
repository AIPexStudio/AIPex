import { afterEach, expect, it, vi } from "vitest";
import { WsMcpServer } from "./ws-mcp-server";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("../tools/index.js", () => ({
  allBrowserTools: [
    { name: "extract_page_data", invoke },
    { name: "other", invoke },
  ],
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
