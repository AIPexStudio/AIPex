import { expect, it, vi } from "vitest";
import type { UnifiedMcpClient } from "../mcp/client.js";
import {
  benchmarkTools,
  fillText,
  listTabs,
  openTab,
  permittedCall,
} from "./aipex-tools.js";

it("keeps the same intervention and skill restrictions with both catalogs", () => {
  const old = [
    "request_intervention",
    "cancel_intervention",
    "list_interventions",
    "get_intervention_info",
    "load_skill",
    "execute_skill_script",
    "list_skills",
    "get_skill_info",
    "read_skill_reference",
    "get_skill_asset",
    "ungroup_tabs",
  ].map((name) => ({ name }));
  expect(benchmarkTools(old).map((t) => t.name)).toEqual([
    "list_interventions",
    "get_intervention_info",
    "list_skills",
    "get_skill_info",
    "read_skill_reference",
    "get_skill_asset",
  ]);
  const fields = {
    action: { type: "string" },
    reason: { type: "string" },
    name: { type: "string" },
    type: { type: "string" },
    skillName: { type: "string" },
  };
  const compact = [
    "intervention",
    "skill",
    "execute_skill_script",
    "ungroup_tabs",
  ].map((name) => ({ name, inputSchema: { properties: fields } }));
  const exposed = benchmarkTools(compact);
  expect(exposed.map((t) => t.name)).toEqual(["intervention", "skill"]);
  expect(exposed[0].inputSchema?.properties).toMatchObject({
    action: { enum: ["list", "info"] },
  });
  expect(exposed[0].inputSchema?.properties).not.toHaveProperty("reason");
  expect(exposed[1].inputSchema?.properties).not.toHaveProperty("name");
  expect(permittedCall(exposed, "intervention", "request")).toBe(false);
  expect(permittedCall(exposed, "intervention", "cancel")).toBe(false);
  expect(permittedCall(exposed, "skill", "load")).toBe(false);
  expect(permittedCall(exposed, "load_skill", undefined)).toBe(false);
  expect(permittedCall(exposed, "skill", "reference")).toBe(true);
  expect(permittedCall(exposed, "intervention", "info")).toBe(true);
  expect(fields).toHaveProperty("name");
});

it.each([
  false,
  true,
])("uses advertised tools for setup, cold starts and cleanup (compact=%s)", async (compact) => {
  const tools = [{ name: compact ? "get_tabs" : "get_all_tabs" }];
  const callTool = vi.fn();
  const client = { callTool } as unknown as UnifiedMcpClient;
  const url = "https://example.com";
  const args = { tabId: 17, uid: "abc", value: "" };
  await listTabs(client, tools);
  await openTab(client, tools, url);
  await fillText(client, tools, args);
  expect(callTool.mock.calls).toEqual(
    compact
      ? [
          ["get_tabs", { action: "all" }],
          ["navigate", { action: "new", url }],
          ["fill", { action: "text", ...args }],
        ]
      : [
          ["get_all_tabs", {}],
          ["create_new_tab", { url }],
          ["fill_element_by_uid", args],
        ],
  );
});

it("preserves exact tool definitions during profile comparisons without expanding execution access", () => {
  const full = [
    "execute_skill_script",
    "ungroup_tabs",
    "intervention",
    "skill",
    "click",
  ].map((name) => ({ name }));
  expect(benchmarkTools(full, true)).toEqual(full);
  expect(permittedCall(full, "ungroup_tabs", undefined)).toBe(false);
  expect(permittedCall(full, "execute_skill_script", undefined)).toBe(false);
  expect(permittedCall(full, "skill", "load")).toBe(false);
  expect(permittedCall(full, "intervention", "request")).toBe(false);
  expect(permittedCall(full, "click", undefined)).toBe(true);
});
