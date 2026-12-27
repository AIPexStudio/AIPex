import { execFile } from "node:child_process";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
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
    expect(isIdempotentReadOnlyTool("get_tabs", { action: "all" })).toBe(true);
    expect(isIdempotentReadOnlyTool("get_tabs", { action: "unknown" })).toBe(
      false,
    );
    expect(
      isIdempotentReadOnlyTool("screenshot", { action: "tab", tabId: 1 }),
    ).toBe(true);
    expect(
      isIdempotentReadOnlyTool("screenshot", { action: "highlight" }),
    ).toBe(false);
    expect(isIdempotentReadOnlyTool("search_elements", {})).toBe(true);
    expect(
      isIdempotentReadOnlyTool("extract_page_data", { includeTabs: false }),
    ).toBe(true);
    expect(
      isIdempotentReadOnlyTool("extract_page_data", { includeTabs: true }),
    ).toBe(false);
    expect(isIdempotentReadOnlyTool("extract_page_data", {})).toBe(false);
    expect(
      isIdempotentReadOnlyTool("extract_page_data", {
        includeTabs: false,
        targetTab: "Details",
      }),
    ).toBe(false);
    expect(isIdempotentReadOnlyTool("read_page", { mode: "content" })).toBe(
      true,
    );
    expect(isIdempotentReadOnlyTool("read_page", { mode: "metadata" })).toBe(
      true,
    );
    expect(
      isIdempotentReadOnlyTool("read_page", {
        mode: "editor",
        tabId: 1,
        uid: "field",
      }),
    ).toBe(true);
    expect(
      isIdempotentReadOnlyTool("read_page", {
        mode: "content",
        targetTab: "Details",
      }),
    ).toBe(false);
    expect(
      isIdempotentReadOnlyTool("navigate", { action: "switch", tabId: 1 }),
    ).toBe(false);
    expect(isIdempotentReadOnlyTool("click", {})).toBe(false);
    expect(isIdempotentReadOnlyTool("fill_element_by_uid", {})).toBe(false);
    expect(isIdempotentReadOnlyTool("upload_file_to_input", {})).toBe(false);
  });
});

describe("daemon-client disconnect retry safety", () => {
  it("rejects missing action parameters before opening a connection", async () => {
    const server = await startMockDaemon((_msg, _attempt, ws) =>
      ws.terminate(),
    );
    const result = await callTool(
      "navigate",
      { action: "go", tabId: 1 },
      { port: server.port },
    );
    expect(server.getAttempts()).toBe(0);
    expect(result.error).toMatch(/requires url/);
  });

  it.each([
    "disconnect",
    "fetch failed",
  ])("does not replay fill after %s", async (failure) => {
    const requests: unknown[] = [];
    const server = await startMockDaemon((msg, attempt, ws) => {
      requests.push(msg.params);
      if (failure === "disconnect" && attempt === 1) {
        ws.terminate();
        return;
      }
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          error: { message: attempt === 1 ? failure : "unexpected retry" },
        }),
      );
    });
    const args = { tabId: 1, uid: "field", value: "hello" };
    const result = await callTool(
      "fill",
      { action: "text", ...args },
      { port: server.port },
    );
    expect(requests).toEqual([
      { name: "fill_element_by_uid", arguments: args },
    ]);
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(
      failure === "disconnect" ? /not retried/ : /fetch failed/,
    );
  });

  it.each([
    ["click", { tabId: 1, uid: "submit-btn" }],
    [
      "extract_page_data",
      { tabId: 1, includeTabs: false, targetTab: "Details" },
    ],
    ["navigate", { action: "switch", tabId: 1 }],
  ] as const)("does not retry %s if connection drops after send", async (name, args) => {
    const server = await startMockDaemon((msg, attempt, ws) => {
      if (attempt === 1) ws.terminate();
      else
        ws.send(
          JSON.stringify({
            jsonrpc: "2.0",
            id: msg.id,
            error: { message: "unexpected retry" },
          }),
        );
    });

    const res = await callTool(name, args, {
      host: "127.0.0.1",
      port: server.port,
    });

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

describe("clients connected to a legacy daemon", () => {
  const cwd = fileURLToPath(new URL("..", import.meta.url));

  it.each([
    25, 18, 15,
  ])("advertises %i tools but routes both old and new calls over MCP", async (count) => {
    const requests: unknown[] = [];
    const server = await startMockDaemon((msg, _attempt, ws) => {
      requests.push(msg.params);
      ws.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          result: { content: [{ type: "text", text: "ok" }] },
        }),
      );
    });
    const client = new Client({ name: "test", version: "1" });
    try {
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [
            "--import",
            "tsx",
            "src/bridge.ts",
            "--port",
            String(server.port),
          ],
          cwd,
          stderr: "pipe",
          env: { AIPEX_TOOL_PROFILE: String(count) },
        }),
      );
      const { tools } = await client.listTools();
      expect(tools).toHaveLength(count);
      expect(tools.some((tool) => tool.name === "read_page")).toBe(
        count === 15,
      );
      expect(tools.map((tool) => tool.name)).toContain("get_tabs");
      expect(tools.map((tool) => tool.name)).not.toContain("get_tab_info");
      const legacy = { name: "get_tab_info", arguments: { tabId: 17 } };
      const compact = {
        name: "get_tabs",
        arguments: { action: "info", tabId: 17 },
      };
      for (const call of [legacy, compact]) {
        expect((await client.callTool(call)).content).toEqual([
          { type: "text", text: "ok" },
        ]);
      }
      const invalid = await client.callTool({
        name: "get_tabs",
        arguments: { action: "all", tabId: 17 },
      });
      expect(invalid.isError).toBe(true);
      const read = {
        name: "read_page",
        arguments: { mode: "metadata", tabId: 17 },
      };
      await client.callTool(read);
      await client.callTool({
        name: "navigate",
        arguments: { action: "switch", tabId: 17 },
      });
      expect(requests).toEqual([
        legacy,
        legacy,
        read,
        { name: "switch_to_tab", arguments: { tabId: 17 } },
      ]);
    } finally {
      await client.close();
    }
  });

  it("keeps CLI types and does not replay a grouped fill after disconnect", async () => {
    const requests: unknown[] = [];
    const server = await startMockDaemon((msg, _attempt, ws) => {
      requests.push(msg.params);
      ws.terminate();
    });
    const cli = (...args: string[]) =>
      promisify(execFile)(
        process.execPath,
        ["--import", "tsx", "src/cli.ts", ...args],
        {
          cwd,
          timeout: 4000,
          env: {
            ...process.env,
            AIPEX_WS_URL: `ws://127.0.0.1:${server.port}/cli`,
            AIPEX_CONNECT_TIMEOUT: "100",
          },
        },
      );
    await expect(
      cli("get_tabs", "--action", "all", "--action", "current"),
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/only once/),
    });
    const options = [
      "--tabId",
      "3",
      "--uid",
      "field",
      "--value",
      "123",
      "--returnSnapshot",
      "false",
    ];
    for (const command of [
      ["fill", "--action", "text"],
      ["fill_element_by_uid"],
    ]) {
      await expect(cli(...command, ...options)).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringMatching(/not retried/),
      });
    }
    const legacy = {
      name: "fill_element_by_uid",
      arguments: {
        tabId: 3,
        uid: "field",
        value: "123",
        returnSnapshot: false,
      },
    };
    expect(requests).toEqual([legacy, legacy]);
  });
});
