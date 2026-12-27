
<p align="center"><a href="https://claudechrome.com"><img alt="AIPex Browser Automation" src="https://github.com/user-attachments/assets/039768c0-1765-4a98-b020-57955e4a224a" width="100%" />
</a></p>

<strong><p align="center">Your browser already works!</p></strong>


<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex-%E2%80%94%E2%80%94-tab-history-mana/iglkpadagfelcpmiidndgjgafpdifnke?hl=zh-CN&utm_source=ext_sidebar">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Install-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Chrome Web Store">
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Install-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons">
  </a>
</p>

<p align="center">
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <br>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/-7289DA?style=for-the-badge&logo=discord&logoColor=white" alt="Discord"></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/-000000?style=for-the-badge&logo=x&logoColor=white" alt="X/Twitter"></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="YouTube"></a>
  <br>
  <br>
  <a href="README.md">English</a> | <a href="README.zh-CN.md">中文</a> | <a href="README.de.md">Deutsch</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.ja.md">日本語</a> | <a href="README.ko.md">한국어</a> | <a href="README.pt.md">Português</a> | <a href="README.ru.md">Русский</a>
</p>

<!-- TODO: Add a hero GIF here showing the core automation flow -->
<!-- <p align="center">
  <img src="assets/demo.gif" alt="AIPex Demo" width="600">
</p> -->

---

**AIPex** — An open-source browser automation agent that lives in your existing browser.

- **Zero Migration**: No new browser to install. No new workflow to learn.
- **Open Source**: MIT licensed. Fully transparent, auditable, and extensible.
- **Privacy First (BYOK Mode)**: In BYOK mode, prompts and page snapshots go directly from your browser to your configured LLM endpoint (including local Ollama/vLLM), with conversation history stored locally in IndexedDB — no AIPex relay server. An optional hosted proxy (`claudechrome.com`) is available if you prefer zero-setup sign-in.
- **Agent Ready**: MCP, skills, and the built-in `browser-cli` share the same local browser runtime.

---

## Browser tools in 2.2.45

Open the **Select automation mode** menu (eye or moon icon) next to the chat input and choose **Tool set**. These options are in the [2.2.45 source build](DEVELOPMENT.md). If your store version is older, the menu may differ.

| Chat tool set | When to use it |
| --- | --- |
| **Lean · 15** (default) | Read a page, navigate, or fill a form. Use `read_page` for content and `search_elements` for controls and their IDs. |
| **Compact · 18** | Keep separate tools for tab switching, page content, metadata, and editor values. |
| **Full · 25** | Start with the full catalog for workflows that use skills, downloads, or highlighting regularly. |

Lean and Compact add tools on demand. Background Mode hides screenshots, so Lean normally starts with 14 tools there. If the agent keeps inspecting the same page, AIPex can suggest another action and temporarily hide a stalled tool.

In a [55-task comparison](benchmarks/README.md#comparing-aipex-tool-profiles), the updated 15-tool agent completed **49/55** tasks, up from **44/55**. Consecutive requests with the same tool and arguments fell from **55 to 11**. The 25-tool control completed **45/55**. This test covered tool selection and retry behavior. The Playwright comparison below comes from a separate run.

---

## Benchmark: AIPex MCP vs `@playwright/mcp`

> **55 paired tasks** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) + S1/S2 cold-start & warm-DOM latency micro-benchmarks. Identical DeepSeek agent (`deepseek-chat`, text-only mode) and runner-scrubbed blind judge (`deepseek-v4-pro`).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="AIPex MCP vs @playwright/mcp Benchmark — Completion, Speed &amp; Efficiency" width="100%" />
</p>

