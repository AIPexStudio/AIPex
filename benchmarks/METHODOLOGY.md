# Benchmark Methodology

This document defines the exact experimental protocol used to compare **AIPex MCP (`aipex-mcp-bridge`)** against **`@playwright/mcp`** so anyone can audit and reproduce every number in `RESULTS.md`.

## 1. Systems Under Test

| Dimension | AIPex MCP | `@playwright/mcp` |
| :--- | :--- | :--- |
| Package & Version | `aipex-mcp-bridge@3.1.0` (built from this repo's `mcp-bridge/` + `packages/browser-ext/`) | `@playwright/mcp@0.0.88` |
| Architecture | MCP stdio bridge → local daemon (`127.0.0.1:9224` isolated test Chrome, or default `127.0.0.1:9223`) → AIPex Chrome Extension | MCP stdio server → Playwright launching isolated Google Chrome (`--isolated --browser chrome --viewport-size 1280x720`) |
| Primary Discovery Tool | `search_elements` (glob/grep over snapshot) | `browser_snapshot` (full accessibility tree) |
| Element Handle | UID (`data-aipex-nodeid` / AX node) | Accessibility `ref` |

## 2. Models & Inference Controls

- **Agent Executor (identical for both)**: DeepSeek `deepseek-chat`, `temperature: 0`, `max_tokens: 1024`, non-thinking OpenAI-compatible function calling.
- **Blind Evaluator (WebVoyager only)**: DeepSeek `deepseek-v4-pro`, `temperature: 0`, `thinking: { type: "disabled" }`. Runner names, tool names (`search_elements`, `browser_snapshot`), and MCP metadata are scrubbed prior to judging.
- **Image Handling**: Because `deepseek-chat` is text-only in this benchmark, MCP `image` content blocks are replaced identically for both runners with a compact placeholder string noting MIME type and byte size.
- **Truncation Guard**: Any single tool response exceeding `120,000` characters (~30k+ tokens) is truncated before entering LLM context; both `rawPayloadChars` (actual MCP output size) and `sentPayloadChars` (post-truncation) are logged, along with `truncatedSnapshots`.

## 3. Fairness Controls

1. **Identical Core Prompt**: Both agents share the exact same system prompt; the only runner-specific addition is each project's official 2-3 line usage hint (AIPex `skill/SKILL.md` vs `@playwright/mcp` README).
2. **Interleaved Execution Order**: For task index `i`, AIPex runs first when `i` is even and `@playwright/mcp` runs first when `i` is odd to eliminate time-of-day network drift and provider prompt-cache ordering bias.
3. **Deterministic Seeding (MiniWoB++)**: Every MiniWoB++ task is served with `seed=42` injected via `Math.seedrandom(seed)` immediately before `genProblem()`, guaranteeing identical task prompts and widget states for both runners.
4. **Episode Timeout Parity**: Local MiniWoB++ `core.EPISODE_MAX_TIME` is extended from `10s` to `120s` via an in-flight `<script src="/__bench_shim.js">` shim (upstream files in `vendor/` are never modified) so LLM API latency never triggers artificial countdown failures.
5. **Setup Excluded from Task Timer**: Opening the starting URL and initial page settle (`650ms` local, `1800ms` live web) are measured separately as `setupMs`. The E2E task timer (`wallTimeMs`) starts on Turn 1 of the ReAct loop and stops the instant the deterministic oracle records completion (`timeToOracleMs`) on local tasks.
6. **Symmetric Anti-Loop Guard (`maxTurns: 30`)**: Both runners share the identical safety valve (`maxTurns: 30`, `timeoutMs: 90s` local / `150s` live web) across all suites so neither tool architecture is penalized by an overly tight turn ceiling.
7. **User Chrome Safety**: Existing tabs in the user's Chrome instance are snapshotted before each suite (`initialTabIds`). The harness refuses `close_tab` on any pre-existing tab and closes only tabs created during the run.

## 4. Datasets

1. **MiniWoB++ (`Farama-Foundation/MiniWoB-plusplus`)** — 30 stratified tasks across 5 categories (`click_navigation`, `forms_inputs`, `checkboxes_menus_modals`, `tables_search_apps`, `advanced_controls`). Exact upstream commit SHA recorded in `datasets/dataset-meta.json`.
2. **Modern Web Capabilities (`datasets/capabilities-10.json`)** — 10 deterministic tasks on a local dual-origin server (`127.0.0.1:4101` + `127.0.0.1:4102`): nested open Shadow DOM, same-origin iframe, cross-origin iframe, hidden `<input type="file">`, dynamic 1.5s AJAX spinner, CSS `:hover` submenu, Kanban drag-and-drop, multi-tab copy-back, 500-row (5,000+ node) admin table, and in-page confirmation modal.
3. **S1 Cold-Start-to-Done & S2 Warm Primitives** — S1 spawns fresh MCP server processes `N=5` times per runner targeting `cap-large-dom-5000`; S2 runs `N=10` warm discovery calls (after 1 warmup) plus fill/click timings across Small (~100), Medium (~1,000), and Large (~5,000) DOM tiers.
4. **WebVoyager (`MinorJerry/WebVoyager`)** — 15 official evergreen tasks (SHA-256 recorded in `datasets/dataset-meta.json`) across 6 globally accessible domains: GitHub (3), ArXiv (3), HuggingFace (3), Cambridge Dictionary (2), BBC News (2), Allrecipes (2). Selection avoided login-walled checkouts and hardcoded 2023 dates.

## 5. Out-of-Scope Boundaries

This benchmark evaluates **real-browser AI agent automation**, not Playwright's CI/E2E testing surface. The following capabilities remain Playwright-only strengths and are explicitly outside this benchmark:
- Cross-engine browser matrices (`Firefox`, `WebKit`)
- Network mocking/interception (`page.route`) and HAR/trace capture
- Headless CI farms running dozens of isolated parallel workers

## 6. Paired AIPex catalog benchmarks

Use the same runner checkout for both builds. Build each extension and its matching MCP bridge first. The two arms can use different ports and isolated Chrome profiles. Keep the same Chrome binary, locale, network settings, model, judge, datasets and per-task budgets. Each arm gets its own output directory. The existing AIPex vs Playwright results stay in `results/`.

From `benchmarks/`, set `AIPEX_ROOT` to the absolute path of the build under test and choose a fresh directory under `OUT`. Use a Chrome for Testing binary with unpacked extension support. In a separate terminal, launch one isolated browser per suite. Wait for `TEST_CHROME_READY` before starting the runner. Stop the launcher with Ctrl+C after the suite.

```sh
export AIPEX_ROOT=/absolute/path/to/checkout
export TEST_DAEMON_PORT=19224 TEST_CDP_PORT=19292
TEST_HEADLESS=1 npx tsx scripts/launch-test-chrome.ts
```

In the runner terminal, set the same root and daemon port. Configure DeepSeek in the benchmark's ignored local environment file. Repeat for `capabilities`, `webvoyager`, and optionally `coldstart` with the same output directory for this build. Change ports for concurrent runs.

```sh
export AIPEX_ROOT=/absolute/path/to/checkout
export AIPEX_BRIDGE_BIN="$AIPEX_ROOT/mcp-bridge/dist/bridge.js"
export AIPEX_BRIDGE_ARGS="--port 19224"
export BENCH_PORT_MAIN=19401 BENCH_PORT_CROSS=19402
export OUT="$PWD/out/before"
npm run bench:miniwob -- --aipex-only --out-dir "$OUT"
```

Repeat with the second build and `OUT="$PWD/out/after"`. Compare the three task suites with the following command.

```sh
npx tsx src/report/compare-tools.ts --before out/before --after out/after --out out/comparison
```

The runner selects names from the advertised catalog for tab setup, cleanup, fill primitives and agent hints. The benchmark excludes ungrouping, requesting or cancelling intervention, loading skills, and running skill scripts. Grouped intervention and skill schemas expose only the permitted actions. Both catalogs provide the same 38 allowed operations through 38 legacy or 23 compact tool names. The full catalogs have 43 and 25 names respectively.

Compare one run per task, including errors and timeouts. The report checks task IDs, prompts, seeds, URLs, model names and available budgets. The first-turn prompt includes the system prompt, usage hints, tool schemas, task and target URL. Total tokens sum all executor turns and exclude the judge. For a separate schema measurement, send the same short user message with each full catalog and no previous messages. A single paired run does not establish statistical significance. Keep reruns separate, especially for live pages and model-judged answers.
