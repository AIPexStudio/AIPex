<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — The AI agent inside your existing browser" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>Automate the browser you already use — open-source, DOM-first, and privacy-first.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Install-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Install from Chrome Web Store" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Install-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Install from Edge Add-ons" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="npm aipex-mcp-bridge version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="License: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> · <a href="#demos">Demos</a> · <a href="#benchmarks">Benchmarks</a> · <a href="#mcp-integration">MCP</a> · <a href="#cli--agent-skill">CLI &amp; Skill</a> · <a href="#tool-profiles-2245">Tool Profiles</a> · <a href="#how-aipex-compares">Compare</a>
</p>

---

## Why AIPex

Most browser automation tools ask you to install a separate browser, pay a recurring subscription, or hand over your browsing data. AIPex runs directly inside **Chrome** and **Edge** with your existing logins, cookies, tabs, and extensions.

| Pillar | What you get |
| :--- | :--- |
| **Zero Migration** | No new browser (Dia/Comet) or monthly lock-in (ChatGPT Atlas). Keep every tab, cookie, session, and extension right where it is. |
| **DOM-First Speed** | Searches structured page snapshots (`glob`/`grep`) and acts via stable element UIDs before falling back to vision — cutting token and latency overhead. |
| **Privacy-First (BYOK)** | In BYOK mode, prompts and page snapshots go directly from your browser to your configured LLM endpoint (OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq, or local Ollama/vLLM), with conversation history stored locally in IndexedDB — no AIPex relay server. An optional hosted proxy (`claudechrome.com`) is available for zero-setup sign-in. |
| **One Runtime, Every Interface** | The side panel, MCP server (`aipex-mcp-bridge`), terminal CLI (`browser-cli`), and agent skill (`aipex-browser`) all share the same local browser runtime. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="AIPex Architecture — Direct Side Panel and Shared Local MCP/CLI Daemon" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## Quick Start

1. **Install** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) or [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa).
2. **Open** — Click the AIPex icon in your browser toolbar.
3. **Automate** — Type or speak what you want in natural language.

<details open>
<summary><strong>Bring Your Own Key (Example: DeepSeek)</strong></summary>

1. Open **Settings → AI Configuration** and turn on **BYOK**.
2. Choose **DeepSeek**, turn on **Enable**, and enter your [API key](https://platform.deepseek.com/api_keys). Select `deepseek-flash` or `deepseek-v4-pro` from **Presets**, or enter another [model ID](https://api-docs.deepseek.com/) that supports tool calling.
3. Click **Test Connection**, then **Save Settings**. Select the saved BYOK model in chat.
4. Open an article and try *"Summarize the current page in three bullet points."*

</details>

---

## Demos

### "I have 100 tabs open. Help."

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>"Research this topic without leaving my browser"</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>"Write a tweet for me"</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>"Help me pass this exam"</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## Benchmarks

**AIPex MCP vs `@playwright/mcp`** across **55 paired tasks** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) plus S1/S2 cold-start and warm-DOM micro-benchmarks, using identical DeepSeek models (`deepseek-chat` text-only agent, runner-scrubbed `deepseek-v4-pro` blind judge).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="AIPex MCP vs @playwright/mcp Benchmark — Completion, Speed &amp; Efficiency" width="100%" />
</p>

