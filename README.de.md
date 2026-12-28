<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — Der KI-Agent in Ihrem bestehenden Browser" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>Automatisieren Sie den Browser, den Sie bereits nutzen — Open Source, DOM-zuerst und datenschutzfreundlich.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Installieren-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Im Chrome Web Store installieren" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Installieren-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Aus Edge Add-ons installieren" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="npm aipex-mcp-bridge Version" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="Lizenz: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <strong>Deutsch</strong> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#schnellstart">Schnellstart</a> · <a href="#demos">Demos</a> · <a href="#benchmarks">Benchmarks</a> · <a href="#mcp-integration">MCP</a> · <a href="#cli--agent-skill">CLI &amp; Skill</a> · <a href="#werkzeugprofile-2245">Werkzeugprofile</a> · <a href="#vergleich">Vergleich</a>
</p>

---

## Warum AIPex

Die meisten Browser-Automatisierungstools verlangen einen eigenen Browser, ein monatliches Abo oder Zugriff auf Ihre Browserdaten. AIPex läuft direkt in **Chrome** und **Edge** mit Ihren bestehenden Logins, Cookies, Tabs und Erweiterungen.

| Stärke | Ihr Vorteil |
| :--- | :--- |
| **Keine Migration** | Kein neuer Browser (Dia/Comet) und kein Abo-Zwang (ChatGPT Atlas). Alle Tabs, Cookies, Sitzungen und Erweiterungen bleiben erhalten. |
| **DOM-zuerst & schnell** | Durchsucht strukturierte Seiten-Snapshots (`glob`/`grep`) und agiert über stabile Element-UIDs, bevor Vision genutzt wird — weniger Tokens und geringere Latenz. |
| **Datenschutz zuerst (BYOK)** | Im BYOK-Modus gehen Prompts und Seiten-Snapshots direkt von Ihrem Browser an Ihren konfigurierten LLM-Endpunkt (OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq oder lokales Ollama/vLLM); der Verlauf bleibt lokal in IndexedDB — ohne AIPex-Relay-Server. Optional steht ein gehosteter Proxy (`claudechrome.com`) bereit. |
| **Eine Runtime für alles** | Seitenleiste, MCP-Server (`aipex-mcp-bridge`), Terminal-CLI (`browser-cli`) und Agent-Skill (`aipex-browser`) teilen dieselbe lokale Browser-Runtime. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="AIPex Architektur — Direkte Seitenleiste und gemeinsamer lokaler MCP/CLI-Daemon" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## Schnellstart

1. **Installieren** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) oder [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa).
2. **Öffnen** — Klicken Sie auf das AIPex-Symbol in der Symbolleiste.
3. **Automatisieren** — Beschreiben Sie Ihre Aufgabe per Text oder Sprache.

<details open>
<summary><strong>Eigenen API-Schlüssel nutzen (Beispiel: DeepSeek)</strong></summary>

1. Öffnen Sie **Settings → AI Configuration** und aktivieren Sie **BYOK**.
2. Wählen Sie **DeepSeek**, aktivieren Sie **Enable** und geben Sie Ihren [API-Schlüssel](https://platform.deepseek.com/api_keys) ein. Wählen Sie `deepseek-flash` oder `deepseek-v4-pro` unter **Presets** oder eine andere [Modell-ID](https://api-docs.deepseek.com/) mit Tool-Calling.
3. Klicken Sie auf **Test Connection** und danach auf **Save Settings**. Wählen Sie das gespeicherte BYOK-Modell im Chat aus.
4. Öffnen Sie einen Artikel und testen Sie: *„Fasse die aktuelle Seite in drei Stichpunkten zusammen.“*

</details>

---

## Demos

### „Ich habe 100 Tabs offen. Hilfe.“

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>„Recherchiere dieses Thema, ohne den Browser zu verlassen“</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>„Schreibe einen Tweet für mich“</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>„Hilf mir, diese Prüfung zu bestehen“</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## Benchmarks

**AIPex MCP vs `@playwright/mcp`** über **55 gepaarte Aufgaben** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) plus S1/S2-Kaltstart- und Warm-DOM-Mikrobenchmarks mit identischen DeepSeek-Modellen (`deepseek-chat` Text-Agent, anonymisierter `deepseek-v4-pro` Blind-Judge).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="AIPex MCP vs @playwright/mcp Benchmark — Abschlussrate, Geschwindigkeit und Effizienz" width="100%" />
</p>

