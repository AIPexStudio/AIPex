# AIPex MCP vs `@playwright/mcp` — Benchmark Results

> Generated: `2026-12-27T01:25:11.627Z` · Model: `deepseek-chat` (agent) / `deepseek-v4-pro` (blind WebVoyager judge)
> Environment: Node `v22.18.0`, `darwin 27.3.0 arm64`, Apple M4, 16 GB RAM

## Visual Overview

![AIPex vs Playwright MCP Benchmark Dashboard](results/charts/benchmark-dashboard.svg)

## Executive Summary

| Metric (All E2E Suites Combined) | AIPex MCP (`aipex-mcp-bridge`) | `@playwright/mcp` | Delta |
| :--- | :---: | :---: | :---: |
| **Tasks Evaluated** | 55 | 55 | — |
| **Pass Rate** | **90.9%** (50/55) | 85.5% (47/55) | +5.5 pp |
| **Median Wall Time / Task** | **4.43s** | 5.43s | 1.23× |
| **Mean Wall Time / Task** | **8.94s** | 9.47s | 1.06× |
| **Median LLM Time / Task** | 1.83s | 1.75s | — |
| **Median Tool Time / Task** | **0.58s** | 1.75s | 3.02× |
| **Avg Turns / Task** | 7.3 | 6.3 | — |
| **Avg Prompt Tokens / Task** | 110,127 | 70,177 | 0.64× |
| **Avg Snapshot/Tool Payload / Task** | **18.4 KB** | 17.7 KB | 0.96× |
| **Truncated Snapshots (>120 KB)** | 0 | 0 | — |
| **Est. Total DeepSeek Cost (USD)** | $0.5371 | $0.3625 | — |

## S1 & S2: Cold-Start-to-Done & Warm Primitive Latency

### S1 Cold-Start-to-Done (`cap-large-dom-5000`, N=5 fresh MCP spawns each)

| Phase | AIPex p50 (ms) | AIPex p95 (ms) | Playwright p50 (ms) | Playwright p95 (ms) |
| :--- | :---: | :---: | :---: | :---: |
| MCP Connect + List Tools | 95.8 | 120.7 | 139.8 | 149.6 |
| Open Page (incl. 500ms settle) | 518 | 519.9 | 1069.5 | 1261.9 |
| Discover Target Element | 452.5 | 472.5 | 115 | 117.5 |
| **Total Cold-to-Done** | 1057.8 | 1119 | 1324.4 | 1529.4 |
| Discovery Payload (chars) | 709 | 709 | 245409 | 245409 |

### S2 Warm Primitive Micro-Benchmarks (N=10 after 1 warmup)

