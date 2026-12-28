<p align="center">
  <a href="https://claudechrome.com">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
      <img alt="AIPex — O agente de IA dentro do seu navegador atual" src="docs/assets/hero-light.svg" width="100%" />
    </picture>
  </a>
</p>

<p align="center">
  <strong>Automatize o navegador que você já usa — código aberto, DOM primeiro e privacidade em primeiro lugar.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke">
    <img src="https://img.shields.io/badge/Chrome%20Web%20Store-Instalar-4285F4?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Instalar na Chrome Web Store" />
  </a>
  <a href="https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa">
    <img src="https://img.shields.io/badge/Edge%20Add--ons-Instalar-0078D4?style=for-the-badge&logo=microsoft-edge&logoColor=white" alt="Instalar no Edge Add-ons" />
  </a>
</p>

<p align="center">
  <a href="https://github.com/AIPexStudio/AIPex"><img src="https://img.shields.io/github/stars/AIPexStudio/AIPex?style=flat-square&logo=github&color=181717" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/aipex-mcp-bridge"><img src="https://img.shields.io/npm/v/aipex-mcp-bridge?style=flat-square&logo=npm&label=mcp-bridge&color=cb3837" alt="Versão npm de aipex-mcp-bridge" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-2563eb?style=flat-square" alt="Licença: MIT" /></a>
  <a href="https://discord.gg/sfZC3G5qfe"><img src="https://img.shields.io/badge/Discord-Join-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Discord" /></a>
  <a href="https://x.com/weikangzhang3"><img src="https://img.shields.io/badge/X-@weikangzhang3-000000?style=flat-square&logo=x&logoColor=white" alt="X / Twitter" /></a>
  <a href="https://www.youtube.com/@aipex-chrome-extension"><img src="https://img.shields.io/badge/YouTube-Demos-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">中文</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <strong>Português</strong> · <a href="README.ru.md">Русский</a>
</p>

<p align="center">
  <a href="#início-rápido">Início rápido</a> · <a href="#demos">Demos</a> · <a href="#benchmarks">Benchmarks</a> · <a href="#integração-mcp">MCP</a> · <a href="#cli-e-agent-skill">CLI &amp; Skill</a> · <a href="#perfis-de-ferramentas-2245">Perfis</a> · <a href="#comparação">Comparação</a>
</p>

---

## Por que AIPex

A maioria das ferramentas de automação pede que você instale outro navegador, pague uma assinatura mensal ou entregue seus dados de navegação. O AIPex roda diretamente no **Chrome** e no **Edge** com seus logins, cookies, abas e extensões existentes.

| Pilar | O que você ganha |
| :--- | :--- |
| **Zero migração** | Sem novo navegador (Dia/Comet) nem assinatura mensal (ChatGPT Atlas). Tudo permanece no seu navegador atual. |
| **Velocidade DOM primeiro** | Pesquisa snapshots estruturados (`glob`/`grep`) e atua via UIDs estáveis antes de recorrer à visão — reduzindo tokens e latência. |
| **Privacidade em primeiro lugar (BYOK)** | No modo BYOK, prompts e snapshots vão diretamente do navegador para o seu endpoint LLM (OpenAI, Anthropic, Google, DeepSeek, OpenRouter, Groq ou Ollama/vLLM local), com histórico local no IndexedDB — sem servidor intermediário da AIPex. Um proxy hospedado opcional (`claudechrome.com`) também está disponível. |
| **Um único runtime** | Painel lateral, servidor MCP (`aipex-mcp-bridge`), CLI (`browser-cli`) e skill (`aipex-browser`) compartilham o mesmo runtime local. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/architecture-dark.svg" />
    <img alt="Arquitetura do AIPex — Painel lateral direto e daemon local compartilhado MCP/CLI" src="docs/assets/architecture-light.svg" width="100%" />
  </picture>
</p>

---

## Início rápido

