import {
  createToolProgress,
  interactionGuide,
  normalizeTabId,
} from "../../../packages/browser-runtime/src/tools/tool-progress.js";
import {
  type ChatMessage,
  callDeepSeek,
  mcpToolToOpenAiTool,
} from "../llm/deepseek.js";
import {
  extractCreatedTabId,
  extractTabIdsFromAipex,
  extractUrlsFromText,
  type NormalizedTool,
  type UnifiedMcpClient,
} from "../mcp/client.js";
import type {
  LlmCallRecord,
  RunnerName,
  RunResult,
  ToolCallRecord,
} from "../types.js";
import {
  benchmarkTools,
  listTabs,
  openTab,
  permittedCall,
} from "./aipex-tools.js";

const COMMON_SYSTEM_PROMPT = `You are a careful, fast browser automation agent completing a single benchmark task.
Rules:
1. Accomplish the task accurately using ONLY the provided browser tools.
2. Be concise and efficient: do not repeat unnecessary tool calls once the task is done.
3. For local tasks that display "TASK FINISHED" or succeed visually, stop immediately and summarize what you did.
4. For information-retrieval tasks, report exact facts, numbers, titles, or text observed directly on the page. Never fabricate answers.
5. If a page blocks access (e.g., CAPTCHA or bot protection), stop and report that clearly.`;

export function aipexHint(tools: NormalizedTool[]) {
  const has = (name: string) => tools.some((tool) => tool.name === name);
  const read = has("read_page")
    ? "read_page(tabId, mode=content)"
    : "extract_page_data(tabId, includeTabs=false, includeRawText=true)";
  const tabs = has("get_tabs") ? "get_tabs(action=all)" : "get_all_tabs";
  const fill = has("fill")
    ? "fill(action=text|form|select)"
    : "fill_element_by_uid, fill_form, select_option";
  return `
- Use only the assigned tabId. For a task-created child use ${tabs} to locate it. Never touch unrelated tabs.
- For controls, start with search_elements(tabId, query), e.g. '*' on small widgets or '{button,input,textbox,textarea,select,link,StaticText}*'. Use fresh UIDs with click, ${fill}, drag_and_drop or press_key. Reuse snapshotPreview after actions.
- For articles, listings, model cards and tables use ${read} directly. Do not click through in-page tabs just to read.
- ${interactionGuide}
- Use evaluate_script only for missing controls or missing facts. Act once you have a selector. If a tool reports no progress, change approach now. Stop on HTTP 429 or bot checks. Screenshots are not visible to this text-only model.`;
}

const PLAYWRIGHT_HINT = `
Tool usage hint (Playwright MCP):
- Start with \`browser_snapshot\` to inspect the accessibility tree and element \`ref\`s.
- Act using \`browser_click\`, \`browser_type\`, \`browser_fill_form\`, \`browser_select_option\`, \`browser_hover\`, \`browser_drag\`, \`browser_file_upload\`, \`browser_tabs\`, etc.`;

export interface RunAgentTaskOptions {
  client: UnifiedMcpClient;
  tools: NormalizedTool[];
  runner: RunnerName;
  runOrder: number;
  taskId: string;
  suite: "miniwob" | "capabilities" | "webvoyager";
  category: string;
  startUrl: string;
  prompt: string;
  maxTurns: number;
  timeoutMs: number;
  runId: string;
  oracleCheck?: () => Promise<{
    done: boolean;
    pass: boolean;
    reason: string | null;
    details?: Record<string, unknown>;
  } | null>;
  initialAipexTabIds?: Set<number>;
  pageSettleMs?: number;
  fullCatalog?: boolean;
}

