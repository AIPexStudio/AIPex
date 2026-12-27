import fs from "node:fs";
import path from "node:path";
import { fillText, listTabs, openTab } from "../agent/aipex-tools.js";
import { parseArgs } from "./options.js";
import "dotenv/config";
import { startBenchmarkServer } from "../../fixtures/server.js";
import {
  extractCreatedTabId,
  extractTabIdsFromAipex,
  UnifiedMcpClient,
} from "../mcp/client.js";
import type { RunnerName } from "../types.js";

const { aipexOnly, outDir, toolProfile } = parseArgs();
const OUT_FILE = path.join(outDir, "coldstart.json");

function stats(vals: number[]) {
  if (vals.length === 0)
    return { n: 0, mean: 0, p50: 0, p95: 0, min: 0, max: 0 };
  const s = [...vals].sort((a, b) => a - b);
  const mean = s.reduce((a, b) => a + b, 0) / s.length;
  const pct = (p: number) =>
    s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return {
    n: s.length,
    mean: Number(mean.toFixed(1)),
    p50: Number(pct(0.5).toFixed(1)),
    p95: Number(pct(0.95).toFixed(1)),
    min: Number(s[0].toFixed(1)),
    max: Number(s[s.length - 1].toFixed(1)),
  };
}

function extractPlaywrightRef(
  snapshot: string,
  labelNeedle: string,
): string | null {
  for (const line of snapshot.split("\n")) {
    if (line.includes(labelNeedle)) {
      const m = line.match(/\[ref=([^\]]+)\]/);
      if (m) return m[1];
    }
  }
  return null;
}

function extractAipexUid(text: string, labelNeedle: string): string | null {
  const lines = text.split("\n");
  for (const line of lines) {
    if (line.includes(labelNeedle)) {
      const m = line.match(/uid=([^\s)]+)/);
      if (m) return m[1];
    }
  }
  for (const line of lines) {
    const m = line.match(/uid=([^\s)]+)/);
    if (m) return m[1];
  }
  return null;
}

async function runColdStartTrial(runner: RunnerName, targetUrl: string) {
  const t0 = performance.now();
  const client = new UnifiedMcpClient({ runner, toolProfile });
  const initialIds = new Set<number>();
  let createdTab: number | null = null;

  try {
    const { connectMs, tools } = await client.connect();

    if (runner === "aipex") {
      const tabsBefore = await listTabs(client, tools);
      for (const id of extractTabIdsFromAipex(tabsBefore.text)) {
        initialIds.add(id);
      }

      const openT0 = performance.now();
      const tabRes = await openTab(client, tools, targetUrl);
      createdTab = extractCreatedTabId(tabRes.text);
      if (createdTab === null) {
        const tabsNow = await listTabs(client, tools);
        createdTab =
          extractTabIdsFromAipex(tabsNow.text).find(
            (id) => !initialIds.has(id),
          ) ?? null;
      }
      await new Promise((r) => setTimeout(r, 500));
      const openPageMs = performance.now() - openT0;

      const discT0 = performance.now();
      const snap = await client.callTool("search_elements", {
        tabId: createdTab!,
        query: "*Elena Rostova*",
      });
      const discoverElementMs = performance.now() - discT0;
      const totalColdToDoneMs = performance.now() - t0;

      if (createdTab !== null && !initialIds.has(createdTab)) {
        await client.callTool("close_tab", { tabId: createdTab });
      }
      return {
        runner,
        connectMs,
        openPageMs,
        discoverElementMs,
        totalColdToDoneMs,
        payloadChars: snap.rawPayloadChars,
        found: snap.text.includes("Elena Rostova"),
      };
    } else {
      const openT0 = performance.now();
      await client.callTool("browser_navigate", { url: targetUrl });
      await new Promise((r) => setTimeout(r, 500));
      const openPageMs = performance.now() - openT0;

      const discT0 = performance.now();
      const snap = await client.callTool("browser_snapshot", {});
      const discoverElementMs = performance.now() - discT0;
      const totalColdToDoneMs = performance.now() - t0;

      return {
        runner,
        connectMs,
        openPageMs,
        discoverElementMs,
        totalColdToDoneMs,
        payloadChars: snap.rawPayloadChars,
        found: snap.text.includes("Elena Rostova"),
      };
    }
  } finally {
    await client.close();
  }
}

