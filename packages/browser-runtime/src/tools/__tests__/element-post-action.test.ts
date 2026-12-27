import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  isAttachedMock,
  safeAttachDebuggerMock,
  sendCommandMock,
  createSnapshotMock,
  formatSnapshotMock,
  getSnapshotMock,
  getNodeByUidMock,
  getSnapshotModeMock,
  invalidateSnapshotFreshnessMock,
} = vi.hoisted(() => ({
  isAttachedMock: vi.fn(),
  safeAttachDebuggerMock: vi.fn(),
  sendCommandMock: vi.fn(),
  createSnapshotMock: vi.fn(),
  formatSnapshotMock: vi.fn(),
  getSnapshotMock: vi.fn(),
  getNodeByUidMock: vi.fn(),
  getSnapshotModeMock: vi.fn(),
  invalidateSnapshotFreshnessMock: vi.fn(),
}));

vi.mock("../../automation/debugger-manager", () => ({
  debuggerManager: {
    isAttached: isAttachedMock,
    safeAttachDebugger: safeAttachDebuggerMock,
    safeDetachDebugger: vi.fn(),
  },
}));

vi.mock("../../automation/cdp-commander", () => ({
  CdpCommander: class {
    sendCommand = sendCommandMock;
  },
}));

vi.mock("../../automation/snapshot-provider", () => ({
  createSnapshot: createSnapshotMock,
  formatSnapshot: formatSnapshotMock,
  getSnapshot: getSnapshotMock,
  getNodeByUid: getNodeByUidMock,
  getSnapshotMode: getSnapshotModeMock,
  invalidateSnapshotFreshness: invalidateSnapshotFreshnessMock,
}));

import {
  resolvePostActionContext,
  selectOptionTool,
  shouldAttachPostActionSnapshot,
} from "../element";

describe("shouldAttachPostActionSnapshot", () => {
  it("auto-attaches on compact pages when returnSnapshot is omitted", () => {
    expect(shouldAttachPostActionSnapshot(true, undefined)).toBe(true);
    expect(shouldAttachPostActionSnapshot(false, undefined)).toBe(false);
  });

  it("respects explicit true/false overrides", () => {
    expect(shouldAttachPostActionSnapshot(false, true)).toBe(true);
    expect(shouldAttachPostActionSnapshot(true, false)).toBe(false);
  });
});

