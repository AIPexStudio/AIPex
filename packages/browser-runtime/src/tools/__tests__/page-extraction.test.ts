// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ExtractedPageResult,
  extractPageDataTool,
} from "../extract-page-data";

type Injection = { func: (...args: any[]) => unknown; args?: unknown[] };
const inject = vi.fn(async ({ func, args = [] }: Injection) => [
  { result: await func(...args) },
]);
const tab = vi.fn(async () => ({ status: "complete", url: location.href }));
const events: string[] = [];

async function settle<T>(pending: Promise<T>): Promise<T> {
  let settled = false;
  void pending.then(
    () => {
      settled = true;
    },
    () => {
      settled = true;
    },
  );
  await vi.advanceTimersByTimeAsync(0);
  for (let step = 0; step < 5000 && !settled; step++) {
    if (vi.getTimerCount() === 0) {
      await vi.advanceTimersByTimeAsync(0);
      if (settled || vi.getTimerCount() === 0) break;
    }
    await vi.advanceTimersToNextTimerAsync();
    await vi.advanceTimersByTimeAsync(0);
  }
  // Drain zero-delay callbacks (such as deferred clicks) without triggering background loops.
  await vi.advanceTimersByTimeAsync(0);
  if (!settled) {
    throw new Error("Timed out waiting for page extraction timers to settle");
  }
  return await pending;
}

async function run(args: Record<string, unknown> = {}, signal?: AbortSignal) {
  const pending = extractPageDataTool.invoke(
    {} as never,
    JSON.stringify({ tabId: 10, waitMs: 100, format: "json", ...args }),
    { signal },
  );
  return (await settle(pending)) as ExtractedPageResult;
}
function setupTabs(names = ["One", "Two"], active = 0) {
  document.body.innerHTML =
    '<div role="tablist">' +
    names
      .map(
        (n, i) =>
          `<button role="tab" aria-selected="${i === active}">${n}</button>`,
      )
      .join("") +
    `</div><input aria-label="Value" value="${names[active]}">`;
  const buttons = Array.from(document.querySelectorAll("button"));
  buttons.forEach((btn) => {
    btn.onclick = () => {
      events.push(btn.textContent!);
      for (const other of buttons)
        other.setAttribute("aria-selected", String(btn === other));
      document.querySelector("input")!.value = btn.textContent!;
    };
  });
  return buttons;
}
function block(btn: HTMLButtonElement) {
  btn.onclick = () => {
    events.push("blocked");
    const dlg = document.createElement("div");
    dlg.role = "dialog";
    dlg.innerHTML = "Unsaved changes<button>Discard</button>";
    dlg.querySelector("button")!.onclick = () => {
      events.push("discard");
      dlg.remove();
    };
    document.body.append(dlg);
  };
}

