import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { findBrowserTool } from "../index";

const mode = vi.hoisted(() => {
  vi.stubGlobal("chrome", { tabs: {}, runtime: {} });
  return vi.fn();
});
vi.mock("../../runtime/automation-mode", () => ({ getAutomationMode: mode }));
const tabs = {
  get: vi.fn(async (id: number) => ({ id })),
  query: vi.fn(async () => [
    { id: 13, url: "https://docs.example.com" },
    { id: 15, url: "https://blog.example.com" },
  ]),
  update: vi.fn(),
  highlight: vi.fn(),
};
beforeEach(() => {
  mode.mockResolvedValue("focus");
  vi.stubGlobal("chrome", { tabs });
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
const run = (args: Record<string, unknown>) =>
  findBrowserTool("navigate")!.invoke(
    {} as never,
    JSON.stringify({ action: "switch", ...args }),
  );

it("switches exactly one matching tab by pattern or ID", async () => {
  await expect(run({ urlPattern: "docs.example" })).resolves.toMatchObject({
    success: true,
    tab: { id: 13 },
  });
  await expect(run({ tabId: 23 })).resolves.toMatchObject({
    success: true,
    tab: { id: 23 },
  });
  expect(tabs.update).toHaveBeenNthCalledWith(1, 13, { active: true });
  expect(tabs.update).toHaveBeenNthCalledWith(2, 23, { active: true });
});

it.each([
  {},
  { urlPattern: "example.com" },
  { urlPattern: "    " },
  { urlPattern: "invalid" },
  { tabId: 13, urlPattern: "docs" },
  { tabId: 13, url: "https://example.org" },
])("doesn't switch ambiguous or invalid targets %j", async (args) => {
  await expect(run(args)).resolves.toMatchObject({ success: false });
  expect(tabs.update).not.toHaveBeenCalled();
  expect(tabs.highlight).not.toHaveBeenCalled();
});

it("neither highlights nor activates tabs in background mode", async () => {
  mode.mockResolvedValue("background");
  await expect(run({ tabId: 13 })).resolves.toMatchObject({ success: false });
  await expect(
    findBrowserTool("switch_to_tab")!.invoke({} as never, '{"tabId":13}'),
  ).resolves.toMatchObject({ success: false });
  expect(tabs.update).not.toHaveBeenCalled();
  expect(tabs.highlight).not.toHaveBeenCalled();
});

it("ungroups only grouped tabs without needing the tabGroups API", async () => {
  const ungroup = vi.fn();
  vi.stubGlobal("chrome", {
    tabs: {
      query: async () => [
        { id: 8, groupId: -1 },
        { id: 9, groupId: 0 },
        { id: 10, groupId: 3 },
        { id: 11 },
        { groupId: 3 },
      ],
      ungroup,
    },
  });
  await expect(
    findBrowserTool("ungroup_tabs")!.invoke({} as never, "{}"),
  ).resolves.toMatchObject({ success: true, ungroupedCount: 2 });
  expect(ungroup.mock.calls).toEqual([[9], [10]]);
});
