import type { FunctionTool } from "@aipexstudio/aipex-core";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import { WsMcpServer } from "../../ws-bridge/ws-mcp-server";
import {
  allBrowserTools,
  findBrowserTool,
  registerDefaultBrowserTools,
} from "../index";
import groups from "../tool-groups.json" with { type: "json" };

const tabs = vi.hoisted(() => {
  const tabs = {
    get: vi.fn(async (id: number) => ({ id, status: "complete" })),
    reload: vi.fn(),
    query: vi.fn(async () => [{ id: 7 }]),
  };
  vi.stubGlobal("chrome", { tabs, runtime: {} });
  return tabs;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
afterAll(() => vi.unstubAllGlobals());

const context = {} as Parameters<FunctionTool["invoke"]>[0];
const call = (name: string, args: unknown) =>
  findBrowserTool(name)!.invoke(context, JSON.stringify(args));

it("registers 25 unique tools and still resolves all 43 original names", () => {
  const register = vi.fn();
  registerDefaultBrowserTools({ register });
  expect(register.mock.calls.map(([tool]) => tool)).toEqual(allBrowserTools);
  const names = new Set(allBrowserTools.map((tool) => tool.name));
  expect(names.size).toBe(25);
  expect(allBrowserTools).toHaveLength(names.size);
  for (const { name, actions } of groups) {
    expect(names.delete(name)).toBe(true);
    for (const original of Object.values(actions)) {
      expect(names.has(original)).toBe(false);
      names.add(original);
    }
  }
  expect(names.size).toBe(43);
  for (const name of names) expect(findBrowserTool(name)?.name).toBe(name);
  expect(findBrowserTool("constructor")).toBeUndefined();
  expect(names.has("search_elements")).toBe(true);
  expect(names.has("extract_page_data")).toBe(true);
});

it("uses flat schemas with only common fields required", () => {
  for (const { name, actions } of groups) {
    const { parameters, strict } = findBrowserTool(name)!;
    expect(strict).toBe(false);
    expect(parameters).toMatchObject({
      type: "object",
      properties: { action: { type: "string", enum: Object.keys(actions) } },
      additionalProperties: false,
    });
    const common =
      name === "fill" ? ["tabId"] : name === "highlight" ? ["selector"] : [];
    expect(parameters.required).toEqual(["action", ...common]);
  }
  expect(
    findBrowserTool("fill")!.parameters.properties.elements.items.required,
  ).toEqual(["uid", "value"]);
  expect(
    findBrowserTool("screenshot")!.parameters.properties.sendToLLM,
  ).not.toHaveProperty("default");
});

const tabId = 7;
const uid = "element";
const url = "https://example.org";
const skillName = "demo";

it.each([
  ["get_tabs", "all", "get_all_tabs", {}],
  ["get_tabs", "current", "get_current_tab", {}],
  ["get_tabs", "info", "get_tab_info", { tabId }],
  ["navigate", "new", "create_new_tab", { url }],
  ["navigate", "go", "navigate_tab", { url, tabId }],
  ["navigate", "back", "go_back", { tabId }],
  ["navigate", "reload", "reload_tab", { tabId }],
  ["fill", "text", "fill_element_by_uid", { tabId, uid, value: "" }],
  ["fill", "form", "fill_form", { tabId, elements: [{ uid, value: "abc" }] }],
  ["fill", "select", "select_option", { tabId, uid, label: "USD" }],
  ["screenshot", "active", "capture_screenshot", {}],
  ["screenshot", "tab", "capture_tab_screenshot", { tabId, sendToLLM: false }],
  [
    "screenshot",
    "highlight",
    "capture_screenshot_with_highlight",
    { selector: "#el", padding: 0 },
  ],
  [
    "highlight",
    "text",
    "highlight_text_inline",
    { selector: "p", searchText: "demo" },
  ],
  ["highlight", "element", "highlight_element", { selector: "p" }],
  [
    "download",
    "image",
    "download_image",
    { imageData: "data:image/png;base64,aQ==" },
  ],
  ["download", "chat", "download_chat_images", { messages: [] }],
  ["intervention", "list", "list_interventions", {}],
  ["intervention", "info", "get_intervention_info", { type: "voice-input" }],
  [
    "intervention",
    "request",
    "request_intervention",
    { type: "user-selection", params: { action: "nested" } },
  ],
  ["intervention", "cancel", "cancel_intervention", {}],
  ["skill", "list", "list_skills", {}],
  ["skill", "info", "get_skill_info", { skillName }],
  ["skill", "load", "load_skill", { name: skillName }],
  [
    "skill",
    "reference",
    "read_skill_reference",
    { skillName, refPath: "references/doc.md" },
  ],
  [
    "skill",
    "asset",
    "get_skill_asset",
    { skillName, assetPath: "assets/img.png" },
  ],
] as const)("routes %s.%s to %s with context and cancellation intact", async (name, action, original, args) => {
  const output = { success: true };
  const invoke = vi
    .spyOn(findBrowserTool(original)!, "invoke")
    .mockResolvedValue(output);
  const details = {
    signal: new AbortController().signal,
    resumeState: "state",
  };
  const result = await findBrowserTool(name)!.invoke(
    context,
    JSON.stringify({ action, ...args }),
    details,
  );
  expect(result).toBe(output);
  expect(invoke).toHaveBeenCalledExactlyOnceWith(
    context,
    JSON.stringify(args),
    details,
  );
});

it.each([
  ["get_tabs", {}],
  ["get_tabs", { action: "__proto__" }],
  ["get_tabs", { action: "constructor" }],
  ["navigate", { action: "go", tabId }],
  ["navigate", { action: "go", url, tabId: null }],
  ["navigate", { action: "new", url, bypassCache: false }],
  ["navigate", { action: "reload", tabId, unexpected: null }],
  ["fill", { action: "text", tabId, value: "hello" }],
  ["fill", { action: "text", tabId, uid, selector: "input", value: "hello" }],
  ["fill", { action: "select", tabId, uid }],
  ["fill", { action: "select", tabId, uid, value: "a", label: "b" }],
  ["skill", { action: "load", skillName }],
] as const)("rejects invalid %s arguments %j", async (name, args) => {
  expect(await call(name, args)).toMatchObject({
    success: false,
    error: expect.any(String),
  });
});

it("preserves native Zod defaults and validation with nullable fields", async () => {
  expect(
    await call("navigate", {
      action: "reload",
      tabId,
      bypassCache: null,
      url: null,
    }),
  ).toMatchObject({ success: true, tabId });
  expect(tabs.reload).toHaveBeenCalledExactlyOnceWith(tabId, {
    bypassCache: false,
  });
  expect(
    await call("navigate", { action: "reload", tabId, bypassCache: "yes" }),
  ).toMatch(/Invalid JSON input/);
  expect(tabs.reload).toHaveBeenCalledTimes(1);
});

it("runs current and legacy WebSocket calls with the same result", async () => {
  const server = new WsMcpServer();
  const signal = new AbortController().signal;
  const current = await server["executeTool"](
    "get_tabs",
    { action: "all" },
    signal,
  );
  const legacy = await server["executeTool"]("get_all_tabs", {}, signal);
  expect(current).toMatchObject({ count: 1, tabs: [{ id: tabId }] });
  expect(legacy).toEqual(current);
  expect(tabs.query).toHaveBeenCalledTimes(2);
  await expect(server["executeTool"]("unknown", {}, signal)).rejects.toThrow(
    "Tool not found",
  );
});
