/**
 * Static MCP tool schemas for the bridge.
 *
 * These mirror the definitions in packages/browser-runtime/src/tools
 * but are expressed as plain JSON Schema so the bridge has zero dependency
 * on the extension runtime (no Zod, no Chrome APIs).
 *
 * When tools are added/removed in the extension, update this file accordingly.
 */

import groups from "../../packages/browser-runtime/src/tools/tool-groups.json";

export interface ToolSchema {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

const legacyToolSchemas: ToolSchema[] = [
  // ===== Browser Tools =====
  {
    name: "get_all_tabs",
    description:
      "Get all open tabs across all windows with their IDs, titles, and URLs",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "get_current_tab",
    description: "Get information about the currently active tab",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "switch_to_tab",
    description: "Switch to a specific tab by ID or URL pattern",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to switch to",
        },
        urlPattern: {
          type: "string",
          description: "URL pattern to match (e.g., 'github.com')",
        },
      },
      required: [],
    },
  },
  {
    name: "create_new_tab",
    description: "Create a new tab with the specified URL",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "The URL to open in the new tab" },
      },
      required: ["url"],
    },
  },
  {
    name: "navigate_tab",
    description: "Navigate an existing tab to a specified URL",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab to navigate" },
        url: { type: "string", description: "The target URL to navigate to" },
      },
      required: ["tabId", "url"],
    },
  },
  {
    name: "go_back",
    description: "Navigate back one entry in the specified tab's history",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab" },
      },
      required: ["tabId"],
    },
  },
  {
    name: "reload_tab",
    description: "Reload the specified tab",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab to reload" },
        bypassCache: {
          type: "boolean",
          description: "If true, bypass cache when reloading",
        },
      },
      required: ["tabId"],
    },
  },
  {
    name: "get_tab_info",
    description: "Get detailed information about a specific tab",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab" },
      },
      required: ["tabId"],
    },
  },
  {
    name: "close_tab",
    description: "Close a specific tab or the current tab",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to close. Defaults to current tab.",
        },
      },
      required: [],
    },
  },
  {
    name: "ungroup_tabs",
    description: "Remove all tab groups in the current window",
    inputSchema: { type: "object", properties: {}, required: [] },
  },

  // ===== UI Tools =====
  {
    name: "search_elements",
    description:
      'Start interactive tasks here. Search a DOM snapshot using case-insensitive glob patterns and get visible text plus UIDs for click or fill. Use "*" on small widgets, "{button,link,input,textbox,textarea,select,StaticText}*" for a broad scan or "*submit*" for matching text. Reuse fresh UIDs in snapshotPreview. For long results narrow the query or pass nextOffset as offset.',
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to search the elements in",
        },
        query: {
          type: "string",
          description: "Search query string with grep/glob pattern support",
        },
        contextLevels: {
          type: "number",
          description: "Number of context lines to include",
        },
        offset: {
          type: "integer",
          minimum: 0,
          description: "Continue from nextOffset with the same query.",
        },
      },
      required: ["tabId", "query"],
    },
  },
  {
    name: "click",
    description:
      "Click an element using its unique UID from a snapshot, or fall back to a CSS selector (supports open shadow roots and same-origin iframes).",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab to click on" },
        uid: {
          type: "string",
          description:
            "The unique identifier of an element from the page snapshot",
        },
        selector: {
          type: "string",
          description:
            "Optional CSS selector fallback when the element has no snapshot UID (e.g. non-semantic icon buttons like '#send-reply')",
        },
        dblClick: {
          type: "boolean",
          description: "Set to true for double clicks",
        },
        returnSnapshot: {
          type: "boolean",
          description:
            "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) so you can act directly without an extra search_elements call.",
        },
      },
      required: ["tabId"],
    },
  },
  {
    name: "fill_element_by_uid",
    description:
      "Fill an input, textarea, or select element using its UID from a snapshot (or CSS selector fallback). Replaces existing value immediately, normalizes date/time formats, guards readonly inputs, and dispatches keydown/input/keyup/change.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to fill the element in",
        },
        uid: {
          type: "string",
          description: "The unique identifier of the element to fill",
        },
        selector: {
          type: "string",
          description:
            "Optional CSS selector fallback when no snapshot UID exists",
        },
        value: {
          type: "string",
          description: "The value to fill into the element",
        },
        typeMode: {
          type: "string",
          enum: ["fast", "keystrokes"],
          description:
            "Use 'fast' (default) for instant native setter fill with keydown/keyup events, or 'keystrokes' for CDP insertText typing (useful for strict autocomplete inputs).",
        },
        returnSnapshot: {
          type: "boolean",
          description:
            "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) so you can act directly without an extra search_elements call.",
        },
      },
      required: ["tabId", "value"],
    },
  },
  {
    name: "select_option",
    description:
      "Select an option in a <select> dropdown element by its UID from a snapshot (matches by value or visible label).",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab" },
        uid: { type: "string", description: "UID of the <select> element" },
        value: {
          type: "string",
          description: "Option value attribute to select",
        },
        label: {
          type: "string",
          description: "Visible option label to select",
        },
        returnSnapshot: {
          type: "boolean",
          description:
            "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes).",
        },
      },
      required: ["tabId", "uid"],
    },
  },
  {
    name: "drag_and_drop",
    description:
      "Drag an element onto a target element OR by a relative pixel offset (ideal for sliders and sortable lists). Supports snapshot UIDs (sourceUid/targetUid) and CSS selectors (sourceSelector/targetSelector).",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab" },
        sourceUid: {
          type: "string",
          description: "UID of the element to drag",
        },
        sourceSelector: {
          type: "string",
          description:
            "CSS selector of the element to drag (fallback when no UID)",
        },
        targetUid: {
          type: "string",
          description: "UID of the drop target element",
        },
        targetSelector: {
          type: "string",
          description:
            "CSS selector of the drop target element (fallback when no UID)",
        },
        deltaX: {
          type: "number",
          description:
            "Relative horizontal drag offset in CSS pixels (e.g. sliders)",
        },
        deltaY: {
          type: "number",
          description:
            "Relative vertical drag offset in CSS pixels (e.g. sliders)",
        },
        returnSnapshot: {
          type: "boolean",
          description:
            "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) to show updated list order or slider state.",
        },
      },
      required: ["tabId"],
    },
  },
  {
    name: "press_key",
    description:
      "Press a keyboard key or space-separated key sequence (e.g. 'Enter', 'Tab', 'ArrowRight ArrowRight', 'Escape', 'cmd+a'). Optionally focuses an element by UID or CSS selector first.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab" },
        key: {
          type: "string",
          description:
            "Key or space-separated key sequence (e.g. 'Enter', 'ArrowLeft', 'Tab', 'Escape', 'cmd+a').",
        },
        uid: {
          type: "string",
          description:
            "Optional element UID to focus before pressing the key(s)",
        },
        selector: {
          type: "string",
          description:
            "Optional CSS selector to focus before pressing the key(s)",
        },
        returnSnapshot: {
          type: "boolean",
          description:
            "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes).",
        },
      },
      required: ["tabId", "key"],
    },
  },
  {
    name: "get_editor_value",
    description:
      "Get the complete content from a code editor (Monaco, CodeMirror, ACE) or textarea without truncation. Use this before filling to avoid data loss.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "The ID of the tab" },
        uid: {
          type: "string",
          description:
            "The unique identifier of the editor element from snapshot",
        },
      },
      required: ["tabId", "uid"],
    },
  },
  {
    name: "fill_form",
    description:
      "Fill multiple form elements at once using their UIDs from a snapshot",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to fill the elements in",
        },
        elements: {
          type: "array",
          items: {
            type: "object",
            properties: { uid: { type: "string" }, value: { type: "string" } },
            required: ["uid", "value"],
          },
        },
      },
      required: ["tabId", "elements"],
    },
  },
  {
    name: "hover_element_by_uid",
    description:
      "Hover over an element using its unique UID from a snapshot, or fall back to a CSS selector.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to hover over",
        },
        uid: {
          type: "string",
          description: "The unique identifier of the element to hover over",
        },
        selector: {
          type: "string",
          description:
            "Optional CSS selector fallback when no snapshot UID exists",
        },
        returnSnapshot: {
          type: "boolean",
          description:
            "Optional: true always attaches a compact post-action snapshot with fresh UIDs; false disables it; omitted auto-attaches on compact pages (<=300 DOM nodes) so submenu UIDs are returned immediately.",
        },
      },
      required: ["tabId"],
    },
  },
  {
    name: "upload_file_to_input",
    description: `Upload a file to a file input element (<input type="file">) on the page using a local file path.

WORKFLOW:
1. Provide the tabId and an absolute local file_path
2. Pass uid from search_elements (works on large pages and cross-origin iframes). An explicit uid never falls back to input_index=0 if stale or missing.
3. If omitting uid on a page with multiple file inputs, pass input_index (0 = first)

NOTE: Most websites hide the actual <input type="file"> behind a styled button. This tool handles both visible and hidden file inputs automatically.

AFTER UPLOAD: take a screenshot to verify the file was accepted, then proceed to submit the form.`,
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab containing the file input element",
        },
        uid: {
          type: "string",
          description:
            "UID of the <input type='file'> element from the page snapshot. If provided and not found (or not a file input), fails immediately rather than falling back to input_index=0.",
        },
        input_index: {
          type: "number",
          description:
            "0-based index to select which file input to target when uid is omitted and the page has multiple file inputs. Defaults to 0.",
        },
        file_path: {
          type: "string",
          description:
            "Absolute local file path to upload directly (e.g. '/Users/me/resume.pdf'). Uses CDP DOM.setFileInputFiles — no file content is read into memory.",
        },
      },
      required: ["tabId", "file_path"],
    },
  },
  {
    name: "computer",
    description: `[HIGH-COST FALLBACK] Coordinate-based mouse/keyboard interaction using screenshot pixels.

PREFER UID-BASED TOOLS FIRST: For clicking buttons, filling forms, or hovering elements, use search_elements to get UIDs, then use click/fill/hover_element_by_uid. These are faster and more reliable.

USE THIS TOOL ONLY WHEN:
- search_elements returned 0 matches after trying 2 different query patterns AND evaluate_script + click(selector=...) cannot locate the element
- UID-based and selector-based actions failed twice (element not interactable)
- The goal requires visual/pixel-level interaction: canvas apps or charts

For drag-and-drop and sliders, prefer \`drag_and_drop\` (supports UID, CSS selector, and deltaX/deltaY offsets). For keyboard input, prefer \`press_key\`.

PREREQUISITE: If you choose coordinate actions, you MUST first call screenshot(action="active", sendToLLM=true). Coordinates are in screenshot pixel space.

* Click element centers, not edges. Adjust if clicks miss.`,
    inputSchema: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: [
            "left_click",
            "right_click",
            "type",
            "scroll",
            "key",
            "left_click_drag",
            "double_click",
            "triple_click",
            "scroll_to",
            "hover",
          ],
          description: `The action to perform:
* \`left_click\`: Click the left mouse button at the specified coordinates.
* \`right_click\`: Click the right mouse button at the specified coordinates to open context menus.
* \`double_click\`: Double-click the left mouse button at the specified coordinates.
* \`triple_click\`: Triple-click the left mouse button at the specified coordinates.
* \`type\`: Type a string of text at the current cursor position.
* \`scroll\`: Scroll up, down, left, or right at the specified coordinates.
* \`key\`: Press a specific keyboard key or key combination.
* \`left_click_drag\`: Drag from start_coordinate to coordinate.
* \`scroll_to\`: Scroll an element into view using its element UID from snapshot.
* \`hover\`: Move the mouse cursor to the specified coordinates without clicking. Useful for revealing tooltips, dropdown menus, or triggering hover states.`,
        },
        coordinate: {
          type: "array",
          description:
            "(x, y): The x (pixels from the left edge) and y (pixels from the top edge) coordinates in screenshot pixel space. Required for left_click, right_click, double_click, triple_click, scroll, and hover. For left_click_drag, this is the end position.",
        },
        text: {
          type: "string",
          description:
            'The text to type (for type action) or the key(s) to press (for key action). For key action: Provide space-separated keys (e.g., "Backspace Backspace Delete"). Supports keyboard shortcuts using the platform modifier key (use "cmd" on Mac, "ctrl" on Windows/Linux, e.g., "cmd+a" for select all). Common keys: Enter, Tab, Escape, ArrowUp/Down/Left/Right, Backspace, Delete.',
        },
        start_coordinate: {
          type: "array",
          description:
            "Starting coordinates for left_click_drag action in screenshot pixel space.",
        },
        scroll_direction: {
          type: "string",
          enum: ["up", "down", "left", "right"],
          description: "Direction to scroll for scroll action.",
        },
        scroll_amount: {
          type: "number",
          description:
            "Number of pixels to scroll. Defaults to ~2 viewport heights for standard scrolling.",
        },
        tabId: {
          type: "number",
          description:
            "The ID of the tab to operate on. Defaults to current active tab.",
        },
        uid: {
          type: "string",
          description: "Element UID from snapshot for scroll_to action.",
        },
      },
      required: ["action"],
    },
  },

  // ===== Page Tools =====
  {
    name: "extract_page_data",
    description:
      "PREFERRED tool for reading full page content, articles, listings, cards, and tables on information-retrieval/content pages — ALWAYS pass includeTabs=false and includeRawText=true for fast read-only extraction (1 call instead of writing JS scrapers). Warning: includeTabs=true (default) physically clicks in-page tabs; do NOT use extract_page_data for interactive widget discovery (use search_elements first).",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description:
            "Target tab ID to extract from. Omit to use the currently active tab.",
        },
        includeTabs: {
          type: "boolean",
          description:
            "Traverse verified tabs and nested subSections, then restore the starting selection. Defaults to true unless targetTab is set. Use false to read only the current view.",
        },
        targetTab: {
          type: "string",
          description:
            "Read a single in-page tab by name and leave it selected. Conflicts only with explicit includeTabs=true.",
        },
        tabSelector: {
          type: "string",
          description:
            "Optional CSS selector for in-page tabs. Check the names before navigating.",
        },
        rootSelector: {
          type: "string",
          description:
            "Optional CSS selector restricting extraction scope (default: document.body).",
        },
        waitMs: {
          type: "number",
          description:
            "Delay in ms after switching each tab (after loading masks disappear). Default: 400 (range 100-3000).",
        },
        includeRawText: {
          type: "boolean",
          description:
            "Attach up to 8000 characters of cleaned visible text per view. Default false.",
        },
        format: {
          type: "string",
          enum: ["json", "markdown"],
          default: "markdown",
          description:
            'Defaults to "markdown". Use "json" for structured output.',
        },
        dismissUnsavedPrompt: {
          type: "boolean",
          description:
            "Set false to stop on every prompt. Omitted during traversal, only fresh documents without observed edits qualify. True permits a user-approved targetTab retry of the same blocked prompt.",
        },
      },
      required: [],
    },
  },
  {
    name: "get_page_metadata",
    description: "Read the title, URL, description and meta tags.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "Defaults to active tab." },
      },
      required: [],
    },
  },
  {
    name: "evaluate_script",
    description:
      "Fallback for non-semantic controls when search_elements cannot find them. Evaluate JavaScript in tabId to locate a selector or bounding box. Use the page reading tool for articles, listings and tables. Stop if attempts make no progress.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "Target tab ID. Defaults to the currently active tab.",
        },
        expression: {
          type: "string",
          description:
            "JavaScript expression, arrow/function, or multi-statement body (with return) to evaluate in the page.",
        },
      },
      required: ["expression"],
    },
  },
  {
    name: "wait_for",
    description:
      "Wait until specified text appears, disappears, a CSS selector matches in the DOM (including open shadow roots), or a fixed timeMs delay passes. Do NOT loop wait_for on Cloudflare, CAPTCHA, or bot-protection challenge pages — if blocked, stop and report immediately.",
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "Target tab ID. Defaults to the currently active tab.",
        },
        text: {
          type: "string",
          description:
            "Wait until document visible text contains this substring.",
        },
        textGone: {
          type: "string",
          description:
            "Wait until document visible text no longer contains this substring.",
        },
        selector: {
          type: "string",
          description: "Wait until this CSS selector matches an element.",
        },
        timeMs: {
          type: "number",
          description: "Fixed sleep duration in milliseconds (max 10000ms).",
        },
        timeoutMs: {
          type: "number",
          description:
            "Maximum time to wait for conditions in ms (default 5000, range 100-15000).",
        },
      },
      required: [],
    },
  },
  {
    name: "scroll_to_element",
    description: "Scroll to a DOM element and center it in the viewport",
    inputSchema: {
      type: "object",
      properties: {
        selector: {
          type: "string",
          description: "CSS selector of the element to scroll to",
        },
      },
      required: ["selector"],
    },
  },
  {
    name: "highlight_element",
    description: "Permanently highlight DOM elements with drop shadow effect",
    inputSchema: {
      type: "object",
      properties: {
        selector: {
          type: "string",
          description: "CSS selector of the element to highlight",
        },
        color: {
          type: "string",
          description: "Shadow color (e.g., '#00d4ff')",
        },
        duration: {
          type: "number",
          description: "Duration in milliseconds (0 = permanent)",
        },
        intensity: {
          type: "string",
          enum: ["subtle", "normal", "strong"],
        },
        persist: {
          type: "boolean",
          description: "Whether to keep the highlight permanently",
        },
      },
      required: ["selector"],
    },
  },
  {
    name: "highlight_text_inline",
    description:
      "Highlight specific words or phrases within text content using inline styling",
    inputSchema: {
      type: "object",
      properties: {
        selector: {
          type: "string",
          description:
            "CSS selector of the element(s) containing the text to search",
        },
        searchText: {
          type: "string",
          description: "The text or phrase to highlight",
        },
        caseSensitive: { type: "boolean" },
        wholeWords: { type: "boolean" },
        highlightColor: { type: "string" },
        backgroundColor: { type: "string" },
        fontWeight: { type: "string" },
        persist: { type: "boolean" },
      },
      required: ["selector", "searchText"],
    },
  },

  // ===== Screenshot Tools =====
  {
    name: "capture_screenshot",
    description: `[HIGH-COST FALLBACK] Capture screenshot of current visible tab.

TRY search_elements FIRST: For most interactions (clicking, filling, reading), use search_elements + UID-based tools. They are faster and don't send images to LLM.

USE THIS ONLY WHEN:
- search_elements cannot find the target after 2 query attempts
- You need to see visual layout, images, charts, or canvas content
- The page uses non-standard rendering that snapshots miss

When sendToLLM=true: Sends image to LLM (higher latency/cost, may capture sensitive on-screen data) and enables the computer tool for coordinate-based actions.`,
    inputSchema: {
      type: "object",
      properties: {
        sendToLLM: {
          type: "boolean",
          description:
            "Whether to send the screenshot to LLM for visual analysis. When true, enables computer tool for coordinate actions. Use sparingly - adds latency and token cost.",
        },
      },
      required: [],
    },
  },
  {
    name: "capture_tab_screenshot",
    description: `[HIGH-COST FALLBACK] Capture screenshot of a specific tab by ID.

TRY search_elements FIRST: For most interactions, use search_elements + UID-based tools instead.

USE THIS ONLY WHEN: Visual verification is essential, search_elements failed, or you need to see images/charts/canvas.

When sendToLLM=true: Sends image to LLM (higher latency/cost) and enables coordinate-based actions.`,
    inputSchema: {
      type: "object",
      properties: {
        tabId: {
          type: "number",
          description: "The ID of the tab to capture",
        },
        sendToLLM: {
          type: "boolean",
          description:
            "Whether to send the screenshot to LLM for visual analysis. When true, enables computer tool. Use sparingly.",
        },
      },
      required: ["tabId"],
    },
  },
  {
    name: "capture_screenshot_with_highlight",
    description:
      "[HIGH-COST] Capture screenshot of the current visible tab, optionally highlighting and cropping to a specific element identified by CSS selector. The screenshot is always sent to the LLM for visual analysis.",
    inputSchema: {
      type: "object",
      properties: {
        selector: {
          type: "string",
          description: "CSS selector of element to highlight/focus on",
        },
        cropToElement: {
          type: "boolean",
          description: "Whether to crop the screenshot to the element region",
        },
        padding: {
          type: "number",
          description: "Padding around element in pixels when cropping",
        },
        sendToLLM: {
          type: "boolean",
          description:
            "Whether to send the screenshot to LLM for visual analysis. Defaults to true.",
        },
      },
      required: [],
    },
  },

  // ===== Download Tools =====
  {
    name: "download_image",
    description:
      "Download an image from base64 data to the user's local filesystem",
    inputSchema: {
      type: "object",
      properties: {
        imageData: {
          type: "string",
          description: "The base64 image data URL (data:image/...)",
        },
        filename: {
          type: "string",
          description:
            "Descriptive filename for the download (without extension)",
        },
        folderPath: {
          type: "string",
          description: "Optional folder path for organizing downloads",
        },
      },
      required: ["imageData"],
    },
  },
  {
    name: "download_chat_images",
    description:
      "Download multiple images from chat messages to the user's local filesystem",
    inputSchema: {
      type: "object",
      properties: {
        messages: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              parts: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    type: { type: "string" },
                    imageData: { type: "string" },
                    imageTitle: { type: "string" },
                  },
                  required: ["type"],
                },
              },
            },
            required: ["id"],
          },
        },
        folderPrefix: {
          type: "string",
          description: "Descriptive folder name for organizing downloads",
        },
        filenamingStrategy: {
          type: "string",
          enum: ["descriptive", "sequential", "timestamp"],
        },
        displayResults: {
          type: "boolean",
          description: "Whether to display the download results",
        },
      },
      required: ["messages"],
    },
  },

  // ===== Intervention Tools =====
  {
    name: "list_interventions",
    description:
      "List all available human intervention tools. Use this to discover what types of human input you can request.",
    inputSchema: {
      type: "object",
      properties: {
        enabledOnly: {
          type: "boolean",
          description: "If true, only return enabled interventions",
        },
      },
      required: [],
    },
  },
  {
    name: "get_intervention_info",
    description:
      "Get detailed information about a specific intervention type, including its input/output schema and examples.",
    inputSchema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          description:
            'The type of intervention to get information about (e.g., "monitor-operation", "voice-input", "user-selection")',
        },
      },
      required: ["type"],
    },
  },
  {
    name: "request_intervention",
    description:
      "Request human intervention during task execution. This allows you to ask the user to click on an element, provide voice input, or make a selection. IMPORTANT: Only use this when absolutely necessary and when the current conversation mode allows interventions.",
    inputSchema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          description:
            'The type of intervention to request (e.g., "monitor-operation", "voice-input", "user-selection")',
        },
        params: {
          type: "object",
          description: "Type-specific parameters for the intervention",
        },
        timeout: {
          type: "number",
          description: "Timeout in seconds (default: 300)",
        },
        reason: {
          type: "string",
          description:
            "A clear explanation to the user about why you need their input",
        },
      },
      required: ["type"],
    },
  },
  {
    name: "cancel_intervention",
    description: "Cancel the currently active intervention request.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description:
            "Optional intervention ID to cancel. If not provided, cancels the current active intervention.",
        },
      },
      required: [],
    },
  },

  // ===== Skill Tools =====
  {
    name: "load_skill",
    description:
      "Load the main content (SKILL.md) of a skill. Use this to understand what a skill does, its capabilities, available scripts, and how to use it.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", description: "The name of the skill to load" },
      },
      required: ["name"],
    },
  },
  {
    name: "execute_skill_script",
    description:
      "Execute a script that belongs to a skill. Scripts are located in the scripts/ directory of the skill package and can perform various operations.",
    inputSchema: {
      type: "object",
      properties: {
        skillName: { type: "string", description: "The name of the skill" },
        scriptPath: {
          type: "string",
          description:
            'The path to the script file (e.g., "scripts/init_skill.js"), MUST start with "scripts/"',
        },
        args: { description: "Arguments to pass to the script" },
      },
      required: ["skillName", "scriptPath"],
    },
  },
  {
    name: "read_skill_reference",
    description:
      "Read a reference document from a skill. Reference files are located in the references/ directory and contain additional documentation, guides, or examples.",
    inputSchema: {
      type: "object",
      properties: {
        skillName: { type: "string", description: "The name of the skill" },
        refPath: {
          type: "string",
          description:
            'The path to the reference file (e.g., "references/guide.md"), MUST start with "references/"',
        },
      },
      required: ["skillName", "refPath"],
    },
  },
  {
    name: "get_skill_asset",
    description:
      "Get an asset file from a skill. Assets are located in the assets/ directory and can be images, data files, or other resources.",
    inputSchema: {
      type: "object",
      properties: {
        skillName: { type: "string", description: "The name of the skill" },
        assetPath: {
          type: "string",
          description:
            'The path to the asset file (e.g., "assets/icon.png"), MUST start with "assets/"',
        },
      },
      required: ["skillName", "assetPath"],
    },
  },
  {
    name: "list_skills",
    description:
      "List all available skills in the system. Shows enabled skills by default, or all skills if specified.",
    inputSchema: {
      type: "object",
      properties: {
        enabledOnly: {
          type: "boolean",
          description: "If true, only show enabled skills. Default: false",
        },
      },
      required: [],
    },
  },
  {
    name: "get_skill_info",
    description:
      "Get detailed information about a specific skill, including its scripts, references, assets, and metadata.",
    inputSchema: {
      type: "object",
      properties: {
        skillName: { type: "string", description: "The name of the skill" },
      },
      required: ["skillName"],
    },
  },
];

