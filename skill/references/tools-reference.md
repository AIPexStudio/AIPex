# AIPex Browser Tools Reference

The MCP bridge exposes **25 tools**. Eight grouped tools cover **26 actions**. Each grouped call needs an `action` string and the fields for that action only. The standalone `computer` tool has a separate set of mouse and keyboard actions.

Examples show the MCP tool name followed by its JSON arguments. Each line is an independent example. Replace tab ID `42`, UIDs, selectors, paths and example data with values from your session. Check which browser tab is active before using a tool that only works on the active page.

## Tabs and navigation

### `get_tabs`

Use `all` for a list of tabs across windows, `current` for the active tab or `info` with a numeric `tabId` to inspect one tab. Reuse the returned `id` as `tabId`.

```text
get_tabs {"action":"all"}
get_tabs {"action":"current"}
get_tabs {"action":"info","tabId":42}
```

### `navigate`

| Action | Required fields | Effect |
|---|---|---|
| `new` | `url` | Open a browser tab and return its `tabId`. It can stay inactive in background mode. |
| `go` | `tabId`, `url` | Load a URL in an existing tab. |
| `back` | `tabId` | Go back one history entry. |
| `reload` | `tabId` | Refresh the tab. Set `bypassCache` to `true` for a hard reload. |

```text
navigate {"action":"new","url":"https://example.com"}
navigate {"action":"go","tabId":42,"url":"https://example.org"}
navigate {"action":"back","tabId":42}
navigate {"action":"reload","tabId":42,"bypassCache":true}
```

### `switch_to_tab`

Supply a numeric `tabId` or a `urlPattern` string. The latter selects the first current-window URL containing that string.

```text
switch_to_tab {"tabId":42}
switch_to_tab {"urlPattern":"example.com"}
```

### `close_tab`

Pass the intended `tabId` explicitly. Omitting it closes the current tab.

```text
close_tab {"tabId":42}
```

### `ungroup_tabs`

Remove **all** tab groups in the current window. Takes no arguments.

```text
ungroup_tabs {}
```

## Find and interact with controls

### `search_elements`

Use this first to locate controls. Supply `tabId` and a `query` glob to search the page snapshot for text and element UIDs. Optional `contextLevels` controls surrounding context and defaults to 1.

| Query | Use |
|---|---|
| `*` | Scan a compact widget, including its instructions. |
| `{button,link,input,textbox,StaticText}*` | Read visible text alongside common controls. |
| `{input,textbox,textarea,select,combobox}*` | Find fields and dropdowns. |
| `*search*` | Find controls or labels containing “search”. |
| `*{submit,save,confirm}*` | Find common action labels. |

Globs are case-insensitive by default. Use `*` for any sequence, `?` for one character, `[abc]` for a character set and `{a,b,c}` for alternatives. Send one pattern per call.

```text
search_elements {"tabId":42,"query":"button*","contextLevels":1}
```

Copy the value following `uid=` from the latest result. For `click`, `hover_element_by_uid`, `press_key`, `drag_and_drop` and the `text` and `select` actions of `fill`, set `returnSnapshot` to `true` to request fresh UIDs or `false` to skip them. Leaving it out enables automatic previews on compact pages. Reuse `snapshotPreview` when available.

### `click`

Specify `tabId` and a `uid` or CSS `selector`. Set `dblClick` to `true` to double-click.

```text
click {"tabId":42,"uid":"button-1","returnSnapshot":true}
click {"tabId":42,"selector":"#open-details","dblClick":true}
```

### `fill`

Every action requires `tabId`. Check the page after filling, especially if the form changes dynamically.

| Action | Additional required fields | Optional fields |
|---|---|---|
| `text` | String `value` and exactly one of `uid` or `selector` | `typeMode` can be `fast` (default) or `keystrokes` for strict autocomplete. Also accepts `returnSnapshot`. |
| `form` | `elements` array of objects, each with string `uid` and `value` | None. Check the per-field results. |
| `select` | `uid` of a native select and exactly one of visible `label` or exact option `value` | `returnSnapshot` |

```text
fill {"action":"text","tabId":42,"selector":"#city","value":"London","typeMode":"keystrokes"}
fill {"action":"form","tabId":42,"elements":[{"uid":"name-1","value":"Alex"},{"uid":"email-2","value":"alex@example.org"}]}
fill {"action":"select","tabId":42,"uid":"country-3","label":"United Kingdom"}
```

### `hover_element_by_uid`

Supply `tabId` and a `uid` or CSS `selector` to reveal a menu or tooltip.

```text
hover_element_by_uid {"tabId":42,"uid":"menu-1","returnSnapshot":true}
```

### `press_key`

Pass `tabId` and a `key` string. Optionally focus a `uid` or CSS `selector` first. Separate keys with spaces for sequences and use `+` for shortcuts. Common keys include `Enter`, `Tab`, `shift+Tab`, `Escape`, `Backspace`, `Delete`, `Space`, `cmd+a` on macOS and `ctrl+a` on Windows or Linux.

```text
press_key {"tabId":42,"uid":"search-1","key":"ArrowDown Enter"}
```

