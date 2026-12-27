import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {
  renderCapabilityPage,
  renderCrossOriginFrame,
  renderSameOriginFrame,
} from "./capability-pages.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const MINIWOB_HTML_ROOT = path.join(
  ROOT,
  "vendor",
  "miniwob-plusplus",
  "miniwob",
  "html",
);
const SHIM_PATH = path.join(ROOT, "fixtures", "bench-shim.js");

export interface OracleEntry {
  runId: string;
  done: boolean;
  pass: boolean;
  rawReward: number;
  reward: number;
  reason: string | null;
  details?: Record<string, unknown>;
  completedAt: number;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function setCors(res: http.ServerResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function ajaxCodeForRun(runId: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`ajax:${runId || "default"}`)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
  return hash;
}

export interface BenchmarkServerHandle {
  mainOrigin: string;
  crossOrigin: string;
  close: () => Promise<void>;
  getOracle: (runId: string) => OracleEntry | null;
  resetOracle: (runId: string) => void;
}

export async function startBenchmarkServer(
  mainPort = Number(process.env.BENCH_PORT_MAIN || 4101),
  crossPort = Number(process.env.BENCH_PORT_CROSS || 4102),
): Promise<BenchmarkServerHandle> {
  const mainOrigin = `http://127.0.0.1:${mainPort}`;
  const crossOrigin = `http://127.0.0.1:${crossPort}`;
  const oracleStore = new Map<string, OracleEntry>();

  const mainServer = http.createServer(async (req, res) => {
    setCors(res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || "/", mainOrigin);
    const pathname = decodeURIComponent(url.pathname);

    if (pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, mainOrigin, crossOrigin }));
      return;
    }

    if (pathname === "/__bench_shim.js") {
      const shim = fs.readFileSync(SHIM_PATH, "utf8");
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
      });
      res.end(shim);
      return;
    }

    if (pathname === "/api/ajax-code") {
      const runId = url.searchParams.get("runId") || "";
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ code: ajaxCodeForRun(runId) }));
      return;
    }

    if (pathname === "/api/oracle/report" && req.method === "POST") {
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw) as Partial<OracleEntry>;
        if (!body.runId) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "missing runId" }));
          return;
        }
        // First terminal completion wins
        if (!oracleStore.has(body.runId)) {
          oracleStore.set(body.runId, {
            runId: body.runId,
            done: true,
            pass: Boolean(body.pass),
            rawReward:
              typeof body.rawReward === "number"
                ? body.rawReward
                : body.pass
                  ? 1
                  : 0,
            reward:
              typeof body.reward === "number" ? body.reward : body.pass ? 1 : 0,
            reason: body.reason ?? null,
            details: body.details,
            completedAt: body.completedAt ?? Date.now(),
          });
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({ ok: true, entry: oracleStore.get(body.runId) }),
        );
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: String(err) }));
      }
      return;
    }

    if (pathname.startsWith("/api/oracle/")) {
      const runId = pathname.slice("/api/oracle/".length);
      if (req.method === "DELETE") {
        oracleStore.delete(runId);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      const entry = oracleStore.get(runId);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify(
          entry ?? {
            runId,
            done: false,
            pass: false,
            rawReward: 0,
            reward: 0,
            reason: null,
          },
        ),
      );
      return;
    }

    if (pathname === "/same-frame") {
      const runId = url.searchParams.get("runId") || "";
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderSameOriginFrame(runId));
      return;
    }

    if (pathname.startsWith("/cap/")) {
      const taskId = pathname.slice("/cap/".length);
      const runId = url.searchParams.get("runId") || "";
      const html = renderCapabilityPage(taskId, runId, crossOrigin);
      if (html) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }
    }

    // MiniWoB++ static assets (/miniwob/*, /core/*, /common/*)
    if (
      pathname.startsWith("/miniwob/") ||
      pathname.startsWith("/core/") ||
      pathname.startsWith("/common/")
    ) {
      const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
      const filePath = path.join(MINIWOB_HTML_ROOT, safeRel);
      if (
        filePath.startsWith(MINIWOB_HTML_ROOT) &&
        fs.existsSync(filePath) &&
        fs.statSync(filePath).isFile()
      ) {
        const ext = path.extname(filePath).toLowerCase();
        if (pathname.startsWith("/miniwob/") && ext === ".html") {
          let html = fs.readFileSync(filePath, "utf8");
          const shimTag = '<script src="/__bench_shim.js"></script>';
          if (html.includes("</body>")) {
            html = html.replace("</body>", `${shimTag}\n</body>`);
          } else {
            html += `\n${shimTag}\n`;
          }
          res.writeHead(200, { "Content-Type": MIME[".html"] });
          res.end(html);
          return;
        }
        res.writeHead(200, {
          "Content-Type": MIME[ext] || "application/octet-stream",
        });
        fs.createReadStream(filePath).pipe(res);
        return;
      }
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end(`Not found: ${pathname}`);
  });

  const crossServer = http.createServer((req, res) => {
    setCors(res);
    const url = new URL(req.url || "/", crossOrigin);
    if (url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, crossOrigin }));
      return;
    }
    if (url.pathname === "/cross-frame") {
      const runId = url.searchParams.get("runId") || "";
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(renderCrossOriginFrame(runId, mainOrigin));
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  });

  await Promise.all([
    new Promise<void>((resolve) =>
      mainServer.listen(mainPort, "127.0.0.1", resolve),
    ),
    new Promise<void>((resolve) =>
      crossServer.listen(crossPort, "127.0.0.1", resolve),
    ),
  ]);

  return {
    mainOrigin,
    crossOrigin,
    getOracle: (runId) => oracleStore.get(runId) ?? null,
    resetOracle: (runId) => {
      oracleStore.delete(runId);
    },
    close: async () => {
      await Promise.all([
        new Promise<void>((resolve) => mainServer.close(() => resolve())),
        new Promise<void>((resolve) => crossServer.close(() => resolve())),
      ]);
    },
  };
}

// Run standalone if executed directly
const isMain =
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith("fixtures/server.ts");
if (isMain) {
  startBenchmarkServer().then((srv) => {
    console.log(
      `Benchmark fixture server ready:\n  main:  ${srv.mainOrigin}\n  cross: ${srv.crossOrigin}`,
    );
    const shutdown = async () => {
      await srv.close();
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  });
}
