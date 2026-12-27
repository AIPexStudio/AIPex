import type { FunctionTool } from "@aipexstudio/aipex-core";
import groups from "./tool-groups.json" with { type: "json" };

interface Property {
  type?: string;
  description?: string;
  default?: unknown;
  anyOf?: Property[];
}

// The SDK's strict schema lists nullable and defaulted options as required.
// Grouped tools allow those fields to be omitted so each action keeps its defaults.
function requiredFields({ parameters }: FunctionTool): string[] {
  return parameters.required.filter((key): key is string => {
    if (typeof key !== "string") return false;
    const field: Property = parameters.properties[key];
    return !("default" in field || field.anyOf?.some((p) => p.type === "null"));
  });
}

// Keep units, path constraints and hints that the action descriptions omit.
const hints: Record<string, string> = {
  selector: "CSS selector",
  typeMode: "Use keystrokes for strict autocomplete, otherwise fast.",
  returnSnapshot: "Return fresh UIDs. Automatic on compact pages by default.",
  sendToLLM: "Send image for visual analysis and coordinate actions.",
  duration: "Milliseconds, 0 for permanent",
  padding: "Pixels around cropped element",
  filename: "Without extension",
  timeout: "Seconds",
  refPath: "Must start with references/",
  assetPath: "Must start with assets/",
};

function compactField(key: string, field: Property): Property {
  const variants = field.anyOf?.filter((p) => p.type !== "null");
  const { default: _, description: _description, ...schema } = field;
  const value = variants?.length === 1 ? variants[0]! : schema;
  // Shared fields can have different defaults and descriptions per action.
  return hints[key] ? { ...value, description: hints[key] } : value;
}

function createGroup(
  group: {
    name: string;
    description: string;
    actions: Record<string, string | undefined>;
  },
  tools: Map<string, FunctionTool>,
  discriminator: "action" | "mode" = "action",
): FunctionTool {
  const actions = new Map<string, FunctionTool>();
  const properties: Record<string, unknown> = {
    [discriminator]: { type: "string", enum: Object.keys(group.actions) },
  };
  let common: string[] | undefined;
  for (const [action, name] of Object.entries(group.actions)) {
    const tool = name && tools.get(name);
    if (!tool)
      throw new Error(`Unknown tool ${name} for ${group.name}.${action}`);
    actions.set(action, tool);
    const required = requiredFields(tool);
    common = common?.filter((key) => required.includes(key)) ?? required;
    for (const [key, field] of Object.entries<Property>(
      tool.parameters.properties,
    )) {
      properties[key] ??= compactField(key, field);
    }
  }
  return {
    type: "function",
    name: group.name,
    description: group.description,
    // A flat schema with action-specific optional fields cannot use strict mode.
    strict: false,
    parameters: {
      type: "object",
      properties,
      required: [discriminator, ...(common ?? [])],
      additionalProperties: false,
    },
    isEnabled: async () => true,
    needsApproval: async () => false,
    async invoke(context, input, details) {
      let args: Record<string, unknown>;
      try {
        args = JSON.parse(input);
      } catch {
        return { success: false, error: "Expected a JSON object." };
      }
      const { [discriminator]: action, ...params } = args ?? {};
      const target = typeof action === "string" && actions.get(action);
      if (!target) {
        return {
          success: false,
          error: `${group.name} requires ${discriminator}: ${[...actions.keys()].join(", ")}.`,
        };
      }
      for (const [key, value] of Object.entries(params)) {
        if (value === null && Object.hasOwn(properties, key)) {
          delete params[key];
        } else if (!Object.hasOwn(target.parameters.properties, key)) {
          return {
            success: false,
            error: `${group.name}.${action} does not accept ${key}.`,
          };
        }
      }
      const missing = requiredFields(target).filter(
        (key) => !Object.hasOwn(params, key),
      );
      if (missing.length) {
        return {
          success: false,
          error: `${group.name}.${action} requires ${missing.join(", ")}.`,
        };
      }
      if (
        target.name === "fill_element_by_uid" &&
        Object.hasOwn(params, "uid") === Object.hasOwn(params, "selector")
      ) {
        return {
          success: false,
          error: "fill.text requires exactly one of uid or selector.",
        };
      }
      if (
        target.name === "select_option" &&
        Object.hasOwn(params, "label") === Object.hasOwn(params, "value")
      ) {
        return {
          success: false,
          error: "fill.select requires exactly one of label or value.",
        };
      }
      // Keep the original Zod parser, defaults, return value and abort signal.
      return target.invoke(context, JSON.stringify(params), details);
    },
  };
}

/** Replace each group in place of its first member, preserving registry order. */
export function groupBrowserTools(tools: FunctionTool[]): FunctionTool[] {
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const replacements = new Map<string, FunctionTool>();
  for (const group of groups) {
    const replacement = createGroup(group, byName);
    for (const name of Object.values(group.actions)) {
      replacements.set(name, replacement);
    }
  }
  return [...new Set(tools.map((tool) => replacements.get(tool.name) ?? tool))];
}

const deferredTools = new Set([
  "computer",
  "ungroup_tabs",
  "highlight",
  "download",
  "intervention",
  "skill",
  "execute_skill_script",
]);

export function defaultTools(tools: FunctionTool[]): FunctionTool[] {
  return tools.filter((tool) => !deferredTools.has(tool.name));
}

/** Reuse action validation and cancellation, exposing only the safe read parameters. */
export function leanTools(
  compact: FunctionTool[],
  implementations: FunctionTool[],
): FunctionTool[] {
  const byName = new Map(implementations.map((tool) => [tool.name, tool]));
  const extract = byName.get("extract_page_data")!;
  const { tabId, rootSelector, format } = extract.parameters.properties;
  byName.set("current_view", {
    ...extract,
    name: "current_view",
    parameters: {
      type: "object",
      properties: { tabId, rootSelector, format },
      required: [],
      additionalProperties: false,
    },
    invoke(context, input, details) {
      const args = JSON.parse(input);
      return extract.invoke(
        context,
        JSON.stringify({
          ...args,
          includeTabs: false,
          includeRawText: true,
        }),
        details,
      );
    },
  });
  const read = createGroup(
    {
      name: "read_page",
      description:
        "Read-only document data. content extracts articles, lists or tables from the current view (optional rootSelector and format markdown or json). metadata returns title, URL and tags. editor needs tabId and uid. For widgets, forms or instructions followed by actions, use search_elements first for both text and UIDs.",
      actions: {
        content: "current_view",
        metadata: "get_page_metadata",
        editor: "get_editor_value",
      },
    },
    byName,
    "mode",
  );
  const nav = groups.find((group) => group.name === "navigate")!;
  const navigate = createGroup(
    {
      name: nav.name,
      description:
        "new opens url. go loads url in tabId. back and reload require tabId. Only reload accepts bypassCache. switch focuses a browser tab by tabId or unique urlPattern. Switch only when focus is needed.",
      actions: { ...nav.actions, switch: "switch_to_tab" },
    },
    byName,
  );
  return compact.flatMap((tool) => {
    switch (tool.name) {
      case "navigate":
        return [navigate];
      case "extract_page_data":
        return [read];
      case "get_page_metadata":
      case "get_editor_value":
      case "switch_to_tab":
        return [];
      default:
        return [tool];
    }
  });
}
