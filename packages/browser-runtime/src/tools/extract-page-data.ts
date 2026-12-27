import { tool } from "@aipexstudio/aipex-core";
import { z } from "zod";
import {
  type ExtractedField,
  type ExtractedPageResult,
  type ExtractedPageSection,
  extractSingleViewScript,
  type SingleViewOptions,
} from "./extract-page-view";
import { traversePageTabs } from "./page-tab-traversal";
import {
  checkDeadline,
  isActive,
  type PageTab,
  readNavigation,
  switchPageTab,
  type Traversal,
} from "./page-tabs";

export type { ExtractedPageResult } from "./extract-page-view";

import { getActiveTab } from "./tab-utils";

interface ExtractPageDataArgs {
  tabId?: number | null;
  includeTabs?: boolean | null;
  targetTab?: string | null;
  tabSelector?: string | null;
  rootSelector?: string | null;
  waitMs?: number | null;
  includeRawText?: boolean | null;
  format?: "json" | "markdown" | null;
  dismissUnsavedPrompt?: boolean | null;
}

interface ExtractOptions {
  includeTabs: boolean;
  targetTab: string;
  tabSelector: string;
  rootSelector: string;
  waitMs: number;
  includeRawText: boolean;
  format: "json" | "markdown";
  dismissUnsavedPrompt: boolean;
}

