import { execFile } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import { toolFailure, toolTimeoutMs } from "../src/lib/tool-result";

const cwd = fileURLToPath(new URL("..", import.meta.url));
let dir: string;
let server: WebSocketServer;
let response: unknown;
let requestArgs: Record<string, unknown>;
function invoke(...args: string[]) {
  return invokeOther("page", "extract", ...args);
}
async function invokeOther(...args: string[]) {
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("No test server");
  return new Promise<{ code: number; stdout: string }>((resolve, reject) => {
    execFile(
      process.execPath,
      [
        // Suppress tsx's module.register() deprecation warning on Node 26+ without hiding other warnings.
        "--disable-warning=DEP0205",
        "--require",
        join(dir, "fixture.cjs"),
        "--import",
        "tsx",
        "src/browser-cli.ts",
        ...args,
      ],
      {
        cwd,
        timeout: 10000,
        env: {
          ...process.env,
          BROWSER_CLI_WS_URL: `ws://127.0.0.1:${addr.port}/cli`,
          BROWSER_CLI_CONNECT_TIMEOUT: "500",
        },
      },
      (err, stdout, stderr) => {
        if (err && err.code !== 1) return reject(err);
        if (stderr.trim()) return reject(new Error(stderr));
        resolve({ code: err ? 1 : 0, stdout });
      },
    );
  });
}
function reply(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}
describe("browser-cli page extract", () => {
  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), "aipex-cli-test-"));
    writeFileSync(
      join(dir, "fixture.cjs"),
      `
      require("node:os").homedir=()=>__dirname;
      global.fetch=async()=>({ok:false});
      global.Date=class extends Date{constructor(...args){super(...(args.length?args:[2026,0,1]))}};
    `,
    );
    server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
    server.on("connection", (ws) =>
      ws.on("message", (raw) => {
        requestArgs = JSON.parse(raw.toString()).params.arguments;
        ws.send(JSON.stringify({ jsonrpc: "2.0", id: 1, result: response }));
      }),
    );
    await new Promise<void>((resolve) => server.once("listening", resolve));
  });
  afterEach(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  it("continues a paged element search with numeric offset", async () => {
    response = reply({ success: true, data: "next page" });
    const result = await invokeOther(
      "page",
      "search",
      "button*",
      "--tab",
      "42",
      "--offset",
      "350",
    );
    expect(result.code).toBe(0);
    expect(requestArgs).toEqual({ tabId: 42, query: "button*", offset: 350 });
  });
  it("defaults to Markdown with only a tab ID and no injected navigation flags", async () => {
    const file = join(dir, "view.md");
    response = reply({
      success: true,
      format: "markdown",
      mode: "multi-tab",
      restored: true,
      markdown: "# Raw export",
      tabs: [{}, {}],
    });
    expect((await invoke("--tab", "42", "--out", file)).code).toBe(0);
    expect(requestArgs).toEqual({ tabId: 42 });
    expect(readFileSync(file, "utf8")).toBe("# Raw export");
    expect((await invoke("--target-tab", "Details", "--out", file)).code).toBe(
      0,
    );
    expect(requestArgs).toEqual({ targetTab: "Details" });
  });
  it("keeps other tools on their JSON path and requires explicit JSON for extraction", async () => {
    const other = reply({ items: [1, 2] });
    expect(toolFailure("get_all_tabs", other, {})).toBeUndefined();
    expect(toolFailure("search_elements", other, {})).toBeUndefined();
    const json = reply({
      success: true,
      mode: "single",
      format: "json",
      fields: [],
      tables: [],
    });
    expect(toolFailure("extract_page_data", json, {})).toMatch(/Markdown/);
    expect(
      toolFailure("extract_page_data", json, { format: "json" }),
    ).toBeUndefined();
    expect(
      toolFailure("read_page", json, { mode: "content", format: "json" }),
    ).toBeUndefined();
    expect(toolFailure("read_page", other, { mode: "content" })).toMatch(
      /failed/,
    );
    expect(
      toolFailure("read_page", other, { mode: "metadata" }),
    ).toBeUndefined();
    expect(
      toolFailure(
        "read_page",
        reply({
          success: true,
          mode: "multi-tab",
          format: "markdown",
          markdown: "# Unexpected",
        }),
        { mode: "content" },
      ),
    ).toMatch(/single view/);
    response = other;
    const result = await invokeOther("tab", "list");
    expect(JSON.parse(result.stdout).data).toEqual({ items: [1, 2] });
    expect(requestArgs).toEqual({});
  });
  it.each([
    { isError: true, content: [{ type: "text", text: "Timeout" }] },
    reply({ success: false, error: "Invalid selector" }),
    {
      content: [
        { type: "text", text: "{}" },
        { type: "text", text: "extra" },
      ],
    },
    reply({
      success: true,
      format: "json",
      mode: "single",
      fields: [],
      tables: [],
    }),
    reply({
      success: true,
      format: "markdown",
      mode: "multi-tab",
      markdown: "# Partial",
      restored: false,
    }),
  ])("preserves a prior snapshot on tool and format errors %#", async (data) => {
    response = data;
    const file = join(dir, "prior.md");
    writeFileSync(file, "original");
    const result = await invoke("--format", "md", "--out", file);
    expect(result.code).toBe(1);
    expect(JSON.parse(result.stdout).ok).toBe(false);
    expect(readFileSync(file, "utf8")).toBe("original");
  });
  it("preserves existing JSON on incomplete multi-view results", async () => {
    const file = join(dir, "prior.json");
    writeFileSync(file, "original");
    response = reply({
      success: true,
      format: "json",
      mode: "multi-tab",
      tabs: [{}, {}],
      sections: [{ fields: [], tables: [] }],
    });
    expect((await invoke("--format", "json", "--out", file)).code).toBe(1);
    expect(readFileSync(file, "utf8")).toBe("original");
    response = reply({
      success: true,
      format: "json",
      mode: "single",
      fields: [],
      tables: [],
    });
    expect((await invoke("--format", "json", "--out", file)).code).toBe(0);
    expect(JSON.parse(readFileSync(file, "utf8"))).toMatchObject({
      mode: "single",
      success: true,
    });
  });
  it("checks nested snapshots before replacing a prior export", async () => {
    const file = join(dir, "tree.json");
    writeFileSync(file, "prior");
    const leaf = { fields: [], tables: [] };
    const replyTree = (items: unknown[]) =>
      reply({
        success: true,
        format: "json",
        mode: "multi-tab",
        restored: true,
        tabs: [{}, {}],
        sections: [
          leaf,
          { ...leaf, subSections: [leaf, { ...leaf, subSections: items }] },
        ],
      });
    response = replyTree([leaf, { ...leaf, error: "Incomplete" }]);
    expect((await invoke("--format", "json", "--out", file)).code).toBe(1);
    expect(readFileSync(file, "utf8")).toBe("prior");
    response = replyTree([leaf, { ...leaf, contentBlocks: ["Intro"] }]);
    expect((await invoke("--format", "json", "--out", file)).code).toBe(0);
    expect(readFileSync(file, "utf8")).toContain("Intro");
  });
  it("forwards a single background destination without opting into prompt dismissal", async () => {
    response = reply({
      success: true,
      format: "json",
      mode: "single",
      fields: [],
      tables: [],
    });
    const result = await invoke(
      "--tab",
      "42",
      "--format",
      "json",
      "--target-tab",
      "Details",
      "--tab-selector",
      "nav li",
    );
    expect(result.code).toBe(0);
    expect(requestArgs).toEqual({
      tabId: 42,
      format: "json",
      targetTab: "Details",
      tabSelector: "nav li",
    });
  });
  it("replaces the requested file only with valid content", async () => {
    const file = join(dir, "prior.md");
    writeFileSync(file, "old");
    response = reply({
      success: true,
      format: "markdown",
      mode: "single",
      markdown: "# New",
    });
    expect((await invoke("--format", "md", "--out", file)).code).toBe(0);
    expect(readFileSync(file, "utf8")).toBe("# New");
  });
  it.each([
    "EBUSY",
    "EPERM",
  ])("keeps a locked destination and explains %s", async (code) => {
    response = reply({
      success: true,
      format: "markdown",
      mode: "single",
      markdown: "# Replacement",
    });
    const file = join(dir, "prior.md");
    writeFileSync(file, "original");
    const init = join(dir, "fixture.cjs");
    writeFileSync(
      init,
      readFileSync(init, "utf8") +
        `\nconst fs=require("node:fs");const rename=fs.renameSync;
      fs.renameSync=(from,to)=>{if(String(to).endsWith("prior.md"))throw Object.assign(new Error("locked"),{code:"${code}"});return rename(from,to)};
      require("node:module").syncBuiltinESMExports();`,
    );
    const res = await invoke("--format", "md", "--out", file);
    expect(res.code).toEqual(1);
    expect(res.stdout).toContain(code);
    expect(res.stdout).toContain("another --out path");
    expect(readFileSync(file, "utf8")).toBe("original");
    expect(readdirSync(dir).filter((name) => name.endsWith(".tmp"))).toEqual(
      [],
    );
  });
  it("creates distinct files for two automatic saves at the same time", async () => {
    const save = async (markdown: string) => {
      response = reply({
        success: true,
        format: "markdown",
        mode: "single",
        markdown,
      });
      const result = await invoke("--format", "md", "--save", "true");
      expect(result.code).toBe(0);
      return JSON.parse(result.stdout).data.savedTo;
    };
    const a = await save("# Item\nfirst");
    const b = await save("# Item\nsecond");
    expect(a).not.toEqual(b);
    expect(readFileSync(a, "utf8")).toBe("# Item\nfirst");
    expect(readFileSync(b, "utf8")).toBe("# Item\nsecond");
  });
});
it("keeps the existing timeout for other tools", () => {
  expect(toolTimeoutMs("extract_page_data")).toBe(180000);
  expect(toolTimeoutMs("get_page_metadata")).toBe(60000);
});