### `drag_and_drop`

Supply `tabId` and either `sourceUid` or `sourceSelector`. Specify a destination with `targetUid` or `targetSelector`, or provide relative pixel offsets `deltaX` and `deltaY` for sliders.

```text
drag_and_drop {"tabId":42,"sourceUid":"item-3","targetUid":"item-1"}
drag_and_drop {"tabId":42,"sourceSelector":".handle","deltaX":40,"deltaY":0}
```

### `get_editor_value`

Read the full value of a textarea or supported editor (Monaco, CodeMirror or ACE) before overwriting it. Both `tabId` and `uid` are required.

```text
get_editor_value {"tabId":42,"uid":"editor-1"}
```

### `upload_file_to_input`

Use `tabId` and the absolute local `file_path`. Specify the file input's `uid` when available. For hidden inputs without a UID, use zero-based `input_index` (default 0). A stale UID fails without falling back to the first input. Verify the selected file before submitting.

```text
upload_file_to_input {"tabId":42,"file_path":"/Users/alex/sample.txt","input_index":0}
```

## Read pages and wait for changes

### `extract_page_data`

Read an article, listing, form or table. For a read-only pass, set `includeTabs` to `false`, omit `targetTab` and enable `includeRawText`. Use `search_elements` when you need UIDs for interaction.

```text
extract_page_data {"tabId":42,"includeTabs":false,"includeRawText":true}
extract_page_data {"tabId":42,"includeTabs":false,"format":"json","rootSelector":"main"}
```

All fields are optional. **By default the extractor clicks verified in-page tabs**, which can load new documents. It attempts to restore the initial selection after traversal. Inspect detected tab names with `includeTabs: false` and `format: "json"` before navigating.

| Field | Behavior |
|---|---|
| `tabId` | Numeric browser tab ID. Defaults to the active tab. |
| `includeTabs` | Traverse in-page tabs and nested sections. Defaults to true unless `targetTab` is set. |
| `targetTab` | Select one in-page tab by exact name and leave it selected. Conflicts with explicit `includeTabs: true`. |
| `tabSelector` | CSS selector to identify the intended group of in-page tabs. |
| `rootSelector` | CSS selector limiting the extraction scope. Defaults to the document body. |
| `waitMs` | Wait 100–3000 ms after switching a section. Defaults to 400 ms. |
| `includeRawText` | Add up to 8,000 characters of cleaned visible text per view. Defaults to false. |
| `format` | `markdown` (default) or `json` for structured data. |
| `dismissUnsavedPrompt` | Set to `false` to stop at every prompt. Use `true` only to retry the same blocked `targetTab` after explicit approval to discard edits. |

### `get_page_metadata`

Read the active page's title, URL, description and available metadata. Takes no arguments.

```text
get_page_metadata {}
```

### `wait_for`

Wait for visible `text`, disappearance of `textGone` or a CSS `selector` match. Combined conditions must all hold. Optional `tabId` defaults to the active tab. Set `timeoutMs` to 100–15,000 ms (default 5,000). For a fixed delay, pass only `timeMs` (maximum 10,000). Stop and report a CAPTCHA or anti-bot block without repeated waits.

```text
wait_for {"tabId":42,"selector":"main table","textGone":"Loading","timeoutMs":8000}
```

### `scroll_to_element`

Center a CSS `selector` in the active tab's viewport.

```text
scroll_to_element {"selector":"#details"}
```

### `evaluate_script`

Supply a JavaScript `expression` and optional `tabId` (defaults to the active tab). Reserve this fallback for locating a non-semantic control that snapshot searches missed. Use the extractor for page content.

```text
evaluate_script {"tabId":42,"expression":"document.querySelector('.slider-handle')?.getBoundingClientRect().toJSON()"}
```

## Highlight and capture

### `highlight`

Mark content on the active page. Both actions require a CSS `selector` and accept an optional boolean `persist`.

| Action | Fields |
|---|---|
| `element` | Optional `color`, `duration` in milliseconds (0 for permanent), and `intensity` (`subtle`, `normal` or `strong`). |
| `text` | Required `searchText`. Optional booleans `caseSensitive` and `wholeWords`, and strings `highlightColor`, `backgroundColor` and `fontWeight`. |

```text
highlight {"action":"element","selector":"#details","intensity":"strong","duration":3000}
highlight {"action":"text","selector":"main","searchText":"Total","wholeWords":true}
```

### `screenshot`

Screenshots require focus mode. Check the visible content before sending an image to the model. A screenshot can include private information.

| Action | Target and options | Default `sendToLLM` |
|---|---|---|
| `active` | Visible area of the active page. | `false` |
| `tab` | Specific browser tab. Requires `tabId`. | `false` |
| `highlight` | Active page with optional CSS `selector`. Set `cropToElement` to true to crop around it, with optional `padding` in pixels (default 50). | `true` |

```text
screenshot {"action":"active","sendToLLM":true}
screenshot {"action":"tab","tabId":42,"sendToLLM":false}
screenshot {"action":"highlight","selector":"#chart","cropToElement":true,"padding":12}
```

