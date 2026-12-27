import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { searchElementsTool } from "../snapshot";

const search = vi.hoisted(() => vi.fn());
vi.mock("../../automation/snapshot-provider", () => ({
  searchAndFormat: search,
}));
const run = async (offset?: number) =>
  (await searchElementsTool.invoke(
    {} as never,
    JSON.stringify({ tabId: 12, query: "*", offset }),
  )) as {
    success: boolean;
    data: string;
    nextOffset?: number;
    totalChars?: number;
  };
beforeEach(() => {
  vi.stubGlobal("chrome", { tabs: { get: vi.fn(async () => ({ id: 12 })) } });
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("paginates complete UID lines, preserving every character", async () => {
  const original = Array.from(
    { length: 750 },
    (_, i) => `uid=${i} textbox "Text ${i}"`,
  ).join("\n");
  search.mockResolvedValue(original);
  const first = await run();
  expect(first.data.endsWith("\n")).toBe(true);
  expect(first.nextOffset).toBe(first.data.length);
  expect(first.totalChars).toBe(original.length);
  const second = await run(first.nextOffset);
  expect(first.data + second.data).toBe(original);
  expect(second.nextOffset).toBeUndefined();
  expect(search).toHaveBeenCalledWith(12, "*", 1);
});
it("bounds oversized lines without splitting a surrogate pair", async () => {
  const long = `${"z".repeat(11999)}🧪 end`;
  search.mockResolvedValue(long);
  const first = await run();
  expect(first.nextOffset).toBe(11999);
  const next = await run(first.nextOffset);
  expect(next.data).toBe("🧪 end");
  expect((await run(long.length)).success).toBe(false);
});