beforeEach(() => {
  events.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("chrome", {
    tabs: { get: tab },
    scripting: { executeScript: inject },
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const hidden =
        this.closest("[hidden], [style*='display:none']") ||
        this.matches("input[type=hidden]");
      return {
        width: hidden ? 0 : 80,
        height: hidden ? 0 : 30,
        top: 50,
      } as DOMRect;
    },
  );
  // jsdom does not lay out elements or implement rendered innerText.
  Object.defineProperty(HTMLElement.prototype, "innerText", {
    configurable: true,
    get() {
      return this.textContent;
    },
  });
});
afterEach(() => {
  document.body.innerHTML = "";
  Reflect.deleteProperty(HTMLElement.prototype, "innerText");
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("page extraction boundaries", () => {
  it("fails closed for missing scopes and includes the root itself", async () => {
    document.body.innerHTML =
      '<input aria-label="Other" value="outside"><section><input value="included"></section><table><tr><td>Row</td></tr></table>';
    expect((await run({ rootSelector: ".missing" })).success).toBe(false);
    const scoped = await run({ rootSelector: "section > input" });
    expect(scoped.fields?.map((f) => f.value)).toEqual(["included"]);
    expect(JSON.stringify(scoped)).not.toContain("outside");
    expect((await run({ rootSelector: "table" })).tables?.[0]?.rows).toEqual([
      ["Row"],
    ]);
  });
  it.each([
    "table",
    "el-table",
    "layui-table",
  ])("redacts protected cells and aligns empty headers in %s", async (type) => {
    const head =
      "<thead><tr><th></th><th>Key</th><th>Visible</th></tr></thead>";
    const body =
      '<tbody><tr><td>01</td><td><input type="password" value="examplePassword"></td><td><input type="hidden" value="privateHidden"><input style="display:none" value="privateInvisible">Public</td></tr></tbody>';
    document.body.innerHTML =
      type === "table"
        ? `<table>${head}${body}</table>`
        : type === "el-table"
          ? `<div class="el-table"><div class="el-table__header-wrapper"><table>${head}</table></div><div class="el-table__body-wrapper"><table>${body}</table></div></div>`
          : `<div class="layui-table-view"><div class="layui-table-box"><div class="layui-table-header"><table>${head}</table></div><div class="layui-table-body"><table>${body}</table></div></div></div>`;
    const view = await run();
    const md = await run({ format: "markdown" });
    for (const v of [view, md])
      expect(JSON.stringify(v)).not.toMatch(
        /examplePassword|privateHidden|privateInvisible/,
      );
    expect(view.tables?.[0]?.headers).toEqual(["", "Key", "Visible"]);
    expect(view.tables?.[0]?.rows).toEqual([
      ["01", "***************", "Public"],
    ]);
    expect(md.markdown).toContain("| 列1 | Key | Visible |");
  });
  it("uses a wrapping label before neighboring text", async () => {
    document.body.innerHTML =
      '<label>First name<input value="Ada"></label><label>Last name<input value="Lovelace"></label>';
    expect((await run()).fields?.map((f) => [f.label, f.value])).toEqual([
      ["First name", "Ada"],
      ["Last name", "Lovelace"],
    ]);
  });
  it("distinguishes partially selected group items in JSON and Markdown", async () => {
    document.body.innerHTML =
      '<div class="el-checkbox-group"><label class="el-checkbox is-indeterminate">Some</label><label class="el-checkbox is-checked">All</label><label class="el-checkbox">None</label></div>';
    expect((await run()).fields?.[0]?.checked).toEqual(["All"]);
    expect((await run({ format: "markdown" })).markdown).toContain(
      "**All**<br>[-] 部分勾选：Some<br><sub>未选：None",
    );
  });
  it("keeps headings and requested body text on a text-only page", async () => {
    document.body.innerHTML = "<h2>Notes</h2><p>Body text</p>";
    const md = (await run({ format: "markdown", includeRawText: true }))
      .markdown;
    expect(md).toContain("> Notes");
    expect(md).toContain("Body text");
    expect(md).not.toContain("无可提取");
    expect((await run({ format: "markdown" })).markdown).toContain("Body text");
    expect((await run()).rawText).toBeUndefined();
  });
});

describe("verified tab traversal", () => {
  const multi = { includeTabs: true };
  it("extracts two related tabs starting on the second and restores it", async () => {
    setupTabs(["One", "Two"], 1);
    const view = await run(multi);
    expect(view).toMatchObject({
      success: true,
      restored: true,
      mode: "multi-tab",
    });
    expect(view.sections?.map((s) => s.fields[0]?.value)).toEqual([
      "One",
      "Two",
    ]);
    expect(events).toEqual(["One", "Two"]);
  });
  it("handles explicit list navigation with inert links without inferring it from arbitrary buttons", async () => {
    document.body.innerHTML =
      '<ul><li class="active"><a href="javascript:;">One</a></li><li><a href="javascript:;">Two</a></li></ul><input value="One">';
    const items = Array.from(document.querySelectorAll("li"));
    for (const item of items)
      item.onclick = (event) => {
        event.preventDefault();
        for (const other of items)
          other.classList.toggle("active", other === item);
        document.querySelector("input")!.value = item.textContent!;
      };
    const res = await run({
      ...multi,
      tabSelector: "ul:has(> li.active) > li:has(> a)",
    });
    expect(res.sections?.map((s) => s.fields[0]?.value)).toEqual([
      "One",
      "Two",
    ]);
    expect(res.restored).toBe(true);
  });
  it("does not click a toolbar or unrelated links", async () => {
    document.body.innerHTML =
      "<div><button>New item</button><button>Send mail</button><button>Approve all</button><button>Delete item</button></div>";
    document.querySelectorAll("button").forEach((b) => {
      b.onclick = () => events.push("click");
    });
    expect((await run(multi)).mode).toBe("single");
    expect(events).toEqual([]);
  });
  it("stops at an unsaved prompt on the first click, including restore", async () => {
    const buttons = setupTabs(["One", "Two", "Three"]);
    block(buttons[1]!);
    const result = await run({ ...multi, dismissUnsavedPrompt: false });
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Unsaved/);
    expect(result.sections?.[1]?.fields).toEqual([]);
    expect(events).toEqual(["blocked"]);
  });
  it("also leaves prompts on subsequently visited tabs alone", async () => {
    const buttons = setupTabs(["One", "Two", "Three"]);
    block(buttons[2]!);
    expect((await run(multi)).success).toBe(false);
    expect(events).toEqual(["Two", "blocked"]);
  });
  it("never guesses an unmarked starting tab", async () => {
    for (const button of setupTabs()) button.removeAttribute("aria-selected");
    expect((await run({ ...multi, tabSelector: '[role="tab"]' })).success).toBe(
      false,
    );
    expect(events).toEqual([]);
  });
  it("fails when a click has no effect instead of reusing the last view", async () => {
    setupTabs()[1]!.onclick = () => events.push("blocked");
    const result = await run(multi);
    expect(result.success).toBe(false);
    expect(result.sections?.[1]?.fields).toEqual([]);
    expect(events).toEqual(["blocked"]);
  });
  it("rejects a renamed tab instead of falling back to its former index", async () => {
    const buttons = setupTabs(["One", "Two", "Three"]);
    buttons[1]!.addEventListener("click", () => {
      buttons[2]!.textContent = "Another";
    });
    const result = await run(multi);
    expect(result.success).toBe(false);
    expect(events).toEqual(["Two"]);
  });
  it("reports restoration failure with the extracted sections", async () => {
    setupTabs()[0]!.onclick = () => events.push("unavailable");
    const result = await run(multi);
    expect(result).toMatchObject({ success: false, restored: false });
    expect(result.error).toMatch(/restore/);
    expect(result.sections?.[1]?.fields[0]?.value).toBe("Two");
  });
  it("does not click again after abort", async () => {
    const controller = new AbortController();
    setupTabs(["One", "Two", "Three"])[1]!.addEventListener("click", () =>
      controller.abort(),
    );
    expect((await run(multi, controller.signal)).success).toBe(false);
    expect(events).toEqual(["Two"]);
  });
});

describe("silent background traversal", () => {
  it("uses only synchronous DOM probes while the worker waits for an inactive tab", async () => {
    const buttons = setupTabs(["Start", "Details", "More"]);
    const forbidden = vi.fn(() => {
      throw new Error("focus or debugger request");
    });
    Object.assign(chrome, {
      debugger: { attach: forbidden },
      windows: { update: forbidden },
    });
    Object.assign(chrome.tabs, {
      update: forbidden,
      highlight: forbidden,
      reload: forbidden,
    });
    let ready = false;
    buttons[1]!.addEventListener("click", () => {
      const mask = document.createElement("div");
      mask.className = "el-loading-mask";
      document.body.append(mask);
      setTimeout(() => {
        document.querySelector("input")!.value = "Ready";
        ready = true;
        mask.remove();
      }, 950);
    });
    const result = await run({ targetTab: "Details" });
    expect(result).toMatchObject({
      success: true,
      mode: "single",
      fields: [{ value: "Ready" }],
    });
    expect(ready).toBe(true);
    expect(events).toEqual(["Details"]);
    expect(
      inject.mock.calls.every(
        ([req]) => req.func.constructor.name !== "AsyncFunction",
      ),
    ).toBe(true);
    expect(forbidden).not.toHaveBeenCalled();
    expect((await run({ targetTab: "Details" })).success).toBe(true);
    expect(events).toEqual(["Details"]);
  });
  it("refuses missing, duplicate or conflicting destinations without a click", async () => {
    setupTabs(["Start", "More", "More"]);
    for (const args of [
      { targetTab: "Unknown" },
      { targetTab: "More" },
      { targetTab: "Start", includeTabs: true },
    ]) {
      expect((await run(args)).success).toBe(false);
    }
    expect(events).toEqual([]);
  });
  it("continues only the original blocked switch after explicit approval", async () => {
    const buttons = setupTabs(["One", "Two", "Three"]);
    const activate = buttons[1]!.onclick!;
    block(buttons[1]!);
    expect((await run({ includeTabs: true })).error).toMatch(/Unsaved/);
    const confirm = document.querySelector<HTMLButtonElement>(
      "[role=dialog] button",
    )!;
    confirm.addEventListener("click", () =>
      activate.call(buttons[1]!, new MouseEvent("click") as PointerEvent),
    );
    expect((await run({ targetTab: "Two" })).success).toBe(false);
    expect(
      (await run({ targetTab: "Three", dismissUnsavedPrompt: true })).success,
    ).toBe(false);
    expect(events).toEqual(["blocked"]);
    expect(
      await run({ targetTab: "Two", dismissUnsavedPrompt: true }),
    ).toMatchObject({ success: true, fields: [{ value: "Two" }] });
    expect(events).toEqual(["blocked", "discard", "Two"]);
  });
  it.each([
    "replaced",
    "expired",
    "unrelated",
  ])("leaves a %s prompt untouched", async (kind) => {
    const buttons = setupTabs();
    block(buttons[1]!);
    if (kind === "unrelated") buttons[1]!.click();
    else expect((await run({ targetTab: "Two" })).success).toBe(false);
    const btn = document.querySelector<HTMLButtonElement>(
      "[role=dialog] button",
    )!;
    if (kind === "replaced") btn.replaceWith(btn.cloneNode(true));
    if (kind === "expired") await vi.advanceTimersByTimeAsync(301000);
    expect(
      (await run({ targetTab: "Two", dismissUnsavedPrompt: true })).error,
    ).toMatch(/pending/);
    expect(events).toEqual(["blocked"]);
  });
  it("completes cleanly when an unrelated background timer loop is active", async () => {
    let stopped = false;
    const heartbeat = () => {
      if (stopped) return;
      setTimeout(heartbeat, 5000);
    };
    setTimeout(heartbeat, 5000);
    try {
      setupTabs();
      expect(await run({ includeTabs: true })).toMatchObject({
        success: true,
        restored: true,
      });
    } finally {
      stopped = true;
    }
  });
  it("drains deep microtask chains before extraction schedules timers", async () => {
    inject.mockImplementationOnce(async ({ func, args = [] }: Injection) => {
      for (let i = 0; i < 60; i++) {
        await Promise.resolve();
      }
      return [{ result: await func(...args) }];
    });
    setupTabs();
    expect(await run({ includeTabs: true })).toMatchObject({
      success: true,
      restored: true,
    });
  });
});

// Additional fixtures use generic markup and independent worker timers.
describe("custom horizontal navigation", () => {
  function bar(first = "First", last = "Last") {
    return (
      '<ul><li class="active"><a href="#">' +
      first +
      '</a></li><li><a href="#">Middle</a></li><li><a href="#">' +
      last +
      "</a></li></ul>"
    );
  }
  it("finds a plain navigation row, excludes its contents and restores the first item", async () => {
    document.body.innerHTML = `${bar()}<input value='First'>`;
    for (const li of document.querySelectorAll("li")) {
      li.onclick = (e) => {
        e.preventDefault();
        for (const other of document.querySelectorAll("li"))
          other.classList.toggle("active", other === li);
        document.querySelector("input")!.value = li.textContent!;
      };
    }
    const result = await run({ includeTabs: true, format: "markdown" });
    expect(result.restored).toBe(true);
    expect(result.tabs?.length).toBe(3);
    expect(result.markdown).toContain("## 3. Last");
    expect(result.markdown).toContain("| Middle |");
    document.body.innerHTML = bar("First", "Validation passed");
    expect((await run({ includeTabs: false })).statusMessages).toEqual([]);
  });
  it("recognizes clickable div siblings only with a selected item", async () => {
    document.body.innerHTML =
      '<div><div style="cursor:pointer">One</div><div class="current">Two</div><div style="cursor:pointer">Three</div></div>';
    expect(
      (await run({ includeTabs: false })).tabs?.map((t) => t.active),
    ).toEqual([false, true, false]);
    document.querySelector(".current")!.className = "";
    expect((await run()).tabs).toEqual([]);
  });
  it("preserves standard tab precedence and refuses multiple custom rows", async () => {
    document.body.innerHTML = bar() + bar("Other");
    expect((await run({ includeTabs: true })).error).toContain(
      "Multiple tab groups",
    );
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div role="tablist"><button role="tab" aria-selected="true">A</button><button role="tab">B</button></div>',
    );
    expect(
      (await run({ includeTabs: false })).tabs?.map((t) => t.name),
    ).toEqual(["A", "B"]);
  });
  it.each([
    bar("Home", "Delete item"),
    bar().replace('href="#"', 'href="https://other.invalid/"'),
    bar().replace('href="#"', 'download href="#"'),
    bar().replace('href="#"', 'target="_blank" href="#"'),
    '<div><button class="active">First</button><button>Next</button><button>Save</button></div>',
    '<div><a class="active">Alpha</a><a>Beta</a><button type="submit">Gamma</button></div>',
  ])("rejects ambiguous or unsafe actions %#", async (html) => {
    document.body.innerHTML = html;
    document.body.onclick = () => events.push("unexpected click");
    try {
      expect((await run({ includeTabs: true })).mode).toBe("single");
      expect(events).toEqual([]);
    } finally {
      document.body.onclick = null;
    }
  });
});