1. **Instale** — [Chrome Web Store](https://chromewebstore.google.com/detail/aipex/iglkpadagfelcpmiidndgjgafpdifnke) ou [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/aipex/fkgfflijckgpphikbceckjbofkicfnfa).
2. **Abra** — Clique no ícone do AIPex na barra de ferramentas.
3. **Automatize** — Digite ou fale o que precisa em linguagem natural.

<details open>
<summary><strong>Use sua própria chave (exemplo: DeepSeek)</strong></summary>

1. Abra **Settings → AI Configuration** e ative **BYOK**.
2. Escolha **DeepSeek**, ative **Enable** e insira sua [chave API](https://platform.deepseek.com/api_keys). Selecione `deepseek-flash` ou `deepseek-v4-pro` em **Presets**, ou informe outro [ID de modelo](https://api-docs.deepseek.com/) com suporte a tool calling.
3. Clique em **Test Connection** e depois em **Save Settings**. Selecione o modelo BYOK salvo no chat.
4. Abra um artigo e experimente: *«Resuma a página atual em três pontos.»*

</details>

---

## Demos

### «Tenho 100 abas abertas. Socorro.»

https://github.com/user-attachments/assets/4a4f2a64-691c-4783-965e-043b329a8035

<details>
<summary><strong>«Pesquise este assunto sem sair do navegador»</strong></summary>

https://github.com/user-attachments/assets/71ec4efd-d80e-4e8f-8e39-88baee3ec38e

</details>

<details>
<summary><strong>«Escreva um tweet para mim»</strong></summary>

https://github.com/user-attachments/assets/81f6b482-84d0-4fd9-924b-dca634b208ec

</details>

<details>
<summary><strong>«Me ajude a passar nesta prova»</strong></summary>

https://github.com/user-attachments/assets/ba454715-c759-41df-bf87-e835f76be365

</details>

---

## Benchmarks

**AIPex MCP vs `@playwright/mcp`** em **55 tarefas pareadas** ([MiniWoB++](https://github.com/Farama-Foundation/MiniWoB-plusplus) 30 · [WebVoyager](https://github.com/MinorJerry/WebVoyager) 15 · Modern Web Capabilities 10) mais microbenchmarks S1/S2 de cold-start e DOM quente, com os mesmos modelos DeepSeek (`deepseek-chat` apenas texto e juiz cego `deepseek-v4-pro`).

<p align="center">
  <img src="benchmarks/results/charts/benchmark-dashboard.svg" alt="Benchmark AIPex MCP vs @playwright/mcp — Conclusão, velocidade e eficiência" width="100%" />
</p>

| Suíte | AIPex MCP | `@playwright/mcp` | Diferença |
| :--- | :---: | :---: | :--- |
| **Geral (55 tarefas)** | **90.9% (50/55)** · **4.43s** med · **0.58s** tool | 85.5% (47/55) · 5.43s med · 1.75s tool | **+5.5 pp · 1.23× mais rápido med · 3.02× mais rápido tool** |
| **MiniWoB++ (30)** | **93.3% (28/30)** · **3.25s** med · **0.47s** tool | 90.0% (27/30) · 3.97s med · 1.63s tool | **+3.3 pp · 1.22× mais rápido med · 3.50× mais rápido tool** |
| **WebVoyager Live Web (15)** | **80.0% (12/15)** · 15.69s med · **4.34s** tool | 66.7% (10/15) · **15.09s** med · 6.38s tool | **+13.3 pp · 1.47× mais rápido tool** |
| **Capabilities (10)** | **100.0% (10/10)** · **0.47s** tool · **3.5 KB** | 100.0% (10/10) · 1.27s tool · 9.3 KB | **Empate 100% · 2.68× mais rápido tool · 63% menor** |
| **S1 Cold-Start (5k DOM, p50)** | **1.06s** · **0.69 KB** | 1.32s · 239.7 KB | **1.25× mais rápido · 346× menor** |
| **S2 DOM 5k quente (p50)** | **32.8ms** · fill **1.3ms** · click **2.4ms** · **0.69 KB** | 67.4ms · — · 251.4 KB | **2.05× mais rápido · 363× menor** |

> [!NOTE]
> Scripts, datasets fixos, metodologia e logs brutos: [`benchmarks/README.md`](benchmarks/README.md) · [`benchmarks/RESULTS.md`](benchmarks/RESULTS.md) · [`benchmarks/METHODOLOGY.md`](benchmarks/METHODOLOGY.md) · [`benchmarks/results/summary.csv`](benchmarks/results/summary.csv).
> Testes CI multimotor (Firefox/WebKit), mock `page.route`, HAR/trace e fazendas headless paralelas continuam sendo pontos fortes do Playwright fora deste escopo.

---

## Integração MCP

Conecte agentes como Cursor, Claude Code, Claude Desktop, Windsurf e VS Code Copilot ao seu navegador real via [Model Context Protocol (MCP)](https://modelcontextprotocol.io).

### Passo 1: Registrar o servidor MCP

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

### Passo 2: Conectar a extensão

1. Inicie seu cliente MCP e abra no AIPex **Settings → Connection → MCP WebSocket Bridge**.
2. Defina a URL WebSocket como `ws://localhost:9223/extension`.
3. Clique em **Connect**.

> [!TIP]
> O [bridge MCP](mcp-bridge/README.md#raw-cli) expõe **25 ferramentas** por padrão. Defina `AIPEX_TOOL_PROFILE` como `15` ou `18` no ambiente do bridge e reinicie o cliente (`15` exige uma extensão com suporte a `read_page`).

---

## CLI e Agent Skill

### CLI de terminal (`browser-cli`)

O `browser-cli` acompanha o `aipex-mcp-bridge` e reutiliza o mesmo daemon local do MCP.

```bash
npm install -g aipex-mcp-bridge

browser-cli status
browser-cli tab list
browser-cli tab new https://example.com
browser-cli page search "button*" --tab 123
browser-cli interact click btn-42 --tab 123
```

Grupos de comandos: `tab`, `page`, `interact`, `download`, `intervention` e `skill`. O `aipex-cli` continua disponível para chamadas diretas.

### Agent Skill (`aipex-browser`)

O AIPex inclui o skill **`aipex-browser`** para agentes compatíveis (como [Claude Code](https://claude.ai/code) e runtimes compatíveis com [OpenClaw](https://openclaw.dev)), cobrindo o catálogo MCP de 25 ferramentas, schemas e padrões comuns.

Veja [`skill/SKILL.md`](skill/SKILL.md).

---

## Perfis de ferramentas (2.2.45)

Abra o menu **Select automation mode** (ícone de olho ou lua) ao lado do campo de chat e escolha **Tool set**. Disponível na [compilação 2.2.45](DEVELOPMENT.md); versões antigas da loja podem variar.

| Perfil no chat | Quando usar |
| :--- | :--- |
| **Lean · 15** *(padrão)* | Ler páginas, navegar ou preencher formulários usando `read_page` e `search_elements`. |
| **Compact · 18** | Ferramentas separadas para trocar abas, ler conteúdo, metadados e editores. |
| **Full · 25** | Catálogo completo para fluxos frequentes com skills, downloads ou destaque. |

Lean e Compact adicionam ferramentas sob demanda. No Background Mode, capturas são ocultadas e o Lean começa com 14 ferramentas. Em inspeções repetidas, o AIPex sugere outra ação e pausa temporariamente a ferramenta travada.

Em uma [comparação de 55 tarefas](benchmarks/README.md#comparing-aipex-tool-profiles), o agente atualizado de 15 ferramentas concluiu **49/55** (antes **44/55**) e reduziu repetições consecutivas de **55 para 11**. O controle de 25 ferramentas completou **45/55**. Esta execução é separada da comparação com o Playwright.

---

## Comparação

| Recurso | AIPex | ChatGPT Atlas | Dia / Comet | Manus |
| :--- | :---: | :---: | :---: | :---: |
| **Migração de navegador** | Nenhuma | Obrigatória | Obrigatória | Nenhuma |
| **Preço** | Gratuito (MIT) | Pago | Pago | Pago |
| **Código aberto** | Sim | Não | Não | Não |
| **Privacidade / BYOK** | Completa (BYOK + local) | Parcial | Parcial | Parcial |
| **MCP & CLI** | Integrado | Não | Não | Não |

---

## Roadmap

- **Compreensão de páginas**
  - [x] Árvore de acessibilidade
  - [x] Snapshot DOM otimizado
  - [ ] Fallback assistido por visão
- **Engenharia de contexto**
  - [x] Recuperação por busca (`glob` / `grep`)
  - [x] Limpeza de snapshots não usados
  - [x] Operações baseadas em UID
  - [x] Perfis adaptativos e proteção contra repetição
- **Integrações e Skills**
  - [x] Cursor, Claude Code e VS Code Copilot (MCP)
  - [x] CLI de terminal (`browser-cli`)
  - [x] Skills e execução de scripts
- **Avaliação**
  - [x] Benchmark MiniWoB++, WebVoyager e capacidades web
  - [ ] [Online-Mind2Web](https://huggingface.co/datasets/osunlp/Online-Mind2Web/raw/main/Online_Mind2Web.json)

---

## Contribuir

Contribuições são bem-vindas! Veja [DEVELOPMENT.md](DEVELOPMENT.md) para configuração, build e testes.

### Contribuidores

<a href="https://github.com/AIPexStudio/AIPex/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=AIPexStudio/AIPex" alt="Contribuidores do AIPex" />
</a>

### Histórico de estrelas

<a href="https://star-history.dera.page/#AIPexStudio/AIPex&type=Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date&theme=dark" />
    <img alt="Star History Chart" src="https://star-history.dera.page/svg?repos=aipexstudio%2Faipex&type=Date" width="100%" />
  </picture>
</a>

---

## Diretórios open-source relacionados

- [Awesome Chrome Extensions](https://github.com/buttercannfly/awesome-chrome-extensions) — Extensões Chrome de IA, dev, produtividade e privacidade com verificações CI.
- [Awesome AI Agents](https://github.com/buttercannfly/awesome-ai-agents) — Agentes de IA autônomos e de navegador com verificações CI.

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
