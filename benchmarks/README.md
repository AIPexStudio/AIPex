# AIPex MCP vs `@playwright/mcp` Benchmark

A standalone, reproducible benchmark comparing **AIPex MCP (`aipex-mcp-bridge`)** against **`@playwright/mcp@0.0.88`** using identical **DeepSeek** models (`deepseek-chat` agent, `deepseek-v4-pro` blind WebVoyager judge) across public datasets (**MiniWoB++**, **WebVoyager**), a 10-task modern web capability suite, and S1/S2 latency micro-benchmarks.

![AIPex MCP vs @playwright/mcp Benchmark Dashboard](results/charts/benchmark-dashboard.svg)

## Headline Results

| Suite | Metric | AIPex MCP | `@playwright/mcp` | Takeaway |
| :--- | :--- | :---: | :---: | :--- |
| **Overall (55/55)** | Pass Rate / Med Wall / Med Tool | **90.9% (50/55)** · **4.43s** · **0.58s** | 85.5% (47/55) · 5.43s · 1.75s | **+5.5 pp**, **1.23× faster** med wall, **3.02× faster** med tool |
| **MiniWoB++ (30/30 Tasks)** | Pass Rate / Med Wall / Med Tool | **93.3% (28/30)** · **3.25s** · **0.47s** | 90.0% (27/30) · 3.97s · 1.63s | **+3.3 pp**, **1.22× faster** med wall, **3.50× faster** med tool (`forms_inputs` 7/7, `tables_search_apps` 6/6) |
| **WebVoyager (15/15 Live Web)** | Pass Rate / Med Wall / Med Tool | **80.0% (12/15)** · 15.69s · **4.34s** | 66.7% (10/15) · **15.09s** · 6.38s | **+13.3 pp**, **1.47× faster** med tool |
| **Capabilities (10/10 Tasks)** | Pass Rate / Med Wall / Avg Payload | **100.0% (10/10)** · **3.36s** · **3.5 KB** | 100.0% (10/10) · 3.66s · 9.3 KB | Tied 100%, **2.68× faster** med tool, **63% smaller** payload |
| **S1 Cold-Start (5k Nodes)** | Total p50 / Discover p50 / Payload | **1057.8ms** / 452.5ms / **0.69 KB** | 1324.4ms / **115ms** / 239.7 KB | **1.25× faster** cold-start, **346× smaller** payload |
| **S2 Warm (5k Nodes)** | Discover p50 / Fill p50 / Click p50 / Payload | **32.8ms** / **1.3ms** / **2.4ms** / **0.69 KB** | 67.4ms / — / — / 251.4 KB | **2.05× faster** discovery, **363× smaller** payload |

> Estimated DeepSeek API cost across all 110 E2E runs (`maxTurns=30` symmetric): `~$0.90` USD (`$0.5371` AIPex, `$0.3625` `@playwright/mcp`). Full per-task paired tables, failure notes, and raw JSON traces live in [`RESULTS.md`](RESULTS.md), [`results/summary.csv`](results/summary.csv), and `results/*.json`.

## Repository Layout

```text
benchmarks/
├── datasets/               # Pinned task lists & upstream SHA/SHA-256 metadata
│   ├── capabilities-10.json
│   ├── dataset-meta.json
│   ├── miniwob-30.json
│   └── webvoyager-15.json
├── fixtures/               # Local dual-origin test server, capability pages, & MiniWoB++ seed shim
│   ├── assets/sample-upload.txt
│   ├── bench-shim.js
│   ├── capability-pages.ts
│   └── server.ts
├── scripts/
│   ├── launch-test-chrome.ts  # Launches isolated Chrome for Testing with this repo's built extension (:9224)
│   └── setup-datasets.ts      # Downloads & pins upstream Farama-Foundation/MiniWoB-plusplus
├── src/
│   ├── agent/loop.ts          # Symmetric ReAct loop & tab-isolation guard
│   ├── eval/blind-judge.ts    # Runner-scrubbed WebVoyager judge (deepseek-v4-pro)
│   ├── llm/deepseek.ts        # OpenAI-compatible DeepSeek client
│   ├── mcp/client.ts          # Unified MCP stdio wrapper (AIPex & @playwright/mcp)
│   ├── report/generate.ts     # Regenerates RESULTS.md, summary.{json,csv}, and all 6 SVG charts
│   ├── runners/               # run-coldstart.ts & run-suite.ts (incremental + --resume)
│   └── types.ts
├── results/                # Verified final outputs & SVG charts (AIPex vs @playwright/mcp)
│   ├── charts/
│   ├── capabilities.json
│   ├── coldstart.json
│   ├── miniwob.json
│   ├── summary.csv
│   ├── summary.json
│   └── webvoyager.json
├── METHODOLOGY.md          # Experimental protocol, fairness controls, & out-of-scope boundaries
├── RESULTS.md              # Full per-task tables & failure notes
├── .env.example
├── package.json
└── tsconfig.json
```

## How to Reproduce Locally

