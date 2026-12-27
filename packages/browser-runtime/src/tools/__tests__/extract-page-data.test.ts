import { describe, expect, it } from "vitest";
import {
  type ExtractedPageResult,
  formatExtractedResultAsMarkdown,
} from "../extract-page-data";

describe("formatExtractedResultAsMarkdown", () => {
  it("formats a single-tab form with editable primary title, editability status, and select options", () => {
    const result: ExtractedPageResult = {
      success: true,
      mode: "single",
      title: "Portal Form",
      url: "https://example.com/portal/item?id=1",
      tabs: [
        { name: "General", active: true },
        { name: "Details", active: false },
      ],
      headings: ["Notice:"],
      statusMessages: [],
      fields: [
        {
          type: "text",
          label: "Parent Project Name",
          value: "Locked Parent Context",
          disabled: true,
        },
        {
          type: "text",
          label: "Record ID",
          value: "REC-001",
          disabled: true,
        },
        {
          type: "text",
          label: "Record Name",
          value: "Sample Entry Alpha",
        },
        {
          type: "select",
          label: "Category",
          value: "Engineering",
          selectedLabels: ["Engineering"],
          options: [
            { label: "Research", checked: false, disabled: false },
            { label: "Operations", checked: false, disabled: false },
            { label: "Design", checked: false, disabled: false },
            { label: "Engineering", checked: true, disabled: false },
          ],
        },
        {
          type: "checkbox-group",
          label: "Tags",
          checked: ["Alpha", "Beta"],
          options: [
            { label: "Alpha", checked: true, disabled: false },
            { label: "Beta", checked: true, disabled: false },
            { label: "Gamma", checked: false, disabled: false },
          ],
        },
        {
          type: "radio-group",
          label: "Priority",
          checked: ["High"],
          options: [
            { label: "Low", checked: false, disabled: false },
            { label: "High", checked: true, disabled: false },
          ],
        },
        {
          type: "text",
          label: "Postal Code",
          value: "",
          disabled: true,
        },
        {
          type: "display",
          label: "Department",
          value: "Division A / Team 1",
        },
        {
          type: "switch",
          label: "Archived",
          checked: false,
        },
      ],
      tables: [],
    };

    const md = formatExtractedResultAsMarkdown(result, "2026-12-26 00:45:00");

    expect(md).toContain("# Sample Entry Alpha");
    expect(md).toContain("- **提取时间**: 2026-12-26 00:45:00");
    expect(md).toContain("- **提取模式**: single");
    expect(md).toContain("## 1. General");
    expect(md).toContain("| 字段 | 内容 | 状态 |");
    expect(md).toContain("| Record ID | REC-001 | 🔒 不可编辑 |");
    expect(md).toContain("| Record Name | Sample Entry Alpha | 可编辑 |");
    expect(md).toContain(
      "| Category | **Engineering**<br><sub>未选：Research、Operations、Design</sub> | 可选择 |",
    );
    expect(md).toContain(
      "| Tags | **Alpha、Beta**<br><sub>未选：Gamma</sub> | 可选择 |",
    );
    expect(md).toContain(
      "| Priority | **High**<br><sub>未选：Low</sub> | 可选择 |",
    );
    expect(md).toContain("| Postal Code | （空） | 🔒 不可编辑 |");
    expect(md).toContain("| Department | Division A / Team 1 | 可选择 |");
    expect(md).toContain("| Archived | [ ] 未勾选 | 可选择 |");
  });

  it("caps unselected select options at 30 and marks disabled textarea as locked", () => {
    const manyOptions = Array.from({ length: 34 }, (_, idx) => ({
      label: `Option ${idx + 1}`,
      checked: idx === 0,
      disabled: false,
    }));

    const result: ExtractedPageResult = {
      success: true,
      mode: "single",
      title: "Select Cap Test",
      url: "https://example.com/form",
      tabs: [],
      headings: [],
      statusMessages: [],
      fields: [
        {
          type: "select",
          label: "Large List",
          value: "Option 1",
          selectedLabels: ["Option 1"],
          options: manyOptions,
        },
        {
          type: "textarea",
          label: "Readonly Notes",
          value: "Immutable body text",
          length: 19,
          disabled: true,
        },
      ],
      tables: [],
    };

    const md = formatExtractedResultAsMarkdown(result, "2026-12-26 01:20:00");

    expect(md).toContain("等共 33 项");
    expect(md).toContain("### Readonly Notes（共 19 字 · 🔒 不可编辑）");
  });

  it("formats a multi-tab result with long textarea, escaped table, empty table, and error section", () => {
    const longText =
      "First summary line.\n\nSecond line with detailed metrics.";
    const result: ExtractedPageResult = {
      success: true,
      mode: "multi-tab",
      title: "Multi-Tab Portal",
      url: "https://example.com/portal/item?id=2",
      tabs: [
        { name: "Overview", active: true },
        { name: "Attachments", active: false },
        { name: "References", active: false },
        { name: "Logs", active: false },
      ],
      sections: [
        {
          name: "Overview",
          active: true,
          url: "https://example.com/portal/overview",
          headings: [],
          statusMessages: ["Validation passed"],
          fields: [
            {
              type: "text",
              label: "Record ID",
              value: "REC-002",
              disabled: true,
            },
            { type: "text", label: "Record Title", value: "Sample Entry Beta" },
            {
              type: "textarea",
              label: "Summary",
              value: longText,
              length: longText.length,
            },
          ],
          tables: [],
        },
        {
          name: "Attachments",
          active: false,
          url: "https://example.com/portal/attachments",
          headings: [],
          statusMessages: [],
          fields: [],
          tables: [
            {
              type: "layui-table",
              headers: ["File Name", "Code", "Notes"],
              rows: [["Spec | V1", "DOC-100", "Line 1\nLine 2"]],
            },
          ],
        },
        {
          name: "References",
          active: false,
          headings: [],
          statusMessages: [],
          fields: [],
          tables: [
            {
              type: "layui-table",
              headers: ["Ref Name", "Ref Code"],
              rows: [],
              emptyText: "No data",
            },
          ],
        },
        {
          name: "Logs",
          active: false,
          headings: [],
          statusMessages: [],
          fields: [],
          tables: [],
          error: "Request timeout",
        },
      ],
    };

    const md = formatExtractedResultAsMarkdown(result, "2026-12-26 00:46:00");

    expect(md).toContain("# Sample Entry Beta");
    expect(md).toContain("- **提取模式**: multi-tab（共 4 个页签）");
    expect(md).toContain("### 状态与校验提示");
    expect(md).toContain("- Validation passed");
    expect(md).toContain(`### Summary（共 ${longText.length} 字）`);
    expect(md).toContain("> First summary line.");
    expect(md).toContain(">\n> Second line with detailed metrics.");
    expect(md).toContain("### 数据表格");
    expect(md).toContain("| Spec \\| V1 | DOC-100 | Line 1<br>Line 2 |");
    expect(md).toContain("> （No data）");
    expect(md).toContain("> 表头：Ref Name / Ref Code");
    expect(md).toContain("> ⚠️ 提取异常：Request timeout");
  });
});

it("keeps unmatched text while avoiding duplicate visible prose and retaining repeated headings", () => {
  const md = formatExtractedResultAsMarkdown({
    success: true,
    mode: "single",
    contentBlocks: ["Panel", "Record 1", "Panel"],
    rawText: "Panel Record 1 More Panel Record 10",
  });
  expect(md.match(/> Panel/g)).toHaveLength(2);
  expect(md).toContain("> More\n> Record 10");
  expect(md.match(/> Record 1\n/g)).toHaveLength(1);
});

it("only removes matching complete blocks from the visible text fallback", () => {
  const base = { success: true, contentBlocks: ["8", "USD"] };
  expect(
    formatExtractedResultAsMarkdown({ ...base, rawText: "8 USD" }),
  ).not.toContain("页面正文");
  expect(
    formatExtractedResultAsMarkdown({ ...base, rawText: "18 USDT" }),
  ).toContain("> 18 USDT");
});