// ── Markdown formatter (pure helper, unit-testable) ─────────────────────────

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalTimestamp(date = new Date()): string {
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ` +
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  );
}

function escapeMdCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

function formatFieldEditability(field: ExtractedField): string {
  if (field.disabled) return "🔒 不可编辑";
  if (
    field.type === "select" ||
    field.type === "checkbox-group" ||
    field.type === "radio-group" ||
    field.type === "checkbox" ||
    field.type === "radio" ||
    field.type === "switch" ||
    field.type === "display" ||
    field.type === "display-list" ||
    field.readonly
  ) {
    return "可选择";
  }
  return "可编辑";
}

function formatCompactFieldValue(field: ExtractedField): string {
  if (field.type === "checkbox-group" || field.type === "radio-group") {
    const checked = Array.isArray(field.checked) ? field.checked : [];
    const mixed = (field.options ?? [])
      .filter((o) => o.checked === "mixed")
      .map((o) => o.label);
    const unchecked = (field.options ?? [])
      .filter((o) => o.checked === false && o.label)
      .map((o) => o.label);
    const parts: string[] = [];
    if (checked.length) parts.push(`**${checked.join("、")}**`);
    if (mixed.length) parts.push(`[-] 部分勾选：${mixed.join("、")}`);
    if (!parts.length) parts.push("**（未勾选）**");
    if (unchecked.length)
      parts.push(`<sub>未选：${unchecked.join("、")}</sub>`);
    return parts.join("<br>");
  }

  if (
    field.type === "checkbox" ||
    field.type === "radio" ||
    field.type === "switch"
  ) {
    if (field.checked === true) return "[x] 已勾选";
    if (field.checked === "mixed") return "[-] 部分勾选";
    return "[ ] 未勾选";
  }

  if (field.type === "select") {
    const selectedArr =
      field.selectedLabels?.filter(Boolean) ??
      (field.value?.trim() ? [field.value.trim()] : []);
    const selected = selectedArr.length > 0 ? selectedArr.join("、") : "（空）";
    if (field.options && field.options.length > 0) {
      const selectedSet = new Set(selectedArr);
      const uncheckedLabels = field.options
        .map((o) => o.label)
        .filter((lbl) => lbl && !selectedSet.has(lbl));
      if (uncheckedLabels.length > 0) {
        const shown =
          uncheckedLabels.length > 30
            ? `${uncheckedLabels.slice(0, 30).join("、")} 等共 ${uncheckedLabels.length} 项`
            : uncheckedLabels.join("、");
        const main = selected !== "（空）" ? `**${selected}**` : selected;
        return `${main}<br><sub>未选：${shown}</sub>`;
      }
      return selected !== "（空）" ? `**${selected}**` : selected;
    }
    return selected;
  }

  return field.value?.trim() ? field.value : "（空）";
}

function isLongField(field: ExtractedField): boolean {
  if (field.type === "textarea" || field.type === "contenteditable") {
    return true;
  }
  if (typeof field.value === "string") {
    return field.value.includes("\n") || field.value.length > 120;
  }
  return false;
}

// The visible text fallback also contains rendered prose. Remove only whole,
// ordered block matches, leaving repeated blocks and unmatched fragments intact.
function extraVisibleText(section: ExtractedPageSection): string[] {
  const raw = section.rawText?.trim();
  if (!raw) return [];
  const blocks = section.contentBlocks;
  if (!blocks?.length) return raw.split(/\r?\n/);
  const extra: string[] = [];
  let cursor = 0;
  for (const block of blocks) {
    if (cursor >= raw.length) break;
    if (!block) continue;
    const start = raw.indexOf(block, cursor);
    if (start < 0) continue;
    const end = start + block.length;
    // Don't remove substrings from longer names or numbers.
    if (
      (start > 0 && !/\s/.test(raw[start - 1]!)) ||
      (end < raw.length && !/\s/.test(raw[end]!))
    )
      continue;
    const before = raw.slice(cursor, start).trim();
    if (before) extra.push(before);
    cursor = end;
  }
  const rest = raw.slice(cursor).trim();
  if (rest) extra.push(rest);
  return extra;
}

export function formatExtractedResultAsMarkdown(
  result: ExtractedPageResult,
  timestamp?: string,
): string {
  const sections: ExtractedPageSection[] =
    result.mode === "multi-tab"
      ? (result.sections ?? [])
      : [
          {
            name: result.tabs?.find((t) => t.active)?.name || "当前页面",
            url: result.url,
            headings: result.headings ?? [],
            statusMessages: result.statusMessages ?? [],
            contentBlocks: result.contentBlocks,
            fields: result.fields ?? [],
            tables: result.tables ?? [],
            ...(result.rawText !== undefined
              ? { rawText: result.rawText }
              : {}),
          },
        ];

  const firstFields = sections[0]?.fields ?? result.fields ?? [];
  const editableNameField = firstFields
    .find(
      (f) =>
        !f.disabled &&
        /(?:名称|标题|name|title|subject)$/i.test(f.label?.trim() || "") &&
        typeof f.value === "string" &&
        f.value.trim().length >= 2 &&
        f.value.trim().length <= 80,
    )
    ?.value?.trim();
  const docTitle = editableNameField || result.title?.trim() || "Page Snapshot";

  const lines: string[] = [];
  lines.push(`# ${docTitle}`);
  lines.push("");
  lines.push(`- **提取时间**: ${timestamp ?? formatLocalTimestamp()}`);
  lines.push(`- **页面标题**: ${result.title || "（无）"}`);
  lines.push(`- **起始 URL**: ${result.url || "（无）"}`);
  if (result.mode === "multi-tab") {
    lines.push(`- **提取模式**: multi-tab（共 ${sections.length} 个页签）`);
  } else {
    lines.push(`- **提取模式**: single`);
  }

  const render = (
    section: ExtractedPageSection,
    index: string,
    depth: number,
  ) => {
    const h = "#".repeat(Math.min(depth + 2, 6));
    const labelHeading = "#".repeat(Math.min(depth + 3, 6));
    lines.push("");
    if (!depth) lines.push("---");
    lines.push(
      `${h} ${index}${depth ? "" : "."} ${section.name || "页面内容"}`,
    );
    if (section.url) {
      lines.push("");
      lines.push(`> URL: \`${section.url}\``);
    }
    if (section.error) {
      lines.push("");
      lines.push(`> ⚠️ 提取异常：${section.error}`);
    }

    if (section.subSections?.length) {
      section.subSections.forEach((child, i) => {
        render(child, `${index}.${i + 1}`, depth + 1);
      });
      return;
    }
    const hasStatus = section.statusMessages.length > 0;
    const hasFields = section.fields.length > 0;
    const hasTables = section.tables.length > 0;

    // Older snapshots list headings separately. Current blocks include them
    // in their original positions, even when several headings are identical.
    const headings = section.contentBlocks ? [] : section.headings;
    if (headings.length) lines.push("", ...headings.map((h) => `- ${h}`));
    if (section.contentBlocks?.length) {
      for (const line of section.contentBlocks) lines.push("", `> ${line}`);
    }
    const extra = extraVisibleText(section);
    if (extra.length) {
      lines.push(
        "",
        `${labelHeading} 页面正文`,
        "",
        ...extra.map((line) => `> ${line}`),
      );
    }
    if (
      !hasStatus &&
      !hasFields &&
      !hasTables &&
      !section.error &&
      !headings.length &&
      !section.contentBlocks?.length &&
      !section.rawText?.trim()
    ) {
      lines.push("");
      lines.push("> （该页签无可提取表单或表格内容）");
      return;
    }

    if (hasStatus) {
      lines.push("");
      lines.push(`${labelHeading} 状态与校验提示`);
      lines.push("");
      for (const msg of section.statusMessages) {
        lines.push(`- ${msg}`);
      }
    }

    if (hasFields) {
      const compactFields: ExtractedField[] = [];
      const longFields: ExtractedField[] = [];
      for (const field of section.fields) {
        if (isLongField(field)) {
          longFields.push(field);
        } else {
          compactFields.push(field);
        }
      }

      if (compactFields.length > 0) {
        lines.push("");
        lines.push("| 字段 | 内容 | 状态 |");
        lines.push("| --- | --- | --- |");
        for (const field of compactFields) {
          const label = escapeMdCell(field.label?.trim() || "（未命名字段）");
          const val = escapeMdCell(formatCompactFieldValue(field));
          const status = escapeMdCell(formatFieldEditability(field));
          lines.push(`| ${label} | ${val} | ${status} |`);
        }
      }

      for (const field of longFields) {
        const label = field.label?.trim() || "（未命名字段）";
        const val = field.value ?? "";
        const charLen = field.length ?? val.length;
        lines.push("");
        lines.push(
          `${labelHeading} ${label}（共 ${charLen} 字${field.disabled ? " · 🔒 不可编辑" : ""}）`,
        );
        lines.push("");
        if (!val.trim()) {
          lines.push("> （空）");
        } else {
          for (const line of val.split(/\r?\n/)) {
            lines.push(line.length > 0 ? `> ${line}` : ">");
          }
        }
      }
    }

    if (hasTables) {
      const singleTable = section.tables.length === 1;
      section.tables.forEach((tbl, tIdx) => {
        lines.push("");
        lines.push(
          singleTable
            ? `${labelHeading} 数据表格`
            : `${labelHeading} 表格 ${tIdx + 1}`,
        );
        lines.push("");
        if (tbl.rows.length === 0) {
          lines.push(`> （${tbl.emptyText || "无数据"}）`);
          if (tbl.headers.length > 0) {
            lines.push(`> 表头：${tbl.headers.join(" / ")}`);
          }
          return;
        }
        const colCount = Math.max(
          tbl.headers.length,
          ...tbl.rows.map((r) => r.length),
        );
        const headerCells = Array.from({ length: colCount }, (_, cIdx) =>
          escapeMdCell(tbl.headers[cIdx] || `列${cIdx + 1}`),
        );
        lines.push(`| ${headerCells.join(" | ")} |`);
        lines.push(
          `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`,
        );
        for (const row of tbl.rows) {
          const padded = Array.from({ length: colCount }, (_, cIdx) =>
            escapeMdCell(row[cIdx] ?? ""),
          );
          lines.push(`| ${padded.join(" | ")} |`);
        }
      });
    }
  };
  sections.forEach((section, i) => {
    render(section, String(i + 1), 0);
  });

  return `${lines.join("\n")}\n`;
}