### Prerequisites
- Node.js >= 20 (`v22.18.0` used for published results)
- Google Chrome (or Playwright's Chrome for Testing binary)
- A DeepSeek API key in `benchmarks/.env`

### 1. Install Dependencies & Fetch Public Datasets
```bash
cd benchmarks
npm install
cp .env.example .env   # set DEEPSEEK_API_KEY
npm run setup:datasets
```

### 2. Connect AIPex Extension

**Option A — Test this repo's local build in an isolated browser (recommended):**
```bash
# From repo root
pnpm build && (cd mcp-bridge && pnpm build)

# Start isolated Chrome for Testing + local daemon on :9224
cd benchmarks
npx tsx scripts/launch-test-chrome.ts
```
Set `AIPEX_BRIDGE_BIN` and `AIPEX_BRIDGE_ARGS` when running benchmarks in another terminal:
```bash
export AIPEX_BRIDGE_BIN=node
export AIPEX_BRIDGE_ARGS="$(pwd)/../mcp-bridge/dist/bridge.js --port 9224"
```
(Optionally set `CHROME_BIN` if Chrome is installed at a custom path.)

**Option B — Test your already-running Chrome with the AIPex Web Store extension:**
Simply ensure AIPex is connected to the default local daemon (`ws://127.0.0.1:9223/extension`). Pre-existing tabs are snapshotted before each suite and never closed or modified.

### 3. Run Benchmarks & Regenerate Charts
```bash
# Quick 5-task smoke pilot
npm run bench:pilot

# Full suites (all save incrementally and support --resume)
npm run bench:coldstart
npm run bench:capabilities
npm run bench:miniwob
npm run bench:webvoyager

# Or run everything end-to-end
npm run bench:all

# Regenerate RESULTS.md, summary.json, summary.csv, and all SVG charts
npm run report
```

## Scope & Fairness Notes
- Detailed protocol, deterministic seeding (`seed=42`), episode timeout parity (`120s`), and out-of-scope Playwright CI/QA strengths (`Firefox`/`WebKit`, `page.route`, HAR/trace) are documented in [`METHODOLOGY.md`](METHODOLOGY.md).
- `get_all_tabs` output previews are redacted to `[REDACTED_TAB_LIST]` and non-benchmark URLs are stripped before saving.

## License
MIT — see [`LICENSE`](LICENSE).


## Comparing AIPex tool profiles

### Tool selection in 2.2.45

These [per-task results](results/tool-profiles-2.2.45.csv) cover five runs of the same 55 tasks with AIPex MCP. Each row below includes all tasks, including failures. The Playwright comparison at the top of this page used a separate run.

| Run | Passed | Agent tokens | Tool requests | Adjacent repeats | Turn limit or timeout |
| --- | ---: | ---: | ---: | ---: | ---: |
| Prior 25 | 47/55 | 3,912,424 | 393 | 39 | 3 |
| Prior 15 | 44/55 | 3,344,642 | 440 | 55 | 7 |
| Control 25 | 45/55 | 4,489,482 | 434 | 1 | 5 |
| Intermediate 15 | 45/55 | 3,312,121 | 388 | 21 | 4 |
| **Final 15** | **49/55** | **2,861,785** | **332** | **11** | **2** |

The [25-tool control](https://github.com/AIPexStudio/AIPex/commit/fcaf22a9ad13092da6efd8a7afd99cf4d1c422ef) used the previous agent. The intermediate build blocked stalled scripts but still listed them. The [final build](https://github.com/AIPexStudio/AIPex/commit/8d2e7c592cf6d0632adbd2087e066a8c02458579) also temporarily removed paused tools from model requests and improved feedback for menus and autocomplete. It passed 29/30 MiniWoB++ tasks, 10/10 capability tasks and 10/15 WebVoyager tasks.

- `deepseek-chat` ran each task. Agent tokens include cached input and output. The 40 local tasks used page checks. The 15 live tasks used a blind `deepseek-v4-pro` judge whose tokens are excluded.
- An adjacent repeat is a request with the same tool name and arguments as the previous request in that task. Requests include suppressed attempts. Of the final 332 requests, 4 were suppressed and 328 reached the bridge.
- Live pages vary, and the builds changed both prompts and runtime behavior. These results cannot isolate the effect of tool count. Alternating between a list and a detail page can still exhaust the turn budget without producing adjacent repeats.

### Run a profile comparison

Build the matching local extension and bridge, then start isolated Chrome as in option A. Run the following in `benchmarks/` with `AIPEX_BRIDGE_BIN` and `AIPEX_BRIDGE_ARGS` set as above. Supply the DeepSeek key via the local environment or `.env`.

```sh
for profile in 25 18 15; do
  for suite in miniwob capabilities webvoyager; do
    npx tsx src/runners/run-suite.ts --aipex-only --tool-profile "$profile" \
      --out-dir "./profile-results/$profile" --suite "$suite" --resume
  done
done
npx tsx src/report/compare-tools.ts --before ./profile-results/25 --after ./profile-results/15 --out ./profile-results/25-vs-15
```

Each profile starts with the exact MCP catalog. The run metadata records the initial tool count and schema size. The runner rejects excluded actions such as executing skill scripts, ungrouping tabs, loading skills and requesting intervention. Without `--tool-profile`, the normal benchmark also filters the definitions before prompting.

AIPex and the benchmark agent share interaction guidance and per-task progress checks. After repeated probes the agent may temporarily omit a stalled tool from the next model request. Each `llmCalls[].pausedTools` lists these omissions. The chat extension can also offer extra tools on demand and handle concurrent calls. The benchmark uses its own task instructions and serial dispatch.

`toolCallCount` includes all attempts. A record with `suppressed: true` reached the guard but did not reach the browser. It contributes zero raw result characters and zero tool execution time. Feedback in `progressHint` counts toward the text sent to the model. Use a fresh output directory for each build or prompt revision. Resume only interrupted runs with identical settings. To compare against an older agent, freeze the runner, extension and bridge together.