async function main() {
  const server = await startBenchmarkServer();
  const coldTrials: Array<{
    runner: RunnerName;
    connectMs: number;
    openPageMs: number;
    discoverElementMs: number;
    totalColdToDoneMs: number;
    payloadChars: number;
    found: boolean;
  }> = [];

  const warmResults: Record<
    string,
    {
      scale: string;
      url: string;
      runner: RunnerName;
      discoverLatencyMs: ReturnType<typeof stats>;
      discoverPayloadChars: ReturnType<typeof stats>;
      clickLatencyMs?: ReturnType<typeof stats>;
      fillLatencyMs?: ReturnType<typeof stats>;
    }
  > = {};

  try {
    // 1. S1 Cold-Start-to-Done (N = 5 per runner, interleaved)
    const targetUrl = `${server.mainOrigin}/cap/cap-large-dom-5000?runId=coldstart`;
    console.log("=== S1: Cold-Start-to-Done (N=5 per runner) ===");
    for (let i = 0; i < 5; i++) {
      const order: RunnerName[] = aipexOnly
        ? ["aipex"]
        : i % 2 === 0
          ? ["aipex", "playwright"]
          : ["playwright", "aipex"];
      for (const runner of order) {
        const trial = await runColdStartTrial(runner, targetUrl);
        coldTrials.push(trial);
        console.log(
          `  [${i + 1}/5] ${runner.padEnd(10)} total=${trial.totalColdToDoneMs.toFixed(0)}ms (connect=${trial.connectMs.toFixed(0)}, open=${trial.openPageMs.toFixed(0)}, discover=${trial.discoverElementMs.toFixed(0)}) payload=${(trial.payloadChars / 1024).toFixed(1)}KB found=${trial.found}`,
        );
      }
    }

    // 2. S2 Warm Primitive Micro-Benchmarks (N = 10, discard 1 warmup)
    console.log(
      "\n=== S2: Warm Primitive Micro-Benchmarks (N=10, 1 warmup) ===",
    );
    const scales = [
      {
        scale: "small_100",
        url: `${server.mainOrigin}/miniwob/enter-text.html?seed=42&runId=warm-small&timeout=300000`,
        aipexQuery: "{input,button}*",
        targetText: "textbox",
        fillLabel: "textbox",
        clickLabel: "Submit",
      },
      {
        scale: "medium_1000",
        url: `${server.mainOrigin}/cap/medium-dom-1000?runId=warm-med`,
        aipexQuery: "*Elena Rostova*",
        targetText: "Elena Rostova",
        fillLabel: "Filter users",
        clickLabel: "Approve Elena Rostova",
      },
      {
        scale: "large_5000",
        url: `${server.mainOrigin}/cap/cap-large-dom-5000?runId=warm-large`,
        aipexQuery: "*Elena Rostova*",
        targetText: "Elena Rostova",
        fillLabel: "Filter users",
        clickLabel: "Approve Elena Rostova",
      },
    ];

    const aipex = new UnifiedMcpClient({ runner: "aipex", toolProfile });
    const pw = new UnifiedMcpClient({ runner: "playwright" });
    const initialIds = new Set<number>();

    try {
      const { tools } = await aipex.connect();
      const tabsBefore = await listTabs(aipex, tools);
      for (const id of extractTabIdsFromAipex(tabsBefore.text)) {
        initialIds.add(id);
      }
      if (!aipexOnly) await pw.connect();

      for (const sc of scales) {
        console.log(`\n  Scale: ${sc.scale}`);

        // AIPex warm test
        const tabRes = await openTab(aipex, tools, sc.url);
        let tabId = extractCreatedTabId(tabRes.text);
        if (tabId === null) {
          const tabsNow = await listTabs(aipex, tools);
          tabId =
            extractTabIdsFromAipex(tabsNow.text).find(
              (id) => !initialIds.has(id),
            ) ?? null;
        }
        await new Promise((r) => setTimeout(r, 700));

        const aDiscTimes: number[] = [];
        const aDiscChars: number[] = [];
        const aFillTimes: number[] = [];
        const aClickTimes: number[] = [];

        // Warmup
        await aipex.callTool("search_elements", {
          tabId: tabId!,
          query: sc.aipexQuery,
        });
        for (let i = 0; i < 10; i++) {
          const s = await aipex.callTool("search_elements", {
            tabId: tabId!,
            query: sc.aipexQuery,
          });
          aDiscTimes.push(s.latencyMs);
          aDiscChars.push(s.rawPayloadChars);
        }
        // Fill & click on medium/large using filter input / button
        if (sc.scale !== "small_100") {
          const fSnap = await aipex.callTool("search_elements", {
            tabId: tabId!,
            query: "*Filter*",
          });
          const fUid = extractAipexUid(fSnap.text, "Filter");
          if (fUid) {
            for (let i = 0; i < 5; i++) {
              const r = await fillText(aipex, tools, {
                tabId: tabId!,
                uid: fUid,
                value: i % 2 === 0 ? "Elena" : "",
              });
              if (!r.isError) aFillTimes.push(r.latencyMs);
            }
            await fillText(aipex, tools, {
              tabId: tabId!,
              uid: fUid,
              value: "",
            });
          }
          const cSnap = await aipex.callTool("search_elements", {
            tabId: tabId!,
            query: "*Approve Elena Rostova*",
          });
          const cUid = extractAipexUid(cSnap.text, "Approve");
          if (cUid) {
            for (let i = 0; i < 5; i++) {
              const r = await aipex.callTool("click", {
                tabId: tabId!,
                uid: cUid,
              });
              if (!r.isError) aClickTimes.push(r.latencyMs);
            }
          }
        }
        if (tabId !== null && !initialIds.has(tabId)) {
          await aipex.callTool("close_tab", { tabId });
        }

        warmResults[`${sc.scale}::aipex`] = {
          scale: sc.scale,
          url: sc.url,
          runner: "aipex",
          discoverLatencyMs: stats(aDiscTimes),
          discoverPayloadChars: stats(aDiscChars),
          ...(aFillTimes.length ? { fillLatencyMs: stats(aFillTimes) } : {}),
          ...(aClickTimes.length ? { clickLatencyMs: stats(aClickTimes) } : {}),
        };
        console.log(
          `    aipex      discover p50=${warmResults[`${sc.scale}::aipex`].discoverLatencyMs.p50}ms p95=${warmResults[`${sc.scale}::aipex`].discoverLatencyMs.p95}ms payload=${(warmResults[`${sc.scale}::aipex`].discoverPayloadChars.p50 / 1024).toFixed(1)}KB` +
            (aFillTimes.length ? ` fill_p50=${stats(aFillTimes).p50}ms` : "") +
            (aClickTimes.length
              ? ` click_p50=${stats(aClickTimes).p50}ms`
              : ""),
        );

        if (aipexOnly) continue;

        // Playwright warm test
        await pw.callTool("browser_navigate", { url: sc.url });
        await new Promise((r) => setTimeout(r, 700));
        const pDiscTimes: number[] = [];
        const pDiscChars: number[] = [];
        const pFillTimes: number[] = [];
        const pClickTimes: number[] = [];

        // Warmup
        const warmSnap = await pw.callTool("browser_snapshot", {});
        for (let i = 0; i < 10; i++) {
          const s = await pw.callTool("browser_snapshot", {});
          pDiscTimes.push(s.latencyMs);
          pDiscChars.push(s.rawPayloadChars);
        }

        if (sc.scale !== "small_100") {
          const fRef = extractPlaywrightRef(warmSnap.text, "Filter users");
          if (fRef) {
            for (let i = 0; i < 5; i++) {
              const r = await pw.callTool("browser_type", {
                element: "Filter users",
                ref: fRef,
                text: i % 2 === 0 ? "Elena" : "",
              });
              if (!r.isError) pFillTimes.push(r.latencyMs);
            }
          }
          const cSnap = await pw.callTool("browser_snapshot", {});
          const cRef = extractPlaywrightRef(
            cSnap.text,
            "Approve Elena Rostova",
          );
          if (cRef) {
            for (let i = 0; i < 5; i++) {
              const r = await pw.callTool("browser_click", {
                element: "Approve Elena Rostova",
                ref: cRef,
              });
              if (!r.isError) pClickTimes.push(r.latencyMs);
            }
          }
        }

        warmResults[`${sc.scale}::playwright`] = {
          scale: sc.scale,
          url: sc.url,
          runner: "playwright",
          discoverLatencyMs: stats(pDiscTimes),
          discoverPayloadChars: stats(pDiscChars),
          ...(pFillTimes.length ? { fillLatencyMs: stats(pFillTimes) } : {}),
          ...(pClickTimes.length ? { clickLatencyMs: stats(pClickTimes) } : {}),
        };
        console.log(
          `    playwright discover p50=${warmResults[`${sc.scale}::playwright`].discoverLatencyMs.p50}ms p95=${warmResults[`${sc.scale}::playwright`].discoverLatencyMs.p95}ms payload=${(warmResults[`${sc.scale}::playwright`].discoverPayloadChars.p50 / 1024).toFixed(1)}KB` +
            (pFillTimes.length ? ` fill_p50=${stats(pFillTimes).p50}ms` : "") +
            (pClickTimes.length
              ? ` click_p50=${stats(pClickTimes).p50}ms`
              : ""),
        );
      }
    } finally {
      await aipex.close();
      if (!aipexOnly) await pw.close();
    }

    const summary = {
      generatedAt: new Date().toISOString(),
      coldStart: {
        trials: coldTrials,
        aipex: {
          connectMs: stats(
            coldTrials
              .filter((t) => t.runner === "aipex")
              .map((t) => t.connectMs),
          ),
          openPageMs: stats(
            coldTrials
              .filter((t) => t.runner === "aipex")
              .map((t) => t.openPageMs),
          ),
          discoverElementMs: stats(
            coldTrials
              .filter((t) => t.runner === "aipex")
              .map((t) => t.discoverElementMs),
          ),
          totalColdToDoneMs: stats(
            coldTrials
              .filter((t) => t.runner === "aipex")
              .map((t) => t.totalColdToDoneMs),
          ),
          payloadChars: stats(
            coldTrials
              .filter((t) => t.runner === "aipex")
              .map((t) => t.payloadChars),
          ),
        },
        playwright: aipexOnly
          ? undefined
          : {
              connectMs: stats(
                coldTrials
                  .filter((t) => t.runner === "playwright")
                  .map((t) => t.connectMs),
              ),
              openPageMs: stats(
                coldTrials
                  .filter((t) => t.runner === "playwright")
                  .map((t) => t.openPageMs),
              ),
              discoverElementMs: stats(
                coldTrials
                  .filter((t) => t.runner === "playwright")
                  .map((t) => t.discoverElementMs),
              ),
              totalColdToDoneMs: stats(
                coldTrials
                  .filter((t) => t.runner === "playwright")
                  .map((t) => t.totalColdToDoneMs),
              ),
              payloadChars: stats(
                coldTrials
                  .filter((t) => t.runner === "playwright")
                  .map((t) => t.payloadChars),
              ),
            },
      },
      warmPrimitives: warmResults,
    };

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, `${JSON.stringify(summary, null, 2)}\n`);
    console.log(`\nSaved cold-start & warm primitive metrics to ${OUT_FILE}`);
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