| Suite | AIPex MCP | `@playwright/mcp` | Differenz |
| :--- | :---: | :---: | :--- |
| **Gesamt (55 Aufgaben)** | **90.9% (50/55)** · **4.43s** Med. · **0.58s** Tool | 85.5% (47/55) · 5.43s Med. · 1.75s Tool | **+5.5 pp · 1.23× schneller Med. · 3.02× schneller Tool** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · **3.25s** Med. · **0.47s** Tool | 90.0% (27/30) · 3.97s Med. · 1.63s Tool | **+3.3 pp · 1.22× schneller Med. · 3.50× schneller Tool** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · 15.69s Med. · **4.34s** Tool | 66.7% (10/15) · **15.09s** Med. · 6.38s Tool | **+13.3 pp · 1.47× schneller Tool** |
| **Capabilities (10)** | **100.0% (10/10)** · **0.47s** Tool · **3.5 KB** | 100.0% (10/10) · 1.27s Tool · 9.3 KB | **100% Gleichstand · 2.68× schneller Tool · 63% kleiner** |
| **S1 Kaltstart (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× schneller · 346× kleiner** |
| **S2 Warm 5k DOM Discovery (p50)** | **32.8ms** · Fill **1.3ms** · Click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× schneller · 363× kleiner** |

> [!NOTE]
> Skripte, fixierte Datensätze, Methodik und Rohdaten: [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> Cross-Engine-CI (Firefox/WebKit), `page.route` Network-Mocking, HAR/Traces und parallele Headless-CI-Farmen bleiben Stärken von Playwright und liegen außerhalb dieses Benchmarks.

---

## MCP-Integration

Verbinden Sie KI-Coding-Agenten wie Cursor, Claude Code, Claude Desktop, Windsurf und VS Code Copilot über das [Model Context Protocol (MCP)](https://modelcontextprotocol.io) direkt mit Ihrem Browser.

### Schritt 1: MCP-Server registrieren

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

### Schritt 2: Erweiterung verbinden

1. Starten Sie Ihren MCP-Client und öffnen Sie in AIPex **Settings → Connection → MCP WebSocket Bridge**.
2. Setzen Sie die WebSocket-URL auf `ws://localhost:9223/extension`.
3. Klicken Sie auf **Connect**.

> [!TIP]
> Die [MCP-Bridge](mcp-bridge/README.md#raw-cli) stellt standardmäßig **25 Werkzeuge** bereit. Setzen Sie `AIPEX_TOOL_PROFILE` in der Bridge-Umgebung auf `15` oder `18` und starten Sie den Client neu, um einen kompakteren Katalog anzubieten (`15` erfordert eine Erweiterung mit `read_page`-Unterstützung).

---

## CLI & Agent Skill

### Terminal-CLI (`browser-cli`)

`browser-cli` ist in `aipex-mcp-bridge` enthalten und nutzt denselben lokalen Daemon wie MCP — ideal für Skripte, CI und Coding-Agenten.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

Befehlsgruppen: `tab`, `page`, `interact`, `download`, `intervention` und `skill`. Die Low-Level-CLI `aipex-cli` steht weiterhin für rohe Tool-Aufrufe bereit.

### Agent Skill (`aipex-browser`)

AIPex enthält das Skill-Paket **`aipex-browser`** für Skill-kompatible Agenten (z. B. [Claude Code](https://claude.ai/code) und [OpenClaw](https://openclaw.dev)-kompatible Runtimes) mit dem 25-Tool-MCP-Katalog, Parameter-Schemas und bewährten Automatisierungsmustern.

Details siehe [`skill/SKILL.md`](skill/SKILL.md).

---

## Werkzeugprofile (2.2.45)

Öffnen Sie neben der Chat-Eingabe das Menü **Select automation mode** (Augen- oder Mond-Symbol) und wählen Sie **Tool set**. Diese Optionen stammen aus dem [2.2.45-Quellcode-Build](DEVELOPMENT.md); ältere Store-Versionen können abweichen.

| Chat-Tool-Set | Einsatzbereich |
| :--- | :--- |
| **Lean · 15** *(Standard)* | Seiten lesen, navigieren oder Formulare ausfüllen. Nutzt `read_page` für Inhalte und `search_elements` für Steuerelemente und IDs. |
| **Compact · 18** | Getrennte Werkzeuge für Tab-Wechsel, Seiteninhalte, Metadaten und Editorwerte. |
| **Full · 25** | Voller Katalog für Workflows mit Skills, Downloads oder Hervorhebungen. |

Lean und Compact ergänzen Werkzeuge bei Bedarf. Im Background Mode werden Screenshots ausgeblendet, sodass Lean dort mit 14 Werkzeugen startet. Wiederholt der Agent dieselbe Seitenprüfung, schlägt AIPex eine andere Aktion vor und pausiert blockierende Werkzeuge kurzzeitig.

In einem [55-Aufgaben-Profilvergleich](benchmarks/README.md#comparing-aipex-tool-profiles) löste der aktualisierte 15-Tool-Agent **49/55** Aufgaben (zuvor **44/55**), und direkte Wiederholungen sanken von **55 auf 11**. Die 25-Tool-Kontrolle erreichte **45/55**. Dieser Lauf erfolgte getrennt vom Playwright-Benchmark.

---

## Vergleich

| Funktion | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **Browser-Migration** | Keine | Erforderlich | Erforderlich | Keine |
| **Preis** | Kostenlos (MIT) | Kostenpflichtig | Kostenpflichtig | Kostenpflichtig |
| **Open Source** | Ja | Nein | Nein | Nein |
| **Datenschutz / BYOK** | Vollständig (BYOK + lokal) | Teilweise | Teilweise | Teilweise |
| **MCP & CLI** | Integriert | Nein | Nein | Nein |

---

## Roadmap

- **Seitenverständnis**
  - [x] Accessibility Tree
  - [x] Optimierter DOM-Snapshot
  - [ ] Vision-gestützter Fallback
- **Kontext-Engineering**
  - [x] Suchbasierter Abruf (`glob` / `grep`)
  - [x] Bereinigung ungenutzter Snapshots
  - [x] UID-basierte Aktionen
  - [x] Adaptive Werkzeugprofile & Retry-Schutz
- **Integrationen & Skills**
  - [x] Cursor, Claude Code & VS Code Copilot (MCP)
  - [x] Terminal-CLI (`browser-cli`)
  - [x] Skills & Skriptausführung
- **Evaluation**
  - [x] MiniWoB++, WebVoyager & Capabilities-Benchmark
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## Mitwirken

Beiträge sind herzlich willkommen! Siehe [DEVELOPMENT.md](DEVELOPMENT.md) für Setup, Builds, Tests und Plattformhinweise.

### Mitwirkende

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="AIPex Mitwirkende" />
</a>

### Star-Verlauf

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## Verwandte Open-Source-Verzeichnisse

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Kuratierte KI-, Entwickler-, Produktivitäts- und Datenschutz-Erweiterungen mit automatisierten CI-Checks.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Kuratierte autonome und Browser-KI-Agenten mit automatisierten CI-Qualitätsprüfungen.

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