// Preserve the legacy wire protocol so newer bridges can use older extensions
// and commands. Only the compact schemas are advertised via tools/list.
const legacyByName = new Map(
  legacyToolSchemas.map((tool) => [tool.name, tool]),
);
const actionsByGroup = new Map(
  groups.map((group) => [group.name, new Map(Object.entries(group.actions))]),
);
const groupByTool = new Map(
  groups.flatMap((group) =>
    Object.values(group.actions).map((name) => [name, group] as const),
  ),
);

// Shared properties must describe all actions, even when the original field
// only mentioned one (e.g. value for both text input and option selection).
const descriptions: Record<string, string> = {
  tabId: "",
  url: "",
  uid: "",
  selector: "CSS selector",
  value: "",
  label: "",
  typeMode: "Use keystrokes for strict autocomplete, otherwise fast.",
  returnSnapshot: "Return fresh UIDs. Automatic on compact pages by default.",
  sendToLLM: "Send image for visual analysis and coordinate actions.",
  bypassCache: "",
  searchText: "",
  persist: "",
  enabledOnly: "",
  name: "",
  skillName: "",
  reason: "",
  id: "",
  type: "monitor-operation, voice-input or user-selection",
  refPath: "Must start with references/",
  assetPath: "Must start with assets/",
  folderPrefix: "",
  folderPath: "",
  displayResults: "",
};

