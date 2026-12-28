<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — 直接在你现有浏览器里运行的 AI 代理" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>直接在你现有的浏览器里运行开源 AI 代理——零迁移、DOM 优先、隐私可控。</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20应用商店-安装-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Chrome 应用商店安装" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20加载项-安装-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Edge 加载项安装" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="npm aipex-mcp-bridge 版本" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="License: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>中文</strong> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#演示">演示</a> · <a href="#基准评测">基准评测</a> · <a href="#mcp-集成">MCP</a> · <a href="#cli-与-skill">CLI 与 Skill</a> · <a href="#工具集配置2245">工具集</a> · <a href="#产品对比">对比</a>
</p>

---

## 为什么选择 AIPex

市面上大多数浏览器自动化工具都要求你安装独立浏览器、支付月费订阅，或交出浏览数据。AIPex 直接运行在你日常使用的 **Chrome** 和 **Edge** 中，完整保留已有登录态、Cookie、标签页与扩展。

| 核心优势 | 你将获得 |
| :--- | :--- |
| **零迁移成本** | 无需安装独立浏览器（Dia/Comet），无需订阅月费（ChatGPT Atlas），保留现有全部标签页、登录态与扩展。 |
| **DOM 优先极速执行** | 先用 `glob`/`grep` 检索结构化页面快照并通过稳定元素 UID 操作，必要时再回退到视觉方案，大幅降低 token 与延迟。 |
| **隐私优先（BYOK）** | 开启自带密钥（BYOK）后，对话与页面快照直接从浏览器发往你自配的模型端点（OpenAI、Anthropic、Google、DeepSeek、OpenRouter、Groq 或本地 Ollama/vLLM），会话历史仅存本地 IndexedDB，不经 AIPex 中转服务器。也提供可选托管代理（`claudechrome.com`）方便零配置登录体验。 |
| **一套运行时，全端共用** | 侧边栏对话、MCP 服务（`aipex-mcp-bridge`）、终端 CLI（`browser-cli`）与 Agent Skill（`aipex-browser`）共用同一个本地浏览器运行时。 |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="AIPex 架构图 — 侧边栏直连与共享本地 MCP/CLI 守护进程" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## 快速开始

1. **安装** — [Chrome 应用商店](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) 或 [Edge 加载项](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa)。
2. **打开** — 点击浏览器工具栏中的 AIPex 图标。
3. **自动化** — 用自然语言输入或语音说出你想做的事。

<details open>
<summary><strong>使用自己的密钥（示例：DeepSeek）</strong></summary>

