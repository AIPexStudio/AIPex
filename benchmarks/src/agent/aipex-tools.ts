import type { NormalizedTool, UnifiedMcpClient } from "../mcp/client.js";

const excluded = new Set([
  "ungroup_tabs",
  "organize_tabs",
  "request_intervention",
  "cancel_intervention",
  "load_skill",
  "execute_skill_script",
]);

// Keep exactly the same benchmark capabilities for either tool catalog.
const restrictions = new Map([
  [
    "intervention",
    {
      actions: ["list", "info"],
      fields: ["enabledOnly", "type"],
      description:
        "Inspect interventions. list shows available interventions, info describes type.",
    },
  ],
  [
    "skill",
    {
      actions: ["list", "info", "reference", "asset"],
      fields: ["enabledOnly", "skillName", "refPath", "assetPath"],
      description:
        "Discover or read skills. list shows installed skills. info takes skillName. reference takes skillName and refPath. asset takes skillName and assetPath.",
    },
  ],
]);

export function benchmarkTools(
  tools: NormalizedTool[],
  fullCatalog = false,
): NormalizedTool[] {
  // Profile comparisons measure the exact published schemas. Execution restrictions still apply.
  if (fullCatalog) return tools;
  return tools
    .filter((t) => !excluded.has(t.name))
    .map((t) => {
      const rule = restrictions.get(t.name);
      if (!rule) return t;
      const fields = t.inputSchema?.properties as Record<string, unknown>;
      return {
        ...t,
        description: rule.description,
        inputSchema: {
          ...t.inputSchema,
          properties: {
            action: { type: "string", enum: rule.actions },
            ...Object.fromEntries(rule.fields.map((key) => [key, fields[key]])),
          },
        },
      };
    });
}

export function permittedCall(
  tools: NormalizedTool[],
  name: string,
  action: unknown,
) {
  const rule = restrictions.get(name);
  return (
    !excluded.has(name) &&
    tools.some((tool) => tool.name === name) &&
    (!rule || (typeof action === "string" && rule.actions.includes(action)))
  );
}

export function isCompact(tools: NormalizedTool[]) {
  return tools.some((t) => t.name === "get_tabs");
}

export function listTabs(client: UnifiedMcpClient, tools: NormalizedTool[]) {
  return isCompact(tools)
    ? client.callTool("get_tabs", { action: "all" })
    : client.callTool("get_all_tabs", {});
}

export function openTab(
  client: UnifiedMcpClient,
  tools: NormalizedTool[],
  url: string,
) {
  return isCompact(tools)
    ? client.callTool("navigate", { action: "new", url })
    : client.callTool("create_new_tab", { url });
}

export function fillText(
  client: UnifiedMcpClient,
  tools: NormalizedTool[],
  args: { tabId: number; uid: string; value: string },
) {
  return isCompact(tools)
    ? client.callTool("fill", { action: "text", ...args })
    : client.callTool("fill_element_by_uid", args);
}
