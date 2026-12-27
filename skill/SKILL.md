---
name: aipex-browser
description: AI-powered browser automation using the AIPex Chrome Extension via MCP bridge. Use this skill when the agent needs to control a Chrome browser — navigating pages, clicking elements, filling forms, capturing screenshots, managing tabs, or downloading content — by connecting to the AIPex MCP bridge.
version: 1.0.0
metadata:
  openclaw:
    requires:
      bins:
        - npx
    emoji: "🌐"
    homepage: https://aipex.ai
    os: [macos, linux, windows]
---

# AIPex Browser Control

Use the AIPex Chrome extension to navigate, fill forms, inspect pages, export content, or test a browser workflow. The MCP bridge publishes **25 tools**. Eight of them group **26 operations** under an `action` argument.

```text
MCP client → aipex-mcp-bridge → local daemon → AIPex extension → Chrome
```

## Prerequisites

- **AIPex Chrome extension** installed (available on the Chrome Web Store or via developer build)
- **Node.js >= 18** installed on the local machine

If the bridge is already configured, verify the connection in Step 2 and reuse it.

---

## Step 1. Register the MCP server

Use the configuration for your client. The `npx` command runs the bridge and starts a shared local daemon when needed.

### Cursor (`.cursor/mcp.json`)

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

### Claude Desktop (`claude_desktop_config.json`)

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

### Claude Code (CLI)

```bash
claude mcp add aipex-browser -- npx -y aipex-mcp-bridge
```

### VS Code Copilot (`.vscode/mcp.json`)

```json
{
  "servers": {
    "aipex-browser": {
      "command": "npx",
      "args": ["-y", "aipex-mcp-bridge"]
    }
  }
}
```

### Windsurf (`mcp_config.json`)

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

### Custom port (optional)

The daemon listens on `localhost:9223` by default. To change ports, pass `--port` to the bridge.

```json
{
  "mcpServers": {
    "aipex-browser": {
      "command": "npx",
      "args": ["-y", "aipex-mcp-bridge", "--port", "9224"]
    }
  }
}
```

Use `ws://localhost:9224/extension` in Step 2 for this configuration.

## Step 2. Connect and verify

1. Start the MCP server in the client.
2. Open the AIPex extension options in Chrome and find the WebSocket connection settings.
3. Enter `ws://localhost:9223/extension` or the matching custom URL, then click **Connect**.
4. Call `get_tabs` with `{"action":"current"}`. A response with the active tab's ID, URL and title confirms the connection. The bridge can list tools even while the extension is disconnected.

## Choose a tool

| Goal | Start with | Next step |
|---|---|---|
| Find or interact with controls | `search_elements` with `tabId` and a glob query | Use the returned UID with `click`, `fill` or `hover_element_by_uid`. |
| Read articles, cards, results or tables | `extract_page_data` with `includeTabs: false` and `includeRawText: true` | Request `format: "json"` for structured data. Markdown is the default. |
| Inspect visual layout or a canvas | `screenshot` with `action: "active"` and `sendToLLM: true` | Use `computer` only when interaction needs screenshot coordinates. |
| Wait for dynamic content | `wait_for` with `selector`, `text` or `textGone` | Refresh UIDs after a page change. Stop and report a bot challenge instead of polling. |

**Page tabs can change state.** By default, `extract_page_data` traverses verified tabs **inside the page** and attempts to restore the initial selection. To read only the current view, always set `includeTabs` to `false` and omit `targetTab`. To inspect open **browser tabs**, use `get_tabs`.

## Tool inventory

Supply the required `action` and only the arguments for that action. The separate `computer` tool has its own pointer and keyboard actions.

| Grouped tool | Actions |
|---|---|
| `get_tabs` | `all`, `current`, `info` |
| `navigate` | `new`, `go`, `back`, `reload` |
| `fill` | `text`, `form`, `select` |
| `screenshot` | `active`, `tab`, `highlight` |
| `highlight` | `element`, `text` |
| `download` | `image`, `chat` |
| `intervention` | `list`, `info`, `request`, `cancel` |
| `skill` | `list`, `info`, `load`, `reference`, `asset` |

