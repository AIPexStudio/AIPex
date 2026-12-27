import { describe, expect, it } from "vitest";
import groups from "../../packages/browser-runtime/src/tools/tool-groups.json";
import { getToolSchema } from "../src/lib/command-registry.js";
import { resolveToolCall, toolSchemas } from "../src/tool-schemas.js";

describe("compact MCP tool discovery", () => {
  it("exposes 25 unique names with no recommendations to use hidden tools", () => {
    expect(toolSchemas).toHaveLength(25);
    expect(new Set(toolSchemas.map((tool) => tool.name)).size).toBe(25);
    const serialized = JSON.stringify(toolSchemas);
    for (const { actions } of groups) {
      for (const name of Object.values(actions)) {
        expect(serialized).not.toContain(name);
        expect(getToolSchema(name)?.name).toBe(name);
      }
    }
  });

  it.each(
    groups,
  )("merges $name fields with only common requirements", (group) => {
    const tool = toolSchemas.find((tool) => tool.name === group.name)!;
    const members = Object.values(group.actions).map(
      (name) => getToolSchema(name)!.inputSchema,
    );
    const fields = new Set(
      members.flatMap((member) => Object.keys(member.properties)),
    );
    fields.add("action");
    expect(new Set(Object.keys(tool.inputSchema.properties))).toEqual(fields);
    expect(tool.inputSchema.properties.action).toEqual({
      type: "string",
      enum: Object.keys(group.actions),
    });
    expect(tool.inputSchema.required).toEqual([
      "action",
      ...(members[0].required ?? []).filter((key) =>
        members.every((member) => member.required?.includes(key)),
      ),
    ]);
  });
});

describe("legacy wire compatibility", () => {
  const requiredValues: Record<string, unknown> = {
    tabId: 1,
    url: "https://example.com",
    uid: "control",
    value: "hello",
    elements: [{ uid: "field", value: "hello" }],
    selector: "#main",
    searchText: "hello",
    imageData: "data:image/png;base64,AA==",
    messages: [{ id: "a" }],
    type: "voice-input",
    name: "demo",
    skillName: "demo",
    refPath: "references/guide.md",
    assetPath: "assets/icon.png",
  };

  for (const group of groups) {
    it.each(
      Object.entries(group.actions),
    )(`${group.name}.%s routes to %s and still accepts the legacy name`, (action, name) => {
      const required = getToolSchema(name)!.inputSchema.required ?? [];
      const args = Object.fromEntries(
        required.map((key) => [key, requiredValues[key]]),
      );
      if (name === "fill_element_by_uid") args.uid = "field";
      if (name === "select_option") args.label = "Visible";
      expect(resolveToolCall(group.name, { action, ...args })).toEqual({
        name,
        args,
      });
      expect(resolveToolCall(name, args)).toEqual({ name, args });
    });
  }

  it("preserves unrelated actions, empty strings and false flags", () => {
    const args = { action: "click", x: 1, y: 2 };
    expect(resolveToolCall("computer", args)).toEqual({
      name: "computer",
      args,
    });
    expect(
      resolveToolCall("fill", {
        action: "text",
        tabId: 1,
        uid: null,
        selector: "#q",
        value: "",
        label: null,
        returnSnapshot: false,
      }),
    ).toEqual({
      name: "fill_element_by_uid",
      args: { tabId: 1, selector: "#q", value: "", returnSnapshot: false },
    });
  });

  it.each([
    ["get_tabs", {}, /requires action/],
    ["get_tabs", { action: "toString" }, /requires action/],
    ["get_tabs", { action: ["all"] }, /requires action/],
    ["navigate", { action: "go", tabId: 1 }, /requires url/],
    ["navigate", { action: "back", tabId: null }, /requires tabId/],
    [
      "navigate",
      { action: "new", url: "https://example.com", tabId: 1 },
      /does not accept tabId/,
    ],
    ["fill", { action: "text", tabId: 1, value: "text" }, /uid or selector/],
    [
      "fill",
      { action: "text", tabId: 1, uid: "q", selector: "#q", value: "text" },
      /uid or selector/,
    ],
    [
      "fill",
      { action: "select", tabId: 1, uid: "q", label: "Yes", value: "y" },
      /label or value/,
    ],
    ["fill", { action: "select", tabId: 1, uid: "q" }, /label or value/],
    [
      "skill",
      { action: "list", scriptPath: null },
      /does not accept scriptPath/,
    ],
  ] as const)("rejects invalid %s arguments %o before dispatch", (name, args, error) => {
    expect(() => resolveToolCall(name, args)).toThrow(error);
  });
});