### `computer`

Use focus mode for pixel-level interactions such as canvas controls. Try two different search patterns and a selector fallback for ordinary controls. Prefer `press_key` for keyboard sequences and `drag_and_drop` for sliders.

Before a coordinate action, activate the intended tab and call `screenshot` with `{"action":"active","sendToLLM":true}`. Use the fresh screenshot's pixel coordinates measured from the top left. An optional `tabId` defaults to the active tab.

| Action | Arguments |
|---|---|
| `left_click`, `right_click`, `double_click`, `triple_click`, `hover` | `coordinate` as a numeric pair `[x,y]`. |
| `left_click_drag` | `start_coordinate` for the start and `coordinate` for the end. |
| `scroll` | `coordinate`, `scroll_direction` (`up`, `down`, `left`, `right`) and optional `scroll_amount` in pixels. |
| `scroll_to` | `uid` of the element to bring into view. |
| `type` | `text` to type at the current focus. |
| `key` | `text` containing a key, shortcut or space-separated sequence. |

```text
computer {"action":"left_click","coordinate":[320,180]}
computer {"action":"left_click_drag","start_coordinate":[140,180],"coordinate":[230,190]}
```

## Save images

### `download`

Use `image` to save a base64 data URL in `imageData`. Optional `filename` omits the extension and `folderPath` specifies a subfolder. Replace the abbreviated image data in the examples with the full data URL.

Use `chat` with a `messages` array. Each message has a string `id` and may contain `parts`. Each part requires a string `type`. Image parts use `type: "image"`, `imageData` and optional `imageTitle`. Optional settings include `folderPrefix`, `filenamingStrategy` (`descriptive`, `sequential` or `timestamp`) and boolean `displayResults`.

```text
download {"action":"image","imageData":"data:image/png;base64,...","filename":"chart"}
download {"action":"chat","messages":[{"id":"m1","parts":[{"type":"image","imageData":"data:image/png;base64,...","imageTitle":"Chart"}]}],"filenamingStrategy":"sequential"}
```

For a Markdown file, use `browser-cli page extract` with `--out` as shown below.

## Ask for user input

### `intervention`

Use this when a user needs to choose an option or point out a control. Check available types and their input schemas before requesting help.

| Action | Fields |
|---|---|
| `list` | Optional boolean `enabledOnly` filters the list. |
| `info` | Required `type` from the list, such as `monitor-operation`, `voice-input` or `user-selection`. |
| `request` | Required `type`. Provide a clear `reason` and any type-specific `params` object. Optional `timeout` is in seconds (default 300). |
| `cancel` | Optional intervention `id` string. Omitting it cancels the active request. |

```text
intervention {"action":"list","enabledOnly":true}
intervention {"action":"info","type":"monitor-operation"}
intervention {"action":"request","type":"monitor-operation","reason":"Please click the chart you want to export."}
intervention {"action":"cancel"}
```

## Installed skills

### `skill`

List installed skills or read an installed skill's files. For `load`, use `name`. The other file and detail actions take `skillName`.

| Action | Fields |
|---|---|
| `list` | Optional boolean `enabledOnly`. |
| `info` | `skillName` for metadata. |
| `load` | `name` for the main SKILL.md instructions. |
| `reference` | `skillName` and `refPath` starting with `references/`. |
| `asset` | `skillName` and `assetPath` starting with `assets/`. |

```text
skill {"action":"list","enabledOnly":true}
skill {"action":"info","skillName":"aipex-browser"}
skill {"action":"load","name":"aipex-browser"}
skill {"action":"reference","skillName":"aipex-browser","refPath":"references/tools-reference.md"}
skill {"action":"asset","skillName":"example-skill","assetPath":"assets/template.txt"}
```

### `execute_skill_script`

Read the installed skill's instructions first. Supply `skillName` and an existing `scriptPath` starting with `scripts/`. Use optional `args` in the format expected by the script.

```text
execute_skill_script {"skillName":"example-skill","scriptPath":"scripts/render.js","args":{"format":"text"}}
```

## CLI examples

With `aipex-mcp-bridge` installed globally, `aipex-cli` accepts MCP names and arguments directly. Use `--json` for arrays or nested values. The following examples use shell quoting for Bash or Zsh.

```bash
aipex-cli --list
aipex-cli --help navigate
aipex-cli get_tabs --action current
aipex-cli navigate --action new --url https://example.com
aipex-cli search_elements --tabId 42 --query '{input,textbox}*'
aipex-cli fill --action text --tabId 42 --uid name-1 --value Alex
aipex-cli --json '{"name":"fill","arguments":{"action":"form","tabId":42,"elements":[{"uid":"city-2","value":"London"}]}}'
```

The same package supplies `browser-cli` with task-specific commands. These examples use the default daemon port. Choose a new output path when saving results.

```bash
browser-cli status
browser-cli tab list
browser-cli page search 'button*' --tab 42
browser-cli interact click button-1 --tab 42
browser-cli page extract --tab 42 --include-tabs false --include-raw-text true --out current.md
browser-cli page extract --tab 42 --include-tabs false --format json --out current.json
```
