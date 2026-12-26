// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { SnapshotManager } from "./snapshot-manager";

const send = vi.hoisted(() => vi.fn());
vi.mock("./cdp-commander", () => ({
  CdpCommander: class {
    sendCommand = send;
  },
}));
vi.mock("./debugger-manager", () => ({
  debuggerManager: {
    safeAttachDebugger: async () => true,
    safeDetachDebugger: vi.fn(),
  },
}));
vi.mock("./iframe-manager", () => ({ iframeManager: {} }));
vi.mock("./smart-locator", () => ({}));
vi.mock("./dom-element-handle", () => ({}));

describe("snapshot node identity", () => {
  it("round trips distinct UIDs across repeated AX snapshots including a link inside a checkbox", async () => {
    document.body.innerHTML =
      '<button>Plain</button><label class="el-checkbox is-checked"><input type="checkbox"><a href="#info">Details</a></label>';
    const button = document.querySelector("button")!;
    const link = document.querySelector("a")!;
    const dom = [
      document,
      button,
      button.firstChild,
      document.querySelector("label"),
      document.querySelector("input"),
      link,
      link.firstChild,
    ];
    const ax = (
      id: number,
      parent: number | null,
      role: string,
      name: string,
      children: number[] = [],
    ) => ({
      nodeId: String(id),
      parentId: parent === null ? undefined : String(parent),
      childIds: children.map(String),
      backendDOMNodeId: id + 1,
      role: { value: role },
      name: { value: name },
    });
    const nodes = [
      ax(0, null, "RootWebArea", "", [1, 3]),
      ax(1, 0, "button", "Plain", [2]),
      ax(2, 1, "StaticText", "Plain"),
      ax(3, 0, "generic", "", [4, 5]),
      ax(4, 3, "checkbox", "Details"),
      ax(5, 3, "link", "Details", [6]),
      ax(6, 5, "StaticText", "Details"),
    ];
    send.mockImplementation(async (cmd, params) => {
      if (cmd === "Accessibility.getFullAXTree") return { nodes };
      if (cmd === "DOM.resolveNode")
        return { object: { objectId: String(params.backendNodeId) } };
      if (cmd === "Runtime.callFunctionOn") {
        const func = Function(`return (${params.functionDeclaration})`)();
        const target = dom[Number(params.objectId) - 1];
        return {
          result: { value: func.call(target, params.arguments?.[0].value) },
        };
      }
      return {};
    });
    const manager = new SnapshotManager();
    const first = await manager.createSnapshot(1, false);
    const second = await manager.createSnapshot(1, false);
    expect(first.idToNode.size).toBe(second.idToNode.size);
    const entries = Array.from(second.idToNode.values());
    expect(entries.filter((n) => n.role === "checkbox")).toHaveLength(1);
    expect(entries.find((n) => n.role === "checkbox")?.checked).toBe(true);
    const plain = entries.find((n) => n.role === "button")!;
    const nested = entries.find((n) => n.role === "link")!;
    expect(plain.id).not.toEqual(plain.children[0]?.id);
    expect(nested.id).not.toEqual(nested.children[0]?.id);
    expect(
      manager.getNodeByUid(1, link.getAttribute("data-aipex-nodeid")!),
    ).toMatchObject({ role: "link", backendDOMNodeId: 6 });
    expect(first.idToNode.get(nested.id)?.backendDOMNodeId).toBe(6);
  });
});