function groupSchema(group: {
  name: string;
  description: string;
  actions: Partial<Record<string, string>>;
}): ToolSchema {
  const actions = Object.keys(group.actions);
  const schemas = Object.values(group.actions).map((name) => {
    const tool = name && legacyByName.get(name);
    if (!tool) throw new Error(`Missing schema for ${name}`);
    return tool.inputSchema;
  });
  const properties: Record<string, unknown> = {
    action: { type: "string", enum: actions },
  };
  for (const schema of schemas) {
    for (const [key, field] of Object.entries(schema.properties)) {
      if (Object.hasOwn(properties, key)) continue;
      if (Object.hasOwn(descriptions, key)) {
        const { description: _, ...rest } = field as Record<string, unknown>;
        properties[key] = descriptions[key]
          ? { ...rest, description: descriptions[key] }
          : rest;
      } else {
        properties[key] = field;
      }
    }
  }
  const common = (schemas[0].required ?? []).filter((key) =>
    schemas.every((schema) => schema.required?.includes(key)),
  );
  return {
    name: group.name,
    description: group.description,
    inputSchema: {
      type: "object",
      properties,
      required: ["action", ...common],
    },
  };
}

const fullSchemas: ToolSchema[] = legacyToolSchemas.flatMap((tool) => {
  const group = groupByTool.get(tool.name);
  if (!group) return [tool];
  return Object.values(group.actions)[0] === tool.name
    ? [groupSchema(group)]
    : [];
});

