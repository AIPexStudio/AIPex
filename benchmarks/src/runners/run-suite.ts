import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { benchmarkTools, listTabs } from "../agent/aipex-tools.js";
import { mcpToolToOpenAiTool } from "../llm/deepseek.js";
import { parseArgs } from "./options.js";
import "dotenv/config";
import { startBenchmarkServer } from "../../fixtures/server.js";
import { runAgentTask } from "../agent/loop.js";
import { blindJudgeWebVoyager } from "../eval/blind-judge.js";
import {
  extractTabIdsFromAipex,
  type NormalizedTool,
  UnifiedMcpClient,
} from "../mcp/client.js";
import type {
  AnyTask,
  CapabilityTask,
  MiniWobTask,
  RunnerName,
  RunResult,
  SuiteName,
  WebVoyagerTask,
} from "../types.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const DATASETS_DIR = path.join(ROOT, "datasets");

function loadTasks(suite: SuiteName, only?: Set<string>): AnyTask[] {
  const readJson = <T>(name: string): T =>
    JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, name), "utf8")) as T;

  let tasks: AnyTask[];
  if (suite === "miniwob") {
    tasks = readJson<MiniWobTask[]>("miniwob-30.json");
  } else if (suite === "capabilities") {
    tasks = readJson<CapabilityTask[]>("capabilities-10.json");
  } else if (suite === "webvoyager") {
    tasks = readJson<WebVoyagerTask[]>("webvoyager-15.json");
  } else {
    // pilot: 3 MiniWoB++ + 2 Capabilities
    const mw = readJson<MiniWobTask[]>("miniwob-30.json");
    const cap = readJson<CapabilityTask[]>("capabilities-10.json");
    const wantMw = new Set([
      "miniwob-click-button",
      "miniwob-enter-text",
      "miniwob-click-checkboxes",
    ]);
    const wantCap = new Set(["cap-large-dom-5000", "cap-shadow-dom"]);
    tasks = [
      ...mw.filter((t) => wantMw.has(t.id)),
      ...cap.filter((t) => wantCap.has(t.id)),
    ];
  }
  if (only) {
    tasks = tasks.filter((t) => only.has(t.id));
  }
  return tasks;
}

function buildStartUrl(
  task: AnyTask,
  mainOrigin: string,
  runId: string,
): string {
  if (task.suite === "miniwob") {
    return `${mainOrigin}${task.urlPath}?seed=${encodeURIComponent(task.seed)}&runId=${encodeURIComponent(runId)}&timeout=120000`;
  }
  if (task.suite === "capabilities") {
    return `${mainOrigin}${task.urlPath}?runId=${encodeURIComponent(runId)}`;
  }
  return task.web;
}

function getTaskPrompt(task: AnyTask): string {
  if (task.suite === "webvoyager") return task.ques;
  const uploadPath = path.join(ROOT, "fixtures", "assets", "sample-upload.txt");
  return task.prompt.replaceAll("{{UPLOAD_FILE_PATH}}", uploadPath);
}

function saveJsonAtomic(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(tmp, filePath);
}

