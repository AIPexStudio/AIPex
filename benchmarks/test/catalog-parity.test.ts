import { afterAll, expect, it, vi } from "vitest";
import { getToolSchemas } from "../../mcp-bridge/src/tool-schemas";
import {
  allBrowserTools,
  compactBrowserTools,
  leanBrowserTools,
} from "../../packages/browser-runtime/src/tools";
import groups from "../../packages/browser-runtime/src/tools/tool-groups.json";
import { benchmarkTools } from "../src/agent/aipex-tools";

vi.hoisted(() => vi.stubGlobal("chrome", { tabs: {}, runtime: {} }));
afterAll(() => vi.unstubAllGlobals());

it.each([
  ["25", allBrowserTools],
  ["18", compactBrowserTools],
  ["15", leanBrowserTools],
] as const)("keeps the %s-tool catalog in sync between Chrome and MCP", (profile, tools) => {
  const toolSchemas = getToolSchemas(profile);
  expect(toolSchemas).toHaveLength(Number(profile));
  const runtime = new Map(tools.map((t) => [t.name, t]));
  expect(toolSchemas.map((t) => t.name).sort()).toEqual(
    [...runtime.keys()].sort(),
  );
  for (const { name, inputSchema } of toolSchemas) {
    const tool = runtime.get(name)!;
    expect(Object.keys(inputSchema.properties).sort(), name).toEqual(
      Object.keys(tool.parameters.properties).sort(),
    );
    if (groups.some((g) => g.name === name) || name === "read_page") {
      expect(new Set(inputSchema.required), name).toEqual(
        new Set(tool.parameters.required),
      );
      const key = name === "read_page" ? "mode" : "action";
      expect(inputSchema.properties[key], name).toEqual(
        tool.parameters.properties[key],
      );
    }
  }
});

it("keeps the same 38 allowed operations after benchmark filtering", () => {
  const exposed = benchmarkTools(getToolSchemas("25"));
  const operations = exposed.flatMap((tool) => {
    const group = groups.find((group) => group.name === tool.name);
    if (!group) return [tool.name];
    const fields = tool.inputSchema!.properties as {
      action: { enum: string[] };
    };
    const actions = new Map(Object.entries(group.actions));
    return fields.action.enum.map((a) => actions.get(a));
  });
  expect(exposed).toHaveLength(23);
  expect(new Set(operations).size).toBe(38);
  for (const excluded of [
    "ungroup_tabs",
    "load_skill",
    "execute_skill_script",
    "request_intervention",
    "cancel_intervention",
    undefined,
  ]) {
    expect(operations).not.toContain(excluded);
  }
});
