import { expect, it } from "vitest";
import { createToolProgress, normalizeTabId } from "./tool-progress";

it("compares script results as well as expressions and resumes after a fresh action", () => {
  const guard = createToolProgress();
  const args = { tabId: 17, expression: "document.title" };
  for (const title of ["Loading", "Ready"]) {
    expect(
      guard.observe("evaluate_script", args, { value: title }),
    ).toBeUndefined();
  }
  expect(guard.observe("evaluate_script", args, { value: "Ready" })).toContain(
    "selector",
  );
  expect(guard.check("evaluate_script", args)).toBeUndefined();
  guard.observe("evaluate_script", args, { value: "Ready" });
  expect(guard.check("evaluate_script", args)).toContain("Stop");
  expect(guard.check("click", { tabId: 17 })).toBeUndefined();
  guard.observe("click", { tabId: 17 }, { success: true });
  expect(guard.paused("evaluate_script")).toBe(false);
});

it("nudges long chains of distinct probes and allows a new strategy", () => {
  const guard = createToolProgress();
  for (let i = 0; i < 8; i++) {
    const args = { tabId: 2, expression: String(i) };
    expect(guard.check("evaluate_script", args)).toBeUndefined();
    const hint = guard.observe("evaluate_script", args, { value: i });
    expect(Boolean(hint)).toBe(i === 3 || i === 7);
  }
  expect(guard.paused("evaluate_script")).toBe(true);
  guard.observe(
    "search_elements",
    { tabId: 2 },
    { data: 'uid=a button "Continue"' },
  );
  expect(guard.paused("evaluate_script")).toBe(false);
});

it("skips only the repeated destination, allowing other tabs, back and changed queries", () => {
  const guard = createToolProgress();
  const args = { tabId: 5, action: "go", url: "https://example.org/?page=1" };
  expect(guard.observe("navigate", args, {})).toBeUndefined();
  guard.observe(
    "read_page",
    { tabId: 5, mode: "content" },
    { success: false, error: "Frame is showing error page" },
  );
  expect(guard.observe("navigate", args, {})).toContain("Navigation");
  expect(guard.check("navigate", args)).toContain("Navigation");
  for (const change of [
    { tabId: 7 },
    { url: `${args.url}2` },
    { action: "back" },
  ])
    expect(guard.check("navigate", { ...args, ...change })).toBeUndefined();
  expect(createToolProgress().check("navigate", args)).toBeUndefined();
  guard.observe("click", { tabId: 5 }, {});
  expect(guard.check("navigate", args)).toBeUndefined();
});

it("detects alternating wait and search despite regenerated UIDs, clearing after a visible change", () => {
  const guard = createToolProgress();
  const args = { tabId: 7, text: "Ready" };
  const search = (uid: string, label: string) =>
    guard.observe(
      "search_elements",
      { tabId: 7 },
      { data: `uid=${uid} StaticText "${label}"` },
    );
  search("a", "Loading");
  guard.observe("wait_for", args, { success: false });
  expect(search("b", "Loading")).toContain("unchanged");
  guard.observe("wait_for", { ...args, timeoutMs: 4000 }, { success: false });
  expect(guard.check("wait_for", args)).toBeTruthy();
  expect(
    guard.check("wait_for", { tabId: 7, selector: "button" }),
  ).toBeUndefined();
  expect(search("c", "Ready")).toBeUndefined();
  expect(guard.check("wait_for", args)).toBeUndefined();
});

it.each([
  '✓*uid=abc RootWebArea "Just a moment..." focusable',
  '  uid=x StaticText "HTTP ERROR 429"',
])("stops waiting or retrying the blocked page %s", (data) => {
  const guard = createToolProgress();
  const args = { tabId: 7, action: "go", url: "https://example.com/" };
  guard.observe("navigate", args, {});
  expect(guard.observe("search_elements", args, { data })).toContain(
    "access challenge",
  );
  expect(guard.check("navigate", args)).toBeTruthy();
  expect(guard.check("navigate", { tabId: 7, action: "reload" })).toBeTruthy();
  expect(guard.check("wait_for", args)).toBeTruthy();
  expect(
    guard.check("navigate", { ...args, url: "https://example.org/" }),
  ).toBeUndefined();
  guard.observe("search_elements", args, {
    data: 'uid=2 heading "Reading about CAPTCHA and HTTP 429"',
  });
  expect(guard.check("wait_for", args)).toBeUndefined();
});

it("normalizes only integer-string tab IDs without changing user-entered values", () => {
  const args = { tabId: "123", value: "001" };
  expect(normalizeTabId(args)).toEqual({ tabId: 123, value: "001" });
  for (const tabId of ["1.3", "0x2", "", "1suffix", "9007199254740993", null]) {
    const original = { tabId };
    expect(normalizeTabId(original)).toBe(original);
  }
});

it("keeps a repeated script paused across an unchanged read but accepts a new query", () => {
  const guard = createToolProgress();
  const query = { tabId: 3, query: "*" };
  const read = { data: 'uid=a menuitem "File"' };
  expect(guard.observe("search_elements", query, read)).toContain(
    "hover_element_by_uid",
  );
  for (let i = 0; i < 3; i++) {
    guard.observe(
      "evaluate_script",
      { tabId: 3, expression: "document.title" },
      { value: "File" },
    );
    guard.observe("search_elements", query, read);
  }
  expect(guard.paused("evaluate_script")).toBe(true);
  expect(guard.check("search_elements", { query: "*", tabId: 3 })).toContain(
    "unchanged",
  );
  expect(guard.paused("search_elements")).toBe(true);
  const updated = { ...query, query: "File" };
  expect(guard.check("search_elements", updated)).toBeUndefined();
  guard.observe("search_elements", updated, read);
  expect(guard.paused("search_elements")).toBe(false);
  expect(guard.paused("evaluate_script")).toBe(false);
});

it("recognizes an initial challenge by page title and still permits another destination", () => {
  const guard = createToolProgress();
  const url = "https://example.org/";
  const go = { tabId: 3, action: "go", url };
  expect(
    guard.observe(
      "read_page",
      { tabId: 3, mode: "content" },
      {
        title: "Just a moment...",
        url,
        markdown: "Checking…",
      },
    ),
  ).toContain("access challenge");
  expect(guard.paused("wait_for")).toBe(true);
  expect(guard.check("navigate", go)).toBeTruthy();
  expect(
    guard.check("navigate", { ...go, url: "https://example.com/" }),
  ).toBeUndefined();
  guard.observe("navigate", { ...go, url: "https://example.com/" }, {});
  expect(guard.paused("wait_for")).toBe(false);
});

it("accepts a fulfilled wait and suggests committing a visible autocomplete choice", () => {
  const guard = createToolProgress();
  const wait = { tabId: 3, text: "Ready" };
  for (const success of [false, true, false]) {
    expect(guard.observe("wait_for", wait, { success })).toBeUndefined();
  }
  expect(guard.check("wait_for", wait)).toBeUndefined();
  expect(
    guard.observe(
      "fill",
      { tabId: 3, action: "text" },
      {
        popupHint: 'Autocomplete/Listbox visible: ["North"]',
      },
    ),
  ).toContain("suggestion");
  expect(
    guard.observe("fill", { tabId: 3, action: "text" }, { success: true }),
  ).toBeUndefined();
});
