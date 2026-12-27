/**
 * From benchmarks/ with the benchmark dependencies installed:
 * npx tsx src/report/compare-tools.ts --before results-before --after results-after --out comparison
 * Each input directory needs miniwob.json, capabilities.json and webvoyager.json
 * in run-suite format. Only AIPex runs are compared, including failures and timeouts.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import type { AnyTask, RunResult } from "../types.js";

const suites = ["miniwob", "capabilities", "webvoyager"] as const;
type Suite = RunResult["suite"];
type Budget = Partial<Pick<AnyTask, "maxTurns" | "timeoutMs">> & {
  maxTokens?: number;
};
type Run = RunResult & Budget;
type Meta = Budget & {
  suite: Suite;
  model: string;
  judgeModel: string;
  totalTasks: number;
  aipexToolCount: number;
  exposedToolCount?: number;
};

function readSuite(dir: string, suite: Suite) {
  const file = path.join(dir, `${suite}.json`);
  const { meta, runs }: { meta: Meta; runs: Run[] } = JSON.parse(
    fs.readFileSync(file, "utf8"),
  );
  if (
    meta.suite !== suite ||
    !meta.model ||
    (suite === "webvoyager" && !meta.judgeModel)
  ) {
    throw new Error(`${file} 缺少模型或套件信息`);
  }
  const tasks = new Map<string, Run>();
  for (const run of runs) {
    if (run.runner !== "aipex") continue;
    if (
      run.suite !== suite ||
      !run.taskId ||
      typeof run.pass !== "boolean" ||
      ![run.wallTimeMs, run.totalToolTimeMs, run.toolCallCount].every(
        (v) => Number.isFinite(v) && v >= 0,
      )
    ) {
      throw new Error(`${file} 任务数据无效 ${run.taskId}`);
    }
    if (tasks.has(run.taskId))
      throw new Error(`${file} 重复任务 ${run.taskId}`);
    tasks.set(run.taskId, run);
  }
  if (tasks.size === 0 || tasks.size !== meta.totalTasks) {
    throw new Error(
      `${file} 任务数量不符，预期 ${meta.totalTasks}，实际 ${tasks.size}`,
    );
  }
  return { meta, tasks };
}

function readVersion(dir: string) {
  const results = suites.map((suite) => readSuite(dir, suite));
  const { model, aipexToolCount, exposedToolCount } = results[0].meta;
  for (const { meta } of results) {
    if (
      meta.model !== model ||
      meta.aipexToolCount !== aipexToolCount ||
      meta.exposedToolCount !== exposedToolCount
    ) {
      throw new Error(`${dir} 各套件的模型或工具数不一致`);
    }
  }
  const judgeModel = results[2].meta.judgeModel;
  return {
    results,
    config: {
      model,
      judgeModel,
      aipexToolCount,
      exposedToolCount: exposedToolCount ?? null,
    },
  };
}

function metrics(run: Run) {
  const first = run.llmCalls?.find((call) => call.turn === 1)?.promptTokens;
  // The provider adapter records zero prompt tokens when usage is absent.
  const missingUsage = run.llmCalls?.some((call) => !(call.promptTokens > 0));
  return {
    pass: run.pass,
    stopReason: run.stopReason,
    wallTimeMs: run.wallTimeMs,
    toolCallCount: run.toolCallCount,
    totalToolTimeMs: run.totalToolTimeMs,
    totalPromptTokens: missingUsage ? null : (run.totalPromptTokens ?? null),
    totalCompletionTokens: missingUsage
      ? null
      : (run.totalCompletionTokens ?? null),
    totalTokens: missingUsage ? null : (run.totalTokens ?? null),
    firstPromptTokens: first && first > 0 ? first : null,
  };
}

function target(run: Run) {
  if (run.suite === "webvoyager") return run.startUrl;
  // Local fixture hosts and run ids vary, but the path, seed and timeout must match.
  const url = new URL(run.startUrl);
  url.searchParams.delete("runId");
  url.searchParams.sort();
  return url.pathname + url.search + url.hash;
}

function pairRuns(
  before: ReturnType<typeof readSuite>,
  after: ReturnType<typeof readSuite>,
) {
  const { suite } = before.meta;
  if (
    before.meta.model !== after.meta.model ||
    before.meta.judgeModel !== after.meta.judgeModel
  ) {
    throw new Error(`${suite} 模型或裁判不一致`);
  }
  for (const id of after.tasks.keys()) {
    if (!before.tasks.has(id)) throw new Error(`${suite} 合并前缺少任务 ${id}`);
  }
  return Array.from(before.tasks, ([taskId, a]) => {
    const b = after.tasks.get(taskId);
    if (!b) throw new Error(`${suite} 合并后缺少任务 ${taskId}`);
    if (
      a.prompt !== b.prompt ||
      a.category !== b.category ||
      target(a) !== target(b) ||
      a.judge?.model !== b.judge?.model
    ) {
      throw new Error(`${suite} ${taskId} 任务内容或裁判不一致`);
    }
    const budget: Budget = {};
    for (const key of ["maxTurns", "timeoutMs", "maxTokens"] as const) {
      const value = a[key] ?? before.meta[key];
      if (value !== (b[key] ?? after.meta[key]))
        throw new Error(`${suite} ${taskId} ${key} 不一致`);
      budget[key] = value;
    }
    return { suite, taskId, ...budget, before: metrics(a), after: metrics(b) };
  });
}

type Pair = ReturnType<typeof pairRuns>[number];

function sum(values: number[]) {
  return values.reduce((s, v) => s + v, 0);
}

function summarize(pairs: Pair[], version: "before" | "after") {
  const runs = pairs.map((p) => p[version]);
  const n = runs.length;
  const passed = runs.filter((r) => r.pass).length;
  const wall = runs.map((r) => r.wallTimeMs / 1000).sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const totalToolCalls = sum(runs.map((r) => r.toolCallCount));
  const first = pairs.flatMap((p) =>
    p.before.firstPromptTokens !== null && p.after.firstPromptTokens !== null
      ? [p[version].firstPromptTokens!]
      : [],
  );
  function tokens(
    key: "totalPromptTokens" | "totalCompletionTokens" | "totalTokens",
  ) {
    const values = runs.map((r) => r[key]);
    return values.every((v) => v !== null) ? sum(values) : null;
  }
  return {
    n,
    passed,
    passRate: passed / n,
    avgWallSec: sum(wall) / n,
    medianWallSec: n % 2 ? wall[mid] : (wall[mid - 1] + wall[mid]) / 2,
    totalToolCalls,
    avgToolCalls: totalToolCalls / n,
    totalToolSec: sum(runs.map((r) => r.totalToolTimeMs)) / 1000,
    totalPromptTokens: tokens("totalPromptTokens"),
    totalCompletionTokens: tokens("totalCompletionTokens"),
    totalTokens: tokens("totalTokens"),
    firstPromptPairs: first.length,
    avgFirstPromptTokens: first.length ? sum(first) / first.length : null,
  };
}

export function compareTools(beforeDir: string, afterDir: string) {
  const before = readVersion(beforeDir);
  const after = readVersion(afterDir);
  const tasks = before.results.flatMap((result, i) =>
    pairRuns(result, after.results[i]),
  );
  const groups = ["all", ...suites].map((suite) => {
    const pairs = tasks.filter((p) => suite === "all" || p.suite === suite);
    return {
      suite,
      before: summarize(pairs, "before"),
      after: summarize(pairs, "after"),
    };
  });
  const changes = (passed: boolean) =>
    tasks
      .filter((p) => p.before.pass === passed && p.after.pass !== passed)
      .map(({ suite, taskId }) => ({ suite, taskId }));
  return {
    before: before.config,
    after: after.config,
    groups,
    regressions: changes(true),
    fixes: changes(false),
    tasks,
  };
}

type Report = ReturnType<typeof compareTools>;
type Summary = ReturnType<typeof summarize>;

function markdown(report: Report) {
  const { before, after, groups, regressions, fixes, tasks } = report;
  const display = (n: number | null) =>
    n === null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const text = (s: string) => s.replaceAll("|", "\\|").replace(/[\r\n]/g, " ");
  const list = (changes: Report["fixes"]) =>
    changes.map((t) => text(t.taskId)).join("、") || "无";
  const pass = (s: Summary) =>
    `${s.passed}/${s.n}（${(s.passRate * 100).toFixed(1)}%）`;
  const delta = (key: keyof Summary) => {
    const a = groups[0].before[key];
    const b = groups[0].after[key];
    if (a === null || b === null) return "—";
    const sign = b > a ? "+" : "";
    if (key === "passRate") return `${sign}${display(100 * (b - a))} 个百分点`;
    return a === 0 ? "—" : `${sign}${display((100 * (b - a)) / a)}%`;
  };
  const metric = (title: string, key: keyof Summary) => {
    const render = (s: Summary) =>
      key === "passRate" ? pass(s) : display(s[key]);
    const cells = groups.map((g) => `${render(g.before)} → ${render(g.after)}`);
    return `| ${title} | ${cells.join(" | ")} | ${delta(key)} |`;
  };
  const status = (r: Pair["before"]) =>
    r.pass ? "通过" : `失败 (${r.stopReason})`;
  const hasBudget = tasks.every(
    (p) => p.maxTurns !== undefined && p.timeoutMs !== undefined,
  );
  return [
    "# AIPex 工具合并前后对比",
    "",
    `执行模型为 ${text(before.model)}，WebVoyager 裁判为 ${text(before.judgeModel)}。`,
    `MCP 工具数为 ${before.aipexToolCount} → ${after.aipexToolCount}，模型可见工具数为 ${display(before.exposedToolCount)} → ${display(after.exposedToolCount)}。`,
    hasBudget
      ? "各题的轮次与超时上限已核对一致。"
      : "部分记录缺少轮次或超时上限，无法完整核对预算。",
    "",
    "## 总体与分组",
    "",
    "箭头从合并前指向合并后。通过与否取自 pass，耗时和调用次数包含失败与超时任务，墙钟时间不含页面准备和清理。",
    "",
    "| 指标 | 总体 | MiniWoB++ | Capabilities | WebVoyager | 总体变化 |",
    "|---|---:|---:|---:|---:|---:|",
    metric("通过数与通过率", "passRate"),
    metric("平均墙钟时间（秒）", "avgWallSec"),
    metric("中位墙钟时间（秒）", "medianWallSec"),
    metric("工具调用总次数", "totalToolCalls"),
    metric("平均工具调用次数", "avgToolCalls"),
    metric("工具总耗时（秒）", "totalToolSec"),
    metric("输入 token", "totalPromptTokens"),
    metric("输出 token", "totalCompletionTokens"),
    metric("总 token", "totalTokens"),
    metric("平均首轮输入 token", "avgFirstPromptTokens"),
    `| 首轮输入有效配对数 | ${groups.map((g) => g.before.firstPromptPairs).join(" | ")} | — |`,
    "",
    "首轮均值仅统计两边都记录了首轮输入的任务。缺失值以 — 标记，任一题缺失的 token 指标不计算该组对应总量。",
    "",
    "## 通过状态变化",
    "",
    `- 新增失败（${regressions.length}）${list(regressions)}`,
    `- 修复（${fixes.length}）${list(fixes)}`,
    "",
    "## 逐题结果",
    "",
    "| 套件 | 任务 | 结果 | 墙钟时间（秒） | 工具次数 | 工具耗时（秒） | 总 token | 首轮输入 token |",
    "|---|---|---|---:|---:|---:|---:|---:|",
    ...tasks.map(
      ({ suite, taskId, before: a, after: b }) =>
        `| ${suite} | ${text(taskId)} | ${status(a)} → ${status(b)} | ${display(a.wallTimeMs / 1000)} → ${display(b.wallTimeMs / 1000)} | ${a.toolCallCount} → ${b.toolCallCount} | ${display(a.totalToolTimeMs / 1000)} → ${display(b.totalToolTimeMs / 1000)} | ${display(a.totalTokens)} → ${display(b.totalTokens)} | ${display(a.firstPromptTokens)} → ${display(b.firstPromptTokens)} |`,
    ),
    "",
  ].join("\n");
}

function csv(rows: Record<string, unknown>[]) {
  const fields = Object.keys(rows[0]);
  const lines = rows.map((row) =>
    fields
      .map((key) => {
        const value = String(row[key] ?? "");
        return /[,"\r\n]/.test(value)
          ? `"${value.replaceAll('"', '""')}"`
          : value;
      })
      .join(","),
  );
  return [fields.join(","), ...lines, ""].join("\r\n");
}

export function writeReport(report: Report, out: string) {
  const versions = ["before", "after"] as const;
  const summary = report.groups.flatMap((group) =>
    versions.map((version) => ({
      suite: group.suite,
      version,
      ...report[version],
      ...group[version],
    })),
  );
  const tasks = report.tasks.flatMap((task) =>
    versions.map((version) => ({
      suite: task.suite,
      taskId: task.taskId,
      version,
      maxTurns: task.maxTurns,
      timeoutMs: task.timeoutMs,
      maxTokens: task.maxTokens,
      ...task[version],
    })),
  );
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "comparison.md"), markdown(report));
  fs.writeFileSync(path.join(out, "comparison.csv"), csv(summary));
  fs.writeFileSync(path.join(out, "tasks.csv"), csv(tasks));
  fs.writeFileSync(
    path.join(out, "comparison.json"),
    `${JSON.stringify(report, null, 2)}\n`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const {
    values: { before, after, out },
  } = parseArgs({
    options: {
      before: { type: "string" },
      after: { type: "string" },
      out: { type: "string" },
    },
  });
  if (!before || !after || !out) {
    throw new Error(
      "npx tsx src/report/compare-tools.ts --before <dir> --after <dir> --out <dir>",
    );
  }
  writeReport(compareTools(before, after), out);
  console.log(path.resolve(out, "comparison.md"));
}
