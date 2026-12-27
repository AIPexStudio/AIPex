# aipex-mcp-bridge

Local bridge, daemon, and CLI tools for connecting AI agents to the AIPex browser extension.

## How It Works

```
Cursor / Claude Code / VS Code ──stdio──▶ aipex-mcp-bridge ──WS /bridge──┐
browser-cli / aipex-cli        ──WS /cli─────────────────────────────────┤
                                                                         ├── aipex-mcp-daemon (:9223) ──WS /extension──▶ AIPex Extension ──▶ Browser
                                                                         │
Other bridge clients            ──WS /bridge─────────────────────────────┘
```

The daemon is auto-spawned by the bridge or CLI when needed, shared by multiple clients, and exits after idle time. The AIPex extension connects to `ws://localhost:9223/extension`.

## Install

```bash
npm install -g aipex-mcp-bridge
```

Requirements:

- Node.js >= 18
- AIPex Chrome or Edge extension installed

## Use with MCP Agents

**Cursor**, **Claude Desktop**, **Windsurf**, and other stdio MCP clients:

```json
{
  "mcpServers": {
    "aipex-browser": {
      "command": "npx",
      "args": ["-y", "aipex-mcp-bridge"]
    }
  }
}
```

**Claude Code**:

```bash
claude mcp add aipex-browser -- npx -y aipex-mcp-bridge
```

Then open the AIPex extension options and set the WebSocket URL to:

```text
ws://localhost:9223/extension
```

## Browser CLI

`browser-cli` is now included in this package. It provides friendly command groups over the same local daemon used by MCP.

```bash
browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
browser-cli page screenshot
```

Command groups:

- `tab` — list, open, close, switch, and inspect tabs
- `page` — search DOM snapshots, capture screenshots, inspect metadata, highlight elements
- `interact` — click, fill, hover, upload files, and use coordinate-based computer actions
- `download` — save images and chat images
- `intervention` — request or cancel human intervention during automation
- `skill` — list, inspect, load, and run AIPex skills

### Extract a page snapshot

`extract_page_data` and `browser-cli page extract` default to Markdown. Passing only a tab ID traverses verified in-page tabs and restores the starting selection. If no group is detected, the result is a single view. The extractor uses the extension scripting API without attaching the debugger, moving the pointer or activating the browser tab. These defaults apply only to this tool.

**Traversal can load new documents.** For a session that may expire or a form with unsaved edits, read only the current view with `includeTabs: false` or `--include-tabs false`. Use `format: "json"` or `--format json` for structured data. To inspect the tab names without clicking, combine both options.

```bash
browser-cli page extract --tab 123
browser-cli page extract --tab 123 --out sections.md
browser-cli page extract --tab 123 --include-tabs false --format json --out current.json
browser-cli page extract --tab 123 --include-tabs false --root-selector "main form" --save true
browser-cli page extract --tab 123 --tab-selector "nav > ul > li" --out sections.md
```

The extractor recognizes standard tab lists, horizontal bars, regular wrapped rows and vertical navigation with a unique active item. It keeps the top-level group fixed while following child groups in the active content area. If several groups are possible, specify `tabSelector` or read the current view only.

Visible text blocks follow document order on every view. Repeated messages, instructions, headings and disabled button labels stay in place. Page chrome, ordinary action buttons and content already represented by controls or tables are excluded. `includeRawText` optionally adds up to 8,000 characters of visible text per view. A missing root selector match fails the extraction. Password inputs are masked and hidden inputs are skipped. Other visible data can be sensitive. Review exports before sharing.

Nested JSON results use `sections[].subSections[]`. Parent entries contain metadata and children. Each leaf contains its own fields, tables and optional `contentBlocks`. Markdown follows the same hierarchy. The extractor attempts to restore the original selection at each level, even when a read fails. It continues after a failed read only if it can verify the current view. A blocked or partial traversal reports the error and leaves existing output files intact.

Visible same-origin iframes contribute fields, tables and content to the surrounding section. The extractor skips inaccessible frames and never opens detail dialogs. Native radio buttons and checkboxes are grouped by form and name or local container. Merged header labels are separated with ` / ` in logical column order.

To visit one section, pass `targetTab` with its exact detected name. This selects one in-page tab and leaves it selected. Traversal defaults to false in this case. Explicit `includeTabs: true` conflicts with `targetTab`. Timing and readiness checks run from the extension worker without activating the tab.

```bash
browser-cli page extract --tab 123 --tab-selector "nav > ul > li" --target-tab "Details"
```

