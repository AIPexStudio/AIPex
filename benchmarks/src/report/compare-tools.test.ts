import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { compareTools, writeReport } from "./compare-tools.js";

function fixture(suite: string, after: boolean) {
  const meta = {
    suite,
    model: "chat",
    judgeModel: "judge",
    totalTasks: 2,
    aipexToolCount: after ? 25 : 43,
    exposedToolCount: after ? 21 : 37,
  };
  const run = {
    suite,
    taskId: `${suite},A`,
    runner: "aipex",
    pass: !after,
    prompt: "Read the page",
    startUrl:
      suite === "webvoyager"
        ? "https://example.org/"
        : `http://localhost/test?seed=42&runId=${after}`,
    stopReason: after ? "timeout" : "oracle_done",
    maxTurns: 30,
    timeoutMs: 90000,
    wallTimeMs: after ? 90000 : 1500,
    totalToolTimeMs: 100,
    toolCallCount: 1,
    totalPromptTokens: 100,
    totalCompletionTokens: 10,
    totalTokens: 110,
    llmCalls: [
      { turn: 1, promptTokens: after ? 40 : 50 },
      { turn: 2, promptTokens: after ? 60 : 50 },
    ],
  };
  const other = {
    ...run,
    taskId: `${suite}-B`,
    pass: after,
    stopReason: "agent_done",
    wallTimeMs: 500,
    toolCallCount: 3,
  };
  const runs = after
    ? [other, run]
    : [run, other, { ...run, runner: "playwright" }];
  return { meta, runs };
}

describe("AIPex tool comparison", () => {
  let dir: string;
  let before: string;
  let after: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "aipex-comparison-"));
    before = path.join(dir, "before");
    after = path.join(dir, "after");
    for (const version of [before, after]) {
      fs.mkdirSync(version);
      for (const suite of ["miniwob", "capabilities", "webvoyager"]) {
        fs.writeFileSync(
          path.join(version, `${suite}.json`),
          JSON.stringify(fixture(suite, version === after)),
        );
      }
    }
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  function changeAfter(mutate: (value: ReturnType<typeof fixture>) => void) {
    const value = fixture("miniwob", true);
    mutate(value);
    fs.writeFileSync(path.join(after, "miniwob.json"), JSON.stringify(value));
  }

  it("matches task ids regardless of order, includes timeouts and exports both tables", () => {
    const report = compareTools(before, after);
    expect(report.groups[0].before).toMatchObject({
      n: 6,
      passed: 3,
      passRate: 0.5,
      avgWallSec: 1,
      medianWallSec: 1,
      avgToolCalls: 2,
      totalToolCalls: 12,
      totalToolSec: 0.6,
      totalPromptTokens: 600,
      totalCompletionTokens: 60,
      totalTokens: 660,
      avgFirstPromptTokens: 50,
      firstPromptPairs: 6,
    });
    expect(report.groups[1].after).toMatchObject({
      n: 2,
      passed: 1,
      avgWallSec: 45.25,
      medianWallSec: 45.25,
      avgFirstPromptTokens: 40,
    });
    expect(report.fixes.map((t) => t.taskId)).toEqual([
      "miniwob-B",
      "capabilities-B",
      "webvoyager-B",
    ]);
    expect(report.regressions.map((t) => t.taskId)).toEqual([
      "miniwob,A",
      "capabilities,A",
      "webvoyager,A",
    ]);
    writeReport(report, dir);
    const read = (file: string) =>
      fs.readFileSync(path.join(dir, file), "utf8");
    expect(JSON.parse(read("comparison.json"))).toEqual(report);
    expect(read("comparison.md")).toContain("失败 (timeout)");
    expect(read("comparison.md")).toContain("-20%");
    expect(read("comparison.csv").trim().split("\n")).toHaveLength(9);
    expect(read("tasks.csv")).toContain('"miniwob,A",after');
  });

  it("uses only paired first turns and never treats absent usage as zero", () => {
    changeAfter(({ runs }) => {
      runs[0].llmCalls.shift();
      runs[1].llmCalls[0].promptTokens = 0;
    });
    const result = compareTools(before, after);
    expect(result.groups[0].before.firstPromptPairs).toBe(4);
    expect(result.groups[1].before.avgFirstPromptTokens).toBeNull();
    expect(result.groups[1].after.totalTokens).toBeNull();
    expect(result.groups[0].after.totalPromptTokens).toBeNull();
    expect(result.groups[0].after.n).toBe(6);
  });

  it("rejects duplicates, missing records and mismatched ids", () => {
    changeAfter(({ runs }) => runs.push(runs[0]));
    expect(() => compareTools(before, after)).toThrow("重复任务");
    changeAfter(({ runs }) => runs.pop());
    expect(() => compareTools(before, after)).toThrow("任务数量不符");
    changeAfter(({ runs }) => {
      runs[0].taskId = "unexpected";
    });
    expect(() => compareTools(before, after)).toThrow("合并前缺少任务");
  });

  it("rejects inconsistent models, judge models, prompts and budgets", () => {
    changeAfter(({ meta }) => {
      meta.model = "other";
    });
    expect(() => compareTools(before, after)).toThrow("模型");
    changeAfter(({ meta }) => {
      meta.judgeModel = "other";
    });
    expect(() => compareTools(before, after)).toThrow("裁判");
    changeAfter(({ runs }) => {
      runs[0].prompt = "Other task";
    });
    expect(() => compareTools(before, after)).toThrow("任务内容");
    changeAfter(({ runs }) => {
      runs[0].startUrl = "http://localhost/test?seed=99";
    });
    expect(() => compareTools(before, after)).toThrow("任务内容");
    for (const key of ["maxTurns", "timeoutMs"] as const) {
      changeAfter(({ runs }) => {
        runs[0][key] += 1;
      });
      expect(() => compareTools(before, after)).toThrow(key);
    }
  });
});
