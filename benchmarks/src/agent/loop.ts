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
  isCompact,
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

const AIPEX_HINT = `
Tool usage hint (AIPex MCP):
- Start with \`search_elements(tabId, pattern)\` using glob patterns (e.g., \`{button,input,textbox,textarea,select,a,link,StaticText}*\` or \`*\` on compact widgets) to get both visible text and UIDs in 1 call (do NOT call \`extract_page_data\` with \`includeTabs=true\` on interactive widgets, as it clicks in-page tabs).
- On compact pages (<=300 DOM nodes), action tools (\`click\`, \`fill_element_by_uid\`, \`hover_element_by_uid\`, \`select_option\`, \`drag_and_drop\`, \`press_key\`) automatically return a compact \`snapshotPreview\` with fresh UIDs — act directly on it without redundant \`extract_page_data\` or \`search_elements\` calls.
- To read full articles, listings, model cards, or tables on content/search pages, prefer \`extract_page_data(tabId, includeTabs=false, includeRawText=true)\` in 1 call instead of multi-turn \`evaluate_script\` scraping.
- Act using \`click\`, \`fill_element_by_uid\`, \`fill_form\`, \`select_option\`, \`drag_and_drop\` (supports UID, CSS selector, or deltaX/deltaY offsets), \`hover_element_by_uid\`, \`press_key\`, \`wait_for\`, \`upload_file_to_input\`, \`scroll_to_element\`.
- Reserve \`evaluate_script\` + CSS \`selector\` fallbacks specifically for missing non-semantic icons/widgets when \`search_elements\` cannot find a control; do NOT loop \`wait_for\` on Cloudflare/CAPTCHA pages. Use \`computer\` only as a last resort.
- Operate ONLY on the provided \`tabId\` (unless the task itself opens a child tab, in which case inspect \`get_all_tabs\` to find the newly opened child tab — never touch unrelated pre-existing tabs).`;

const COMPACT_HINT = AIPEX_HINT.replaceAll(
  "fill_element_by_uid",
  "fill(action=text)",
)
  .replaceAll("select_option", "fill(action=select)")
  .replaceAll("fill_form", "fill(action=form)")
  .replaceAll("get_all_tabs", "get_tabs(action=all)");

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
    opts.runner === "aipex" ? benchmarkTools(opts.tools) : opts.tools;
  const openAiTools = usableTools.map(mcpToolToOpenAiTool);

  const systemPrompt =
    COMMON_SYSTEM_PROMPT +
    (opts.runner === "aipex"
      ? isCompact(opts.tools)
        ? COMPACT_HINT
        : AIPEX_HINT
      : PLAYWRIGHT_HINT);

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

        const llmRes = await callDeepSeek({
          messages,
          tools: openAiTools,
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
          const forbidden = !permittedCall(
            usableTools,
            tc.name,
            tc.argumentsParsed.action,
          );
          if (
            opts.runner === "aipex" &&
            (forbidden ||
              (tc.name === "close_tab" &&
                typeof tc.argumentsParsed.tabId === "number" &&
                opts.initialAipexTabIds?.has(tc.argumentsParsed.tabId)))
          ) {
            const blockedMsg = forbidden
              ? "Refused: unavailable benchmark tool or action."
              : "Refused: cannot close pre-existing user Chrome tab.";
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: blockedMsg,
            });
            toolCalls.push({
              turn,
              name: tc.name,
              args: tc.argumentsParsed,
              latencyMs: 0,
              rawPayloadChars: blockedMsg.length,
              sentPayloadChars: blockedMsg.length,
              truncated: false,
              hadImage: false,
              imageBytes: 0,
              isError: true,
              preview: blockedMsg,
            });
            continue;
          }

          if (
            opts.runner === "aipex" &&
            (tc.name === "create_new_tab" ||
              (tc.name === "navigate" && tc.argumentsParsed.action === "new"))
          ) {
            const tr = await opts.client.callTool(tc.name, tc.argumentsParsed);
            const newId = extractCreatedTabId(tr.text);
            if (newId !== null && !opts.initialAipexTabIds?.has(newId)) {
              createdAipexTabs.push(newId);
            }
            for (const u of extractUrlsFromText(tr.text)) visitedUrls.add(u);
            if (typeof tc.argumentsParsed.url === "string")
              visitedUrls.add(tc.argumentsParsed.url);
            toolCalls.push({
              turn,
              name: tc.name,
              args: tc.argumentsParsed,
              latencyMs: tr.latencyMs,
              rawPayloadChars: tr.rawPayloadChars,
              sentPayloadChars: tr.sentPayloadChars,
              truncated: tr.truncated,
              hadImage: tr.hadImage,
              imageBytes: tr.imageBytes,
              isError: tr.isError,
              preview: tr.text.slice(0, 160),
            });
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: tr.text,
            });
          } else {
            const tr = await opts.client.callTool(tc.name, tc.argumentsParsed);
            const isTabListing =
              tc.name === "get_all_tabs" || tc.name === "get_tabs";
            if (typeof tc.argumentsParsed.url === "string")
              visitedUrls.add(tc.argumentsParsed.url);
            if (!isTabListing) {
              for (const u of extractUrlsFromText(tr.text)) {
                if (!u.includes("127.0.0.1") && !u.includes("localhost"))
                  visitedUrls.add(u);
              }
            }
            toolCalls.push({
              turn,
              name: tc.name,
              args: tc.argumentsParsed,
              latencyMs: tr.latencyMs,
              rawPayloadChars: tr.rawPayloadChars,
              sentPayloadChars: tr.sentPayloadChars,
              truncated: tr.truncated,
              hadImage: tr.hadImage,
              imageBytes: tr.imageBytes,
              isError: tr.isError,
              preview: isTabListing
                ? "[REDACTED_TAB_LIST]"
                : tr.text.slice(0, 160),
            });
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: tr.text,
            });
          }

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
