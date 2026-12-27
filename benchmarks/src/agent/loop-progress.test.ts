import { afterEach, expect, it, vi } from "vitest";
import { callDeepSeek } from "../llm/deepseek.js";
import type { UnifiedMcpClient } from "../mcp/client.js";
import { runAgentTask } from "./loop.js";

vi.mock(import("../llm/deepseek.js"), async (load) => ({
  ...(await load()),
  callDeepSeek: vi.fn(),
}));

afterEach(() => vi.resetAllMocks());

const startUrl = "https://example.org/";
const go = { action: "go", tabId: "42", url: `${startUrl}next` };
const response = '{"success":true}';

async function run(steps: [string, Record<string, unknown>][]) {
  const callTool = vi.fn(
    async (name: string, args: Record<string, unknown>) => {
      const text =
        name === "get_tabs"
          ? '{"tabs":[{"id":7},{"id":42},{"id":43}]}'
          : args.action === "new"
            ? '{"tabId":42}'
            : response;
      return {
        text,
        latencyMs: 2,
        rawPayloadChars: text.length,
        sentPayloadChars: text.length,
        truncated: false,
        hadImage: false,
        imageBytes: 0,
        isError: false,
      };
    },
  );
  let turn = 0;
  const model = vi.mocked(callDeepSeek).mockImplementation(async () => {
    const step = steps[turn++];
    return {
      content: step ? "" : "Finished",
      finishReason: step ? "tool_calls" : "stop",
      latencyMs: 5,
      usage: {
        promptTokens: 10,
        completionTokens: 2,
        totalTokens: 12,
        cachedTokens: 3,
        cacheMissTokens: 7,
      },
      toolCalls: step
        ? [
            {
              id: String(turn),
              name: step[0],
              argumentsRaw: JSON.stringify(step[1]),
              argumentsParsed: step[1],
            },
          ]
        : [],
    };
  });
  const result = await runAgentTask({
    client: { callTool } as unknown as UnifiedMcpClient,
    tools: [
      "get_tabs",
      "navigate",
      "close_tab",
      "evaluate_script",
      "click",
    ].map((name) => ({ name })),
    runner: "aipex",
    runId: "run",
    runOrder: 1,
    suite: "capabilities",
    taskId: "tools",
    category: "navigation",
    startUrl,
    prompt: "Open the next page",
    maxTurns: steps.length + 1,
    timeoutMs: 5000,
    pageSettleMs: 0,
    initialAipexTabIds: new Set([7]),
  });
  expect(result.errors).toEqual([]);
  const messages = model.mock.calls
    .at(-1)![0]
    .messages.filter((m) => m.role === "tool");
  return { result, messages, callTool };
}

it("protects pre-existing tabs even with string IDs and cleans up the task and child tabs once", async () => {
  const { result, messages, callTool } = await run([
    ["close_tab", { tabId: "7" }],
  ]);
  expect(callTool.mock.calls).toEqual([
    ["navigate", { action: "new", url: startUrl }],
    ["get_tabs", { action: "all" }],
    ["close_tab", { tabId: 42 }],
    ["close_tab", { tabId: 43 }],
  ]);
  expect(result.toolCalls[0]).toMatchObject({
    args: { tabId: 7 },
    suppressed: true,
    isError: true,
  });
  expect(messages[0].content).toContain("pre-existing");
});

it("warns on the second navigation, suppresses the third and accounts for model usage and sent hints", async () => {
  const { result, messages, callTool } = await run([
    ["navigate", go],
    ["navigate", go],
    ["navigate", go],
  ]);
  expect(
    callTool.mock.calls.filter(([, args]) => args.action === "go"),
  ).toEqual([
    ["navigate", { ...go, tabId: 42 }],
    ["navigate", { ...go, tabId: 42 }],
  ]);
  const [, second, third] = result.toolCalls;
  expect(second.progressHint).toBeTruthy();
  expect(messages[1].content).toBe(
    `${response}\nAgent guidance: ${second.progressHint}`,
  );
  expect(messages[2]).toMatchObject({
    tool_call_id: "3",
    content: third.preview,
  });
  expect(third).toMatchObject({
    suppressed: true,
    isError: true,
    rawPayloadChars: 0,
    latencyMs: 0,
  });
  expect(result).toMatchObject({
    stopReason: "agent_done",
    turns: 4,
    toolCallCount: 3,
    totalToolTimeMs: 4,
    totalLlmTimeMs: 20,
    totalTokens: 48,
    cachedPromptTokens: 12,
    cacheMissPromptTokens: 28,
    totalRawPayloadChars: 2 * response.length,
    totalSentPayloadChars: messages.reduce(
      (sum, m) => sum + m.content!.length,
      0,
    ),
  });
});

it("stops advertising stalled probes until a new action", async () => {
  const script = { tabId: 42, expression: "document.title" };
  const { result } = await run([
    ["evaluate_script", script],
    ["evaluate_script", script],
    ["evaluate_script", script],
    ["click", { tabId: 42, uid: "next" }],
  ]);
  expect(result.llmCalls.map((call) => call.pausedTools ?? [])).toEqual([
    [],
    [],
    [],
    ["evaluate_script"],
    [],
  ]);
  const menus = vi
    .mocked(callDeepSeek)
    .mock.calls.map(([call]) => call.tools?.map((tool) => tool.function.name));
  expect(menus[3]).not.toContain("evaluate_script");
  expect(menus[4]).toContain("evaluate_script");
});
