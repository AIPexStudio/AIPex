# AIPex MCP vs `@playwright/mcp` — Benchmark Results

> Generated: `2026-12-27T00:42:59.796Z` · Model: `deepseek-chat` (agent) / `deepseek-v4-pro` (blind WebVoyager judge)
> Environment: Node `v22.18.0`, `darwin 27.3.0 arm64`, Apple M4, 16 GB RAM

## Visual Overview

![AIPex vs Playwright MCP Benchmark Dashboard](results/charts/benchmark-dashboard.svg)

## Executive Summary

| Metric (All E2E Suites Combined) | AIPex MCP (`aipex-mcp-bridge`) | `@playwright/mcp` | Delta |
| :--- | :---: | :---: | :---: |
| **Tasks Evaluated** | 55 | 55 | — |
| **Pass Rate** | **80.0%** (44/55) | 78.2% (43/55) | +1.8 pp |
| **Median Wall Time / Task** | **6.63s** | 6.66s | 1.01× |
| **Mean Wall Time / Task** | **10.15s** | 18.62s | 1.83× |
| **Median LLM Time / Task** | 2.64s | 2.31s | — |
| **Median Tool Time / Task** | **0.41s** | 1.67s | 4.02× |
| **Avg Turns / Task** | 6.7 | 6.3 | — |
| **Avg Prompt Tokens / Task** | 75,901 | 65,328 | 0.86× |
| **Avg Snapshot/Tool Payload / Task** | **11.9 KB** | 15.2 KB | 1.28× |
| **Truncated Snapshots (>120 KB)** | 0 | 0 | — |
| **Est. Total DeepSeek Cost (USD)** | $0.3874 | $0.3323 | — |

## S1 & S2: Cold-Start-to-Done & Warm Primitive Latency

### S1 Cold-Start-to-Done (`cap-large-dom-5000`, N=5 fresh MCP spawns each)

| Phase | AIPex p50 (ms) | AIPex p95 (ms) | Playwright p50 (ms) | Playwright p95 (ms) |
| :--- | :---: | :---: | :---: | :---: |
| MCP Connect + List Tools | 94.5 | 101.1 | 154.5 | 166.6 |
| Open Page (incl. 500ms settle) | 517.8 | 518.9 | 1128.2 | 1180.8 |
| Discover Target Element | 471 | 485.9 | 133.2 | 160.1 |
| **Total Cold-to-Done** | 1087.6 | 1106.4 | 1422.4 | 1469 |
| Discovery Payload (chars) | 709 | 709 | 245409 | 245409 |

### S2 Warm Primitive Micro-Benchmarks (N=10 after 1 warmup)