Traversal protects the starting document and single-page views. It may continue past an unambiguous discard confirmation on a new document loaded by the current traversal if no edits were observed. Pass `--dismiss-unsaved false` to stop at every prompt. Save and cancel actions are never selected as discard actions.

When a prompt blocks navigation, leave it open until the user decides. Only with explicit approval to discard the edits, retry the blocked target with `dismissUnsavedPrompt: true` (CLI `--dismiss-unsaved true`). This requires the same document, tab selector, source, target and confirmation button within five minutes.

If activation or restoration cannot be verified, traversal stops and the CLI preserves the previous output file. When a destination is locked, close the file or specify a new output path. Automatic filenames in Downloads gain a numeric suffix on collision.

## Raw CLI

Set `AIPEX_TOOL_PROFILE` on each MCP bridge or raw CLI process to choose the tools advertised by `tools/list` and `aipex-cli --list`. Restart that client after changing profiles. Clients using the same daemon can choose different profiles. Existing command names stay callable in every profile, so use these settings for discovery only.

| Profile | Advertised tools |
| --- | --- |
| `25` (default) | Full catalog for existing clients and older extensions. |
| `18` | Omits `computer`, `highlight`, `download`, `ungroup_tabs`, `skill`, `execute_skill_script` and `intervention`. |
| `15` | Also folds tab switching into `navigate` and replaces the three page readers with `read_page`. Requires an extension with `read_page` support. |

Use `read_page` to read a single view without clicking page tabs. Use the full profile for advanced traversal with `extract_page_data`. To continue a long search, repeat the query with the returned `nextOffset` as `--offset`. Use `aipex-cli --help <tool>` to inspect the parameters.

```bash
AIPEX_TOOL_PROFILE=15 aipex-mcp-bridge
AIPEX_TOOL_PROFILE=15 aipex-cli --list
aipex-cli read_page --mode content --tabId 123 --rootSelector main
aipex-cli read_page --mode metadata --tabId 123
aipex-cli read_page --mode editor --tabId 123 --uid field-42
aipex-cli navigate --action switch --tabId 123
```

The default catalog groups eight tools under a required `action` parameter.

```bash
aipex-cli --list
aipex-cli --help fill
aipex-cli get_tabs --action all
aipex-cli navigate --action new --url https://example.com
aipex-cli search_elements --tabId 123 --query "button*"
aipex-cli fill --action text --tabId 123 --uid field-42 --value "Hello"
aipex-cli --json '{"name":"screenshot","arguments":{"action":"active"}}'
```

| Tool | Actions |
| --- | --- |
| `get_tabs` | `all`, `current`, `info` |
| `navigate` | `new`, `go`, `back`, `reload` |
| `fill` | `text`, `form`, `select` |
| `screenshot` | `active`, `tab`, `highlight` |
| `highlight` | `element`, `text` |
| `download` | `image`, `chat` |
| `intervention` | `list`, `info`, `request`, `cancel` |
| `skill` | `list`, `info`, `load`, `reference`, `asset` |

Existing `browser-cli` commands and direct calls such as `aipex-cli get_all_tabs` still work. The bridge and daemon translate grouped calls into the original extension protocol for compatibility with AIPex 2.2.43.

## Why It Is Fast

AIPex avoids the slow path common in browser agents:

- It controls your local browser directly through the extension instead of streaming a remote browser.
- It prefers structured DOM snapshots and stable element UIDs before falling back to screenshots.
- It preserves existing sessions, cookies, tabs, and extensions, so agents start from your real working context.
- It shares one daemon across MCP and CLI clients, avoiding repeated startup cost.

## Options

```bash
aipex-mcp-bridge [--port <port>] [--host <host>]
browser-cli [--port <port>] [--host <host>] <group> <command>
aipex-mcp-daemon [--port <port>] [--host <host>]
```

| Option | Default | Description |
| --- | --- | --- |
| `--port <port>` | `9223` | Local daemon port |
| `--host <host>` | `127.0.0.1` | Bind/connect host |
| `--help`, `-h` | | Show help |
| `--version`, `-v` | | Show version |

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `AIPEX_TOOL_PROFILE` | `25` | Advertised catalog size, one of `15`, `18` or `25`. Unknown values use the full catalog. |
| `AIPEX_WS_URL` | `ws://localhost:9223/cli` | WebSocket URL for raw `aipex-cli` |
| `AIPEX_CONNECT_TIMEOUT` | `60000` | Max wait time for raw `aipex-cli` |
| `BROWSER_CLI_WS_URL` | `ws://127.0.0.1:9223/cli` | WebSocket URL for `browser-cli` |
| `BROWSER_CLI_CONNECT_TIMEOUT` | `60000` | Max wait time for `browser-cli` |

## License

MIT