describe("bounded table readiness", () => {
  it.each([
    '<table class="layui-hide" id="stub"></table>',
    '<section class="layui-table-view"><div class="layui-table-body"></div></section>',
    '<div class="el-table"><div class="el-table__body-wrapper"></div></div>',
  ])("allows an unresolved placeholder after the soft budget %#", async (html) => {
    const buttons = setupTabs();
    buttons[1]!.addEventListener("click", () =>
      document.body.insertAdjacentHTML("beforeend", html),
    );
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).success).toBe(true);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(6000);
    expect(elapsed).toBeLessThan(7400);
  });
  it("skips unrelated filters on a form without imposing a grid timeout", async () => {
    setupTabs();
    document.body.insertAdjacentHTML(
      "beforeend",
      '<form><input><table lay-filter="other" style="display:none"></table></form>',
    );
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).success).toBe(true);
    expect(Date.now() - start).toBeLessThan(1000);
  });
  it.each([
    '<table lay-filter="rows" style="display:none"></table><form style="display:none"><input></form>',
    "<button>Add</button><button>Delete</button>",
    '<a class="layui-btn">添加</a><a class="layui-btn">删除</a><table id="data" style="display:none"></table>',
  ])("recognizes lazy grids without a conventional placeholder %#", async (html) => {
    const buttons = setupTabs();
    buttons[1]!.addEventListener("click", () => {
      document.querySelector("input")!.remove();
      document.body.insertAdjacentHTML("beforeend", html);
      setTimeout(() => {
        document.body.insertAdjacentHTML(
          "beforeend",
          '<section class="layui-table-view"><div class="layui-table-body"><table><tbody><tr><td>Available</td></tr></tbody></table></div></section>',
        );
      }, 3900);
    });
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).tables?.[0]?.rows).toEqual([
      ["Available"],
    ]);
    expect(Date.now() - start).toBeLessThan(4400);
  });
  it("does not wait for a grid on a regular form with one item action", async () => {
    setupTabs();
    document.body.insertAdjacentHTML("beforeend", "<button>Add</button>");
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).success).toBe(true);
    expect(Date.now() - start).toBeLessThan(1000);
  });
  it.each([
    "layui",
    "element",
  ])("waits for %s rows mounted after an initial quiet period", async (type) => {
    const buttons = setupTabs();
    buttons[1]!.addEventListener("click", () => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<table id="waiting" lay-filter="grid" class="layui-hide" style="display:none"></table>',
      );
      setTimeout(() => {
        document.querySelector("#waiting")!.outerHTML =
          type === "layui"
            ? '<div class="layui-table-view"><div class="layui-table-body"><table><tbody></tbody></table></div></div>'
            : '<div class="el-table"><div class="el-table__body-wrapper"><table><tbody></tbody></table></div></div>';
      }, 1400);
      setTimeout(() => {
        document.querySelector("tbody")!.innerHTML = "<tr><td>Ready</td></tr>";
      }, 4800);
    });
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).tables?.[0]?.rows).toEqual([
      ["Ready"],
    ]);
    expect(Date.now() - start).toBeLessThan(5300);
  });
  it.each([
    '<span class="layui-none">Empty</span>',
    '<span class="el-table__empty-text">None</span>',
    '<div class="layui-table-page">Page 1</div>',
    '<div class="el-pagination">Page 1</div>',
  ])("releases the wait on a visible completion signal %#", async (html) => {
    const buttons = setupTabs();
    buttons[1]!.addEventListener("click", () => {
      const container = document.createElement("div");
      container.className = html.includes("layui")
        ? "layui-table-view"
        : "el-table";
      document.body.append(container);
      setTimeout(() => {
        container.innerHTML = html;
      }, 1600);
    });
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).success).toBe(true);
    expect(Date.now() - start).toBeGreaterThanOrEqual(1600);
    expect(Date.now() - start).toBeLessThan(2300);
  });
  it("does not treat a persistent visible spinner as an empty grid", async () => {
    setupTabs();
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div class="el-loading-mask"></div>',
    );
    expect((await run({ targetTab: "Two" })).success).toBe(false);
  });
});

