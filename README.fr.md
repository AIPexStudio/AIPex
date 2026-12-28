<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — L’agent IA intégré à votre navigateur existant" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>Automatisez le navigateur que vous utilisez déjà — open source, orienté DOM et respectueux de la vie privée.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Installer-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Installer depuis le Chrome Web Store" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Installer-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Installer depuis Edge Add-ons" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="Version npm de aipex-mcp-bridge" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="Licence : MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <strong>Français</strong> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt.md">Português</a> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#démarrage-rapide">Démarrage rapide</a> · <a href="#démos">Démos</a> · <a href="#benchmarks">Benchmarks</a> · <a href="#intégration-mcp">MCP</a> · <a href="#cli-et-agent-skill">CLI &amp; Skill</a> · <a href="#profils-doutils-2245">Profils</a> · <a href="#comparaison">Comparaison</a>
</p>

---

## Pourquoi AIPex

La plupart des outils d’automatisation exigent d’installer un nouveau navigateur, de payer un abonnement mensuel ou de céder vos données de navigation. AIPex fonctionne directement dans **Chrome** et **Edge** avec vos sessions, cookies, onglets et extensions existants.

| Pilier | Ce que vous obtenez |
| :--- | :--- |
| **Zéro migration** | Aucun navigateur tiers (Dia/Comet) ni abonnement imposé (ChatGPT Atlas). Conservez vos onglets, cookies, sessions et extensions. |
| **Vitesse orientée DOM** | Recherche dans des snapshots structurés (`glob`/`grep`) et agit via des UID stables avant de recourir à la vision — moins de tokens et de latence. |
| **Confidentialité (BYOK)** | En mode BYOK, prompts et snapshots partent directement de votre navigateur vers votre endpoint LLM (OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq ou Ollama/vLLM local), avec historique local dans IndexedDB — sans serveur relais AIPex. Un proxy hébergé optionnel (`claudechrome.com`) est disponible. |
| **Un seul runtime** | Panneau latéral, serveur MCP (`aipex-mcp-bridge`), CLI (`browser-cli`) et skill (`aipex-browser`) partagent le même runtime local. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="Architecture AIPex — Panneau latéral direct et daemon local partagé MCP/CLI" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## Démarrage rapide

1. **Installer** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) ou [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa).
2. **Ouvrir** — Cliquez sur l’icône AIPex dans la barre d’outils.
3. **Automatiser** — Saisissez ou dictez votre demande en langage naturel.

<details open>
<summary><strong>Utiliser votre propre clé API (exemple : DeepSeek)</strong></summary>

1. Ouvrez **Settings → AI Configuration** et activez **BYOK**.
2. Choisissez **DeepSeek**, activez **Enable** et saisissez votre [clé API](https://platform.deepseek.com/api_keys). Sélectionnez `deepseek-flash` ou `deepseek-v4-pro` dans **Presets**, ou un autre [ID de modèle](https://api-docs.deepseek.com/) compatible tool calling.
3. Cliquez sur **Test Connection**, puis sur **Save Settings**. Sélectionnez le modèle BYOK enregistré dans le chat.
4. Ouvrez un article et essayez : *« Résume la page actuelle en trois points. »*

</details>

---

## Démos

### « J’ai 100 onglets ouverts. À l’aide. »

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>« Fais une recherche sans quitter mon navigateur »</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>« Rédige un tweet pour moi »</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>« Aide-moi à réussir cet examen »</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## Benchmarks

**AIPex MCP vs `@playwright/mcp`** sur **55 tâches appariées** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) plus micro-benchmarks S1/S2 (démarrage à froid et DOM chaud), avec les mêmes modèles DeepSeek (`deepseek-chat` texte seul et juge aveugle `deepseek-v4-pro`).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="Benchmark AIPex MCP vs @playwright/mcp — Taux de réussite, vitesse et efficacité" width="100%" />
</p>