export async function runAgentTask(
  opts: RunAgentTaskOptions,
): Promise<RunResult> {
  const startedAt = new Date().toISOString();
  const errors: string[] = [];
  const toolCalls: ToolCallRecord[] = [];
  const llmCalls: LlmCallRecord[] = [];
  const visitedUrls = new Set<string>([opts.startUrl]);
  const createdAipexTabs: number[] = [];

  // 1. Setup: open startUrl BEFORE starting the benchmark timer
  const setupT0 = performance.now();
  let assignedTabId: number | null = null;

  try {
    if (opts.runner === "aipex") {
      const res = await openTab(opts.client, opts.tools, opts.startUrl);
      assignedTabId = extractCreatedTabId(res.text);
      if (assignedTabId === null) {
        const tabsRes = await listTabs(opts.client, opts.tools);
        const nowIds = extractTabIdsFromAipex(tabsRes.text);
        const created = nowIds.find((id) => !opts.initialAipexTabIds?.has(id));
        assignedTabId = created ?? nowIds[nowIds.length - 1] ?? null;
      }
      if (assignedTabId !== null) {
        createdAipexTabs.push(assignedTabId);
      } else {
        throw new Error(
          `Could not determine created AIPex tabId from: ${res.text.slice(0, 200)}`,
        );
      }
    } else {
      const navRes = await opts.client.callTool("browser_navigate", {
        url: opts.startUrl,
      });
      if (navRes.isError) {
        errors.push(`Setup navigate error: ${navRes.text.slice(0, 200)}`);
      }
    }

    await new Promise((r) =>
      setTimeout(
        r,
        opts.pageSettleMs ?? (opts.suite === "webvoyager" ? 1800 : 650),
      ),
    );
  } catch (err) {
    errors.push(
      `Setup failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const setupMs = performance.now() - setupT0;

  const usableTools =
    opts.runner === "aipex"
      ? benchmarkTools(opts.tools, opts.fullCatalog)
      : opts.tools;
  const openAiTools = usableTools.map(mcpToolToOpenAiTool);
  const progress = opts.runner === "aipex" ? createToolProgress() : undefined;

  const systemPrompt =
    COMMON_SYSTEM_PROMPT +
    (opts.runner === "aipex" ? aipexHint(usableTools) : PLAYWRIGHT_HINT);

  const userContent =
    opts.runner === "aipex"
      ? `The target page is already open in tabId=${assignedTabId} at URL: ${opts.startUrl}\n\nTask:\n${opts.prompt}`
      : `The target page is already open in the current browser tab at URL: ${opts.startUrl}\n\nTask:\n${opts.prompt}`;

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userContent },
  ];

  // 2. Main ReAct Loop (timer starts here)
  const taskT0 = performance.now();
  let timeToOracleMs: number | null = null;
  let oracleDone = false;
  let oraclePass = false;
  let oracleReason: string | null = null;
  let oracleDetails: Record<string, unknown> | undefined;
  let finalAnswer = "";
  let stopReason: RunResult["stopReason"] = "max_turns";
  let turns = 0;

  try {
    if (
      errors.length > 0 &&
      opts.runner === "aipex" &&
      assignedTabId === null
    ) {
      stopReason = "error";
    } else {
      for (let turn = 1; turn <= opts.maxTurns; turn++) {
        if (performance.now() - taskT0 >= opts.timeoutMs) {
          stopReason = "timeout";
          break;
        }
        turns = turn;

        const pausedTools = progress
          ? usableTools.map(({ name }) => name).filter(progress.paused)
          : [];
        const llmRes = await callDeepSeek({
          messages,
          tools: pausedTools.length
            ? openAiTools.filter(
                (tool) => !pausedTools.includes(tool.function.name),
              )
            : openAiTools,
          temperature: 0,
          maxTokens: 1024,
        });

        llmCalls.push({
          turn,
          latencyMs: llmRes.latencyMs,
          promptTokens: llmRes.usage.promptTokens,
          completionTokens: llmRes.usage.completionTokens,
          totalTokens: llmRes.usage.totalTokens,
          cachedTokens: llmRes.usage.cachedTokens,
          cacheMissTokens: llmRes.usage.cacheMissTokens,
          finishReason: llmRes.finishReason,
          ...(pausedTools.length && { pausedTools }),
        });

        if (llmRes.toolCalls.length === 0) {
          finalAnswer = llmRes.content || "";
          stopReason = "agent_done";
          break;
        }

        messages.push({
          role: "assistant",
          content: llmRes.content || null,
          tool_calls: llmRes.toolCalls.map((tc) => ({
            id: tc.id,
            type: "function",
            function: {
              name: tc.name,
              arguments: tc.argumentsRaw,
            },
          })),
        });

        let stoppedByOracle = false;
        for (const tc of llmRes.toolCalls) {
          const args = progress
            ? normalizeTabId(tc.argumentsParsed)
            : tc.argumentsParsed;
          const forbidden =
            opts.runner === "aipex" &&
            !permittedCall(usableTools, tc.name, args.action);
          const protectedTab =
            opts.runner === "aipex" &&
            tc.name === "close_tab" &&
            typeof args.tabId === "number" &&
            opts.initialAipexTabIds?.has(args.tabId);
          const reason = forbidden
            ? "Refused: unavailable benchmark tool or action."
            : protectedTab
              ? "Refused: cannot close pre-existing user Chrome tab."
              : progress?.check(tc.name, args);
          if (reason) {
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: reason,
            });
            toolCalls.push({
              turn,
              name: tc.name,
              args,
              latencyMs: 0,
              rawPayloadChars: 0,
              sentPayloadChars: reason.length,
              truncated: false,
              hadImage: false,
              imageBytes: 0,
              isError: true,
              preview: reason,
              suppressed: true,
            });
            continue;
          }

          const tr = await opts.client.callTool(tc.name, args);
          const opensTab =
            opts.runner === "aipex" &&
            (tc.name === "create_new_tab" ||
              (tc.name === "navigate" && args.action === "new"));
          if (opensTab) {
            const newId = extractCreatedTabId(tr.text);
            if (newId !== null && !opts.initialAipexTabIds?.has(newId))
              createdAipexTabs.push(newId);
          }
          const isTabListing =
            tc.name === "get_all_tabs" || tc.name === "get_tabs";
          if (typeof args.url === "string") visitedUrls.add(args.url);
          if (!isTabListing) {
            for (const u of extractUrlsFromText(tr.text)) {
              if (
                opensTab ||
                (!u.includes("127.0.0.1") && !u.includes("localhost"))
              )
                visitedUrls.add(u);
            }
          }
          let result: unknown = tr.text;
          if (progress && tr.text.startsWith("{")) {
            try {
              result = JSON.parse(tr.text);
            } catch {
              /* A truncated response can be plain text. */
            }
          }
          const progressHint = progress?.observe(tc.name, args, result);
          const content = progressHint
            ? `${tr.text}\nAgent guidance: ${progressHint}`
            : tr.text;
          toolCalls.push({
            turn,
            name: tc.name,
            args,
            latencyMs: tr.latencyMs,
            rawPayloadChars: tr.rawPayloadChars,
            sentPayloadChars: content.length,
            truncated: tr.truncated,
            hadImage: tr.hadImage,
            imageBytes: tr.imageBytes,
            isError: tr.isError,
            preview: isTabListing
              ? "[REDACTED_TAB_LIST]"
              : tr.text.slice(0, 160),
            progressHint,
          });
          messages.push({ role: "tool", tool_call_id: tc.id, content });

          if (opts.oracleCheck) {
            const o = await opts.oracleCheck();
            if (o?.done) {
              oracleDone = true;
              oraclePass = o.pass;
              oracleReason = o.reason;
              oracleDetails = o.details;
              timeToOracleMs = performance.now() - taskT0;
              stopReason = "oracle_done";
              stoppedByOracle = true;
              break;
            }
          }
          if (performance.now() - taskT0 >= opts.timeoutMs) {
            stopReason = "timeout";
            stoppedByOracle = true;
            break;
          }
        }

        if (stoppedByOracle) break;
      }

      // Final oracle check in case completion fired right after last tool call
      if (!oracleDone && opts.oracleCheck) {
        await new Promise((r) => setTimeout(r, 250));
        const o = await opts.oracleCheck();
        if (o?.done) {
          oracleDone = true;
          oraclePass = o.pass;
          oracleReason = o.reason;
          oracleDetails = o.details;
          timeToOracleMs = performance.now() - taskT0;
          if (stopReason === "agent_done" || stopReason === "max_turns") {
            stopReason = "oracle_done";
          }
        }
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
    stopReason = "error";
  }

  const wallTimeMs = performance.now() - taskT0;

  // 3. Cleanup ONLY benchmark-created tabs
  try {
    if (opts.runner === "aipex" && opts.initialAipexTabIds) {
      const tabsRes = await listTabs(opts.client, opts.tools);
      const currentIds = extractTabIdsFromAipex(tabsRes.text);
      const toClose = new Set<number>(
        createdAipexTabs.filter((id) => !opts.initialAipexTabIds!.has(id)),
      );
      for (const id of currentIds) {
        if (!opts.initialAipexTabIds.has(id)) toClose.add(id);
      }
      for (const id of toClose) {
        await opts.client.callTool("close_tab", { tabId: id });
      }
    } else if (opts.runner === "playwright") {
      // Close any extra tabs and reset main tab to about:blank
      const listRes = await opts.client.callTool("browser_tabs", {
        action: "list",
      });
      const matches = [...listRes.text.matchAll(/^-\s*(\d+):/gm)].map((m) =>
        Number(m[1]),
      );
      for (const idx of matches.sort((a, b) => b - a)) {
        if (idx > 0) {
          await opts.client.callTool("browser_tabs", {
            action: "close",
            index: idx,
          });
        }
      }
      await opts.client.callTool("browser_navigate", { url: "about:blank" });
    }
  } catch (err) {
    errors.push(
      `Cleanup warning: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const totalLlmTimeMs = llmCalls.reduce((s, x) => s + x.latencyMs, 0);
  const totalToolTimeMs = toolCalls.reduce((s, x) => s + x.latencyMs, 0);
  const totalPromptTokens = llmCalls.reduce((s, x) => s + x.promptTokens, 0);
  const totalCompletionTokens = llmCalls.reduce(
    (s, x) => s + x.completionTokens,
    0,
  );
  const totalTokens = llmCalls.reduce((s, x) => s + x.totalTokens, 0);
  const cachedPromptTokens = llmCalls.reduce((s, x) => s + x.cachedTokens, 0);
  const cacheMissPromptTokens = llmCalls.reduce(
    (s, x) => s + x.cacheMissTokens,
    0,
  );
  const totalRawPayloadChars = toolCalls.reduce(
    (s, x) => s + x.rawPayloadChars,
    0,
  );
  const totalSentPayloadChars = toolCalls.reduce(
    (s, x) => s + x.sentPayloadChars,
    0,
  );
  const maxSinglePayloadChars = toolCalls.reduce(
    (m, x) => Math.max(m, x.rawPayloadChars),
    0,
  );
  const truncatedSnapshots = toolCalls.filter((x) => x.truncated).length;
  const screenshotCount = toolCalls.filter((x) => x.hadImage).length;

  return {
    taskId: opts.taskId,
    suite: opts.suite,
    category: opts.category,
    runner: opts.runner,
    runOrder: opts.runOrder,
    runId: opts.runId,
    maxTurns: opts.maxTurns,
    timeoutMs: opts.timeoutMs,
    startUrl: opts.startUrl,
    prompt: opts.prompt,
    pass: oracleDone ? oraclePass : false,
    oracleDone,
    oracleReason,
    oracleDetails,
    finalAnswer,
    stopReason,
    turns,
    toolCallCount: toolCalls.length,
    setupMs,
    wallTimeMs,
    timeToOracleMs,
    totalLlmTimeMs,
    totalToolTimeMs,
    totalPromptTokens,
    totalCompletionTokens,
    totalTokens,
    cachedPromptTokens,
    cacheMissPromptTokens,
    totalRawPayloadChars,
    totalSentPayloadChars,
    maxSinglePayloadChars,
    truncatedSnapshots,
    screenshotCount,
    visitedUrls: Array.from(visitedUrls).slice(0, 30),
    errors,
    toolCalls,
    llmCalls,
    startedAt,
    finishedAt: new Date().toISOString(),
  };
}