async function runExtractSingle(
  tabId: number,
  opts: SingleViewOptions,
): Promise<ExtractedPageResult> {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    args: [opts],
    func: extractSingleViewScript,
  });
  const result = results[0]?.result as ExtractedPageResult | undefined;
  if (!result) {
    return {
      success: false,
      error: "Script execution returned no result",
    };
  }
  return result;
}

// ── Tool definition ─────────────────────────────────────────────────────────

/**
 * Extract structured page/form/table data silently via chrome.scripting.executeScript.
 *
 * - Zero chrome.debugger attach (no "started debugging this browser" banner)
 * - Zero fake mouse cursor movement or scroll animation delays
 * - Zero tab activation / focus stealing (safe for background tabs)
 * - Reads real native HTML, Layui, Element-UI, Ant Design, iView & ARIA checked states
 * - Service-worker orchestrated includeTabs=true supports both MPA (full-page navigation) and SPA tabs
 * - Optional Markdown and verified in-page traversal are the defaults
 */
export const extractPageDataTool = tool({
  name: "extract_page_data",
  description:
    "PREFERRED tool for reading full page content, articles, listings, cards, and tables on information-retrieval/content pages — ALWAYS pass includeTabs=false and includeRawText=true for fast read-only extraction (1 call instead of writing JS scrapers). Warning: includeTabs=true (default) physically clicks in-page tabs; do NOT use extract_page_data for interactive widget discovery (use search_elements first).",
  parameters: z.object({
    tabId: z
      .number()
      .nullable()
      .optional()
      .describe(
        "Target tab ID to extract from. Omit to use the currently active tab.",
      ),
    includeTabs: z
      .boolean()
      .nullable()
      .optional()
      .describe(
        "Traverse verified tabs and nested subSections, then restore the starting selection. Defaults to true unless targetTab is set. Use false to read only the current view.",
      ),
    targetTab: z
      .string()
      .trim()
      .min(1)
      .nullable()
      .optional()
      .describe(
        "Read one verified in-page tab by name and leave it selected. Conflicts only with explicit includeTabs=true.",
      ),
    tabSelector: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Optional CSS selector for in-page tabs. Check the names before navigating.",
      ),
    rootSelector: z
      .string()
      .nullable()
      .optional()
      .describe(
        "Optional CSS selector restricting extraction scope (default: document.body).",
      ),
    waitMs: z
      .number()
      .min(100)
      .max(3000)
      .nullable()
      .optional()
      .describe(
        "Delay in ms after switching each tab (after loading masks disappear). Default: 400.",
      ),
    includeRawText: z
      .boolean()
      .nullable()
      .optional()
      .describe(
        "Attach up to 8000 characters of cleaned visible text per view. Default false.",
      ),
    format: z
      .enum(["json", "markdown"])
      .nullable()
      .optional()
      .describe('Defaults to "markdown". Use "json" for structured output.'),
    dismissUnsavedPrompt: z
      .boolean()
      .nullable()
      .optional()
      .describe(
        "Set false to stop on every prompt. Omitted during traversal, only fresh documents without observed edits qualify. True permits a user-approved targetTab retry of the same blocked prompt.",
      ),
  }),
  execute: async (
    rawArgs: ExtractPageDataArgs,
    _context,
    details,
  ): Promise<ExtractedPageResult> => {
    let targetTabId: number;
    try {
      if (typeof rawArgs.tabId === "number") {
        targetTabId = rawArgs.tabId;
      } else {
        const activeTab = await getActiveTab();
        if (!activeTab.id) {
          return { success: false, error: "No active tab found" };
        }
        targetTabId = activeTab.id;
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }

    const targetTab = rawArgs.targetTab?.trim() ?? "";
    const opts: ExtractOptions = {
      includeTabs: rawArgs.includeTabs ?? !targetTab,
      targetTab,
      tabSelector: rawArgs.tabSelector?.trim() || "",
      rootSelector: rawArgs.rootSelector?.trim() || "",
      waitMs:
        typeof rawArgs.waitMs === "number"
          ? Math.min(3000, Math.max(100, rawArgs.waitMs))
          : 400,
      includeRawText: Boolean(rawArgs.includeRawText),
      format: rawArgs.format === "json" ? "json" : "markdown",
      dismissUnsavedPrompt: Boolean(rawArgs.dismissUnsavedPrompt),
    };

    const ctx: Traversal = {
      tabId: targetTabId,
      selector: opts.tabSelector,
      deadline: Date.now() + 175_000,
      signal: details?.signal,
      waitMs: opts.waitMs,
      dismissUnsavedPrompt: opts.dismissUnsavedPrompt,
      ...(opts.includeTabs && rawArgs.dismissUnsavedPrompt !== false
        ? { traversalId: crypto.randomUUID() }
        : {}),
    };
    const singleOpts = {
      rootSelector: opts.rootSelector,
      includeRawText: opts.includeRawText,
    };
    const capture = async (navSelector?: string) => {
      checkDeadline(ctx);
      const view = await runExtractSingle(targetTabId, {
        ...singleOpts,
        navSelector: [opts.tabSelector, navSelector].filter(Boolean).join(","),
      });
      checkDeadline(ctx);
      if (!view.success || !view.url)
        throw new Error(view.error || "Could not read page");
      if (ctx.origin && new URL(view.url).origin !== ctx.origin)
        throw new Error("Origin changed during extraction");
      return view;
    };
    const finish = (result: ExtractedPageResult): ExtractedPageResult => {
      if (opts.format === "json" || !result.success)
        return { ...result, format: "json" };
      return {
        success: true,
        format: "markdown",
        mode: result.mode,
        tabId: targetTabId,
        title: result.title,
        url: result.url,
        tabs: result.tabs,
        ...(result.restored !== undefined ? { restored: result.restored } : {}),
        markdown: formatExtractedResultAsMarkdown(result),
      };
    };
    const message = (error: unknown) =>
      error instanceof Error ? error.message : String(error);
    try {
      if (opts.includeTabs && opts.targetTab)
        throw new Error("Cannot use targetTab with includeTabs=true");
      const nav = await readNavigation(ctx);
      ctx.origin = new URL(nav.url).origin;
      ctx.initialDocumentId = nav.documentId;
      if (nav.signature) ctx.groupPath = [{ signature: nav.signature }];
      if (opts.includeTabs && !nav.error && nav.tabs.length >= 2)
        return finish(await traversePageTabs(ctx, nav, capture));
      const initial = await capture(nav.navSelector);
      if (!opts.includeTabs && !opts.targetTab && opts.rootSelector) {
        return finish({
          ...initial,
          mode: "single",
          tabId: targetTabId,
          tabs: [],
        });
      }
      const tabs = nav.tabs;
      const single: ExtractedPageResult = {
        ...initial,
        mode: "single",
        tabId: targetTabId,
        tabs,
      };
      if (!opts.includeTabs && !opts.targetTab) return finish(single);
      if (nav.error || nav.url !== initial.url)
        throw new Error(nav.error || "Page changed during capture");
      if (tabs.length < 2) {
        if (opts.tabSelector || opts.targetTab)
          throw new Error("Could not identify at least two available tabs");
        return finish(single);
      }
      const active = tabs.filter((t) => t.active);
      if (
        active.length !== 1 ||
        (nav.prompt && !(opts.targetTab && opts.dismissUnsavedPrompt))
      ) {
        return {
          ...single,
          success: false,
          error: nav.prompt
            ? "Unsaved changes prompt is already open"
            : "Cannot identify a unique starting tab",
        };
      }
      const start = active[0]!;
      const visit = async (from: PageTab, to: PageTab, resume = false) => {
        const arrived = await switchPageTab(ctx, from, to, resume);
        const view = await capture(arrived.navSelector);
        const after = await readNavigation(ctx);
        if (
          after.prompt ||
          after.error ||
          after.url !== view.url ||
          after.documentId !== arrived.documentId ||
          !isActive(after, to)
        )
          throw new Error(after.error || "Tab changed during capture");
        return { ...view, tabs: after.tabs };
      };
      if (opts.targetTab) {
        const targets = tabs.filter((t) => t.name === opts.targetTab);
        if (targets.length !== 1)
          throw new Error(
            "Missing or ambiguous targetTab. Specify tabSelector or omit targetTab and use includeTabs=false for the current view.",
          );
        const target = targets[0]!;
        if (target === start) {
          if (nav.prompt)
            throw new Error("Unsaved changes prompt is already open");
          return finish(single);
        }
        const view = await visit(start, target, nav.prompt);
        return finish({ ...view, mode: "single", tabId: targetTabId });
      }
      throw new Error("Missing targetTab");
    } catch (error) {
      return { success: false, tabId: targetTabId, error: message(error) };
    }
  },
});
