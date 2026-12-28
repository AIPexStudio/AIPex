<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — 既存のブラウザ内で動く AI エージェント" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>いま使っているブラウザをそのまま自動化 — オープンソース・DOM 優先・プライバシー重視。</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-インストール-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Chrome Web Store からインストール" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-インストール-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons からインストール" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="npm aipex-mcp-bridge バージョン" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="License: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <strong>日本語</strong> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#クイックスタート">クイックスタート</a> · <a href="#デモ">デモ</a> · <a href="#ベンチマーク">ベンチマーク</a> · <a href="#mcp-連携">MCP</a> · <a href="#cli--agent-skill">CLI &amp; Skill</a> · <a href="#ツールプロファイル2245">ツールプロファイル</a> · <a href="#比較">比較</a>
</p>

---

## AIPex を選ぶ理由

多くのブラウザ自動化ツールは、別のブラウザのインストール・月額課金・閲覧データの提供を求めます。AIPex は普段使っている **Chrome** と **Edge** の中で動作し、ログイン状態・Cookie・タブ・拡張機能をそのまま維持します。

| 強み | 特徴 |
| :--- | :--- |
| **移行コストゼロ** | 新しいブラウザ（Dia/Comet）や月額契約（ChatGPT Atlas）は不要。既存のタブやセッションをそのまま活用できます。 |
| **DOM 優先の高速動作** | 構造化されたページスナップショットを `glob`/`grep` で検索し、安定した要素 UID で操作。画像解析への依存を減らし、トークンと遅延を削減します。 |
| **プライバシー重視（BYOK）** | BYOK モードでは、プロンプトとスナップショットはブラウザから指定の LLM エンドポイント（OpenAI・Anthropic・Google・DeepSeek・OpenRouter・Groq・ローカル Ollama/vLLM）へ直接送信され、履歴は IndexedDB にローカル保存されます。設定不要で使える任意のホストプロキシ（`claudechrome.com`）も利用可能です。 |
| **1 つのランタイム** | サイドパネル・MCP サーバー（`aipex-mcp-bridge`）・CLI（`browser-cli`）・Agent Skill（`aipex-browser`）が同一のローカルランタイムを共有します。 |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="AIPex アーキテクチャ — サイドパネル直結と共有ローカル MCP/CLI デーモン" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## クイックスタート

1. **インストール** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) または [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa)
2. **開く** — ツールバーの AIPex アイコンをクリック
3. **自動化** — やりたいことを自然言語で入力または音声指示

<details open>
<summary><strong>自分の API キーを使う（例：DeepSeek）</strong></summary>

