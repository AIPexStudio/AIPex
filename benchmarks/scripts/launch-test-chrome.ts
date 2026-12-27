import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const AIPEX_ROOT = path.resolve(import.meta.dirname, "..", "..");
const EXT_DIR = path.join(AIPEX_ROOT, "packages", "browser-ext", "dist");
const DAEMON_JS = path.join(AIPEX_ROOT, "mcp-bridge", "dist", "daemon.js");

function findChromeBinary(): string {
  if (process.env.CHROME_BIN && fs.existsSync(process.env.CHROME_BIN)) {
    return process.env.CHROME_BIN;
  }

  const cacheRoots = [
    path.join(os.homedir(), "Library", "Caches", "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"),
  ];
  const relativeCandidates = [
    path.join(
      "chrome-mac-arm64",
      "Google Chrome for Testing.app",
      "Contents",
      "MacOS",
      "Google Chrome for Testing",
    ),
    path.join(
      "chrome-mac",
      "Google Chrome for Testing.app",
      "Contents",
      "MacOS",
      "Google Chrome for Testing",
    ),
    path.join("chrome-linux", "chrome"),
    path.join("chrome-linux64", "chrome"),
  ];

  for (const root of cacheRoots) {
    if (!fs.existsSync(root)) continue;
    const dirs = fs
      .readdirSync(root)
      .filter((name) => name.startsWith("chromium-"))
      .sort()
      .reverse();
    for (const dir of dirs) {
      for (const rel of relativeCandidates) {
        const candidate = path.join(root, dir, rel);
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  const systemCandidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (const candidate of systemCandidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    "Chrome binary not found. Set CHROME_BIN to a Chrome/Chromium executable path.",
  );
}

const CHROME_BIN = findChromeBinary();
const USER_DATA_DIR = "/tmp/aipex-test-profile";
const CDP_PORT = Number(process.env.TEST_CDP_PORT || 9292);
const DAEMON_PORT = Number(process.env.TEST_DAEMON_PORT || 9224);
const WS_EXT_URL = `ws://127.0.0.1:${DAEMON_PORT}/extension`;

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

async function cdpEvaluate(
  wsUrl: string,
  expression: string,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => {
      try {
        ws.close();
      } catch {}
      reject(new Error("CDP eval timeout"));
    }, 10000);
    ws.addEventListener("open", () => {
      ws.send(
        JSON.stringify({
          id: 1,
          method: "Runtime.evaluate",
          params: { expression, awaitPromise: true, returnByValue: true },
        }),
      );
    });
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id === 1) {
        clearTimeout(timer);
        try {
          ws.close();
        } catch {}
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result?.result?.value);
      }
    });
    ws.addEventListener("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function main() {
  if (!fs.existsSync(EXT_DIR)) throw new Error(`Missing EXT_DIR: ${EXT_DIR}`);
  if (!fs.existsSync(DAEMON_JS))
    throw new Error(`Missing DAEMON_JS: ${DAEMON_JS}`);
  if (!fs.existsSync(CHROME_BIN))
    throw new Error(`Missing CHROME_BIN: ${CHROME_BIN}`);

  // Clean temp profile
  fs.rmSync(USER_DATA_DIR, { recursive: true, force: true });
  fs.mkdirSync(USER_DATA_DIR, { recursive: true });

  console.log(`Starting isolated AIPex daemon on 127.0.0.1:${DAEMON_PORT}...`);
  const daemon: ChildProcess = spawn(
    process.execPath,
    [DAEMON_JS, "--port", String(DAEMON_PORT), "--host", "127.0.0.1"],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  daemon.stdout?.on("data", (d) => process.stdout.write(`[daemon] ${d}`));
  daemon.stderr?.on("data", (d) => process.stderr.write(`[daemon] ${d}`));

  await sleep(600);

  console.log(
    `Launching Google Chrome for Testing with extension ${EXT_DIR}...`,
  );
  const chrome: ChildProcess = spawn(
    CHROME_BIN,
    [
      `--user-data-dir=${USER_DATA_DIR}`,
      `--remote-debugging-port=${CDP_PORT}`,
      "--window-size=1280,820",
      `--disable-extensions-except=${EXT_DIR}`,
      `--load-extension=${EXT_DIR}`,
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  chrome.stderr?.on("data", (d) => {
    const s = String(d);
    if (s.includes("ERROR") || s.includes("Extension")) {
      process.stderr.write(`[chrome] ${s}`);
    }
  });

  const cleanup = () => {
    try {
      chrome.kill("SIGTERM");
    } catch {}
    try {
      daemon.kill("SIGTERM");
    } catch {}
    process.exit(0);
  };
  process.on("SIGINT", cleanup);
  process.on("SIGTERM", cleanup);

  // Discover extension ID from /json/list (service worker or page target)
  let extId: string | null = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      const targets = await fetchJson<
        Array<{ url?: string; type?: string; webSocketDebuggerUrl?: string }>
      >(`http://127.0.0.1:${CDP_PORT}/json/list`);
      for (const t of targets) {
        if (t.url?.includes("service-worker-loader.js")) {
          const m = t.url.match(/^chrome-extension:\/\/([a-z]{32})\//);
          if (m) {
            extId = m[1];
            break;
          }
        }
      }
      if (extId) break;
    } catch {
      // CDP not ready yet
    }
  }

  if (!extId) {
    console.error(
      "Failed to discover unpacked extension ID via CDP /json/list",
    );
    cleanup();
    return;
  }
  console.log(`Discovered extension ID: ${extId}`);

  // Open extension options page so we have a guaranteed extension runtime page to send ws-bridge-connect
  const optionsUrl = `chrome-extension://${extId}/src/pages/options/index.html`;
  const newTarget = await fetchJson<{
    id: string;
    webSocketDebuggerUrl: string;
  }>(
    `http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(optionsUrl)}`,
  ).catch(async () => {
    const res = await fetch(
      `http://127.0.0.1:${CDP_PORT}/json/new?${encodeURIComponent(optionsUrl)}`,
      { method: "PUT" },
    );
    return (await res.json()) as { id: string; webSocketDebuggerUrl: string };
  });

  await sleep(1500);
  const connectRes = await cdpEvaluate(
    newTarget.webSocketDebuggerUrl,
    `new Promise(async (resolve) => {
      try {
        const res = await chrome.runtime.sendMessage({ request: "ws-bridge-connect", url: ${JSON.stringify(WS_EXT_URL)} });
        const status = await chrome.runtime.sendMessage({ request: "ws-bridge-status" });
        resolve({ connect: res, status });
      } catch (e) {
        resolve({ error: String(e) });
      }
    })`,
  );
  console.log("Bridge connect response:", JSON.stringify(connectRes));

  // Wait a moment and keep alive
  await sleep(500);
  console.log(
    `TEST_CHROME_READY extId=${extId} daemon=127.0.0.1:${DAEMON_PORT} cdp=127.0.0.1:${CDP_PORT}`,
  );

  await new Promise<void>(() => {
    // stay alive until SIGINT/SIGTERM
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