describe("rendered field values and compact output", () => {
  it("waits for a dependent picker even when mounted after the initial form", async () => {
    const buttons = setupTabs();
    buttons[1]!.addEventListener("click", () => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div class="layui-input-block"><div class="layui-form-radio">A</div></div><div class="layui-input-block"><div class="layui-form-checkbox">B</div></div>',
      );
      setTimeout(() => {
        document.body.insertAdjacentHTML(
          "beforeend",
          '<div><label>Destination</label><div class="city-picker-span"><span class="title">Please select</span></div></div>',
        );
      }, 2400);
      setTimeout(() => {
        document.querySelector(".title")!.textContent = "Oak Town";
      }, 4700);
    });
    const start = Date.now();
    const md = (await run({ targetTab: "Two", format: "markdown" })).markdown;
    expect(md).toContain("| Destination | Oak Town | 可选择 |");
    expect(Date.now() - start).toBeLessThan(5200);
  });
  it("bounds the wait for a picker left intentionally empty", async () => {
    setupTabs();
    document.body.insertAdjacentHTML(
      "beforeend",
      '<label>Tags</label><xm-select><div class="xm-label"></div></xm-select>',
    );
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).success).toBe(true);
    expect(Date.now() - start).toBeGreaterThanOrEqual(6000);
    expect(Date.now() - start).toBeLessThan(7100);
  });
  it("does not penalize plain forms or already populated pickers", async () => {
    setupTabs();
    document.body.insertAdjacentHTML(
      "beforeend",
      '<input type=radio><input type=checkbox><div class="city-picker-span"><span class="title">Oak Town</span></div>',
    );
    const start = Date.now();
    expect((await run({ targetTab: "Two" })).success).toBe(true);
    expect(Date.now() - start).toBeLessThan(1000);
  });
  it("keeps adjacent picker labels, visible selection, and read-only values without hidden choices", async () => {
    document.body.innerHTML =
      '<div><label>Destination</label><input type="hidden" value="not-displayed"><div class="city-picker-span"><span class="title">Oak Town</span><div class="city-picker-dropdown"><span>Other City</span></div></div></div><div><span class="field-label">Code</span><div class="field-value">ABCD<span hidden>hidden</span></div></div><dl><dt>Owner</dt><dd>Example</dd></dl>';
    const data = await run();
    expect(data.fields?.map((f) => [f.label, f.value])).toEqual([
      ["Destination", "Oak Town"],
      ["Code", "ABCD"],
      ["Owner", "Example"],
    ]);
    const md = (await run({ format: "markdown" })).markdown;
    expect(md).toContain("| Destination | Oak Town | 可选择 |");
    expect(md).toContain("| Code | ABCD | 🔒 不可编辑 |");
    expect(md).not.toMatch(/not-displayed|Other City|hidden/);
  });
  it("collects visible chips without serializing the menu or duplicating nested labels", async () => {
    document.body.innerHTML =
      '<div class="layui-form-item"><label class="layui-form-label">Tags</label><div class="layui-input-block"><xm-select><div class="xm-label"><span class="xm-label-block">Alpha</span><span class="xm-label-block">Beta</span></div><div class="xm-body">Unselected option</div></xm-select></div></div>';
    expect((await run()).fields?.map((f) => [f.label, f.value])).toEqual([
      ["Tags", "Alpha | Beta"],
    ]);
  });
  it("preserves notice headings, caps raw text and preserves the full textarea", async () => {
    const value = "a".repeat(8300);
    document.body.innerHTML =
      '<h3>Notice:</h3><h2>Summary</h2><h3>Details</h3><textarea aria-label="Details">' +
      value +
      "</textarea><p>" +
      value +
      "</p>";
    const view = await run({ includeRawText: true });
    expect(view.rawText?.length).toBe(8000);
    expect(view.fields?.[0]?.value).toBe(value);
    const md = (await run({ format: "markdown" })).markdown;
    expect(md).not.toContain("### 页面标题");
    expect(md).toContain("> Notice:");
    expect(md).toContain("> Summary");
    expect(md).toContain("> Details");
    expect(md).toContain(value);
  });
});

describe("document-specific discard safeguards", () => {
  const normal = inject.getMockImplementation()!;
  afterEach(() => {
    inject.mockImplementation(normal);
  });
  function freshPage(edited = false, showDiscard = true) {
    const buttons = setupTabs(["One", "Two", "Three"]);
    const go = buttons[2]!.onclick!;
    let documentId = "starting";
    buttons[1]!.addEventListener("click", () => {
      documentId = "fresh";
      if (edited)
        setTimeout(
          () =>
            document
              .querySelector("input")!
              .dispatchEvent(new Event("input", { bubbles: true })),
          245,
        );
    });
    buttons[2]!.onclick = () => {
      events.push("prompt");
      const d = document.createElement("div");
      d.role = "dialog";
      d.innerHTML =
        "Unsaved changes<button>Save</button><button>Cancel</button><button>保存</button><button>取消</button>";
      d.querySelectorAll("button").forEach((b) => {
        b.onclick = () => events.push("wrong");
      });
      if (showDiscard) {
        const discard = document.createElement("button");
        discard.textContent = "Discard";
        discard.onclick = () => {
          events.push("discard");
          d.remove();
          documentId = "third";
          go.call(buttons[2]!, new MouseEvent("click") as PointerEvent);
        };
        d.append(discard);
      }
      document.body.append(d);
    };
    inject.mockImplementation(async ({ func, args = [] }) => [
      { result: await func(...args), documentId },
    ]);
  }
  it("only confirms a clean, newly loaded document during the same traversal", async () => {
    freshPage();
    const result = await run({ includeTabs: true });
    expect(result.restored).toBe(true);
    expect(events).toEqual(["Two", "prompt", "discard", "Three", "One"]);
  });
  it("stops when input is observed on the new document", async () => {
    freshPage(true);
    expect((await run({ includeTabs: true })).error).toMatch(/Unsaved/);
    expect(events).toEqual(["Two", "prompt"]);
  });
  it("supports an explicit policy to stop at every prompt", async () => {
    freshPage();
    expect(
      (await run({ includeTabs: true, dismissUnsavedPrompt: false })).success,
    ).toBe(false);
    expect(events).toEqual(["Two", "prompt"]);
  });
  it("never clicks save or cancel even on an otherwise eligible document", async () => {
    freshPage(false, false);
    expect((await run({ includeTabs: true })).success).toBe(false);
    expect(events).toEqual(["Two", "prompt"]);
  });
  it("never discards the starting view on a full traversal even with an explicit flag", async () => {
    block(setupTabs()[1]!);
    expect(
      (await run({ includeTabs: true, dismissUnsavedPrompt: true })).success,
    ).toBe(false);
    expect(events).toEqual(["blocked"]);
  });
  it("returns before the click and revokes it if the caller aborts", async () => {
    setupTabs();
    const controller = new AbortController();
    let returnedBeforeClick = false;
    inject.mockImplementation(async ({ func, args = [] }) => {
      const result = func(...args);
      if ((args[0] as { to?: unknown })?.to) {
        returnedBeforeClick = events.length === 0;
        controller.abort();
      }
      return [{ result }];
    });
    expect((await run({ includeTabs: true }, controller.signal)).success).toBe(
      false,
    );
    expect(returnedBeforeClick).toBe(true);
    expect(events).toEqual([]);
  });
});

