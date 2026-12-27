# AIPex

> **你的下一个AI浏览器，何必需要迁移？**
>
> 开源、免费、隐私保护。直接在你现有的浏览器里跑。

<div align="right">
  <a href="README.md">English</a> | <a href="README.zh-CN.md">中文</a> | <a href="README.de.md">Deutsch</a> | <a href="README.es.md">Español</a> | <a href="README.fr.md">Français</a> | <a href="README.ja.md">日本語</a> | <a href="README.ko.md">한국어</a> | <a href="README.pt.md">Português</a> | <a href="README.ru.md">Русский</a>
</div>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex-%E2%80%94%E2%80%94-tab-history-mana/iglkpadagfelcpmiidndgjgafpdifnke?hl=zh-CN&utm_source=ext_sidebar">
    <img src="https://img.shields.io/badge/Chrome%20应用商店-安装-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Chrome Web Store">
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20加载项-安装-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons">
  </a>
</p>

<p align="center">
  <a href="https://github.com/buttercannfly/AIPex"><img src="https://img.shields.io/github/stars/buttercannfly/AIPex?style=social" alt="GitHub stars"></a>
  <a href="https://github.com/buttercannfly/AIPex"><img src="https://img.shields.io/github/forks/buttercannfly/AIPex?style=social" alt="GitHub forks"></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
</p>

<!-- TODO: 添加一个展示核心自动化流程的 Hero GIF -->
<!-- <p align="center">
  <img src="assets/demo.gif" alt="AIPex Demo" width="600">
</p> -->

---

**AIPex** — 一个生活在你现有浏览器中的开源浏览器代理。

- **零迁移成本**：无需安装新浏览器。无需学习新工作流。
- **完全开源**：MIT 协议。完全透明、可审计、可自由扩展。
- **隐私优先**：数据不离开本地。支持自带密钥 (BYOK)。
- **Agent 友好**：MCP、skill 和内置的 `browser-cli` 共用同一个本地浏览器运行时。

---

## 基准评测：AIPex MCP vs `@playwright/mcp`