| Suite | AIPex MCP | `@playwright/mcp` | Delta |
| :--- | :---: | :---: | :--- |
| **Overall (55 tasks)** | **90.9% (50/55)** · **4.43s** med · **0.58s** tool | 85.5% (47/55) · 5.43s med · 1.75s tool | **+5.5 pp · 1.23× faster med · 3.02× faster tool** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · **3.25s** med · **0.47s** tool | 90.0% (27/30) · 3.97s med · 1.63s tool | **+3.3 pp · 1.22× faster med · 3.50× faster tool** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · 15.69s med · **4.34s** tool | 66.7% (10/15) · **15.09s** med · 6.38s tool | **+13.3 pp · 1.47× faster tool** |
| **Capabilities (10)** | **100.0% (10/10)** · **0.47s** tool · **3.5 KB** | 100.0% (10/10) · 1.27s tool · 9.3 KB | **Tied 100% · 2.68× faster tool · 63% smaller** |
| **S1 Cold-Start (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× faster · 346× smaller** |
| **S2 Warm 5k DOM Discovery (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× faster · 363× smaller** |

> [!NOTE]
> Full scripts, pinned datasets, fixtures, methodology, and raw traces: [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> Cross-engine CI testing (Firefox/WebKit), `page.route` network mocking, HAR/trace capture, and parallel headless CI farms remain Playwright strengths and are outside this benchmark's scope.

---

## MCP Integration

Connect AI coding agents like Cursor, Claude Code, Claude Desktop, Windsurf, and VS Code Copilot to your real browser via the [Model Context Protocol (MCP)](https://modelcontextprotocol.io).

### Step 1: Register the MCP server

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

<details>
<summary><strong>VS Code Copilot (<code>.vscode/mcp.json</code>)</strong></summary>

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

</details>

### Step 2: Connect the extension

1. Start your MCP client, then open AIPex **Settings → Connection → MCP WebSocket Bridge**.
2. Set the WebSocket URL to `ws://localhost:9223/extension`.
3. Click **Connect**.

> [!TIP]
> The [MCP bridge](mcp-bridge/README.md#raw-cli) advertises **25 tools** by default. Set `AIPEX_TOOL_PROFILE` to `15` or `18` in the bridge environment and restart your client to advertise a smaller catalog (`15` requires an extension supporting `read_page`). This setting controls tool discovery only.

---

## CLI & Agent Skill

### Terminal CLI (`browser-cli`)

`browser-cli` ships with `aipex-mcp-bridge` and reuses the same local daemon as MCP — ideal for scripts, CI workflows, and coding agents.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

Command groups include `tab`, `page`, `interact`, `download`, `intervention`, and `skill`. The lower-level `aipex-cli` remains available for raw tool calls.

### Agent Skill (`aipex-browser`)

AIPex ships an **`aipex-browser`** skill package for agents that support the skill protocol (such as [Claude Code](https://claude.ai/code) and [OpenClaw](https://openclaw.dev)-compatible runtimes), covering the default 25-tool MCP catalog, parameter schemas, and common automation patterns.

See [`skill/SKILL.md`](skill/SKILL.md) for the full skill definition.

---

## Tool Profiles (2.2.45)

Open the **Select automation mode** menu (eye or moon icon) next to the chat input and choose **Tool set**. These options are available in the [2.2.45 source build](DEVELOPMENT.md); older store versions may differ.

| Chat tool set | When to use it |
| :--- | :--- |
| **Lean · 15** *(default)* | Read a page, navigate, or fill a form. Use `read_page` for content and `search_elements` for controls and their IDs. |
| **Compact · 18** | Keep separate tools for tab switching, page content, metadata, and editor values. |
| **Full · 25** | Start with the full catalog for workflows that use skills, downloads, or highlighting regularly. |

Lean and Compact add tools on demand. Background Mode hides screenshots, so Lean normally starts with 14 tools there. If the agent keeps inspecting the same page, AIPex can suggest another action and temporarily hide a stalled tool.

In a [55-task tool-profile comparison](benchmarks/README.md#comparing-aipex-tool-profiles), the updated 15-tool agent completed **49/55** tasks (up from **44/55**). Consecutive requests with the same tool and arguments fell from **55 to 11**. The 25-tool control completed **45/55**. This test measured tool selection and retry behavior in a separate run from the Playwright comparison above.

---

## How AIPex Compares

| Feature | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **Browser migration** | None | Required | Required | None |
| **Pricing** | Free (MIT) | Paid | Paid | Paid |
| **Open source** | Yes | No | No | No |
| **Privacy / BYOK** | Full (BYOK + local) | Partial | Partial | Partial |
| **MCP & CLI** | Built-in | No | No | No |

---

## Roadmap

- **Page Understanding**
  - [x] Accessibility tree
  - [x] Optimized DOM snapshot
  - [ ] Vision-assisted fallback
- **Context Engineering**
  - [x] Search-based retrieval (`glob` / `grep`)
  - [x] Unused snapshot pruning
  - [x] UID-based operations
  - [x] Adaptive tool profiles & retry guards
- **Integrations & Skills**
  - [x] Cursor, Claude Code & VS Code Copilot (MCP)
  - [x] Terminal CLI (`browser-cli`)
  - [x] Skills & script execution
- **Evaluation**
  - [x] MiniWoB++, WebVoyager & modern web capabilities benchmark
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## Contributing

Contributions are welcome! See [DEVELOPMENT.md](DEVELOPMENT.md) for local setup, builds, tests, and platform notes.

### Contributors

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="AIPex Contributors" />
</a>

### Star History

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## Related Open-Source Directories

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Curated AI, developer, productivity, and privacy Chrome extensions with automated CI health checks.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Curated autonomous and browser AI agents with automated CI quality checks.

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome Web Store" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="Website" /></a>
</p>