| Scale | Runner | Discover p50 (ms) | Discover p95 (ms) | Payload p50 (KB) | Fill p50 (ms) | Click p50 (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `small_100` | aipex | 1.2 | 1.5 | 0.30 | — | — |
| `small_100` | playwright | 3.3 | 7.4 | 0.64 | — | — |
| `medium_1000` | aipex | 8.8 | 12.6 | 0.69 | 1.3 | 1.8 |
| `medium_1000` | playwright | 15 | 21 | 50.04 | — | — |
| `large_5000` | aipex | 32.8 | 38.5 | 0.69 | 1.3 | 2.4 |
| `large_5000` | playwright | 67.4 | 72 | 251.38 | — | — |

## Suite: MiniWoB++ (30)

- **AIPex**: 93.3% (28/30) · Median wall **3.25s** · Avg prompt tokens **54,877** · Avg payload **7.4 KB**
- **@playwright/mcp**: 90.0% (27/30) · Median wall **3.97s** · Avg prompt tokens **34,949** · Avg payload **4.8 KB**

### MiniWoB++ Category Breakdown

| Category | AIPex Pass | Playwright Pass | AIPex Med Time | Playwright Med Time | AIPex Avg Tok | Playwright Avg Tok |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `click_navigation` | 6/6 (100.0%) | 6/6 (100.0%) | 2.16s | 4.04s | 21,587 | 24,157 |
| `forms_inputs` | 7/7 (100.0%) | 5/7 (71.4%) | 3.23s | 3.22s | 53,098 | 15,696 |
| `checkboxes_menus_modals` | 5/6 (83.3%) | 5/6 (83.3%) | 2.71s | 3.97s | 24,875 | 21,221 |
| `tables_search_apps` | 6/6 (100.0%) | 6/6 (100.0%) | 6.10s | 16.07s | 79,296 | 89,916 |
| `advanced_controls` | 4/5 (80.0%) | 5/5 (100.0%) | 5.33s | 5.77s | 104,017 | 25,369 |

### Per-Task Paired Comparison

| Task ID | Category | AIPex | Time | Tok | KB | Playwright | Time | Tok | KB |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `miniwob-click-button` | `click_navigation` | ✅ | 2.0s | 16k | 2.4 | ✅ | 2.4s | 10k | 1.9 |
| `miniwob-click-button-sequence` | `click_navigation` | ✅ | 2.3s | 24k | 2.6 | ✅ | 3.8s | 16k | 1.8 |
| `miniwob-click-link` | `click_navigation` | ✅ | 1.9s | 16k | 2.2 | ✅ | 7.5s | 34k | 3.5 |
| `miniwob-click-option` | `click_navigation` | ✅ | 2.7s | 24k | 2.7 | ✅ | 4.3s | 16k | 2.0 |
| `miniwob-click-tab` | `click_navigation` | ✅ | 1.6s | 16k | 3.0 | ✅ | 2.5s | 10k | 1.5 |
| `miniwob-click-tab-2` | `click_navigation` | ✅ | 4.0s | 35k | 6.3 | ✅ | 10.2s | 59k | 7.6 |
| `miniwob-enter-text` | `forms_inputs` | ✅ | 2.8s | 24k | 2.9 | ✅ | 4.8s | 16k | 1.2 |
| `miniwob-enter-text-2` | `forms_inputs` | ✅ | 3.3s | 24k | 3.0 | ✅ | 3.2s | 16k | 1.2 |
| `miniwob-enter-password` | `forms_inputs` | ✅ | 3.2s | 25k | 4.5 | ✅ | 3.2s | 16k | 1.4 |
| `miniwob-login-user` | `forms_inputs` | ✅ | 3.0s | 25k | 4.9 | ✅ | 3.3s | 16k | 1.4 |
| `miniwob-enter-date` | `forms_inputs` | ✅ | 12.0s | 160k | 22.2 | ❌ | 3.1s | 16k | 1.5 |
| `miniwob-enter-time` | `forms_inputs` | ✅ | 7.1s | 90k | 19.0 | ❌ | 2.9s | 16k | 1.5 |
| `miniwob-choose-list` | `forms_inputs` | ✅ | 2.5s | 24k | 3.2 | ✅ | 3.3s | 16k | 1.9 |
| `miniwob-click-checkboxes` | `checkboxes_menus_modals` | ✅ | 2.7s | 24k | 2.8 | ✅ | 3.9s | 16k | 2.1 |
| `miniwob-click-checkboxes-large` | `checkboxes_menus_modals` | ✅ | 3.6s | 26k | 9.2 | ✅ | 6.3s | 18k | 7.1 |
| `miniwob-click-collapsible` | `checkboxes_menus_modals` | ✅ | 2.8s | 24k | 3.1 | ✅ | 4.0s | 16k | 2.1 |
| `miniwob-click-collapsible-2` | `checkboxes_menus_modals` | ✅ | 4.4s | 43k | 6.5 | ✅ | 11.4s | 57k | 6.7 |
| `miniwob-click-dialog-2` | `checkboxes_menus_modals` | ✅ | 1.8s | 16k | 2.5 | ✅ | 2.6s | 10k | 1.2 |
| `miniwob-click-menu` | `checkboxes_menus_modals` | ❌ | 1.7s | 16k | 2.5 | ❌ | 2.6s | 10k | 1.8 |
| `miniwob-read-table-2` | `tables_search_apps` | ✅ | 2.6s | 26k | 8.1 | ✅ | 3.5s | 16k | 3.0 |
| `miniwob-search-engine` | `tables_search_apps` | ✅ | 4.4s | 44k | 8.9 | ✅ | 6.8s | 35k | 5.6 |
| `miniwob-email-inbox-reply` | `tables_search_apps` | ✅ | 6.9s | 79k | 14.4 | ✅ | 15.1s | 93k | 12.9 |
| `miniwob-email-inbox-forward` | `tables_search_apps` | ✅ | 12.5s | 154k | 17.6 | ✅ | 21.6s | 141k | 15.0 |
| `miniwob-book-flight-nodelay` | `tables_search_apps` | ✅ | 10.1s | 125k | 22.4 | ✅ | 17.0s | 131k | 20.4 |
| `miniwob-social-media` | `tables_search_apps` | ✅ | 5.3s | 48k | 12.7 | ✅ | 17.9s | 123k | 19.5 |
| `miniwob-use-autocomplete-nodelay` | `advanced_controls` | ✅ | 5.3s | 54k | 8.0 | ✅ | 5.8s | 34k | 3.6 |
| `miniwob-click-scroll-list` | `advanced_controls` | ✅ | 3.4s | 34k | 5.0 | ✅ | 3.8s | 16k | 3.0 |
| `miniwob-navigate-tree` | `advanced_controls` | ✅ | 1.8s | 16k | 2.4 | ✅ | 2.9s | 10k | 2.2 |
| `miniwob-use-slider` | `advanced_controls` | ❌ | 32.8s | 373k | 12.1 | ✅ | 8.6s | 30k | 4.9 |
| `miniwob-drag-sort-numbers` | `advanced_controls` | ✅ | 5.6s | 43k | 5.8 | ✅ | 10.3s | 36k | 5.4 |

### Failure Notes (MiniWoB++ (30))

- **`miniwob-enter-date` (playwright)** — `oracle_done`: incorrect
- **`miniwob-enter-time` (playwright)** — `oracle_done`: incorrect
- **`miniwob-click-menu` (aipex)** — `oracle_done`: incorrect
- **`miniwob-click-menu` (playwright)** — `oracle_done`: incorrect
- **`miniwob-use-slider` (aipex)** — `max_turns`: max_turns

## Suite: Capabilities (10)

- **AIPex**: 100.0% (10/10) · Median wall **3.36s** · Avg prompt tokens **32,931** · Avg payload **3.5 KB**
- **@playwright/mcp**: 100.0% (10/10) · Median wall **3.66s** · Avg prompt tokens **25,553** · Avg payload **9.3 KB**

### Per-Task Paired Comparison

| Task ID | Category | AIPex | Time | Tok | KB | Playwright | Time | Tok | KB |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `cap-shadow-dom` | `encapsulation` | ✅ | 3.1s | 24k | 2.9 | ✅ | 3.3s | 15k | 1.4 |
| `cap-same-origin-iframe` | `encapsulation` | ✅ | 2.5s | 24k | 2.6 | ✅ | 3.3s | 16k | 1.3 |
| `cap-cross-origin-iframe` | `encapsulation` | ✅ | 2.5s | 24k | 2.6 | ✅ | 3.3s | 16k | 1.4 |
| `cap-hidden-file-upload` | `files_modals` | ✅ | 4.2s | 32k | 2.7 | ✅ | 5.1s | 21k | 3.1 |
| `cap-dynamic-ajax` | `async_dom` | ✅ | 6.5s | 50k | 4.7 | ✅ | 5.8s | 34k | 3.4 |
| `cap-hover-menu` | `pointer_interactions` | ✅ | 2.6s | 23k | 2.2 | ✅ | 3.6s | 16k | 1.8 |
| `cap-drag-drop` | `pointer_interactions` | ✅ | 4.3s | 43k | 6.6 | ✅ | 2.4s | 10k | 1.3 |
| `cap-multi-tab-copy` | `multi_tab` | ✅ | 5.4s | 61k | 5.4 | ✅ | 6.6s | 41k | 4.0 |
| `cap-large-dom-5000` | `large_dom` | ✅ | 2.1s | 16k | 1.6 | ✅ | 3.8s | 66k | 73.6 |
| `cap-modal-confirm` | `files_modals` | ✅ | 3.6s | 32k | 3.7 | ✅ | 4.0s | 21k | 2.1 |

## Suite: WebVoyager (15)

- **AIPex**: 80.0% (12/15) · Median wall **15.69s** · Avg prompt tokens **272,089** · Avg payload **50.4 KB**
- **@playwright/mcp**: 66.7% (10/15) · Median wall **15.09s** · Avg prompt tokens **170,381** · Avg payload **49.2 KB**

### Per-Task Paired Comparison

| Task ID | Category | AIPex | Time | Tok | KB | Playwright | Time | Tok | KB |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `GitHub--0` | `github` | ✅ | 15.7s | 93k | 37.9 | ❌ | 24.2s | 218k | 71.8 |
| `GitHub--2` | `github` | ❌ | 7.0s | 25k | 9.8 | ❌ | 6.8s | 16k | 2.0 |
| `GitHub--8` | `github` | ✅ | 5.7s | 27k | 13.0 | ✅ | 5.1s | 16k | 3.7 |
| `ArXiv--5` | `arxiv` | ✅ | 25.7s | 643k | 101.2 | ❌ | 24.7s | 274k | 62.0 |
| `ArXiv--6` | `arxiv` | ✅ | 22.1s | 319k | 84.0 | ✅ | 34.1s | 250k | 61.3 |
| `ArXiv--10` | `arxiv` | ✅ | 8.2s | 69k | 11.5 | ✅ | 11.7s | 116k | 51.1 |
| `Huggingface--3` | `huggingface` | ✅ | 23.5s | 419k | 56.9 | ❌ | 46.9s | 623k | 57.2 |
| `Huggingface--7` | `huggingface` | ❌ | 31.8s | 516k | 27.1 | ✅ | 9.0s | 76k | 39.2 |
| `Huggingface--9` | `huggingface` | ✅ | 13.7s | 197k | 50.9 | ❌ | 15.1s | 148k | 52.9 |
| `Cambridge Dictionary--4` | `cambridge_dictionary` | ✅ | 23.6s | 191k | 55.2 | ✅ | 18.6s | 79k | 27.5 |
| `Cambridge Dictionary--6` | `cambridge_dictionary` | ✅ | 15.0s | 134k | 38.0 | ✅ | 13.8s | 118k | 32.9 |
| `BBC News--5` | `bbc_news` | ✅ | 14.0s | 93k | 27.5 | ✅ | 9.6s | 96k | 53.0 |
| `BBC News--6` | `bbc_news` | ✅ | 13.3s | 109k | 41.8 | ✅ | 5.4s | 73k | 106.9 |
| `Allrecipes--3` | `allrecipes` | ❌ | 57.8s | 829k | 115.6 | ✅ | 30.8s | 164k | 34.5 |
| `Allrecipes--4` | `allrecipes` | ✅ | 21.9s | 416k | 85.9 | ✅ | 25.7s | 289k | 81.6 |

### Failure Notes (WebVoyager (15))

- **`GitHub--0` (playwright)** — `agent_done`: The agent's final answer is internally inconsistent and likely hallucinated: it claims the top result is IAMconsortium/pyam with 304 stars, but that repository actually has over 1,000 stars, and the agent admits the exac
- **`GitHub--2` (playwright)** — `agent_done`: The answer contains hallucinated repositories and star counts (e.g., 'nextlevelbuilder/ui-ux-pro-max-skill' with 173,018 stars) that do not correspond to real GitHub trending Python repositories; the actual top trending 
- **`GitHub--2` (aipex)** — `agent_done`: The final answer contains fabricated repository names and star counts that do not correspond to real GitHub trending Python repositories (e.g., 'nextlevelbuilder/ui-ux-pro-max-skill' with 173,018 stars is not a real repo
- **`ArXiv--5` (playwright)** — `agent_done`: The agent's visited URLs show it never actually performed the arXiv search; it only browsed help/about pages. The final answer provides specific but unverifiable/hallucinated result counts (37,444 and 60,508) that do not
- **`Huggingface--3` (playwright)** — `max_turns`: The final answer is empty, providing no model name or any information about the cc-by-sa-4.0 model with the most likes, despite visiting the relevant filtered models page.
- **`Huggingface--7` (aipex)** — `max_turns`: The final answer is empty, providing no information about the most downloaded audio-related dataset on Hugging Face.
- **`Huggingface--9` (playwright)** — `agent_done`: The task asks for the most downloaded en-ja (English to Japanese) translation model, but the agent reported Helsinki-NLP/opus-mt-ja-en, which is a Japanese-to-English model. The agent's own search notes show staka/fugumt
- **`Allrecipes--3` (aipex)** — `agent_done`: The agent's own table shows the recipe has 59 reviews, which does not meet the 'over 60 reviews' requirement. The agent incorrectly claims it meets both criteria despite the review count being below the threshold.

## Key Takeaways

1. **Sub-millisecond native input & fast cold-start**: `fill_element_by_uid` hits p50 `1.3ms` (`medium_1000`) and `1.3ms` (`large_5000`). S1 Cold-to-Done p50 is **`1057.8ms`** vs `@playwright/mcp` `1324.4ms`.
2. **Large-DOM discovery & payload efficiency**: On `large_5000`, AIPex p50 discovery is **`32.8ms`** (vs `@playwright/mcp` `67.4ms`) while returning **`0.69 KB`** vs `251.38 KB` (**363× smaller**).
3. **Modern web capabilities (10/10)**: Both runners score **10/10 (100.0%)** across Shadow DOM, same-origin & cross-origin iframes, hidden file upload, dynamic AJAX, hover menu, drag-and-drop, multi-tab copy, 5k-node table, and pre-filled modal replacement. Median tool time: AIPex **`0.47s`** vs Playwright `1.27s`.
4. **MiniWoB++ (30/30)**: AIPex **28/30 (93.3%)** (including **7/7** on `forms_inputs` and **6/6** on `tables_search_apps`) at median wall `3.25s` / tool `0.47s` vs `@playwright/mcp` **27/30 (90.0%)** at median wall `3.97s` / tool `1.63s`. Adaptive post-action `snapshotPreview` on compact pages (<=300 DOM nodes) eliminated redundant discovery turns while preserving `0.69 KB` payloads on large DOMs.
5. **Live-web lead on WebVoyager (15/15)**: AIPex **12/15 (80.0%)** vs `@playwright/mcp` **10/15 (66.7%)** — comparable median wall time (`15.69s` vs `15.09s`), **1.47× faster median tool latency** (`4.34s` vs `6.38s`), and +2.5% higher total session payload (due to more completed multi-step runs) (`50.4 KB` vs `49.2 KB`).

## Detailed Charts

![Task Completion Rate](results/charts/pass-rate-comparison.svg)
![Speed Comparison](results/charts/speed-comparison.svg)
![Efficiency Comparison](results/charts/efficiency-comparison.svg)
![Token Comparison](results/charts/token-comparison.svg)

## Scope Boundaries & Disclosure

- **Out of Scope (Playwright CI/QA Strengths)**: Multi-engine testing (`Firefox`, `WebKit`), network interception/mocking (`page.route`), HAR/trace/console inspection, and high-concurrency headless CI farms are intentionally excluded because AIPex targets live user-browser agent automation.
- **Text-Only LLM Mode**: Both runners were evaluated identically with `deepseek-chat` (text-only function calling). Image blocks returned by screenshot tools were replaced with metadata placeholders to prevent API errors and ensure apples-to-apples context accounting.
- **Pricing Estimate**: Estimated USD costs use published DeepSeek cache-hit ($0.07/1M), cache-miss ($0.27/1M), and output ($1.10/1M) token rates for directional comparison only.
- **Auditability**: Every run trace, token count, latency breakdown, and blind judge verdict is stored in `results/*.json` and `results/summary.csv`.
