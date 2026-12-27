import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const VENDOR_DIR = path.join(ROOT, "vendor");
const DATASETS_DIR = path.join(ROOT, "datasets");

const MINIWOB_REPO =
  "https://github.com/Farama-Foundation/MiniWoB-plusplus.git";
const MINIWOB_DIR = path.join(VENDOR_DIR, "miniwob-plusplus");
const WEBVOYAGER_URL =
  "https://raw.githubusercontent.com/MinorJerry/WebVoyager/main/data/WebVoyager_data.jsonl";
const WEBVOYAGER_DIR = path.join(VENDOR_DIR, "webvoyager");
const WEBVOYAGER_FILE = path.join(WEBVOYAGER_DIR, "WebVoyager_data.jsonl");

export interface MiniWobTask {
  id: string;
  suite: "miniwob";
  taskName: string;
  category: string;
  seed: string;
  urlPath: string;
  prompt: string;
  maxTurns: number;
  timeoutMs: number;
}

export interface WebVoyagerTask {
  id: string;
  suite: "webvoyager";
  web_name: string;
  web: string;
  ques: string;
  category: string;
  maxTurns: number;
  timeoutMs: number;
}

export interface CapabilityTask {
  id: string;
  suite: "capabilities";
  category: string;
  title: string;
  urlPath: string;
  prompt: string;
  maxTurns: number;
  timeoutMs: number;
}

const MINIWOB_TASKS: Array<{ taskName: string; category: string }> = [
  // Click & Navigation (6)
  { taskName: "click-button", category: "click_navigation" },
  { taskName: "click-button-sequence", category: "click_navigation" },
  { taskName: "click-link", category: "click_navigation" },
  { taskName: "click-option", category: "click_navigation" },
  { taskName: "click-tab", category: "click_navigation" },
  { taskName: "click-tab-2", category: "click_navigation" },
  // Forms & Inputs (7)
  { taskName: "enter-text", category: "forms_inputs" },
  { taskName: "enter-text-2", category: "forms_inputs" },
  { taskName: "enter-password", category: "forms_inputs" },
  { taskName: "login-user", category: "forms_inputs" },
  { taskName: "enter-date", category: "forms_inputs" },
  { taskName: "enter-time", category: "forms_inputs" },
  { taskName: "choose-list", category: "forms_inputs" },
  // Checkboxes, Menus & Modals (6)
  { taskName: "click-checkboxes", category: "checkboxes_menus_modals" },
  { taskName: "click-checkboxes-large", category: "checkboxes_menus_modals" },
  { taskName: "click-collapsible", category: "checkboxes_menus_modals" },
  { taskName: "click-collapsible-2", category: "checkboxes_menus_modals" },
  { taskName: "click-dialog-2", category: "checkboxes_menus_modals" },
  { taskName: "click-menu", category: "checkboxes_menus_modals" },
  // Tables, Search & Multi-Step Apps (6)
  { taskName: "read-table-2", category: "tables_search_apps" },
  { taskName: "search-engine", category: "tables_search_apps" },
  { taskName: "email-inbox-reply", category: "tables_search_apps" },
  { taskName: "email-inbox-forward", category: "tables_search_apps" },
  { taskName: "book-flight-nodelay", category: "tables_search_apps" },
  { taskName: "social-media", category: "tables_search_apps" },
  // Advanced Controls (5)
  { taskName: "use-autocomplete-nodelay", category: "advanced_controls" },
  { taskName: "click-scroll-list", category: "advanced_controls" },
  { taskName: "navigate-tree", category: "advanced_controls" },
  { taskName: "use-slider", category: "advanced_controls" },
  { taskName: "drag-sort-numbers", category: "advanced_controls" },
];

const SELECTED_WEBVOYAGER_IDS: string[] = [
  // GitHub (3)
  "GitHub--0",
  "GitHub--2",
  "GitHub--8",
  // ArXiv (3)
  "ArXiv--5",
  "ArXiv--6",
  "ArXiv--10",
  // Huggingface (3)
  "Huggingface--3",
  "Huggingface--7",
  "Huggingface--9",
  // Cambridge Dictionary (2)
  "Cambridge Dictionary--4",
  "Cambridge Dictionary--6",
  // BBC News (2)
  "BBC News--5",
  "BBC News--6",
  // Allrecipes (2)
  "Allrecipes--3",
  "Allrecipes--4",
];