describe("resolvePostActionContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("attaches filtered snapshotPreview on compact page when returnSnapshot is omitted", async () => {
    isAttachedMock.mockReturnValue(true);
    sendCommandMock.mockResolvedValue({
      result: {
        value: {
          isCompactPage: true,
          popupHint: 'Autocomplete/Listbox visible: ["Akron"]',
        },
      },
    });
    createSnapshotMock.mockResolvedValue({
      root: { id: "r1", role: "RootWebArea", children: [] },
      idToNode: new Map(),
      tabId: 10,
    });
    const manyLines = [
      'uid=r1 RootWebArea "Demo"',
      " generic",
      "  group",
      ...Array.from({ length: 100 }, (_, i) => `  uid=b${i} button "Btn ${i}"`),
    ];
    formatSnapshotMock.mockReturnValue(manyLines.join("\n"));

    const res = await resolvePostActionContext(10, undefined);

    expect(createSnapshotMock).toHaveBeenCalledTimes(1);
    expect(res.popupHint).toBe('Autocomplete/Listbox visible: ["Akron"]');
    expect(res.snapshotPreview).toBeDefined();
    expect(res.snapshotPreview).not.toContain(" generic");
    expect(res.snapshotPreview).not.toContain("  group");
    expect(res.snapshotPreview).toContain("... (truncated)");
    const previewLines = res
      .snapshotPreview!.split("\n")
      .filter((l) => l.includes("uid="));
    expect(previewLines.length).toBeLessThanOrEqual(80);
    expect(res.snapshotPreview!.length).toBeLessThanOrEqual(2820);
  });

  it("skips createSnapshot on large pages when returnSnapshot is omitted", async () => {
    isAttachedMock.mockReturnValue(true);
    sendCommandMock.mockResolvedValue({
      result: { value: { isCompactPage: false, popupHint: null } },
    });

    const res = await resolvePostActionContext(11, undefined);

    expect(createSnapshotMock).not.toHaveBeenCalled();
    expect(res.snapshotPreview).toBeUndefined();
    expect(res.popupHint).toBeUndefined();
  });

  it("forces snapshotPreview on large page when returnSnapshot=true", async () => {
    isAttachedMock.mockReturnValue(true);
    sendCommandMock.mockResolvedValue({
      result: { value: { isCompactPage: false, popupHint: null } },
    });
    createSnapshotMock.mockResolvedValue({
      root: { id: "r1", role: "RootWebArea", children: [] },
      idToNode: new Map(),
      tabId: 12,
    });
    formatSnapshotMock.mockReturnValue(
      'uid=r1 RootWebArea "Big"\n generic\n uid=b1 button "Save"',
    );

    const res = await resolvePostActionContext(12, true);

    expect(createSnapshotMock).toHaveBeenCalledTimes(1);
    expect(res.snapshotPreview).toBe(
      'uid=r1 RootWebArea "Big"\n uid=b1 button "Save"',
    );
  });

  it("suppresses snapshotPreview on compact page when returnSnapshot=false", async () => {
    isAttachedMock.mockReturnValue(true);
    sendCommandMock.mockResolvedValue({
      result: { value: { isCompactPage: true, popupHint: "Menu visible: []" } },
    });

    const res = await resolvePostActionContext(13, false);

    expect(createSnapshotMock).not.toHaveBeenCalled();
    expect(res.snapshotPreview).toBeUndefined();
    expect(res.popupHint).toBe("Menu visible: []");
  });

  it("never attaches debugger or creates snapshot when debugger is detached", async () => {
    isAttachedMock.mockReturnValue(false);

    const res = await resolvePostActionContext(14, undefined);

    expect(safeAttachDebuggerMock).not.toHaveBeenCalled();
    expect(sendCommandMock).not.toHaveBeenCalled();
    expect(createSnapshotMock).not.toHaveBeenCalled();
    expect(res).toEqual({});
  });
});

describe("selectOptionTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSnapshotMock.mockReturnValue({
      root: { id: "r1", role: "RootWebArea", children: [] },
      idToNode: new Map(),
      tabId: 20,
    });
    getNodeByUidMock.mockReturnValue({
      id: "sel-1",
      role: "combobox",
      children: [],
      backendDOMNodeId: 500,
    });
    getSnapshotModeMock.mockResolvedValue("cdp");
    safeAttachDebuggerMock.mockResolvedValue(true);
    isAttachedMock.mockReturnValue(false);
  });

  it("throws descriptive error when option is not found instead of reporting success", async () => {
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.resolveNode") {
        return { object: { objectId: "obj-sel" } };
      }
      if (method === "Runtime.callFunctionOn") {
        return {
          result: {
            value: {
              ok: false,
              error:
                'Option "Mars" not found in <select>. Available options: Earth [e], Moon [m]',
            },
          },
        };
      }
      return {};
    });

    const result = await selectOptionTool.invoke(
      {} as any,
      JSON.stringify({ tabId: 20, uid: "sel-1", label: "Mars" }),
    );
    expect(String(result)).toMatch(/Option "Mars" not found/);
  });

  it("returns selectedValue and selectedLabel on match", async () => {
    sendCommandMock.mockImplementation(async (method: string) => {
      if (method === "DOM.resolveNode") {
        return { object: { objectId: "obj-sel" } };
      }
      if (method === "Runtime.callFunctionOn") {
        return {
          result: {
            value: {
              ok: true,
              selectedValue: "e",
              selectedLabel: "Earth",
            },
          },
        };
      }
      return {};
    });

    const raw = await selectOptionTool.invoke(
      {} as any,
      JSON.stringify({ tabId: 20, uid: "sel-1", value: "e" }),
    );
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    expect(parsed.success).toBe(true);
    expect(parsed.selectedValue).toBe("e");
    expect(parsed.selectedLabel).toBe("Earth");
    expect(invalidateSnapshotFreshnessMock).toHaveBeenCalledWith(20);
  });
});