describe("native choices with independent group titles", () => {
  it("pairs the following text in em and span wrappers, without shifting selection", async () => {
    document.body.innerHTML =
      "<section><h3>Level (choose one)</h3><div><em><input type=radio name=level disabled>Practice</em><em><input type=radio name=level disabled checked>Expert</em></div></section>" +
      "<fieldset><legend>Topics</legend><span><input type=checkbox>History</span><span><input type=checkbox checked><b>Math</b></span><span><input type=checkbox>Art</span></fieldset>";
    const snapshot = await run();
    expect(snapshot.fields).toMatchObject([
      {
        type: "radio-group",
        label: "Level (choose one)",
        checked: ["Expert"],
        disabled: true,
        options: [
          { label: "Practice", checked: false },
          { label: "Expert", checked: true },
        ],
      },
      { type: "checkbox-group", label: "Topics", checked: ["Math"] },
    ]);
    expect((await run({ format: "markdown" })).markdown).toContain(
      "| Topics | **Math**<br><sub>未选：History、Art</sub> | 可选择 |",
    );
  });
  it("prefers explicit labels to wrapper text and never borrows a previous option", async () => {
    document.body.innerHTML =
      '<label for="z">External</label><em><input type="radio" name="r" id="z" checked>Other</em><em><input type="radio" name="r"></em><div><input type="checkbox" checked>Direct</div>';
    const fields = (await run()).fields!;
    expect(fields[0]?.options?.map((o) => o.label)).toEqual(["External", ""]);
    expect(fields[1]).toMatchObject({ label: "Direct", checked: true });
  });
  it("groups adjacent em checkboxes with separate submitted keys under their row title", async () => {
    document.body.innerHTML =
      '<section><p>Interests</p><em><input type=checkbox name="a" disabled>Film</em><em><input type=checkbox name="b" disabled checked>Music</em></section>';
    expect((await run()).fields).toMatchObject([
      {
        type: "checkbox-group",
        checked: ["Music"],
        label: "Interests",
        disabled: true,
      },
    ]);
  });
  it("keeps groups separate across forms and preserves indeterminate options", async () => {
    document.body.innerHTML = ["Red", "Blue"]
      .map(
        (n) =>
          '<form><div role="group" aria-label="' +
          n +
          '"><input name="pick" type=checkbox>Small<input name="pick" type=checkbox checked>Large</div></form>',
      )
      .join("");
    document.querySelector("input")!.indeterminate = true;
    const fields = (await run()).fields!;
    expect(fields.map((f) => [f.label, f.checked])).toEqual([
      ["Red", ["Large"]],
      ["Blue", ["Large"]],
    ]);
    expect(fields[0]?.options?.[0]?.checked).toBe("mixed");
  });
});

describe("aligned table grids", () => {
  it.each([
    "table",
    "layui-table",
    "el-table",
  ])("flattens a two-tier header with 14 leaf columns in %s", async (type) => {
    const cols = Array.from({ length: 14 }, (_, i) => i + 1);
    const head =
      "<thead><tr><th colspan=3>A</th><th colspan=7>B</th><th colspan=4>C</th></tr><tr>" +
      cols.map((i) => `<th>Item ${i}</th>`).join("") +
      "</tr></thead>";
    const body =
      "<tbody><tr>" +
      cols.map((i) => `<td><input value="${i}" readonly></td>`).join("") +
      "</tr></tbody>";
    document.body.innerHTML =
      type === "table"
        ? `<table>${head}${body}</table>`
        : '<div class="' +
          (type === "el-table" ? "el-table" : "layui-table-view") +
          '"><div class="layui-table-header el-table__header-wrapper"><table>' +
          head +
          '</table></div><div class="layui-table-body el-table__body-wrapper"><table>' +
          body +
          "</table></div></div>";
    const tbl = (await run()).tables![0]!;
    expect(tbl.headers).toEqual(
      cols.map((i) => `${i <= 3 ? "A" : i <= 10 ? "B" : "C"} / Item ${i}`),
    );
    expect(tbl.rows[0]).toEqual(cols.map(String));
    expect((await run({ format: "markdown" })).markdown).toContain(
      "| A / Item 3 | B / Item 4 |",
    );
  });
  it("keeps logical positions for rowspan, colspan, blank cells and short rows", async () => {
    document.body.innerHTML =
      "<table><thead><tr><th rowspan=2>Name</th><th colspan=2>Count</th><th rowspan=2></th></tr><tr><th>Old</th><th>New</th></tr></thead><tbody><tr><td rowspan=2>Leaf</td><td colspan=2>Many</td><td>1</td></tr><tr><td>2</td><td>3</td></tr></tbody></table>";
    expect((await run()).tables![0]).toMatchObject({
      headers: ["Name", "Count / Old", "Count / New", ""],
      rows: [
        ["Leaf", "Many", "", "1"],
        ["Leaf", "2", "3", ""],
      ],
    });
  });
});