const onDemand = new Set([
  "computer",
  "highlight",
  "download",
  "ungroup_tabs",
  "skill",
  "execute_skill_script",
  "intervention",
]);
const standardSchemas = fullSchemas.filter((tool) => !onDemand.has(tool.name));
const navigation = groups.find((group) => group.name === "navigate")!;
const leanNavigation = groupSchema({
  ...navigation,
  description:
    "new opens url. go loads url in tabId. back and reload need tabId. Only reload accepts bypassCache. switch focuses a browser tab by tabId or unique urlPattern. Switch only when focus is needed.",
  actions: { ...navigation.actions, switch: "switch_to_tab" },
});
actionsByGroup.get("navigate")!.set("switch", "switch_to_tab");

const readPage: ToolSchema = {
  name: "read_page",
  description:
    "Read-only document data. content extracts articles, lists or tables from the current view (optional rootSelector and format markdown or json). metadata returns title, URL and tags. editor needs tabId and uid. For widgets, forms or instructions followed by actions, use search_elements first for both text and UIDs.",
  inputSchema: {
    type: "object",
    properties: {
      mode: { type: "string", enum: ["content", "metadata", "editor"] },
      tabId: { type: "number", description: "Defaults to active tab." },
      rootSelector: { type: "string", description: "CSS for content only." },
      format: {
        type: "string",
        enum: ["markdown", "json"],
        description: "Content only.",
      },
      uid: { type: "string", description: "Editor only." },
    },
    required: ["mode"],
  },
};
const leanSchemas = standardSchemas.flatMap((tool) => {
  switch (tool.name) {
    case "navigate":
      return [leanNavigation];
    case "extract_page_data":
      return [readPage];
    case "switch_to_tab":
    case "get_editor_value":
    case "get_page_metadata":
      return [];
    default:
      return [tool];
  }
});

