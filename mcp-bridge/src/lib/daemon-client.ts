import { fork, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";
import { resolveToolCall } from "../tool-schemas.js";
import { toolFailure, toolTimeoutMs } from "./tool-result.js";

const ENTRYPOINT_PATH = "/entrypoint.sh";
const MAX_RETRY_TIMEOUT_MS = parseInt(
  process.env.BROWSER_CLI_CONNECT_TIMEOUT ?? "60000",
  10,
);
const INITIAL_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 5_000;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function spawnDaemon(port: number, host: string): void {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);
  const daemonPath = join(__dirname, "..", "daemon.js");

  // Fall back to co-located daemon if the parent path doesn't exist
  const actualPath = existsSync(daemonPath)
    ? daemonPath
    : join(__dirname, "daemon.js");

  try {
    const child = fork(actualPath, ["--port", String(port), "--host", host], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    child.on("error", () => {});
  } catch {
    // ignore spawn errors
  }
}

interface ToolCallResult {
  ok: boolean;
  data?: unknown;
  error?: string;
  hint?: string;
}

const READ_ONLY_IDEMPOTENT_TOOLS = new Set([
  "get_all_tabs",
  "get_current_tab",
  "get_tab_info",
  "search_elements",
  "get_page_metadata",
  "take_snapshot",
  "capture_screenshot",
  "capture_tab_screenshot",
  "get_editor_value",
  "read_page",
]);

export function isIdempotentReadOnlyTool(
  name: string,
  args: Record<string, unknown>,
): boolean {
  try {
    const call = resolveToolCall(name, args);
    return (
      READ_ONLY_IDEMPOTENT_TOOLS.has(call.name) ||
      (call.name === "extract_page_data" &&
        call.args.includeTabs === false &&
        call.args.targetTab == null)
    );
  } catch {
    return false;
  }
}

// The daemon rejects requests before dispatch when no extension is connected.
// Other connection errors can occur after a browser action has already run.
export function isRetryableError(
  message: string,
  name: string,
  args: Record<string, unknown>,
): boolean {
  if (/^(?:aipex )?extension is not connected\b/i.test(message)) return true;
  return (
    isIdempotentReadOnlyTool(name, args) &&
    /not connected|no extension|econnrefused|fetch failed/i.test(message)
  );
}

function attemptWsToolCall(
  wsUrl: string,
  name: string,
  args: Record<string, unknown>,
): Promise<{ retry: boolean; result?: ToolCallResult }> {
  return new Promise((resolve) => {
    let settled = false;
    let requestSent = false;
    let callTimer: ReturnType<typeof setTimeout> | undefined;
    const ws = new WebSocket(wsUrl);

    const clearTimers = () => {
      clearTimeout(connectTimer);
      if (callTimer) {
        clearTimeout(callTimer);
        callTimer = undefined;
      }
    };

    const handleDisconnect = () => {
      if (settled) return;
      settled = true;
      clearTimers();
      if (!requestSent || isIdempotentReadOnlyTool(name, args)) {
        resolve({ retry: true });
      } else {
        resolve({
          retry: false,
          result: {
            ok: false,
            error: `Connection closed after '${name}' was sent; execution state is unknown and it was not retried to prevent duplicate side effects.`,
          },
        });
      }
    };

    const connectTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        clearTimers();
        ws.terminate();
        resolve({ retry: true });
      }
    }, 5_000);

    ws.on("error", handleDisconnect);
    ws.on("close", handleDisconnect);

    ws.on("open", () => {
      clearTimeout(connectTimer);
      const msg = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      };
      requestSent = true;
      ws.send(JSON.stringify(msg));

      const callTimeoutMs = toolTimeoutMs(name);
      callTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          clearTimers();
          ws.close();
          resolve({
            retry: false,
            result: {
              ok: false,
              error: `Tool '${name}' timed out after ${callTimeoutMs}ms`,
            },
          });
        }
      }, callTimeoutMs);

      ws.on("message", (data) => {
        if (settled) return;
        settled = true;
        clearTimers();

        try {
          const response = JSON.parse(data.toString());

          if (response.error) {
            const errMsg =
              response.error.message ?? JSON.stringify(response.error);
            if (isRetryableError(errMsg, name, args)) {
              ws.close();
              resolve({ retry: true });
              return;
            }
            ws.close();
            resolve({
              retry: false,
              result: { ok: false, error: errMsg },
            });
            return;
          }

          const result = response.result;
          const failure = toolFailure(name, result, args);
          if (failure) {
            ws.close();
            resolve({ retry: false, result: { ok: false, error: failure } });
            return;
          }
          let parsed: unknown = result;

          if (result?.content && Array.isArray(result.content)) {
            const parts: unknown[] = [];
            for (const item of result.content) {
              if (item.type === "text" && item.text) {
                try {
                  parts.push(JSON.parse(item.text));
                } catch {
                  parts.push(item.text);
                }
              } else if (item.type === "image") {
                parts.push({
                  type: "image",
                  mimeType: item.mimeType ?? "image/png",
                  sizeKB: Number(
                    (((item.data?.length ?? 0) * 0.75) / 1024).toFixed(1),
                  ),
                });
              }
            }
            parsed = parts.length === 1 ? parts[0] : parts;
          }

          ws.close();
          resolve({
            retry: false,
            result: { ok: true, data: parsed },
          });
        } catch {
          ws.close();
          resolve({
            retry: false,
            result: {
              ok: false,
              error: `Failed to parse daemon response`,
            },
          });
        }
      });
    });
  });
}