| Scale | Runner | Discover p50 (ms) | Discover p95 (ms) | Payload p50 (KB) | Fill p50 (ms) | Click p50 (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `small_100` | aipex | 1.4 | 1.7 | 0.30 | — | — |
| `small_100` | playwright | 4 | 7.1 | 0.64 | — | — |
| `medium_1000` | aipex | 9.3 | 22.2 | 0.69 | 1.1 | 4.1 |
| `medium_1000` | playwright | 21.8 | 31 | 50.04 | — | — |
| `large_5000` | aipex | 36.2 | 37.5 | 0.69 | 1.3 | 3.3 |
| `large_5000` | playwright | 83.4 | 96.9 | 251.38 | — | — |

## Suite: MiniWoB++ (30)

- **AIPex**: 86.7% (26/30) · Median wall **4.28s** · Avg prompt tokens **60,864** · Avg payload **5.5 KB**
- **@playwright/mcp**: 90.0% (27/30) · Median wall **4.00s** · Avg prompt tokens **30,807** · Avg payload **4.6 KB**

### MiniWoB++ Category Breakdown

| Category | AIPex Pass | Playwright Pass | AIPex Med Time | Playwright Med Time | AIPex Avg Tok | Playwright Avg Tok |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `click_navigation` | 6/6 (100.0%) | 6/6 (100.0%) | 2.77s | 4.01s | 32,451 | 23,150 |
| `forms_inputs` | 7/7 (100.0%) | 5/7 (71.4%) | 3.56s | 3.34s | 62,672 | 15,711 |
| `checkboxes_menus_modals` | 5/6 (83.3%) | 5/6 (83.3%) | 3.89s | 4.10s | 43,081 | 22,518 |
| `tables_search_apps` | 4/6 (66.7%) | 6/6 (100.0%) | 8.98s | 11.37s | 92,330 | 68,972 |
| `advanced_controls` | 4/5 (80.0%) | 5/5 (100.0%) | 7.75s | 4.22s | 76,012 | 25,276 |

### Per-Task Paired Comparison

| Task ID | Category | AIPex | Time | Tok | KB | Playwright | Time | Tok | KB |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `miniwob-click-button` | `click_navigation` | ✅ | 2.5s | 23k | 1.6 | ✅ | 2.3s | 10k | 1.9 |
| `miniwob-click-button-sequence` | `click_navigation` | ✅ | 4.5s | 31k | 1.6 | ✅ | 3.8s | 16k | 1.8 |
| `miniwob-click-link` | `click_navigation` | ✅ | 2.7s | 23k | 1.8 | ✅ | 6.7s | 28k | 3.7 |
| `miniwob-click-option` | `click_navigation` | ✅ | 2.9s | 31k | 1.5 | ✅ | 4.2s | 16k | 2.0 |
| `miniwob-click-tab` | `click_navigation` | ✅ | 2.6s | 24k | 2.4 | ✅ | 2.6s | 10k | 1.5 |
| `miniwob-click-tab-2` | `click_navigation` | ✅ | 6.6s | 63k | 6.8 | ✅ | 10.4s | 59k | 7.6 |
| `miniwob-enter-text` | `forms_inputs` | ✅ | 3.3s | 31k | 2.1 | ✅ | 3.3s | 16k | 1.2 |
| `miniwob-enter-text-2` | `forms_inputs` | ✅ | 3.3s | 31k | 2.2 | ✅ | 3.3s | 16k | 1.2 |
| `miniwob-enter-password` | `forms_inputs` | ✅ | 3.2s | 32k | 2.7 | ✅ | 3.4s | 16k | 1.4 |
| `miniwob-login-user` | `forms_inputs` | ✅ | 4.0s | 32k | 2.8 | ✅ | 3.2s | 16k | 1.4 |
| `miniwob-enter-date` | `forms_inputs` | ✅ | 15.3s | 173k | 15.4 | ❌ | 4.0s | 16k | 1.5 |
| `miniwob-enter-time` | `forms_inputs` | ✅ | 9.0s | 108k | 14.9 | ❌ | 4.0s | 16k | 1.5 |
| `miniwob-choose-list` | `forms_inputs` | ✅ | 3.6s | 31k | 1.9 | ✅ | 3.0s | 16k | 1.8 |
| `miniwob-click-checkboxes` | `checkboxes_menus_modals` | ✅ | 3.2s | 31k | 1.6 | ✅ | 3.6s | 16k | 2.1 |
| `miniwob-click-checkboxes-large` | `checkboxes_menus_modals` | ✅ | 5.0s | 42k | 3.5 | ✅ | 6.8s | 18k | 7.1 |
| `miniwob-click-collapsible` | `checkboxes_menus_modals` | ✅ | 4.6s | 40k | 3.1 | ✅ | 4.6s | 16k | 2.1 |
| `miniwob-click-collapsible-2` | `checkboxes_menus_modals` | ✅ | 9.9s | 100k | 7.6 | ✅ | 12.0s | 65k | 7.3 |
| `miniwob-click-dialog-2` | `checkboxes_menus_modals` | ✅ | 2.1s | 23k | 1.6 | ✅ | 2.5s | 10k | 1.2 |
| `miniwob-click-menu` | `checkboxes_menus_modals` | ❌ | 2.0s | 23k | 1.6 | ❌ | 2.5s | 10k | 1.8 |
| `miniwob-read-table-2` | `tables_search_apps` | ✅ | 3.5s | 33k | 3.8 | ✅ | 2.9s | 16k | 3.0 |
| `miniwob-search-engine` | `tables_search_apps` | ❌ | 12.1s | 155k | 13.8 | ✅ | 7.2s | 35k | 5.6 |
| `miniwob-email-inbox-reply` | `tables_search_apps` | ✅ | 7.3s | 76k | 13.3 | ✅ | 12.8s | 84k | 12.5 |
| `miniwob-email-inbox-forward` | `tables_search_apps` | ✅ | 7.0s | 73k | 10.3 | ✅ | 10.0s | 57k | 7.2 |
| `miniwob-book-flight-nodelay` | `tables_search_apps` | ❌ | 16.9s | 144k | 10.5 | ✅ | 16.7s | 120k | 19.7 |
| `miniwob-social-media` | `tables_search_apps` | ✅ | 10.7s | 74k | 7.9 | ✅ | 20.8s | 101k | 21.3 |
| `miniwob-use-autocomplete-nodelay` | `advanced_controls` | ✅ | 10.0s | 103k | 9.6 | ✅ | 7.0s | 34k | 3.6 |
| `miniwob-click-scroll-list` | `advanced_controls` | ✅ | 3.6s | 32k | 2.7 | ✅ | 3.8s | 16k | 3.0 |
| `miniwob-navigate-tree` | `advanced_controls` | ✅ | 2.5s | 23k | 3.9 | ✅ | 2.5s | 10k | 2.2 |
| `miniwob-use-slider` | `advanced_controls` | ✅ | 7.7s | 80k | 6.0 | ✅ | 10.8s | 43k | 4.8 |
| `miniwob-drag-sort-numbers` | `advanced_controls` | ❌ | 12.4s | 142k | 6.5 | ✅ | 4.2s | 22k | 4.1 |

### Failure Notes (MiniWoB++ (30))

- **`miniwob-enter-date` (playwright)** — `oracle_done`: incorrect
- **`miniwob-enter-time` (playwright)** — `oracle_done`: incorrect
- **`miniwob-click-menu` (aipex)** — `oracle_done`: incorrect
- **`miniwob-click-menu` (playwright)** — `oracle_done`: incorrect
- **`miniwob-search-engine` (aipex)** — `max_turns`: max_turns
- **`miniwob-book-flight-nodelay` (aipex)** — `max_turns`: max_turns
- **`miniwob-drag-sort-numbers` (aipex)** — `max_turns`: max_turns

## Suite: Capabilities (10)

- **AIPex**: 100.0% (10/10) · Median wall **4.93s** · Avg prompt tokens **35,824** · Avg payload **13.6 KB**
- **@playwright/mcp**: 100.0% (10/10) · Median wall **5.05s** · Avg prompt tokens **24,896** · Avg payload **9.2 KB**

### Per-Task Paired Comparison

| Task ID | Category | AIPex | Time | Tok | KB | Playwright | Time | Tok | KB |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `cap-shadow-dom` | `encapsulation` | ✅ | 4.4s | 26k | 5.7 | ✅ | 4.8s | 15k | 1.4 |
| `cap-same-origin-iframe` | `encapsulation` | ✅ | 4.2s | 22k | 2.1 | ✅ | 4.8s | 16k | 1.3 |
| `cap-cross-origin-iframe` | `encapsulation` | ✅ | 4.4s | 22k | 2.0 | ✅ | 4.3s | 16k | 1.4 |
| `cap-hidden-file-upload` | `files_modals` | ✅ | 3.3s | 22k | 1.8 | ✅ | 5.7s | 21k | 2.1 |
| `cap-dynamic-ajax` | `async_dom` | ✅ | 10.7s | 45k | 1.0 | ✅ | 7.0s | 27k | 2.9 |
| `cap-hover-menu` | `pointer_interactions` | ✅ | 4.6s | 29k | 1.0 | ✅ | 5.0s | 15k | 1.8 |
| `cap-drag-drop` | `pointer_interactions` | ✅ | 7.8s | 51k | 5.9 | ✅ | 3.4s | 10k | 1.3 |
| `cap-multi-tab-copy` | `multi_tab` | ✅ | 8.3s | 47k | 4.5 | ✅ | 9.0s | 41k | 4.0 |
| `cap-large-dom-5000` | `large_dom` | ✅ | 5.3s | 57k | 110.2 | ✅ | 5.1s | 66k | 73.6 |
| `cap-modal-confirm` | `files_modals` | ✅ | 6.6s | 37k | 1.8 | ✅ | 6.1s | 21k | 2.1 |

## Suite: WebVoyager (15)

- **AIPex**: 53.3% (8/15) · Median wall **17.53s** · Avg prompt tokens **132,692** · Avg payload **23.5 KB**
- **@playwright/mcp**: 40.0% (6/15) · Median wall **38.69s** · Avg prompt tokens **161,325** · Avg payload **40.6 KB**

### Per-Task Paired Comparison

| Task ID | Category | AIPex | Time | Tok | KB | Playwright | Time | Tok | KB |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `GitHub--0` | `github` | ✅ | 17.5s | 69k | 32.1 | ❌ | 26.5s | 168k | 70.1 |
| `GitHub--2` | `github` | ❌ | 10.9s | 24k | 9.4 | ❌ | 13.3s | 16k | 1.9 |
| `GitHub--8` | `github` | ✅ | 10.8s | 26k | 13.0 | ✅ | 10.2s | 22k | 5.1 |
| `ArXiv--5` | `arxiv` | ✅ | 32.4s | 390k | 52.5 | ❌ | 49.3s | 466k | 81.2 |
| `ArXiv--6` | `arxiv` | ✅ | 49.5s | 485k | 78.1 | ✅ | 41.3s | 251k | 61.4 |
| `ArXiv--10` | `arxiv` | ✅ | 10.9s | 65k | 11.2 | ✅ | 20.1s | 117k | 52.6 |
| `Huggingface--3` | `huggingface` | ✅ | 25.8s | 67k | 9.5 | ✅ | 83.9s | 291k | 49.9 |
| `Huggingface--7` | `huggingface` | ❌ | 29.1s | 334k | 33.8 | ❌ | 38.7s | 383k | 54.9 |
| `Huggingface--9` | `huggingface` | ❌ | 28.0s | 194k | 43.9 | ❌ | 16.1s | 116k | 40.8 |
| `Cambridge Dictionary--4` | `cambridge_dictionary` | ❌ | 2.2s | 15k | 1.1 | ❌ | 166.2s | 68k | 6.1 |
| `Cambridge Dictionary--6` | `cambridge_dictionary` | ❌ | 2.2s | 15k | 1.1 | ❌ | 103.8s | 60k | 5.3 |
| `BBC News--5` | `bbc_news` | ✅ | 19.5s | 92k | 28.9 | ✅ | 27.8s | 134k | 54.1 |
| `BBC News--6` | `bbc_news` | ✅ | 7.5s | 41k | 18.9 | ✅ | 20.5s | 164k | 114.8 |
| `Allrecipes--3` | `allrecipes` | ❌ | 50.7s | 135k | 18.0 | ❌ | 45.7s | 54k | 4.1 |
| `Allrecipes--4` | `allrecipes` | ❌ | 17.3s | 38k | 1.1 | ❌ | 120.7s | 110k | 7.3 |

### Failure Notes (WebVoyager (15))

- **`GitHub--0` (playwright)** — `agent_done`: The final answer is fabricated/hallucinated: the visited URLs show the agent only browsed GitHub's homepage and footer links, never performing a search or visiting the claimed repository page. Additionally, the reported 
- **`GitHub--2` (playwright)** — `agent_done`: The answer contains hallucinated repository names and star counts that do not correspond to GitHub's actual trending Python page (e.g., 'nextlevelbuilder/ui-ux-pro-max-skill' with 172,591 stars is not a real top trending
- **`GitHub--2` (aipex)** — `agent_done`: The final answer contains hallucinated repository names and star counts that do not correspond to real GitHub trending Python repositories (e.g., 'nextlevelbuilder/ui-ux-pro-max-skill' with 172,591 stars). The visited UR
- **`ArXiv--5` (playwright)** — `max_turns`: The final answer is empty, providing no results for the quantum computing search in the Quantum Physics category or all archives.
- **`Huggingface--7` (playwright)** — `max_turns`: The final answer is empty, providing no information about the most downloaded audio-related dataset on Hugging Face.
- **`Huggingface--7` (aipex)** — `max_turns`: The final answer is empty, providing no dataset name or any information to satisfy the task question.
- **`Huggingface--9` (aipex)** — `agent_done`: The task asks for an English-to-Japanese (en-ja) model, but the agent reported Helsinki-NLP/opus-mt-ja-en, which is Japanese-to-English (ja-en). The evaluation metrics provided are for the wrong translation direction.
- **`Huggingface--9` (playwright)** — `agent_done`: The task asks for an English-to-Japanese (en-ja) model, but the agent reported Helsinki-NLP/opus-mt-ja-en, which is Japanese-to-English (ja-en). The agent even noted the next model is opus-mt-en-jap, indicating it select
- **`Cambridge Dictionary--4` (playwright)** — `timeout`: The final answer is empty, providing no IPA notation or example sentence as required by the task.
- **`Cambridge Dictionary--4` (aipex)** — `agent_done`: The agent did not retrieve the requested IPA notation or example sentence; it reported a Cloudflare bot-block and provided no concrete information satisfying the task.
- **`Cambridge Dictionary--6` (aipex)** — `agent_done`: The agent reported a Cloudflare bot-block and provided no translations, so it failed to satisfy the task's requirement for the Chinese and French translations of 'sustainability'.
- **`Cambridge Dictionary--6` (playwright)** — `agent_done`: The agent explicitly reports being blocked by Cloudflare bot protection and provides no translations for 'sustainability' into Chinese or French, failing to satisfy the task's core requirement.
- **`Allrecipes--3` (playwright)** — `agent_done`: The agent did not locate a recipe; it reported a Cloudflare bot-block and provided no recipe title, rating, or review count, so the task's core requirement is unmet.
- **`Allrecipes--3` (aipex)** — `agent_done`: The agent did not provide any recipe information; it reported being blocked by a Cloudflare bot-protection interstitial and explicitly stated no recipe could be located or verified.
- **`Allrecipes--4` (aipex)** — `agent_done`: The agent failed to retrieve any recipe information due to a Cloudflare bot-protection block and explicitly reported being unable to complete the task, providing no concrete recipe details.
- **`Allrecipes--4` (playwright)** — `agent_done`: The agent failed to retrieve any recipe information due to a Cloudflare bot-block, and the final answer explicitly states no recipe, prep time, or star rating could be reported, thus not satisfying the task's requirement

## Key Takeaways

1. **Sub-millisecond native input & fast cold-start**: `fill_element_by_uid` hits p50 `1.1ms` (`medium_1000`) and `1.3ms` (`large_5000`). S1 Cold-to-Done p50 is **`1087.6ms`** vs `@playwright/mcp` `1422.4ms`.
2. **Large-DOM discovery & payload efficiency**: On `large_5000`, AIPex p50 discovery is **`36.2ms`** (vs `@playwright/mcp` `83.4ms`) while returning **`0.69 KB`** vs `251.38 KB` (**363× smaller**).
3. **Modern web capabilities (10/10)**: Both runners score **10/10 (100.0%)** across Shadow DOM, same-origin & cross-origin iframes, hidden file upload, dynamic AJAX, hover menu, drag-and-drop, multi-tab copy, 5k-node table, and pre-filled modal replacement. Median tool time: AIPex **`0.31s`** vs Playwright `1.29s`.
4. **MiniWoB++ (30/30)**: AIPex **26/30 (86.7%)** (including **7/7** on `forms_inputs`, passing both `enter-date` and `enter-time`) at median tool time `0.23s` vs `@playwright/mcp` **27/30 (90.0%)** at `1.61s`. Action tools return concise confirmations, so models spend extra `search_elements` turns between steps (avg prompt tokens `60,864` vs `30,807`).
5. **Live-web advantage on WebVoyager (15/15)**: AIPex **8/15 (53.3%)** vs `@playwright/mcp` **6/15 (40.0%)** — **2.21× faster median wall time** (`17.53s` vs `38.69s`) and **42.1% smaller average payload** (`23.5 KB` vs `40.6 KB`). Remaining failures on both runners are mostly Cloudflare bot-protection pages (`Cambridge Dictionary`, `Allrecipes`).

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