// Discovery is per client. Keep dispatch independent of the daemon's own profile.
export function getToolSchemas(profile?: string | number): ToolSchema[] {
  if (String(profile) === "15") return leanSchemas;
  if (String(profile) === "18") return standardSchemas;
  return fullSchemas;
}
export const toolSchemas = getToolSchemas(process.env.AIPEX_TOOL_PROFILE);

export function findToolSchema(name: string) {
  return (
    toolSchemas.find((tool) => tool.name === name) ??
    legacyByName.get(name) ??
    fullSchemas.find((tool) => tool.name === name) ??
    (name === readPage.name ? readPage : undefined)
  );
}

function resolveReadPage(args: Record<string, unknown>) {
  const { mode } = args;
  if (mode !== "content" && mode !== "metadata" && mode !== "editor") {
    throw new Error("read_page requires mode: content, metadata, editor");
  }
  const params = { ...args };
  for (const [key, value] of Object.entries(params)) {
    if (!Object.hasOwn(readPage.inputSchema.properties, key)) {
      throw new Error(`read_page does not accept ${key}`);
    }
    if (value == null) {
      delete params[key];
    } else if (
      (key === "uid" && mode !== "editor") ||
      ((key === "rootSelector" || key === "format") && mode !== "content")
    ) {
      throw new Error(`read_page mode=${mode} does not accept ${key}`);
    }
  }
  if (mode === "editor" && (params.tabId == null || !params.uid)) {
    throw new Error("read_page mode=editor requires tabId and uid");
  }
  return { name: readPage.name, args: params };
}