1. **Settings → AI Configuration** を開き、**BYOK** をオンにします。
2. **DeepSeek** を選んで **Enable** をオンにし、[API キー](https://platform.deepseek.com/api_keys) を入力します。**Presets** から `deepseek-flash` / `deepseek-v4-pro` を選ぶか、ツール呼び出し対応の[モデル ID](https://api-docs.deepseek.com/) を入力します。
3. **Test Connection** → **Save Settings** をクリックし、チャット画面で保存した BYOK モデルを選びます。
4. 記事を開き、*「現在のページを 3 点で要約してください。」* と試してみてください。

</details>

---

## デモ

### 「100 個のタブが開いています。助けて。」

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>「ブラウザを離れずにこのトピックを調査する」</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>「私のためにツイートを書いて」</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>「この試験に合格するのを手伝って」</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## ベンチマーク

**AIPex MCP vs `@playwright/mcp`**：**55 のペア課題**（[MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10）と S1/S2 コールドスタート・ウォーム DOM マイクロベンチマーク。同一の DeepSeek モデル（`deepseek-chat` テキストのみ・`deepseek-v4-pro` 匿名ブラインド判定）を使用。

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="AIPex MCP vs @playwright/mcp ベンチマーク — 完了率・速度・効率" width="100%" />
</p>

| スイート | AIPex MCP | `@playwright/mcp` | 差分 |
| :--- | :---: | :---: | :--- |
| **全体（55 課題）** | **90.9% (50/55)** · 中央値 **4.43s** · ツール **0.58s** | 85.5% (47/55) · 中央値 5.43s · ツール 1.75s | **+5.5 pp · 中央値 1.23× 高速 · ツール 3.02× 高速** |
| **MiniWoB++（30）** | **93.3% (28/30)** · 中央値 **3.25s** · ツール **0.47s** | 90.0% (27/30) · 中央値 3.97s · ツール 1.63s | **+3.3 pp · 中央値 1.22× 高速 · ツール 3.50× 高速** |
| **WebVoyager 実サイト（15）** | **80.0% (12/15)** · 中央値 15.69s · ツール **4.34s** | 66.7% (10/15) · 中央値 **15.09s** · ツール 6.38s | **+13.3 pp · ツール 1.47× 高速** |
| **Capabilities（10）** | **100.0% (10/10)** · ツール **0.47s** · **3.5 KB** | 100.0% (10/10) · ツール 1.27s · 9.3 KB | **100% 引き分け · ツール 2.68× 高速 · 63% 軽量** |
| **S1 コールドスタート（5k DOM, p50）** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× 高速 · 346× 軽量** |
| **S2 ウォーム 5k DOM 探索（p50）** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× 高速 · 363× 軽量** |

> [!NOTE]
> スクリプト・固定データセット・手法・生ログ：[`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv)。
> マルチエンジン CI（Firefox/WebKit）・`page.route` モック・HAR/trace・並列ヘッドレス CI は引き続き Playwright の強みであり、本ベンチマークの対象外です。

---

## MCP 連携

[Model Context Protocol（MCP）](https://modelcontextprotocol.io) を通じて、Cursor・Claude Code・Claude Desktop・Windsurf・VS Code Copilot から普段のブラウザを直接操作できます。

### ステップ 1：MCP サーバーを登録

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

### ステップ 2：拡張機能を接続

1. MCP クライアントを起動し、AIPex の **Settings → Connection → MCP WebSocket Bridge** を開きます。
2. WebSocket URL に `ws://localhost:9223/extension` を設定します。
3. **Connect** をクリックします。

> [!TIP]
> [MCP ブリッジ](mcp-bridge/README.md#raw-cli)は既定で **25 ツール** を公開します。環境変数 `AIPEX_TOOL_PROFILE` に `15` または `18` を指定してクライアントを再起動すると、公開ツール数を絞れます（`15` は `read_page` 対応拡張が必要）。

---

## CLI & Agent Skill

### ターミナル CLI（`browser-cli`）

`browser-cli` は `aipex-mcp-bridge` に同梱され、MCP と同じローカルデーモンを共有します。スクリプトや CI、コーディングエージェントからの操作に最適です。

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

コマンドグループ：`tab`・`page`・`interact`・`download`・`intervention`・`skill`。生ツール呼び出し用の `aipex-cli` も引き続き利用できます。

### Agent Skill（`aipex-browser`）

[Claude Code](https://claude.ai/code) や [OpenClaw](https://openclaw.dev) 互換ランタイム向けに、既定の 25 ツール・パラメータスキーマ・定番パターンをまとめた **`aipex-browser`** スキルを同梱しています。

詳細は [`skill/SKILL.md`](skill/SKILL.md) をご覧ください。

---

## ツールプロファイル（2.2.45）

チャット入力欄横の **Select automation mode**（目または月のアイコン）から **Tool set** を選択できます。[2.2.45 ソースビルド](DEVELOPMENT.md)向けの機能で、古いストア版では表示が異なる場合があります。

| チャットツールセット | 用途 |
| :--- | :--- |
| **Lean · 15** *（既定）* | 閲覧・遷移・フォーム入力。本文は `read_page`、操作対象と ID は `search_elements` で取得します。 |
| **Compact · 18** | タブ切替・本文・メタデータ・エディタ値を個別のツールで呼び出したい場合。 |
| **Full · 25** | スキル・ダウンロード・ハイライトを頻繁に使うワークフロー向け。 |

Lean と Compact は必要に応じてツールを追加します。Background Mode ではスクリーンショットを隠すため Lean は 14 ツールで開始します。同じページ調査が続く場合は別アクションを提案し、停滞ツールを一時的に非表示にします。

[55 課題プロファイル比較](benchmarks/README.md#comparing-aipex-tool-profiles)では、更新後の 15 ツール版が **44/55 → 49/55** に向上し、同一ツール・同一引数の連続呼び出しは **55 → 11** に減少しました（25 ツール対照群は **45/55**）。Playwright 比較とは別の計測です。

---

## 比較

| 機能 | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **ブラウザ移行** | 不要 | 必須 | 必須 | 不要 |
| **価格** | 無料（MIT） | 有料 | 有料 | 有料 |
| **オープンソース** | はい | いいえ | いいえ | いいえ |
| **プライバシー / BYOK** | 完全（BYOK + ローカル） | 一部 | 一部 | 一部 |
| **MCP & CLI** | 標準搭載 | 非対応 | 非対応 | 非対応 |

---

## ロードマップ

- **ページ理解**
  - [x] アクセシビリティツリー
  - [x] 最適化 DOM スナップショット
  - [ ] ビジョン補助フォールバック
- **コンテキスト設計**
  - [x] 検索ベース取得（`glob` / `grep`）
  - [x] 未使用スナップショットの削除
  - [x] UID ベース操作
  - [x] 適応型ツールプロファイル & 再試行ガード
- **連携 & スキル**
  - [x] Cursor・Claude Code・VS Code Copilot（MCP）
  - [x] ターミナル CLI（`browser-cli`）
  - [x] スキル & スクリプト実行
- **評価**
  - [x] MiniWoB++・WebVoyager・Capabilities ベンチマーク
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## コントリビューション

コントリビューションを歓迎します！セットアップ・ビルド・テスト手順は [DEVELOPMENT.md](DEVELOPMENT.md) をご覧ください。

### コントリビューター

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="AIPex コントリビューター" />
</a>

### スター履歴

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## 関連オープンソースディレクトリ

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — 自動 CI ヘルスチェック付きの AI・開発・生産性・プライバシー拡張機能集。
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — 自動 CI 品質チェック付きの自律型・ブラウザ AI エージェント集。

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome Web Store" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="Web サイト" /></a>
</p>