| Suite | AIPex MCP | `@playwright/mcp` | Écart |
| :--- | :---: | :---: | :--- |
| **Global (55 tâches)** | **90.9% (50/55)** · **4.43s** méd · **0.58s** outil | 85.5% (47/55) · 5.43s méd · 1.75s outil | **+5.5 pp · 1.23× plus rapide méd · 3.02× plus rapide outil** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · **3.25s** méd · **0.47s** outil | 90.0% (27/30) · 3.97s méd · 1.63s outil | **+3.3 pp · 1.22× plus rapide méd · 3.50× plus rapide outil** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · 15.69s méd · **4.34s** outil | 66.7% (10/15) · **15.09s** méd · 6.38s outil | **+13.3 pp · 1.47× plus rapide outil** |
| **Capabilities (10)** | **100.0% (10/10)** · **0.47s** outil · **3.5 KB** | 100.0% (10/10) · 1.27s outil · 9.3 KB | **Égalité 100% · 2.68× plus rapide outil · 63% plus léger** |
| **S1 Démarrage à froid (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× plus rapide · 346× plus léger** |
| **S2 DOM 5k à chaud (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× plus rapide · 363× plus léger** |

> [!NOTE]
> Scripts, datasets figés, méthodologie et traces : [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> Les tests CI multi-moteurs (Firefox/WebKit), le mocking `page.route`, HAR/trace et les fermes headless parallèles restent des forces de Playwright hors périmètre.

---

## Intégration MCP

Connectez des agents comme Cursor, Claude Code, Claude Desktop, Windsurf et VS Code Copilot à votre navigateur réel via [Model Context Protocol (MCP)](https://modelcontextprotocol.io).

### Étape 1 : Enregistrer le serveur MCP

**Cursor** (`.cursor/mcp.json`) · **Claude Desktop** (`claude_desktop_config.json`) · **Windsurf** (`mcp_config.json`) :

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

**Claude Code** :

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

### Étape 2 : Connecter l’extension

1. Démarrez votre client MCP puis ouvrez dans AIPex **Settings → Connection → MCP WebSocket Bridge**.
2. Définissez l’URL WebSocket sur `ws://localhost:9223/extension`.
3. Cliquez sur **Connect**.

> [!TIP]
> Le [pont MCP](mcp-bridge/README.md#raw-cli) expose **25 outils** par défaut. Définissez `AIPEX_TOOL_PROFILE` sur `15` ou `18` dans l’environnement du pont et redémarrez le client (`15` nécessite une extension compatible avec `read_page`).

---

## CLI et Agent Skill

### CLI terminal (`browser-cli`)

`browser-cli` est livré avec `aipex-mcp-bridge` et réutilise le même daemon local que MCP — parfait pour les scripts, CI et agents.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

Groupes de commandes : `tab`, `page`, `interact`, `download`, `intervention` et `skill`. `aipex-cli` reste disponible pour les appels bruts.

### Agent Skill (`aipex-browser`)

AIPex inclut le skill **`aipex-browser`** pour les agents compatibles (tels que [Claude Code](https://claude.ai/code) et [OpenClaw](https://openclaw.dev)), couvrant le catalogue MCP de 25 outils, leurs schémas et les modèles d’automatisation courants.

Voir [`skill/SKILL.md`](skill/SKILL.md).

---

## Profils d’outils (2.2.45)

Ouvrez le menu **Select automation mode** (icône œil ou lune) près de la saisie du chat puis choisissez **Tool set**. Disponible dans le [build source 2.2.45](DEVELOPMENT.md) ; les versions antérieures du store peuvent différer.

| Profil de chat | Quand l’utiliser |
| :--- | :--- |
| **Lean · 15** *(défaut)* | Lire une page, naviguer ou remplir un formulaire via `read_page` et `search_elements`. |
| **Compact · 18** | Conserver des outils distincts pour changer d’onglet, lire contenu, métadonnées et éditeurs. |
| **Full · 25** | Catalogue complet pour les workflows utilisant souvent skills, téléchargements ou surbrillance. |

Lean et Compact ajoutent des outils à la demande. Le Background Mode masque les captures, donc Lean démarre à 14 outils. Si l’agent répète la même inspection, AIPex suggère une autre action et suspend temporairement l’outil bloqué.

Dans un [test comparatif de 55 tâches](benchmarks/README.md#comparing-aipex-tool-profiles), l’agent 15 outils mis à jour a réussi **49/55** tâches (contre **44/55** auparavant), avec des répétitions consécutives réduites de **55 à 11**. Le contrôle 25 outils a atteint **45/55**. Ce test est distinct du benchmark Playwright.

---

## Comparaison

| Fonctionnalité | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **Migration navigateur** | Aucune | Requise | Requise | Aucune |
| **Prix** | Gratuit (MIT) | Payant | Payant | Payant |
| **Open source** | Oui | Non | Non | Non |
| **Confidentialité / BYOK** | Complète (BYOK + local) | Partielle | Partielle | Partielle |
| **MCP & CLI** | Intégré | Non | Non | Non |

---

## Feuille de route

- **Compréhension de page**
  - [x] Arbre d’accessibilité
  - [x] Snapshot DOM optimisé
  - [ ] Fallback assisté par vision
- **Ingénierie de contexte**
  - [x] Récupération par recherche (`glob` / `grep`)
  - [x] Élagage des snapshots inutilisés
  - [x] Opérations par UID
  - [x] Profils adaptatifs et garde-fous de répétition
- **Intégrations & Skills**
  - [x] Cursor, Claude Code & VS Code Copilot (MCP)
  - [x] CLI terminal (`browser-cli`)
  - [x] Skills & exécution de scripts
- **Évaluation**
  - [x] Benchmark MiniWoB++, WebVoyager & capacités web
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## Contribuer

Les contributions sont les bienvenues ! Consultez [DEVELOPMENT.md](DEVELOPMENT.md) pour la configuration locale, la compilation et les tests.

### Contributeurs

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="Contributeurs AIPex" />
</a>

### Historique des étoiles

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## Répertoires open-source associés

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Extensions Chrome IA, dev, productivité et confidentialité vérifiées par CI.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Agents IA autonomes et de navigateur vérifiés par CI.

---

<p align="center">
  <strong>Made with ❤️ by the AIPex Team</strong>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/badge/GitHub-AIPexStudio/AIPex-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub" /></a>
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke"><img src="https://img.shields.io/badge/Chrome-Web%20Store-4285F4?style=flat-square&logo=google-chrome&logoColor=white" alt="Chrome Web Store" /></a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa"><img src="https://img.shields.io/badge/Edge-Add--ons-0078D4?style=flat-square&logo=microsoft-edge&logoColor=white" alt="Edge Add-ons" /></a>
  <a href="https://claudechrome.com"><img src="https://img.shields.io/badge/Website-claudechrome.com-6366f1?style=flat-square" alt="Site web" /></a>
</p>