export function resolveToolCall(name: string, args: Record<string, unknown>) {
  if (name === readPage.name) return resolveReadPage(args);
  const actions = actionsByGroup.get(name);
  if (!actions) return { name, args };

  const { action, ...params } = args;
  const target = typeof action === "string" ? actions.get(action) : undefined;
  if (!target) {
    throw new Error(
      `${name} requires action: ${[...actions.keys()].join(", ")}`,
    );
  }
  const schema = legacyByName.get(target)!.inputSchema;
  const fields = (name === "navigate" ? leanNavigation : findToolSchema(name)!)
    .inputSchema.properties;
  for (const [key, value] of Object.entries(params)) {
    // Models can pad an action with nulls for the group's other parameters.
    if (value === null && Object.hasOwn(fields, key)) {
      delete params[key];
    } else if (!Object.hasOwn(schema.properties, key)) {
      throw new Error(`${name} action=${action} does not accept ${key}`);
    }
  }
  for (const key of schema.required ?? []) {
    if (params[key] == null) {
      throw new Error(`${name} action=${action} requires ${key}`);
    }
  }
  if (
    target === "switch_to_tab" &&
    ((params.tabId == null) === (params.urlPattern == null) ||
      (params.urlPattern != null &&
        (typeof params.urlPattern !== "string" || !params.urlPattern.trim())))
  ) {
    throw new Error(
      "navigate action=switch requires exactly one of tabId or urlPattern",
    );
  }
  if (
    target === "fill_element_by_uid" &&
    (params.uid != null) === (params.selector != null)
  ) {
    throw new Error("fill action=text requires exactly one of uid or selector");
  }
  if (
    target === "select_option" &&
    (params.label != null) === (params.value != null)
  ) {
    throw new Error(
      "fill action=select requires exactly one of label or value",
    );
  }
  return { name: target, args: params };
}
