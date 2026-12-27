import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import {
  callTool,
  isIdempotentReadOnlyTool,
} from "../src/lib/daemon-client.js";

const servers: WebSocketServer[] = [];

async function startMockDaemon(
  handler: (
    msg: { id: number; method: string; params: { name: string } },
    attempt: number,
    ws: import("ws").WebSocket,
  ) => void,
): Promise<{ port: number; getAttempts: () => number }> {
  const wss = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  servers.push(wss);
  let attempts = 0;

  await new Promise<void>((resolve) => wss.once("listening", resolve));
  wss.on("connection", (ws) => {
    ws.on("message", (raw) => {
      attempts++;
      const msg = JSON.parse(raw.toString());
      handler(msg, attempts, ws);
    });
  });

  const addr = wss.address() as AddressInfo;
  return { port: addr.port, getAttempts: () => attempts };
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (s) =>
        new Promise<void>((resolve) => {
          s.close(() => resolve());
        }),
    ),
  );
});

describe("isIdempotentReadOnlyTool", () => {
  it("treats only strictly read-only tools as idempotent", () => {
    expect(isIdempotentReadOnlyTool("get_all_tabs", {})).toBe(true);
    expect(isIdempotentReadOnlyTool("search_elements", {})).toBe(true);
    expect(
      isIdempotentReadOnlyTool("extract_page_data", { includeTabs: false }),
    ).toBe(true);
    expect(
      isIdempotentReadOnlyTool("extract_page_data", { includeTabs: true }),
    ).toBe(false);
    expect(isIdempotentReadOnlyTool("extract_page_data", {})).toBe(false);
    expect(isIdempotentReadOnlyTool("click", {})).toBe(false);
    expect(isIdempotentReadOnlyTool("fill_element_by_uid", {})).toBe(false);
    expect(isIdempotentReadOnlyTool("upload_file_to_input", {})).toBe(false);
  });
});

describe("daemon-client disconnect retry safety", () => {
  it("does NOT retry a mutating tool if connection drops after send", async () => {
    const server = await startMockDaemon((_msg, _attempt, ws) => {
      ws.terminate();
    });

    const res = await callTool(
      "click",
      { tabId: 1, uid: "submit-btn" },
      { host: "127.0.0.1", port: server.port },
    );

    expect(server.getAttempts()).toBe(1);
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/not retried/i);
  });

  it("retries strictly read-only tools when connection drops after send", async () => {
    const server = await startMockDaemon((msg, attempt, ws) => {
      if (attempt === 1) {
        ws.terminate();
        return;
      }
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            content: [{ type: "text", text: JSON.stringify({ tabs: [] }) }],
          },
        }),
      );
    });

    const res = await callTool(
      "get_all_tabs",
      {},
      { host: "127.0.0.1", port: server.port },
    );

    expect(server.getAttempts()).toBe(2);
    expect(res.ok).toBe(true);
  });

  it("retries a mutating tool when daemon explicitly reports extension not connected", async () => {
    const server = await startMockDaemon((msg, attempt, ws) => {
      if (attempt === 1) {
        ws.send(
          JSON.stringify({
            jsonrpc: "2.0",
            id: msg.id,
            error: { code: -32000, message: "Extension is not connected" },
          }),
        );
        return;
      }
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            content: [{ type: "text", text: JSON.stringify({ ok: true }) }],
          },
        }),
      );
    });

    const res = await callTool(
      "click",
      { tabId: 1, uid: "btn" },
      { host: "127.0.0.1", port: server.port },
    );

    expect(server.getAttempts()).toBe(2);
    expect(res.ok).toBe(true);
  });
});