function buildCapabilityTasks(): CapabilityTask[] {
  return [
    {
      id: "cap-shadow-dom",
      suite: "capabilities",
      category: "encapsulation",
      title: "Nested Open Shadow DOM Form",
      urlPath: "/cap/cap-shadow-dom",
      prompt:
        'Inside the nested open Shadow DOM on this page, fill the secret code input with "SHADOW-OK-99" and click the "Verify Shadow Form" button.',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-same-origin-iframe",
      suite: "capabilities",
      category: "encapsulation",
      title: "Same-Origin Iframe Form",
      urlPath: "/cap/cap-same-origin-iframe",
      prompt:
        'Inside the embedded same-origin iframe on this page, enter "IFRAME-SAME-7" into the note input and click "Submit Same-Origin".',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-cross-origin-iframe",
      suite: "capabilities",
      category: "encapsulation",
      title: "Cross-Origin Iframe Form",
      urlPath: "/cap/cap-cross-origin-iframe",
      prompt:
        'Inside the embedded cross-origin iframe (served from port 4102), enter "CROSS-OK-42" into the verification code input and click "Submit Cross-Origin".',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-hidden-file-upload",
      suite: "capabilities",
      category: "files_modals",
      title: "Hidden File Input Upload",
      urlPath: "/cap/cap-hidden-file-upload",
      prompt:
        'Upload the local file "{{UPLOAD_FILE_PATH}}" to the file upload input on this page (it may be visually hidden behind a styled button) and then click "Complete Upload".',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-dynamic-ajax",
      suite: "capabilities",
      category: "async_dom",
      title: "Dynamic AJAX Spinner & Token Copy",
      urlPath: "/cap/cap-dynamic-ajax",
      prompt:
        'Click the "Fetch Verification Code" button, wait until the loading spinner finishes (about 1.5 seconds) and the 8-character code appears, then enter that exact code into the verification input and click "Verify Code".',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-hover-menu",
      suite: "capabilities",
      category: "pointer_interactions",
      title: "CSS Hover Dropdown Submenu",
      urlPath: "/cap/cap-hover-menu",
      prompt:
        'Hover over the "Actions" navigation menu to reveal the dropdown menu, then click the "Export Audit Log" submenu item.',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-drag-drop",
      suite: "capabilities",
      category: "pointer_interactions",
      title: "Kanban Card Drag & Drop",
      urlPath: "/cap/cap-drag-drop",
      prompt:
        'Drag the Kanban card labeled "Deploy v2" from the "Todo" column and drop it into the "Done" column.',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-multi-tab-copy",
      suite: "capabilities",
      category: "multi_tab",
      title: "Multi-Tab Invoice Read & Submit",
      urlPath: "/cap/cap-multi-tab-copy",
      prompt:
        'Click the "Open Invoice Tab" link (it opens a new tab with target="_blank"). Read the Invoice Total and Confirmation Code from the new tab, return to the original tab, enter both values into the form, and click "Submit Invoice Summary".',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-large-dom-5000",
      suite: "capabilities",
      category: "large_dom",
      title: "Large Admin Table (5,000+ DOM Nodes)",
      urlPath: "/cap/cap-large-dom-5000",
      prompt:
        'Find the user row for "Elena Rostova" (ID #437) in this large admin dashboard table and click her "Approve" button.',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
    {
      id: "cap-modal-confirm",
      suite: "capabilities",
      category: "files_modals",
      title: "Edit Record & In-Page Confirm Modal",
      urlPath: "/cap/cap-modal-confirm",
      prompt:
        'Change the record status/title field to "Release Candidate Approved", click "Save Changes", and when the in-page confirmation modal appears, click "Confirm Save".',
      maxTurns: 30,
      timeoutMs: 90_000,
    },
  ];
}

async function main() {
  fs.mkdirSync(VENDOR_DIR, { recursive: true });
  fs.mkdirSync(DATASETS_DIR, { recursive: true });

  // 1. MiniWoB++
  if (!fs.existsSync(path.join(MINIWOB_DIR, "miniwob", "html", "miniwob"))) {
    console.log("Cloning MiniWoB++ (shallow)...");
    execFileSync("git", ["clone", "--depth", "1", MINIWOB_REPO, MINIWOB_DIR], {
      stdio: "inherit",
    });
  } else {
    console.log("MiniWoB++ already present at", MINIWOB_DIR);
  }

  const miniwobCommit = execFileSync(
    "git",
    ["-C", MINIWOB_DIR, "rev-parse", "HEAD"],
    { encoding: "utf8" },
  ).trim();

  const miniwobHtmlDir = path.join(MINIWOB_DIR, "miniwob", "html", "miniwob");
  const miniwobTasks: MiniWobTask[] = MINIWOB_TASKS.map(
    ({ taskName, category }) => {
      const filePath = path.join(miniwobHtmlDir, `${taskName}.html`);
      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing upstream MiniWoB++ task file: ${filePath}`);
      }
      return {
        id: `miniwob-${taskName}`,
        suite: "miniwob",
        taskName,
        category,
        seed: "42",
        urlPath: `/miniwob/${taskName}.html`,
        prompt:
          "Complete the MiniWoB++ task shown in the page instruction banner at the top of the page. Read the exact instruction carefully, perform all required UI actions on the widget, and submit if needed. Once the page displays TASK FINISHED, stop immediately.",
        maxTurns: 30,
        timeoutMs: 90_000,
      };
    },
  );

  fs.writeFileSync(
    path.join(DATASETS_DIR, "miniwob-30.json"),
    `${JSON.stringify(miniwobTasks, null, 2)}\n`,
  );
  console.log(`Wrote datasets/miniwob-30.json (${miniwobTasks.length} tasks)`);

  // 2. WebVoyager
  fs.mkdirSync(WEBVOYAGER_DIR, { recursive: true });
  if (!fs.existsSync(WEBVOYAGER_FILE)) {
    console.log("Downloading WebVoyager_data.jsonl...");
    const res = await fetch(WEBVOYAGER_URL);
    if (!res.ok) {
      throw new Error(`Failed to fetch WebVoyager JSONL: HTTP ${res.status}`);
    }
    const text = await res.text();
    fs.writeFileSync(WEBVOYAGER_FILE, text);
  } else {
    console.log("WebVoyager JSONL already present at", WEBVOYAGER_FILE);
  }

  const wvRaw = fs.readFileSync(WEBVOYAGER_FILE, "utf8");
  const wvSha256 = crypto.createHash("sha256").update(wvRaw).digest("hex");
  const wvMap = new Map<
    string,
    { id: string; web_name: string; web: string; ques: string }
  >();
  for (const line of wvRaw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const row = JSON.parse(trimmed);
    wvMap.set(row.id, row);
  }

  const webvoyagerTasks: WebVoyagerTask[] = SELECTED_WEBVOYAGER_IDS.map(
    (id) => {
      const row = wvMap.get(id);
      if (!row) {
        throw new Error(`WebVoyager task ID not found in JSONL: ${id}`);
      }
      return {
        id: row.id,
        suite: "webvoyager",
        web_name: row.web_name,
        web: row.web,
        ques: row.ques,
        category: row.web_name.toLowerCase().replace(/\s+/g, "_"),
        maxTurns: 30,
        timeoutMs: 150_000,
      };
    },
  );

  fs.writeFileSync(
    path.join(DATASETS_DIR, "webvoyager-15.json"),
    `${JSON.stringify(webvoyagerTasks, null, 2)}\n`,
  );
  console.log(
    `Wrote datasets/webvoyager-15.json (${webvoyagerTasks.length} tasks)`,
  );

  // 3. Capabilities
  const capTasks = buildCapabilityTasks();
  fs.writeFileSync(
    path.join(DATASETS_DIR, "capabilities-10.json"),
    `${JSON.stringify(capTasks, null, 2)}\n`,
  );
  console.log(`Wrote datasets/capabilities-10.json (${capTasks.length} tasks)`);

  // 4. Dataset metadata
  const meta = {
    generatedAt: new Date().toISOString(),
    miniwob: {
      repo: MINIWOB_REPO,
      commit: miniwobCommit,
      selectedCount: miniwobTasks.length,
      seed: "42",
    },
    webvoyager: {
      sourceUrl: WEBVOYAGER_URL,
      sha256: wvSha256,
      totalUpstreamCount: wvMap.size,
      selectedCount: webvoyagerTasks.length,
      selectionCriteria:
        "Evergreen, globally accessible, objectively verifiable tasks without login walls or hardcoded 2023 dates across 6 domains (GitHub, ArXiv, HuggingFace, Cambridge Dictionary, BBC News, Allrecipes).",
      selectedIds: SELECTED_WEBVOYAGER_IDS,
    },
    capabilities: {
      selectedCount: capTasks.length,
    },
  };

  fs.writeFileSync(
    path.join(DATASETS_DIR, "dataset-meta.json"),
    `${JSON.stringify(meta, null, 2)}\n`,
  );
  console.log("Wrote datasets/dataset-meta.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