> **55 道配对任务**（[MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · 现代 Web 能力 10）+ S1/S2 冷启动与大 DOM 原语微基准。双方使用完全相同的 DeepSeek 模型（`deepseek-chat` 纯文本函数调用，`deepseek-v4-pro` 脱敏盲审裁判）。

<p align="center">
  <img src="benchmarks/results/charts/overview-comparison.svg" alt="AIPex MCP vs @playwright/mcp 评测总览" width="100%" />
</p>

| 维度 | AIPex MCP | `@playwright/mcp` | 对比 |
| :--- | :---: | :---: | :--- |
| **总完成率（55 题）** | **80.0% (44/55)** | 78.2% (43/55) | **+1.8 pp** |
| **WebVoyager 真实网页（15）** | **53.3% (8/15)** · **17.53s** · **23.5 KB** | 40.0% (6/15) · 38.69s · 40.6 KB | **+13.3 pp · 快 2.21× · 体积小 42%** |
| **现代 Web 能力（10）** | **100.0% (10/10)** · 工具 **0.31s** | 100.0% (10/10) · 工具 1.29s | **打平满分 · 工具快 4.16×** |
| **MiniWoB++（30）** | 86.7% (26/30) · 工具 **0.23s** | **90.0% (27/30)** · 工具 1.61s | **`forms_inputs` 7/7 · 工具快 7.0×** |
| **S1 冷启动 5k 节点（p50）** | **1.09s** · **0.69 KB** | 1.42s · 239.7 KB | **快 1.31× · 体积小 346×** |
| **S2 热态 5k 节点发现（p50）** | **36.2ms** · 填充 **1.3ms** · **0.69 KB** | 83.4ms · — · 251.4 KB | **快 2.30× · 体积小 363×** |

<p align="center">
  <img src="benchmarks/results/charts/pass-rate-comparison.svg" alt="任务完成率对比" width="100%" />
</p>
<p align="center">
  <img src="benchmarks/results/charts/speed-comparison.svg" alt="速度对比" width="100%" />
</p>
<p align="center">
  <img src="benchmarks/results/charts/efficiency-comparison.svg" alt="效率对比" width="100%" />
</p>

> 完整测试脚本、数据集清单、夹具、实验方法论与原始数据：**[`benchmarks/README.md`](benchmarks/README.md)** · **[`benchmarks/RESULTS.md`](benchmarks/RESULTS.md)** · **[`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md)** · **[`benchmarks/results/summary.csv`](benchmarks/results/summary.csv)**。
> *（边界说明：多引擎 Firefox/WebKit、网络 Mock `page.route`、HAR/Trace 抓取及高并发无头 CI 测试场仍是 Playwright 的优势场景，不在本基准范围。）*

---

## 我们为什么做这个？

市面上的浏览器自动化工具都在要求你：
- 安装一个独立浏览器（Dia/Comet）
- 支付每月订阅费（ChatGPT Atlas）
- 交出你的浏览数据

**我们问自己：为什么自动化不能直接在你已有的浏览器里跑？**

AIPex 就是答案。安装扩展，输入你自己的 API Key，然后直接开始自动化——就在你日常工作的地方。

---

## 为什么 AIPex 更快

AIPex 直接运行在你已经使用的浏览器里，不需要远程串流浏览器，也不需要启动一套新的自动化浏览器环境。

- **本地优先链路**：agent 通过本地 WebSocket daemon 调用扩展，扩展直接使用浏览器 API 执行动作。
- **先 DOM、后视觉**：agent 可以用 glob/grep 搜索结构化页面快照，再通过稳定的元素 UID 操作页面，大多数任务不需要反复截图。
- **没有迁移成本**：登录态、Cookie、标签页、历史记录和扩展都在原浏览器里。
- **更低 token 与延迟开销**：文本快照和定向元素操作通常比整页图片往返更便宜、更快。

---

## 快速开始

1. **安装** — [Chrome 应用商店](https://chromewebstore.google.com/detail/aipex-%E2%80%94%E2%80%94-tab-history-mana/iglkpadagfelcpmiidndgjgafpdifnke?hl=zh-CN&utm_source=ext_sidebar) 或 [Edge 加载项](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa)
2. **打开** — 点击 AIPex 图标
3. **自动化** — 用自然语言说出你想做的事

---

## 与 AI 编程助手集成（MCP）

AIPex 现已支持 [模型上下文协议（MCP）](https://modelcontextprotocol.io)，让 Cursor、Claude Code、VS Code Copilot 等 AI 助手能够直接控制你的浏览器。

```
AI Agent ──stdio──▶ aipex-mcp-bridge ──WebSocket──▶ AIPex Extension ──▶ Browser
```

### 第一步：配置你的 AI 工具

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

### 第二步：连接扩展程序

1. 打开 Chrome → 点击 AIPex 图标 → **选项**
2. 将 WebSocket URL 设置为 `ws://localhost:9223/extension`
3. 点击 **连接**

你的 AI 助手现在可以通过 MCP 使用 30+ 个浏览器自动化工具。更多配置详见 [mcp-bridge/README.md](mcp-bridge/README.md)。

---

## 在终端使用 (`browser-cli`)

`browser-cli` 已合并进 AIPex，并随 `aipex-mcp-bridge` 一起发布。它复用 MCP 的本地 daemon，因此脚本、CI 和编程 agent 都可以直接控制你已有的浏览器。

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

底层的 `aipex-cli` 仍然保留，用于原始 tool 调用；`browser-cli` 则提供更适合人和 agent 使用的命令分组，例如 `tab`、`page`、`interact`、`download`、`intervention` 和 `skill`。

---

## Skill

AIPex 提供了一个 **`aipex-browser`** skill —— 供支持 skill 协议的 agent（如 [Claude Code](https://claude.ai/code) 及兼容 [OpenClaw](https://openclaw.dev) 的运行时）使用的即开即用自动化技能包。

该 skill 内置了工具使用策略、所有 30+ 浏览器工具的完整参数 schema，以及常用自动化模式，让 agent 无需自行摸索即可高效控制浏览器。

详见 [`skill/SKILL.md`](skill/SKILL.md)。

---

## 演示

### "我开了100个标签页，救命"

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

### "帮我研究这个主题，不用离开浏览器"

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

### "帮我发一条推文"

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

### "帮我通过这个考试"

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

---

## AIPex 和其他产品对比

*既然你已有的浏览器就能自动化，为什么还要安装新浏览器？*

| 特性 | AIPex | ChatGPT Atlas | Dia/Comet | Manus |
|------|-------|---------------|-----------|-------|
| **浏览器迁移** | 无需 | 需要 | 需要 | 无需 |
| **价格** | 免费 | 付费 | 付费 | 付费 |
| **开源** | 是 | 否 | 否 | 否 |
| **隐私保护** | 完全 | 部分 | 部分 | 部分 |
| **自带密钥** | 支持 | 不支持 | 不支持 | 不支持 |

---

## 贡献代码

我们欢迎贡献！查看 [DEVELOPMENT.md](DEVELOPMENT.md) 了解开发设置。

---

## 贡献者

<a href="https://github.com/buttercannfly/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=buttercannfly/AIPex" />
</a>

---

## Star 历史

[![Star History Chart](https://star-history.dera.page/svg?repos=buttercannfly/AIPex&type=Date)](https://star-history.dera.page/#buttercannfly/AIPex&type=Date)

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/buttercannfly/AIPex"><img src="https://img.shields.io/badge/GitHub-100000?logo=github&logoColor=white" alt="GitHub"></a>
  <a href="https://chromewebstore.google.com/detail/aipex-%E2%80%94%E2%80%94-tab-history-mana/iglkpadagfelcpmiidndgjgafpdifnke?hl=zh-CN&utm_source=ext_sidebar"><img src="https://img.shields.io/badge/Chrome-4285F4?logo=google-chrome&logoColor=white" alt="Chrome"></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-0078D4?logo=microsoft-edge&logoColor=white" alt="Edge"></a>
</p>