| Other tools | Names |
|---|---|
| Browser tabs | `switch_to_tab`, `close_tab`, `ungroup_tabs` |
| Controls | `search_elements`, `click`, `hover_element_by_uid`, `press_key`, `drag_and_drop`, `get_editor_value`, `upload_file_to_input` |
| Page content and state | `extract_page_data`, `get_page_metadata`, `scroll_to_element`, `wait_for`, `evaluate_script` |
| Visual interaction | `computer` |
| Skill scripts | `execute_skill_script` |

See [the tool reference](references/tools-reference.md) for parameters and examples. If this skill is installed in AIPex, read that file with `skill` and the following arguments.

```json
{"action":"reference","skillName":"aipex-browser","refPath":"references/tools-reference.md"}
```

## Example workflows

The examples below use MCP tool names and JSON arguments. Replace `42` with the returned tab ID and sample UIDs with values from the latest snapshot.

### Open a page and follow a link

```text
navigate {"action":"new","url":"https://example.com"}
search_elements {"tabId":42,"query":"link*"}
click {"tabId":42,"uid":"link-1"}
```

Use the new tab's `tabId` directly. In background mode the new tab may stay inactive. For a small widget, use `query: "*"` to see the instructions and controls together. A returned `snapshotPreview` may already contain the next UID.

### Fill a form

```text
get_tabs {"action":"current"}
search_elements {"tabId":42,"query":"{textbox,input,combobox,button}*"}
fill {"action":"form","tabId":42,"elements":[{"uid":"name-1","value":"Alex"},{"uid":"city-2","value":"London"}]}
fill {"action":"select","tabId":42,"uid":"country-3","label":"United Kingdom"}
```

Check the result before submitting. For one field, use `fill` with `action: "text"`, a `value`, and either a `uid` or a CSS `selector`.

### Read and export a page

```text
extract_page_data {"tabId":42,"includeTabs":false,"includeRawText":true}
```

The command-line tools ship with `aipex-mcp-bridge`. With the package installed globally, `aipex-cli` accepts the same arguments as MCP. The higher-level `browser-cli` can also save Markdown to a file.

```bash
aipex-cli --list
aipex-cli --help fill
aipex-cli get_tabs --action all
aipex-cli search_elements --tabId 42 --query 'button*'
browser-cli page extract --tab 42 --include-tabs false --include-raw-text true --out page.md
```

### Resolve hard-to-find controls

1. Try two different `search_elements` patterns. A broad query such as `{button,link,input,textbox,StaticText}*` includes visible instructions.
2. For a control without a UID, try a CSS selector with `click`, `fill` (`text`) or `hover_element_by_uid`. Use `evaluate_script` only to locate a missing non-semantic control.
3. Prefer `press_key` for shortcuts and `drag_and_drop` for sliders or sortable lists. For a canvas or unresolved visual control, switch to focus mode, confirm the target tab is active, and use a fresh screenshot. Only send screenshots when the visible content is appropriate to share.

```text
screenshot {"action":"active","sendToLLM":true}
computer {"action":"left_click","coordinate":[320,180]}
```

Choose the actual target center in screenshot pixels. Capture again after a layout change.

## Troubleshooting

| Symptom | What to check |
|---|---|
| Tools are listed but calls fail | Run `browser-cli status` or call `get_tabs` with `action: "current"`. Verify the extension URL ends in `/extension` and reconnect in Options. |
| Port conflict | Identify whether an AIPex daemon is already running. If needed, set the same custom port in the bridge and extension. |
| A grouped tool rejects arguments | Check the action's row in the reference and omit fields used by other actions. If the grouped tools are missing, check the bridge version and refresh the MCP client's tool list. |
| A UID no longer works | Use the newest `snapshotPreview` or search the updated page again. |
| Screenshots or coordinates are disabled | Use focus mode for visual tools. Prefer UID-based actions in background mode. |
