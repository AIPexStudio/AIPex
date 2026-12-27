// @vitest-environment jsdom
import { runInNewContext } from "node:vm";
import { afterEach, expect, it, vi } from "vitest";
import { resolvePostActionContext } from "../element";

vi.mock("../../automation/debugger-manager", () => ({
  debuggerManager: { isAttached: () => true },
}));

vi.mock("../../automation/cdp-commander", () => ({
  CdpCommander: class {
    async sendCommand(_method: string, { expression }: { expression: string }) {
      const value = runInNewContext(expression, { document, getComputedStyle });
      return { result: { value } };
    }
  },
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function menu(markup: string) {
  document.body.innerHTML = markup;
  // jsdom has no layout. Give visible nodes a box as they would have in Chrome.
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("[hidden]")) continue;
    Object.defineProperties(el, {
      offsetWidth: { value: 100 },
      offsetHeight: { value: 20 },
      getClientRects: { value: () => [new DOMRect(0, 0, 100, 20)] },
    });
  }
}

it("reports each menu separately without duplicate wrappers or hidden descendants", async () => {
  menu(`<ul role="menu">
    <li><div role="menuitem"><span>Open</span> file<span hidden>ignored</span></div>
      <ul role="menu"><li role="menuitem">Recent</li><li hidden>Secret</li></ul>
    </li>
    <li><div role="menuitem">Save</div><ul role="menu" hidden><li>As copy</li></ul></li>
    <li aria-hidden="true">Hidden</li>
    <li style="visibility:hidden">Invisible</li>
  </ul>`);
  expect((await resolvePostActionContext(2, false)).popupHint).toBe(
    'Menu visible: ["Open file","Save"] | Menu visible: ["Recent"]',
  );
});

it("omits a menu hint when all items are hidden", async () => {
  menu(
    '<ul role="menu"><li hidden>Open</li><li><span style="display:none">Hidden</span></li></ul>',
  );
  expect((await resolvePostActionContext(2, false)).popupHint).toBeUndefined();
});

it("lets a delayed hover menu expand before returning its choices", async () => {
  vi.useFakeTimers();
  try {
    menu('<ul role="menu"><li role="menuitem">File</li></ul>');
    const result = resolvePostActionContext(2, false, true);
    setTimeout(
      () =>
        menu(
          '<ul role="menu"><li role="menuitem">File</li><li role="menuitem">Open</li></ul>',
        ),
      310,
    );
    await vi.advanceTimersByTimeAsync(450);
    expect((await result).popupHint).toContain("Open");
  } finally {
    vi.useRealTimers();
  }
});