describe("display content and nested documents", () => {
  it("extracts article text, status pairs and attachment state without page chrome", async () => {
    document.body.innerHTML =
      "<header>Site banner</header><nav>Toolbar</nav><main><h2>Instructions</h2><p>Read <b>this</b> carefully.</p><ul><li><span>Files</span><strong>已上传</strong></li><li><span>Network</span><span>通过</span></li></ul><p hidden>Private text</p><button>Action</button></main><footer>Copyright</footer>";
    const res = await run();
    expect(res.statusMessages).toEqual([]);
    expect(res.contentBlocks).toEqual([
      "Instructions",
      "Read this carefully.",
      "Files 已上传",
      "Network 通过",
    ]);
    const md = (await run({ format: "markdown" })).markdown;
    expect(md).toContain("Read this carefully.");
    expect(md).not.toMatch(
      /Site banner|Toolbar|Private text|Copyright|Action|无可提取/,
    );
    expect(md?.match(/Network 通过/g)).toHaveLength(1);
  });
  it("keeps status text paired with a bare text node and preserves prose", async () => {
    document.body.innerHTML =
      "<main><p>Steps</p><div>Report <span>Passed</span></div><div>Files <em>已上传</em></div></main>";
    expect(await run()).toMatchObject({
      contentBlocks: ["Steps", "Report Passed", "Files 已上传"],
      statusMessages: [],
    });
  });
  it("recurses only through visible readable frames inside the chosen root", async () => {
    document.body.innerHTML =
      '<iframe id="outside"></iframe><section><button>Inspect</button><iframe></iframe><iframe hidden></iframe><iframe></iframe></section>';
    const click = vi.fn();
    document.querySelector("button")!.onclick = click;
    const frames = document.querySelectorAll("iframe");
    frames[0]!.contentDocument!.body.innerHTML = "<p>Out of scope</p>";
    const frame = frames[1]!.contentDocument!;
    frame.body.innerHTML =
      '<label>Alias<input value="Foxtrot"></label><input type=password value="private"><input type=hidden value="hidden"><table><tr><td>Metric</td></tr></table><iframe></iframe>';
    frame.querySelector("iframe")!.contentDocument!.body.innerHTML =
      "<p>Nested prose</p>";
    for (const doc of [
      frame,
      frame.querySelector("iframe")!.contentDocument!,
    ]) {
      const prototype = doc.defaultView!.HTMLElement.prototype;
      prototype.getBoundingClientRect =
        HTMLElement.prototype.getBoundingClientRect;
      Object.defineProperty(
        prototype,
        "innerText",
        Object.getOwnPropertyDescriptor(HTMLElement.prototype, "innerText")!,
      );
    }
    frames[2]!.contentDocument!.body.innerHTML = "<p>Concealed</p>";
    Object.defineProperty(frames[3], "contentDocument", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
    const args = { rootSelector: "section" };
    const res = await run(args);
    expect(res.fields?.map((f) => f.value)).toEqual(["Foxtrot", "*******"]);
    expect(res.tables?.[0]?.rows).toEqual([["Metric"]]);
    expect(res.contentBlocks).toContain("Nested prose");
    const md = (await run({ ...args, format: "markdown" })).markdown;
    expect(md).toContain("Nested prose");
    expect(md).not.toMatch(/Out of scope|Concealed|private|hidden/);
    expect(click).not.toHaveBeenCalled();
  });
});

describe("hierarchical tab traversal", () => {
  const injectDefault = inject.getMockImplementation()!;
  afterEach(() => {
    inject.mockImplementation(injectDefault);
  });
  function mount() {
    const labels = ["Overview", "Data", "Reports", "End"];
    const children = [
      ["Overview", "Rules"],
      [],
      ["Reports", "Papers", "Books", "News", "Logs"],
      [],
    ];
    const view = (main: number, sub = 0) => {
      const bar = (names: string[], index: number, id: string) =>
        `<ul id="${id}">${names.map((n, i) => `<li class="${i === index ? "current" : ""}"><a href="#">${n}</a></li>`).join("")}</ul>`;
      const group = children[main]!;
      const child = group[sub] || labels[main];
      document.body.innerHTML = `${bar(labels, main, "primary")}<main>${group.length ? bar(group, sub, "secondary") : ""}<article><p>Reading ${child}</p></article></main>`;
      document
        .querySelectorAll<HTMLAnchorElement>("#primary a")
        .forEach((a, i) => {
          a.onclick = (e) => {
            e.preventDefault();
            events.push(a.textContent!);
            view(i);
          };
        });
      document
        .querySelectorAll<HTMLAnchorElement>("#secondary a")
        .forEach((a, i) => {
          a.onclick = (e) => {
            e.preventDefault();
            events.push(a.textContent!);
            view(main, i);
          };
        });
    };
    view(0, 1);
  }
  it("visits two and five custom children and restores a non-default child after a parent remount", async () => {
    mount();
    const data = await run({ includeTabs: true });
    expect(data).toMatchObject({ success: true, restored: true });
    expect(data.sections?.map((s) => s.name)).toEqual([
      "Overview",
      "Data",
      "Reports",
      "End",
    ]);
    expect(data.sections?.map((s) => s.subSections?.length)).toEqual([
      2,
      undefined,
      5,
      undefined,
    ]);
    expect(
      data.sections?.[0]?.subSections?.map((s) => s.contentBlocks),
    ).toEqual([["Reading Overview"], ["Reading Rules"]]);
    expect(
      data.sections?.[2]?.subSections?.map((s) => s.contentBlocks?.[0]),
    ).toEqual([
      "Reading Reports",
      "Reading Papers",
      "Reading Books",
      "Reading News",
      "Reading Logs",
    ]);
    expect(document.querySelector("p")?.textContent).toBe("Reading Rules");
  });
  it("formats nested markdown with an explicit parent selector", async () => {
    mount();
    const md = (
      await run({
        includeTabs: true,
        format: "markdown",
        tabSelector: "#primary > li",
      })
    ).markdown;
    expect(md).toContain("### 1.2 Rules");
    expect(md).toContain("### 3.5 Logs");
    expect(md?.match(/Reading Logs/g)).toHaveLength(1);
    expect(md).not.toContain("无可提取");
  });
  it("continues siblings after a failed child capture and reports restored partial data", async () => {
    mount();
    inject.mockImplementation(async ({ func, args = [] }) => {
      if (
        "rootSelector" in (args[0] as object) &&
        document.querySelector("p")?.textContent === "Reading Papers"
      )
        throw new Error("Failed to read item");
      return [{ result: func(...args) }];
    });
    const result = await run({ includeTabs: true });
    expect(result).toMatchObject({ success: false, restored: true });
    expect(result.sections?.[2]?.subSections?.[1]?.error).toContain(
      "Failed to read item",
    );
    expect(result.sections?.[2]?.subSections?.[4]?.contentBlocks).toEqual([
      "Reading Logs",
    ]);
    expect(result.sections?.[3]?.contentBlocks).toEqual(["Reading End"]);
    expect(document.querySelector("p")?.textContent).toBe("Reading Rules");
  });
  it("walks nested standard tab panels and leaves row actions alone", async () => {
    const shell = (id: string, contents: string) =>
      `<div role="tablist"><button role="tab" aria-controls="${id}1" aria-selected="true">${id}A</button><button role="tab" aria-controls="${id}2" aria-selected="false">${id}B</button></div><div role="tabpanel" id="${id}1">${contents}</div><div role="tabpanel" id="${id}2" hidden><p>${id} content</p></div>`;
    document.body.innerHTML = shell(
      "Outer",
      shell(
        "Inner",
        shell(
          "Detail",
          "<p>Base</p><table><tr><td><button>View</button></td></tr></table>",
        ),
      ),
    );
    const view = vi.fn();
    document.querySelector("td button")!.addEventListener("click", view);
    for (const button of document.querySelectorAll<HTMLButtonElement>(
      "[role=tab]",
    )) {
      button.onclick = () => {
        for (const item of button.parentElement!.children) {
          item.setAttribute("aria-selected", String(item === button));
          document.getElementById(item.getAttribute("aria-controls")!)!.hidden =
            item !== button;
        }
      };
    }
    const result = await run({ includeTabs: true });
    expect(result).toMatchObject({ success: true, restored: true });
    expect(
      result.sections?.[0]?.subSections?.[0]?.subSections?.[1]?.contentBlocks,
    ).toEqual(["Detail content"]);
    expect(result.sections?.[0]?.subSections?.[1]?.contentBlocks).toEqual([
      "Inner content",
    ]);
    expect(result.sections?.[1]?.contentBlocks).toEqual(["Outer content"]);
    expect(view).not.toHaveBeenCalled();
  });
});

describe("flat report sections", () => {
  it("prefers the local group text despite icons and a common heading", async () => {
    document.body.innerHTML =
      "<div><h3 class=title>Overview</h3><div>Size (single)<i>*</i><br><em><input type=radio name=r checked>First</em><em><input type=radio name=r>Second</em></div><div><span>Topics</span><span>(several)</span><span>*</span><em><input type=checkbox>Jazz</em><em><input type=checkbox checked>Pop</em></div></div>";
    expect((await run()).fields?.map((f) => f.label)).toEqual([
      "Size (single)",
      "Topics (several)",
    ]);
  });
  it("keeps unbound group captions separate from labels linked to individual choices", async () => {
    document.body.innerHTML =
      '<h3>General</h3><div><label for="type">Format</label><div><em><input id="first" type="radio" name="type" checked></em><label for="first">Quick</label><em><input type="radio" name="type">Full</em></div></div>';
    expect((await run()).fields).toMatchObject([
      { label: "Format", checked: ["Quick"] },
    ]);
  });
  it("labels native cell fields using the full header path, even after a dropdown", async () => {
    document.body.innerHTML =
      '<table><thead><tr><th colspan=2>Batch</th></tr><tr><th>Colour</th><th>Count</th></tr></thead><tbody><tr><td><select disabled><option>---请选择---</option><option selected>White</option><option>Blue</option></select></td><td><input value="42" disabled></td></tr></tbody></table>';
    const result = await run();
    expect(result.fields?.map((f) => f.label)).toEqual([
      "Batch / Colour",
      "Batch / Count",
    ]);
    expect(result.fields?.[0]?.options?.map((o) => o.label)).toEqual([
      "White",
      "Blue",
    ]);
  });
  it("extracts flat check lines and upload results from composite blocks", async () => {
    document.body.innerHTML =
      '<section><div>Bundle <i></i> Passed</div><p>已上传并确认</p><a href="#">下载</a></section>';
    const result = await run();
    expect(result.contentBlocks).toEqual(["Bundle Passed", "已上传并确认"]);
    expect(result.statusMessages).toEqual([]);
  });
});

describe("rendered option context", () => {
  it("uses a unique visible choice prompt rather than the shared section title", async () => {
    document.body.innerHTML =
      '<div class="layui-form-item"><h3 class="layui-form-label">Summary</h3> <div>Degree(单选) <div class="layui-input-block"><span class="layui-form-checkbox">High</span> <span class="layui-form-checkbox layui-form-checked">Low</span></div></div> Mode（多选） <div class="layui-input-block"><span class="layui-form-checkbox">Car</span> <span class="layui-form-checkbox layui-form-checked">Boat</span></div></div>';
    expect((await run()).fields?.map((f) => [f.label, f.checked])).toEqual([
      ["Degree(单选)", ["Low"]],
      ["Mode（多选）", ["Boat"]],
    ]);
  });
  it("treats a spanning empty state as empty and retains headers", async () => {
    document.body.innerHTML =
      "<table><thead><tr><th>Name</th><th>Size</th></tr></thead><tbody><tr><td colspan=2>No records found</td></tr></tbody></table>";
    expect((await run()).tables![0]).toMatchObject({
      headers: ["Name", "Size"],
      rows: [],
      emptyText: "No records found",
    });
  });
  it("keeps instructions around a lone dropdown without leaking its menu into the body", async () => {
    document.body.innerHTML =
      "<p>Check the date.</p><p>Go to the next step.</p><label>Kind<select><option>Note</option><option>Letter</option></select></label>";
    const view = await run();
    expect(view.contentBlocks).toEqual([
      "Check the date.",
      "Go to the next step.",
    ]);
  });
});

describe("default extraction and navigation geometry", () => {
  async function defaults(args: Record<string, unknown> = {}) {
    const result = extractPageDataTool.invoke(
      {} as never,
      JSON.stringify({ tabId: 10, ...args }),
      {},
    );
    return (await settle(result)) as ExtractedPageResult;
  }
  it("uses default markdown and a single view when no tabs exist", async () => {
    document.body.innerHTML = "<h2>Note</h2><p>Paragraph</p>";
    expect(await defaults()).toMatchObject({
      success: true,
      format: "markdown",
      mode: "single",
      markdown: expect.stringContaining("Paragraph"),
    });
    expect(await defaults({ format: "json" })).toMatchObject({
      success: true,
      format: "json",
      contentBlocks: ["Note", "Paragraph"],
    });
  });
  it("honours explicit single view and implicit traversal independently of the output format", async () => {
    setupTabs();
    expect(await defaults({ includeTabs: false })).toMatchObject({
      format: "markdown",
      mode: "single",
    });
    expect(events).toEqual([]);
    expect(await defaults()).toMatchObject({
      format: "markdown",
      mode: "multi-tab",
      restored: true,
    });
    expect(events).toEqual(["Two", "One"]);
    expect(await defaults({ format: "json", includeTabs: null })).toMatchObject(
      { format: "json", mode: "multi-tab", restored: true },
    );
  });
  it("treats targetTab as a single switch unless includeTabs=true is explicit", async () => {
    setupTabs();
    expect(
      (await defaults({ targetTab: "Two", includeTabs: true })).success,
    ).toBe(false);
    expect(events).toEqual([]);
    expect(await defaults({ targetTab: "Two" })).toMatchObject({
      mode: "single",
      format: "markdown",
      markdown: expect.stringContaining("| Two |"),
    });
    expect(events).toEqual(["Two"]);
  });
  it("offers a safe current view for ambiguous navigation", async () => {
    const nav =
      '<div role="tablist"><button role="tab" aria-selected="true">One</button><button role="tab">Two</button></div>';
    document.body.innerHTML = `${nav + nav}<p>Read only</p>`;
    const res = await defaults();
    expect(res.error).toMatch(/tabSelector.*includeTabs=false/);
    expect((await defaults({ includeTabs: false })).markdown).toContain(
      "Read only",
    );
  });
  function geometry(layout: "column" | "wrapped" | "uneven") {
    const original = HTMLElement.prototype.getBoundingClientRect;
    vi.mocked(original).mockImplementation(function (this: HTMLElement) {
      const i = this.parentElement
        ? Array.from(this.parentElement.children).indexOf(this)
        : 0;
      const left = this.matches("#left>li");
      const right = this.matches("#right>li");
      const x = left
        ? layout === "column"
          ? 0
          : layout === "wrapped"
            ? (i % 2) * 122
            : i * 15
        : right
          ? 260 + i * 85
          : 0;
      const y = left ? (layout === "wrapped" ? Math.floor(i / 2) : i) * 38 : 0;
      return { top: 60 + y, left: x, width: 110, height: 30 } as DOMRect;
    });
  }
  function sidebar() {
    const view = (active = 0, secondary = 0) => {
      const bar = (id: string, labels: string[], index: number) =>
        `<ul id="${id}">${labels.map((n, i) => `<li class="${index === i ? "active" : ""}">${n}</li>`).join("")}</ul>`;
      document.body.innerHTML = `${bar("left", ["One", "Two", "Three", "Four", "Five"], active)}<div>${active === 0 ? bar("right", ["Alpha", "Beta"], secondary) : ""}<p>Screen ${active}-${secondary}</p></div>`;
      document.querySelectorAll<HTMLElement>("#left li").forEach((el, i) => {
        el.onclick = () => {
          events.push(el.innerText);
          view(i);
        };
      });
      document.querySelectorAll<HTMLElement>("#right li").forEach((el, i) => {
        el.onclick = () => {
          events.push(el.innerText);
          view(active, i);
        };
      });
    };
    view();
  }
  it("traverses a vertical menu and a separate two-item horizontal bar to the right", async () => {
    geometry("column");
    sidebar();
    const view = await defaults();
    expect(view).toMatchObject({
      mode: "multi-tab",
      format: "markdown",
      restored: true,
      success: true,
    });
    expect(view.tabs).toHaveLength(5);
    expect(view.markdown).toContain("### 1.2 Beta");
    expect(view.markdown).toContain("> Screen 0-1");
    expect(view.markdown).not.toMatch(/> (One|Two|Alpha|Beta)/);
    expect(events).toEqual([
      "Beta",
      "Alpha",
      "Two",
      "Three",
      "Four",
      "Five",
      "One",
    ]);
  });
  it("ignores inert separators between items without ignoring unnamed controls", async () => {
    geometry("column");
    sidebar();
    document.querySelectorAll("#left li:not(:last-child)").forEach((item) => {
      item.insertAdjacentHTML("afterend", '<li class="line"></li>');
    });
    const result = await defaults({ includeTabs: false, format: "json" });
    expect(result.tabs).toHaveLength(5);
    expect(result.contentBlocks).toEqual(["Screen 0-0"]);
    document.querySelector<HTMLElement>(".line")!.onclick = () =>
      events.push("unknown");
    expect((await defaults()).mode).toBe("single");
    expect(events).toEqual([]);
  });
  it("accepts a regularly wrapped tab bar", async () => {
    geometry("wrapped");
    sidebar();
    document.querySelector("#right")!.remove();
    expect((await defaults({ includeTabs: false })).tabs).toHaveLength(5);
  });
  it.each([
    "uneven",
    "actions",
    "toolbar",
    "pagination",
    "duplicate",
    "multiple active",
  ])("rejects a risky or irregular column: %s", async (kind) => {
    geometry(kind === "uneven" ? "uneven" : "column");
    sidebar();
    document.querySelector("#right")!.remove();
    const menu = document.getElementById("left")!;
    if (kind === "actions") menu.children[3]!.textContent = "Delete";
    if (kind === "toolbar") menu.role = "toolbar";
    if (kind === "pagination") menu.className = "pagination";
    if (kind === "duplicate") menu.children[1]!.textContent = "One";
    if (kind === "multiple active") menu.children[1]!.className = "active";
    expect((await defaults()).mode).toBe("single");
    expect(events).toEqual([]);
  });
});

describe("ordered visible content", () => {
  it("keeps the message in a component dialog without exporting active footer actions", async () => {
    document.body.innerHTML =
      '<div class="layui-layer"><div class="layui-layer-content">Read only</div><div class="layui-layer-btn"><a class="layui-layer-btn0">OK</a><a class="layui-layer-btn1" aria-disabled="true">Pending</a></div></div>';
    expect((await run()).contentBlocks).toEqual(["Read only", "Pending"]);
  });
  it("covers a recovered caption only directly adjacent to its own options", async () => {
    document.body.innerHTML =
      '<p>Preferred route (single choice)</p><div class="layui-form-item"><label class="layui-form-label">Common</label>\n<div>Preferred route <span>(single choice)</span></div>\n<div class="layui-input-block"><span class="layui-form-radio">East</span> <span class="layui-form-radio layui-form-radioed">West</span></div></div><p>Preferred route (single choice)</p>';
    const view = await run();
    expect(view.fields).toHaveLength(1);
    expect(view.fields?.[0]).toMatchObject({
      label: "Preferred route (single choice)",
      checked: ["West"],
    });
    expect(view.contentBlocks).toEqual([
      "Preferred route (single choice)",
      "Common",
      "Preferred route (single choice)",
    ]);
  });
  it("keeps links within prose while ignoring standalone actions", async () => {
    document.body.innerHTML =
      '<p>Read <a href="#" onclick="return false">the guide</a>.</p><p>Details in <a download href="/manual">Appendix A</a> below.</p><div><a href="#">Run</a><a download href="/copy">Copy</a></div><p>Link <button>Run</button> hidden</p>';
    expect((await run()).contentBlocks).toEqual([
      "Read the guide.",
      "Details in Appendix A below.",
      "Link hidden",
    ]);
  });
  it("binds short captions to textareas even when a caption is a heading in a separate row", async () => {
    document.body.innerHTML =
      '<div><div><h4>Long answer</h4></div><div><textarea placeholder="Type here">First</textarea></div></div><div><p>Comments</p><textarea>Second</textarea></div><p>Comments</p>';
    const res = await run();
    expect(res.fields?.map((f) => f.label)).toEqual([
      "Long answer",
      "Comments",
    ]);
    expect(res.contentBlocks).toEqual(["Comments"]);
  });
  it("covers only the nodes used for a split group caption", async () => {
    document.body.innerHTML =
      "<p>Colours</p><div><span>Colours</span> <strong>(multiple choice)</strong> <br><em><input type=checkbox checked>Red</em><em><input type=checkbox>Blue</em></div><p>Colours</p>";
    const res = await run();
    expect(res.fields?.[0]).toMatchObject({
      label: "Colours (multiple choice)",
      checked: ["Red"],
    });
    expect(res.contentBlocks).toEqual(["Colours", "Colours"]);
  });
  it("retains visible children of a zero-sized wrapper without leaking hidden text", async () => {
    document.body.innerHTML =
      '<div id="outer"><div>Message</div></div><div style="display:none"><p>Invisible</p></div><div style="opacity:0"><span>Transparent</span></div>';
    const box = document.getElementById("outer")!;
    vi.spyOn(box, "getBoundingClientRect").mockReturnValue({
      width: 0,
      height: 0,
    } as DOMRect);
    expect((await run()).contentBlocks).toEqual(["Message"]);
  });
  it("keeps repeated status, instructions, headings and notes in order even beside multiple fields and a table", async () => {
    document.body.innerHTML =
      '<header>Banner</header><article><h3>请注意：</h3><p>Fill both entries.</p><label>Code<input value="ABC"></label><label>Name<input value="DEF"></label><div><span>File A</span><span>未上传</span></div><div><span>File B</span><span>未上传</span></div><table><tr><td>Cell</td></tr></table><h3>请注意：</h3><p>未提交</p><div class="help-block">Check again.</div><div class="error-msg">Unknown state</div><footer>Foot</footer></article>';
    const blocks = [
      "请注意：",
      "Fill both entries.",
      "File A 未上传",
      "File B 未上传",
      "请注意：",
      "未提交",
      "Check again.",
      "Unknown state",
    ];
    const json = await run();
    expect(json.contentBlocks).toEqual(blocks);
    expect(json.fields).toHaveLength(2);
    expect(json.tables).toHaveLength(1);
    const md = (await run({ format: "markdown" })).markdown!;
    expect(
      md
        .split("\n")
        .filter((l) => l.startsWith("> ") && !l.startsWith("> URL"))
        .map((l) => l.slice(2)),
    ).toEqual(blocks);
    expect(md).not.toContain("### 状态与校验提示");
  });
  it("includes disabled button text only, based on markup rather than the button label", async () => {
    document.body.innerHTML =
      '<p>Upload</p><button disabled>Confirmed</button><button class="disabled">Accepted</button><button aria-disabled="true">Review</button><button class="is-disabled">Locked</button><button class="layui-disabled">Queued</button><a class="layui-btn layui-btn-disabled">Archived</a><input type=button value="Filed" disabled><button>Discard</button><span role="button">Go</span><a class="btn">Open</a><button>Confirmed</button>';
    expect((await run()).contentBlocks).toEqual([
      "Upload",
      "Confirmed Accepted Review Locked Queued Archived Filed",
    ]);
  });
  it("normalizes unselected native and component options without losing available choices", async () => {
    document.body.innerHTML =
      '<label>， Size<select><option value="none">请选择</option><option>Small</option></select></label><div class="layui-form-item"><label class="layui-form-label">、 Grade</label><div class="layui-form-select"><input value="Please select"><dl><dd lay-value="">Please select</dd><dd lay-value="a">High</dd></dl></div></div><input aria-label=", Count" value="8">';
    const res = await run();
    expect(res.fields?.map((f) => [f.label, f.value])).toEqual([
      ["Size", ""],
      ["Grade", ""],
      ["Count", "8"],
    ]);
    expect(res.fields?.slice(0, 2).map((f) => f.selectedLabels)).toEqual([
      [],
      [],
    ]);
    const md = (await run({ format: "markdown" })).markdown!;
    expect(md).toContain("| Size | （空）<br><sub>未选：Small</sub>");
    expect(md).toContain("| Grade | （空）<br><sub>未选：High</sub>");
    expect(md).not.toMatch(/Please select|请选择/);
  });
  it.each([
    "single choice",
    "multiple choice",
  ])("keeps every word in an English group title (%s)", async (instruction) => {
    const title = `Project progress (${instruction})`;
    document.body.innerHTML = `<div class="layui-form-item"><label class="layui-form-label">Parent</label>\n${title} <div class="layui-input-block"><span class="layui-form-checkbox">Early</span> <span class="layui-form-checkbox layui-form-checked">Late</span></div></div>`;
    expect((await run()).fields?.[0]?.label).toBe(title);
  });
  it("does not replace a complete title with a shorter suffix", async () => {
    document.body.innerHTML =
      '<div class="layui-form-item"><label class="layui-form-label">Quarterly project progress (single choice)</label>\nprogress (single choice) <div class="layui-input-block"><span class="layui-form-radio">Early</span> <span class="layui-form-radio layui-form-radioed">Late</span></div></div>';
    expect((await run()).fields?.[0]?.label).toBe(
      "Quarterly project progress (single choice)",
    );
  });
});

describe("structural label coverage", () => {
  it("keeps all surrounding prose but emits the field label only where its control consumes it", async () => {
    document.body.innerHTML =
      '<p>Amount</p><div><span>Amount:</span><input value="22"><span>kg</span></div><div><span>Category</span><div><input value="Fruit"></div></div><div>Amount</div>';
    const r = await run();
    expect(r.fields?.map((f) => f.label)).toEqual(["Amount", "Category"]);
    expect(r.contentBlocks).toEqual(["Amount", "kg", "Amount"]);
  });
  it("keeps text before and after a visible nested frame in its original position", async () => {
    document.body.innerHTML = "<div>Before</div><iframe></iframe><p>After</p>";
    const child = document.querySelector("iframe")!.contentDocument!;
    child.defaultView!.HTMLElement.prototype.getBoundingClientRect =
      HTMLElement.prototype.getBoundingClientRect;
    child.body.innerHTML = "<p>Inside</p>";
    expect((await run()).contentBlocks).toEqual(["Before", "Inside", "After"]);
  });
});
