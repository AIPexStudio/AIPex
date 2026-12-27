import { type FunctionTool, STORAGE_KEYS } from "@aipexstudio/aipex-core";
import { beforeEach, expect, it, vi } from "vitest";
import { resolveBrowserTools } from "./browser-tool-profile";

const state = vi.hoisted(() => ({
  storage: new Map<string, string>(),
  activeTab: 7,
  url: "https://example.org/",
  pendingUrl: "",
  intervention: "passive",
  invoke: vi.fn(async (name: string, _input: string) => {
    if (name === "screenshot")
      return {
        success: true,
        sendToLLM: true,
        tabId: 7,
        url: "https://example.org/",
      };
    if (name === "read_page")
      return { success: true, markdown: "Please enter CAPTCHA" };
    if (name === "search_elements")
      return { success: true, data: "Verify you are human" };
    return { success: true };
  }),
}));

vi.mock("@aipexstudio/browser-runtime", async () => {
  const tools = (...names: string[]) =>
    names.map((name) => ({
      name,
      isEnabled: async () => true,
      invoke: (_ctx: unknown, input: string) => state.invoke(name, input),
    }));
  const base = tools(
    "click",
    "evaluate_script",
    "search_elements",
    "screenshot",
  );
  const compactBrowserTools = [
    ...base,
    ...tools("extract_page_data", "switch_to_tab"),
  ];
  return {
    ...(await import("../../../browser-runtime/src/tools/tool-progress")),
    allBrowserTools: [
      ...compactBrowserTools,
      ...tools(
        "computer",
        "intervention",
        "skill",
        "execute_skill_script",
        "highlight",
        "download",
        "ungroup_tabs",
      ),
    ],
    compactBrowserTools,
    leanBrowserTools: [...base, ...tools("read_page")],
    ChromeStorageAdapter: class {
      async load(key: string) {
        return state.storage.get(key);
      }
    },
    getActiveTab: async () => ({
      id: state.activeTab,
      url: state.url,
      pendingUrl: state.pendingUrl,
    }),
    interventionManager: {
      getConversationMode: () => state.intervention,
      getCurrentIntervention: () => null,
    },
    skillStorage: {
      listSkills: async () => [{ name: "report-builder", enabled: true }],
    },
    skillManager: {
      getSkill: async () => ({
        metadata: { enabled: true },
        scripts: ["scripts/run.js"],
      }),
    },
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  state.storage.clear();
  state.activeTab = 7;
  state.pendingUrl = "";
  state.url = "https://example.org/";
  state.intervention = "passive";
});

async function setup(message = "Read the current article") {
  const tools = await resolveBrowserTools(message);
  const byName = (name: string) => tools.find((t) => t.name === name)!;
  const context = {} as Parameters<FunctionTool["invoke"]>[0];
  const agent = {} as Parameters<FunctionTool["isEnabled"]>[1];
  return {
    visible: async () => {
      const names = [];
      for (const t of tools)
        if (await t.isEnabled(context, agent)) names.push(t.name);
      return names;
    },
    invoke: (name: string, args = {}) =>
      byName(name).invoke(context, JSON.stringify(args)),
  };
}

it("checks the stored mode both before every request and before visual execution", async () => {
  state.storage.set(STORAGE_KEYS.AUTOMATION_MODE, "background");
  const turn = await setup();
  expect(await turn.visible()).not.toContain("screenshot");
  state.storage.set(STORAGE_KEYS.AUTOMATION_MODE, "focus");
  expect(await turn.visible()).toContain("screenshot");
  state.storage.set(STORAGE_KEYS.AUTOMATION_MODE, "background");
  expect(await turn.invoke("screenshot")).toMatchObject({ success: false });
  expect(state.invoke).not.toHaveBeenCalled();
});

it("uses coordinates only after a current active-tab screenshot and keeps state per run", async () => {
  const turn = await setup();
  await turn.invoke("screenshot", { action: "tab" });
  expect(await turn.visible()).not.toContain("computer");
  await turn.invoke("screenshot", { action: "active" });
  expect(await turn.visible()).toContain("computer");
  expect(await (await setup()).visible()).not.toContain("computer");
  state.activeTab = 9;
  expect(await turn.invoke("computer")).toMatchObject({ success: false });
  expect(await turn.visible()).not.toContain("computer");
  state.activeTab = 7;
  await turn.invoke("screenshot", { action: "active" });
  await turn.invoke("click");
  expect(await turn.visible()).not.toContain("computer");
});

it("binds coordinates to the captured tab and rejects stale views and in-page traversals", async () => {
  state.storage.set(STORAGE_KEYS.TOOL_PROFILE, "compact");
  const turn = await setup();
  const capture = () => turn.invoke("screenshot", { action: "active" });
  await capture();
  await turn.invoke("computer", { action: "scroll" });
  expect(state.invoke).toHaveBeenLastCalledWith(
    "computer",
    JSON.stringify({ action: "scroll", tabId: 7 }),
  );
  await capture();
  await turn.invoke("extract_page_data", { targetTab: "Details" });
  expect(await turn.visible()).not.toContain("computer");
  await capture();
  state.pendingUrl = "https://example.org/other";
  expect(await turn.invoke("computer")).toMatchObject({ success: false });
  state.pendingUrl = "";
  await capture();
  state.url = "https://example.org/other";
  expect(await turn.visible()).not.toContain("computer");
});

it("provides a full escape hatch, a compact profile and a lean default", async () => {
  state.storage.set(STORAGE_KEYS.TOOL_PROFILE, "full");
  expect(await (await setup()).visible()).toEqual(
    expect.arrayContaining([
      "switch_to_tab",
      "computer",
      "skill",
      "extract_page_data",
    ]),
  );
  state.storage.set(STORAGE_KEYS.TOOL_PROFILE, "compact");
  expect(await (await setup()).visible()).toContain("extract_page_data");
  state.storage.set(STORAGE_KEYS.TOOL_PROFILE, "unknown");
  const names = await (await setup()).visible();
  expect(names).toContain("read_page");
  expect(names).not.toContain("switch_to_tab");
  expect(names).not.toContain("download");
});

it("exposes tools only for matching requests and scripts only after loading that skill", async () => {
  const turn = await setup("高亮并下载图片，取消分组，然后调用 report-builder");
  const names = await turn.visible();
  expect(names).toEqual(
    expect.arrayContaining(["skill", "highlight", "ungroup_tabs", "download"]),
  );
  expect(names).not.toContain("execute_skill_script");
  await turn.invoke("skill", { action: "load", name: "report-builder" });
  expect(await turn.visible()).toContain("execute_skill_script");
  expect(
    await turn.invoke("execute_skill_script", {
      skillName: "other",
      scriptPath: "scripts/run.js",
    }),
  ).toMatchObject({ success: false });
  expect(
    await turn.invoke("execute_skill_script", {
      skillName: "report-builder",
      scriptPath: "scripts/unavailable.js",
    }),
  ).toMatchObject({ success: false });
  expect(
    await turn.invoke("execute_skill_script", {
      skillName: "report-builder",
      scriptPath: "scripts/run.js",
    }),
  ).toMatchObject({ success: true });
});

it("offers intervention when blocked, respects disabled mode and breaks identical script loops", async () => {
  const turn = await setup();
  expect(await turn.visible()).not.toContain("intervention");
  await turn.invoke("read_page");
  expect(await turn.visible()).toContain("intervention");
  const search = await setup();
  await search.invoke("search_elements");
  expect(await search.visible()).toContain("intervention");
  state.intervention = "disabled";
  expect(await turn.visible()).not.toContain("intervention");
  for (let i = 0; i < 3; i++) await turn.invoke("evaluate_script");
  expect(await turn.visible()).not.toContain("evaluate_script");
  await turn.invoke("click");
  expect(await turn.visible()).toContain("evaluate_script");
});

it("keeps existing results and pauses only a repeated action in this run", async () => {
  const run = await setup();
  const args = { tabId: "23", expression: "document.title" };
  await run.invoke("evaluate_script", args);
  expect(state.invoke).toHaveBeenCalledWith(
    "evaluate_script",
    JSON.stringify({ ...args, tabId: 23 }),
  );
  expect(await run.invoke("evaluate_script", args)).toMatchObject({
    success: true,
    progressHint: expect.any(String),
  });
  await run.invoke("evaluate_script", args);
  expect(await run.visible()).not.toContain("evaluate_script");
  expect(await (await setup()).visible()).toContain("evaluate_script");
  await run.invoke("search_elements", { tabId: 23, query: "*" });
  expect(await run.visible()).toContain("evaluate_script");
});

it("skips an in-flight duplicate read on the active tab and still runs both clicks", async () => {
  const run = await setup();
  const reads = await Promise.all([
    run.invoke("read_page", { mode: "content" }),
    run.invoke("read_page", { mode: "content" }),
  ]);
  expect(state.invoke).toHaveBeenCalledTimes(1);
  expect(state.invoke).toHaveBeenCalledWith(
    "read_page",
    JSON.stringify({ mode: "content", tabId: 7 }),
  );
  expect(reads).toContainEqual(
    expect.objectContaining({ error: expect.stringContaining("in progress") }),
  );
  await run.invoke("read_page", { mode: "content" });
  await Promise.all([run.invoke("click"), run.invoke("click")]);
  expect(state.invoke).toHaveBeenCalledTimes(4);
});