async function main() {
  const { suite, resume, only, aipexOnly, outDir, toolProfile } = parseArgs();
  const tasks = loadTasks(suite, only);
  if (tasks.length === 0) {
    throw new Error(`No tasks found for suite=${suite}`);
  }

  const outFile = path.join(outDir, `${suite}.json`);
  const previous =
    resume && fs.existsSync(outFile)
      ? JSON.parse(fs.readFileSync(outFile, "utf8"))
      : null;
  const existingRuns: RunResult[] = previous?.runs ?? [];
  const doneKeys = new Set(existingRuns.map((r) => `${r.taskId}::${r.runner}`));
  const allRuns: RunResult[] = [...existingRuns];

  const needServer = suite !== "webvoyager";
  const server = needServer ? await startBenchmarkServer() : null;
  if (server) {
    console.log(
      `Fixture server ready: ${server.mainOrigin} & ${server.crossOrigin}`,
    );
  }

  const aipex = new UnifiedMcpClient({ runner: "aipex", toolProfile });
  const pw = new UnifiedMcpClient({ runner: "playwright" });

  let aipexTools: NormalizedTool[] = [];
  let pwTools: NormalizedTool[] = [];
  const initialAipexTabIds = new Set<number>();

  try {
    console.log("Connecting to AIPex MCP bridge...");
    const aConn = await aipex.connect();
    aipexTools = aConn.tools;
    console.log(
      `  AIPex connected in ${aConn.connectMs.toFixed(0)}ms (${aipexTools.length} tools)`,
    );
    if (aipexTools.length < 5) {
      throw new Error(
        `AIPex extension appears disconnected (only ${aipexTools.length} tools: ${aipexTools.map((t) => t.name).join(", ")})`,
      );
    }

    if (toolProfile && aipexTools.length !== Number(toolProfile))
      throw new Error(
        `Requested ${toolProfile} tools but received ${aipexTools.length}. Check the bridge build.`,
      );
    const exposed = benchmarkTools(aipexTools, !!toolProfile);
    const tabsBefore = await listTabs(aipex, aipexTools);
    for (const id of extractTabIdsFromAipex(tabsBefore.text)) {
      initialAipexTabIds.add(id);
    }
    console.log(
      `  Preserving ${initialAipexTabIds.size} pre-existing Chrome tabs`,
    );

    if (!aipexOnly) {
      console.log("Connecting to @playwright/mcp...");
      const pConn = await pw.connect();
      pwTools = pConn.tools;
      console.log(
        `  Playwright MCP connected in ${pConn.connectMs.toFixed(0)}ms (${pwTools.length} tools) | args=${pw.launchArgs.join(" ")}`,
      );
    }
    // Save metadata header
    const meta = {
      suite,
      generatedAt: new Date().toISOString(),
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      judgeModel: process.env.DEEPSEEK_JUDGE_MODEL || "deepseek-v4-pro",
      playwrightArgs: aipexOnly ? [] : pw.launchArgs,
      toolProfile,
      exposedToolCount: exposed.length,
      toolBytes: Buffer.byteLength(
        JSON.stringify(exposed.map(mcpToolToOpenAiTool)),
      ),
      aipexToolCount: aipexTools.length,
      playwrightToolCount: pwTools.length,
      initialChromeTabCount: initialAipexTabIds.size,
      totalTasks: tasks.length,
    };

    if (
      previous &&
      aipexOnly &&
      (previous.meta?.toolProfile !== toolProfile ||
        (toolProfile && previous.meta?.toolBytes !== meta.toolBytes) ||
        previous.meta?.aipexToolCount !== meta.aipexToolCount ||
        previous.meta?.exposedToolCount !== meta.exposedToolCount ||
        previous.meta?.model !== meta.model ||
        previous.meta?.judgeModel !== meta.judgeModel ||
        previous.meta?.totalTasks !== tasks.length ||
        existingRuns.some(
          (run) =>
            run.runner !== "aipex" ||
            !tasks.some((task) => task.id === run.taskId),
        ))
    )
      throw new Error("Benchmark configuration changed. Use a new --out-dir.");

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      // Interleave order to neutralize DeepSeek cache & network drift
      const order: RunnerName[] = aipexOnly
        ? ["aipex"]
        : i % 2 === 0
          ? ["aipex", "playwright"]
          : ["playwright", "aipex"];

      console.log(
        `\n[${i + 1}/${tasks.length}] ${task.id} (${task.category}) — order: ${order.join(" -> ")}`,
      );

      for (let oi = 0; oi < order.length; oi++) {
        const runner = order[oi];
        const key = `${task.id}::${runner}`;
        if (doneKeys.has(key)) {
          console.log(`  [${runner}] skipped (already completed)`);
          continue;
        }

        const runId = `${task.id}_${runner}_${crypto.randomBytes(4).toString("hex")}`;
        const startUrl = buildStartUrl(
          task,
          server?.mainOrigin ?? "http://127.0.0.1:4101",
          runId,
        );
        const prompt = getTaskPrompt(task);

        if (server) server.resetOracle(runId);

        const res = await runAgentTask({
          client: runner === "aipex" ? aipex : pw,
          tools: runner === "aipex" ? aipexTools : pwTools,
          runner,
          runOrder: oi + 1,
          fullCatalog: !!toolProfile,
          taskId: task.id,
          suite: task.suite,
          category: task.category,
          startUrl,
          prompt,
          maxTurns: task.maxTurns,
          timeoutMs: task.timeoutMs,
          runId,
          oracleCheck:
            server && task.suite !== "webvoyager"
              ? async () => {
                  const o = server.getOracle(runId);
                  if (!o) return null;
                  return {
                    done: o.done,
                    pass: o.pass,
                    reason: o.reason,
                    details: o.details,
                  };
                }
              : undefined,
          initialAipexTabIds:
            runner === "aipex" ? initialAipexTabIds : undefined,
        });

        if (task.suite === "webvoyager") {
          const judge = await blindJudgeWebVoyager(task.ques, task.web, res);
          res.judge = judge;
          res.pass = judge.pass;
          res.oracleReason = judge.rationale;
        }

        allRuns.push(res);
        doneKeys.add(key);
        saveJsonAtomic(outFile, { meta, runs: allRuns });

        const tag = res.pass ? "PASS" : "FAIL";
        console.log(
          `  [${runner.padEnd(10)}] ${tag} | wall=${(res.wallTimeMs / 1000).toFixed(2)}s (llm=${(res.totalLlmTimeMs / 1000).toFixed(2)}s, tool=${(res.totalToolTimeMs / 1000).toFixed(2)}s) | turns=${res.turns} | tools=${res.toolCallCount} | tok=${res.totalPromptTokens}+${res.totalCompletionTokens} | payload=${(res.totalRawPayloadChars / 1024).toFixed(1)}KB | stop=${res.stopReason}`,
        );
        if (res.errors.length > 0) {
          console.log(`    errors: ${res.errors.join("; ")}`);
        }
      }
    }

    // Verify user Chrome tab integrity
    const tabsAfter = await listTabs(aipex, aipexTools);
    const afterIds = extractTabIdsFromAipex(tabsAfter.text);
    const leaked = afterIds.filter((id) => !initialAipexTabIds.has(id));
    console.log(
      `\nChrome tab check: before=${initialAipexTabIds.size}, after=${afterIds.length}, leaked=${leaked.length}`,
    );
    if (leaked.length > 0) {
      for (const id of leaked) {
        await aipex.callTool("close_tab", { tabId: id });
      }
      console.log(`Cleaned up ${leaked.length} leaked benchmark tabs.`);
    }

    saveJsonAtomic(outFile, { meta, runs: allRuns });
    console.log(`Saved ${allRuns.length} runs to ${outFile}`);
  } finally {
    await aipex.close();
    if (!aipexOnly) await pw.close();
    if (server) await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
