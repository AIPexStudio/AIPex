import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import type { RunnerName } from "../types.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const MAX_TOOL_OUTPUT_CHARS = 120_000;

export interface NormalizedTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface NormalizedToolCallResult {
  text: string;
  rawPayloadChars: number;
  sentPayloadChars: number;
  truncated: boolean;
  hadImage: boolean;
  imageBytes: number;
  isError: boolean;
  latencyMs: number;
}

export interface McpSessionOptions {
  runner: RunnerName;
  playwrightArgs?: string[];
  aipexArgs?: string[];
  quietStderr?: boolean;
  toolProfile?: "15" | "18" | "25";
}

export function defaultPlaywrightArgs(): string[] {
  const custom = process.env.PLAYWRIGHT_MCP_ARGS;
  if (custom) return custom.split(/\s+/).filter(Boolean);
  return ["--isolated", "--browser", "chrome", "--viewport-size", "1280x720"];
}

export class UnifiedMcpClient {
  readonly runner: RunnerName;
  readonly client: Client;
  readonly transport: StdioClientTransport;
  readonly launchCommand: string;
  readonly launchArgs: string[];
  private closed = false;

  constructor(options: McpSessionOptions) {
    this.runner = options.runner;
    if (options.runner === "aipex") {
      this.launchCommand =
        process.env.AIPEX_BRIDGE_BIN ||
        path.join(ROOT, "node_modules", ".bin", "aipex-mcp-bridge");
      const envArgs = process.env.AIPEX_BRIDGE_ARGS
        ? process.env.AIPEX_BRIDGE_ARGS.split(/\s+/).filter(Boolean)
        : [];
      this.launchArgs = options.aipexArgs ?? envArgs;
    } else {
      this.launchCommand = path.join(
        ROOT,
        "node_modules",
        ".bin",
        "playwright-mcp",
      );
      this.launchArgs = options.playwrightArgs ?? defaultPlaywrightArgs();
    }

    this.transport = new StdioClientTransport({
      command: this.launchCommand,
      args: this.launchArgs,
      env:
        options.runner === "aipex" && options.toolProfile
          ? { AIPEX_TOOL_PROFILE: options.toolProfile }
          : undefined,
      stderr: options.quietStderr === false ? "inherit" : "pipe",
    });

    this.client = new Client(
      { name: `aipex-benchmark-${options.runner}`, version: "1.0.0" },
      { capabilities: {} },
    );
  }

  async connect(): Promise<{ connectMs: number; tools: NormalizedTool[] }> {
    const t0 = performance.now();
    await this.client.connect(this.transport);
    const list = await this.client.listTools();
    const connectMs = performance.now() - t0;
    const tools: NormalizedTool[] = (list.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema as Record<string, unknown> | undefined,
    }));
    return { connectMs, tools };
  }

  async callTool(
    name: string,
    args: Record<string, unknown> = {},
  ): Promise<NormalizedToolCallResult> {
    const t0 = performance.now();
    let rawRes: {
      content?: Array<{
        type?: string;
        text?: string;
        data?: string;
        mimeType?: string;
        resource?: { text?: string; uri?: string };
      }>;
      isError?: boolean;
    };
    try {
      rawRes = (await this.client.callTool({
        name,
        arguments: args,
      })) as typeof rawRes;
    } catch (err) {
      const latencyMs = performance.now() - t0;
      const msg = `MCP tool error (${name}): ${err instanceof Error ? err.message : String(err)}`;
      return {
        text: msg,
        rawPayloadChars: msg.length,
        sentPayloadChars: msg.length,
        truncated: false,
        hadImage: false,
        imageBytes: 0,
        isError: true,
        latencyMs,
      };
    }

    const latencyMs = performance.now() - t0;
    const parts: string[] = [];
    let hadImage = false;
    let imageBytes = 0;
    let rawPayloadChars = 0;

    for (const block of rawRes.content ?? []) {
      if (block.type === "text" && typeof block.text === "string") {
        rawPayloadChars += block.text.length;
        parts.push(block.text);
      } else if (block.type === "image") {
        hadImage = true;
        const b64Len = typeof block.data === "string" ? block.data.length : 0;
        const bytes = Math.floor((b64Len * 3) / 4);
        imageBytes += bytes;
        parts.push(
          `[Screenshot captured (${block.mimeType || "image/png"}, ${bytes} bytes). Visual inspection unavailable in text-only model mode; rely on structured DOM/accessibility snapshots.]`,
        );
      } else if (block.type === "resource" && block.resource) {
        const txt = block.resource.text || block.resource.uri || "[resource]";
        rawPayloadChars += txt.length;
        parts.push(txt);
      } else {
        const fallback = JSON.stringify(block);
        rawPayloadChars += fallback.length;
        parts.push(fallback);
      }
    }

    let text = parts.join("\n");
    let truncated = false;
    if (text.length > MAX_TOOL_OUTPUT_CHARS) {
      const origLen = rawPayloadChars;
      text =
        text.slice(0, MAX_TOOL_OUTPUT_CHARS) +
        `\n\n[TRUNCATED from ${origLen} chars (limit ${MAX_TOOL_OUTPUT_CHARS} chars)]`;
      truncated = true;
    }

    return {
      text,
      rawPayloadChars,
      sentPayloadChars: text.length,
      truncated,
      hadImage,
      imageBytes,
      isError: Boolean(rawRes.isError),
      latencyMs,
    };
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    try {
      await this.client.close();
    } catch {
      // ignore teardown errors
    }
    try {
      await this.transport.close();
    } catch {
      // ignore teardown errors
    }
  }
}

export function extractTabIdsFromAipex(text: string): number[] {
  const ids = new Set<number>();
  // Try JSON parsing first
  try {
    const parsed = JSON.parse(text) as {
      tabs?: Array<{ id?: number }>;
      data?: { tabs?: Array<{ id?: number }> };
      id?: number;
      tabId?: number;
    };
    const arr = parsed.tabs ?? parsed.data?.tabs;
    if (Array.isArray(arr)) {
      for (const t of arr) {
        if (typeof t.id === "number") ids.add(t.id);
      }
    }
    if (typeof parsed.id === "number") ids.add(parsed.id);
    if (typeof parsed.tabId === "number") ids.add(parsed.tabId);
  } catch {
    // Fallback regex
  }
  for (const m of text.matchAll(/"(?:tabId|id)"\s*:\s*(\d+)/g)) {
    const n = Number(m[1]);
    if (Number.isFinite(n)) ids.add(n);
  }
  return Array.from(ids);
}

export function extractCreatedTabId(text: string): number | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    for (const key of ["tabId", "id"]) {
      if (typeof parsed[key] === "number") return parsed[key] as number;
    }
    if (
      parsed.tab &&
      typeof (parsed.tab as Record<string, unknown>).id === "number"
    ) {
      return (parsed.tab as Record<string, unknown>).id as number;
    }
    if (parsed.data && typeof parsed.data === "object") {
      const d = parsed.data as Record<string, unknown>;
      if (typeof d.tabId === "number") return d.tabId;
      if (typeof d.id === "number") return d.id;
    }
  } catch {
    // ignore
  }
  const m = text.match(/(?:tabId|tab ID|created tab|id)["'\s:=]+(\d{4,}|\d+)/i);
  if (m) return Number(m[1]);
  return null;
}

export function extractUrlsFromText(text: string): string[] {
  const urls = new Set<string>();
  for (const m of text.matchAll(/https?:\/\/[^\s"'<>)\]`\\]+/g)) {
    urls.add(m[0].replace(/[.,;:]+$/, ""));
  }
  return Array.from(urls);
}