export interface DaemonClientOptions {
  port?: number;
  host?: string;
}

export async function callTool(
  toolName: string,
  args: Record<string, unknown>,
  opts: DaemonClientOptions = {},
): Promise<ToolCallResult> {
  const port = opts.port ?? 9223;
  const host = opts.host ?? "127.0.0.1";
  const wsUrl = process.env.BROWSER_CLI_WS_URL ?? `ws://${host}:${port}/cli`;

  let call: ReturnType<typeof resolveToolCall>;
  try {
    call = resolveToolCall(toolName, args);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }

  const deadline = Date.now() + MAX_RETRY_TIMEOUT_MS;
  let backoff = INITIAL_BACKOFF_MS;
  let attempt = 0;
  let daemonSpawned = false;

  while (true) {
    attempt++;

    const outcome = await attemptWsToolCall(wsUrl, call.name, call.args);

    if (!outcome.retry) {
      return outcome.result!;
    }

    if (Date.now() >= deadline) {
      return {
        ok: false,
        error: `Timed out after ${MAX_RETRY_TIMEOUT_MS / 1000}s waiting for daemon at ${wsUrl}`,
        hint: "Make sure AIPex extension is connected. Run: browser-cli status",
      };
    }

    if (attempt === 1) {
      if (existsSync(ENTRYPOINT_PATH)) {
        process.stderr.write(
          `[browser-cli] Auto-starting services via ${ENTRYPOINT_PATH} ...\n`,
        );
        const child = spawn(ENTRYPOINT_PATH, [], {
          detached: true,
          stdio: "ignore",
          shell: true,
          env: { ...process.env, DISPLAY: ":99" },
        });
        child.on("error", () => {});
        child.unref();
      } else if (!daemonSpawned) {
        process.stderr.write("[browser-cli] Spawning daemon...\n");
        spawnDaemon(port, host);
        daemonSpawned = true;
      }
      process.stderr.write(
        "[browser-cli] Waiting for AIPex daemon + extension...\n",
      );
    }

    const remaining = Math.max(0, deadline - Date.now());
    const wait = Math.min(backoff, remaining, MAX_BACKOFF_MS);
    process.stderr.write(
      `[browser-cli] Retry #${attempt} in ${(wait / 1000).toFixed(1)}s\n`,
    );
    await sleep(wait);
    backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
  }
}

export async function checkDaemonHealth(
  opts: DaemonClientOptions = {},
): Promise<ToolCallResult> {
  const port = opts.port ?? 9223;
  const host = opts.host ?? "127.0.0.1";
  const url = `http://${host}:${port}/health`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3_000) });
    if (!res.ok) {
      return { ok: false, error: `Health check failed: HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      error: `Daemon not running at ${host}:${port}`,
      hint: "Run any browser-cli command to auto-start the daemon",
    };
  }
}