| Metric | AIPex MCP | `@playwright/mcp` | Delta |
| :--- | :---: | :---: | :--- |
| **Overall Completion (55 tasks)** | **90.9% (50/55)** · **4.43s** med · **0.58s** tool | 85.5% (47/55) · 5.43s med · 1.75s tool | **+5.5 pp · 1.23× faster med · 3.02× faster tool** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · **3.25s** med · **0.47s** tool | 90.0% (27/30) · 3.97s med · 1.63s tool | **+3.3 pp · 1.22× faster med · 3.50× faster tool** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · 15.69s med · **4.34s** tool | 66.7% (10/15) · **15.09s** med · 6.38s tool | **+13.3 pp · 1.47× faster tool** |
| **Capabilities (10)** | **100.0% (10/10)** · **0.47s** tool · **3.5 KB** | 100.0% (10/10) · 1.27s tool · 9.3 KB | **Tied 100% · 2.68× faster tool · 63% smaller** |
| **S1 Cold-Start (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× faster · 346× smaller** |
| **S2 Warm 5k DOM Discovery (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× faster · 363× smaller** |

> Full scripts, pinned datasets, fixtures, methodology & raw traces: **[`benchmarks/README.md`](benchmarks/README.md)** · **[`benchmarks/RESULTS.md`](benchmarks/RESULTS.md)** · **[`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md)** · **[`benchmarks/results/summary.csv`](benchmarks/results/summary.csv)**.
> *(Out of scope: cross-engine CI testing on Firefox/WebKit, `page.route` network mocking, HAR/trace capture, and parallel headless CI farms remain Playwright strengths.)*

---

## Why We Built This

Every browser automation tool asks you to:
- Install a separate browser (Dia/Comet)
- Pay monthly subscriptions (ChatGPT Atlas)
- Give up your browsing data

**We asked: why can't automation just run in the browser you already use?**

AIPex is the answer. Install the extension, bring your own API key, and automate anything — right where you already work.

---

## Why AIPex Is Fast

AIPex runs inside the browser you already use instead of streaming a remote browser or launching a separate automation profile.

- **Local-first control path**: agents talk to a local daemon over WebSocket, and the extension executes actions directly through browser APIs.
- **DOM snapshot before vision**: agents can search structured page snapshots with glob/grep patterns and act by stable element UIDs, avoiding slow screenshot loops for most tasks.
- **No browser migration cost**: your logged-in sessions, cookies, tabs, history, and extensions are already there.
- **Lower token and latency overhead**: text snapshots and targeted element operations are much cheaper than repeatedly sending full-page images.

---

## Quick Start

1. **Install** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex-%E2%80%94%E2%80%94-tab-history-mana/iglkpadagfelcpmiidndgjgafpdifnke?hl=zh-CN&utm_source=ext_sidebar) or [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa)
2. **Open** — Press AIPex icon
3. **Automate** — Type or speak what you want in natural language

### Use your own DeepSeek key (optional)

1. Open **Settings → AI Configuration** and turn on **BYOK**.
2. Choose **DeepSeek**, turn on **Enable**, and enter your [API key](https://platform.deepseek.com/api_keys). Select `deepseek-flash` or `deepseek-v4-pro` from **Presets**, or enter another [model ID](https://api-docs.deepseek.com/) that supports tool calling.
3. Click **Test Connection**, then **Save Settings**. Select the saved BYOK model in chat.
4. Open an article and try “Summarize the current page in three bullet points.”

---

## Use with AI Coding Agents (MCP)

AIPex now supports the [Model Context Protocol (MCP)](https://modelcontextprotocol.io), giving AI coding agents like Cursor, Claude Code, and VS Code Copilot direct control over your browser.

```
AI Agent ──stdio──▶ aipex-mcp-bridge ──WebSocket──▶ AIPex Extension ──▶ Browser
```

### Step 1: Configure your agent

**Cursor** (`.cursor/mcp.json`) · **Claude Desktop** (`claude_desktop_config.json`) · **Windsurf** (`mcp_config.json`):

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

**VS Code Copilot** (`.vscode/mcp.json`):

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

### Step 2: Connect the extension

1. Start your MCP client, then open AIPex **Settings → Connection → MCP WebSocket Bridge**
2. Set WebSocket URL to `ws://localhost:9223/extension`
3. Click **Connect**

MCP clients have their own tool setting. The [bridge in this repository](mcp-bridge/README.md#raw-cli) advertises **25 tools** by default. To request 15 or 18, set `AIPEX_TOOL_PROFILE` to `15` or `18` in the bridge process environment and restart the client. The 15-tool profile requires an extension that supports `read_page`. This setting controls tool discovery only.

---

## Use from the Terminal (`browser-cli`)

`browser-cli` has been merged into AIPex. It ships with `aipex-mcp-bridge` and talks to the same local daemon as MCP, so scripts, CI jobs, and coding agents can control your existing browser without a separate service.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

The lower-level `aipex-cli` is still available for raw tool calls, while `browser-cli` provides human-friendly command groups such as `tab`, `page`, `interact`, `download`, `intervention`, and `skill`.

---

## Skill

AIPex ships an **`aipex-browser`** skill — a ready-to-use skill package for agents that support the skill protocol (such as [Claude Code](https://claude.ai/code) and [OpenClaw](https://openclaw.dev)-compatible runtimes).

The skill covers the default 25-tool MCP catalog, parameter schemas, and common automation patterns.

See [`skill/SKILL.md`](skill/SKILL.md) for the full skill definition.

---

## Demos

### "I have 100 tabs open. Help."

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

### "Research this topic without leaving my browser"

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

### "Write a tweet for me"

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

### "Help me pass this exam"

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

---


## Roadmap?

- Page Understanding

  - [x] Accessbility Tree

  - [x] Optimised Dom

  - [ ] Vision

- Context Engineering

  - [x] Search-based Retrival

  - [x] Drop unused snapshot

  - [x] id-based operation

- Integration

  - [x] Cursor

  - [x] Claude Code

- Skills

  - [x] File system

  - [x] Script Execution

- [ ] Evaluation - [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

## Why debugger is necessary for browser automation?

---

## Contributing

We love contributions! See [DEVELOPMENT.md](DEVELOPMENT.md) for setup instructions.


## Contributors

<a href="https://github.com/buttercannfly/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=buttercannfly/AIPex" />
</a>

---

## Star History

[![Star History Chart](https://star-history.dera.page/svg?repos=AIPexStudio/AIPex&type=Date)](https://star-history.dera.page/#AIPexStudio/AIPex&type=Date)

---

## Related Open-Source Directories

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Curated AI, developer, productivity, and privacy Chrome extensions with automated CI health checks.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Curated autonomous and browser AI agents with automated CI quality checks.

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/buttercannfly/AIPex"><img src="https://img.shields.io/badge/GitHub-100000?logo=github&logoColor=white" alt="GitHub"></a>
  <a href="https://chromewebstore.google.com/detail/aipex-%E2%80%94%E2%80%94-tab-history-mana/iglkpadagfelcpmiidndgjgafpdifnke?hl=zh-CN&utm_source=ext_sidebar"><img src="https://img.shields.io/badge/Chrome-4285F4?logo=google-chrome&logoColor=white" alt="Chrome"></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-0078D4?logo=microsoft-edge&logoColor=white" alt="Edge"></a>
</p>