1. 打开 **设置 → AI 配置**，开启 **BYOK**。
2. 选择 **DeepSeek**，打开 **启用** 开关，填写 [API 密钥](https://platform.deepseek.com/api_keys)。可从 **预设模型** 中选择 `deepseek-flash` 或 `deepseek-v4-pro`，也可直接输入其他支持工具调用的[模型 ID](https://api-docs.deepseek.com/)。
3. 点击 **测试连接**，再点击 **保存设置**。在聊天框的模型菜单中选中刚保存的 BYOK 模型。
4. 打开一篇文章，试着输入 *"请用三条要点总结当前页面。"*

</details>

---

## 演示

### "我开了 100 个标签页，救命"

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>"帮我研究这个主题，不用离开浏览器"</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>"帮我发一条推文"</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>"帮我通过这个考试"</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## 基准评测

**AIPex MCP vs `@playwright/mcp`**：在 **55 道配对任务**（[MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · 现代 Web 能力 10）及 S1/S2 冷启动与大 DOM 原语微基准下，双方使用完全相同的 DeepSeek 模型（`deepseek-chat` 纯文本函数调用，`deepseek-v4-pro` 脱敏盲审裁判）。

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="AIPex MCP vs @playwright/mcp 评测总览（完成率、速度、效率）" width="100%" />
</p>

| 维度 | AIPex MCP | `@playwright/mcp` | 对比 |
| :--- | :---: | :---: | :--- |
| **总完成率（55 题）** | **90.9% (50/55)** · 中位 **4.43s** · 工具 **0.58s** | 85.5% (47/55) · 中位 5.43s · 工具 1.75s | **+5.5 pp · 中位快 1.23× · 工具快 3.02×** |
| **MiniWoB++（30）** | **93.3% (28/30)** · 中位 **3.25s** · 工具 **0.47s** | 90.0% (27/30) · 中位 3.97s · 工具 1.63s | **+3.3 pp · 中位快 1.22× · 工具快 3.50×** |
| **WebVoyager 真实网页（15）** | **80.0% (12/15)** · 中位 15.69s · 工具 **4.34s** | 66.7% (10/15) · 中位 **15.09s** · 工具 6.38s | **+13.3 pp · 工具快 1.47×** |
| **现代 Web 能力（10）** | **100.0% (10/10)** · 工具 **0.47s** · **3.5 KB** | 100.0% (10/10) · 工具 1.27s · 9.3 KB | **打平满分 · 工具快 2.68× · 体积小 63%** |
| **S1 冷启动 5k 节点（p50）** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **快 1.25× · 体积小 346×** |
| **S2 热态 5k 节点发现（p50）** | **32.8ms** · 填充 **1.3ms** · 点击 **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **快 2.05× · 体积小 363×** |

> [!NOTE]
> 完整测试脚本、固定数据集清单、夹具、实验方法论与原始数据：[`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv)。
> 多引擎 Firefox/WebKit、网络 Mock `page.route`、HAR/Trace 抓取及高并发无头 CI 测试场仍是 Playwright 的优势场景，不在本基准范围内。

---

## MCP 集成

通过 [模型上下文协议（MCP）](https://modelcontextprotocol.io)，让 Cursor、Claude Code、Claude Desktop、Windsurf 和 VS Code Copilot 直接控制你真实的浏览器。

### 第一步：注册 MCP 服务

**Cursor** (`.cursor/mcp.json`) · **Claude Desktop** (`claude_desktop_config.json`) · **Windsurf** (`mcp_config.json`)：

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

**Claude Code**：

```bash
claude mcp add aipex-browser -- npx -y aipex-mcp-bridge
```

<details>
<summary><strong>VS Code Copilot（<code>.vscode/mcp.json</code>）</strong></summary>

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

### 第二步：连接扩展程序

1. 启动 MCP 客户端，再打开 AIPex **设置 → 连接 → MCP WebSocket Bridge**。
2. 将 WebSocket URL 设置为 `ws://localhost:9223/extension`。
3. 点击 **Connect**（连接）。

> [!TIP]
> [仓库中的桥接程序](mcp-bridge/README.md#raw-cli) 默认列出 **25 项工具**。如需改用 15 或 18 项，在桥接进程的环境变量中将 `AIPEX_TOOL_PROFILE` 设为 `15` 或 `18`，然后重启客户端（15 项配置需要支持 `read_page` 的扩展版本）。这个设置只影响工具发现，不限制调用权限。

---

## CLI 与 Skill

### 终端 CLI（`browser-cli`）

`browser-cli` 随 `aipex-mcp-bridge` 一起发布，复用 MCP 的同一本地守护进程，适合脚本、CI 流程与编程 Agent 直接控制现有浏览器。

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

命令分组包括 `tab`、`page`、`interact`、`download`、`intervention` 和 `skill`。底层的 `aipex-cli` 仍保留用于原始工具调用。

### Agent Skill（`aipex-browser`）

AIPex 提供即开即用的 **`aipex-browser`** 技能包，适用于支持 skill 协议的 Agent（如 [Claude Code](https://claude.ai/code) 及兼容 [OpenClaw](https://openclaw.dev) 的运行时），涵盖默认 25 项 MCP 工具、参数格式与常用自动化模式。

详见 [`skill/SKILL.md`](skill/SKILL.md)。

---

## 工具集配置（2.2.45）

在聊天输入框旁打开 **选择自动化模式** 菜单（眼睛或月亮图标），找到 **工具集**。以下说明适用于 [2.2.45 源码构建版](DEVELOPMENT.md)；如果商店安装的版本较早，菜单可能有所不同。

| 聊天工具集 | 适用场景 |
| :--- | :--- |
| **精简 · 15 项** *(默认)* | 阅读网页、导航和填表。用 `read_page` 读取正文，用 `search_elements` 查找可操作控件及其 ID。 |
| **兼容 · 18 项** | 需要分别调用切换标签页、提取页面内容、读取元数据和读取编辑器内容的工具。 |
| **完整 · 25 项** | 经常使用技能、下载图片或高亮页面内容，希望一开始就能选择这些工具。 |

精简和兼容模式会按需增加工具。后台模式关闭截图，因此精简模式通常从 14 项开始。如果模型在同一页面反复探查，AIPex 会提示换一种操作，必要时临时隐藏反复调用的工具。

在 [55 题工具选择复测](benchmarks/README.md#comparing-aipex-tool-profiles) 中，15 项版由 **44/55** 提升到 **49/55**，相邻两次工具名和参数都相同的请求从 **55 次降至 11 次**。同期 25 项对照组通过 **45/55**。这轮测试覆盖工具选择和重试策略，上方与 Playwright 的对比来自另一次独立测试。

---

## 产品对比

| 特性 | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **浏览器迁移** | 无需 | 需要 | 需要 | 无需 |
| **价格** | 免费（MIT） | 付费 | 付费 | 付费 |
| **开源** | 是 | 否 | 否 | 否 |
| **隐私保护 / BYOK** | 完全（BYOK + 本地） | 部分 | 部分 | 部分 |
| **MCP 与 CLI** | 内置支持 | 不支持 | 不支持 | 不支持 |

---

## 路线图

- **页面理解**
  - [x] 无障碍树（Accessibility Tree）
  - [x] 优化后的 DOM 快照
  - [ ] 视觉辅助回退
- **上下文工程**
  - [x] 基于搜索的检索（`glob` / `grep`）
  - [x] 冗余快照自动裁剪
  - [x] 基于 UID 的稳定元素操作
  - [x] 自适应工具集与重试保护
- **生态集成与技能**
  - [x] Cursor、Claude Code 与 VS Code Copilot（MCP）
  - [x] 终端 CLI（`browser-cli`）
  - [x] Skills 与脚本执行
- **基准评测**
  - [x] MiniWoB++、WebVoyager 与现代 Web 能力评测
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## 参与贡献

欢迎提交 PR 与反馈！查看 [DEVELOPMENT.md](DEVELOPMENT.md) 了解本地开发环境配置、构建、测试与跨平台说明。

### 贡献者

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="AIPex 贡献者" />
</a>

### Star 历史

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## 相关开源目录

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — 精选 AI、开发、效率与隐私类 Chrome 扩展，附自动 CI 健康检查。
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — 精选自主与浏览器 AI Agent，附自动 CI 质量检查。

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome 应用商店" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge 加载项" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="官网" /></a>
</p>
