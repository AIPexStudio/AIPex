# AIPex MCP vs `@playwright/mcp` Benchmark

A standalone, reproducible benchmark comparing **AIPex MCP (`aipex-mcp-bridge`)** against **`@playwright/mcp@0.0.88`** using identical **DeepSeek** models (`deepseek-chat` agent, `deepseek-v4-pro` blind WebVoyager judge) across public datasets (**MiniWoB++**, **WebVoyager**), a 10-task modern web capability suite, and S1/S2 latency micro-benchmarks.

![AIPex vs Playwright MCP Overview](results/charts/overview-comparison.svg)

![Task Completion Rate](results/charts/pass-rate-comparison.svg)
![Speed Comparison](results/charts/speed-comparison.svg)
![Efficiency Comparison](results/charts/efficiency-comparison.svg)

## Headline Results

| Suite | Metric | AIPex MCP | `@playwright/mcp` | Takeaway |
| :--- | :--- | :---: | :---: | :--- |
| **Overall (55/55)** | Pass Rate / Mean Wall / Med Tool | **80.0% (44/55)** · **10.15s** · **0.41s** | 78.2% (43/55) · 18.62s · 1.67s | **+1.8 pp**, **1.83× faster** mean wall, **4.02× faster** med tool |
| **WebVoyager (15/15 Live Web)** | Pass Rate / Med Wall / Avg Payload | **53.3% (8/15)** · **17.53s** · **23.5 KB** | 40.0% (6/15) · 38.69s · 40.6 KB | **+13.3 pp**, **2.21× faster** med wall, **42% smaller** payload |
| **Capabilities (10/10 Tasks)** | Pass Rate / Med Wall / Med Tool | **100.0% (10/10)** · **4.93s** · **0.31s** | 100.0% (10/10) · 5.05s · 1.29s | Tied 100%, **4.16× faster** med tool |
| **MiniWoB++ (30/30 Tasks)** | Pass Rate / Med Wall / Med Tool | 86.7% (26/30) · 4.28s · **0.23s** | **90.0% (27/30)** · **4.00s** · 1.61s | **7/7 (100%)** on `forms_inputs`, **7.0× faster** med tool |
| **S1 Cold-Start (5k Nodes)** | Total p50 / Discover p50 / Payload | **1087.6ms** / 471.0ms / **0.69 KB** | 1422.4ms / **133.2ms** / 239.7 KB | **1.31× faster** cold-start, **346× smaller** payload |
| **S2 Warm (5k Nodes)** | Discover p50 / Fill p50 / Payload | **36.2ms** / **1.3ms** / **0.69 KB** | 83.4ms / — / 251.4 KB | **2.30× faster** discovery, **363× smaller** payload |

> Estimated DeepSeek API cost across all 110 E2E runs: `~$0.72` USD (`$0.3874` AIPex, `$0.3323` `@playwright/mcp`). Full per-task paired tables, failure notes, and raw JSON traces live in [`RESULTS.md`](RESULTS.md), [`results/summary.csv`](results/summary.csv), and `results/*.json`.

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
│   ├── report/generate.ts     # Regenerates RESULTS.md, summary.{json,csv}, and all 5 SVG charts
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
